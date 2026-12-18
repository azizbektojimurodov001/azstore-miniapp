"use strict";
// AZSTORE Mini App: catalog.json dan rasmli katalog, savat localStorage da, rasmiylashtirish sendData orqali botga.
// Hamma ma'lumot textContent bilan qo'yiladi (innerHTML ga ma'lumot tushmaydi).

const tg = window.Telegram && window.Telegram.WebApp;
const inTelegram = !!(tg && tg.initData);
const PAGE = 40, REQUEST_MAX = 10, MAX_LINES = 50;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// Eski Android WebView (Chrome < 86) da replaceChildren yo'q: o'rniga shu.
const fill = (node, kids) => { while (node.firstChild) node.removeChild(node.firstChild); (kids || []).forEach((k) => node.appendChild(k)); };
const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();

// cat: null = bosh sahifa (bo'limlar), "" = hamma modellar, aks holda bo'lim nomi
let DATA = { items: [], categories: [], brands: [], usd_rate: null };
let byCode = new Map();
let list = [], shown = 0, cat = null, current = null, qty = 1;
let cart = {};
try { cart = JSON.parse(localStorage.getItem("azstore_cart") || "{}") || {}; } catch (e) { cart = {}; }

// ---------- narx va qoldiq (botdagi qoidalar bilan bir xil) ----------
const fmtSom = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " so'm";
const fmtUsd = (n) => "$" + (Math.round(n * 100) / 100).toString();
function priceText(it) {
  if (it.kind === "request") return "💬 So'rov";
  if (it.price == null) return "Narxini so'rang";
  return (it.kind === "estimate" ? "≈ " : "") + fmtUsd(it.price);
}
function somText(it) {
  return (it.price != null && DATA.usd_rate) ? (it.kind === "estimate" ? "≈ " : "") + fmtSom(it.price * DATA.usd_rate) : "";
}
const onOrder = (it) => it.kind === "estimate" || it.kind === "request";
function stockText(it) {
  if (onOrder(it)) return "🕐 Buyurtma asosida";
  const n = it.stock || 0;
  if (n <= 0) return "❌ Tugagan";
  if (n <= 3) return "⚡ " + n + " dona qoldi";
  return "📦 " + (it.stock_label || n);
}
const maxQty = (it) => onOrder(it) ? REQUEST_MAX : Math.max(0, it.stock || 0);

// ---------- filtr va setka ----------
const atHome = () => cat === null && !norm($("q").value);
function applyFilter() {
  const q = norm($("q").value), brand = $("brand").value, sort = $("sort").value, home = atHome();
  $("home").hidden = !home; $("filters").hidden = home;
  $("title").textContent = home ? "AZSTORE" : cat ? bare(cat) : cat === "" ? "Hamma modellar" : "Qidiruv";
  list = home ? [] : DATA.items.filter((it) =>
    (!cat || it.category === cat) && (!brand || it.brand === brand) &&
    (!q || norm(it.code).includes(q) || norm(it.name).includes(q)));
  const p = (it) => it.price == null ? Infinity : it.price;
  if (sort === "up") list.sort((a, b) => p(a) - p(b));
  else if (sort === "down") list.sort((a, b) => (b.price == null ? -1 : b.price) - (a.price == null ? -1 : a.price));
  else if (sort === "stock") list.sort((a, b) => (maxQty(b) > 0 && !onOrder(b)) - (maxQty(a) > 0 && !onOrder(a)));
  fill($("grid"));
  shown = 0;
  $("count").textContent = (home ? DATA.items.length : list.length) + " ta model";
  $("empty").hidden = home || list.length > 0;
  more();
}
function more() {
  const frag = document.createDocumentFragment();
  for (const it of list.slice(shown, shown + PAGE)) frag.append(tile(it));
  shown += PAGE;
  $("grid").append(frag);
}
function picture(src, alt) {
  if (!src) return el("div", null, "📦");
  const img = el("img"); img.loading = "lazy"; img.src = src; img.alt = alt;
  img.onerror = () => img.replaceWith(el("div", null, "📦"));
  return img;
}
function tile(it) {
  const b = el("button", "item");
  const box = el("div", "img"); box.append(picture(it.images && it.images[0], it.code));
  const body = el("div", "body");
  const price = el("div", "price", priceText(it));
  const som = somText(it); if (som) price.append(el("div", "som", som));
  body.append(el("div", "code", it.code), price, el("div", "stock", stockText(it)));
  b.append(box, body);
  b.onclick = () => openCard(it);
  return b;
}

// ---------- karta ----------
function openCard(it) {
  current = it; qty = 1;
  const gal = $("gal"), dots = $("dots"), imgs = (it.images || []).length ? it.images : [null];
  fill(gal, imgs.map((src) => { const d = el("div"); d.append(picture(src, it.code)); return d; }));
  fill(dots, imgs.length > 1 ? imgs.map((_, i) => el("i", i ? "" : "on")) : []);
  gal.scrollLeft = 0;
  $("c-code").textContent = it.code;
  $("c-name").textContent = it.name || "";
  $("c-price").textContent = priceText(it);
  const som = somText(it); if (som) $("c-price").append(el("div", "som", som));
  $("c-stock").textContent = stockText(it);
  const specs = $("c-specs"); specs.hidden = true; fill(specs);
  for (const [k, v] of it.specs || []) { const tr = el("tr"); tr.append(el("td", null, k), el("td", null, v)); specs.append(tr); }
  $("c-specs-btn").hidden = !(it.specs || []).length;
  updQty();
  show("card");
}
$("gal").addEventListener("scroll", () => {
  const g = $("gal"), i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth));
  [...$("dots").children].forEach((d, j) => d.classList.toggle("on", j === i));
});
$("c-specs-btn").onclick = () => { $("c-specs").hidden = !$("c-specs").hidden; };
function updQty() {
  const m = maxQty(current) - (cart[current.code] || 0);
  qty = Math.max(1, Math.min(qty, Math.max(1, m)));
  $("c-qty").textContent = qty;
  $("c-add").disabled = m <= 0;
  $("c-add").textContent = maxQty(current) <= 0 ? "❌ Tugagan" : m <= 0 ? "Savatda maksimum" : "🛒 Savatga";
}
$("c-minus").onclick = () => { qty--; updQty(); };
$("c-plus").onclick = () => { qty++; updQty(); };
$("c-add").onclick = () => {
  cart[current.code] = Math.min(maxQty(current), (cart[current.code] || 0) + qty);
  save(); toast("Savatga qo'shildi ✅"); updQty();
  if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
};

// ---------- savat ----------
function save() {
  for (const c of Object.keys(cart)) if (!byCode.has(c) || !(cart[c] > 0)) delete cart[c];
  localStorage.setItem("azstore_cart", JSON.stringify(cart));
  const n = Object.values(cart).reduce((a, b) => a + b, 0);
  $("fab-n").textContent = n;
  if (inTelegram) {
    $("cart-fab").hidden = true;
    const open = !$("card").hidden || !$("cart").hidden;
    if (n && $("cart").hidden) { tg.MainButton.setText("🛒 Savat (" + n + ")"); tg.MainButton.show(); }
    else tg.MainButton.hide();
    if (open || !$("drawer").hidden || !atHome()) tg.BackButton.show(); else tg.BackButton.hide();
  } else {
    $("cart-fab").hidden = !n || !$("cart").hidden;
  }
}
function renderCart() {
  const box = $("cart-list"); fill(box);
  let real = 0, est = 0, req = 0;
  for (const [code, q] of Object.entries(cart)) {
    const it = byCode.get(code); if (!it) continue;
    if (it.kind === "request" || it.price == null) req++;
    else if (it.kind === "estimate") est += it.price * q; else real += it.price * q;
    const line = el("div", "line"), info = el("div", "info");
    info.append(el("div", "code", it.code), el("div", "stock", priceText(it) + " · " + stockText(it)));
    const qb = el("div", "qty"), minus = el("button", null, "➖"), plus = el("button", null, "➕");
    minus.onclick = () => { cart[code] = q - 1; save(); renderCart(); };
    plus.onclick = () => { if (q < maxQty(it)) { cart[code] = q + 1; save(); renderCart(); } else toast("Ko'pi bilan " + maxQty(it) + " dona"); };
    const del = el("button", null, "🗑"); del.setAttribute("aria-label", "O'chirish");
    del.onclick = () => { delete cart[code]; save(); renderCart(); };
    qb.append(minus, el("span", null, String(q)), plus);
    line.append(info, qb, del);
    box.append(line);
  }
  const tot = $("cart-total"); fill(tot);
  const empty = !Object.keys(cart).length;
  if (empty) tot.append(el("div", "hint", "Savat bo'sh"));
  if (real) tot.append(el("div", null, "Jami: " + fmtUsd(real) + (DATA.usd_rate ? " (" + fmtSom(real * DATA.usd_rate) + ")" : "")));
  if (est) tot.append(el("div", null, "Taxminiy qism: ≈ " + fmtUsd(est)));
  if (req) tot.append(el("div", null, "Narxi so'rov bo'yicha: " + req + " ta tovar"));
  if (!empty) tot.append(el("div", "hint", "Dostavka telefon va lokatsiyadan keyin hisoblanadi."));
  $("checkout").disabled = empty;
  $("cart-note").textContent = inTelegram ? "" : "Rasmiylashtirish uchun botdagi \"🛍 Katalog (rasmli)\" tugmasidan oching.";
}
$("checkout").onclick = () => {
  const lines = Object.entries(cart).filter(([c, q]) => byCode.has(c) && q > 0).slice(0, MAX_LINES);
  const payload = JSON.stringify({ v: 1, cart: lines });
  if (!inTelegram || typeof tg.sendData !== "function") return toast("Botdagi \"🛍 Katalog (rasmli)\" tugmasidan oching");
  if (new Blob([payload]).size > 4096) return toast("Savat juda katta: bir nechta tovarni olib tashlang");
  cart = {}; save();
  tg.sendData(payload); // Mini App yopiladi, davomi botda: telefon, lokatsiya, dostavka
};

// ---------- oynalar ----------
function show(id) { $(id).hidden = false; document.body.style.overflow = "hidden"; save(); }
function hide() {
  if (!$("drawer").hidden) return closeMenu();
  if ($("card").hidden && $("cart").hidden) return goCat(null); // Telegram "orqaga" tugmasi: ro'yxatdan bosh sahifaga
  if (!$("cart").hidden && !$("card").hidden) $("cart").hidden = true;
  else { $("card").hidden = true; $("cart").hidden = true; }
  if ($("card").hidden && $("cart").hidden) document.body.style.overflow = "";
  save();
}
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = hide));
const openCart = () => { renderCart(); show("cart"); };
$("cart-fab").onclick = openCart;
let toastT;
function toast(t) { const e = $("toast"); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), 1800); }

// ---------- ishga tushish ----------
// Ko'p so'raladigan bo'limlar tepada; ro'yxatda yo'qlari alifbo bo'yicha keyin, "Boshqalar" oxirida.
const ORDER = ["Muzlatkich", "Kir yuvish", "Konditsioner", "Televizor", "Changyutgich", "Gaz plita", "Varochnaya", "Vityajka",
  "Duxovka", "Mikroto", "Idish yuvish", "Muzlatgich", "Kuller", "Quritgich", "Suv isitgich", "Kofe", "Kichik"];
const rank = (c) => { const i = ORDER.findIndex((o) => c.includes(o)); return c.includes("Boshqalar") ? 99 : i < 0 ? 50 : i; };
const bare = (c) => c.replace(/^[^A-Za-z]+/, ""); // "🧊 Muzlatkichlar" -> "Muzlatkichlar"
function catRow(emoji, label, n, val, pic) {
  const b = el("button", "cat"), ico = el("div", "ico", pic ? null : emoji), txt = el("div", "txt", label);
  if (pic) { const img = el("img"); img.src = pic; img.alt = ""; img.onerror = () => { ico.textContent = emoji; }; ico.append(img); }
  if (n != null) txt.append(el("div", "som", n + " ta model"));
  b.append(ico, txt, el("span", "arr", "›"));
  b.onclick = () => goCat(val);
  if (val === cat) b.setAttribute("aria-current", "true");
  return b;
}
function catRows() {
  const n = {};
  for (const it of DATA.items) n[it.category] = (n[it.category] || 0) + 1;
  return DATA.categories.slice().sort((a, b) => rank(a) - rank(b) || bare(a).localeCompare(bare(b)))
    .map((c) => catRow(c.split(" ")[0], bare(c), n[c], c, "cats/" + c.toLowerCase().replace(/[^a-z]/g, "") + ".webp"))
    .concat(catRow("🛒", "Hamma modellar", DATA.items.length, ""));
}
function goCat(val) { cat = val; $("q").value = ""; closeMenu(); window.scrollTo(0, 0); applyFilter(); save(); }
function openMenu() { fill($("menu"), [catRow("🏠", "Bosh sahifa", null, null)].concat(catRows())); $("shade").hidden = false; show("drawer"); $("menu-close").focus(); }
function closeMenu() {
  if ($("drawer").hidden) return;
  $("shade").hidden = true; $("drawer").hidden = true; document.body.style.overflow = ""; $("menu-btn").focus(); save();
}
$("menu-btn").onclick = openMenu;
$("menu-close").onclick = closeMenu;
$("shade").onclick = closeMenu;
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
function setup() {
  fill($("home"), catRows());
  for (const b of DATA.brands) { const o = el("option", null, b); o.value = b; $("brand").append(o); }
}
if (tg) {
  tg.ready(); tg.expand();
  tg.MainButton.onClick(openCart);
  tg.BackButton.onClick(hide);
}
let qT;
$("q").addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(() => { applyFilter(); save(); }, 200); });
$("brand").onchange = applyFilter;
$("sort").onchange = applyFilter;
new IntersectionObserver((e) => { if (e[0].isIntersecting && shown < list.length) more(); }, { rootMargin: "600px" }).observe($("more"));

// Xato yashirilmasin: console'ga va ekranga qisqa sababi bilan chiqadi. Yuklash va chizish xatolari alohida.
function showError(where, e) {
  console.error("[AZSTORE] " + where + ":", e);
  $("count").textContent = (where === "yuklash" ? "Katalogni yuklab bo'lmadi" : "Katalogni ko'rsatishda xato") +
    " (" + (e && e.message ? e.message : String(e)) + "). Keyinroq qayta oching.";
}
window.addEventListener("error", (ev) => console.error("[AZSTORE] global:", ev.error || ev.message));
fetch("catalog.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .then((d) => {
    try {
      DATA = d; byCode = new Map(d.items.map((it) => [it.code, it]));
      setup(); applyFilter(); save();
    } catch (e) { showError("chizish", e); }
  }, (e) => showError("yuklash", e));
