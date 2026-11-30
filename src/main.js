// Adaptador Neutro: proceso principal (ventana, archivos, clave y llamadas a Claude)
const { app, BrowserWindow, ipcMain, dialog, safeStorage, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");
const Anthropic = require("@anthropic-ai/sdk");

const CFG = () => path.join(app.getPath("userData"), "config.json");
function readCfg() { try { return JSON.parse(fs.readFileSync(CFG(), "utf8")); } catch { return {}; } }
function writeCfg(c) { fs.mkdirSync(path.dirname(CFG()), { recursive: true }); fs.writeFileSync(CFG(), JSON.stringify(c, null, 2)); }
function getKey() {
  const c = readCfg();
  if (!c.key) return "";
  try { return c.enc && safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(c.key, "base64")) : c.key; }
  catch { return ""; }
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640,
    title: "Adaptador Neutro · Voces en Acción",
    backgroundColor: "#0f1220",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
}
app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());

// ---------- archivos ----------
ipcMain.handle("open-script", async () => {
  const r = await dialog.showOpenDialog(win, {
    title: "Abrir guion",
    filters: [{ name: "Guiones", extensions: ["pdf", "docx", "doc", "txt", "srt", "vtt", "csv", "tsv", "xlsx", "xls", "fdx", "rtf", "json"] }, { name: "Todos", extensions: ["*"] }],
    properties: ["openFile"],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  const ext = path.extname(p).slice(1).toLowerCase();
  const buf = fs.readFileSync(p);
  try { return { name: path.basename(p), ext, ...(await extract(buf, ext)) }; }
  catch (err) { return { name: path.basename(p), ext, error: "No pude leer el archivo: " + (err && err.message || err) }; }
});

ipcMain.handle("read-dropped", async (_e, { name, data }) => {
  const ext = path.extname(name).slice(1).toLowerCase();
  try { return { name, ext, ...(await extract(Buffer.from(data, "base64"), ext)) }; }
  catch (err) { return { name, ext, error: "No pude leer el archivo: " + (err && err.message || err) }; }
});

// Convierte cualquier formato a texto. Las tablas salen con tabuladores (TC \t PERSONAJE \t DIÁLOGO).
async function extract(buf, ext) {
  if (ext === "pdf") return { text: await pdfText(buf) };
  if (ext === "docx") {
    const mammoth = require("mammoth");
    const r = await mammoth.convertToHtml({ buffer: buf });
    return { html: r.value };
  }
  if (ext === "xlsx" || ext === "xls" || ext === "ods") {
    const XLSX = require("xlsx");
    const wb = XLSX.read(buf, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return { text: XLSX.utils.sheet_to_csv(ws, { FS: "\t", blankrows: false }) };
  }
  if (ext === "doc") throw new Error("los .doc antiguos no se pueden leer: ábrelo en Word y guárdalo como .docx o PDF.");
  let t = buf.toString("utf8");
  if (t.includes("\ufffd")) t = buf.toString("latin1");
  return { text: t.replace(/^\ufeff/, "") };
}
async function pdfText(buf) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, isEvalSupported: false }).promise;
  const out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    const rows = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || 10;
      let row = rows.find((r) => Math.abs(r.y - y) < h * 0.5);
      if (!row) { row = { y, h, items: [] }; rows.push(row); }
      row.items.push({ x, w: it.width, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      let line = "", end = null;
      for (const it of r.items) {
        if (end !== null) { const gap = it.x - end; line += gap > r.h * 2.2 ? "\t" : gap > r.h * 0.15 && !/\s$/.test(line) ? " " : ""; }
        line += it.s; end = it.x + it.w;
      }
      out.push(line.replace(/[ ]{2,}/g, " ").trim());
    }
    out.push("");
  }
  return out.join("\n");
}
ipcMain.handle("save-file", async (_e, { name, data, binary, filters, bom = true }) => {
  const r = await dialog.showSaveDialog(win, { title: "Guardar", defaultPath: name, filters: filters || [{ name: "Archivo", extensions: [path.extname(name).slice(1) || "*"] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, binary ? Buffer.from(data, "base64") : "﻿" + data, binary ? undefined : "utf8");
  return r.filePath;
});
// Informe en PDF: se dibuja el HTML en una ventana oculta y se imprime a PDF
ipcMain.handle("save-pdf", async (_e, { name, html }) => {
  const r = await dialog.showSaveDialog(win, { title: "Guardar informe", defaultPath: name, filters: [{ name: "PDF", extensions: ["pdf"] }] });
  if (r.canceled || !r.filePath) return null;
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try {
    await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    fs.writeFileSync(r.filePath, await w.webContents.printToPDF({ printBackground: true, pageSize: "Letter" }));
  } finally { w.destroy(); }
  return r.filePath;
});
ipcMain.handle("show-in-folder", (_e, p) => shell.showItemInFolder(p));

// ---------- ajustes ----------
ipcMain.handle("get-settings", () => { const c = readCfg(); return { hasKey: !!getKey(), model: c.model || "claude-opus-5-5", effort: c.effort || "high" }; });
ipcMain.handle("set-settings", (_e, s) => {
  const c = readCfg();
  if (typeof s.key === "string") {
    const k = s.key.trim();
    if (!k) { delete c.key; delete c.enc; }
    else if (safeStorage.isEncryptionAvailable()) { c.key = safeStorage.encryptString(k).toString("base64"); c.enc = true; }
    else { c.key = k; c.enc = false; }
  }
  if (s.model) c.model = s.model;
  if (s.effort) c.effort = s.effort;
  writeCfg(c);
  return true;
});

// ---------- traducción con Claude ----------
let current = null;
ipcMain.handle("cancel-translate", () => { if (current) current.abort(); current = null; return true; });
ipcMain.handle("translate", async (_e, { system, user, schema }) => {
  const key = getKey();
  if (!key) return { error: "No hay clave de API. Ábrela en Ajustes." };
  const c = readCfg();
  const client = new Anthropic({ apiKey: key, maxRetries: 3 });
  const base = {
    model: c.model || "claude-opus-5-5",
    max_tokens: 64000,
    thinking: { type: "adaptive" },
    system,
    messages: [{ role: "user", content: user }],
  };
  const run = async (withFormat, withFallback) => {
    const params = { ...base, output_config: { effort: c.effort || "high", ...(withFormat ? { format: { type: "json_schema", schema } } : {}) } };
    let stream;
    if (withFallback) stream = client.beta.messages.stream({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    else stream = client.messages.stream(params);
    current = stream;
    const msg = await stream.finalMessage();
    current = null;
    return msg;
  };
  let msg, lastErr;
  // Intento 1: salida estructurada + respaldo automático. Si la cuenta no acepta alguna opción, se reintenta más simple.
  for (const [f, fb] of [[true, true], [true, false], [false, false]]) {
    try { msg = await run(f, fb); break; }
    catch (err) {
      current = null;
      lastErr = err;
      if (err instanceof Anthropic.APIUserAbortError) return { error: "Cancelado." };
      if (err instanceof Anthropic.AuthenticationError) return { error: "La clave de API no es válida. Revísala en Ajustes." };
      if (err instanceof Anthropic.PermissionDeniedError) return { error: "La clave no tiene permiso para este modelo." };
      if (err instanceof Anthropic.RateLimitError) return { error: "Demasiadas solicitudes seguidas. Espera un minuto y vuelve a intentar." };
      if (err instanceof Anthropic.BadRequestError) continue; // prueba la variante más simple
      if (err instanceof Anthropic.APIConnectionError) return { error: "Sin conexión a internet o la conexión se cortó." };
      if (err instanceof Anthropic.APIError) return { error: `Error del servicio (${err.status}): ${err.message}` };
      return { error: String(err && err.message || err) };
    }
  }
  if (!msg) return { error: "No se pudo traducir: " + (lastErr && lastErr.message || "error desconocido") };
  if (msg.stop_reason === "refusal") return { error: "El modelo no quiso procesar este bloque. Prueba con un bloque más pequeño o revisa el contenido." };
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return { text, truncated: msg.stop_reason === "max_tokens", usage: msg.usage };
});

// usado por las pruebas automáticas
global.__extract = async (p) => { const ext = path.extname(p).slice(1).toLowerCase(); return { name: path.basename(p), ext, ...(await extract(fs.readFileSync(p), ext)) }; };
