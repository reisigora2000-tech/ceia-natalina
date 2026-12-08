// URL do Web App do Google Apps Script (termina em /exec). Vazio = modo demonstração, sem salvar na planilha.
const API_URL = "https://script.google.com/macros/s/AKfycbwmFSvs7-sHq-82b_nAqDxB000AoE5KJc9tZvEKQ26RpycWwXNV8pkX3CXiRZhx6OiBPw/exec";
// Link de convite do grupo do WhatsApp. Vazio = esconde os botões do grupo.
const GROUP_URL = "";

const STORE_KEY = "ceia-natalina-2026-rsvp";
const DIETAS = { salgado: ["carnista", "vegetariano", "vegano"], doce: ["tradicional", "vegano"] };
const BEBIDAS = ["Cerveja", "Vinho", "Espumante", "Destilado", "Drink pronto", "Refri / suco", "Água / gelo", "Outro"];

const $ = (s) => document.querySelector(s);
const form = $("#form");
const coming = $("#coming");
const err = $("#err");

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || null; } catch { return null; }
}
function save(data) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch {}
}
function newId() {
  try { return crypto.randomUUID(); } catch { return "id-" + Date.now() + "-" + Math.random().toString(36).slice(2); }
}

// ---------- grupo ----------
if (GROUP_URL) {
  document.querySelectorAll(".js-group").forEach((a) => { a.href = GROUP_URL; a.hidden = false; });
  document.querySelectorAll(".js-group-box").forEach((s) => (s.hidden = false));
}

// ---------- formulário ----------
function setPessoas(n) {
  n = Math.max(1, Math.min(6, n));
  form.pessoas.value = n;
  $("#pessoasOut").textContent = n;
}
document.querySelectorAll("[data-step]").forEach((b) =>
  b.addEventListener("click", () => setPessoas(+form.pessoas.value + +b.dataset.step))
);

function syncComing() {
  coming.classList.toggle("off", form.presenca.value === "nao");
  $("#prendaWrap").hidden = form.prenda.value !== "sim";
  const c = form.comida.value;
  $("#wrapSalgado").hidden = !(c === "salgado" || c === "ambos");
  $("#wrapDoce").hidden = !(c === "doce" || c === "ambos");
}
form.addEventListener("change", (e) => {
  if (["presenca", "prenda", "comida"].includes(e.target.name)) syncComing();
  err.textContent = "";
});

function readForm() {
  const f = new FormData(form);
  return {
    nome: (f.get("nome") || "").trim(),
    presenca: f.get("presenca") || "",
    pessoas: +f.get("pessoas") || 1,
    comida: f.get("comida") || "",
    dietaSalgado: ["salgado", "ambos"].includes(f.get("comida")) ? f.get("dietaSalgado") || "" : "",
    dietaDoce: ["doce", "ambos"].includes(f.get("comida")) ? f.get("dietaDoce") || "" : "",
    prato: (f.get("prato") || "").trim(),
    bebidas: f.getAll("bebidas"),
    bebidaQual: (f.get("bebidaQual") || "").trim(),
    prenda: f.get("prenda") || "",
    prendaQual: f.get("prenda") === "sim" ? (f.get("prendaQual") || "").trim() : "",
  };
}

function fillForm(d) {
  form.nome.value = d.nome || "";
  form.querySelectorAll("input[type=radio], input[type=checkbox]").forEach((i) => {
    i.checked = i.name === "bebidas" ? (d.bebidas || []).includes(i.value) : d[i.name] === i.value;
  });
  setPessoas(d.pessoas || 1);
  form.prato.value = d.prato || "";
  form.bebidaQual.value = d.bebidaQual || "";
  form.prendaQual.value = d.prendaQual || "";
  syncComing();
}

function validate(d) {
  if (!d.nome) return "Faltou seu nome.";
  if (!d.presenca) return "Diz se você vem.";
  if (d.presenca === "nao") return "";
  if (!d.comida) return "Marca se vai levar salgado, doce ou meio a meio.";
  if ((d.comida === "salgado" || d.comida === "ambos") && !d.dietaSalgado) return "Marca se o salgado é carnista, vegetariano ou vegano.";
  if ((d.comida === "doce" || d.comida === "ambos") && !d.dietaDoce) return "Marca se o doce é tradicional ou vegano.";
  if (!d.bebidas.length) return "Marca pelo menos um tipo de bebida.";
  if (!d.prenda) return "Diz se vai levar prenda pro bingo.";
  return "";
}

async function send(payload) {
  if (!API_URL) return { ok: true, demo: true };
  const body = JSON.stringify({ action: "rsvp", ...payload });
  try {
    const r = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
    return await r.json();
  } catch {
    // alguns navegadores bloqueiam a leitura da resposta; o envio em si costuma funcionar
    await fetch(API_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
    return { ok: true };
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = readForm();
  const problem = validate(d);
  if (problem) { err.textContent = problem; return; }

  const prev = load();
  const payload = { id: (prev && prev.id) || newId(), ...d };
  if (d.presenca === "nao") Object.assign(payload, { pessoas: 0, comida: "", dietaSalgado: "", dietaDoce: "", prato: "", bebidas: [], bebidaQual: "", prenda: "", prendaQual: "" });

  const btn = $("#submit");
  btn.disabled = true; btn.textContent = "Enviando…";
  try {
    const res = await send(payload);
    if (!res || res.ok === false) throw new Error(res && res.error);
    save(payload);
    showDone(payload);
    boardSeq++;
    if (res.summary) renderBoard(res.summary); else refreshBoard();
  } catch {
    err.textContent = "Não consegui enviar. Confere sua internet e tenta de novo.";
  } finally {
    btn.disabled = false; btn.textContent = "Confirmar";
  }
});

// ---------- confirmação ----------
function showDone(d) {
  const first = d.nome.split(" ")[0];
  const kicker = $("#doneKicker"), title = $("#doneTitle"), text = $("#doneText");
  if (d.presenca === "nao") {
    kicker.textContent = "Resposta enviada";
    title.textContent = `Que pena, ${first}!`;
    text.textContent = "Se mudar de ideia, é só voltar aqui e editar.";
    $("#cal").hidden = true;
  } else {
    kicker.textContent = d.presenca === "talvez" ? "Anotado como talvez" : "Presença confirmada";
    title.textContent = d.presenca === "talvez" ? `Tomara que dê, ${first}!` : `Tá confirmado, ${first}!`;
    const partes = [];
    if (d.dietaSalgado) partes.push(`salgado ${d.dietaSalgado}`);
    if (d.dietaDoce) partes.push(`doce ${d.dietaDoce}`);
    const prato = `${partes.join(" e ")}${d.prato ? ` (${d.prato})` : ""}`;
    const beb = d.bebidas.join(", ").toLowerCase() + (d.bebidaQual ? ` (${d.bebidaQual})` : "");
    const gente = d.pessoas > 1 ? `Vocês são ${d.pessoas}. ` : "";
    const prenda = d.prenda === "sim" ? ` E uma prenda pro bingo${d.prendaQual ? ` (${d.prendaQual})` : ""}.` : "";
    text.textContent = `${gente}Você leva ${prato} e ${beb}.${prenda} Sábado, 12.12, a partir das 17h.`;
    $("#cal").hidden = false;
  }
  form.hidden = true;
  $("#done").hidden = false;
}

$("#edit").addEventListener("click", () => {
  const d = load();
  if (d) fillForm(d);
  $("#done").hidden = true;
  form.hidden = false;
  form.nome.focus();
});

// ---------- painel ----------
function emptySummary() {
  const comida = {};
  ["salgado", "doce"].forEach((c) => { comida[c] = {}; DIETAS[c].forEach((t) => (comida[c][t] = 0)); });
  const bebidas = {}; BEBIDAS.forEach((b) => (bebidas[b] = 0));
  return { pessoas: 0, talvez: 0, respostas: 0, prendas: 0, comida, bebidas };
}

function demoSummary() {
  const s = emptySummary();
  const d = load();
  if (d && d.presenca === "talvez") s.talvez += d.pessoas;
  if (d && d.presenca === "sim") {
    s.pessoas += d.pessoas;
    if (d.dietaSalgado) s.comida.salgado[d.dietaSalgado]++;
    if (d.dietaDoce) s.comida.doce[d.dietaDoce]++;
    d.bebidas.forEach((b) => (s.bebidas[b] = (s.bebidas[b] || 0) + 1));
    if (d.prenda === "sim") s.prendas++;
  }
  return s;
}

function renderBoard(s) {
  $("#nPessoas").textContent = s.pessoas;
  $("#nTalvez").textContent = s.talvez ? `+ ${s.talvez} talvez` : "";

  const grid = $("#foodGrid");
  grid.innerHTML = "";
  ["salgado", "doce"].forEach((c) => {
    const vals = DIETAS[c].map((t) => (s.comida[c] && s.comida[c][t]) || 0);
    const total = vals.reduce((a, b) => a + b, 0);
    const max = Math.max(1, ...vals);
    const col = document.createElement("div");
    col.className = "col";
    col.innerHTML = `<h4>${c === "salgado" ? "Salgados" : "Doces"}<span>${total}</span></h4>` +
      DIETAS[c].map((t, i) => `<div class="row"><span>${t}</span><span>${vals[i]}</span><div class="bar"><i style="width:${(vals[i] / max) * 100}%"></i></div></div>`).join("");
    grid.appendChild(col);
  });

  $("#bevList").innerHTML = BEBIDAS.map((b) => `<span>${b}<b>${(s.bebidas && s.bebidas[b]) || 0}</b></span>`).join("");

  const np = s.prendas || 0;
  $("#prendas").innerHTML = `<b>${np}</b> ${np === 1 ? "prenda extra" : "prendas extras"} pro bingo`;

  const faltaComida = [];
  ["salgado", "doce"].forEach((c) => DIETAS[c].forEach((t) => { if (!(s.comida[c] && s.comida[c][t])) faltaComida.push(`${c} ${t}`); }));
  const faltaBebida = ["Água / gelo", "Refri / suco"].filter((b) => !(s.bebidas && s.bebidas[b]));
  const parts = [];
  if (!s.pessoas && !s.talvez) parts.push("Ninguém confirmou ainda. Seja a primeira pessoa!");
  else {
    if (faltaComida.length) parts.push(`Ainda não tem: ${faltaComida.map((x) => `<b>${x}</b>`).join(" ")}`);
    if (faltaBebida.length) parts.push(`Ninguém levando: ${faltaBebida.map((x) => `<b>${x.toLowerCase()}</b>`).join(" ")}`);
    if (!parts.length) parts.push("Mesa completa. Agora é só torcer no bingo.");
  }
  $("#missing").innerHTML = parts.join("<br>");
}

// evita que uma leitura antiga e lenta sobrescreva um resultado mais novo
let boardSeq = 0;
async function refreshBoard() {
  if (!API_URL) { renderBoard(demoSummary()); return; }
  const seq = ++boardSeq;
  try {
    const r = await fetch(API_URL + "?action=summary");
    const s = await r.json();
    if (seq === boardSeq) renderBoard(s);
  } catch {
    if (seq === boardSeq) renderBoard(emptySummary());
  }
}

// ---------- início ----------
(function init() {
  syncComing();
  const d = load();
  if (d) { fillForm(d); showDone(d); }
  refreshBoard();
})();
