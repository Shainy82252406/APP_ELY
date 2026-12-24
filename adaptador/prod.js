/* Adaptador Neutro: producción. Reparto, conteo de líneas, pagos por actor, control de cambios en cabina,
   revisión final, buscar y reemplazar, y formatos de control (líneas por actor y resumen general). */
window.PROD = (function () {
  let H; // ayudas que entrega app.js: S(), render, dialog, ask, toast, esc, ctx, check, F
  const $ = (id) => document.getElementById(id);
  const e = (s) => H.esc(s);
  const YEAR = new Date().getFullYear();

  /* ---------- ajustes guardados en este equipo ---------- */
  const DEF = {
    // Tarifario de entretenimiento 2023-2024 de la Asociación Colombiana de Locutores (ACL), casas de doblaje en Colombia,
    // en pesos sin IVA. Es una referencia: cada productora puede tener la suya y se edita en «Tarifas y conteo».
    tarifas: [{ anio: 2024, nombre: "ACL 2023-2024 (referencia)", extra: 0, bandas: [[30, 70900], [40, 76900], [50, 80900], [60, 86900], [70, 94900], [80, 106900], [90, 120900], [100, 134900], [110, 148900], [120, 160900], [130, 174900], [140, 186900], [150, 200900], [160, 212900], [170, 226900], [180, 238900], [190, 252900], [200, 266900], [210, 272900], [250, 306900], [300, 368900], [400, 514900], [500, 588900]] }],
    regla: { modo: "palabras", n: 10 },
    alcance: "bloque", // la tarifa básica cubre las líneas del bloque completo o de cada capítulo
    meta: { productora: "", director: "", locOrigen: "", locDoblaje: "Colombia" },
  };
  const load = (k) => { try { return JSON.parse(localStorage.getItem("an_prod_" + k)); } catch { return null; } };
  const save = (k, v) => localStorage.setItem("an_prod_" + k, JSON.stringify(v));
  const okT = (t) => Array.isArray(t) && t.length && t.every((x) => Array.isArray(x.bandas));
  const cfg = () => ({ tarifas: okT(load("tarifas")) ? load("tarifas") : DEF.tarifas, regla: load("regla") || DEF.regla, alcance: load("alcance") || DEF.alcance });
  const tarifa = (anio) => { const t = cfg().tarifas.slice().sort((a, b) => b.anio - a.anio); return t.find((x) => x.anio <= anio) || t[t.length - 1] || DEF.tarifas[0]; };
  const money = (n) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Math.round(n || 0));

  /* ---------- estado del proyecto (va dentro del proyecto guardado) ---------- */
  let P = fresh();
  const FORMATOS = ["Película", "Serie", "Telenovela", "Reality", "Documental", "Animación", "Anime", "Videojuego", "Audiolibro", "Comercial", "Otro"];
  const SYNC = { lip: "Lipsync", vos: "Voice over en sincro", vod: "Voice over desfasado (entrada y salida)", vods: "Voice over desfasado en la entrada, termina en sincro" };
  const SYNC_C = { lip: "Lipsync", vos: "VO en sincro", vod: "VO desfasado", vods: "VO desf. → sincro" };
  const syncOf = (l) => l.sync || P.meta.sync || "lip";
  function fresh() { const m = DEF.meta; return { cast: {}, calls: {}, meta: { productora: m.productora, produccion: "", director: m.director, capitulo: "", locOrigen: m.locOrigen, locDoblaje: m.locDoblaje, fecha: "", anio: YEAR, formato: "", sync: "lip", traduccion: "", adaptacion: "", ingeniero: "", mezcla: "" }, log: [], extra: [], capIds: [], review: { by: "", obs: "", done: false } }; }
  // valor por rangos: hasta N líneas vale X; por encima del último rango, línea extra
  const minCall = (t) => (t.bandas[0] || [0, 0])[1];
  const incl = (t) => (t.bandas[0] || [0])[0];
  function priceOf(n, t) {
    if (n <= 0) return 0;
    const b = t.bandas.slice().sort((x, y) => x[0] - y[0]), hit = b.find(([h]) => n <= h);
    if (hit) return hit[1];
    const last = b[b.length - 1] || [0, 0]; return last[1] + (n - last[0]) * (t.extra || 0);
  }
  function rangeOf(n, t) { const b = t.bandas.slice().sort((x, y) => x[0] - y[0]); let lo = 1; for (const [h] of b) { if (n <= h) return `${lo}–${h}`; lo = h + 1; } return `más de ${lo - 1}`; }

  /* ---------- conteo ---------- */
  const words = (t) => (String(t || "").match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
  function count(t) {
    const r = cfg().regla;
    if (!String(t || "").trim()) return 0;
    if (r.modo === "intervencion") return 1;
    if (r.modo === "caracteres") return Math.max(1, Math.ceil(String(t).replace(/\s+/g, " ").trim().length / (r.n || 60)));
    return Math.max(1, Math.ceil(words(t) / (r.n || 10)));
  }
  const added = (l) => l.estado === "cabina" || l.estado === "faltaba";
  const quit = (l) => l.estado === "quitada";
  // líneas que se graban (y se pagan) y líneas del guion original (presupuesto)
  const lines = (l) => (quit(l) ? 0 : l.lc != null ? l.lc : count(l.adapt || l.orig));
  const budget = (l) => (added(l) ? 0 : count(l.orig));
  function shape(l) { // acortada / alargada respecto al original
    if (added(l) || quit(l) || !l.adapt || !l.orig) return "";
    const a = lines(l), b = budget(l);
    return a < b ? "acortada" : a > b ? "alargada" : "";
  }
  const actorOf = (name, cast) => ((cast || P.cast)[name] || "").trim();

  /* ---------- totales de uno o varios capítulos ---------- */
  function chapters() {
    const S = H.S();
    const cur = { cap: P.meta.capitulo || "1", lines: S.lines, cast: P.cast, title: H.ctx().title };
    return [cur, ...P.extra].sort((a, b) => (parseFloat(a.cap) || 0) - (parseFloat(b.cap) || 0));
  }
  function byCharacter(chs) { // personaje + actor → capítulos, intervenciones, líneas, presupuesto
    const m = new Map();
    chs.forEach((ch) => ch.lines.forEach((l) => {
      const name = (l.char || "Sin personaje").trim(), actor = actorOf(name, ch.cast), k = name + "|" + actor;
      if (!m.has(k)) m.set(k, { name, actor, caps: new Map(), interv: 0, lines: 0, budget: 0 });
      const r = m.get(k);
      if (!quit(l)) r.interv++;
      r.lines += lines(l); r.budget += budget(l);
      r.caps.set(ch.cap, (r.caps.get(ch.cap) || 0) + lines(l));
    }));
    return [...m.values()].filter((r) => r.interv || r.budget);
  }
  function byActor(chs) {
    const m = new Map();
    byCharacter(chs).forEach((r) => {
      const k = r.actor || "(sin actor) " + r.name;
      if (!m.has(k)) m.set(k, { actor: r.actor, label: r.actor || "Sin asignar", chars: [], caps: new Map(), interv: 0, lines: 0, budget: 0 });
      const a = m.get(k);
      a.chars.push(r.name); a.interv += r.interv; a.lines += r.lines; a.budget += r.budget;
      r.caps.forEach((v, c) => a.caps.set(c, (a.caps.get(c) || 0) + v));
    });
    return [...m.values()].sort((a, b) => b.lines - a.lines);
  }
  function pay(a) { // valor según el rango de líneas, por bloque o por capítulo, más llamados adicionales
    const t = tarifa(+P.meta.anio || YEAR), per = cfg().alcance === "capitulo", calls = +(P.calls[a.label] || 0);
    const callV = calls * minCall(t);
    if (!per) return { t, range: a.lines ? rangeOf(a.lines, t) : "", calls, total: priceOf(a.lines, t) + callV, budgetTotal: priceOf(a.budget, t) };
    let total = 0; a.caps.forEach((n) => (total += priceOf(n, t)));
    return { t, range: "por capítulo", calls, total: total + callV, budgetTotal: null };
  }

  /* ---------- tarjeta: fila de control ---------- */
  const EST = { cabina: "Agregada en cabina", faltaba: "Faltaba en el guion", quitada: "No se graba" };
  function cardCtl(l, i) {
    const sh = shape(l), n = lines(l), b = budget(l);
    const chip = l.estado ? `<span class="est e-${l.estado}">${EST[l.estado]}</span>` : sh ? `<span class="est e-${sh}" title="Original: ${b} ${b === 1 ? "línea" : "líneas"}. Adaptación: ${n}.">${sh === "acortada" ? `Se acortó: ${b} → ${n} líneas` : `Se alargó: ${b} → ${n} líneas`}</span>` : "";
    const needWhy = l.estado || sh;
    return `<div class="ctl">
<label class="rv${l.rev ? " on" : ""}"><input type="checkbox" data-rv="${i}"${l.rev ? " checked" : ""}> Revisada</label>
<select class="sy" data-sy="${i}" title="Tipo de sincronía de esta línea"><option value="">${e(SYNC_C[P.meta.sync || "lip"])} (como el proyecto)</option>${Object.entries(SYNC_C).map(([k, v]) => `<option value="${k}"${l.sync === k ? " selected" : ""}>${v}</option>`).join("")}</select>
<label class="ge${l.gesto ? " on" : ""}" title="La línea tiene un gesto (respiración, risa, esfuerzo…)"><input type="checkbox" data-ge="${i}"${l.gesto ? " checked" : ""}> Gesto</label>
<label class="lc" title="Líneas que cuenta para el pago. Se calcula sola; puedes corregirla.">Líneas <input type="number" min="0" data-lc="${i}" value="${n}"${l.lc != null ? ' class="man"' : ""}></label>
${chip}${needWhy ? `<input class="mot" data-mot="${i}" value="${e(l.motivo || "")}" placeholder="¿Por qué? (sale en el reporte)">` : ""}
${quit(l) ? `<button class="link" data-restore="${i}">Volver a incluir</button>` : ""}
<button class="add" data-addafter="${i}" title="Agregar una línea después de esta (cabina o algo que faltaba en el guion)">+ Línea</button></div>`;
  }
  const cardClass = (l) => (quit(l) ? " quit" : added(l) ? " addl" : "");

  function onRows(ev) {
    const t = ev.target, S = H.S();
    if (t.dataset.rv != null) { S.lines[+t.dataset.rv].rev = t.checked; H.render(); return true; }
    const r = t.closest("[data-restore]");
    if (r) { const l = S.lines[+r.dataset.restore]; log("restaurada", l, "Se volvió a incluir"); delete l.estado; H.render(); return true; }
    const a = t.closest("[data-addafter]");
    if (a) { addLine(+a.dataset.addafter); return true; }
    return false;
  }
  function onRowsChange(ev) {
    const t = ev.target, S = H.S();
    if (t.dataset.lc != null) { const l = S.lines[+t.dataset.lc], v = t.value === "" ? null : Math.max(0, +t.value); l.lc = v === count(l.adapt || l.orig) ? null : v; H.render(); return true; }
    if (t.dataset.mot != null) { S.lines[+t.dataset.mot].motivo = t.value.trim(); return true; }
    if (t.dataset.sy != null) { const l = S.lines[+t.dataset.sy]; if (t.value) l.sync = t.value; else delete l.sync; return true; }
    if (t.dataset.ge != null) { const l = S.lines[+t.dataset.ge]; l.gesto = t.checked; t.parentElement.classList.toggle("on", t.checked); return true; }
    return false;
  }
  function log(tipo, l, txt) { P.log.push({ tipo, n: H.S().lines.indexOf(l) + 1, char: l.char, txt, at: new Date().toISOString() }); }

  // quitar una línea: no se graba (sigue en el reporte) o borrarla del todo
  function delLine(i) {
    const S = H.S(), l = S.lines[i];
    H.dialog(`<h2>Quitar la línea ${i + 1}</h2><p>«${e((l.adapt || l.orig).slice(0, 140))}»</p>
<label>¿Por qué? <input id="dMot" placeholder="Ej.: el director la cortó en cabina"></label>
<div class="btns"><button value="cancel">Cancelar</button><button value="del">Borrar del todo (fue un error al leer el guion)</button><button value="ok" class="pri">No se graba (se descuenta del pago)</button></div>`, () => {
      l.estado = "quitada"; l.motivo = $("dMot").value.trim(); log("quitada", l, l.motivo); H.render(); H.toast("La línea queda marcada como «No se graba».");
    });
    $("dlgForm").addEventListener("submit", (ev) => { if (ev.submitter && ev.submitter.value === "del") { S.lines.splice(i, 1); S.sel = -1; setTimeout(H.render, 0); } }, { once: true });
  }
  // agregar una línea en cabina o una que faltaba en el guion
  function addLine(i) {
    const S = H.S(), prev = S.lines[i] || {}, chars = [...new Set(S.lines.map((l) => l.char).filter(Boolean))];
    H.dialog(`<h2>Agregar una línea después de la ${i + 1}</h2>
<div class="seg"><label><input type="radio" name="aT" value="cabina" checked> Se agregó en cabina</label><label><input type="radio" name="aT" value="faltaba"> Se escucha en el audio y no estaba en el guion</label></div>
<label>Personaje <input id="aC" list="aCl" value="${e(prev.char || "")}"><datalist id="aCl">${chars.map((c) => `<option value="${e(c)}">`).join("")}</datalist></label>
<label>Lo que se dice en español <textarea id="aA" rows="2"></textarea></label>
<label>Original <span class="opt">si lo hay</span><textarea id="aO" rows="2"></textarea></label>
<label>¿Por qué se agregó? <input id="aM" placeholder="Ej.: al director le gustó «¡De una!» y pidió repetirlo"></label>
<div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Agregar</button></div>`, () => {
      const adapt = $("aA").value.replace(/\s+/g, " ").trim();
      if (!adapt) { $("aA").style.borderColor = "var(--bad)"; return false; }
      const tipo = document.querySelector('input[name="aT"]:checked').value;
      const l = H.check({ char: $("aC").value.trim(), orig: $("aO").value.replace(/\s+/g, " ").trim(), adapt, literal: "", notes: [], alts: [], mode: prev.mode || "ON", tcIn: null, tcOut: null, estado: tipo, motivo: $("aM").value.trim(), rev: true, page: prev.page, pageEst: prev.pageEst });
      S.lines.splice(i + 1, 0, l); log(tipo, l, l.motivo); H.render(); H.toast("Línea agregada");
    });
  }

  /* ---------- buscar y reemplazar en todo el guion ---------- */
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function finder(q, whole, accents) {
    const src = accents ? reEsc(q) : [...reEsc(q)].map((c) => { const b = fold(c).toLowerCase(); const v = { a: "aáàä", e: "eéèë", i: "iíìï", o: "oóòö", u: "uúùü", n: "nñ" }[b]; return v ? `[${v}${v.toUpperCase()}]` : c; }).join("");
    return new RegExp(whole ? `(?<![\\p{L}\\p{N}])${src}(?![\\p{L}\\p{N}])` : src, "giu");
  }
  function keepCase(found, rep) {
    if (found === found.toUpperCase() && found !== found.toLowerCase() && found.length > 1) return rep.toUpperCase();
    if (found[0] && found[0] === found[0].toUpperCase() && found[0] !== found[0].toLowerCase()) return rep.charAt(0).toUpperCase() + rep.slice(1);
    return rep;
  }
  function replaceDlg() {
    const S = H.S();
    H.dialog(`<h2>Buscar y reemplazar en todo el guion</h2><p class="muted" style="font-size:12.5px;margin-top:0">Cambia una palabra en todas las líneas adaptadas de una vez. Ej.: el cliente no aceptó «poli» y hay que poner «policía».</p>
<div class="row2"><label>Buscar <input id="rQ" value="${e($("fSearch").value.trim())}" placeholder="poli"></label><label>Cambiar por <input id="rR" placeholder="policía"></label></div>
<label class="chk"><input type="checkbox" id="rW" checked><span>Solo la palabra completa (no cambia «política» al buscar «poli»)</span></label>
<label class="chk"><input type="checkbox" id="rG" checked><span>Agregarlo al glosario para que la IA lo use en adelante</span></label>
<div id="rList" class="rlist"><p class="muted">Escribe la palabra para ver dónde aparece.</p></div>
<label>Motivo <input id="rM" placeholder="Ej.: el cliente pidió no usar «poli»"></label>
<div class="btns"><button value="cancel">Cerrar</button><button value="ok" class="pri" id="rGo" disabled>Reemplazar</button></div>`, () => {
      const q = $("rQ").value.trim(), rep = $("rR").value.trim(); if (!q) return false;
      const re = finder(q, $("rW").checked, false), pick = new Set([...document.querySelectorAll("#rList input:checked")].map((x) => +x.value));
      let n = 0;
      pick.forEach((i) => { const l = S.lines[i], before = l.adapt; l.adapt = l.adapt.replace(re, (m) => (n++, keepCase(m, rep))); if (l.adapt !== before) { (l.hist = l.hist || []).push({ de: before, a: l.adapt }); H.check(l); } });
      P.log.push({ tipo: "reemplazo", de: q, a: rep, lineas: [...pick].map((i) => i + 1), veces: n, txt: $("rM").value.trim(), at: new Date().toISOString() });
      if ($("rG").checked && rep) { const g = S.glossary.find((x) => x.original.toLowerCase() === q.toLowerCase()); if (g) g.adaptado = rep; else S.glossary.push({ original: q, adaptado: rep, motivo: $("rM").value.trim() || "Pedido del cliente" }); }
      H.render(); H.toast(`Listo: ${n} ${n === 1 ? "cambio" : "cambios"} en ${pick.size} ${pick.size === 1 ? "línea" : "líneas"}`);
    });
    const upd = () => {
      const q = $("rQ").value.trim(), rep = $("rR").value.trim();
      if (!q) { $("rList").innerHTML = `<p class="muted">Escribe la palabra para ver dónde aparece.</p>`; $("rGo").disabled = true; return; }
      const re = finder(q, $("rW").checked, false), hits = [];
      S.lines.forEach((l, i) => { if (l.adapt && (re.lastIndex = 0, re.test(l.adapt))) hits.push(i); });
      $("rGo").disabled = !hits.length;
      $("rGo").textContent = hits.length ? `Reemplazar en ${hits.length} ${hits.length === 1 ? "línea" : "líneas"}` : "Reemplazar";
      $("rList").innerHTML = hits.length ? `<p class="muted" style="margin:0 0 6px">Aparece en ${hits.length} ${hits.length === 1 ? "línea" : "líneas"}. Desmarca las que no quieras cambiar.</p>` + hits.map((i) => {
        const l = S.lines[i], hl = e(l.adapt).replace(new RegExp(finder(e(q), $("rW").checked, false).source, "giu"), (m) => `<mark>${m}</mark>${rep ? `<ins>${e(keepCase(m, rep))}</ins>` : ""}`);
        return `<label class="hit"><input type="checkbox" value="${i}" checked><span><b>${i + 1} · ${e(l.char || "")}</b> ${hl}</span></label>`;
      }).join("") : `<p class="muted">No aparece en ninguna línea adaptada.</p>`;
      document.querySelectorAll("#rList input").forEach((x) => x.addEventListener("change", () => { const k = document.querySelectorAll("#rList input:checked").length; $("rGo").disabled = !k; $("rGo").textContent = `Reemplazar en ${k} ${k === 1 ? "línea" : "líneas"}`; }));
    };
    ["rQ", "rR", "rW"].forEach((id) => $(id).addEventListener("input", upd)); upd();
  }

  /* ---------- pestaña de producción ---------- */
  const M = [["productora", "Productora de doblaje"], ["produccion", "Producción (serie o película)"], ["director", "Director de doblaje"], ["capitulo", "Capítulo"], ["locOrigen", "Locación de origen"], ["locDoblaje", "Locación de doblaje"], ["fecha", "Fecha de inicio"], ["anio", "Año de la tarifa"], ["traduccion", "Traducción"], ["adaptacion", "Adaptación"], ["ingeniero", "Ingeniero de grabación"], ["mezcla", "Mezcla"]];
  let sec = 0;
  /* ---------- capítulos del mismo proyecto: salen de «Mis libretos» ---------- */
  const keepGroup = () => { P.capIds = P.extra.map((c) => c.id).filter(Boolean); };
  const toChapter = (r) => { const p = r.p, pr = p.prod || {}; return { id: r.id, cap: (pr.meta && pr.meta.capitulo) || (String(r.name).match(/\d+/) || ["?"])[0], lines: p.lines, cast: pr.cast || {}, title: r.name }; };
  async function loadGroup() {
    const mine = P, ids = [...(P.capIds || [])], out = [];
    for (const id of ids) { const r = await H.lib.get(id).catch(() => null); if (r && r.p && r.p.lines) out.push(toChapter(r)); }
    if (mine !== P) return; // ya se abrió otro guion
    P.extra = out; if (ids.length) H.render();
  }
  async function addChapters() {
    const S = H.S(), all = (await H.lib.all().catch(() => [])).filter((r) => r.id !== S.id), has = new Set(P.extra.map((c) => c.id));
    const cur = P.meta.capitulo, guess = (t) => (String(t || "").match(/(?:cap[ií]?t?u?l?o?|ep(?:isodio)?|e)[\s._-]*0*(\d{1,3})(?!\d)/i) || ["", ""])[1]; // número sacado del nombre
    H.dialog(`<h2>Agregar capítulos</h2><p>Marca los libretos que son capítulos de este mismo proyecto.</p>
<label>Este guion es el capítulo <input id="cThis" value="${e(cur || guess(S.file))}" placeholder="Ej.: 1" style="max-width:120px"></label>
${all.length ? `<div class="clist">${all.map((r) => `<div class="citem"><label><input type="checkbox" data-cid="${e(r.id)}"${has.has(r.id) ? " checked" : ""}><span>${e(r.name)}<small>${r.n} intervenciones</small></span></label><label class="cn">Cap. <input data-cnum="${e(r.id)}" value="${e(r.cap || guess(r.file) || guess(r.name))}" placeholder="N.º"></label></div>`).join("")}</div>` : `<p><i>Todavía no tienes otros libretos. Abre cada capítulo una vez y aparecerá aquí.</i></p>`}
<button type="button" id="cFile" class="link">Traer capítulos desde archivos de proyecto</button><input type="file" id="cFileIn" accept=".json" multiple hidden>
<div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Guardar</button></div>`, () => {
      P.meta.capitulo = $("cThis").value.trim();
      const pick = [...document.querySelectorAll("[data-cid]")].filter((x) => x.checked).map((x) => [x.dataset.cid, document.querySelector(`[data-cnum="${x.dataset.cid}"]`).value.trim()]);
      (async () => {
        for (const [id, n] of pick) { const r = await H.lib.get(id); if (!r || !n) continue; r.p.prod = r.p.prod || {}; r.p.prod.meta = { ...(r.p.prod.meta || {}), capitulo: n }; r.cap = n; await H.lib.put(r); }
        P.capIds = pick.map((x) => x[0]); await loadGroup(); if (!pick.length) { P.extra = []; H.render(); } H.save();
      })();
    });
    $("cFile").onclick = () => $("cFileIn").click();
    $("cFileIn").onchange = async (ev) => {
      let n = 0, bad = 0;
      for (const f of ev.target.files) { try { const p = JSON.parse((await f.text()).replace(/^\uFEFF/, "")); if (!p.lines) { bad++; continue; } const id = H.lib.newId(); await H.lib.put({ id, name: (p.ctx && p.ctx.title) || f.name, file: f.name, at: Date.now(), n: p.lines.length, done: p.lines.filter((l) => l.adapt).length, cap: (p.prod && p.prod.meta && p.prod.meta.capitulo) || (f.name.match(/\d+/) || [""])[0], p }); P.capIds = [...(P.capIds || []), id]; n++; } catch { bad++; } }
      if (n) { await loadGroup(); H.save(); }
      H.toast(n ? `Agregué ${n} ${n === 1 ? "capítulo" : "capítulos"}${bad ? `; ${bad} no los reconocí` : ""}` : "No reconocí esos archivos. Usa los que salen de «Guardar proyecto».");
      if ($("dlg").open) { $("dlg").close(); addChapters(); }
    };
  }
  async function openChapter(id) { // al pasar a otro capítulo, se lleva el grupo, el reparto y los datos del proyecto
    const S = H.S(), group = [S.id, ...(P.capIds || [])].filter((x) => x && x !== id), from = P;
    const at = document.body.dataset.tab; await H.openLib(id); if (at) H.tab(at); // sigue en la misma pestaña
    if (P === from) return;
    P.capIds = group;
    ["productora", "produccion", "director", "formato", "ingeniero", "totalCaps"].forEach((k) => { if (!P.meta[k] && from.meta[k]) P.meta[k] = from.meta[k]; });
    Object.entries(from.cast).forEach(([k, v]) => { if (v && !P.cast[k]) P.cast[k] = v; });
    await loadGroup(); H.save();
  }
  function view() {
    const S = H.S(), chs = chapters(), acts = byActor(chs), chars = byCharacter([chs.find((c) => c.lines === S.lines)]);
    const t = tarifa(+P.meta.anio || YEAR), noRate = !t.bandas.some((b) => b[1] > 0), allActors = [...new Set(Object.values(P.cast).filter(Boolean))];
    const tot = acts.reduce((s, a) => { const p = pay(a); s.l += a.lines; s.b += a.budget; s.p += p.total; s.pb += p.budgetTotal || 0; return s; }, { l: 0, b: 0, p: 0, pb: 0 });
    const changes = S.lines.map((l, i) => ({ l, i, k: l.estado || shape(l) })).filter((x) => x.k);
    const rev = S.lines.filter((l) => l.rev).length, perCap = cfg().alcance === "capitulo";
    const G = ["Datos y reparto", "Pagos", "Páginas y créditos", "Cambios y revisión"];
    $("prodView").innerHTML = `
<div class="subtabs" role="tablist">${G.map((g, k) => `<button role="tab" data-sec="${k}" aria-selected="${sec === k}">${g}</button>`).join("")}</div>
<div class="pgrid">
<section class="panel"><h3>Datos de la producción</h3><p class="hint">Salen en los formatos de control y de pago.</p>
<div class="mgrid"><label>Formato<select data-meta="formato"><option value="">Elige…</option>${FORMATOS.map((f) => `<option${P.meta.formato === f ? " selected" : ""}>${f}</option>`).join("")}</select></label><label>Tipo de doblaje<select data-meta="sync">${Object.entries(SYNC).map(([k, v]) => `<option value="${k}"${(P.meta.sync || "lip") === k ? " selected" : ""}>${v}</option>`).join("")}</select></label>${M.map(([k, lab]) => `<label>${lab}<input data-meta="${k}" value="${e(P.meta[k] ?? "")}"${k === "anio" ? ' type="number"' : ""}${k === "fecha" ? ' placeholder="Ej.: enero 6 de 2026"' : ""}${k === "capitulo" ? ' placeholder="Ej.: 7"' : ""}></label>`).join("")}</div></section>

<section class="panel"><div class="ph"><div><h3>Reparto de este capítulo</h3><p class="hint">Escribe el actor de cada personaje. Si un actor hace varios personajes, se suman.</p></div></div>
<datalist id="actL">${allActors.map((a) => `<option value="${e(a)}">`).join("")}</datalist>
<div class="tscroll"><table class="ptab"><tr><th>Personaje</th><th>Actor</th><th class="n">Interv.</th><th class="n">Líneas</th><th class="n">Original</th></tr>
${chars.sort((a, b) => b.lines - a.lines).map((r) => `<tr><td>${e(r.name)}</td><td><input list="actL" data-cast="${e(r.name)}" value="${e(r.actor)}" placeholder="Actor"></td><td class="n">${r.interv}</td><td class="n"><b>${r.lines}</b></td><td class="n ${r.lines < r.budget ? "dn" : r.lines > r.budget ? "up" : ""}">${r.budget}</td></tr>`).join("")}</table></div></section>

<section class="panel wide"><div class="ph"><div><h3>Pagos por actor</h3><p class="hint">Tabla «${e(t.nombre || t.anio)}»: llamado mínimo ${money(minCall(t))} de 1 a ${incl(t)} líneas, y sube por rangos${perCap ? ", en cada capítulo" : ""}. Capítulos: ${chs.map((c) => e(c.cap)).join(", ")}.${t.anio < (+P.meta.anio || YEAR) ? ` <b>Ojo:</b> no hay tabla de ${+P.meta.anio || YEAR}; se usa la de ${t.anio}.` : ""}</p></div><button id="pRates">Tarifas y conteo</button></div>
${noRate ? `<div class="wbox"><div><p><b>Faltan las tarifas.</b> Pon los valores en «Tarifas y conteo» para ver los pagos.</p></div></div>` : ""}
<div class="tscroll"><table class="ptab"><tr><th>Actor</th><th>Personajes</th><th class="n">Líneas</th><th class="n">Rango</th><th class="n" title="Llamados adicionales por ajustes de texto: cada uno se cobra como llamado mínimo">Llamados extra</th><th class="n">A pagar</th><th class="n">Según guion original</th><th class="n">Diferencia</th></tr>
${acts.map((a) => { const p = pay(a), d = p.budgetTotal == null ? null : p.total - p.budgetTotal; return `<tr><td>${e(a.label)}</td><td class="sm">${e(a.chars.join(", "))}</td><td class="n"><b>${a.lines}</b></td><td class="n sm">${p.range}</td><td class="n"><input type="number" min="0" class="calls" data-calls="${e(a.label)}" value="${p.calls || ""}" placeholder="0"></td><td class="n"><b>${money(p.total)}</b></td><td class="n">${p.budgetTotal == null ? "" : money(p.budgetTotal) + ` <span class="sm">(${a.budget} l.)</span>`}</td><td class="n ${d < 0 ? "dn" : d > 0 ? "up" : ""}">${d ? (d > 0 ? "+" : "−") + money(Math.abs(d)) : ""}</td></tr>`; }).join("")}
<tr class="tot"><td>Total</td><td></td><td class="n">${tot.l}</td><td></td><td></td><td class="n">${money(tot.p)}</td><td class="n">${perCap ? "" : money(tot.pb)}</td><td class="n ${tot.p - tot.pb < 0 ? "dn" : tot.p - tot.pb > 0 ? "up" : ""}">${perCap || !(tot.p - tot.pb) ? "" : (tot.p - tot.pb > 0 ? "+" : "−") + money(Math.abs(tot.p - tot.pb))}</td></tr></table></div>
<div class="pbtns"><button data-px="pagos:pdf" class="pri">Pagos en PDF</button><button data-px="pagos:xls">Pagos en Excel</button><button data-px="control:pdf">Control de líneas por actor</button><button data-px="resumen:pdf">Resumen general de control</button><button data-px="control:doc">Control para Word</button><button data-px="resumen:doc">Resumen para Word</button></div>
<div class="caps"><b>Sumar capítulos</b> <span class="muted">Para pagar varios capítulos juntos (por ejemplo del 1 al 15).</span>
<div>${P.extra.map((c, k) => `<span class="capchip">Cap. ${e(c.cap)} · ${c.lines.length} intervenciones <button class="icon" data-rmcap="${k}" title="Quitar">×</button></span>`).join("")}<button id="pAddCaps">+ Agregar capítulos</button></div></div></section>

<section class="panel wide"><div class="ph"><div><h3>Páginas y créditos</h3><p class="hint">${pagesInfo()}</p></div></div>
<div class="pbtns"><button data-px="paginas:pdf" class="pri">Control por página (PDF)</button><button data-px="paginas:xls">Control por página (Excel)</button><button data-px="creditos:pdf">Hoja de créditos (PDF)</button><button data-px="creditos:doc">Créditos para Word</button></div></section>

<section class="panel wide"><div class="ph"><div><h3>Control de cambios</h3><p class="hint">Líneas acortadas o alargadas, agregadas en cabina, que faltaban en el guion o que no se graban. Esto cambia lo que se le paga a cada actor.</p></div><button id="pFind">Buscar y reemplazar</button></div>
${changes.length ? `<div class="tscroll"><table class="ptab"><tr><th>#</th><th>Personaje</th><th>Qué pasó</th><th>Línea</th><th class="n">Líneas</th><th>Motivo</th></tr>${changes.map(({ l, i, k }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td><span class="est e-${k}">${EST[k] || (k === "acortada" ? "Se acortó" : "Se alargó")}</span></td><td class="sm">${e(l.adapt || l.orig)}</td><td class="n">${added(l) ? "+" + lines(l) : quit(l) ? "−" + budget(l) : budget(l) + " → " + lines(l)}</td><td class="sm">${e(l.motivo || "")}</td></tr>`).join("")}</table></div>` : `<p class="muted">Todavía no hay cambios. En cada tarjeta del guion puedes agregar una línea, quitarla o corregir cuántas líneas cuenta.</p>`}
${P.log.filter((x) => x.tipo === "reemplazo").map((x) => `<p class="sm">Se cambió «${e(x.de)}» por «${e(x.a)}» en ${x.lineas.length} ${x.lineas.length === 1 ? "línea" : "líneas"}${x.txt ? ": " + e(x.txt) : ""}.</p>`).join("")}</section>

<section class="panel wide"><div class="ph"><div><h3>Revisión final</h3><p class="hint">Marca «Revisada» en cada tarjeta del guion. Al terminar, el reporte dice qué se cambió, qué se agregó, qué se quitó y qué faltó revisar.</p></div></div>
<div class="pbar"><i style="width:${S.lines.length ? (rev / S.lines.length) * 100 : 0}%"></i></div><p class="sm">${rev} de ${S.lines.length} líneas revisadas.</p>
<div class="row2"><label>Quién revisa <input id="pBy" value="${e(P.review.by)}" placeholder="Tu nombre"></label><label>Observaciones <input id="pObs" value="${e(P.review.obs)}" placeholder="Ej.: falta grabar la canción del cap. 7"></label></div>
<div class="pbtns"><button id="pUnrev">Ver solo las que faltan</button><button data-px="revision:pdf" class="pri">Reporte de revisión (PDF)</button><button data-px="revision:doc">Reporte para Word</button></div></section>
</div>`;
    $("prodView").querySelectorAll("[data-meta]").forEach((x) => x.addEventListener("change", () => { P.meta[x.dataset.meta] = x.dataset.meta === "anio" ? +x.value || YEAR : x.value.trim(); syncLeft(); if (x.dataset.meta === "sync") H.render(); else view(); }));
    $("prodView").querySelectorAll("[data-calls]").forEach((x) => x.addEventListener("change", () => { P.calls[x.dataset.calls] = Math.max(0, +x.value || 0); view(); }));
    $("prodView").querySelectorAll("[data-cast]").forEach((x) => x.addEventListener("change", () => { P.cast[x.dataset.cast] = x.value.trim(); view(); }));
    // una sección a la vez
    const secs = [...$("prodView").querySelectorAll(".pgrid > section")], of = [0, 0, 1, 2, 3, 3];
    secs.forEach((x, k) => (x.hidden = of[k] !== sec));
    $("prodView").querySelectorAll("[data-sec]").forEach((x) => (x.onclick = () => { sec = +x.dataset.sec; view(); }));
    $("pRates").onclick = ratesDlg; $("pFind").onclick = replaceDlg;
    $("pAddCaps").onclick = addChapters;
    $("prodView").querySelectorAll("[data-rmcap]").forEach((x) => (x.onclick = () => { P.extra.splice(+x.dataset.rmcap, 1); keepGroup(); view(); H.save(); }));
    $("pBy").onchange = () => (P.review.by = $("pBy").value.trim()); $("pObs").onchange = () => (P.review.obs = $("pObs").value.trim());
    $("pUnrev").onclick = () => H.showUnreviewed();
    $("prodView").querySelectorAll("[data-px]").forEach((x) => (x.onclick = () => exportDoc(...x.dataset.px.split(":"))));
  }

  function ratesDlg() {
    const c = cfg(); let T = JSON.parse(JSON.stringify(c.tarifas)).sort((a, b) => b.anio - a.anio), k = 0;
    const band = ([h, v]) => `<tr><td><input type="number" class="bh" value="${h}" min="1"></td><td><input type="number" class="bv" value="${v}" min="0" step="100"></td><td><button type="button" class="icon bx" title="Quitar">×</button></td></tr>`;
    const grab = () => { const t = T[k]; if (!t) return; t.nombre = $("tN").value.trim(); t.anio = +$("tY").value || t.anio; t.extra = +$("tE").value || 0; t.bandas = [...document.querySelectorAll("#tB tr")].map((tr) => [+tr.querySelector(".bh").value, +tr.querySelector(".bv").value || 0]).filter(([h]) => h > 0).sort((a, b) => a[0] - b[0]); };
    const paint = () => {
      const t = T[k];
      $("tSel").innerHTML = T.map((x, j) => `<option value="${j}"${j === k ? " selected" : ""}>${x.anio}${x.nombre ? " · " + e(x.nombre) : ""}</option>`).join("");
      $("tN").value = t.nombre || ""; $("tY").value = t.anio; $("tE").value = t.extra || 0;
      $("tB").innerHTML = t.bandas.map(band).join("");
      document.querySelectorAll("#tB .bx").forEach((b) => (b.onclick = () => b.closest("tr").remove()));
    };
    H.dialog(`<h2>Tarifas y conteo de líneas</h2>
<p class="muted" style="font-size:12.5px;margin-top:0">Viene cargado el tarifario de entretenimiento 2023-2024 de la Asociación Colombiana de Locutores (ACL) para casas de doblaje, en pesos sin IVA: el llamado mínimo cubre de 1 a 30 líneas y el valor sube por rangos. Cámbialo por el de tu productora o agrega el año nuevo. Se guarda en este equipo.</p>
<div class="row2"><label>Tabla <select id="tSel"></select></label><label>Año nuevo: copiar esta tabla subiendo <span style="display:flex;gap:6px"><input id="tPct" type="number" value="5" step="0.1" style="width:80px">% <button type="button" id="tNew">+ Crear</button></span></label></div>
<div class="row2"><label>Nombre <input id="tN" placeholder="Ej.: Tarifa NK 2026"></label><label>Año <input id="tY" type="number"></label></div>
<div class="tscroll" style="max-height:240px"><table class="ptab rates"><tr><th>Hasta (líneas)</th><th>Valor (COP)</th><th></th></tr><tbody id="tB"></tbody></table></div>
<button type="button" id="tAdd" class="link">+ Agregar rango</button>
<label>Por encima del último rango, cada línea extra vale (COP) <input id="tE" type="number" min="0" step="100"></label>
<label>El valor se cobra <select id="rAl"><option value="bloque">Una vez por todo el bloque de capítulos (sumando las líneas)</option><option value="capitulo">En cada capítulo por separado</option></select></label>
<label>Cómo se cuenta una línea <select id="rMo"><option value="palabras">Por palabras</option><option value="caracteres">Por caracteres</option><option value="intervencion">Cada intervención es una línea</option></select></label>
<label id="rNl">Una línea nueva cada <input type="number" id="rN" min="1" value="${c.regla.n}"> <span id="rU"></span></label>
<div class="btns"><button value="cancel">Cancelar</button><button value="ok" class="pri">Guardar</button></div>`, () => {
      grab(); save("tarifas", T.filter((t) => t.anio && t.bandas.length)); save("alcance", $("rAl").value); save("regla", { modo: $("rMo").value, n: +$("rN").value || 10 });
      H.render(); H.toast("Tarifas guardadas");
    });
    paint();
    $("tSel").onchange = () => { grab(); k = +$("tSel").value; paint(); };
    $("tAdd").onclick = () => { const rows = [...document.querySelectorAll("#tB .bh")].map((x) => +x.value); $("tB").insertAdjacentHTML("beforeend", band([(Math.max(0, ...rows) || 0) + 10, 0])); document.querySelectorAll("#tB .bx").forEach((b) => (b.onclick = () => b.closest("tr").remove())); };
    $("tNew").onclick = () => { grab(); const pct = parseFloat($("tPct").value) || 0; const base = T[k]; const y = Math.max(YEAR, Math.max(...T.map((t) => t.anio)) + 1); T.unshift({ anio: y, nombre: `Tarifa ${y}`, extra: Math.round((base.extra || 0) * (1 + pct / 100)), bandas: base.bandas.map(([h, v]) => [h, Math.round((v * (1 + pct / 100)) / 100) * 100]) }); k = 0; paint(); };
    $("rAl").value = c.alcance; $("rMo").value = c.regla.modo;
    const u = () => { $("rNl").hidden = $("rMo").value === "intervencion"; $("rU").textContent = $("rMo").value === "caracteres" ? "caracteres" : "palabras"; }; $("rMo").onchange = u; u();
  }

  /* ---------- formatos para entregar ---------- */
  const CSS = `body{font-family:"Courier New",monospace;font-size:10.5pt;color:#111;margin:24px}h1{font:700 15pt Arial;margin:0 0 4px}p{margin:4px 0}
table{border-collapse:collapse;width:100%;margin:0 0 16px}td,th{border:1px solid #333;padding:4px 7px;vertical-align:top}th{background:#ffc000;font-weight:700;text-align:center}
.head td{background:#fff}.head b{font-family:Arial}.n{text-align:center}.tot td{background:#e2efd9;font-weight:700}.sign{width:150px}.dn{color:#b00020}.up{color:#0a7a3e}
h2{font:700 12pt Arial;margin:18px 0 6px}.box{border:1px solid #333;padding:8px;margin:0 0 12px}.sm{font-size:9pt;color:#444}ins{color:#0a7a3e;text-decoration:none}s{color:#b00020}
@page{margin:1.4cm}`;
  function headTbl(title, extra) {
    const m = P.meta, c = H.ctx();
    return `<table class="head"><tr><td colspan="2">Productora: ${e(m.productora)}</td><td colspan="2" class="n"><b>${title}</b></td></tr>
<tr><td>Proyecto: ${e(m.produccion || c.title)}</td><td>Locación origen: ${e(m.locOrigen)}</td><td>Locación doblaje: ${e(m.locDoblaje)}</td><td>${extra || `Director: ${e(m.director)}`}</td></tr></table>`;
  }
  const doc = (title, body) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
  const capsTxt = (chs) => { const c = chs.map((x) => x.cap); return c.length > 1 ? `Capítulos ${e(c[0])} al ${e(c[c.length - 1])}` : `Capítulo ${e(c[0])}`; };

  function fmtControl() { // FORMATO DE CONTROL DE LÍNEAS: por actor, capítulo por capítulo
    const chs = chapters();
    return doc("Control de líneas", headTbl("FORMATO DE CONTROL DE LÍNEAS", capsTxt(chs)) + byActor(chs).map((a) => {
      const caps = [...a.caps.entries()].filter(([, n]) => n).sort((x, y) => (parseFloat(x[0]) || 0) - (parseFloat(y[0]) || 0));
      return `<table><tr><th>Personaje</th><th>Actor</th><th>Capítulo</th><th>Líneas</th></tr>${caps.map(([c, n], k) => `<tr>${k ? "<td></td><td></td>" : `<td>${e(a.chars.join(", "))}</td><td>${e(a.label)}</td>`}<td class="n">${e(c)}</td><td class="n">${n}</td></tr>`).join("")}<tr class="tot"><td colspan="2"></td><td colspan="2">Total: ${a.lines}</td></tr></table>`;
    }).join(""));
  }
  function fmtResumen() { // FORMATO RESUMEN GENERAL DE CONTROL
    const chs = chapters(), m = P.meta, rows = byCharacter(chs).sort((a, b) => (a.actor ? 0 : 1) - (b.actor ? 0 : 1) || b.lines - a.lines);
    const t = tarifa(+m.anio || YEAR), over = byActor(chs).filter((a) => a.actor && a.lines > incl(t));
    return doc("Resumen general de control", `<table class="head"><tr><td colspan="3">Productora de doblaje: ${e(m.productora)}</td><td>Fecha inicio: ${e(m.fecha)}</td></tr>
<tr><td colspan="3" class="n"><b>FORMATO RESUMEN GENERAL DE CONTROL</b></td><td>${capsTxt(chs)}</td></tr><tr><td colspan="2">Producción: ${e(m.produccion || H.ctx().title)}${m.locOrigen ? ` (${e(m.locOrigen)})` : ""}</td><td colspan="2">Director de doblaje: ${e(m.director)}</td></tr></table>
<table><tr><th>Personaje</th><th>Actor</th><th>Capítulo(s)</th><th>Intervenciones</th><th>Líneas</th><th class="sign">Firma de asistencia</th></tr>
${rows.map((r) => `<tr><td>${e(r.name)}</td><td>${e(r.actor)}</td><td class="n">${[...r.caps.keys()].map(e).join(",")}</td><td class="n">${r.interv}</td><td class="n">${r.lines}</td><td></td></tr>`).join("")}</table>
${over.length ? `<p><b>Nota:</b> ${over.map((a) => `${e(a.label)} (${e(a.chars.join(", "))}) supera la tarifa básica por ${a.lines - incl(t)} ${a.lines - incl(t) === 1 ? "línea" : "líneas"}`).join("; ")}. La tarifa básica (llamado mínimo) cubre hasta ${incl(t)} líneas.</p>` : `<p><b>Nota:</b> ningún actor supera la tarifa básica de ${incl(t)} líneas.</p>`}`);
  }
  function fmtPagos() {
    const chs = chapters(), acts = byActor(chs), t = tarifa(+P.meta.anio || YEAR), perCap = cfg().alcance === "capitulo";
    let tp = 0, tb = 0;
    const rows = acts.map((a) => { const p = pay(a); tp += p.total; tb += p.budgetTotal || 0; const d = p.budgetTotal == null ? 0 : p.total - p.budgetTotal; return `<tr><td>${e(a.label)}</td><td>${e(a.chars.join(", "))}</td><td class="n">${[...a.caps.keys()].map(e).join(",")}</td><td class="n">${a.interv}</td><td class="n">${a.lines}</td><td class="n">${p.range}</td><td class="n">${p.calls || ""}</td><td class="n">${money(p.total)}</td>${perCap ? "" : `<td class="n">${a.budget}</td><td class="n">${money(p.budgetTotal)}</td><td class="n ${d < 0 ? "dn" : d > 0 ? "up" : ""}">${d ? (d > 0 ? "+" : "−") + money(Math.abs(d)) : ""}</td>`}</tr>`; }).join("");
    const b = t.bandas.slice().sort((x, y) => x[0] - y[0]); let lo = 1;
    const tbl = `<table style="width:auto"><tr><th>Líneas</th><th>Valor</th></tr>${b.map(([h, v]) => { const r = `<tr><td class="n">${lo}–${h}</td><td class="n">${money(v)}</td></tr>`; lo = h + 1; return r; }).join("")}${t.extra ? `<tr><td class="n">cada línea sobre ${lo - 1}</td><td class="n">${money(t.extra)}</td></tr>` : ""}</table>`;
    return doc("Pagos por actor", headTbl("LIQUIDACIÓN DE PAGOS POR ACTOR", capsTxt(chs)) + `<p>Tabla de tarifas: ${e(t.nombre || t.anio)}${perCap ? ", cobrada en cada capítulo" : ", sobre las líneas de todo el bloque"}. Cada llamado adicional por ajustes de texto se cobra como llamado mínimo (${money(minCall(t))}).</p>
<table><tr><th>Actor</th><th>Personajes</th><th>Cap.</th><th>Interv.</th><th>Líneas grabadas</th><th>Rango</th><th>Llamados extra</th><th>A pagar</th>${perCap ? "" : "<th>Líneas según guion</th><th>Presupuesto según guion</th><th>Diferencia</th>"}</tr>${rows}
<tr class="tot"><td colspan="7">Total</td><td class="n">${money(tp)}</td>${perCap ? "" : `<td></td><td class="n">${money(tb)}</td><td class="n">${tp - tb ? (tp - tb > 0 ? "+" : "−") + money(Math.abs(tp - tb)) : ""}</td>`}</tr></table>
<p class="sm">«Según guion» cuenta las líneas del guion original, antes de los cambios de adaptación y de cabina. La diferencia muestra cuánto subió o bajó el presupuesto. Valores sin IVA.</p>
<h2>Tabla de tarifas usada</h2>${tbl}`);
  }
  function fmtRevision() {
    const S = H.S(), L = S.lines, r = P.review;
    const changed = L.map((l, i) => ({ l, i })).filter(({ l }) => l.aiAdapt && l.adapt && l.aiAdapt !== l.adapt && !added(l));
    const grp = (k) => L.map((l, i) => ({ l, i })).filter(({ l }) => (l.estado || shape(l)) === k);
    const unrev = L.map((l, i) => ({ l, i })).filter(({ l }) => !l.rev && !quit(l));
    const sec = (title, list, fn, cols) => list.length ? `<h2>${title} (${list.length})</h2><table><tr><th>#</th><th>Personaje</th>${cols.map((c) => `<th>${c}</th>`).join("")}</tr>${list.map(fn).join("")}</table>` : "";
    const motCell = (l) => `<td>${e(l.motivo || "")}</td>`;
    const reps = P.log.filter((x) => x.tipo === "reemplazo");
    const acts = byActor([chapters().find((c) => c.lines === L)]).filter((a) => a.lines !== a.budget);
    return doc("Reporte de revisión", headTbl("REPORTE DE REVISIÓN DEL GUION", `Capítulo ${e(P.meta.capitulo || "")}`) + `
<div class="box"><p><b>Revisó:</b> ${e(r.by || "—")} · <b>Fecha:</b> ${new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" })}</p>
<p><b>Resumen:</b> ${L.length} líneas · ${L.length - unrev.length} revisadas · ${unrev.length} sin revisar · ${changed.length} corregidas en la revisión · ${grp("cabina").length} agregadas en cabina · ${grp("faltaba").length} que faltaban en el guion · ${grp("quitada").length} que no se graban · ${grp("acortada").length} acortadas · ${grp("alargada").length} alargadas${reps.length ? ` · ${reps.length} ${reps.length === 1 ? "reemplazo" : "reemplazos"} en todo el guion` : ""}.</p>
${r.obs ? `<p><b>Observaciones:</b> ${e(r.obs)}</p>` : ""}</div>
${sec("Lo que se cambió en la revisión", changed, ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td><s>${e(l.aiAdapt)}</s></td><td><ins>${e(l.adapt)}</ins></td></tr>`, ["Decía", "Quedó"])}
${reps.length ? `<h2>Palabras cambiadas en todo el guion</h2><table><tr><th>Decía</th><th>Quedó</th><th>Líneas</th><th>Motivo</th></tr>${reps.map((x) => `<tr><td><s>${e(x.de)}</s></td><td><ins>${e(x.a)}</ins></td><td>${x.lineas.join(", ")}</td><td>${e(x.txt)}</td></tr>`).join("")}</table>` : ""}
${sec("Líneas agregadas en cabina", grp("cabina"), ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td>${e(l.adapt)}</td><td class="n">+${lines(l)}</td>${motCell(l)}</tr>`, ["Línea", "Líneas", "Motivo"])}
${sec("Líneas que se escuchan y no estaban en el guion", grp("faltaba"), ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td>${e(l.adapt)}${l.orig ? `<br><span class="sm">${e(l.orig)}</span>` : ""}</td><td class="n">+${lines(l)}</td>${motCell(l)}</tr>`, ["Línea", "Líneas", "Motivo"])}
${sec("Líneas que no se graban", grp("quitada"), ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td><s>${e(l.adapt || l.orig)}</s></td><td class="n">−${budget(l)}</td>${motCell(l)}</tr>`, ["Línea", "Líneas", "Motivo"])}
${sec("Líneas acortadas", grp("acortada"), ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td><span class="sm">${e(l.orig)}</span><br>${e(l.adapt)}</td><td class="n">${budget(l)} → ${lines(l)}</td>${motCell(l)}</tr>`, ["Original y adaptación", "Líneas", "Motivo"])}
${sec("Líneas alargadas", grp("alargada"), ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td><span class="sm">${e(l.orig)}</span><br>${e(l.adapt)}</td><td class="n">${budget(l)} → ${lines(l)}</td>${motCell(l)}</tr>`, ["Original y adaptación", "Líneas", "Motivo"])}
${acts.length ? `<h2>Efecto en el presupuesto por actor</h2><table><tr><th>Actor</th><th>Personajes</th><th>Líneas según guion</th><th>Líneas finales</th><th>Diferencia</th></tr>${acts.map((a) => `<tr><td>${e(a.label)}</td><td>${e(a.chars.join(", "))}</td><td class="n">${a.budget}</td><td class="n">${a.lines}</td><td class="n ${a.lines < a.budget ? "dn" : "up"}">${a.lines > a.budget ? "+" : "−"}${Math.abs(a.lines - a.budget)}</td></tr>`).join("")}</table>` : ""}
${sec("Lo que faltó revisar", unrev, ({ l, i }) => `<tr><td>${i + 1}</td><td>${e(l.char)}</td><td>${e(l.adapt || "(sin adaptar) " + l.orig)}</td></tr>`, ["Línea"])}
${!unrev.length ? `<p><b>Se revisaron todas las líneas.</b></p>` : ""}`);
  }
  // páginas del guion: [{ i: orden, label: número como sale en el guion (3, 3A…) }]
  function pageCols() {
    const S = H.S(); if (S.pages && S.pages.length) return S.pages;
    const m = new Map(); S.lines.forEach((l) => { if (l.page != null) m.set(l.pi ?? +l.page, String(l.page)); });
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([i, label]) => ({ i, label }));
  }
  const pKey = (l) => l.pi ?? (l.page != null ? +l.page : null);
  function pagesInfo() {
    const L = H.S().lines, cols = pageCols(), est = L.some((l) => l.pageEst), extra = cols.filter((c) => /[A-Z]$/.test(c.label)).length;
    if (!cols.length) return "Este guion no trae páginas. Al exportar se cuentan como una sola.";
    return `Guion de ${cols.length} ${cols.length === 1 ? "página" : "páginas"}${est ? " (calculadas: el archivo no trae páginas, se cuenta como guion impreso de unos 54 renglones)" : `, con la numeración del guion (de la ${e(cols[0].label)} a la ${e(cols[cols.length - 1].label)}${extra ? `, incluidas ${extra} con letra como ${e(cols.find((c) => /[A-Z]$/.test(c.label)).label)}` : ""})`}. La cuadrícula muestra las líneas de cada actor en cada página, el tipo de sincronía y los gestos. Formato: ${e(P.meta.formato || "sin elegir")} · ${e(SYNC[P.meta.sync || "lip"])}.`;
  }
  function headBox(title) {
    const m = P.meta, c = H.ctx(), mx = pageCols().length;
    return `<table class="head"><tr><td>Fecha: ${e(m.fecha || new Date().toLocaleDateString("es-CO"))}</td><td colspan="3" class="n"><b>${title}</b></td><td>Formato: ${e(m.formato)}</td></tr>
<tr><td>Productora: ${e(m.productora)}</td><td>Proyecto: ${e(m.produccion || c.title)}</td><td>Capítulo: ${e(m.capitulo)}</td><td>Páginas: ${mx || ""}</td><td>Director: ${e(m.director)}</td></tr>
<tr><td colspan="5">Tipo de doblaje: ${e(SYNC[m.sync || "lip"])}</td></tr></table>`;
  }
  function fmtPaginas() { // CONTROL DE LÍNEAS POR PÁGINA DE GUION
    const L = H.S().lines.filter((l) => !quit(l)), cols0 = pageCols(), cols = cols0.length ? cols0 : [{ i: null, label: "1" }];
    const pg = (l) => (cols0.length ? pKey(l) : null);
    const rows = new Map(); L.forEach((l) => { const name = (l.char || "Sin personaje").trim(), k = name; if (!rows.has(k)) rows.set(k, { name, actor: actorOf(name), per: {}, tot: 0, sy: {}, ge: 0, interv: 0 }); const r = rows.get(k), n = lines(l); r.per[pg(l)] = (r.per[pg(l)] || 0) + n; r.tot += n; r.interv++; r.sy[syncOf(l)] = (r.sy[syncOf(l)] || 0) + n; if (l.gesto) r.ge++; });
    const R = [...rows.values()].sort((a, b) => b.tot - a.tot), W = 18, perPage = {}; L.forEach((l) => (perPage[pg(l)] = (perPage[pg(l)] || 0) + lines(l)));
    let grids = "";
    for (let k = 0; k < cols.length; k += W) {
      const ps = cols.slice(k, k + W), last = k + W >= cols.length;
      grids += `<table class="grid"><tr><th class="who">Personaje / Actor</th>${ps.map((p) => `<th>Pág. ${e(p.label)}</th>`).join("")}${last ? "<th>Total</th>" : ""}</tr>
${R.map((r) => `<tr><td class="who"><b>${e(r.name)}</b><br><span class="sm">${e(r.actor || "sin asignar")}</span></td>${ps.map((p) => `<td class="n">${r.per[p.i] || ""}</td>`).join("")}${last ? `<td class="n"><b>${r.tot}</b></td>` : ""}</tr>`).join("")}
<tr class="tot"><td class="who">Total página</td>${ps.map((p) => `<td class="n">${perPage[p.i] || ""}</td>`).join("")}${last ? `<td class="n">${R.reduce((s, r) => s + r.tot, 0)}</td>` : ""}</tr></table>`;
    }
    const K = Object.keys(SYNC);
    const syT = `<h2>Sincronía y gestos por personaje (en líneas)</h2><table><tr><th>Personaje</th><th>Actor</th><th>Interv.</th>${K.map((k) => `<th>${SYNC_C[k]}</th>`).join("")}<th>Con gesto</th><th>Total</th></tr>${R.map((r) => `<tr><td>${e(r.name)}</td><td>${e(r.actor)}</td><td class="n">${r.interv}</td>${K.map((k) => `<td class="n">${r.sy[k] || ""}</td>`).join("")}<td class="n">${r.ge ? r.ge + " interv." : "No"}</td><td class="n">${r.tot}</td></tr>`).join("")}</table>`;
    const det = `<h2>Detalle línea por línea</h2><table><tr><th>Pág.</th><th>#</th><th>Personaje</th><th>Actor</th><th>Texto</th><th>Líneas</th><th>Sincronía</th><th>Gesto</th></tr>${H.S().lines.map((l, i) => quit(l) ? "" : `<tr><td class="n">${l.page || ""}</td><td class="n">${i + 1}</td><td>${e(l.char)}</td><td>${e(actorOf((l.char || "").trim()))}</td><td class="sm">${e(l.adapt || l.orig)}</td><td class="n">${lines(l)}</td><td class="sm">${SYNC_C[syncOf(l)]}</td><td class="n">${l.gesto ? "Sí" : "No"}</td></tr>`).join("")}</table>`;
    const note = L.some((l) => l.pageEst) ? `<p class="sm">Páginas calculadas: el archivo no traía páginas, se contó como guion impreso de unos 54 renglones por página.</p>` : "";
    return doc("Control de líneas por página", `<style>@page{size:landscape;margin:10mm}table.grid th,table.grid td{padding:3px 4px;font-size:9pt}table.grid td.who,table.grid th.who{text-align:left;min-width:140px}</style>` + headBox("CONTROL DE LÍNEAS POR PÁGINA DE GUION") + note + grids + syT + det);
  }
  function fmtCreditos() { // HOJA DE CRÉDITOS
    const m = P.meta, c = H.ctx(), R = byCharacter([chapters().find((x) => x.lines === H.S().lines)]).sort((a, b) => b.lines - a.lines);
    const row = (k, v) => (v ? `<tr><td class="lab">${k}</td><td>${e(v)}</td></tr>` : "");
    const asig = R.filter((r) => r.actor), sin = R.filter((r) => !r.actor);
    return doc("Hoja de créditos", `<style>td.lab{width:38%;font-weight:700;font-family:Arial}</style><h1>HOJA DE CRÉDITOS</h1>
<table>${row("Proyecto", m.produccion || c.title)}${row("Formato", m.formato)}${row("Capítulo", m.capitulo)}${row("Idioma original", c.lang)}${row("Locación de origen", m.locOrigen)}${row("Tipo de doblaje", SYNC[m.sync || "lip"])}${row("Productora de doblaje", m.productora)}${row("Dirección de doblaje", m.director)}${row("Traducción", m.traduccion)}${row("Adaptación", m.adaptacion)}${row("Ingeniero de grabación", m.ingeniero)}${row("Mezcla", m.mezcla)}${row("Locación de doblaje", m.locDoblaje)}${row("Fecha", m.fecha)}</table>
<h2>Reparto</h2><table><tr><th>Personaje</th><th>Actor / Actriz</th></tr>${asig.map((r) => `<tr><td>${e(r.name)}</td><td>${e(r.actor)}</td></tr>`).join("")}${sin.map((r) => `<tr><td>${e(r.name)}</td><td class="sm">(sin asignar)</td></tr>`).join("")}</table>
${[...new Set(asig.map((r) => r.actor))].length ? `<h2>Voces</h2><p>${[...new Set(asig.map((r) => r.actor))].map(e).join(" · ")}</p>` : ""}`);
  }
  const FMTS = { paginas: ["control_por_pagina", fmtPaginas], creditos: ["hoja_de_creditos", fmtCreditos], control: ["control_de_lineas", fmtControl], resumen: ["resumen_general_de_control", fmtResumen], pagos: ["pagos_por_actor", fmtPagos], revision: ["reporte_de_revision", fmtRevision] };
  async function exportDoc(kind, as) {
    const [suffix, fn] = FMTS[kind], c = H.ctx(), base = (P.meta.produccion || c.title || "guion").replace(/[\\/:*?"<>|]+/g, "_") + (P.meta.capitulo && !["control", "resumen", "pagos", "avance"].includes(kind) ? `_cap${P.meta.capitulo}` : "");
    const html = fn();
    const p = as === "pdf" ? await window.api.savePdf({ name: `${base}_${suffix}.pdf`, html })
      : await window.api.saveFile({ name: `${base}_${suffix}.${as}`, data: html, filters: [{ name: as === "xls" ? "Excel" : "Word", extensions: [as] }] });
    if (p === "printed") H.toast("En la ventana de imprimir elige «Guardar como PDF»"); else if (p) H.toast("Guardado");
  }

  function syncLeft() { if ($("cFormat")) $("cFormat").value = P.meta.formato || ""; if ($("cSync")) $("cSync").value = P.meta.sync || "lip"; }
  /* ---------- enganche con app.js ---------- */
  return {
    init(h) {
      H = h;
      const f = $("cFormat"), y = $("cSync");
      if (f) { f.innerHTML = `<option value="">Elige…</option>` + FORMATOS.map((x) => `<option>${x}</option>`).join(""); f.addEventListener("change", () => { P.meta.formato = f.value; if (!$("prodView").hidden) view(); }); }
      if (y) { y.innerHTML = Object.entries(SYNC).map(([k, v]) => `<option value="${k}">${v}</option>`).join(""); y.addEventListener("change", () => { P.meta.sync = y.value; H.render(); }); }
    },
    reset() { P = fresh(); P.extra = []; syncLeft(); },
    restore(p) { P = { ...fresh(), ...(p || {}), extra: [] }; P.meta = { ...fresh().meta, ...((p && p.meta) || {}) }; syncLeft(); loadGroup(); },
    dump() { const { extra, ...rest } = P; return rest; },
    meta: () => P.meta, chapters, quit, actorOf, pageCols, pKey, doc, exportDoc, addChapters, openChapter, addFormat: (k, v) => (FMTS[k] = v),
    view, cardCtl, cardClass, onRows, onRowsChange, delLine, replaceDlg, lines, count,
    titleHint(t) { if (!P.meta.produccion) P.meta.produccion = t; },
  };
})();
