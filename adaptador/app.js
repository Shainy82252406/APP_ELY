/* Adaptador Neutro: interfaz */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const A = window.ADAPT, D = window.DATA, F = window.FMT;
  const REG_ALL = [...A.REG, ...D.REG_EXTRA];
  const BATCH = 25;
  const SHORT = { figura_retorica: "Figura retórica", regionalismo: "Regionalismo", modismo: "Modismo", juego_de_palabras: "Juego de palabras", referencia_cultural: "Referencia cultural", groseria: "Lenguaje fuerte", registro: "Tono", sincronia: "Sincronía", nombre_propio: "Nombre propio", unidades_medidas: "Medidas y dinero", cancion: "Canción o rima", onomatopeya: "Onomatopeya", gramatica: "Tú / ustedes", otro: "Otro" };
  const IC = { lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',down: '<path d="M6 9l6 6 6-6"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 14l3-3 3 3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    warn: '<path d="M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

  let S = { lines: [], glossary: [], sel: -1, file: "" };
  let busy = new Set(), autoOff = false, prio = -1, running = false, cancelled = false, exported = false, runMsg = "";

  // idioma que hablan los actores, cuando el guion llegó en otro (por ejemplo: guion en inglés, audio en alemán)
  const otherAudio = () => !!$("cAudio").value && $("cAudio").value !== $("cLang").value;
  const studio = () => PROD.meta().critEstudio ?? localStorage.getItem("an_crit") ?? D.CRIT;
  const ctx = () => ({ ia: S.ia, title: $("cTitle").value.trim(), lang: $("cLang").value, audio: otherAudio() ? $("cAudio").value : "", libre: !!PROD.meta().critLibre, crit: studio(), studio: PROD.meta().productora, cap: PROD.meta().capitulo, syn: $("cSyn").value.trim(), tone: $("cTone").value, client: $("cClient").value.trim(), fps: +$("cFps").value, start: F.tcToSec($("cStart").value, +$("cFps").value) || 0, glossary: S.glossary });
  const status = (t) => ($("status").textContent = t);
  const prog = (i, n) => ($("prog").innerHTML = n ? `<div class="pbar"><i style="width:${Math.round((i / n) * 100)}%"></i></div>` : "");
  let toastT;
  function toast(t) { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 3500); }

  /* ---------- diálogos ---------- */
  function dialog(html, onOk) {
    const d = $("dlg"); $("dlgForm").innerHTML = html; d.returnValue = ""; d.showModal();
    // se cierra desde el clic y no con el envío del formulario, que algunos visores bloquean
    $("dlgForm").onsubmit = (e) => e.preventDefault();
    $("dlgForm").onclick = (e) => { const b = e.target.closest("button"); if (!b || b.type !== "submit") return; e.preventDefault(); if (b.value === "ok" && onOk && onOk() === false) return; if (d.open) d.close(b.value); };
  }
  const say = (title, text) => dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button value="cancel" class="pri">Entendido</button></div>`);
  function ask(title, text, opts) { // opts: [[valor, etiqueta, clase]]
    return new Promise((res) => {
      dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns">${opts.map(([v, l, c]) => `<button value="${v}" class="${c || ""}">${esc(l)}</button>`).join("")}</div>`);
      $("dlg").addEventListener("close", () => res($("dlg").returnValue), { once: true });
    });
  }

  /* ---------- análisis local (sin IA) ---------- */
  function enSyl(t) { return (String(t).toLowerCase().match(/[a-z']+/g) || []).reduce((n, w) => { w = w.replace(/'/g, ""); let s = (w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g) || []).length; return n + Math.max(1, s); }, 0); }
  // otros idiomas: conteo aproximado por grupos de vocales (en japonés, por kana)
  function anySyl(t, lang) {
    if (/^español/.test(lang)) return A.analyze(t).syl;
    if (lang === "inglés") return enSyl(t);
    if (lang === "japonés") return /[\u4e00-\u9fff]/.test(t) ? 0 : (String(t).match(/[\u3041-\u3096\u30a1-\u30fa\u30fc]/g) || []).filter((c) => !/[ゃゅょャュョぁぃぅぇぉァィゥェォ]/.test(c)).length;
    if (lang === "coreano") return (String(t).match(/[\uac00-\ud7a3]/g) || []).length;
    let w = String(t).toLowerCase(); if (lang === "francés") w = w.replace(/(?<=[a-zà-ÿ]{2})(e|es|ent)(?![a-zà-ÿ])/g, "");
    return (w.match(/[aeiouyà-æè-ïò-öø-üýÿœ]+/g) || []).length;
  }
  const isEs = () => /^español/.test($("cLang").value);
  const esAudio = () => (otherAudio() ? /^español/.test($("cAudio").value) : isEs());
  // con otro idioma de audio, el guion que llegó no sirve para medir: cuenta lo que dice el actor, o nada si aún no se sabe
  const origSyl = (l) => (otherAudio() ? (l.audio ? anySyl(l.audio, $("cAudio").value) : 0) : anySyl(l.orig, $("cLang").value));
  // regla de métrica: mismas sílabas que el original o entre 1 y 3 más
  const MAXPLUS = 3;
  const metricOk = (l) => { const d = l.syl - l.osyl; return d >= 0 && d <= MAXPLUS; };
  function regionalsIn(text) { const low = " " + String(text).toLowerCase().replace(/[^a-záéíóúüñ\s]/g, " ") + " "; return REG_ALL.filter(([w]) => low.includes(" " + w + " ")); }
  function check(l) {
    const w = [];
    l.syl = l.adapt ? A.analyze(l.adapt).syl : 0;
    l.osyl = (!!l.osylFor === otherAudio() && (!otherAudio() || l.osylFor === $("cAudio").value) && l.osylAI) || origSyl(l);
    if (l.adapt) {
      regionalsIn(l.adapt).forEach(([wd, n, why]) => w.push(`Quedó «${wd}» en la adaptación. Mejor «${n}». ${why}`));
      A.grammar(l.adapt).forEach((g) => w.push(g));
      const d = l.syl - l.osyl;
      if (l.osyl >= 1 && d < 0) w.push(`Métrica: el original tiene ${l.osyl} sílabas y la adaptación ${l.syl}. Faltan ${-d}: debe tener las mismas o hasta ${MAXPLUS} más.`);
      if (l.osyl >= 1 && d > MAXPLUS) w.push(`Métrica: el original tiene ${l.osyl} sílabas y la adaptación ${l.syl}. Se pasa por ${d}; el máximo permitido es ${MAXPLUS} de más.`);
      if (l.mode === "ON" && esAudio() && (l.audio || !otherAudio())) { const c = A.compare(otherAudio() ? l.audio : l.orig, l.adapt, true); c.miss.slice(0, 2).forEach((x) => w.push(`Labios: cerca de la sílaba ${x + 1} el actor cierra la boca (M, B o P).`)); }
    }
    l.warn = w;
    // pistas del original cuando todavía no hay notas de IA
    l.hints = l.notes.length ? [] : D.EN.filter(([re]) => re.test(l.orig)).map(([re, tipo, sug, why]) => ({ tipo, original: (l.orig.match(re) || [""])[0], decision: sug, explicacion: why, auto: true }));
    if (isEs()) regionalsIn(l.orig).forEach(([wd, n, why]) => l.notes.length || l.hints.push({ tipo: "regionalismo", original: wd, decision: n, explicacion: why, auto: true }));
    return l;
  }
  const allNotes = (l) => [...l.notes, ...(l.hints || [])];

  /* ---------- pintar ---------- */
  const hue = (name) => { let h = 0; for (const c of name || "?") h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  function visible(l) {
    const q = $("fSearch").value.trim().toLowerCase(), ty = $("fType").value;
    if (q && !(`${l.char} ${l.orig} ${l.adapt}`.toLowerCase().includes(q))) return false;
    if (ty && !allNotes(l).some((n) => n.tipo === ty)) return false;
    if ($("fWarn").checked && !(l.warn || []).length) return false;
    if ($("fUnrev").checked && l.rev) return false;
    return true;
  }
  function fitHtml(l) {
    if (l.adapt && !l.osyl && otherAudio()) return `<span class="fit" title="Falta saber qué dice el actor en ${esc($("cAudio").value)}">Métrica: falta el audio en ${esc($("cAudio").value)}</span>`;
    if (!l.adapt || !l.osyl) return "";
    const d = l.syl - l.osyl, t = `Sílabas del original: ${l.osyl}${l.osylAI ? "" : " (conteo aproximado)"}. Adaptación: ${l.syl}. Regla: iguales o hasta ${MAXPLUS} más.`;
    if (d === 0) return `<span class="fit ok" title="${t}">${ic("check")} Métrica exacta · ${l.syl} sílabas</span>`;
    if (metricOk(l)) return `<span class="fit ok" title="${t}">${ic("check")} Métrica ${l.osyl} → ${l.syl} (+${d})</span>`;
    return `<span class="fit warn" title="${t}">${ic("warn")} Métrica ${l.osyl} → ${l.syl} (${d > 0 ? "+" + d : "−" + -d})</span>`;
  }
  // propuestas de la IA más la del usuario: la elegida es el texto final de la línea
  const isMine = (l) => !!l.adapt && !(l.props || []).some((p) => p.texto === l.adapt);
  function propsHtml(l, i) {
    const chip = (t) => { if (!l.osyl) return ""; const d = A.analyze(t).syl - l.osyl; return `<em class="${d >= 0 && d <= MAXPLUS ? "ok" : "warn"}" title="Sílabas frente al original">${d === 0 ? "exacta" : (d > 0 ? "+" : "−") + Math.abs(d) + " síl."}</em>`; };
    const mine = isMine(l), mt = mine ? l.adapt : l.mine || "";
    return `<div class="props"><small class="cap">Elige una</small>${l.props.map((p, k) => `<button class="prop${p.texto === l.adapt ? " on" : ""}" data-prop="${i}:${k}" title="${esc(p.porque || "")}"><i>${k + 1}</i><span>${esc(p.texto)}<small>${esc(p.enfoque || "")}${k === 0 ? " · recomendada" : ""}</small></span>${chip(p.texto)}</button>`).join("")}
<div class="prop mine${mine ? " on" : ""}"><i>${ic("pen")}</i><input data-mine="${i}" value="${esc(mt)}" placeholder="Escribe la tuya" aria-label="Tu propuesta para la línea ${i + 1}">${mt ? chip(mt) : ""}${mine ? "" : `<button class="sm2" data-usemine="${i}">${mt || !l.adapt ? "Usar la mía" : "Editar la elegida"}</button>`}</div></div>`;
  }
  function pick(l, text, p) { // cambia el texto final y su explicación para el informe
    l.adapt = text;
    if (!l.notes0) l.notes0 = l.notes;
    const k = l.props.indexOf(p);
    l.notes = k === 0 ? l.notes0 : [{ tipo: "otro", figura: "", estrategia: "adaptacion", original: l.orig, decision: text, explicacion: p ? p.porque || p.enfoque : "Propuesta del equipo de adaptación.", cambio_fuerte: l.notes0.some(F.strong) }];
    check(l); shut(S.lines.indexOf(l));
  }
  // elegida la opción, la línea se cierra y queda solo el texto final
  function shut(i) { S.sel = -1; render(); const b = $("rows").querySelector(`.card[data-i="${i}"] .box`); if (b) b.focus({ preventScroll: true }); }
  // lugar de cada línea en el documento: página (con la numeración del guion) y renglón de diálogo dentro de ella
  let pos = new Map(), lastPg = "";
  function places() {
    const cols = PROD.pageCols(), n = new Map(); lastPg = cols.length ? cols[cols.length - 1].label : ""; pos = new Map();
    S.lines.forEach((l) => { if (l.page == null) return; const k = String(l.pi ?? l.page), c = (n.get(k) || 0) + 1; n.set(k, c); pos.set(l, { k, c }); });
    pos.count = n;
  }
  const pgTxt = (l) => `${l.pageEst ? "≈ " : ""}Pág. ${esc(l.page)}`;
  // la numeración impresa del guion puede no coincidir con las hojas del PDF: se dicen las dos
  const sheet = (l) => { const c = S.pages || [], tot = c.length ? c[c.length - 1].i : 0; return !l.pageEst && l.pi && String(l.pi) !== String(l.page) ? ` · hoja ${l.pi}${tot ? ` de ${tot}` : ""} del PDF` : ""; };
  const placeHtml = (l, full) => { const p = pos.get(l); return p ? `<span class="tc pg" title="${l.pageEst ? "Página calculada: el archivo no traía numeración" : "Página con la numeración del guion"}">${pgTxt(l)}${full && lastPg ? ` de ${esc(lastPg)}` : ""} · línea ${p.c}${full ? ` de ${pos.count.get(p.k)} en la página${sheet(l)}` : ""}</span>` : ""; };
  function cardHtml(l, i) {
    const fps = +$("cFps").value, notes = allNotes(l), sel = i === S.sel, fit = fitHtml(l);
    const av = `<span class="num">${i + 1}</span><span class="av" style="background:hsl(${hue(l.char)} 55% 42%)">${esc((l.char || "?")[0])}</span><span class="who">${esc(l.char) || "Sin personaje"}</span>`;
    const cls = `${(l.warn || []).length ? " haswarn" : ""}${PROD.cardClass(l)}`;
    if (!sel) {
      const d = l.syl - l.osyl, m = l.adapt && l.osyl ? `<span class="fit ${metricOk(l) ? "ok" : "warn"}" title="Sílabas del original: ${l.osyl}. Adaptación: ${l.syl}.">${ic(metricOk(l) ? "check" : "warn")}${d ? (d > 0 ? "+" : "−") + Math.abs(d) + " síl." : "exacta"}</span>` : "";
      const t = l.adapt ? esc(l.adapt) : `<em>${busy.has(l) ? "Pensando 2 propuestas…" : autoOn() ? "Las propuestas salen solas" : iaOn() ? "Toca para adaptar" : "Toca para escribir"}</em>`;
      return `<article class="card shut${cls}" data-i="${i}"><div class="chead">${av}${placeHtml(l)}${l.tcIn != null ? `<span class="tc">${F.secToTc(l.tcIn, fps)}</span>` : ""}</div><div class="orig">${esc(l.orig)}</div><button class="box${busy.has(l) ? " wait" : ""}" aria-expanded="false" title="Ver las opciones"><span>${t}</span>${ic("down")}</button><div class="cst">${m}${l.rev ? `<span class="fit ok">${ic("check")}Revisada</span>` : ""}</div></article>`;
    }
    const why = notes.map((n) => `<div class="note t-${n.tipo}"><span class="tag t-${n.tipo}">${esc(SHORT[n.tipo] || n.tipo)}</span>
<div class="dec">${n.figura ? `<span class="fig">${esc(n.figura.charAt(0).toUpperCase() + n.figura.slice(1))}:</span> ` : ""}${n.original ? `<s>«${esc(n.original)}»</s>` : ""}${n.decision ? ` → <b>«${esc(n.decision)}»</b>` : ""}${n.auto || !l.notes.includes(n) ? "" : `<label class="inf"><input type="checkbox" data-inf="${i}:${l.notes.indexOf(n)}"${F.strong(n) ? " checked" : ""}> En el informe</label>`}${n.estrategia && n.estrategia !== "adaptacion" && D.STRAT[n.estrategia] ? `<span class="st">${esc(D.STRAT[n.estrategia])}</span>` : ""}${n.auto ? " <em>(pista automática, aún sin IA)</em>" : ""}</div><p>${esc(n.explicacion)}</p></div>`).join("");
    const warn = (l.warn || []).length ? `<div class="wbox">${ic("warn")}<div>${l.warn.map((w) => `<p>${esc(w)}</p>`).join("")}</div></div>` : "";
    const alts = (l.props || []).length ? propsHtml(l, i) : l.alts.length ? `<div class="alts">Otras formas de decirlo:${l.alts.map((a, k) => `<button class="alt" data-alt="${i}:${k}">${esc(a)}<span>Usar esta</span></button>`).join("")}</div>` : busy.has(l) ? `<div class="think"><span>Pensando 2 propuestas…</span><i></i><i></i></div>` : !iaOn() ? "" : `<div class="askp"><button${document.body.dataset.claude ? ' class="ai"' : ""} data-ask="${i}">${ic("spark")} ${document.body.dataset.claude ? "Ver 2 propuestas" : "Pedir 2 propuestas"}</button></div>`;
    const nw = (l.warn || []).length, nn = notes.length, has = (l.props || []).length > 0;
    const sum = [nw ? `${nw} ${nw === 1 ? "aviso" : "avisos"}` : "", nn ? `${nn} ${nn === 1 ? "explicación" : "explicaciones"}` : ""].filter(Boolean).join(" y ");
    const more = sum || l.adapt ? `<details class="more2${nw ? " w" : ""}"${$("fWarn").checked ? " open" : ""}><summary>${sum ? "Ver " + sum : "Explicar este cambio"}</summary>${warn}${why ? `<div class="why">${why}</div>` : ""}${l.adapt ? `<button class="link addwhy" data-addwhy="${i}">+ Explicar este cambio en el informe</button>` : ""}</details>` : "";
    return `<article class="card sel${cls}" data-i="${i}">
<div class="chead" data-shut>${av}
<button class="mode ${l.mode === "ON" ? "on" : ""}" data-mode="${i}" title="${l.mode === "ON" ? "En cámara: se ven los labios. Clic para cambiar a fuera de cámara." : "Fuera de cámara: no se ven los labios. Clic para cambiar a en cámara."}">${l.mode === "ON" ? "EN CÁMARA" : "FUERA DE CÁMARA"}</button>
${placeHtml(l, true)}${l.tcIn != null ? `<span class="tc">${F.secToTc(l.tcIn, fps)}</span>` : ""}${fit}<button class="x" data-del="${i}" title="Quitar esta línea">${ic("x")}</button><button class="up" data-shut title="Cerrar" aria-label="Cerrar la línea">${ic("down")}</button></div>
<div class="pair"><div><small>Original</small><div class="orig">${esc(l.orig)}</div>${otherAudio() ? `<label class="aud">Audio en ${esc($("cAudio").value)}${l.audio && !l.audioReal ? " (estimado por la IA)" : ""}<input data-aud="${i}" value="${esc(l.audio || "")}" placeholder="Lo que dice el actor. Si no lo tienes, la IA lo estima"></label>` : ""}${l.literal ? `<div class="lit">Literal: ${esc(l.literal)}</div>` : ""}</div>
<div>${has ? "" : `<small>Español neutro</small><div class="adapt" contenteditable="true" data-ed="${i}" spellcheck="true" lang="es" data-ph="Escribe aquí tu adaptación">${esc(l.adapt)}</div>`}${alts}</div></div>
${more}${PROD.cardCtl(l, i)}</article>`;
  }
  const MOB = () => matchMedia("(max-width:820px)").matches;
  function render() {
    const has = S.lines.length > 0;
    $("welcome").hidden = has; $("work").hidden = !has; $("bNew").hidden = !has;
    if (!has) { steps(); libsWelcome(); return; }
    let shown = 0, pg = null; places();
    const head = (l) => { const p = pos.get(l); if (!p || p.k === pg) return ""; pg = p.k; const n = pos.count.get(p.k); return `<div class="pgh" data-pg="${p.k}"><b>${l.pageEst ? "Página aproximada" : "Página"} ${esc(l.page)}</b>${lastPg ? ` de ${esc(lastPg)}` : ""}${sheet(l)}<span>${n} ${n === 1 ? "línea" : "líneas"}</span></div>`; };
    $("rows").className = "cards";
    $("rows").innerHTML = `<div class="lhead"><span>Personaje</span><span>Original</span><span>Español neutro</span></div>` + (S.lines.map((l, i) => (visible(l) ? (shown++, head(l) + cardHtml(l, i)) : "")).join("") || `<div class="nores">Ninguna línea coincide con el filtro. <button class="link" id="clr">Quitar filtros</button></div>`);
    if ($("clr")) $("clr").onclick = clearFilters;
    $("count").textContent = shown === S.lines.length ? `${shown} líneas` : `${shown} de ${S.lines.length} líneas`;
    const cols = [...new Map(S.lines.filter((l) => pos.has(l)).map((l) => [pos.get(l).k, l])).entries()];
    $("fPage").hidden = !cols.length; $("fPage").innerHTML = `<option value="">Ir a la página…</option>` + cols.map(([k, l]) => `<option value="${k}">Página ${esc(l.page)}</option>`).join("");
    renderSide(); steps();
    if (!$("prodView").hidden) PROD.view();
    if (!$("boothView").hidden) BOOTH.view();
    autoLater();
  }
  $("fPage").onchange = () => {
    const k = $("fPage").value; $("fPage").value = ""; if (!k) return;
    if (!$("rows").querySelector(`[data-pg="${k}"]`)) clearFilters(); // un filtro la tenía escondida
    const h = $("rows").querySelector(`[data-pg="${k}"]`), sc = document.querySelector(".center");
    sc.scrollBy({ top: h.getBoundingClientRect().top - (MOB() ? 0 : document.querySelector(".filters").getBoundingClientRect().height) - sc.getBoundingClientRect().top, behavior: "instant" });
  };
  function clearFilters() { tab("guion"); $("fSearch").value = ""; $("fType").value = ""; $("fWarn").checked = false; $("fUnrev").checked = false; render(); }
  function renderSide() {
    const c = {}; let warn = 0, done = 0;
    S.lines.forEach((l) => { allNotes(l).forEach((n) => (c[n.tipo] = (c[n.tipo] || 0) + 1)); if ((l.warn || []).length) warn++; if (l.adapt) done++; });
    const n = S.lines.length;
    const rv = S.lines.filter((l) => l.rev).length;
    $("summary").innerHTML = `<div class="big-n">${done} <small>de ${n} líneas adaptadas</small></div><div class="pbar"><i style="width:${n ? (done / n) * 100 : 0}%"></i></div>` + (rv ? `<p class="sm muted" style="margin:6px 0 0">${rv} de ${n} revisadas</p>` : "") +
      (warn ? `<button class="rev" id="bRev">${ic("warn")} ${warn} ${warn === 1 ? "línea para revisar" : "líneas para revisar"}</button>` : done ? `<div class="allgood">${ic("check")} Sin avisos pendientes</div>` : "");
    if ($("bRev")) $("bRev").onclick = () => { $("fWarn").checked = true; $("fType").value = ""; render(); };
    const cur = $("fType").value;
    $("types").innerHTML = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<button class="trow t-${k}${cur === k ? " on" : ""}" data-f="${k}" title="${esc(D.TYPES[k] || k)}"><i></i>${esc(SHORT[k] || k)}<b>${v}</b></button>`).join("") || `<p class="muted" style="font-size:12.5px;margin:0">Aparecerán aquí después de adaptar.</p>`;
    $("glossary").innerHTML = S.glossary.length ? S.glossary.map((g) => `<div title="${esc(g.motivo)}"><b>${esc(g.original)}</b> → ${esc(g.adaptado)}</div>`).join("") : `<p class="muted" style="font-size:12.5px;margin:0">Palabras que se traducen siempre igual en todo el guion: nombres, apodos, lugares.</p>`;
    if (document.body.dataset.claude) $("cAuto").checked = autoOn();
    $("bAI").hidden = autoOn() && S.lines.some(pend); // ya van saliendo solas
    $("bAI").innerHTML = `${ic("spark")} ${document.body.dataset.claude && done < n ? "Seguir con todo el guion" : done && done < n ? "Adaptar lo que falta" : done ? "Volver a adaptar con IA" : "Adaptar con IA"}`;
  }
  function steps() {
    lockUi();
    const n = S.lines.length, done = S.lines.filter((l) => l.adapt).length, warn = S.lines.filter((l) => (l.warn || []).length).length;
    const now = !n ? 1 : done < n ? 2 : warn && !exported ? 3 : 4;
    document.querySelectorAll("#steps li").forEach((li) => { const s = +li.dataset.s; li.className = s < now || (s === 4 && exported) ? "done" : s === now ? "now" : ""; });
    if (!n) return;
    const chars = new Set(S.lines.map((l) => l.char).filter(Boolean)).size;
    const B = $("banner");
    if (!iaOn() && done < n) { B.className = "banner"; B.innerHTML = `<span class="n lk">${ic("lock")}</span><div><b>Confidencial: IA apagada</b><p>${done ? `${done} de ${n} líneas adaptadas.` : `Leí ${n} líneas de ${chars} ${chars === 1 ? "personaje" : "personajes"}.`} Puedes escribir la adaptación y usar Cabina, Producción e Informe. Para pedir propuestas, registra el permiso.</p></div><button id="bLock2">Registrar permiso</button>`; $("bLock2").onclick = lockDlg; }
    else if (running && !autoRun) { B.className = "banner ai"; B.innerHTML = `<span class="n">2</span><div><b>Adaptando tu guion…</b><p>${esc(runMsg)}</p></div>`; }
    else if (done < n && (document.body.dataset.claude || (S.paused && done))) { B.className = "banner ai"; B.innerHTML = `<span class="n">2</span><div><b>${done ? `${done} de ${n} líneas con propuestas` : `Leí ${n} líneas de ${chars} ${chars === 1 ? "personaje" : "personajes"}`}</b><p>${autoOn() ? "Van saliendo solas en todo el guion. Toca una línea para elegir entre 2 opciones o escribir la tuya." : S.paused && done ? "Ya están puestas. Toca una línea para ver sus 2 opciones y elegir." : "Las propuestas están en pausa. Toca una línea para pedir las suyas o reactívalas."}</p></div>${autoOn() ? "" : `<button class="ai" id="bAuto2">${S.paused && done ? "Hacer las demás" : "Reactivar"}</button>`}`; if ($("bAuto2")) $("bAuto2").onclick = () => { setAuto(true); }; }
    else if (done < n) { B.className = "banner ai"; B.innerHTML = `<span class="n">2</span><div><b>${done ? `Faltan ${n - done} líneas por adaptar` : `Leí ${n} líneas de ${chars} ${chars === 1 ? "personaje" : "personajes"}`}</b><p>${done ? "Puedes seguir con la IA o escribirlas tú en cada tarjeta." : "Mira que los personajes y diálogos estén bien separados. Cuenta de qué trata " + (MOB() ? "en Datos" : "a la izquierda") + " y pulsa el botón."}</p></div><button class="ai" id="bAI2">${ic("spark")} Adaptar con IA</button>`; $("bAI2").onclick = () => runAI(); }
    else if (warn) { B.className = "banner"; B.innerHTML = `<span class="n">3</span><div><b>Guion adaptado. Revisa ${warn} ${warn === 1 ? "línea marcada" : "líneas marcadas"}</b><p>Lee la explicación de cada cambio. Puedes corregir el texto directamente o elegir otra forma de decirlo.</p></div><button id="bRev2">Ver solo esas</button>`; $("bRev2").onclick = () => { $("fWarn").checked = true; render(); }; }
    else { B.className = "banner good"; B.innerHTML = `<span class="n">${ic("check")}</span><div><b>Todo listo para el estudio</b><p>Elige ${MOB() ? "en Exportar" : "a la derecha"} a dónde lo quieres llevar. El informe para el cliente está en la pestaña de arriba.</p></div>`; }
  }

  /* ---------- eventos de las tarjetas ---------- */
  $("rows").addEventListener("click", (e) => {
    if (PROD.onRows(e)) return;
    const del = e.target.closest("[data-del]");
    if (del) { PROD.delLine(+del.dataset.del); return; }
    const md = e.target.closest("[data-mode]");
    if (md) { const l = S.lines[+md.dataset.mode]; l.mode = l.mode === "ON" ? "OFF" : "ON"; check(l); render(); return; }
    const aq = e.target.closest("[data-ask]");
    if (aq) return askLine(+aq.dataset.ask);
    const aw = e.target.closest("[data-addwhy]");
    if (aw) return addWhy(+aw.dataset.addwhy);
    const alt = e.target.closest("[data-alt]");
    if (alt) { const [i, k] = alt.dataset.alt.split(":").map(Number); const l = S.lines[i]; const old = l.adapt; l.adapt = l.alts[k]; l.alts[k] = old; check(l); render(); return; }
    const pr = e.target.closest("[data-prop]");
    if (pr) { const [i, k] = pr.dataset.prop.split(":").map(Number), l = S.lines[i]; if (isMine(l)) l.mine = l.adapt; pick(l, l.props[k].texto, l.props[k]); return; }
    const um = e.target.closest("[data-usemine]");
    if (um) { const i = +um.dataset.usemine, v = document.querySelector(`[data-mine="${i}"]`).value.trim(); if (!v) { const m = document.querySelector(`[data-mine="${i}"]`); m.value = S.lines[i].adapt || ""; m.focus(); um.textContent = "Usar la mía"; return; } S.lines[i].mine = v; pick(S.lines[i], v); return; }
    const card = e.target.closest(".card");
    if (card && (S.sel !== +card.dataset.i || e.target.closest("[data-shut]"))) openLine(+card.dataset.i);
  });
  // abre una línea (y cierra la que estaba abierta) sin que la pantalla salte
  function openLine(i) {
    const at = () => $("rows").querySelector(`.card[data-i="${i}"]`), sc = document.querySelector(".center"), y = at().getBoundingClientRect().top, old = S.sel;
    S.sel = old === i ? -1 : i;
    [old, i].forEach((k) => { const el = k >= 0 && $("rows").querySelector(`.card[data-i="${k}"]`); if (el) el.outerHTML = cardHtml(S.lines[k], k); });
    sc.scrollBy({ top: at().getBoundingClientRect().top - y, behavior: "instant" });
    const f = at().querySelector(S.sel === i ? ".up" : ".box"); if (f) f.focus({ preventScroll: true });
    if (S.sel === i && autoOn() && !(S.lines[i].props || []).length && S.lines[i].estado !== "quitada" && !busy.has(S.lines[i])) askLine(i); else watch();
  }
  $("rows").addEventListener("input", (e) => { if (e.target.dataset.mine == null) return; const b = e.target.parentNode.querySelector("[data-usemine]"); if (b) b.textContent = "Usar la mía"; });
  $("rows").addEventListener("focusout", (e) => {
    const ed = e.target.closest("[data-ed]"); if (!ed) return;
    const l = S.lines[+ed.dataset.ed], v = ed.innerText.replace(/\s+/g, " ").trim();
    if (v !== l.adapt) { if ((l.props || []).length && v) { l.mine = v; pick(l, v, l.props.find((p) => p.texto === v)); } else { l.adapt = v; check(l); render(); } }
  });
  $("rows").addEventListener("change", (e) => {
    const m = e.target.dataset.mine;
    const au = e.target.dataset.aud;
    if (au != null) { const l = S.lines[+au], v = e.target.value.trim(); l.audio = v; l.audioReal = !!v; l.osylAI = undefined; check(l); setTimeout(render, 0); return; }
    const nf = e.target.dataset.inf;
    if (nf != null) { const [a, k] = nf.split(":").map(Number); S.lines[a].notes[k].inf = e.target.checked; autoLater(); return; }
    if (m != null) { const l = S.lines[+m], v = e.target.value.replace(/\s+/g, " ").trim(), was = isMine(l); l.mine = v; if (was && v) setTimeout(() => pick(l, v), 0); return; }
    PROD.onRowsChange(e);
  });
  $("rows").addEventListener("keydown", (e) => { const m = e.target.dataset && e.target.dataset.mine; if (e.key === "Enter" && m != null && e.target.value.trim()) { e.preventDefault(); const l = S.lines[+m]; l.mine = e.target.value.replace(/\s+/g, " ").trim(); pick(l, l.mine); } });
  $("bPunct").onclick = () => {
    let n = 0; S.lines.forEach((l) => { if (!l.adapt) return; const t = A.ortho(l.adapt).text; if (t !== l.adapt) { const p = (l.props || []).find((x) => x.texto === l.adapt); if (p) p.texto = t; l.adapt = t; check(l); n++; } });
    render(); toast(n ? `Corregí la puntuación de ${n} ${n === 1 ? "línea" : "líneas"}` : "La puntuación ya está bien.");
  };
  $("rows").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest("[data-ed]")) { e.preventDefault(); e.target.blur(); } });
  $("types").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; $("fType").value = $("fType").value === b.dataset.f ? "" : b.dataset.f; $("fWarn").checked = false; render(); });
  ["fSearch", "fWarn", "fUnrev"].forEach((id) => $(id).addEventListener("input", render));
  $("cLang").addEventListener("change", () => { S.lines.forEach(check); render(); });
  $("cFps").addEventListener("change", render);
  const audioUi = () => { $("bAudio").hidden = !otherAudio(); $("audHint").hidden = !otherAudio(); };
  ["cLang", "cAudio"].forEach((id) => $(id).addEventListener("change", audioUi));
  $("cAudio").addEventListener("change", () => { S.lines.forEach(check); render(); });
  $("bAudio").onclick = () => {
    const g = $("cAudio").value;
    dialog(`<h2>Pegar el guion en ${esc(g)}</h2><p>Un diálogo por renglón y en el mismo orden del guion (${S.lines.length} líneas). Así las sílabas y los labios se miden contra lo que de verdad dice el actor.</p><textarea id="pasteG"></textarea><div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Usar este audio</button></div>`, () => {
      const ls = $("pasteG").value.replace(/\r/g, "").split("\n").map((x) => x.trim()).filter(Boolean);
      ls.forEach((t, i) => { const l = S.lines[i]; if (l) { l.audio = t; l.audioReal = true; l.osylAI = undefined; check(l); } });
      render(); toast(ls.length !== S.lines.length ? `Ojo: pegaste ${ls.length} renglones y el guion tiene ${S.lines.length}.` : `Listo: ${ls.length} líneas en ${g}.`);
    });
  };

  /* ---------- abrir ---------- */
  function load(lines, name) { manualSent = false; PROD.reset(); BOOTH.reset();
    if (!lines.length) return say("No encontré diálogos", "No pude separar personajes y diálogos en ese archivo. Prueba con «Pegar texto» o revisa que el guion tenga los diálogos escritos (no escaneados como imagen).");
    const lg = F.detectLang(lines.map((l) => l.orig).join(" ")); if (lg) $("cLang").value = lg;
    autoOff = false; if (running) { cancelled = true; window.api.cancel(); }
    S = { lines: lines.map((l) => check({ notes: [], alts: [], adapt: "", literal: "", ...l })), glossary: [], sel: -1, file: name, id: newId() }; exported = false;
    $("cTitle").value = (name || "").replace(/\.[^.]+$/, "");
    fillReady();
    if ($("cSyn").value.startsWith("Comedia de atracos. Max es")) { $("cSyn").value = ""; $("cTone").value = ""; } // no arrastrar los datos del ejemplo
    const tcs = S.lines.filter((l) => l.tcIn != null);
    $("cStart").value = tcs.length && tcs.every((l) => l.tcIn >= 3600) ? "01:00:00:00" : "00:00:00:00";
    clearFilters();
    status(`Guion abierto: ${name}. ${tcs.length ? `${tcs.length} líneas traen timecode.` : "No trae timecode: al exportar se calculan tiempos aproximados."}`);
  }
  // PDF escaneado: se lee con OCR (reconoce el texto de las fotos de las páginas)
  async function ocrFile(f) {
    if (!window.OCR) { say("No puedo leer este PDF", "Este PDF es escaneado (fotos de las páginas) y esta versión no trae el lector de imágenes."); return null; }
    const min = Math.max(1, Math.round((f.pages * 2.5) / Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 2) / 2))) / 60));
    if ((await ask("Este PDF es escaneado", `Tiene ${f.pages} páginas y son fotos del guion, sin texto adentro. Puedo leerlas con reconocimiento de texto (OCR). Tarda más o menos ${min} ${min === 1 ? "minuto" : "minutos"}${MOB() ? " en el celular puede tardar más" : ""}. Después revisa los nombres de los personajes por si alguna letra quedó mal.`, [["cancel", "Cancelar"], ["ok", "Leerlo con OCR", "pri"]])) !== "ok") return null;
    let stop = false;
    dialog(`<h2>Leyendo el guion escaneado</h2><p id="ocrMsg">Preparando el lector… la primera vez descarga unos 15 MB.</p><div class="pbar"><i id="ocrBar" style="width:0"></i></div><div class="btns"><button value="cancel">Cancelar</button></div>`);
    $("dlg").addEventListener("close", () => (stop = true), { once: true });
    const t0 = Date.now();
    try {
      const buf = f.buf || Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)).buffer;
      const text = await window.OCR.read(buf, { lang: $("cLang").value, isCancelled: () => stop, onProgress: (d, n) => { if (!$("ocrBar")) return; $("ocrBar").style.width = (d / n) * 100 + "%"; const left = Math.round(((Date.now() - t0) / d) * (n - d) / 60000); $("ocrMsg").textContent = `Página ${d} de ${n}${d > 2 ? ` · faltan unos ${left || 1} min` : ""}`; } });
      if ($("dlg").open) $("dlg").close();
      if (!text) { toast("Lectura cancelada"); return null; }
      return text;
    } catch (err) { if ($("dlg").open) $("dlg").close(); say("No pude leer el PDF escaneado", String((err && err.message) || err)); return null; }
  }
  /* ---------- candado: cada guion abre con la IA apagada hasta registrar el permiso ---------- */
  const iaValid = (p) => !!p && (p.tipo === "propio" || p.tipo === "ejemplo" || (p.tipo === "autorizado" && !!p.titular && !!p.persona && !!p.fecha && !!p.titulo));
  const iaOn = () => iaValid(S.ia);
  const day = (d) => { const [y, m, x] = String(d).split("-").map(Number); return new Date(y, m - 1, x).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }); };
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  function lockUi() {
    const on = iaOn(), p = S.ia || {}; document.body.toggleAttribute("data-lock", !on && S.lines.length > 0);
    $("bLock").className = "lock" + (on ? " on" : "");
    $("bLock").innerHTML = ic(on ? "unlock" : "lock") + `<span>${on ? (p.tipo === "autorizado" ? `IA autorizada por ${esc(p.titular)}` : p.tipo === "ejemplo" ? "IA encendida · guion de ejemplo" : "IA encendida · guion propio") : "Confidencial: IA apagada"}</span>`;
  }
  function setIa(p) {
    (S.iaLog = S.iaLog || []).push({ at: new Date().toISOString(), accion: p ? "encendida" : "apagada", ...(p || {}) });
    S.ia = p || undefined;
    if (!p) { clearTimeout(waitT); waitT = 0; prio = -1; if (running) { cancelled = true; window.api.cancel(); } }
    autoOff = false; render(); autosave();
  }
  function lockDlg() {
    const n = S.lines.filter((l) => (l.props || []).length || l.aiAdapt).length;
    const used = n ? `<p class="muted sm">Este guion ya tiene propuestas hechas con IA en ${n} ${n === 1 ? "línea" : "líneas"}.</p>` : "";
    const hist = (S.iaLog || []).length ? `<details><summary>Historial del permiso</summary>${S.iaLog.map((x) => `<p class="sm">${esc(new Date(x.at).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" }))}: IA ${esc(x.accion)}${x.persona ? `, autorizó ${esc(x.persona)} (${esc(x.titular)})` : ""}</p>`).join("")}</details>` : "";
    if (iaOn()) {
      const p = S.ia, row = (a, b) => (b ? `<tr><th>${a}</th><td>${esc(b)}</td></tr>` : "");
      return dialog(`<h2>La IA está encendida en este guion</h2>${p.tipo === "autorizado" ? `<table class="iat">${row("Dueño del contenido", p.titular)}${row("Autorizó", p.persona)}${row("Fecha", day(p.fecha))}${row("Título", p.titulo)}${row("Para qué", p.alcance)}${row("Dónde quedó", p.soporte)}</table>` : `<p>${p.tipo === "ejemplo" ? "Es el guion de ejemplo de la app." : "Se registró como guion propio, sin cliente."}</p>`}${used}${hist}
<div class="btns"><button value="ok">Apagar la IA</button><button value="cancel" class="pri">Dejarla encendida</button></div>`, () => { setIa(null); toast("IA apagada. No sale nada más de este guion."); });
    }
    dialog(`<h2>Encender la IA en este guion</h2><p>Mientras esté apagada, la app no le manda este guion a ninguna IA. Enciéndela solo si tienes el permiso.</p>
<div class="seg"><label><input type="radio" name="iaT" value="autorizado" checked> El dueño del contenido me dio permiso</label><label><input type="radio" name="iaT" value="propio"> El guion es mío y no es de un cliente</label></div>
<div id="iaF"><label>Dueño del contenido o plataforma <input id="iaTi" placeholder="Ej.: Netflix"></label>
<div class="row2"><label>Persona que autorizó <input id="iaP" placeholder="Nombre y cargo"></label><label>Fecha del permiso <input id="iaD" type="date" max="${today()}"></label></div>
<label>Título autorizado <input id="iaN" value="${esc($("cTitle").value.trim())}"></label>
<label>¿Para qué autorizó? <input id="iaA" value="Adaptar este título al español neutro con ayuda de IA"></label>
<label>¿Dónde quedó por escrito? <span class="opt">opcional</span><input id="iaS" placeholder="Ej.: correo del 3 de enero, contrato firmado"></label></div>
<label class="chk"><input type="checkbox" id="iaOk"><span id="iaOkT"></span></label><p id="iaE" class="iae" role="alert"></p>${used}${hist}
<div class="btns"><button value="cancel">Dejarla apagada</button><button value="ok" class="pri">Encender la IA</button></div>`, () => {
      const tipo = document.querySelector('input[name="iaT"]:checked').value, v = (id) => $(id).value.trim(), bad = (id, t) => { $("iaE").textContent = t; $(id).focus(); return false; };
      if (tipo === "autorizado") {
        for (const [id, t] of [["iaTi", "Falta el dueño del contenido."], ["iaP", "Falta la persona que autorizó."], ["iaD", "Falta la fecha del permiso."], ["iaN", "Falta el título autorizado."], ["iaA", "Falta para qué autorizó."]]) if (!v(id)) return bad(id, t);
        if (v("iaD") > today()) return bad("iaD", "La fecha del permiso no puede ser futura.");
      }
      if (!$("iaOk").checked) return bad("iaOk", "Marca la casilla para confirmar.");
      setIa(tipo === "autorizado" ? { tipo, titular: v("iaTi"), persona: v("iaP"), fecha: v("iaD"), titulo: v("iaN"), alcance: v("iaA"), soporte: v("iaS") } : { tipo });
      toast("IA encendida en este guion");
    });
    const sw = () => { const own = document.querySelector('input[name="iaT"]:checked').value === "propio"; $("iaF").hidden = own; $("iaOkT").textContent = own ? "Confirmo que el guion es mío y puedo usar IA con él" : "Confirmo que tengo este permiso por escrito"; $("iaE").textContent = ""; };
    document.querySelectorAll('input[name="iaT"]').forEach((x) => (x.onchange = sw)); sw();
  }
  $("bLock").onclick = lockDlg;
  // guiones que ya traen sus propuestas hechas: se ponen solas al cargar el mismo guion, sin pedirle nada a Claude
  const plain = (t) => String(t || "").normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  function fillReady() {
    if (!window.LISTO) return;
    const m = new Map(window.LISTO.p.lines.filter((l) => (l.props || []).length).map((l) => [plain(l.orig), l]));
    S.lines.forEach((l) => { const q = !l.adapt && m.get(plain(l.orig)); if (q) { l.props = structuredClone(q.props); l.notes = structuredClone(q.notes); l.adapt = l.aiAdapt = q.adapt; check(l); } });
  }
  function openProject(r, name) {
    manualSent = false; BOOTH.reset();
    autoOff = false; if (running) { cancelled = true; window.api.cancel(); }
    S = { lines: r.lines, glossary: r.glossary || [], sel: -1, file: name, id: newId(), pages: r.pages, paused: r.paused, ia: iaValid(r.ia) ? r.ia : undefined, iaLog: Array.isArray(r.iaLog) ? r.iaLog : [] }; exported = false; PROD.restore(r.prod);
    Object.entries({ cTitle: "title", cLang: "lang", cSyn: "syn", cTone: "tone", cClient: "client", cFps: "fps", cStart: "startTc" }).forEach(([id, k]) => r.ctx[k] != null && ($(id).value = r.ctx[k]));
    $("cAudio").value = r.ctx.audio || ""; audioUi();
    S.lines.forEach(check); clearFilters();
  }
  // Mis libretos: cada guion abierto se guarda solo en este equipo (IndexedDB) y vuelve al abrir la app
  const LIB = (() => {
    let dbp = null;
    const db = () => (dbp = dbp || new Promise((res, rej) => { const r = indexedDB.open("adaptador_neutro", 1); r.onupgradeneeded = () => r.result.createObjectStore("libretos", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
    const run = (mode, fn) => db().then((d) => new Promise((res, rej) => { const t = d.transaction("libretos", mode), st = t.objectStore("libretos"); const q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
    return {
      put: (rec) => run("readwrite", (st) => st.put(rec)),
      get: (id) => run("readonly", (st) => st.get(id)),
      del: (id) => run("readwrite", (st) => st.delete(id)),
      all: () => run("readonly", (st) => st.getAll()).then((a) => (a || []).map(({ p, ...r }) => r).sort((x, y) => y.at - x.at)),
    };
  })();
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const snapshot = () => { const c = ctx(); return { ctx: { ...c, ia: undefined, glossary: undefined, startTc: $("cStart").value }, glossary: S.glossary, prod: PROD.dump(), pages: S.pages, paused: S.paused, ia: S.ia, iaLog: S.iaLog, lines: S.lines.map(({ warn, hints, syl, osyl, tried, ...l }) => l) }; };
  let autoT = null, autoOk = true;
  async function autosave() {
    clearTimeout(autoT); autoT = null;
    if (!S.lines.length) return;
    if (!S.id) S.id = newId();
    const ed = document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-ed]"); // lo que se está escribiendo ahora
    if (ed && S.lines[+ed.dataset.ed]) { const v = ed.innerText.replace(/\s+/g, " ").trim(), l = S.lines[+ed.dataset.ed]; if (v !== (l.adapt || "")) { l.adapt = v; check(l); } }
    const c = ctx();
    try {
      await LIB.put({ id: S.id, name: c.title || (S.file || "Guion").replace(/\.[^.]+$/, ""), file: S.file, at: Date.now(), n: S.lines.length, cap: PROD.meta().capitulo, done: S.lines.filter((l) => l.adapt && l.adapt.trim()).length, p: snapshot() });
      localStorage.setItem("an_last", S.id); autoOk = true;
    } catch (e) { if (autoOk) { autoOk = false; toast("No pude guardar solo este libreto. Usa «Guardar proyecto» en Más formatos."); } }
  }
  const autoLater = () => { if (!autoT) autoT = setTimeout(autosave, 1200); };
  document.addEventListener("input", autoLater, true); document.addEventListener("change", autoLater, true);
  window.addEventListener("beforeunload", () => { if (autoT) autosave(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && autoT) autosave(); });
  const when = (t) => { const d = new Date(t), hoy = d.toDateString() === new Date().toDateString(); return (hoy ? "hoy" : d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" })) + ", " + d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" }); };
  async function openLib(id) {
    if (autoT) await autosave();
    const r = await LIB.get(id).catch(() => null);
    if (!r) return toast("No encontré ese libreto");
    openProject(r.p, r.file || r.name); S.id = r.id; localStorage.setItem("an_last", r.id);
    status(`Libreto «${r.name}» abierto. Se guarda solo mientras trabajas.`);
  }
  const libRow = (r) => `<div class="lib"><button class="lopen" data-lopen="${r.id}"><b>${esc(r.name)}</b><small>${r.n} líneas · ${r.done ? `${r.done} ${r.done === 1 ? "adaptada" : "adaptadas"}` : "sin adaptar"} · ${esc(when(r.at))}</small></button><button class="ldel" data-ldel="${r.id}" title="Borrar">×</button></div>`;
  async function libsWelcome() {
    const a = await LIB.all().catch(() => []);
    $("bLibs").hidden = !a.length;
    $("libs").hidden = !a.length || S.lines.length > 0;
    $("libs").innerHTML = a.length ? `<h3>Mis libretos</h3>${a.slice(0, 4).map(libRow).join("")}${a.length > 4 ? `<button class="link" data-lall>Ver los ${a.length} libretos</button>` : ""}` : "";
  }
  async function libsDlg() {
    if (autoT) await autosave();
    const a = await LIB.all().catch(() => []);
    dialog(`<h2>Mis libretos</h2><p>Cada guion que abres se guarda solo en este equipo. Tócalo para seguir donde ibas.</p>${a.length ? `<div class="libl">${a.map((r) => libRow(r).replace('class="lib"', `class="lib${r.id === S.id ? " cur" : ""}"`)).join("")}</div>` : `<p><i>Todavía no hay libretos guardados.</i></p>`}<div class="btns"><button value="cancel" class="pri">Cerrar</button></div>`);
  }
  document.addEventListener("click", async (e) => {
    const o = e.target.closest("[data-lopen]"), d = e.target.closest("[data-ldel]"), all = e.target.closest("[data-lall]");
    if (all) { e.preventDefault(); return libsDlg(); }
    if (o) { e.preventDefault(); if ($("dlg").open) $("dlg").close(); return openLib(o.dataset.lopen); }
    if (d) {
      e.preventDefault(); const inDlg = $("dlg").open, r = await LIB.get(d.dataset.ldel);
      if (!r) return;
      if ((await ask("¿Borrar este libreto?", `Se borra «${r.name}» de Mis libretos, con su adaptación y sus cuentas. No se puede deshacer.`, [["cancel", "No, dejarlo"], ["ok", "Borrar", "danger"]])) !== "ok") { if (inDlg) libsDlg(); return; }
      await LIB.del(r.id); if (S.id === r.id) S.id = null;
      toast("Libreto borrado"); libsWelcome(); if (inDlg) libsDlg();
    }
  });
  async function restoreAuto() {
    try {
      let last = localStorage.getItem("an_last");
      const old = localStorage.getItem("an_autosave"); // versión anterior del guardado
      if (old) { const a = JSON.parse(old); localStorage.removeItem("an_autosave"); if (a && a.p && a.p.lines && a.p.lines.length) { last = newId(); await LIB.put({ id: last, name: a.p.ctx.title || a.file || "Guion", file: a.file, at: a.at, n: a.p.lines.length, done: a.p.lines.filter((l) => l.adapt).length, p: a.p }); } }
      if (last && !S.lines.length) { const r = await LIB.get(last); if (r) { openProject(r.p, r.file || r.name); S.id = r.id; status(`Seguimos con «${r.name}» (guardado ${when(r.at)}). Tus otros guiones están en «Mis libretos».`); } }
    } catch (e) { /* si algo falla, se empieza limpio */ }
    libsWelcome();
  }
  async function useFile(f) {
    if (!f) return;
    if (f.error) return say("No pude abrir el archivo", f.error);
    if (f.needOcr) { const t = await ocrFile(f); if (!t) return; f = { ...f, text: t, needOcr: false, ocr: true }; }
    try {
      const r = F.parseFile(f, +$("cFps").value);
      if (r.lines && r.ctx !== undefined) { openProject(r, f.name); status(`Proyecto «${f.name}» abierto.`); return; }
      load(F.mergeNames(r.lines), f.name); S.pages = r.lines.pages; render();
      if (f.ocr && r.lines.length) { if (/[ñáéíóú]/i.test(r.lines.slice(0, 40).map((l) => l.orig).join(" ")) && !/^español/.test($("cLang").value)) { $("cLang").value = /\b(vosotr[oa]s|habéis|estáis|tenéis|sois|queréis)\b/i.test(r.lines.map((l) => l.orig).join(" ")) ? "español de España" : "español regional"; S.lines.forEach(check); render(); } toast(`Leí ${r.lines.length} líneas con OCR. Revisa los personajes en «Producción y pagos».`); }
      if (f.ext === "pdf" && !f.ocr && r.lines.length < 6) say("Leí muy poco de este PDF", `Solo encontré ${r.lines.length} ${r.lines.length === 1 ? "línea" : "líneas"} con texto. Si el libreto es escaneado (una foto o imagen de las páginas), la app no puede leer el texto. Prueba con el Word original, o copia el texto y usa «Pegar texto».`);
    } catch (err) { say("No pude leer el guion", err.message); }
  }
  const openFile = async () => useFile(await window.api.openScript());
  $("bOpen").onclick = openFile;
  $("bNew").onclick = async () => { if (autoT) await autosave(); openFile(); };
  $("bLibs").onclick = () => libsDlg();
  $("bDemo").onclick = () => { load(F.parseText(D.DEMO, 24), "El último golpe (ejemplo)"); S.ia = { tipo: "ejemplo" }; $("cSyn").value = "Comedia de atracos. Max es el líder fanfarrón, Jenny no le cree nada y Tony es el nervioso."; $("cTone").value = "Juvenil"; render(); };
  // arrastrar y soltar
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((ev) => document.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => document.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  document.addEventListener("drop", async (e) => {
    const file = e.dataTransfer.files[0]; if (!file) return;
    status(`Leyendo ${file.name}…`);
    if (window.api.readFile) return useFile(await window.api.readFile(file));
    const bytes = new Uint8Array(await file.arrayBuffer()); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    useFile(await window.api.readDropped({ name: file.name, data: btoa(bin) }));
  });

  $("bPaste").onclick = () => dialog(`<h2>Pegar guion</h2><p>Un diálogo por renglón. Sirve «PERSONAJE: texto», con o sin timecode, columnas copiadas de Word o Excel, o formato de guion de cine.</p><textarea id="pasteT" placeholder="JENNY: No way. You're pulling my leg."></textarea><div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Usar este texto</button></div>`,
    () => { load(F.parseText($("pasteT").value, +$("cFps").value), "Texto pegado"); });
  $("bPasteAdapt").onclick = () => {
    dialog(`<h2>Revisar mi traducción</h2><p>Pega tu traducción, un diálogo por renglón y en el mismo orden del guion (${S.lines.length} líneas). La app busca regionalismos, «vosotros», signos y si cada línea cabe en el tiempo.</p><textarea id="pasteA"></textarea><div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Revisar</button></div>`, () => {
      const ls = $("pasteA").value.replace(/\r/g, "").split("\n").map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/^(\d{1,2}:\d{2}:\d{2}[:;.,]\d{1,3}\s*)?([A-ZÁÉÍÓÚÑ][^:]{0,38}:\s*)?/, ""));
      ls.forEach((t, i) => { if (S.lines[i]) { S.lines[i].adapt = S.lines[i].aiAdapt = t; check(S.lines[i]); } });
      render(); toast(ls.length !== S.lines.length ? `Ojo: pegaste ${ls.length} renglones y el guion tiene ${S.lines.length}.` : `Revisé ${ls.length} líneas.`);
    });
  };

  /* ---------- IA ---------- */
  function batchPrompt(idx) {
    const c = ctx();
    const prev = S.lines.slice(Math.max(0, idx[0] - 4), idx[0]).filter((l) => l.adapt).map((l) => `${l.char}: ${l.adapt}`);
    const items = idx.map((i) => { const l = S.lines[i]; return { id: i + 1, tc: l.tcIn != null ? F.secToTc(l.tcIn, c.fps) : null, personaje: l.char || null, modo: l.mode, original: l.orig, ...(c.audio && l.audioReal ? { audio_real: l.audio } : {}), ...(l.osyl ? { silabas_aprox: l.osyl } : {}), ...(l.tcIn != null && l.tcOut > l.tcIn ? { duracion_seg: +(l.tcOut - l.tcIn).toFixed(1) } : {}) }; });
    return `PROYECTO
Título: ${c.title || "(sin título)"}
Idioma en que llegó el guion: ${c.lang}
Idioma del audio (lo que hablan los actores): ${c.audio ? `${c.audio}. El guion en ${c.lang} es solo un puente: cuenta sílabas y cuida labios contra el ${c.audio}, y llena "audio_original"` : "el mismo del guion"}
Tono y público: ${c.tone}
Sinopsis y personajes: ${c.syn || "(no se dio)"}
Criterios del cliente (mandan sobre los del estudio): ${[c.libre ? "Da total libertad para adaptar." : "", c.client].filter(Boolean).join("\n") || "(ninguno)"}
Criterios del estudio:
${c.crit || "(ninguno)"}

GLOSARIO YA DECIDIDO (úsalo igual):
${S.glossary.length ? S.glossary.map((g) => `- ${g.original} → ${g.adaptado}`).join("\n") : "(vacío)"}

CONTEXTO ANTERIOR YA ADAPTADO:
${prev.length ? prev.join("\n") : "(inicio del guion)"}

LÍNEAS A ADAPTAR (${items.length}):
${JSON.stringify(items, null, 1)}`;
  }
  function parseJson(t) {
    t = String(t).replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "");
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    return JSON.parse(t.slice(a, b + 1));
  }
  function apply(res, keep, refs) { // refs: las líneas pedidas, por si el guion cambió mientras Claude pensaba; keep: la persona ya escribió esa línea y solo quiere ver opciones
    let n = 0; const aud = ctx().audio;
    (res.lineas || []).forEach((r) => {
      const l = refs ? refs.get(r.id) : S.lines[r.id - 1]; if (!l || !S.lines.includes(l)) return;
      const props = (r.propuestas || []).filter((p) => p && p.texto && p.texto.trim()).slice(0, 2).map((p) => ({ texto: A.ortho(p.texto).text, enfoque: p.enfoque || "", porque: p.porque || "" }));
      if (!props.length && !(r.adaptacion || "").trim()) return;
      const own = keep && l.adapt && l.adapt.trim();
      l.props = props; l.notes0 = undefined; l.osylFor = aud || undefined;
      if (aud && !l.audioReal) l.audio = (r.audio_original || "").trim();
      l.adapt = l.aiAdapt = props.length ? props[0].texto : A.ortho(r.adaptacion).text; l.literal = r.literal || ""; l.osylAI = r.silabas_original > 0 ? r.silabas_original : undefined; l.alts = (r.alternativas || []).filter(Boolean);
      l.notes = (r.notas || []).filter((x) => x && x.explicacion).map((x) => ({ ...x, tipo: D.TYPES[x.tipo] ? x.tipo : "otro" }));
      if (own) { l.mine = own; l.notes0 = l.notes; l.notes = []; l.adapt = own; }
      check(l); n++;
    });
    (res.glosario || []).forEach((g) => { if (g && g.original && !S.glossary.some((x) => x.original.toLowerCase() === g.original.toLowerCase())) S.glossary.push(g); });
    return n;
  }
  function batches(onlyPending, max) {
    const idx = S.lines.map((l, i) => i).filter((i) => !onlyPending || !S.lines[i].adapt).slice(0, max || undefined);
    const out = []; const B = document.body.dataset.claude ? 8 : BATCH; for (let i = 0; i < idx.length; i += B) out.push(idx.slice(i, i + B));
    return out;
  }
  async function runAI(max) {
    if (running) return;
    if (!iaOn()) return lockDlg();
    if (document.body.dataset.claude && S.lines.some(pend)) return setAuto(true);
    max = typeof max === "number" ? max : 0;
    const st = await window.api.getSettings();
    if (!st.hasKey) return manual(false, max); // sin clave: se usa Claude.ai gratis (copiar y pegar), sin pedir nada
    const done = S.lines.filter((l) => l.adapt).length;
    let pending = true;
    if (done === S.lines.length) { if ((await ask("¿Adaptar todo de nuevo?", "El guion ya está adaptado. Si sigues, se reemplazan las adaptaciones y tus correcciones.", [["cancel", "No, dejarlo así"], ["ok", "Sí, adaptar de nuevo", "pri"]])) !== "ok") return; pending = false; }
    const bs = batches(pending, max);
    running = true; cancelled = false; $("bAI").disabled = true; $("bCancel").hidden = false;
    let n = 0, failed = "";
    for (let k = 0; k < bs.length && !cancelled; k++) {
      runMsg = `Parte ${k + 1} de ${bs.length} (líneas ${bs[k][0] + 1} a ${bs[k][bs[k].length - 1] + 1}). Cada parte tarda uno o dos minutos.`;
      status(runMsg); prog(k, bs.length); steps();
      const r = await runBatch(bs[k], false); n += r.n;
      if (r.error) { if (!cancelled) failed = r.error; break; }
    }
    running = false; $("bAI").disabled = false; $("bCancel").hidden = true; prog(0, 0); render();
    status(`${cancelled ? "Cancelado. " : ""}Se adaptaron ${n} líneas.`);
    if (failed) say("La adaptación se detuvo", failed + (n ? ` Lo que ya se adaptó (${n} líneas) quedó en pantalla.` : ""));
    else if (n) toast(`Listo: ${n} líneas adaptadas`);
  }
  // Repinta una sola tarjeta, sin tocar la que la persona está escribiendo
  function paint(l) {
    const i = S.lines.indexOf(l), el = $("rows").querySelector(`.card[data-i="${i}"]`);
    if (!el || (el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName + (document.activeElement.isContentEditable ? "INPUT" : "")))) return;
    el.outerHTML = cardHtml(l, i);
  }
  // líneas que ya llegaron completas en una respuesta que Claude todavía está escribiendo
  function partial(t) {
    const out = [], at = t.indexOf("["); if (at < 0 || !/"lineas"\s*:\s*$/.test(t.slice(0, at))) return out;
    let d = 0, str = false, from = -1;
    for (let k = at + 1; k < t.length; k++) {
      const c = t[k];
      if (str) { if (c === "\\") k++; else if (c === '"') str = false; continue; }
      if (c === '"') str = true; else if (c === "{") { if (!d++) from = k; } else if (c === "}") { if (!--d) { try { out.push(JSON.parse(t.slice(from, k + 1))); } catch { return out; } } } else if (c === "]" && !d) break;
    }
    return out;
  }
  // pide un grupo de líneas y va mostrando las propuestas a medida que llegan
  async function runBatch(idx, keep) {
    const script = S, refs = new Map(idx.map((i) => [i + 1, S.lines[i]])), done = new Set(); let n = 0;
    // una línea queda lista cuando trae sus 2 propuestas; si tras varios intentos solo llega una, se acepta
    const take = (list) => { list.forEach((r) => { const l = refs.get(r.id); if (!l || done.has(r.id) || S !== script || ((r.propuestas || []).length < 2 && !(l.tried >= 2))) return; if (apply({ lineas: [r] }, keep, refs)) { done.add(r.id); busy.delete(l); n++; paint(l); } }); };
    refs.forEach((l) => busy.add(l)); refs.forEach(paint);
    const r = !iaOn() ? { error: "La IA está apagada en este guion.", kind: "lock" } : await window.api.translate({ permiso: S.ia, system: D.systemPrompt(), user: batchPrompt(idx), schema: D.SCHEMA, shape: D.SHAPE, onText: (t) => take(partial(t)) });
    let error = r.error || "", kind = r.kind || "";
    if (!error) { try { const j = parseJson(r.text); take(j.lineas || []); if (S === script) apply({ lineas: [], glosario: j.glosario }); } catch { if (!n) { error = "No pude leer la respuesta. Vuelve a intentarlo."; kind = "skip"; } } }
    refs.forEach((l) => busy.delete(l)); refs.forEach((l, id) => { if (!done.has(id)) { if (!error || kind === "skip") l.tried = (l.tried || 0) + 1; paint(l); } });
    renderSide(); steps(); autoLater(); watch();
    return { n, error, kind };
  }
  /* Propuestas automáticas: con la cuenta de Claude salen solas para todo el guion, empezando por lo que se está viendo */
  let autoRun = false, seen = new Set(), fails = 0, waitT = 0;
  const autoOn = () => iaOn() && !!document.body.dataset.claude && localStorage.getItem("an_auto") !== "0" && !autoOff && !S.paused;
  const pend = (l) => l && !(l.adapt || "").trim() && !(l.props || []).length && !(l.tried >= 3) && l.estado !== "quitada";
  const eye = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); pump(); }, { rootMargin: "0px 0px 300px 0px" });
  function watch() { eye.disconnect(); seen = new Set(); if (autoOn()) $("rows").querySelectorAll(".card").forEach((c) => { if (pend(S.lines[+c.dataset.i])) eye.observe(c); }); }
  async function pump() {
    if (running || !S.lines.length) return;
    let first = prio; prio = -1;
    if (first < 0) {
      if (!autoOn() || waitT || $("dlg").open) return;
      const v = [...seen].filter((c) => c.isConnected).map((c) => +c.dataset.i).filter((i) => pend(S.lines[i]));
      first = v.length ? Math.min(...v) : S.lines.findIndex(pend);
      if (first < 0) return;
    }
    // las que ya fallaron van de a una, para que una sola línea difícil no frene a las demás
    const idx = [first]; if (autoOn() && !S.lines[first].tried) for (let i = first + 1; i < S.lines.length && idx.length < 6; i++) if (pend(S.lines[i]) && !S.lines[i].tried) idx.push(i);
    const count = () => S.lines.filter((l) => (l.adapt || "").trim()).length;
    running = autoRun = true; cancelled = false; $("bCancel").hidden = false; $("bCancel").textContent = "Pausar"; status(`Claude está pensando las propuestas: van ${count()} de ${S.lines.length} líneas.`); prog(count(), S.lines.length);
    const script = S, r = await runBatch(idx, true);
    running = autoRun = false; $("bCancel").hidden = true; $("bCancel").textContent = "Cancelar"; prog(0, 0);
    if (S !== script) { watch(); return pump(); } // se abrió otro guion mientras tanto
    if (r.error && !cancelled && r.kind === "retry" && fails < 4) { // Claude ocupado o sin conexión: espera y sigue solo
      const s = [10, 30, 60, 120][fails++]; status(`Claude está ocupado. Sigo solo en ${s} segundos.`); waitT = setTimeout(() => { waitT = 0; pump(); }, s * 1000); return;
    }
    if (r.error && r.kind !== "skip") { fails = 0; autoOff = true; watch(); $("cAuto").checked = false; status(cancelled ? "Propuestas en pausa." : ""); render(); if (!cancelled) say("Las propuestas quedaron en pausa", r.error); return; }
    fails = 0;
    const left = S.lines.filter((l) => !(l.adapt || "").trim() && l.estado !== "quitada").length;
    status(S.lines.some(pend) ? "Toca una línea para ver sus opciones." : left ? `Listo. En ${left} ${left === 1 ? "línea" : "líneas"} no salieron propuestas: tócalas para intentar de nuevo o escribe la tuya.` : "Listo: todas las líneas tienen sus propuestas.");
    setTimeout(pump, 0);
  }
  $("cAuto").checked = localStorage.getItem("an_auto") !== "0";
  function setAuto(on) {
    if (on && !iaOn()) { $("cAuto").checked = false; return lockDlg(); }
    if (on && !document.body.dataset.claude) return runAI();
    $("cAuto").checked = on; localStorage.setItem("an_auto", on ? "1" : "0"); autoOff = false; S.paused = undefined; clearTimeout(waitT); waitT = fails = 0; if (!on && autoRun) { cancelled = true; window.api.cancel(); } render(); watch(); }
  $("cAuto").onchange = () => setAuto($("cAuto").checked);
  $("dlg").addEventListener("close", () => setTimeout(pump, 0));
  async function askLine(i) {
    if (!iaOn()) return lockDlg();
    if (!(await window.api.getSettings()).hasKey) return manual(false, 10, [i, ...S.lines.map((l, k) => k).filter((k) => k > i && pend(S.lines[k])).slice(0, 9)]);
    S.lines[i].tried = 0; prio = i;
    if (running) { status(`Sigue la línea ${i + 1} apenas termine este grupo.`); return; }
    pump();
  }
  function addWhy(i) {
    const l = S.lines[i];
    dialog(`<h2>Explicar el cambio de la línea ${i + 1}</h2><p>Sale en el informe del cliente con la página, la línea y el personaje.</p><p><b>${esc(l.char)}:</b> ${esc(l.adapt)}</p><label>¿Por qué se cambió?<textarea id="whyT" rows="3" placeholder="Ej.: el chiste no se entiende en español, así que se cambió por uno equivalente"></textarea></label><div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Agregar al informe</button></div>`, () => {
      const t = $("whyT").value.trim(); if (!t) { $("whyT").focus(); return false; }
      l.notes = [...l.notes, { tipo: "otro", figura: "", estrategia: "adaptacion", original: l.orig, decision: l.adapt, explicacion: t, inf: true }]; check(l); render(); toast("Quedó en el informe del cliente");
    });
  }
  $("bAI").onclick = () => runAI();
  $("bTry").onclick = () => runAI(10);
  $("bCancel").onclick = () => { cancelled = true; window.api.cancel(); };

  /* sin clave: se copia el pedido a Claude.ai y se pega la respuesta */
  // La primera parte manda todas las reglas; las siguientes, en el mismo chat, solo las líneas nuevas (gasta menos cupo)
  let manualSent = false;
  function manual(full, max, only) {
    if (!iaOn()) return lockDlg(); // copiar y pegar en Claude.ai también saca el guion de aquí
    if (window.api.inClaude) return say("No pude conectar con tu Claude", "Recarga la página y, cuando Claude pida permiso para que la app lo use, dale permitir. Tu guion queda guardado en «Mis libretos».");
    const bs = only ? [only] : batches(true, max);
    if (!bs.length) return toast("Todas las líneas ya están adaptadas.");
    const b = bs[0], total = max ? 1 : Math.ceil(S.lines.length / BATCH), k = max ? 1 : total - bs.length + 1;
    const long = full === true || !manualSent;
    const prompt = long ? `${D.systemPrompt()}\n\nForma exacta del JSON de respuesta:\n${D.SHAPE}\n\n${batchPrompt(b)}`
      : `Sigue con la siguiente parte del mismo guion. Usa exactamente las mismas reglas y la misma forma de JSON de antes. Responde solo el JSON, sin texto antes ni después.\n\n${batchPrompt(b)}`;
    dialog(`<h2>Copiar y pegar en Claude.ai${total > 1 ? ` · parte ${k} de ${total}` : ""}</h2>
<p>Esta versión no tiene Claude adentro, por eso toca llevar el pedido a mano. En la versión de claude.ai las propuestas salen solas.</p>
<div class="stepbox"><i>1</i><div><button type="button" id="cpy" class="pri">Copiar el pedido</button> <span class="muted">(líneas ${b[0] + 1} a ${b[b.length - 1] + 1}${long ? "" : ", versión corta"})</span></div>
<i>2</i><p>${long ? `Abre <a href="https://claude.ai/new" target="_blank">claude.ai</a>, pega el pedido en un chat nuevo y envíalo.${total > 1 ? " Deja ese chat abierto: las demás partes van ahí mismo." : ""}` : `Pégalo en el <b>mismo chat</b> de <a href="https://claude.ai/recents" target="_blank">claude.ai</a> donde hiciste la parte anterior y envíalo.`}</p>
<i>3</i><p>Copia toda la respuesta de Claude y pégala aquí:</p></div>
<textarea id="manA" placeholder="Pega aquí la respuesta (empieza con { y termina con } )"></textarea>
<p class="muted" style="font-size:12px;margin:6px 0 0">${long ? "" : `¿Tuviste que abrir un chat nuevo? <a href="#" id="manFull">Copiar con todas las reglas</a>. `}Gratis con una cuenta de claude.ai. Si algún día tienes clave de API, ponla en Ajustes ⚙ y se hace solo.</p>
<div class="btns"><button value="cancel">Cerrar</button><button value="ok" class="ai">Aplicar respuesta</button></div>`, () => {
      try { const n = apply(parseJson($("manA").value), !!only); manualSent = true; render(); const left = max ? 0 : batches(true).length; toast(max ? `Listo: ${n === 1 ? "una línea" : `${n} líneas`} con propuestas en su tarjeta.` : left ? `Apliqué ${n} líneas. Faltan ${left} ${left === 1 ? "parte" : "partes"}.` : `Apliqué ${n} líneas. ¡Guion completo!`); if (left) setTimeout(manual, 400); }
      catch { $("manA").style.borderColor = "var(--bad)"; toast("No reconocí la respuesta. Cópiala completa, desde la primera { hasta la última }."); return false; }
    });
    $("cpy").onclick = () => { navigator.clipboard.writeText(prompt); $("cpy").textContent = "✓ Copiado"; };
    if ($("manFull")) $("manFull").onclick = (e) => { e.preventDefault(); $("dlg").close(); setTimeout(() => manual(true, max, only), 50); };
  }
  $("bManual").onclick = () => manual();

  /* ---------- ajustes ---------- */
  async function openSettings(msg) {
    const st0 = await window.api.getSettings();
    if (st0.claude) {
      dialog(`<h2>Ajustes</h2><p>Esta versión usa tu cuenta de Claude: no necesita clave. Lo que pidas gasta cupo de tu plan, igual que un chat.</p>
<label>Calidad <select id="sModel"><option value="claude-opus-5-6">La mejor (Claude Opus 5.6)</option><option value="claude-sonnet-5-6">Gasta menos cupo (Claude Sonnet 5.6)</option></select></label>
<label>Cuidado al adaptar <select id="sEffort"><option value="high">Alto: piensa más y gasta más cupo</option><option value="medium">Medio: recomendado</option></select></label>
<div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Guardar</button></div>`, () => { window.api.setSettings({ model: $("sModel").value, effort: $("sEffort").value }); toast("Ajustes guardados"); });
      $("sModel").value = st0.model; $("sEffort").value = st0.effort; return;
    }
    const st = await window.api.getSettings();
    dialog(`<h2>${msg ? "Falta la clave de IA" : "Ajustes"}</h2>${msg ? `<p>${esc(msg)}</p>` : ""}
<label>Clave de API de Anthropic ${st.hasKey ? '<span class="ok">· guardada ✓</span>' : ""}<input id="sKey" type="password" placeholder="${st.hasKey ? "Deja vacío para conservar la actual" : "Empieza por sk-ant-…"}"></label>
<p style="font-size:12.5px">Se saca en <a href="https://console.anthropic.com/settings/keys" target="_blank">console.anthropic.com</a> (se paga por uso, normalmente centavos por guion). ${window.api.web ? "Queda guardada solo en este navegador, en este computador. No la uses en un computador compartido." : "Queda guardada cifrada solo en este PC."}</p>
<label>Calidad <select id="sModel"><option value="claude-opus-5-6">La mejor (Claude Opus 5.6)</option><option value="claude-sonnet-5-6">Más económica (Claude Sonnet 5.6)</option></select></label>
<label>Cuidado al adaptar <select id="sEffort"><option value="high">Alto: recomendado para guiones complejos</option><option value="medium">Medio: más rápido</option><option value="xhigh">Máximo: más lento</option></select></label>
${msg ? '<p style="font-size:12.5px">¿No quieres sacar clave? Cierra esto y usa «Usar Claude.ai gratis».</p>' : ""}
<div class="btns">${st.hasKey ? '<button type="button" id="sDel">Borrar clave</button>' : ""}<button value="cancel">Cancelar</button><button value="ok" class="pri">Guardar</button></div>`, () => {
      window.api.setSettings({ ...($("sKey").value.trim() ? { key: $("sKey").value } : {}), model: $("sModel").value, effort: $("sEffort").value }); toast("Ajustes guardados");
    });
    $("sModel").value = st.model; $("sEffort").value = st.effort;
    if ($("sDel")) $("sDel").onclick = () => { window.api.setSettings({ key: "" }); $("dlg").close(); toast("Clave borrada"); };
  }
  $("bSettings").onclick = () => openSettings();

  /* ---------- exportar ---------- */
  $("exportMenu").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-x]"); if (!b) return;
    const c = ctx(), base = (c.title || "guion").replace(/[\\/:*?"<>|]+/g, "_"), L = S.lines;
    const missing = L.filter((l) => !l.adapt).length;
    if (missing && !/^(project|report)/.test(b.dataset.x) && (await ask("Faltan líneas por adaptar", `${missing === 1 ? "Una línea todavía no tiene" : `${missing} líneas todavía no tienen`} adaptación. En esas se exportará el texto original.`, [["cancel", "Volver"], ["ok", "Exportar así", "pri"]])) !== "ok") return;
    // Pro Tools y Audition: un ZIP con los marcadores y el guion con sus tiempos en varios formatos
    const pack = (app, marker) => ({ name: `${base}_${app}_con_guion.zip`, binary: true, filters: [{ name: "ZIP", extensions: ["zip"] }], data: F.zip([
      marker,
      { name: `${base}_guion_con_tiempos.doc`, data: F.wordDoc(L, c.fps, c.start, c) },
      { name: `${base}_guion_con_tiempos.txt`, data: F.transcript(L, c.fps, c.start, c), bom: true },
      { name: `${base}_lista_timecode_Excel.txt`, data: F.ptText(L, c.fps, c.start, c.title), bom: true },
      { name: `${base}_adaptado.srt`, data: F.srt(L, c.fps, c.start), bom: true },
    ]) });
    const X = {
      audition: () => pack("Audition", { name: `${base}_marcadores_Audition.csv`, data: F.audition(L, c.fps, c.start) }),
      midi: () => pack("ProTools", { name: `${base}_marcadores_ProTools.mid`, base64: F.midi(L, c.fps, c.start) }),
      pttxt: () => ({ name: `${base}_lista_timecode.txt`, data: F.ptText(L, c.fps, c.start, c.title), filters: [{ name: "Texto", extensions: ["txt"] }] }),
      srt: () => ({ name: `${base}_adaptado.srt`, data: F.srt(L, c.fps, c.start), filters: [{ name: "SRT", extensions: ["srt"] }] }),
      doc: () => ({ name: `${base}_guion_adaptado.doc`, data: F.wordDoc(L, c.fps, c.start, c), filters: [{ name: "Word", extensions: ["doc"] }] }),
      report: () => ({ name: `${base}_informe_adaptacion.html`, data: F.report(L, c.fps, c.start, c), filters: [{ name: "HTML", extensions: ["html"] }] }),
      project: () => ({ name: `${base}.adaptacion.json`, data: JSON.stringify({ ctx: { ...c, ia: undefined, glossary: undefined, startTc: $("cStart").value }, glossary: S.glossary, prod: PROD.dump(), pages: S.pages, paused: S.paused, ia: S.ia, iaLog: S.iaLog, lines: L.map(({ warn, hints, syl, osyl, tried, ...l }) => l) }, null, 1), filters: [{ name: "Proyecto", extensions: ["json"] }] }),
    };
    const p = b.dataset.x === "reportpdf" ? await window.api.savePdf({ name: `${base}_informe_para_el_cliente.pdf`, html: F.report(L, c.fps, c.start, c) }) : await window.api.saveFile(X[b.dataset.x]());
    if (!p) return;
    if (p === "printed") { exported = true; steps(); toast("En la ventana de imprimir elige «Guardar como PDF»"); return; }
    exported = true; steps(); status(`Guardado: ${p}`);
    const help = HELP[b.dataset.x];
    if (help) { const fold = !!window.api.showInFolder; dialog(`<h2>${help[0]}</h2><div class="path">${fold ? "" : "Guardado en Descargas: "}${esc(p)}</div>${help[1]}<div class="btns">${fold ? '<button type="button" id="bShow">Mostrar en la carpeta</button>' : ""}<button value="cancel" class="pri">Listo</button></div>`); if (fold) $("bShow").onclick = () => window.api.showInFolder(p); }
    else toast("Archivo guardado");
  });
  const HELP = {
    audition: ["Cómo abrirlo en Adobe Audition", `<p style="font-size:12.5px">Es un ZIP: ábrelo o descomprímelo. Trae los marcadores y el guion con sus tiempos (Word, texto, lista para Excel y SRT).</p><div class="stepbox"><i>1</i><p>Abre tu sesión o el archivo de audio o video.</p><i>2</i><p>Menú Ventana › <b>Marcadores</b> (Alt + 8).</p><i>3</i><p>En el menú ☰ del panel elige <b>Importar marcadores…</b> y selecciona el archivo .csv.</p></div><p style="font-size:12.5px">Cada marcador trae la línea adaptada como nombre. El original y las notas van en la descripción.</p>`],
    midi: ["Cómo abrirlo en Pro Tools", `<p style="font-size:12.5px">Es un ZIP: ábrelo o descomprímelo. Trae los marcadores y el guion con sus tiempos (Word, texto, lista para Excel y SRT).</p><div class="stepbox"><i>1</i><p>Menú Archivo › Importar › <b>MIDI…</b> y elige el archivo .mid. También puedes arrastrarlo a la sesión.</p><i>2</i><p>Ubícalo en el <b>inicio de la sesión</b>. Si pregunta por el tempo, acepta importarlo (120 BPM).</p><i>3</i><p>Los marcadores aparecen en la regla con el número, el personaje y la línea. La pista MIDI vacía se puede borrar.</p></div><p style="font-size:12.5px">Si no aparecen, revisa en la ventana de importación que esté marcada la opción de importar marcadores.</p>`],
    doc: ["Guion guardado", `<p>Ábrelo con Word. Trae timecode, personaje, adaptación, original y las notas de cada línea.</p>`],
    report: ["Informe guardado", `<p>Se abre con doble clic en el navegador.</p>`],
    reportpdf: ["Informe para el cliente guardado", `<p>Es un PDF listo para enviar. Trae los criterios del cliente y del estudio, y solo los cambios importantes con su página, línea, personaje y porqué.</p>`],
  };

  /* ---------- pestaña del informe ---------- */
  function showReport() {
    const c = ctx();
    [["rCli", $("cClient").value], ["rEst", studio()]].forEach(([id, v]) => { if (document.activeElement !== $(id)) $(id).value = v; });
    $("rLibre").checked = c.libre; $("rFrame").srcdoc = F.report(S.lines, c.fps, c.start, c);
  }
  $("rCli").addEventListener("input", () => { $("cClient").value = $("rCli").value; });
  $("rCli").addEventListener("change", () => { showReport(); autoLater(); });
  $("rEst").addEventListener("change", () => { PROD.meta().critEstudio = $("rEst").value.trim(); localStorage.setItem("an_crit", $("rEst").value.trim()); showReport(); autoLater(); });
  $("rLibre").addEventListener("change", () => { PROD.meta().critLibre = $("rLibre").checked; showReport(); autoLater(); });
  $("rReset").onclick = () => { PROD.meta().critEstudio = D.CRIT; localStorage.removeItem("an_crit"); $("rEst").value = D.CRIT; showReport(); autoLater(); };
  function tab(which) {
    [["tGuion", "guionView", "guion"], ["tCabina", "boothView", "cabina"], ["tProd", "prodView", "prod"], ["tInforme", "reportView", "informe"]].forEach(([t, v, k]) => { $(t).classList.toggle("on", which === k); $(t).setAttribute("aria-selected", which === k); $(v).hidden = which !== k; });
    document.body.dataset.tab = which; // fuera del guion, la pantalla se usa completa
    if (which === "cabina") BOOTH.view();
    if (which === "informe") showReport();
    if (which === "prod") PROD.view();
  }
  $("tGuion").onclick = () => tab("guion"); $("tInforme").onclick = () => tab("informe"); $("tCabina").onclick = () => tab("cabina"); $("tProd").onclick = () => tab("prod");
  $("bReplace").onclick = () => PROD.replaceDlg();
  const hooks = { tab, lib: { ...LIB, newId }, openLib, save: () => autoLater(), S: () => S, render: () => render(), dialog, ask, toast, esc, ctx, check, showUnreviewed: () => { tab("guion"); $("fUnrev").checked = true; $("fWarn").checked = false; render(); } };
  PROD.init(hooks); BOOTH.init(hooks);
  $("rPdf").onclick = () => document.querySelector('[data-x="reportpdf"]').click();
  $("rDoc").onclick = async () => { const c = ctx(), base = (c.title || "guion").replace(/[\\/:*?"<>|]+/g, "_"); const p = await window.api.saveFile({ name: `${base}_informe_para_el_cliente.doc`, data: F.report(S.lines, c.fps, c.start, c), filters: [{ name: "Word", extensions: ["doc"] }] }); if (p) { exported = true; steps(); toast("Informe guardado"); } };

  /* ---------- celular: menú de abajo con tres pantallas ---------- */
  function view(v) { $("work").dataset.view = v; document.querySelectorAll("#mnav button").forEach((b) => b.classList.toggle("on", b.dataset.v === v)); $("work").querySelectorAll(".side,.center").forEach((x) => (x.scrollTop = 0)); }
  if ($("mnav")) $("mnav").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) view(b.dataset.v); });
  ["bAI", "bManual", "bPasteAdapt"].forEach((id) => $(id).addEventListener("click", () => view("center")));
  $("types").addEventListener("click", () => view("center"));
  const _render = render;
  render = function () { _render(); watch(); if ($("mnav")) $("mnav").hidden = !S.lines.length; };

  /* ---------- tema e inicio ---------- */
  function theme(t) { document.documentElement.dataset.theme = t; localStorage.setItem("theme", t); $("bTheme").innerHTML = ic(t === "dark" ? "sun" : "moon"); }
  $("bTheme").onclick = () => theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  theme(localStorage.getItem("theme") || "dark");
  $("bSettings").innerHTML = ic("gear"); $("dropIc").innerHTML = ic("file"); $("icSearch").innerHTML = ic("search");
  $("fType").innerHTML = `<option value=""></option>` + Object.keys(D.TYPES).map((k) => `<option value="${k}"></option>`).join("");
  if (window.api.inClaude) document.body.dataset.host = "1";
  if (window.api.claude) window.api.claude.then((ok) => { if (ok) { document.body.dataset.claude = "1"; status("Conectado a tu cuenta de Claude: las propuestas salen solas."); render(); } $("conn").hidden = false; $("conn").className = ok ? "on" : ""; $("conn").textContent = ok ? "Claude conectado" : "Sin Claude"; });
  render();
  // la primera vez que se abre esta versión, el guion listo aparece ya abierto
  const L0 = window.LISTO;
  if (L0 && localStorage.getItem("an_listo") !== L0.id) { openProject(structuredClone(L0.p), L0.name); localStorage.setItem("an_listo", L0.id); autosave(); status(`«${L0.name}» abierto, con las propuestas ya puestas.`); }
  else restoreAuto();
})();
