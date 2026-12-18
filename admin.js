"use strict";
// Admin sahifasi. Ma'lumotni bot tugma havolasining # qismida beradi: u serverga yuborilmaydi va bu ochiq faylda hech narsa yo'q.
// O'zgarishlar bitta sendData bilan botga qaytadi; huquq va qiymatlarni bot tekshiradi.
const tg = window.Telegram && window.Telegram.WebApp;
const $ = (id) => document.getElementById(id);
const page = $("page");
const add = (parent, tag, props) => parent.appendChild(Object.assign(document.createElement(tag), props || {}));
let collect = () => null;  // -> yuboriladigan obyekt yoki null

function readHash() {
  const m = /[#&]d=([\w-]+)/.exec(location.hash);
  if (!m) return null;
  try {
    const bin = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch (e) { return null; }
}

function field(parent, label, value, props) {
  const l = add(parent, "label", { textContent: label });
  const i = add(l, "input", { value: value == null ? "" : value, ...props });
  i.dataset.old = i.value;
  i.addEventListener("input", () => { i.classList.toggle("changed", isChanged(i)); refresh(); });
  return i;
}
const isChanged = (i) => i.value.trim() !== i.dataset.old;
const refresh = () => { $("save").disabled = !collect(); };

// ---------- skladlar ----------
function skladlar(d) {
  add(page, "h1", { textContent: "🏬 Skladlar: " + d.rows.length });
  const cards = [];
  const card = (id, name, company, pos, staff) => {
    const box = add(page, "details");
    add(box, "summary", { textContent: id ? name + (company && company !== name ? " (" + company + ")" : "") : "➕ Yangi sklad" });
    const c = { id, gone: new Set(), del: false };
    c.name = field(box, "Nomi", name, { maxLength: 40 });
    if (!id) c.company = field(box, "Kompaniya (" + d.co.join(", ") + ")", "", { maxLength: 30 });
    c.pos = field(box, "Lokatsiya (kenglik, uzunlik)", pos, { placeholder: "41.2995, 69.2401" });
    (staff || []).forEach(([sid, text]) => {
      const b = add(box, "button", { className: "staff", type: "button" });
      const t = add(b, "span", { textContent: "👤 " + text });
      add(b, "span", { textContent: "✕" });
      b.setAttribute("aria-label", "Skladchini olib tashlash: " + text);
      b.onclick = () => { t.classList.toggle("gone", !c.gone.delete(sid) && !!c.gone.add(sid)); refresh(); };
    });
    if (id) {
      c.staff = field(box, "Yangi skladchi: ismi va telefoni", "", { placeholder: "Oybek 90 123 45 67" });
      const b = add(box, "button", { className: "danger", type: "button", textContent: "🗑 Skladni o'chirish" });
      b.onclick = () => { c.del = !c.del; box.firstChild.classList.toggle("gone", c.del); b.textContent = c.del ? "↩️ O'chirmaslik" : "🗑 Skladni o'chirish"; refresh(); };
    }
    cards.push(c);
  };
  card(0, "", "", "");
  d.rows.forEach(([id, name, company, lat, lon, staff]) => card(id, name, company, lat + ", " + lon, staff));
  if (d.cut) add(page, "p", { className: "hint", textContent: "Skladchilar ro'yxati sig'madi: ularni botda /sklad orqali ko'ring." });
  collect = () => {
    const e = [];
    cards.forEach((c) => {
      const o = { i: c.id };
      if (c.del) o.d = 1;
      else {
        if (isChanged(c.name)) o.n = c.name.value.trim();
        if (isChanged(c.pos)) o.p = c.pos.value.trim();
        if (c.company && c.company.value.trim()) o.c = c.company.value.trim();
        if (c.staff && c.staff.value.trim()) o.s = c.staff.value.trim();
        if (c.gone.size) o.x = [...c.gone];
      }
      if (Object.keys(o).length > 1) e.push(o);
    });
    return e.length ? { a: "sk", e } : null;
  };
}

// ---------- tariflar ----------
function tariflar(d) {
  add(page, "h1", { textContent: "💰 Tariflar" });
  const box = add(page, "div", { className: "flat" });
  const rows = d.rows.map(([key, label, value]) => [key, field(box, label, value, { inputMode: /^\d\d-\d\d$/.test(value) ? "text" : "decimal" })]);
  collect = () => {
    const s = {};
    rows.forEach(([k, i]) => { if (isChanged(i)) s[k] = i.value.trim(); });
    return Object.keys(s).length ? { a: "ta", s } : null;
  };
}

// ---------- xarakteristika ----------
async function xarakteristika() {
  add(page, "h1", { textContent: "✏️ Xarakteristika" });
  const q = add(page, "input", { id: "q2", type: "search", placeholder: "🔍 Kod yoki nom" });
  q.setAttribute("aria-label", "Model qidirish");
  const out = add(page, "div");
  const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();
  const items = (await (await fetch("catalog.json", { cache: "no-cache" })).json()).items;
  const open = (it) => {
    out.textContent = "";
    const box = add(out, "div", { className: "flat" });
    add(box, "h1", { textContent: it.code + " · " + it.brand });
    const kg = field(box, "Vazni, kg (bo'sh: o'zgarmaydi)", "", { inputMode: "decimal" });
    const m3 = field(box, "Hajmi, m³ yoki o'lchami, sm (60x60x85)", "");
    const specs = it.specs.map(([k, v]) => [k, field(box, k, v)]);
    const nk = field(box, "Yangi xarakteristika nomi", ""), nv = field(box, "Qiymati", "");
    collect = () => {
      const s = {}, o = { a: "x", c: it.code };
      specs.forEach(([k, i]) => { if (isChanged(i)) s[k] = i.value.trim(); });
      if (nk.value.trim() && nv.value.trim()) s[nk.value.trim()] = nv.value.trim();
      if (kg.value.trim()) o.kg = kg.value.trim();
      if (m3.value.trim()) o.m3 = m3.value.trim();
      if (Object.keys(s).length) o.s = s;
      return Object.keys(o).length > 2 ? o : null;
    };
    refresh();
  };
  q.oninput = () => {
    const t = norm(q.value);
    out.textContent = ""; collect = () => null; refresh();
    if (t.length < 2) return;
    const hit = items.filter((i) => norm(i.code).includes(t) || norm(i.name).includes(t)).slice(0, 25);
    hit.forEach((i) => { add(out, "button", { className: "pick", type: "button", textContent: i.code + " · " + i.name }).onclick = () => open(i); });
    if (!hit.length) add(out, "p", { className: "hint", textContent: "Topilmadi" });
  };
}

$("save").onclick = () => {
  const body = JSON.stringify(collect());
  if (new TextEncoder().encode(body).length > 4096) return tg.showAlert("O'zgarish juda ko'p. Yarmini saqlab, keyin davom eting.");
  tg.sendData(body);  // sahifa yopiladi, javob botda chiqadi
};

const d = readHash();
const pages = { sk: skladlar, ta: tariflar, x: xarakteristika };
if (d && pages[d.p]) {
  if (tg) { tg.ready(); tg.expand(); }
  $("save").hidden = false;
  Promise.resolve(pages[d.p](d)).catch(() => add(page, "p", { className: "hint", textContent: "Katalog yuklanmadi. Qayta oching." }));
  refresh();
} else add(page, "p", { className: "hint center", textContent: "Bu sahifa botdagi tugma orqali ochiladi." });
