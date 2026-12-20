"use strict";
// Admin sahifasi. Ma'lumotni bot tugma havolasining # qismida beradi: u serverga yuborilmaydi va bu ochiq faylda hech narsa yo'q.
// O'zgarishlar bitta sendData bilan botga qaytadi; huquq va qiymatlarni bot tekshiradi.
const tg = window.Telegram && window.Telegram.WebApp;
const $ = (id) => document.getElementById(id);
const page = $("page");
const add = (parent, tag, props) => parent.appendChild(Object.assign(document.createElement(tag), props || {}));
let collect = () => null;  // -> yuboriladigan obyekt yoki null
let label = () => "Saqlash";
let question = () => "";   // bo'sh bo'lmasa, yuborishdan oldin so'raladi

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
const refresh = () => { $("save").disabled = !collect(); $("save").textContent = label(); };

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

// ---------- buyurtmalar ----------
const som = (n) => Math.round(n).toLocaleString("ru-RU").replace(/\u00a0/g, " ") + " so'm";

// Botdagi bot/delivery.py (quote, best_order) bilan bir xil hisob; yakuniy so'z botniki, farq chiqsa bot tasdiqlamaydi.
function yolkira(stops, client, items, s, entered) {
  const [rate, unit, minUnits, least, step, adjust, factor] = s, p = Math.PI / 180;
  const dist = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * p / 2) ** 2
    + Math.cos(a[0] * p) * Math.cos(b[0] * p) * Math.sin((b[1] - a[1]) * p / 2) ** 2));
  if (stops.length > 7) return null;  // shortcut: 7 tadan ko'p skladda tartibni faqat bot hisoblaydi
  let best = null;
  (function walk(done, left, len) {
    if (!left.length) {
      const total = len + dist(done[done.length - 1].g, client);
      if (!best || total < best.len) best = { len: total, order: done };
      return;
    }
    left.forEach((w, i) => walk([...done, w], left.filter((_, j) => j !== i), len + (done.length ? dist(done[done.length - 1].g, w.g) : 0)));
  })([], stops, 0);
  const km = entered ? entered[0] : Math.round(best.len * factor * 10) / 10;
  const units = items.reduce((a, [qty, kg, m3]) => a + qty * Math.max(0.1, 0.5 * (kg / 50) + 0.5 * (m3 / 0.3)), 0);
  const raw = km * (rate + unit * Math.max(units, minUnits)) * (1 + adjust / 100);
  return { km, order: best.order, som: Math.max(least, Math.ceil(raw / step - 1e-9) * step) + (entered ? entered[1] : 0) };
}

function buyurtmalar(d) {
  add(page, "h1", { textContent: "📥 Buyurtmalar: " + d.n });
  add(page, "p", { className: "hint", textContent: "Holat: " + d.t + ". Yangilash uchun botda /admin ni bosing."
    + (d.n > d.rows.length ? " Yana " + (d.n - d.rows.length) + " ta eski buyurtma botda." : "") });
  const cards = d.rows.map((o) => buyurtma(o, d));
  cards.forEach((c) => c.box.addEventListener("toggle", () => { if (c.box.open) cards.forEach((x) => { if (x !== c) x.box.open = false; }); refresh(); }));
  const now = () => cards.find((c) => c.box.open && c.o.e);
  collect = () => { const c = now(); return c ? c.collect() : null; };
  label = () => { const c = now(); return c ? c.label() : "Buyurtmani oching"; };
  question = () => now().question();
  const first = cards.find((c) => c.o.e);
  if (first) first.box.open = true;
}

function buyurtma(o, d) {
  const box = add(page, "details", { className: "z" }), whs = new Map(d.wh.map((w) => [w[0], { name: w[1] + (d.co[w[2]] && d.co[w[2]] !== w[1] ? " (" + d.co[w[2]] + ")" : ""), co: w[2], g: [w[3], w[4]] }]));
  const head = add(box, "summary", { textContent: "№" + o.i + " · " + (o.n || "Mijoz") + " · $" + o.u });
  add(head, "small", { textContent: o.st });
  const who = add(box, "p");
  if (o.p) add(who, "a", { href: "tel:" + o.p, textContent: "📱 " + o.p });
  if (o.g) add(add(box, "p"), "a", { href: "https://yandex.uz/maps/?pt=" + o.g[1] + "," + o.g[0] + "&z=16", target: "_blank", rel: "noopener", textContent: "📍 Mijoz lokatsiyasi (xaritada)" });
  if (o.a) add(box, "p", { textContent: "📍 " + o.a });
  if (o.c) add(box, "p", { textContent: "💬 " + o.c });
  // menejerga: faqat kod va soni, mijoz ma'lumoti ham, narx ham yo'q
  [...new Set(o.r.map((r) => r[3]))].forEach((co) => {
    const name = d.co[co] || "boshqa", b = add(add(box, "p"), "button", { className: "copy", type: "button", textContent: "📍 Lokatsiyani aniqlashtirish: " + name + " (nusxalash)" });
    const text = o.r.filter((r) => r[3] === co).map((r) => r[0] + " ×" + r[1]).join("\n");
    b.onclick = () => navigator.clipboard.writeText(text).then(() => { b.textContent = "✅ Nusxalandi, menejerga yuboring"; }, () => { b.textContent = "Nusxalanmadi: botdagi «📍 Lokatsiyani aniqlashtirish» tugmasini bosing"; });
  });
  const picks = o.r.map(([code, qty, usd, co, wid]) => {
    const l = add(box, "label", { textContent: code + " × " + qty + (usd == null ? "" : " · $" + usd) });
    const sel = add(l, "select", { disabled: !o.e });
    add(sel, "option", { value: 0, textContent: "❓ Qaysi skladdan?" });
    const mine = [...whs].filter(([, w]) => w.co === co);
    (mine.length ? mine : [...whs]).forEach(([id, w]) => add(sel, "option", { value: id, textContent: w.name }));
    if (wid && ![...sel.options].some((x) => +x.value === wid) && whs.has(wid)) add(sel, "option", { value: wid, textContent: whs.get(wid).name });
    sel.value = whs.has(wid) ? wid : 0;
    sel.onchange = () => { count(); refresh(); };
    return sel;
  });
  const out = add(box, "div", { className: "sum" });
  const c = { box, o };
  if (!o.e) {
    out.textContent = o.s ? "🚚 Yo'lkira: " + som(o.s) : "Bu buyurtmani botda davom ettiring.";
    return c;
  }
  const pos = o.g ? null : field(box, "Mijoz lokatsiyasi (kenglik, uzunlik)", "", { placeholder: "41.2995, 69.2401" });
  const tuman = field(box, "Tuman (shofyorlar guruhida faqat shu ko'rinadi)", o.d, { maxLength: 60, placeholder: "Olmaliq markazi" });
  const ids = () => picks.map((s) => +s.value);
  const client = () => { if (o.g) return o.g; const m = (pos.value.match(/-?\d+\.\d+/g) || []).map(Number); return m.length === 2 ? m : null; };
  let sum = null, left = 0;
  const count = () => {
    left = ids().filter((x) => !x).length;
    picks.forEach((s) => s.classList.toggle("ok", s.value !== "0"));
    const stops = [...new Set(ids())].map((id) => whs.get(id)), g = client();
    sum = left || !g ? null : yolkira(stops, g, o.r.map((r) => [r[1], r[5], r[6]]), d.s, o.k);
    if (left) out.textContent = "🧮 Sklad biriktirilmagan: " + left + " ta tovar.\nHammasi belgilangach yo'lkira hisoblanadi.";
    else if (!g) out.textContent = "📍 Mijoz lokatsiyasini yozing: usiz yo'lkira hisoblanmaydi.";
    else if (!sum) out.textContent = "🧮 Skladlar 7 tadan ko'p: hisobni bot chiqaradi.";
    else {
      const share = Math.round(sum.som * d.s[7] / 100);
      out.textContent = "🛣 " + sum.order.map((w) => w.name).join(" → ") + " → mijoz\nYo'l: ≈ " + sum.km + " km\n🚚 Yo'lkira: " + som(sum.som)
        + "\nShofyorga " + som(sum.som - share) + ", sizga " + som(share) + (o.y ? "\n🏠 Uyga olib kirish: " + som(o.y) : "");
    }
  };
  if (pos) pos.addEventListener("input", () => { count(); refresh(); });
  const town = () => { const t = tuman.value.trim(); return t.length > 1 && !/\d{5}/.test(t); };
  c.collect = () => {
    if (left) return ids().some((x, i) => x !== o.r[i][4]) && left < picks.length ? { a: "z", o: o.i, w: ids(), u: o.u } : null;
    return client() && town() ? { a: "z", o: o.i, w: ids(), u: o.u, t: tuman.value.trim(), s: sum ? sum.som : null, ...(pos ? { p: pos.value.trim() } : {}) } : null;
  };
  c.label = () => (left ? "💾 Saqlash (yana " + left + " ta qoldi)" : !client() ? "Lokatsiyani yozing" : !town() ? "Tumanni yozing"
    : "✅ " + (o.q ? "Narx va yo'lkirani tasdiqlash" : "Tasdiqlash") + (sum ? ": " + som(sum.som) : ""));
  c.question = () => (left || !sum ? "" : "Buyurtma №" + o.i + ".\n" + (o.q ? "Tovarlar: $" + o.u + "\n" : "") + "Yo'lkira: " + som(sum.som)
    + "\n\nMijozga yakuniy narx ketadi, nakladnoy shofyorlar guruhiga tushadi. Tasdiqlaysizmi?");
  count();
  return c;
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
  const send = () => tg.sendData(body);  // sahifa yopiladi, javob botda chiqadi
  const q = question();
  if (q) tg.showConfirm(q, (yes) => { if (yes) send(); });
  else send();
};

const d = readHash();
const pages = { z: buyurtmalar, sk: skladlar, ta: tariflar, x: xarakteristika };
if (d && pages[d.p]) {
  if (tg) { tg.ready(); tg.expand(); }
  $("save").hidden = false;
  Promise.resolve(pages[d.p](d)).catch(() => add(page, "p", { className: "hint", textContent: "Katalog yuklanmadi. Qayta oching." }));
  refresh();
} else add(page, "p", { className: "hint center", textContent: "Bu sahifa botdagi tugma orqali ochiladi." });
