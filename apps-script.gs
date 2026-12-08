// Script do site da 3ª Ceia Natalina. Grava as confirmações na planilha abaixo.
// Publicado como App da Web (Executar como: Eu | Acesso: Qualquer pessoa).
// A URL /exec vai em API_URL no arquivo site/app.js.

const SHEET_ID = "19aWum9qjS_Q83fl3v7FX8T7LI9sZ8fWtgSVgOTeN0Ss";

const SHEET = "Respostas";
const HEAD = ["id", "atualizado", "nome", "presenca", "pessoas", "comida", "dietaSalgado", "dietaDoce", "prato", "bebidas", "bebidaQual", "prenda", "prendaQual"];
const DIETAS = { salgado: ["carnista", "vegetariano", "vegano"], doce: ["tradicional", "vegano"] };
const BEBIDAS = ["Cerveja", "Vinho", "Espumante", "Destilado", "Drink pronto", "Refri / suco", "Água / gelo", "Outro"];

function sheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1); }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function clean_(v, max) { return String(v == null ? "" : v).slice(0, max || 80); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.action !== "rsvp" || !d.id || !d.nome) return json_({ ok: false, error: "dados inválidos" });
    const row = [
      clean_(d.id), new Date(), clean_(d.nome, 60), clean_(d.presenca, 10), Math.max(0, Math.min(6, +d.pessoas || 0)),
      clean_(d.comida, 10), clean_(d.dietaSalgado, 15), clean_(d.dietaDoce, 15), clean_(d.prato), (d.bebidas || []).map(String).join(", ").slice(0, 200),
      clean_(d.bebidaQual), clean_(d.prenda, 5), clean_(d.prendaQual),
    ];
    const sh = sheet_();
    const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map((r) => r[0]) : [];
    const i = ids.indexOf(row[0]);
    if (i >= 0) sh.getRange(i + 2, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return json_({ ok: true, summary: summary_() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  return json_(summary_());
}

function summary_() {
  const comida = {};
  ["salgado", "doce"].forEach((c) => { comida[c] = {}; DIETAS[c].forEach((t) => (comida[c][t] = 0)); });
  const bebidas = {}; BEBIDAS.forEach((b) => (bebidas[b] = 0));
  const s = { pessoas: 0, talvez: 0, respostas: 0, prendas: 0, comida, bebidas };
  const sh = sheet_();
  if (sh.getLastRow() < 2) return s;
  sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).getValues().forEach((r) => {
    const o = {}; HEAD.forEach((h, k) => (o[h] = r[k]));
    s.respostas++;
    if (o.presenca === "talvez") s.talvez += +o.pessoas || 0;
    if (o.presenca !== "sim") return;
    s.pessoas += +o.pessoas || 0;
    if (DIETAS.salgado.includes(o.dietaSalgado)) comida.salgado[o.dietaSalgado]++;
    if (DIETAS.doce.includes(o.dietaDoce)) comida.doce[o.dietaDoce]++;
    String(o.bebidas || "").split(", ").filter(Boolean).forEach((b) => (bebidas[b] = (bebidas[b] || 0) + 1));
    if (o.prenda === "sim") s.prendas++;
  });
  return s;
}
