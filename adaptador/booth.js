/* Cabina: el ingeniero marca lo que se va grabando y sale el informe de avance */
window.BOOTH = (function () {
  const $ = (id) => document.getElementById(id);
  const e = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const P = window.PROD;
  let H = null, who = "", mode = window.matchMedia("(max-width:820px)").matches ? "list" : "grid", onlyPend = false, dlgKeys = null;

  /* ---------- estado de una línea ---------- */
  const text = (l) => l.adapt || l.orig || "";
  // si el texto cambió después de grabarse, hay que repetirla
  const changed = (l) => l.grab === "ok" && l.grabTxt != null && l.grabTxt !== text(l);
  const state = (l) => (l.grab === "re" || changed(l) ? "re" : l.grab === "ok" ? "ok" : "");
  const counts = (l) => !P.quit(l) && P.lines(l) > 0;
  function mark(l, st) {
    if (st) { l.grab = st; l.grabTxt = text(l); l.grabAt = new Date().toISOString(); } else { delete l.grab; delete l.grabTxt; delete l.grabAt; }
  }
  const name = (l) => (l.char || "Sin personaje").trim();
  const pct = (ok, tot) => (!tot ? 0 : ok >= tot ? 100 : Math.min(99, Math.floor((ok / tot) * 100)));
  function stat(L) {
    const r = { tot: 0, ok: 0, re: 0, n: 0, nok: 0 };
    L.forEach((l) => { if (!counts(l)) return; const k = P.lines(l), s = state(l); r.tot += k; r.n++; if (s === "ok") { r.ok += k; r.nok++; } if (s === "re") r.re += k; });
    r.left = r.tot - r.ok; r.p = pct(r.ok, r.tot); r.f = r.tot ? 100 - r.p : 0; return r;
  }
  const label = (s) => (!s.tot ? "Sin líneas" : s.p === 100 ? "Terminado" : s.ok || s.re ? "En grabación" : "Sin empezar");
  function missingCaps(chs) {
    const n = +P.meta().totalCaps || 0, have = new Set(chs.map((c) => parseFloat(c.cap)));
    return Array.from({ length: Math.min(n, 999) }, (_, i) => i + 1).filter((x) => !have.has(x));
  }
  const ranges = (a) => { const o = []; for (let i = 0; i < a.length; i++) { let j = i; while (a[j + 1] === a[j] + 1) j++; o.push(j > i + 1 ? `${a[i]} al ${a[j]}` : a.slice(i, j + 1).join(", ")); i = j; } return o.join(", "); };

  /* ---------- pantalla ---------- */
  const match = (l) => !who || (who.startsWith("a:") ? P.actorOf(name(l)) === who.slice(2) : name(l) === who.slice(2));
  const bar = (s) => `<div class="gbar" role="img" aria-label="${s.p} % grabado"><i style="width:${s.tot ? (s.ok / s.tot) * 100 : 0}%"></i><b style="width:${s.tot ? (s.re / s.tot) * 100 : 0}%"></b></div>`;
  function row(l) {
    const i = H.S().lines.indexOf(l), s = state(l);
    return `<div class="gl ${s}" data-gi="${i}"><button class="gok" data-gok="${i}" aria-pressed="${s === "ok"}" title="${s === "ok" ? "Quitar la marca" : "Marcar como grabada"}">${s === "ok" ? "✓" : ""}</button>
<div class="gt"><small>${l.page ? `Pág. ${e(l.page)} · ` : ""}Línea ${i + 1} · <b>${e(name(l))}</b>${P.actorOf(name(l)) ? ` · ${e(P.actorOf(name(l)))}` : ""}${l.gesto ? " · con gesto" : ""}</small><span>${e(text(l))}</span>${changed(l) ? `<em>El texto cambió después de grabarla.</em>` : ""}${s === "re" ? `<input data-gnote="${i}" value="${e(l.grabNota || "")}" placeholder="¿Qué hay que repetir? (opcional)">` : ""}</div>
<button class="gre" data-gre="${i}" aria-pressed="${s === "re"}">Repetir</button></div>`;
  }
  function people(L) {
    const m = new Map(); L.forEach((l) => { if (!counts(l)) return; const n = name(l); if (!m.has(n)) m.set(n, []); m.get(n).push(l); });
    return [...m.entries()].map(([n, ls]) => ({ n, actor: P.actorOf(n), ls, s: stat(ls) })).sort((a, b) => b.s.tot - a.s.tot);
  }
  function view() {
    const S = H.S(), box = $("boothView"), chs = P.chapters(), all = stat(chs.flatMap((c) => c.lines)), c0 = chs.find((c) => c.lines === S.lines), now = stat(S.lines), miss = missingCaps(chs);
    const chars = people(S.lines), actors = [...new Set(chars.map((c) => c.actor).filter(Boolean))].sort();
    if (who && !S.lines.some(match)) who = "";
    const L = S.lines.filter((l) => counts(l) && match(l)), sel = stat(L);
    const old = box.querySelector(".gscroll"), sx = old ? old.scrollLeft : 0, sy = old ? old.scrollTop : 0;
    box.innerHTML = `
<section class="panel gtop"><div class="gsum"><div class="gpc">${now.p} %</div><div class="gsi"><b>${chs.length > 1 ? `Capítulo ${e(c0.cap)}: ` : ""}${now.ok} de ${now.tot} líneas grabadas</b><span>Falta ${now.f} %: ${now.left} ${now.left === 1 ? "línea" : "líneas"}${now.re ? `, ${now.re} para repetir` : ""}</span>${bar(now)}</div></div>
<div class="gact"><button class="pri" data-gx="avance:pdf">Informe en PDF</button><button id="gShare">Compartir resumen</button><button data-gx="avance:doc">Word</button><button data-gx="avance:xls">Excel</button></div></section>

<section class="panel"><div class="ph"><div><h3>Capítulos${chs.length > 1 ? ` · ${all.p} % grabado en total` : ""}</h3><p class="hint">Toca un capítulo para abrirlo y marcar ahí.</p></div><label class="gtc">¿Cuántos capítulos son? <input id="gTotal" type="number" min="0" max="999" value="${e(P.meta().totalCaps || "")}" placeholder="1"></label></div>
<div class="gcaps">${chs.map((c) => { const s = stat(c.lines), on = c === c0; return `<button class="gcap${on ? " on" : ""}" ${c.id && !on ? `data-gopen="${e(c.id)}"` : "disabled"}><b>Cap. ${e(c.cap)}</b><span>${s.p} %</span>${bar(s)}<small>${on ? "Abierto · " : ""}${label(s)}</small></button>`; }).join("")}${miss.length ? `<div class="gcap off"><b>Sin guion</b><small>Cap. ${ranges(miss)}</small></div>` : ""}<button class="gcap add" id="gAdd">+ Agregar capítulos</button></div></section>

<section class="panel"><div class="gfil"><label>Ver <select id="gWho"><option value="">Todo el elenco</option>${actors.length ? `<optgroup label="Actores">${actors.map((a) => `<option value="a:${e(a)}"${who === "a:" + a ? " selected" : ""}>${e(a)}</option>`).join("")}</optgroup>` : ""}<optgroup label="Personajes">${chars.map((c) => `<option value="c:${e(c.n)}"${who === "c:" + c.n ? " selected" : ""}>${e(c.n)}</option>`).join("")}</optgroup></select></label>
<div class="gseg" role="group" aria-label="Forma de ver"><button data-gm="grid" aria-pressed="${mode === "grid"}">Cuadrícula</button><button data-gm="list" aria-pressed="${mode === "list"}">Lista de líneas</button></div>
<label class="chk"><input type="checkbox" id="gPend"${onlyPend ? " checked" : ""}><span>Solo lo que falta</span></label>${who ? `<span class="gsel">${sel.p} % grabado, faltan ${sel.left} líneas</span>` : ""}</div>
${mode === "grid" ? grid(L) : list(L)}</section>`;
    const g = box.querySelector(".gscroll"); if (g) { g.scrollLeft = sx; g.scrollTop = sy; }
  }
  function list(L) {
    const A = onlyPend ? L.filter((l) => state(l) !== "ok") : L;
    return A.length ? `<div class="glist gscroll">${A.map(row).join("")}</div>` : `<p class="gempty">${L.length ? "Todo esto ya está grabado." : "No hay líneas para mostrar."}</p>`;
  }
  function grid(L) {
    const R = people(L), used = new Set(L.map(P.pKey)), pend = new Set(L.filter((l) => state(l) !== "ok").map(P.pKey));
    let cols = P.pageCols(); if (!cols.length) cols = [{ i: null, label: "1" }];
    const known = new Set(cols.map((c) => c.i));
    if (who || onlyPend) cols = cols.filter((c) => (onlyPend ? pend : used).has(c.i));
    if ([...(onlyPend ? pend : used)].some((k) => !known.has(k)) && !known.has(null)) cols = [...cols, { i: null, label: "?" }];
    const rows = onlyPend ? R.filter((r) => r.s.left) : R;
    if (!rows.length || !cols.length) return `<p class="gempty">${L.length ? "Todo esto ya está grabado." : "No hay líneas para mostrar."}</p>`;
    const by = (ls) => { const m = new Map(); ls.forEach((l) => { const k0 = P.pKey(l), k = known.has(k0) ? k0 : null; if (!m.has(k)) m.set(k, []); m.get(k).push(l); }); return m; };
    return `<p class="hint gley">Cada casilla dice cuántas líneas van grabadas de las que hay en esa página. Tócala para marcar. Las líneas se cuentan igual que para los pagos: una intervención larga vale varias. <span class="gk ok">Grabada</span><span class="gk part">A medias</span><span class="gk re">Repetir</span><span class="gk">Falta</span></p>
<div class="gscroll"><table class="ggrid"><thead><tr><th class="gw">Personaje y actor</th><th>Avance</th>${cols.map((c) => `<th>${e(c.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => { const m = by(r.ls); return `<tr><th class="gw" scope="row"><button data-gp="${e(r.n)}" title="Ver todas sus líneas">${e(r.n)}<small>${e(r.actor || "Sin actor")}</small></button></th><td class="gpct${r.s.p === 100 ? " ok" : ""}">${r.s.p} %</td>${cols.map((c) => { const ls = m.get(c.i); if (!ls) return "<td></td>"; const s = stat(ls), k = s.re ? "re" : s.p === 100 ? "ok" : s.ok ? "part" : ""; return `<td><button class="gc ${k}" data-gc="${e(r.n)}|${c.i ?? ""}" aria-label="${e(r.n)}, página ${e(c.label)}: ${s.ok} de ${s.tot} grabadas">${s.p === 100 ? "✓ " : ""}${s.ok}/${s.tot}</button></td>`; }).join("")}</tr>`; }).join("")}</tbody></table></div>`;
  }

  /* ---------- marcar ---------- */
  function openLines(title, ls) {
    dlgKeys = ls;
    const paint = () => { const s = stat(ls); $("gdS").textContent = `${s.ok} de ${s.tot} líneas grabadas`; $("gdL").innerHTML = ls.map(row).join(""); $("gdAll").textContent = s.p === 100 ? "Quitar todas las marcas" : "Marcar todas como grabadas"; };
    H.dialog(`<h2>${e(title)}</h2><p id="gdS"></p><div id="gdL" class="glist"></div><div class="btns"><button type="button" id="gdAll"></button><button value="cancel" class="pri">Listo</button></div>`);
    paint();
    $("gdAll").onclick = () => { const all = stat(ls).p === 100; ls.forEach((l) => mark(l, all ? "" : "ok")); H.save(); paint(); };
    $("gdL").onclick = (ev) => { if (tap(ev)) paint(); };
    $("dlg").addEventListener("close", () => { dlgKeys = null; if (!$("boothView").hidden) view(); }, { once: true });
  }
  function tap(ev) {
    const ok = ev.target.closest("[data-gok]"), re = ev.target.closest("[data-gre]"); if (!ok && !re) return false;
    ev.preventDefault();
    const l = H.S().lines[+(ok || re).dataset[ok ? "gok" : "gre"]], s = state(l);
    mark(l, ok ? (s === "ok" ? "" : "ok") : s === "re" ? "" : "re"); H.save(); return true;
  }
  function click(ev) {
    if (tap(ev)) return view();
    const t = (s) => ev.target.closest(s), S = H.S(); let b;
    if ((b = t("[data-gc]"))) { const d = b.dataset.gc, k = d.lastIndexOf("|"), n = d.slice(0, k), pg = d.slice(k + 1), known = new Set(P.pageCols().map((c) => c.i)); const ls = S.lines.filter((l) => counts(l) && name(l) === n && (pg === "" ? !known.has(P.pKey(l)) : String(P.pKey(l)) === pg)); const lab = (P.pageCols().find((c) => String(c.i) === pg) || {}).label; return openLines(`${n}${lab ? ` · página ${lab}` : ""}`, ls); }
    if ((b = t("[data-gp]"))) { who = "c:" + b.dataset.gp; mode = "list"; return view(); }
    if ((b = t("[data-gm]"))) { mode = b.dataset.gm; return view(); }
    if ((b = t("[data-gx]"))) return P.exportDoc(...b.dataset.gx.split(":"));
    if ((b = t("[data-gopen]"))) return P.openChapter(b.dataset.gopen);
    if (t("#gAdd")) return P.addChapters();
    if (t("#gShare")) return share();
  }
  function change(ev) {
    const x = ev.target;
    if (x.id === "gWho") { who = x.value; view(); }
    if (x.id === "gPend") { onlyPend = x.checked; view(); }
    if (x.id === "gTotal") { P.meta().totalCaps = Math.max(0, +x.value || 0); view(); }
  }
  document.addEventListener("change", (ev) => { const n = ev.target.dataset && ev.target.dataset.gnote; if (n != null) { H.S().lines[+n].grabNota = ev.target.value.trim(); H.save(); } });

  /* ---------- informe ---------- */
  const title = () => P.meta().produccion || H.ctx().title || "Guion";
  function summary() {
    const chs = P.chapters(), all = stat(chs.flatMap((c) => c.lines)), miss = missingCaps(chs);
    return `${title()}: avance de grabación\n\n${chs.map((c) => { const s = stat(c.lines); return `Capítulo ${c.cap}: ${s.p} % grabado, falta ${s.f} % (${s.left} de ${s.tot} líneas)${s.re ? `, ${s.re} para repetir` : ""}`; }).join("\n")}${chs.length > 1 ? `\n\nTotal: ${all.p} % grabado, falta ${all.f} %` : ""}${miss.length ? `\nCapítulos sin guion todavía: ${ranges(miss)}` : ""}`;
  }
  async function share() {
    const t = summary();
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: `Avance de ${title()}`, text: t }); return; } catch (err) { if (err && err.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(t); H.toast("Resumen copiado. Pégalo en WhatsApp o en un correo."); }
    catch { H.dialog(`<h2>Resumen del avance</h2><textarea readonly>${e(t)}</textarea><div class="btns"><button value="cancel" class="pri">Cerrar</button></div>`); }
  }
  function report() {
    const chs = P.chapters(), all = stat(chs.flatMap((c) => c.lines)), miss = missingCaps(chs), m = P.meta(), multi = chs.length > 1;
    const cells = (s) => `<td class="n">${s.tot}</td><td class="n">${s.ok}</td><td class="n">${s.re || ""}</td><td class="n">${s.left}</td><td class="n"><b>${s.p} %</b></td><td class="n">${s.f} %</td>`;
    const H6 = "<th>Líneas</th><th>Grabadas</th><th>Repetir</th><th>Faltan</th><th>Grabado</th><th>Falta</th>";
    const per = new Map();
    chs.forEach((c) => c.lines.forEach((l) => { if (!counts(l)) return; const n = name(l), a = P.actorOf(n, c.cast), k = a || "~" + n; if (!per.has(k)) per.set(k, { a, ch: new Set(), ls: [], caps: new Set() }); const r = per.get(k); r.ch.add(n); r.ls.push(l); if (state(l) !== "ok") r.caps.add(c.cap); }));
    const R = [...per.values()].map((r) => ({ ...r, s: stat(r.ls) })).sort((x, y) => y.s.left - x.s.left || y.s.tot - x.s.tot);
    const det = chs.map((c) => { const L = c.lines.filter((l) => counts(l) && state(l) !== "ok"); if (!L.length) return ""; const s = stat(c.lines);
      if (!s.ok && !s.re) return `<h2>Capítulo ${e(c.cap)}: pendiente</h2><p>No se ha grabado nada. Faltan sus ${s.tot} líneas.</p>`;
      return `<h2>Capítulo ${e(c.cap)}: lo que falta (${s.left} líneas)</h2><table><tr><th>Pág.</th><th>#</th><th>Personaje</th><th>Actor</th><th>Texto</th><th>Líneas</th><th>Estado</th></tr>${L.map((l) => `<tr><td class="n">${e(l.page || "")}</td><td class="n">${c.lines.indexOf(l) + 1}</td><td>${e(name(l))}</td><td>${e(P.actorOf(name(l), c.cast))}</td><td class="sm">${e(text(l))}</td><td class="n">${P.lines(l)}</td><td class="sm">${state(l) === "re" ? `Repetir${l.grabNota ? ": " + e(l.grabNota) : changed(l) ? ": cambió el texto" : ""}` : "Falta"}</td></tr>`).join("")}</table>`; }).join("");
    return P.doc("Avance de grabación", `<style>.big{font:700 26pt Arial;margin:0}.pb{height:12px;border:1px solid #333;margin:4px 0 6px}.pb i{display:block;height:100%;background:#4caf50}tr{page-break-inside:avoid}</style>
<table class="head"><tr><td>Fecha: ${e(new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }))}</td><td colspan="2" class="n"><b>INFORME DE AVANCE DE GRABACIÓN</b></td></tr><tr><td>Productora: ${e(m.productora)}</td><td>Proyecto: ${e(title())}</td><td>Director: ${e(m.director)}${m.ingeniero ? `<br>Ingeniero: ${e(m.ingeniero)}` : ""}</td></tr></table>
<p class="big">${all.p} % grabado</p><div class="pb"><i style="width:${all.p}%"></i></div><p>Falta el ${all.f} %: ${all.left} de ${all.tot} líneas${all.re ? `, incluye ${all.re} para repetir` : ""}.${miss.length ? ` El porcentaje no incluye los capítulos sin guion.` : ""}</p>
<h2>Por capítulo</h2><table><tr><th>Capítulo</th><th>Estado</th>${H6}</tr>${chs.map((c) => { const s = stat(c.lines); return `<tr><td class="n">${e(c.cap)}</td><td>${label(s)}</td>${cells(s)}</tr>`; }).join("")}${miss.map((x) => `<tr><td class="n">${x}</td><td>Sin guion</td><td colspan="6"></td></tr>`).join("")}${multi ? `<tr class="tot"><td colspan="2">Total</td>${cells(all)}</tr>` : ""}</table>
<h2>Por actor</h2><table><tr><th>Actor</th><th>Personajes</th>${H6}${multi ? "<th>Le falta en cap.</th>" : ""}</tr>${R.map((r) => `<tr><td>${e(r.a || "Sin asignar")}</td><td class="sm">${e([...r.ch].join(", "))}</td>${cells(r.s)}${multi ? `<td class="n">${[...r.caps].map(e).join(", ")}</td>` : ""}</tr>`).join("")}</table>${det || "<p><b>No falta nada por grabar en los capítulos cargados.</b></p>"}`);
  }
  return {
    init(h) { H = h; $("boothView").addEventListener("click", click); $("boothView").addEventListener("change", change); P.addFormat("avance", ["avance_de_grabacion", report]); },
    view: () => { if (!dlgKeys) view(); }, reset() { who = ""; onlyPend = false; }, state, stat, summary,
  };
})();
