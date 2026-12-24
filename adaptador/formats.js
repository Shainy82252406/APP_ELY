/* Lectura de guiones y exportación para Pro Tools, Audition, SRT y Word */
window.FMT = (function () {
  /* ---------- timecode ---------- */
  const TC_RE = /(\d{1,2}:)?\d{1,2}:\d{2}(?:[:;.,]\d{1,3})?/;
  const TC_START = /^\s*\[?((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[:;.,]\d{1,3})?)\]?(?:\s*(?:-->|-|–|a)\s*\[?((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[:;.,]\d{1,3})?)\]?)?\s*/;
  function tcToSec(s, fps) {
    if (!s) return null;
    s = String(s).trim();
    const m = s.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:([:;.,])(\d{1,3}))?$/);
    if (!m) return null;
    const h = +(m[1] || 0), mi = +m[2], se = +m[3];
    let f = 0;
    if (m[5] !== undefined) f = (m[4] === ":" || m[4] === ";") ? +m[5] / Math.round(fps) : +("0." + m[5].padEnd(3, "0"));
    return h * 3600 + mi * 60 + se + f;
  }
  const pad = (n, l = 2) => String(Math.floor(n)).padStart(l, "0");
  function secToTc(sec, fps) {
    if (sec == null) return "";
    const r = Math.round(fps); let fr = Math.round((sec % 1) * r); let s = Math.floor(sec);
    if (fr >= r) { fr = 0; s++; }
    return `${pad(s / 3600)}:${pad((s % 3600) / 60)}:${pad(s % 60)}:${pad(fr)}`;
  }
  function secToSrt(sec) { const ms = Math.round((sec % 1) * 1000), s = Math.floor(sec); return `${pad(s / 3600)}:${pad((s % 3600) / 60)}:${pad(s % 60)},${pad(ms, 3)}`; }
  function secToDecimal(sec) { const m = Math.floor(sec / 60), s = sec - m * 60; return `${m}:${s.toFixed(3).padStart(6, "0")}`; }

  /* ---------- lectura ---------- */
  const OFF_RE = /\((?:V\.?\s?O\.?|O\.?\s?S\.?|O\.?\s?C\.?|OFF|VOZ EN OFF|NARRA(?:DOR|CIÓN)?)\)/i;
  const CONT_RE = /\((?:CONT'?D|CONT\.|CONTINUED|CONTIN[UÚ]A|CONTINUO|CONTINUACI[OÓ]N|CONT)\)/gi;
  function isCue(s) {
    const t = s.replace(CONT_RE, "").trim();
    if (!t || t.length > 40) return false;
    if (/^(INT|EXT|INT\/EXT|I\/E)[\.\s]/i.test(t)) return false;
    if (/^(FADE|CUT|DISSOLVE|SMASH|FUNDE|CORTE)\b/i.test(t)) return false;
    if (/:$/.test(t) || /^\d+[A-Z]?\s+(INT|EXT)/i.test(t)) return false; // transiciones y escenas numeradas
    const letters = t.replace(/\(.*?\)/g, "").replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g, "");
    return letters.length >= 2 && letters === letters.toUpperCase() && !/[.!?]$/.test(t.replace(/\(.*?\)/g, "").trim());
  }
  function mk(o) {
    let char = o.char || "", voz = false;
    // "VOZ OFELIA" o "LOCUTOR RADIO VO": es el mismo personaje, fuera de cuadro
    const vm = char.match(/^VOZ\s+(?!EN OFF\b)(.+)$/i); if (vm) { char = vm[1].trim(); voz = true; }
    const vo = char.match(/^(.+?)\s+V\.?\s?O\.?$/i); if (vo) { char = vo[1].trim(); voz = true; }
    const mode = o.mode || (voz || OFF_RE.test(o.char || "") || OFF_RE.test(o.orig || "") || /^NARRADORA?\b/i.test(char) ? "OFF" : "ON");
    return { tcIn: null, tcOut: null, char: "", orig: "", adapt: "", literal: "", notes: [], alts: [], mode, ...o, char, mode };
  }
  function cleanChar(c) { return (c || "").replace(CONT_RE, "").replace(OFF_RE, "").replace(/\s{2,}/g, " ").trim(); }

  function parseSrt(t, fps) {
    const out = [];
    for (const blk of t.replace(/\r/g, "").split(/\n\s*\n/)) {
      const ls = blk.split("\n").filter((x) => x.trim() && x.trim() !== "WEBVTT");
      const i = ls.findIndex((l) => /-->/.test(l));
      if (i < 0) continue;
      const [a, b] = ls[i].split("-->").map((x) => x.trim().split(" ")[0]);
      let text = ls.slice(i + 1).join(" ").replace(/<[^>]+>/g, "").trim();
      if (!text) continue;
      let char = ""; const m = text.match(/^([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ .'-]{0,30}):\s+(.+)$/);
      if (m) { char = m[1]; text = m[2]; }
      out.push(mk({ tcIn: tcToSec(a, fps), tcOut: tcToSec(b, fps), char, orig: text }));
    }
    return out;
  }

  /* filas con columnas (tablas de Word, Excel, CSV, PDF con columnas) */
  function parseRow(cells, fps) {
    cells = cells.map((c) => c.trim()).filter((c) => c !== "");
    if (!cells.length) return null;
    let tcIn = null, tcOut = null, char = "", rest = [];
    for (const c of cells) {
      const m = c.match(TC_START);
      if (tcIn == null && m && m[0].trim() === c) { tcIn = tcToSec(m[1], fps); tcOut = m[2] ? tcToSec(m[2], fps) : null; continue; }
      if (tcIn != null && tcOut == null && TC_RE.test(c) && c.match(TC_RE)[0] === c) { tcOut = tcToSec(c, fps); continue; }
      rest.push(c);
    }
    if (/^\d{1,4}$/.test(rest[0] || "") && rest.length > 2) rest.shift(); // número de línea
    if (rest.length >= 2 && rest[0].length <= 40 && !/[.!?…]$/.test(rest[0])) { char = rest.shift(); }
    const orig = rest.join(" ").trim();
    if (!orig) return null;
    return { tcIn, tcOut, char, orig };
  }

  // Prueba la lectura normal y una lectura simple renglón por renglón; si la normal junta demasiado, usa la simple
  function parseText(t, fps) {
    const a = parseText1(t, fps, false);
    if (/-->/.test(t.slice(0, 2000))) return a;
    const b = parseText1(t, fps, true);
    // en formato "NOMBRE: texto" los nombres van en mayúscula; si casi no, es un guion de cine con acciones del tipo "Y luego: ..."
    const bCaps = b.filter((l) => l.char && l.char === l.char.toUpperCase()).length;
    const scenes = (t.match(/^\s*(\d+[A-Z]?\s+)?(INT|EXT|INT\/EXT|I\/E)[.\s]/gim) || []).length; // encabezados de escena: es guion de cine
    return a.length >= 3 && (a.length >= b.length * 0.3 || bCaps < b.length * 0.5 || scenes >= 2) ? a : b.length > a.length ? b : a;
  }
  // Número impreso de cada página. Descarta los que el lector entendió mal (654 entre 64 y 66) o repitió,
  // y completa los que faltan con la secuencia del guion.
  function pageLabels(list) {
    const N = list.length, lab = {}, num = (x) => parseInt(x, 10);
    let g = list.filter((m) => m[1] !== "-");
    if (g.length < Math.max(2, N * 0.3)) { list.forEach((m) => (lab[m[0]] = String(m[0]))); return lab; }
    const best = [], from = []; let end = 0; // la cadena más larga que avanza como mucho una página por hoja
    g.forEach((m, i) => { best[i] = 1; from[i] = -1; for (let k = 0; k < i; k++) { const d = num(m[1]) - num(g[k][1]); if (d >= 0 && d <= m[0] - g[k][0] && best[k] + 1 > best[i]) { best[i] = best[k] + 1; from[i] = k; } } if (best[i] > best[end]) end = i; });
    const keep = new Set(); for (let i = end; i >= 0; i = from[i]) keep.add(i);
    const given = {}, used = new Set(); g.forEach((m, i) => { if (keep.has(i) && !used.has(m[1])) { given[m[0]] = m[1]; used.add(m[1]); } });
    const ks = Object.keys(given).map(Number).sort((a, b) => a - b); let prev = null;
    const letter = (last) => { const L = (last.match(/[A-Z]$/) || [""])[0]; let c = L ? L.charCodeAt(0) + 1 : 65; while (used.has(prev + String.fromCharCode(c))) c++; const v = prev + String.fromCharCode(c); used.add(v); return v; };
    list.forEach(([n]) => {
      if (given[n]) { lab[n] = given[n]; prev = num(given[n]); return; }
      const nx = ks.find((k) => k > n);
      if (prev == null) { const v = nx != null ? num(given[nx]) - (nx - n) : 0; lab[n] = v >= 1 ? String(v) : null; return; } // antes del 1: portada
      if (nx != null && num(given[nx]) <= prev + 1 && !(num(given[nx]) === prev + 1 && /[A-Z]$/.test(given[nx]) && !used.has(String(prev + 1)))) { lab[n] = letter(lab[n - 1] || String(prev)); return; }
      lab[n] = String(++prev); used.add(lab[n]);
    });
    return lab;
  }
  function parseText1(t, fps, plain) {
    t = t.replace(/\r/g, "").replace(/\u00a0/g, " ");
    if (/^\s*(WEBVTT|1\s*\n\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->)/.test(t) || /\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->/.test(t.slice(0, 400))) return parseSrt(t, fps);
    let raw = t.split("\n");
    // marcadores de página del PDF: [[pág N impreso]]. Se quitan del texto y cada renglón recuerda su página
    // (con la numeración del guion, que puede traer páginas con letra como 3A)
    const PG = /^\[\[pág (\d+) (\d{1,3}[A-Z]?|-)\]\]$/, pgOf = [];
    let pageList = null, labOf = (i) => undefined, est = false;
    if (raw.some((l) => PG.test(l))) {
      const mk2 = raw.filter((l) => PG.test(l)).map((l) => l.match(PG)), N = mk2.length, lab = {};
      Object.assign(lab, pageLabels(mk2.map((m) => [+m[1], m[2]])));
      pageList = mk2.map((m) => ({ i: +m[1], label: lab[+m[1]] })).filter((p) => p.label);
      let cur = null; const keep = [];
      raw.forEach((l) => { const m = l.match(PG); if (m) { cur = +m[1]; return; } keep.push(l); pgOf.push(cur); });
      raw = keep; labOf = (i) => (i != null ? lab[i] || undefined : undefined);
    } else { // sin páginas (Word, texto): se calcula como guion impreso, unos 54 renglones de 60 letras por página
      est = true; let rows = 0; raw.forEach((l) => { pgOf.push(1 + Math.floor(rows / 54)); rows += Math.max(1, Math.ceil(l.length / 60)); });
      const mx = pgOf[pgOf.length - 1] || 1; pageList = Array.from({ length: mx }, (_, k) => ({ i: k + 1, label: String(k + 1) }));
      labOf = (i) => (i != null ? String(i) : undefined);
    }
    const pageAt = (i) => labOf(pgOf[i]), piAt = (i) => (labOf(pgOf[i]) ? pgOf[i] : undefined), estAt = () => est;
    const header = raw[0] && /\b(personaje|character|di[aá]logo|dialogue|timecode|tc|text)\b/i.test(raw[0]) && /[\t;,]/.test(raw[0]);
    const delim = !plain && raw.slice(0, 20).filter((l) => l.includes("\t")).length > 3 ? "\t" : null;
    const csvLike = !plain && !delim && raw.slice(0, 20).filter((l) => /^[^,]*,[^,]*,/.test(l)).length > 5 && /\d{1,2}:\d{2}/.test(t.slice(0, 600));
    const lines = [];
    const cues = raw.filter((l) => isCue(l.trim())).length;
    const screenplay = !plain && !delim && !csvLike && cues >= 3 && cues < raw.filter((l) => l.trim()).length * 0.6;
    let pendingChar = null, pendingTc = null, buf = [], cuePage, cuePi, cueEst;
    const flush = () => { if (pendingChar && buf.length) lines.push(mk({ char: cleanChar(pendingChar), mode: OFF_RE.test(pendingChar) ? "OFF" : undefined, orig: buf.join(" ").replace(/\s+/g, " ").trim(), tcIn: pendingTc, page: cuePage, pi: cuePi, pageEst: cueEst || undefined })); buf = []; };
    raw.forEach((l, idx) => {
      if (header && idx === 0) return;
      const s = l.trim();
      if (delim || csvLike) {
        const cells = delim ? l.split("\t") : splitCsv(l);
        const r = parseRow(cells, fps);
        const prev = lines[lines.length - 1];
        if (r && delim && !l.includes("\t") && !prev) return; // título antes de la tabla
        if (r && r.tcIn == null && !r.char && prev && (prev.tcIn != null || prev.char)) { prev.orig += " " + r.orig; return; } // renglón partido
        if (r) lines.push(mk({ ...r, mode: OFF_RE.test(r.char) || OFF_RE.test(r.orig) ? "OFF" : undefined, char: cleanChar(r.char), page: pageAt(idx), pi: piAt(idx), pageEst: estAt(idx) || undefined }));
        return;
      }
      if (screenplay) {
        if (!s) { flush(); pendingChar = null; pendingTc = null; return; }
        const tm = s.match(TC_START); let body = s;
        if (tm && tm[0].trim() && /\d/.test(tm[1])) { pendingTc = tcToSec(tm[1], fps); body = s.slice(tm[0].length); if (!body) return; }
        if (isCue(body)) { flush(); pendingChar = body; cuePage = pageAt(idx); cuePi = piAt(idx); cueEst = estAt(idx); return; }
        if (pendingChar) buf.push(body);
        return;
      }
      if (!s) return;
      if (/^(p[aá]g(ina)?\.?|page)\s*\d+/i.test(s) || /^\d{1,4}\.?$/.test(s)) return;
      let tcIn = null, tcOut = null, body = plain ? s.replace(/\t+/g, " ") : s;
      const tm = s.match(TC_START);
      if (tm && tm[0].trim()) { tcIn = tcToSec(tm[1], fps); tcOut = tm[2] ? tcToSec(tm[2], fps) : null; body = s.slice(tm[0].length); }
      let char = "";
      const cm = body.match(/^([A-ZÁÉÍÓÚÑ0-9][^:：]{0,38}?)\s*[:：]\s*(.+)$/);
      if (cm && !/\d:\d/.test(cm[1])) { char = cm[1]; body = cm[2]; }
      else if (isCue(body) && !tcIn) { pendingChar = body; return; }
      else if (pendingChar && !char) { char = pendingChar; }
      if (!body.trim()) { if (char) pendingChar = char; return; }
      lines.push(mk({ tcIn, tcOut, char: cleanChar(char), mode: OFF_RE.test(char) || OFF_RE.test(body) ? "OFF" : undefined, orig: body.trim(), page: pageAt(idx), pi: piAt(idx), pageEst: estAt(idx) || undefined }));
    });
    if (screenplay) flush();
    lines.pages = pageList || undefined;
    return lines;
  }
  function splitCsv(l) {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === "," || c === ";") { out.push(cur); cur = ""; } else cur += c;
    }
    out.push(cur); return out;
  }
  function parseHtml(html, fps) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const parts = [];
    for (const el of doc.body.children) {
      if (el.tagName === "TABLE") {
        for (const tr of el.querySelectorAll("tr")) parts.push([...tr.children].map((td) => td.textContent.replace(/\s+/g, " ").trim()).join("\t"));
        parts.push("");
      } else parts.push(el.textContent);
    }
    const txt = parts.join("\n");
    // si hay tablas, solo se leen las filas; si no, texto normal
    const hasTable = doc.querySelector("table");
    if (hasTable) return parseText(parts.filter((p) => p.includes("\t")).join("\n"), fps);
    return parseText(txt, fps);
  }
  function parseFdx(xml, fps) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const out = []; let ch = null, paren = "";
    for (const p of doc.querySelectorAll("Content > Paragraph")) {
      const type = p.getAttribute("Type"), text = [...p.querySelectorAll("Text")].map((x) => x.textContent).join("").trim();
      if (type === "Character") { ch = text; paren = ""; }
      else if (type === "Parenthetical") paren = text;
      else if (type === "Dialogue" && ch && text) { const prev = out[out.length - 1]; if (prev && prev._ch === ch && prev._open) prev.orig += " " + text; else out.push({ ...mk({ char: cleanChar(ch), mode: OFF_RE.test(ch) ? "OFF" : undefined, orig: (paren ? paren + " " : "") + text }), _ch: ch, _open: true }); paren = ""; }
      else { ch = null; if (out.length) out[out.length - 1]._open = false; }
    }
    return out.map(({ _ch, _open, ...l }) => l);
  }
  function parseFile(f, fps) {
    if (f.ext === "json") { const p = JSON.parse(f.text); return p; }
    if (f.html) return { lines: parseHtml(f.html, fps) };
    if (f.ext === "fdx") return { lines: parseFdx(f.text, fps) };
    if (f.ext === "rtf") return { lines: parseText(f.text.replace(/\\par[d]?/g, "\n").replace(/\\tab/g, "\t").replace(/\{\\[^{}]*\}|\\[a-z]+-?\d* ?|[{}]/g, ""), fps) };
    return { lines: parseText(f.text, fps) };
  }

  /* ---------- tiempos estimados si el guion no trae timecode ---------- */
  function timed(lines, fps, startSec) {
    let t = 0;
    return lines.map((l) => {
      const syl = Math.max(2, window.ADAPT.analyze(l.adapt || l.orig).syl);
      const dur = Math.max(1, syl / 5);
      let tin = l.tcIn != null ? l.tcIn - startSec : t;
      if (tin < 0) tin = l.tcIn;
      const tout = l.tcOut != null ? l.tcOut - startSec : tin + dur;
      t = tout + 0.5;
      return { ...l, tin, tout: Math.max(tout, tin + 0.5), est: l.tcIn == null, hasOut: l.tcOut != null };
    }).map((l, i, arr) => { // que una línea no se pise con la siguiente
      const nx = arr[i + 1];
      if (!l.hasOut && nx && nx.tin > l.tin && l.tout > nx.tin - 0.05) l.tout = Math.max(l.tin + 0.3, nx.tin - 0.05);
      return l;
    });
  }

  /* ---------- exportación ---------- */
  const one = (s) => String(s || "").replace(/[\t\r\n]+/g, " ").trim();
  const noteHead = (n) => `${window.DATA.TYPES[n.tipo] || n.tipo}${n.figura ? ": " + n.figura : ""}`;
  const strat = (n) => (n.estrategia && window.DATA.STRAT[n.estrategia]) || "";
  const noteTxt = (l) => l.notes.map((n) => `[${noteHead(n)}] ${n.original ? "«" + n.original + "» → " : ""}${n.decision ? "«" + n.decision + "». " : ""}${strat(n) && n.estrategia !== "adaptacion" ? strat(n) + ". " : ""}${n.explicacion}`).join(" | ");

  function audition(lines, fps, start) {
    const rows = ["Name\tStart\tDuration\tTime Format\tType\tDescription"];
    timed(lines, fps, start).forEach((l, i) => {
      const name = one(`${i + 1}. ${l.char ? l.char + ": " : ""}${l.adapt || l.orig}`).slice(0, 250);
      const desc = one(`ORIGINAL: ${l.orig}${l.notes.length ? " || NOTAS: " + noteTxt(l) : ""}${l.est ? " || (tiempo estimado)" : ""}`);
      rows.push([name, secToDecimal(l.tin), secToDecimal(Math.max(0, l.tout - l.tin)), "decimal", "Cue", desc].join("\t"));
    });
    return rows.join("\r\n") + "\r\n";
  }
  function ptText(lines, fps, start, title) {
    const rows = [`TÍTULO:\t${title || ""}`, `FPS:\t${fps}`, "", "#\tTC ENTRADA\tTC SALIDA\tPERSONAJE\tON/OFF\tADAPTACIÓN\tORIGINAL\tNOTAS"];
    timed(lines, fps, start).forEach((l, i) => rows.push([i + 1, secToTc(l.tin + start, fps), secToTc(l.tout + start, fps), one(l.char), l.mode, one(l.adapt), one(l.orig), one(noteTxt(l))].join("\t")));
    return rows.join("\r\n") + "\r\n";
  }
  function srt(lines, fps, start, which = "adapt") {
    return timed(lines, fps, start).map((l, i) => `${i + 1}\n${secToSrt(l.tin)} --> ${secToSrt(l.tout)}\n${l.char ? l.char + ": " : ""}${(which === "adapt" ? l.adapt || l.orig : l.orig)}\n`).join("\n");
  }
  /* MIDI estándar con eventos de marcador: Pro Tools los convierte en marcadores al importar el MIDI (120 BPM) */
  function midi(lines, fps, start) {
    const PPQ = 960, TPS = PPQ * 2; // 120 BPM => 2 negras por segundo
    const vlq = (n) => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
    // Latin-1: los lectores de MIDI (Pro Tools incluido) no esperan UTF-8; lo que no cabe se escribe sin tilde
    const utf = (s) => [...String(s)].map((ch) => { const c = ch.charCodeAt(0); if (c < 256) return [c]; const b = ch.normalize("NFD")[0]; return b.charCodeAt(0) < 256 ? [b.charCodeAt(0)] : [63]; }).flat();
    const ev = [];
    ev.push([0, [0xff, 0x51, 0x03, 0x07, 0xa1, 0x20]]); // tempo 500000 µs/negra = 120 BPM
    ev.push([0, [0xff, 0x58, 0x04, 4, 2, 24, 8]]);
    ev.push([0, [0xff, 0x03, ...vlq(utf("Adaptacion").length), ...utf("Adaptacion")]]);
    timed(lines, fps, start).forEach((l, i) => {
      const txt = one(`${i + 1} ${l.char ? l.char + ": " : ""}${l.adapt || l.orig}`).slice(0, 120);
      const d = utf(txt);
      ev.push([Math.round(l.tin * TPS), [0xff, 0x06, ...vlq(d.length), ...d]]);
    });
    ev.sort((a, b) => a[0] - b[0]);
    const trk = []; let last = 0;
    for (const [t, data] of ev) { trk.push(...vlq(t - last), ...data); last = t; }
    trk.push(0, 0xff, 0x2f, 0);
    const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    const bytes = [0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, 0, 0, 1, (PPQ >> 8) & 255, PPQ & 255, 0x4d, 0x54, 0x72, 0x6b, ...u32(trk.length), ...trk];
    let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }
  const h = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function notesHtml(l) {
    return l.notes.map((n) => `<p style="margin:2px 0"><b>${h(noteHead(n))}:</b> ${n.original ? "«" + h(n.original) + "» → " : ""}${n.decision ? "«" + h(n.decision) + "». " : ""}${h(n.explicacion)}</p>`).join("");
  }
  // página del guion, con aviso si es calculada
  const pgOf1 = (l) => (l.page != null ? `${l.pageEst ? "≈ " : ""}${l.page}` : "");
  function wordDoc(lines, fps, start, ctx) {
    const rows = timed(lines, fps, start).map((l, i) => `<tr><td>${h(pgOf1(l))}</td><td>${i + 1}</td><td style="white-space:nowrap">${h((l.est ? "≈ " : "") + secToTc(l.tin + start, fps))}<br>${h(secToTc(l.tout + start, fps))}</td><td><b>${h(l.char)}</b><br><small>${l.mode}</small></td><td>${h(l.adapt)}</td><td style="color:#555">${h(l.orig)}</td><td style="font-size:9pt">${notesHtml(l)}</td></tr>`).join("");
    const anyEst = timed(lines, fps, start).some((l) => l.est);
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${h(ctx.title)}</title>
<style>body{font-family:Arial;font-size:11pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px;vertical-align:top}th{background:#eee}@page{size:landscape;margin:1.5cm}</style></head><body>
<h1>${h(ctx.title || "Guion adaptado")}</h1><p>Adaptación a español neutro latinoamericano · Idioma original: ${h(ctx.lang)} · Tono: ${h(ctx.tone)} · ${fps} fps${anyEst ? " · ≈ = tiempo estimado (el guion no traía timecode)" : ""}</p>
<table><tr><th>Pág.</th><th>#</th><th>TC entrada<br>TC salida</th><th>Personaje</th><th>Adaptación</th><th>Original</th><th>Notas de adaptación</th></tr>${rows}</table>
${glossHtml(ctx.glossary)}</body></html>`;
  }
  /* Guion con tiempos en texto simple, para leer en cabina o en el celular */
  function transcript(lines, fps, start, ctx) {
    const T = timed(lines, fps, start), out = [`${(ctx.title || "Guion").toUpperCase()} · GUION ADAPTADO CON TIEMPOS`, `Español neutro latinoamericano · ${fps} fps${T.some((l) => l.est) ? " · ≈ = tiempo estimado" : ""}`, ""];
    T.forEach((l, i) => {
      out.push(`#${i + 1}${l.page != null ? `  Pág. ${pgOf1(l)}` : ""}  ${l.est ? "≈ " : ""}${secToTc(l.tin + start, fps)} → ${secToTc(l.tout + start, fps)}   ${l.char || "—"}${l.mode === "OFF" ? " (OFF)" : ""}`);
      out.push(`    ${one(l.adapt || l.orig)}`);
      if (l.adapt) out.push(`    Original: ${one(l.orig)}`);
      if (l.notes.length) out.push(`    Notas: ${one(noteTxt(l))}`);
      out.push("");
    });
    return out.join("\r\n");
  }
  /* ZIP sin compresión (sin librerías) para entregar varios archivos juntos */
  function zip(files) {
    const enc = new TextEncoder(), CRC = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
    const crc = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
    const parts = [], central = []; let off = 0;
    const le = (n, b) => { const a = []; for (let i = 0; i < b; i++) a.push((n >>> (8 * i)) & 255); return a; };
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = f.base64 ? Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0)) : enc.encode((f.bom ? "\ufeff" : "") + f.data);
      const c = crc(data), common = [...le(20, 2), ...le(0x800, 2), ...le(0, 2), ...le(dt, 2), ...le(dd, 2), ...le(c, 4), ...le(data.length, 4), ...le(data.length, 4), ...le(name.length, 2), ...le(0, 2)];
      const head = new Uint8Array([0x50, 0x4b, 3, 4, ...common, ...name]);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...le(20, 2), ...common, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(off, 4), ...name]));
      parts.push(head, data); off += head.length + data.length;
    }
    const cdLen = central.reduce((a, x) => a + x.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...le(files.length, 2), ...le(files.length, 2), ...le(cdLen, 4), ...le(off, 4), 0, 0]);
    const all = [...parts, ...central, end]; let bin = "";
    for (const u of all) for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function glossHtml(g) { return g && g.length ? `<h2>Glosario de términos fijados</h2><table><tr><th>Original</th><th>Adaptado</th><th>Motivo</th></tr>${g.map((x) => `<tr><td>${h(x.original)}</td><td><b>${h(x.adaptado)}</b></td><td>${h(x.motivo)}</td></tr>`).join("")}</table>` : ""; }
  /* Informe para entregar al cliente: qué se adaptó exactamente y por qué */
  function metric(l) {
    if (!l.adapt || !l.osyl) return { txt: "", cls: "" };
    const d = l.syl - l.osyl;
    return { d, txt: `${l.osyl} → ${l.syl} sílabas (${d === 0 ? "exacta" : (d > 0 ? "+" : "−") + Math.abs(d)})`, cls: d >= 0 && d <= 3 ? "ok" : "no" };
  }
  // idioma del guion por sus palabras más comunes
  function detectLang(t) {
    t = " " + String(t).slice(0, 60000).toLowerCase().replace(/[^\p{L}'\s]/gu, " ").replace(/\s+/g, "  ") + " ";
    if (/[\u3040-\u30ff]/.test(t)) return "japonés"; if (/[\uac00-\ud7a3]/.test(t)) return "coreano";
    const W = { "inglés": "the you and is it to that what we i'm don't this", "español": "el que no de la y es en los qué está pero", "portugués": "não que você uma é eu isso está com ele mas", "francés": "je vous est pas le les des c'est une et nous qu'il", "italiano": "che non è il di sono per una mi ti questo ho", "alemán": "ich und nicht das ist du die der es wir ein was" };
    const n = (w) => t.split(` ${w} `).length - 1, sc = Object.entries(W).map(([k, v]) => [k, v.split(" ").reduce((a, w) => a + n(w), 0)]).sort((a, b) => b[1] - a[1]);
    if (sc[0][1] < 3 || sc[0][1] < sc[1][1] * 1.3) return "";
    if (sc[0][0] !== "español") return sc[0][0];
    return /\s(vosotros|vosotras|os|vuestro|vuestra|habéis|estáis|sois|tenéis|queréis|vais|tío|joder|coged|venid)\s/.test(t) ? "español de España" : "español regional";
  }
  // Cambio fuerte: el que el cliente notaría. La IA lo marca; la persona puede ponerlo o quitarlo con «En el informe».
  const FUERTE = new Set(["juego_de_palabras", "referencia_cultural", "groseria", "modismo", "unidades_medidas", "cancion", "nombre_propio"]);
  function strong(n) {
    if (n.inf != null) return n.inf;
    if (n.cambio_fuerte != null) return !!n.cambio_fuerte;
    return n.estrategia === "recreacion" || n.estrategia === "equivalente_idiomatico" || (FUERTE.has(n.tipo) && n.estrategia !== "se_mantiene");
  }
  function report(lines, fps, start, ctx) {
    const T = window.DATA.TYPES, fecha = new Date().toLocaleDateString("es", { year: "numeric", month: "long", day: "numeric" });
    const rows = [], paged = lines.some((l) => l.page), pgs = new Set(), chars = new Set();
    lines.forEach((l, i) => {
      if (l.estado === "quitada") return;
      const ns = l.notes.filter(strong); if (!ns.length || !l.adapt) return;
      if (l.page) pgs.add(l.page); chars.add(l.char);
      rows.push(`<tr><td class="n">${h(l.page || "")}</td><td class="n">${i + 1}</td><td><b>${h(l.char) || "Sin personaje"}</b>${l.tcIn != null ? `<br><small>${h(secToTc(l.tcIn, fps))}</small>` : ""}</td><td>${h(l.orig)}</td><td><b>${h(l.adapt)}</b></td><td>${ns.map((n) => `<p>${n.original && n.decision && n.original !== l.orig ? `«${h(n.original)}» → «${h(n.decision)}». ` : ""}${h(n.explicacion)}${n.tipo !== "otro" ? ` <small>(${h((T[n.tipo] || n.tipo).toLowerCase())})</small>` : ""}</p>`).join("")}</td></tr>`);
    });
    const crit = (t) => { const L = String(t || "").split("\n").map((x) => x.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean); return L.length ? `<ul>${L.map((x) => { const m = x.match(/^([^:]{3,60}):\s+(.+)$/); return `<li>${m ? `<b>${h(m[1])}:</b> ${h(m[2])}` : h(x)}</li>`; }).join("")}</ul>` : ""; };
    const cli = (ctx.libre ? `<p>El cliente da total libertad al estudio para adaptar.</p>` : "") + crit(ctx.client) || `<p class="mut">Sin exigencias registradas.</p>`;
    const nn = (n, a, b) => `${n} ${n === 1 ? a : b}`, idi = ctx.audio && ctx.audio !== ctx.lang ? `Guion recibido en ${h(ctx.lang)} · Audio original en ${h(ctx.audio)}` : `Idioma original: ${h(ctx.lang)}`;
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe de adaptación · ${h(ctx.title)}</title><style>
body{font-family:"Segoe UI",Arial,sans-serif;max-width:1080px;margin:28px auto;padding:0 28px;color:#1d1f26;font-size:10.5pt;line-height:1.45;background:#fff}
h1{font-size:22pt;margin:0}h2{font-size:13pt;margin:22px 0 8px;border-bottom:2px solid #1d1f26;padding-bottom:4px}
.meta{color:#555;margin:4px 0 0}.mut,small{color:#666}small{font-size:8.5pt}
table{border-collapse:collapse;width:100%;font-size:9.5pt}td,th{border:1px solid #cfd3dc;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef0f5;font-size:9pt}
tr{break-inside:avoid}thead{display:table-header-group}td p{margin:0 0 4px}td p:last-child{margin:0}.n{text-align:center;white-space:nowrap}
.crit{margin-top:14px}.crit td{width:50%;font-size:10pt}.crit ul{margin:0;padding-left:16px}.crit li{margin:0 0 3px}
.foot{color:#666;font-size:9pt;margin-top:24px;border-top:1px solid #cfd3dc;padding-top:8px}
@page{size:landscape;margin:12mm}@media print{body{margin:0;padding:0;max-width:none}}
</style></head><body>
<h1>Informe de adaptación</h1><p class="meta"><b>${h(ctx.title || "Guion")}</b>${ctx.cap ? ` · Capítulo ${h(ctx.cap)}` : ""} · Adaptación al español neutro latinoamericano para doblaje · ${fecha}</p>
<p class="meta">${idi} · Público: ${h(ctx.tone)}${ctx.studio ? ` · Estudio: ${h(ctx.studio)}` : ""}</p>
${ctx.ia && ctx.ia.tipo === "autorizado" ? `<p class="meta">Uso de IA autorizado por ${h(ctx.ia.persona)}, de ${h(ctx.ia.titular)}, el ${h(ctx.ia.fecha.split("-").reverse().join("/"))} para «${h(ctx.ia.titulo)}». Alcance: ${h(ctx.ia.alcance)}.</p>` : ""}
<table class="crit"><tr><th>Criterios del cliente</th><th>Criterios del estudio</th></tr><tr><td>${cli}</td><td>${crit(ctx.crit) || `<p class="mut">Sin criterios registrados.</p>`}</td></tr></table>
<h2>Cambios importantes y su porqué</h2>
${rows.length ? `<p class="meta" style="margin-bottom:8px">${nn(rows.length, "línea con cambios importantes", "líneas con cambios importantes")}${paged ? ` en ${nn(pgs.size, "página", "páginas")}` : ""}, de ${nn(chars.size, "personaje", "personajes")}. Las demás líneas siguen de cerca el original y no se listan.</p>
<table><thead><tr><th>Pág.</th><th>Línea</th><th>Personaje</th><th>Original</th><th>Adaptación</th><th style="width:34%">Por qué se cambió</th></tr></thead><tbody>${rows.join("")}</tbody></table>` : `<p class="mut">${lines.some((l) => l.adapt) ? "No hay cambios importantes en esta adaptación." : "El guion todavía no está adaptado."}</p>`}
<p class="foot">${lines.some((l) => l.pageEst) ? "Las páginas son calculadas porque el archivo no traía numeración. " : ""}Informe generado con Adaptador Neutro · Voces en Acción.</p></body></html>`;
  }
  // nombres de personaje que el OCR leyó mal («VVOZ NARRADOR») se juntan con el nombre parecido más común
  function mergeNames(lines) {
    const c = {}; lines.forEach((l) => l.char && (c[l.char] = (c[l.char] || 0) + 1));
    const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
    const map = {}, names = Object.keys(c).sort((a, b) => c[b] - c[a]);
    const plain = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(EL|LA|LOS|LAS|THE)\s+/, "");
    // mismo nombre con o sin tilde (GARCES / GARCÉS) o con artículo (EL TARTA / TARTA): se queda el que tiene tilde, o el más usado
    names.forEach((n) => { const twin = names.find((m) => m !== n && !map[m] && plain(m) === plain(n) && (/[ÁÉÍÓÚÑ]/.test(m) && !/[ÁÉÍÓÚÑ]/.test(n) || c[m] > c[n] || (c[m] === c[n] && m.length < n.length))); if (twin) map[n] = twin; });
    names.forEach((n) => { if (map[n]) return; const best = names.find((m) => m !== n && c[m] >= 3 * c[n] && !map[m] && lev(n, m) <= Math.max(1, Math.floor(m.length / 6))); if (best) map[n] = best; });
    lines.forEach((l) => { if (map[l.char]) l.char = map[l.char]; });
    return lines;
  }
  return { detectLang, strong, pageLabels, mergeNames, tcToSec, secToTc, parseFile, parseText, audition, ptText, srt, midi, wordDoc, transcript, zip, report, timed };
})();
