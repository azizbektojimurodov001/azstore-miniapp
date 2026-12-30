"use strict";
// AZSTORE Mini App: catalog.json dan rasmli katalog, savat localStorage da, rasmiylashtirish sendData orqali botga.
// Hamma ma'lumot textContent bilan qo'yiladi (innerHTML ga ma'lumot tushmaydi).

const tg = window.Telegram && window.Telegram.WebApp;
// Pastki tugmadan ochilganda initData bo'sh keladi, shuning uchun platform ham qaraladi (brauzerda "unknown")
const inTelegram = !!(tg && (tg.initData || (tg.platform && tg.platform !== "unknown")));
const BOT = "https://t.me/azstore_uz_bot";
const SITE = "https://azizbektojimurodov001.github.io/azstore-miniapp/"; // yuborilgan havola: bot START so'raydi, sayt o'sha oynani darhol ochadi
const PAGE = 40, REQUEST_MAX = 10, MAX_LINES = 50;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// Eski Android WebView (Chrome < 86) da replaceChildren yo'q: o'rniga shu.
const fill = (node, kids) => { while (node.firstChild) node.removeChild(node.firstChild); (kids || []).forEach((k) => node.appendChild(k)); };
// Til: ruscha matnlar ru.js dagi RU lug'atida. T`...` o'zbekcha matnni tanlangan tilda qaytaradi, T(s) tayyor satrni (bo'lim, rang) tarjima qiladi.
const ru = LANG === "ru";
function T(s, ...v) {
  const key = typeof s === "string" ? s : s.join("{}"), out = ru && RU[key] || key;
  let i = 0;
  return typeof out === "function" ? out(...v) : out.replace(/\{\}/g, () => v[i++]);
}
const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();

// cat: null = bosh sahifa (bo'limlar), "" = hamma modellar, aks holda bo'lim nomi
let DATA = { items: [], categories: [], brands: [], usd_rate: null };
let byCode = new Map(), models = 0; // models: ranglari bitta hisoblangan modellar soni
let list = [], shown = 0, cat = null, current = null, qty = 1;
let cart = {};
const forClient = /[#&]m=1/.test(location.hash); // admin mijoz nomidan buyurtma ochyapti: savati alohida, shakl mijozniki
const CART = forClient ? "azstore_cart_m" : "azstore_cart";
try { cart = JSON.parse(localStorage.getItem(CART) || "{}") || {}; } catch (e) { cart = {}; }

const saved = (key) => { try { const a = JSON.parse(localStorage.getItem(key)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
let fav = saved("azstore_fav"), seen = saved("azstore_seen"); // faqat shu qurilmada

// Bot tugmasi havolaning # qismida beradi: p tovar, q qidiruv matni, c bo'lim va b brend (slug), o mijozning o'z buyurtmalari
const param = (k) => { const m = new RegExp("[#&]" + k + "=([^&]*)").exec(location.hash); return m ? m[1] : ""; };
const START = { pid: param("p"), q: param("q"), cat: param("c"), brand: param("b"), type: param("t"), swap: /^(\d+)\.(\w+)$/.exec(param("s")) };
let swapFor = null; // {id: buyurtma, it: yo'q tovar}: katalog faqat shu tovar o'rniga bittasini tanlash uchun ochilgan
const unpack = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
try { if (param("o")) localStorage.setItem("azstore_orders", JSON.stringify(unpack(param("o")))); } catch (e) { /* buzuq havola: eski ro'yxat qoladi */ }

// ---------- narx va qoldiq (botdagi qoidalar bilan bir xil) ----------
const fmtSom = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (ru ? " сум" : " so'm");
// $ belgisi hech qayerda yozilmaydi (Azizbek, 2026-12-22): asosiy narx so'mda, ikkinchisi shunchaki raqam; tugma ularning o'rnini almashtiradi
const fmtNum = (n) => (Math.round(n * 100) / 100).toString();
let numFirst = localStorage.getItem("azstore_num") === "1";
const inSom = () => !numFirst && DATA.usd_rate > 0;
const money = (v) => inSom() ? fmtSom(v * DATA.usd_rate) : fmtNum(v);
const money2 = (v) => !DATA.usd_rate ? "" : inSom() ? fmtNum(v) : fmtSom(v * DATA.usd_rate);
const both = (v) => money(v) + (DATA.usd_rate ? " (" + money2(v) + ")" : "");
const SOON = T`🔜 Tez kunda`, WAIT = T`Narxlar tez kunda chiqadi`;
function priceText(it) {
  if (it.kind === "request") return T`💬 So'rov`;
  if (it.kind === "soon") return SOON;
  if (it.kind === "wait") return WAIT;
  if (it.price == null) return T`Narxini so'rang`;
  return money(it.price);
}
// Chegirma: old eski narx (ustidan chiziladi), until oxirgi kun. was: umumiy (Yangi yil) chegirmasiz narx.
// onSale faqat tovarning o'z aksiyasi: umumiy chegirma foizi hech qayerda yozilmaydi
const onSale = (it) => !!it.old && it.was < it.old;
const salePct = (it) => Math.round((it.old - it.price) / it.old * 100);
/** Aksiyalarni tovarlarga qo'shadi. Muddati o'tgani, katalog hali yangilanmagan bo'lsa ham, shu kuniyoq eski narxga qaytadi. */
function applyPromos() {
  const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), sale = DATA.sale_until >= today; // Toshkent vaqti
  for (const [code, p] of Object.entries(DATA.promos || {})) {
    const it = byCode.get(code); if (!it) continue;
    const was = p.was ?? p.old, ended = p.until && p.until < today, base = ended ? p.old : was;
    it.price = sale ? Math.round(base * it.price / was * 100) / 100 : base;
    if (it.price < p.old) Object.assign(it, { old: p.old, was: base, until: (!ended && p.until) || (sale ? DATA.sale_until : null) });
  }
}
const ribbon = (it) => el("span", "ribbon", "−" + salePct(it) + "%");
const oldPrice = (it) => el("s", "old", money(it.old));
/** Narx tagidagi ikkinchi valyuta. */
const subText = (it) => it.price != null && DATA.usd_rate ? money2(it.price) : "";
const onOrder = (it) => it.kind === "estimate" || it.kind === "request";
function stockText(it) {
  if (onOrder(it)) return T`🕐 Buyurtma asosida`;
  if (it.kind === "soon") return T`Narxi kelganda chiqadi`;
  if (it.kind === "wait") return SOON;
  const n = it.stock || 0;
  if (n <= 0) return T`❌ Tugagan`;
  if (n <= 3) return T`⚡ ${n} dona qoldi`;
  return "📦 " + (it.stock_label || n);
}
const maxQty = (it) => onOrder(it) ? REQUEST_MAX : Math.max(0, it.stock || 0);

// ---------- telefon ranglari ----------
// Nomi oxiridagi rang -> doiracha rangi. Bitta telefonning ranglari ro'yxatda bitta kartochka bo'ladi.
const COLORS = {
  "qora": "#17181c", "ko'k": "#2f6fe0", "to'q sariq": "#f47a20", "kulrang": "#8b9098", "binafsha": "#8e5bd0", "yashil": "#3d9a5f", "oq": "#ffffff", "kumushrang": "#cdd2d9",
  "tillarang": "#d9b45b", "qizil": "#d3222f", "titan": "#9a948a", "kulrang-yashil": "#8fa596", "to'q ko'k": "#1c2f66", "lavanda": "#c3b2e6", "nafarmon": "#b48fd0",
  "to'q nafarmon": "#4d4a86", "grafit": "#3f4349", "Black": "#17181c", "White": "#ffffff",
};
function groupColors() {
  const groups = new Map();
  for (const it of DATA.items) {
    if (!/Smartfon|Planshet/.test(it.category)) continue;
    const cut = it.name.lastIndexOf(", "), color = it.name.slice(cut + 2);
    if (cut < 0 || !COLORS[color]) continue;
    const key = it.brand + "|" + it.name.slice(0, cut);
    it.color = color;
    if (groups.has(key)) groups.get(key).push(it); else groups.set(key, [it]);
  }
  for (const [key, g] of groups) {
    if (g.length < 2) continue;
    let n = 0; while (g.every((it) => it.code[n] && it.code[n] === g[0].code[n])) n++;
    const head = g[0].code.slice(0, g[0].code.lastIndexOf(" ", n)); // "Redmi 17 4/128 Bl" -> "Redmi 17 4/128"
    for (const it of g) { it.group = g; it.title = n && g[0].code.lastIndexOf(" ", n) > 0 ? head : key.slice(key.indexOf("|") + 1); }
  }
}
/** Har telefondan bitta rang qoladi: eng arzoni, narxi teng bo'lsa o'z rasmi bori. */
function oneEach(items) {
  const best = new Map(), score = (it) => [it.price == null ? Infinity : it.price, it.image_note ? 1 : 0];
  for (const it of items) {
    const key = it.group || it, b = best.get(key);
    if (!b) { best.set(key, it); continue; }
    const [p, n] = score(it), [bp, bn] = score(b);
    if (p < bp || (p === bp && n < bn)) best.set(key, it);
  }
  return [...best.values()];
}

// ---------- tan narx (faqat admin) ----------
// Foizlar bu ochiq faylda yo'q: bot admin tugmasi havolasining # qismida beradi va ular faqat shu qurilmada saqlanadi.
let own = null, ownOn = false; // har ochilganda yopiq turadi
function loadOwn() {
  try {
    own = JSON.parse(localStorage.getItem("azstore_own") || "null");
    if (own) own.b = Object.fromEntries(Object.entries(own.b).flatMap(([co, list]) => list.split("|").map((b) => [b, co]))); // bot {kompaniya: "brend|brend"} beradi
  } catch (e) { own = null; }
}
try {
  const m = /[#&]a=([\w-]+)/.exec(location.hash);
  if (m) {
    const bin = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
    localStorage.setItem("azstore_own", new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    history.replaceState(null, "", location.pathname + location.search + location.hash.replace(/([#&])a=[\w-]+&?/, "$1")); // havola nusxalansa, foizlar birga ketmasin
  }
} catch (e) { /* buzuq havola: eski kalit qoladi */ }
loadOwn();
// Do'kon tugmasi adminda siqilgan bo'lak beradi: ko'z tugmasi qoidasi va ⚙️ Parametrlar (admin.html shu oynaning o'zida ochadi)
(async () => {
  const m = /[#&]s=([\w-]+)/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search + location.hash.replace(/([#&])s=[\w-]+&?/, "$1"));
  const bytes = Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).text();
  const got = JSON.parse(text);
  localStorage.setItem("azstore_own", JSON.stringify(got.rule));
  if (got.hub) sessionStorage.setItem("azstore_set", text); // /admin havolasida faqat qoida bor
  loadOwn(); ownButtons();
})().catch(() => {});
/** Foyda ro'yxati (bot/db.py _own_margins) shu brendlar tovarlarining kodi tartibida keladi. */
function ownMargin(it) {
  if (!own.m || !own.m.b) return null;
  if (!own.map) {
    const v = own.m.v, codes = DATA.items.filter((i) => own.m.b.includes(i.brand)).map((i) => i.code).sort();
    own.map = new Map(v.length === codes.length ? codes.map((c, n) => [c, v[n]]) : []);
  }
  const v = own.map.get(it.code);
  return v && v !== " " ? v.charCodeAt(0) - 48 : null;
}
/** Mijoz narxidan tan narx: ustama bosqichi topiladi, keyin bonus ayriladi. */
function ownCost(it) {
  if (it.price == null) return null;
  const m = it.kind === "estimate" ? ownMargin(it) : null; // praysdagi sotuv narxi - tan narx, bo'lsa
  const brand = it.brand.toLowerCase(), co = own.b[brand] || it.brand, tiers = (m == null && own.t[co + " mayda"]) || own.t[it.brand] || own.t[co] || own.t["7Tech"], cents = (n) => Math.round(n * 100) / 100, off = (n) => Math.abs(n - Math.round(n));
  let lo = 0; const found = [];
  for (const [upto, pct] of tiers) {
    const c = cents((it.old || it.price) / (1 + pct / 100)); // chegirmada ustama eski narxdan hisoblangan
    if (c > lo && c <= upto) found.push(c);
    lo = upto;
  }
  if (!found.length) return null;
  // shortcut: bosqich chegarasida ikki javob chiqishi mumkin, butun songa yaqini olinadi; ikkalasi kasr bo'lsa "≈" qo'yiladi
  found.sort((a, b) => off(a) - off(b));
  const sure = found.length === 1 || (off(found[0]) < 0.02 && off(found[1]) >= 0.02);
  if (m != null) return { net: found[0] - m, sure };
  return { net: (found[0] - (it.old ? it.old - it.was : 0)) * (1 - (own.n[brand] ?? own.n[co] ?? 0) / 100), sure };
}
function ownLine(it) {
  const c = own && ownOn && ownCost(it);
  return c ? el("div", "own-line", "Skladda bor: " + (c.sure ? "" : "≈ ") + Math.round(c.net) + "/" + Math.round(it.price - c.net)) : null;
}
function ownButtons() {
  document.querySelectorAll(".own").forEach((b) => { b.hidden = !own; b.textContent = ownOn ? "🙈" : "👁"; b.setAttribute("aria-pressed", String(ownOn)); });
}
/** Kalit eskirgan yoki ilova bot tugmasidan ochilmagan: bot yangi tugmalarni o'zi beradi. */
function askKey() {
  const url = BOT + "?start=admin";
  toast("Botda START ni bosing va do'konni yangi tugmadan oching");
  setTimeout(() => inTelegram ? tg.openTelegramLink(url) : (location.href = url), 1500);
}
document.querySelectorAll(".own").forEach((b) => (b.onclick = () => {
  if (!ownOn && own.v !== DATA.rule) return askKey();
  ownOn = !ownOn;
  redraw();
}));

// ---------- filtr va setka ----------
// Bo'lim bo'lmagan ro'yxatlar: nomi, sharti, bo'sh bo'lsa chiqadigan matn
const LISTS = {
  "@sale": [T`Chegirmalar`, onSale, T`Hozir chegirma yo'q. Yangilari AZSTORE kanalida e'lon qilinadi`],
  "@stock": [T`Omborda bor`, (it) => !onOrder(it) && maxQty(it) > 0, T`Hozir omborda tovar yo'q`],
  "@fav": [T`Sevimlilar`, (it) => fav.includes(it.code), T`Hali sevimli tovar yo'q. Tovarni ochib, yuqoridagi yurakchani bosing`],
  "@seen": [T`Ko'rilganlar`, (it) => seen.includes(it.code), T`Hali tovar ochmadingiz`],
};
const inCat = (it) => !cat || (LISTS[cat] ? LISTS[cat][1](it) : it.category === cat);
const catName = () => !cat ? T`Hamma modellar` : LISTS[cat] ? LISTS[cat][0] : bare(T(cat)) + (sub ? ": " + T(sub) : "");
let sub = ""; // bo'lim ichidagi tur (kameralar, registratorlar, domofonlar); DATA.subs dagi tovarlarda bor
const find = (it) => norm(it.code + "|" + it.name + "|" + (it.uz || "")); // ruscha saytda o'zbekcha nomi bilan ham topiladi
let saleOnly = false; // bo'lim ichidagi "Chegirma" tugmasi
const atHome = () => cat === null && !norm($("q").value);
function applyFilter() {
  const q = norm($("q").value), brand = $("brand").value, sort = $("sort").value, home = atHome();
  const words = $("q").value.split(/\s+/).filter(Boolean).map(norm);
  $("home").hidden = $("intro").hidden = !home; $("foot").hidden = !home || !!(tg && tg.initData); // Telegram ichida kerak emas
  $("filters").hidden = home; $("brand-dd").open = false;
  fill($("brand-now"), brandLine(brand));
  $("logo").hidden = !home; $("title").classList.toggle("sr", home); // bosh sahifada nom o'rnida logotip
  $("title").textContent = home ? "AZSTORE" : cat === null ? T`Qidiruv` : catName();
  const sales = oneEach(DATA.items.filter((it) => inCat(it) && (!sub || it.sub === sub) && (!brand || it.brand === brand) && onSale(it))).length;
  $("list-send").hidden = !q && (cat === "@fav" || cat === "@seen"); // shaxsiy ro'yxat: do'stda u bo'sh chiqadi
  $("sale").hidden = cat === "@sale"; $("sale").setAttribute("aria-pressed", String(saleOnly)); $("sale-n").textContent = sales || "";
  list = home ? [] : oneEach(DATA.items.filter((it) =>
    (!saleOnly || onSale(it)) && inCat(it) && (!sub || it.sub === sub) && (!brand || it.brand === brand) &&
    (!q || norm(it.code).includes(q) || find(it).includes(q) || words.every((w) => find(it).includes(w)))));
  list.sort((a, b) => (a.price == null) - (b.price == null) || a.price - b.price); // oltin qoida: arzondan qimmatga, narxsizlar oxirida
  if (sort === "down") list.sort((a, b) => (b.price == null ? -1 : b.price) - (a.price == null ? -1 : a.price));
  else if (sort === "stock") list.sort((a, b) => (maxQty(b) > 0 && !onOrder(b)) - (maxQty(a) > 0 && !onOrder(a)));
  chips();
  fill($("grid"));
  shown = 0;
  $("count").textContent = T`${home ? models : list.length} ta model`;
  $("empty").hidden = home || list.length > 0;
  $("empty").textContent = saleOnly && !q ? T`Bu bo'limda hozir chegirma yo'q` : LISTS[cat] && !q && !brand ? LISTS[cat][2] : T`Hech narsa topilmadi`;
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
  const sub = subText(it); if (sub) price.append(el("div", "som", sub));
  if (it.old) price.prepend(oldPrice(it));
  body.append(el("div", "code", it.title || it.code), price, el("div", "stock", stockText(it)));
  if (it.group) {
    const row = el("div", "hues"); row.setAttribute("aria-label", T`${it.group.length} xil rang`);
    for (const v of it.group) { const i = el("i"); i.style.background = COLORS[v.color]; row.append(i); }
    body.append(row);
  }
  if (onSale(it)) { box.append(ribbon(it)); b.classList.add("sale"); }
  const mine = ownLine(it); if (mine) body.append(mine);
  b.append(box, body);
  if (fav.includes(it.code)) b.append(el("span", "fav", "♥"));
  b.onclick = () => openCard(it);
  return b;
}

// ---------- karta ----------
let slides = []; // galereyadagi har rasm qaysi tovarniki (telefonda har rang alohida tovar)
function openCard(it) {
  const gal = $("gal"), dots = $("dots"), all = it.group || [it];
  slides = []; const boxes = [];
  for (const v of all) for (const src of (v.images || []).length ? v.images : [null]) {
    const d = el("div"), p = picture(src, v.code); if (it.group) p.loading = "eager"; // rang bosilganda kutib turmasin
    d.append(p); boxes.push(d); slides.push(v);
  }
  fill(gal, boxes);
  fill(dots, slides.length > 1 && !(it.group && slides.length === all.length) ? slides.map(() => el("i")) : []);
  fill($("c-colors"), it.group ? it.group.map((v) => {
    const b = el("button"); b.item = v; b.style.background = COLORS[v.color];
    b.title = T(v.color); b.setAttribute("aria-label", T`Rangi: ${T(v.color)}`);
    b.onclick = () => { gal.scrollLeft = slides.indexOf(v) * gal.clientWidth; pick(v); };
    return b;
  }) : []);
  $("c-hue").hidden = $("c-colors").hidden = !it.group;
  $("c-specs").hidden = true;
  pick(it);
  show("card");
  gal.scrollLeft = slides.indexOf(it) * gal.clientWidth; markDot();
}
/** Kartada shu tovarni (telefonda: shu rangni) ko'rsatadi: kod, narx, izoh, savat. */
function pick(it) {
  current = it; qty = 1;
  seen = [it.code].concat(seen.filter((c) => c !== it.code)).slice(0, 30); localStorage.setItem("azstore_seen", JSON.stringify(seen));
  favButton();
  if (it.group) $("c-hue").textContent = T`Rangi: ${T(it.color)}`;
  for (const b of $("c-colors").children) b.setAttribute("aria-pressed", String(b.item === it));
  $("c-note").textContent = it.image_note ? "🖼 " + it.image_note : ""; $("c-note").hidden = !it.image_note;
  $("c-code").textContent = it.code;
  $("c-name").textContent = it.name || "";
  cardPrice();
  fill($("c-ribbon"), onSale(it) ? [ribbon(it)] : []);
  $("c-stock").textContent = stockText(it);
  const specs = $("c-specs"); fill(specs);
  for (const [k, v] of it.specs || []) { const tr = el("tr"); tr.append(el("td", null, k), el("td", null, v)); specs.append(tr); }
  $("c-specs-btn").hidden = !(it.specs || []).length;
  updQty();
}
const favButton = () => $("c-fav").setAttribute("aria-pressed", String(fav.includes(current.code)));
$("c-fav").onclick = () => {
  const on = !fav.includes(current.code);
  fav = on ? fav.concat(current.code) : fav.filter((c) => c !== current.code);
  localStorage.setItem("azstore_fav", JSON.stringify(fav));
  favButton(); redraw(); toast(on ? T`Sevimlilarga qo'shildi` : T`Sevimlilardan olindi`);
};
/** Telegramda chat tanlash oynasi; telefon brauzerida telefonning o'z ulashish oynasi (WhatsApp, SMS va h.k.). */
function share(link, text) {
  const url = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text);
  if (inTelegram && tg.openTelegramLink) tg.openTelegramLink(url);
  else if (navigator.share) navigator.share({ text, url: link }).catch(() => { /* mijoz oynani yopdi */ });
  else window.open(url, "_blank");
}
const shareItem = () => share(SITE + "#p=" + current.pid, current.name + " (" + current.code + ")" + (current.price == null ? "" : "\n" + priceText(current) + (current.kind === "estimate" ? " · " + T`taxminiy narx` : "")));
const shareShop = () => share(SITE, T`AZSTORE: maishiy texnika do'koni. Katalog, narxlar va buyurtma Telegramda.`);
/** Ochiq turgan ro'yxat (bo'lim, brend, chegirmalar yoki qidiruv). Havola: #c=<bo'lim>&b=<brend> yoki #q=<matn>. Eski bot havolalari (c_, q_, p_) ham ishlayveradi: bot/handlers/start.py. */
function shareList() {
  const q = $("q").value.trim(), b = layers.includes("brands") ? "" : $("brand").value;
  const arg = q ? "#q=" + encodeURIComponent(q).replace(/['()!*]/g, (x) => "%" + x.charCodeAt(0).toString(16)) : "#c=" + slug(cat || "all") + (b ? "&b=" + slug(b) : "") + (sub ? "&t=" + slug(sub) : "");
  share(SITE + arg, "AZSTORE: " + (q ? "«" + q + "»" : catName() + (b ? " · " + T(b) : "")) + " · " + T`${list.length} ta model`);
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, ""); // bot/db.py dagi slug bilan bir xil
$("c-share").onclick = $("c-send").onclick = shareItem;
$("shop-send").onclick = shareShop;
$("list-send").onclick = $("b-send").onclick = $("t-send").onclick = shareList;
function cardPrice() {
  $("c-price").textContent = priceText(current);
  const sub = subText(current); if (sub) $("c-price").append(el("div", "som", sub));
  const mine = ownLine(current); if (mine) $("c-price").append(mine);
  if (current.old) $("c-price").prepend(oldPrice(current));
  const deal = [];
  if (current.old) deal.push(el("div", null, (onSale(current) ? "🔥 " : T`🎄 Yangi yil narxi` + ": ") + T`${money(current.old - current.price)} tejaysiz` + (current.until ? " · " + T`${current.until.slice(8) + "." + current.until.slice(5, 7)} gacha` : "")));
  fill($("c-deal"), deal); $("c-deal").hidden = !deal.length;
}
function curButtons() {
  document.querySelectorAll(".cur:not(.lang)").forEach((b) => {
    b.hidden = !DATA.usd_rate; b.setAttribute("aria-pressed", String(inSom()));
    b.setAttribute("aria-label", inSom() ? T`Asosiy narx: so'm. Almashtirish` : T`Asosiy narx: raqam. Almashtirish`);
  });
}
document.querySelectorAll(".cur:not(.lang)").forEach((b) => (b.onclick = () => {
  numFirst = !numFirst; localStorage.setItem("azstore_num", numFirst ? "1" : "0");
  redraw();
}));
function redraw() {
  const y = window.scrollY, n = shown;
  curButtons(); ownButtons(); deals(); applyFilter(); while (shown < n && shown < list.length) more();
  window.scrollTo(0, y); // ro'yxatda turgan joyi yo'qolmasin
  if (current) cardPrice();
  save();
}
function markDot() {
  const g = $("gal"), i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth));
  [...$("dots").children].forEach((d, j) => d.classList.toggle("on", j === i));
  return slides[i];
}
$("gal").addEventListener("scroll", () => {
  const it = markDot();
  if (it && it !== current && !$("card").hidden) pick(it); // surib boshqa rangga o'tildi: narxi ham almashadi
});
// ---------- rasm to'liq ekranda: oq fon, narxsiz, yaqinlashtirib ko'rish ----------
const PH = { i: 0, s: 1, x: 0, y: 0, pts: new Map(), move: 0, tap: 0, timer: 0 };
const swipes = (on) => { if (inTelegram && tg.isVersionAtLeast && tg.isVersionAtLeast("7.7")) tg[on ? "enableVerticalSwipes" : "disableVerticalSwipes"](); }; // pastga surganda ilova yopilib ketmasin
function photoFit() {
  const g = $("p-stage"), mx = (PH.s - 1) * g.clientWidth / 2, my = (PH.s - 1) * g.clientHeight / 2;
  PH.x = Math.max(-mx, Math.min(mx, PH.x)); PH.y = Math.max(-my, Math.min(my, PH.y));
  if (g.firstChild) g.firstChild.style.transform = `translate(${PH.x}px, ${PH.y}px) scale(${PH.s})`;
}
/** Barmoq (yoki sichqoncha) ostidagi nuqta joyida qolib, rasm s martaga kattalashadi. */
function photoZoom(s, cx, cy) {
  s = Math.max(1, Math.min(6, s));
  const g = $("p-stage"), k = s / PH.s, x = cx - g.clientWidth / 2, y = cy - g.clientHeight / 2;
  PH.x = x - (x - PH.x) * k; PH.y = y - (y - PH.y) * k; PH.s = s; photoFit();
}
function photoButtons(on) {
  clearTimeout(PH.timer); $("photo").classList.toggle("clean", !on);
  if (on) PH.timer = setTimeout(() => $("photo").classList.add("clean"), 2500);
}
function photoGo(i) {
  if (i < 0 || i >= slides.length) return;
  const g = $("gal"), src = g.children[i].firstChild.src;
  PH.i = i; PH.s = 1; PH.x = PH.y = 0;
  const p = picture(src, slides[i].code); p.loading = "eager"; p.draggable = false; fill($("p-stage"), [p]);
  $("p-prev").hidden = i === 0; $("p-next").hidden = i === slides.length - 1;
  g.scrollLeft = i * g.clientWidth; // ortga qaytganda kartada ham shu rasm turadi
}
function openPhoto() {
  const g = $("gal"), i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth));
  PH.pts.clear(); PH.tap = 0; show("photo"); photoGo(i); photoButtons(true); swipes(false);
}
$("gal").onclick = $("c-zoom").onclick = openPhoto;
$("p-prev").onclick = () => { photoGo(PH.i - 1); photoButtons(true); };
$("p-next").onclick = () => { photoGo(PH.i + 1); photoButtons(true); };
(function photoTouch(g) {
  const mid = () => { const p = [...PH.pts.values()]; return p.length < 2 ? { ...p[0], d: 0 } : { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; };
  let x0 = 0;
  g.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    g.setPointerCapture(e.pointerId);
    if (!PH.pts.size) { PH.move = 0; x0 = e.clientX; } else { PH.move = 99; x0 = NaN; } // ikkinchi barmoq: bosish ham, varaqlash ham emas
    PH.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  g.addEventListener("pointermove", (e) => {
    if (!PH.pts.has(e.pointerId)) return;
    const a = mid(); PH.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = mid();
    PH.move += Math.hypot(b.x - a.x, b.y - a.y);
    if (a.d && b.d) photoZoom(PH.s * b.d / a.d, b.x, b.y);
    if (PH.s > 1) { PH.x += b.x - a.x; PH.y += b.y - a.y; x0 = NaN; photoFit(); } // kattalashganda surish keyingi rasmga o'tkazmaydi
  });
  const up = (e) => {
    if (!PH.pts.delete(e.pointerId) || PH.pts.size || e.type === "pointercancel") return;
    const dx = e.clientX - x0;
    if (PH.move > 8) { if (Math.abs(dx) > 50) photoGo(PH.i + (dx < 0 ? 1 : -1)); return; }
    if (e.timeStamp - PH.tap < 300) { PH.tap = 0; photoButtons(false); return photoZoom(PH.s > 1 ? 1 : 2.5, e.clientX, e.clientY); }
    PH.tap = e.timeStamp; photoButtons($("photo").classList.contains("clean"));
  };
  g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
  g.addEventListener("wheel", (e) => { e.preventDefault(); photoZoom(PH.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });
})($("p-stage"));
$("c-specs-btn").onclick = () => { $("c-specs").hidden = !$("c-specs").hidden; };
function updQty() {
  const m = maxQty(current) - (cart[current.code] || 0);
  qty = Math.max(1, Math.min(qty, Math.max(1, m)));
  $("c-qty").textContent = qty;
  const none = maxQty(current) <= 0;
  $("c-add").disabled = none ? !canSend() : m <= 0;
  $("c-minus").parentNode.hidden = !!swapFor; // soni buyurtmadagidek qoladi
  if (swapFor) { $("c-add").disabled = none || current === swapFor.it; $("c-add").textContent = none ? T`❌ Tugagan` : T`✅ Shuni tanlash`; return; }
  $("c-add").textContent = none ? (canSend() ? T`🔔 Kelganda xabar ber` : current.kind === "soon" || current.kind === "wait" ? SOON : T`❌ Tugagan`) : m <= 0 ? T`Savatda maksimum` : T`🛒 Savatga`;
}
$("c-minus").onclick = () => { qty--; updQty(); };
$("c-plus").onclick = () => { qty++; updQty(); };
$("c-add").onclick = () => {
  if (swapFor) return canSend() ? tg.sendData(JSON.stringify({ v: 1, l: LANG, swap: [swapFor.id, swapFor.it.code, current.code] })) : toast(T`Botdagi "🛍 Do'konni ochish" tugmasidan oching`);
  if (maxQty(current) <= 0) return tg.sendData(JSON.stringify({ v: 1, l: LANG, notify: current.code })); // ilova yopiladi, bot "xabar beramiz" deb yozadi
  if (!cart[current.code] && Object.keys(cart).length >= MAX_LINES) return toast(T`Bitta buyurtmada ko'pi bilan ${MAX_LINES} xil tovar`);
  cart[current.code] = Math.min(maxQty(current), (cart[current.code] || 0) + qty);
  hide(); $("dock-list").scrollTop = 0; toast(T`Savatga qo'shildi ✅`); // ro'yxatga qaytadi: pastdagi savatda yangi tovar ko'rinadi
  if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
};

// ---------- savat ----------
function save() {
  for (const c of Object.keys(cart)) if (!byCode.has(c) || !(cart[c] > 0)) delete cart[c];
  localStorage.setItem(CART, JSON.stringify(cart));
  renderDock();
  $("back").hidden = atHome();
  if (!inTelegram) return browserBack();
  if (layers.length || !$("drawer").hidden || !atHome()) tg.BackButton.show(); else tg.BackButton.hide(); // telefonning "orqaga" tugmasi ham shunga ulanadi
}
/** Oddiy brauzerda telefon yoki brauzerning "orqaga" tugmasi ham bitta oynaga qaytaradi, saytdan chiqarib yubormaydi: ichkarida doim bitta qo'shimcha tarix yozuvi turadi. */
const inside = () => layers.length > 0 || !$("drawer").hidden || !atHome();
let leaving = false;
function browserBack() {
  if (leaving) return;
  const extra = !!(history.state && history.state.az);
  if (inside() && !extra) history.pushState({ az: 1 }, "");
  else if (!inside() && extra) { leaving = true; history.back(); }
}
history.scrollRestoration = "manual"; // joyini o'zimiz tiklaymiz, brauzer tepaga surib yubormasin
if (!inTelegram) window.addEventListener("popstate", () => {
  if (leaving) { leaving = false; return browserBack(); }
  if (DATA && inside()) hide();
});
/** Savat jami: haqiqiy narx, taxminiy qism va narxi so'raladigan tovarlar alohida. */
function totals() {
  const t = { kinds: 0, pcs: 0, real: 0, est: 0, req: 0 };
  for (const [code, q] of Object.entries(cart)) {
    const it = byCode.get(code); if (!it) continue;
    t.kinds++; t.pcs += q;
    if (it.kind === "request" || it.price == null) t.req++;
    else if (it.kind === "estimate") t.est += it.price * q; else t.real += it.price * q;
  }
  return t;
}
function sumText(t) {
  const sum = t.real + t.est;
  return [T`${t.kinds} tur`, T`${t.pcs} dona`, sum ? both(sum) + (t.req ? T` + so'rov` : "") : T`narxi so'rov bo'yicha`].join(" · ");
}
// Savat qatori: pastki panelda ham, to'liq savatda ham bir xil
function cartLine(code) {
  const it = byCode.get(code), q = cart[code];
  const line = el("div", "line"), pic = el("button", "thumb"), info = el("div", "info"), qb = el("div", "qty");
  pic.append(picture(it.images && it.images[0], it.code)); pic.onclick = () => openCard(it);
  const all = it.price == null ? it : Object.assign({}, it, { price: it.price * q }); // qatorda soniga ko'paytirilgan summa
  info.append(el("div", "nm", it.name || it.code), el("div", "stock", it.code), el("div", "pr", priceText(all)));
  const sub = subText(all); if (sub) info.append(el("div", "stock", sub));
  const set = (n) => { if (n > 0) cart[code] = n; else delete cart[code]; save(); renderCart(); };
  const minus = el("button", null, q > 1 ? "−" : "🗑"), plus = el("button", null, "+");
  minus.setAttribute("aria-label", q > 1 ? T`Kamaytirish` : T`O'chirish`); plus.setAttribute("aria-label", T`Ko'paytirish`);
  minus.onclick = () => set(q - 1);
  plus.onclick = () => q < maxQty(it) ? set(q + 1) : toast(T`Ko'pi bilan ${maxQty(it)} dona`);
  qb.append(minus, el("span", null, String(q)), plus);
  line.append(pic, info, qb);
  return line;
}
const codes = () => Object.keys(cart).reverse(); // oxirgi qo'shilgani tepada
let folded = false, typing = false;
function renderDock() {
  const t = totals(), box = $("dock-list"), y = box.scrollTop;
  $("dock").hidden = !t.kinds || !!swapFor;
  $("dock-n").textContent = t.pcs ? T`${t.pcs} dona` : "";
  fill(box, codes().map(cartLine));
  box.hidden = folded || typing; box.scrollTop = y;
  $("dock-fold").textContent = folded ? T`Ro'yxat ▴` : T`Yig'ish ▾`;
  $("dock-fold").setAttribute("aria-expanded", String(!folded));
  document.querySelectorAll(".sum").forEach((e) => { e.textContent = t.kinds ? sumText(t) : ""; });
  document.documentElement.style.setProperty("--dock", (!$("dock").hidden ? $("dock").offsetHeight : 0) + "px"); // oxirgi kartalar panel ostida qolmasin
}
$("dock-fold").onclick = () => { folded = !folded; renderDock(); };
function renderCart() {
  fill($("cart-list"), codes().map(cartLine));
  const tot = $("cart-total"), t = totals(), empty = !t.kinds; fill(tot);
  if (empty) tot.append(el("div", "hint", T`Savat bo'sh`));
  if (t.real) tot.append(el("div", null, T`Jami: ${both(t.real)}`));
  if (t.est) tot.append(el("div", null, T`Taxminiy qism: ${both(t.est)}`));
  if (t.req) tot.append(el("div", null, T`Narxi so'rov bo'yicha: ${t.req} ta tovar`));
  if (!empty) tot.append(el("div", "hint", T`Yetkazib berish narxi avtomatik hisoblanadi.`));
  $("checkout").disabled = empty;
  $("cart-note").textContent = inTelegram ? "" : T`Buyurtma Telegram'da qabul qilinadi. Tugma @azstore_uz_bot ni ochadi, u yerda "🛍 Do'konni ochish" ni bosing.`;
}
$("checkout").onclick = $("dock-go").onclick = () => {
  const lines = Object.entries(cart).filter(([c, q]) => byCode.has(c) && q > 0).slice(0, MAX_LINES);
  if (!inTelegram) { // oddiy brauzer: bitta tovar bo'lsa botda o'sha tovar ochiladi
    window.open(BOT + (lines.length === 1 ? "?start=p_" + byCode.get(lines[0][0]).pid : ""), "_blank");
    return;
  }
  openOrder();
};

// ---------- buyurtma shakli ----------
const canSend = () => inTelegram && typeof tg.sendData === "function";
let geo = null; // [lat, lon]
const form = $("order-form");
function openOrder() {
  let me = {}; if (!forClient) try { me = JSON.parse(localStorage.getItem("azstore_me")) || {}; } catch (e) { /* birinchi buyurtma */ }
  for (const k of ["n", "p", "a", "f"]) if (!form.elements[k].value && me[k]) form.elements[k].value = me[k];
  if (me.d && !form.elements.d.value) form.elements.d.value = me.d;
  if (!form.elements.d.value) form.elements.d.value = "eshik";
  formParts(); show("order");
}
function formParts() {
  const how = form.elements.d.value;
  $("f-where").hidden = how === "olib"; $("f-floor").hidden = how !== "kop";
  $("f-info").textContent = how === "olib" ? T`Do'kondan olib ketasiz, yetkazib berish haqi yo'q.`
    : how === "eshik" ? T`Yetkazib berish 30 000 so'mdan. Aniq narxi avtomatik hisoblanadi va Telegram'ga xabar bo'lib keladi.`
    : T`Yetkazib berish 30 000 so'mdan. Aniq narxi avtomatik hisoblanadi va Telegram'ga xabar bo'lib keladi, uy ichigacha olib kirish alohida qo'shiladi.`;
}
form.addEventListener("change", formParts);
form.addEventListener("input", (e) => { if ($("e-" + e.target.name)) formError(e.target.name, ""); }); // yozila boshlasa xato yozuvi ketadi
function setGeo(p) {
  geo = p; $("f-geo").textContent = p ? T`✅ Joylashuv olindi` : T`📍 Turgan joyimni yuborish`; $("f-geo").disabled = false;
  if (!p) formError("a", T`Joylashuvni olib bo'lmadi. Manzilni yozing`);
  else formError("a", "");
}
function browserGeo() {
  if (!navigator.geolocation) return setGeo(null);
  navigator.geolocation.getCurrentPosition((r) => setGeo([r.coords.latitude, r.coords.longitude]), () => setGeo(null), { enableHighAccuracy: true, timeout: 15000 });
}
$("f-geo").onclick = () => {
  $("f-geo").textContent = T`⏳ Aniqlanmoqda…`; $("f-geo").disabled = true;
  const L = tg && tg.isVersionAtLeast && tg.isVersionAtLeast("8.0") && tg.LocationManager;
  if (!L) return browserGeo();
  const ask = () => L.isLocationAvailable ? L.getLocation((r) => r ? setGeo([r.latitude, r.longitude]) : setGeo(null)) : browserGeo();
  try { if (L.isInited) ask(); else L.init(ask); } catch (e) { browserGeo(); }
};
function formError(k, text) {
  const e = $("e-" + k); e.textContent = text; e.hidden = !text;
  form.elements[k].setAttribute("aria-invalid", String(!!text));
  return !!text;
}
form.onsubmit = (ev) => {
  ev.preventDefault();
  const v = (k) => form.elements[k].value.trim(), how = v("d"), digits = v("p").replace(/\D/g, ""), floor = Number(v("f"));
  const bad = [["n", v("n").length < 2 ? T`Ismingizni yozing` : ""],
    ["p", digits.length === 9 || (digits.length === 12 && digits.startsWith("998")) ? "" : T`Raqamni to'liq yozing: 90 123 45 67`],
    ["u", forClient && v("u") && !/^@?\w{5,32}$/.test(v("u")) ? "Username xato. Masalan: @ali_valiyev" : ""],
    ["a", how !== "olib" && !geo && v("a").length < 3 ? T`Manzilni yozing yoki joylashuvni yuboring` : ""],
    ["f", how === "kop" && !(Number.isInteger(floor) && floor >= 1 && floor <= 60) ? T`Qavatni yozing` : ""]].filter(([k, t]) => formError(k, t));
  if (bad.length) return form.elements[bad[0][0]].focus();
  const lines = Object.entries(cart).filter(([c, q]) => byCode.has(c) && q > 0).slice(0, MAX_LINES);
  const o = { n: v("n"), p: v("p"), d: how, c: v("c") };
  if (forClient) o.u = v("u");
  if (how !== "olib") { o.a = v("a"); if (geo) o.g = geo.map((x) => Math.round(x * 1e6) / 1e6); }
  if (how === "kop") o.f = floor;
  const payload = JSON.stringify({ v: 1, l: LANG, cart: lines, o, ...(forClient && { m: 1 }) });
  if (!canSend()) return toast(T`Botdagi "🛍 Do'konni ochish" tugmasidan oching`);
  if (new Blob([payload]).size > 4096) return toast(T`Savat juda katta: bir nechta tovarni olib tashlang`);
  if (!forClient) localStorage.setItem("azstore_me", JSON.stringify({ n: o.n, p: o.p, d: how, a: v("a"), f: v("f") }));
  cart = {}; save();
  tg.sendData(payload); // ilova yopiladi, buyurtma raqami va dostavka narxi bot xabari bo'lib keladi
};

if (forClient) { // faqat admin ko'radi, shuning uchun o'zbekcha
  $("swap").hidden = false; $("swap-b").hidden = true; $("swap-t").textContent = "👤 Mijoz nomidan buyurtma";
  $("f-title").textContent = "👤 Mijoz nomidan buyurtma"; $("f-user").hidden = false;
  form.elements.n.previousSibling.textContent = "Mijozning ismi"; form.elements.p.previousSibling.textContent = "Mijozning telefon raqami";
  $("f-geo").hidden = true; // admin o'z turgan joyini mijozniki qilib yubormasin
  $("f-geo").nextElementSibling.textContent = "Lokatsiya keyin botda biriktiriladi: mijoz tashlagan lokatsiyani botga pereslat qiling.";
}

// ---------- buyurtmalarim ----------
/** Botdan kelgan holat va dostavka qatori (bot/texts.py ORDER_STATUS, order_delivery): har doim o'zbekcha keladi. */
const botText = (s) => !ru ? s : RU[s] || s.replace("Dostavka:", "Доставка:").replace(", aniq narxni menejer tasdiqlaydi", ", точную цену подтвердит менеджер").replace("so'm", "сум");
function openOrders() {
  closeMenu();
  const rows = saved("azstore_orders");
  fill($("o-list"), rows.length ? rows.map(([id, day, status, total, dlv, items, open]) => {
    const box = el("div", "ord"), head = el("div", "ord-top");
    head.append(el("b", null, "№" + id), el("span", "stock", day.split("-").reverse().join(".")), el("span", "ord-st", botText(status)));
    box.append(head);
    for (const [code, q] of items) { const it = byCode.get(code); box.append(el("div", "ord-it", (it && it.name || code) + " × " + q)); }
    box.append(el("div", "price", total ? both(total) : T`Narxi tasdiqlanmoqda`), el("div", "stock", botText(dlv)));
    if (open && canSend()) {
      const b = el("button", "ghost", T`✏️ O'zgartirish`); b.onclick = () => tg.sendData(JSON.stringify({ v: 1, l: LANG, order: id })); box.append(b);
    }
    return box;
  }) : [el("p", "hint center", inTelegram ? T`Hali buyurtma bermagansiz` : T`Buyurtmalaringiz Telegram botdagi "🛍 Do'konni ochish" orqali ko'rinadi`)]);
  show("orders");
}

// ---------- oynalar ----------
const layers = []; // ustma-ust ochilgan oynalar, oxirgisi eng tepada
function show(id) {
  if (layers.includes(id)) layers.splice(layers.indexOf(id), 1);
  layers.push(id);
  layers.forEach((x, i) => { $(x).style.zIndex = 10 + i; });
  $(id).hidden = false; $(id).scrollTop = 0; document.body.style.overflow = "hidden"; save();
}
/** Bitta qatlam orqaga: menyu -> oyna -> qidiruv -> bo'lim -> bosh sahifa. */
function hide() {
  if (!$("drawer").hidden) return closeMenu();
  if (!layers.length) {
    if (cat !== null && norm($("q").value)) { $("q").value = ""; applyFilter(); return save(); }
    return subs().length ? askSub() : hasBrands() ? goCat(cat) : goHome(); // ro'yxat -> turlar -> brendlar -> bo'limlar
  }
  const id = layers.pop();
  $(id).hidden = true;
  if (id === "photo") { clearTimeout(PH.timer); swipes(true); }
  if (id === "brands") { document.body.style.overflow = ""; return goHome(); } // brendlardan bo'limlarga qaytadi
  if (id === "types") { document.body.style.overflow = ""; return hasBrands() ? goCat(cat) : goHome(); }
  if (!layers.length) document.body.style.overflow = "";
  else if (layers[layers.length - 1] === "cart") renderCart();
  save();
}
$("back").onclick = hide;
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = hide));
const openCart = () => { renderCart(); show("cart"); };
$("dock-open").onclick = openCart;
let toastT;
function toast(t) { const e = $("toast"); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), 1800); }

// ---------- ishga tushish ----------
// Ko'p so'raladigan bo'limlar tepada; ro'yxatda yo'qlari alifbo bo'yicha keyin, "Boshqalar" oxirida.
const ORDER = ["Muzlatkich", "Kir yuvish", "Konditsioner", "Televizor", "Changyutgich", "Gaz plita", "Varochnaya", "Vityajka",
  "Duxovka", "Mikroto", "Idish yuvish", "Muzlatgich", "Kuller", "Quritgich", "Suv isitgich", "Smartfon", "Planshet", "Kofe", "Kichik"];
const rank = (c) => { const i = ORDER.findIndex((o) => c.includes(o)); return c.includes("Boshqalar") ? 99 : i < 0 ? 50 : i; };
const bare = (c) => c.replace(/^[^A-Za-zА-Яа-яЁё]+/, ""); // "🧊 Muzlatkichlar" -> "Muzlatkichlar"
function catRow(emoji, label, n, val, pic) {
  const b = el("button", "cat"), ico = el("div", "ico", pic ? null : emoji), txt = el("div", "txt", label);
  if (pic) { const img = el("img"); img.src = pic; img.alt = ""; img.onerror = () => { ico.textContent = emoji; }; ico.append(img); }
  if (n != null) txt.append(el("div", "som", T`${n} ta model`));
  b.append(ico, txt, el("span", "arr", "›"));
  b.onclick = () => goCat(val);
  if (val === cat) b.setAttribute("aria-current", "true");
  return b;
}
function catRows() {
  const n = {};
  for (const it of oneEach(DATA.items)) n[it.category] = (n[it.category] || 0) + 1;
  return sorted()
    .map((c) => catRow(c.split(" ")[0], bare(T(c)), n[c], c, "cats/" + c.toLowerCase().replace(/[^a-z]/g, "") + ".webp"))
    .concat(catRow("🛒", T`Hamma modellar`, models, ""));
}
const sorted = () => DATA.categories.slice().sort((a, b) => rank(a) - rank(b) || bare(T(a)).localeCompare(bare(T(b))));
// Tepadagi uzunasiga qator: yon menyudagi bo'limlarning o'zi
function chips() {
  const box = $("chips");
  if (!box.firstChild) fill(box, [[T`🏠 Bosh sahifa`, null], [T`🔥 Chegirmalar`, "@sale"], [T`Hammasi`, ""]].concat(sorted().map((c) => [T(c), c])).map(([label, val]) => {
    const b = el("button", "chip", label); b.val = val; b.onclick = () => goCat(val); return b;
  }));
  for (const b of box.children) {
    const on = b.val === cat && !(cat === null && !atHome()); // bosh sahifadan qidirilsa hech qaysi bo'lim tanlanmagan
    b.setAttribute("aria-pressed", String(on));
    if (on) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;
  }
}
let homeY = 0; // bosh sahifada to'xtagan joyi
function goHome() { goCat(null); window.scrollTo(0, homeY); }
/** Bo'limga kirganda brend so'raladimi (ro'yxatda "Barcha brendlar" ham bor, shuning uchun > 2). */
const hasBrands = () => cat !== null && !["@fav", "@seen", "@sale"].includes(cat) && $("brand").options.length > 2;
function goCat(val) {
  if (atHome()) homeY = window.scrollY;
  cat = val; sub = ""; saleOnly = false; $("q").value = ""; $("sort").value = "up"; closeMenu(); window.scrollTo(0, 0);
  const found = brandOptions(); applyFilter();
  if (hasBrands()) askBrand(found); else if (subs().length) askSub(); else save();
}
/** Bo'limdagi brendlar (modeli ko'pi tepada); tepadagi ro'yxat ham shular bilan to'ladi. */
function brandOptions() {
  const m = new Map();
  for (const it of oneEach(DATA.items.filter(inCat))) if (it.brand) {
    const b = m.get(it.brand) || { name: it.brand, n: 0 };
    b.n++;
    m.set(it.brand, b);
  }
  const found = [...m.values()].sort((a, b) => (a.name === "Lyuks kopiya") - (b.name === "Lyuks kopiya") || b.n - a.n || a.name.localeCompare(b.name));
  fill($("brand"), [{ name: "" }].concat(found).map((b) => { const o = el("option", null, b.name ? T(b.name) : T`Barcha brendlar`); o.value = b.name; return o; }));
  return found;
}
function pickBrand(val) { layers.pop(); $("brands").hidden = true; document.body.style.overflow = ""; setBrand(val); }
function setBrand(val) { $("brand").value = val; sub = ""; applyFilter(); if (subs().length) askSub(); else save(); }
/** Tanlangan bo'lim va brenddagi turlar, praysdagi tartibda (DATA.sub_order); bittasi bo'lsa so'ralmaydi. */
function subs() {
  if (!cat || LISTS[cat]) return [];
  const m = new Map(), brand = $("brand").value;
  for (const it of DATA.items) if (it.sub && it.category === cat && (!brand || it.brand === brand)) { const s = m.get(it.sub) || { name: it.sub, n: 0, pics: [] }; s.n++; s.pics.push((it.images || [])[0]); m.set(it.sub, s); }
  for (const s of m.values()) s.pic = s.pics[s.n >> 1]; // o'rtadagi model: ro'yxat boshida ko'pincha kronshteyn turadi
  return m.size > 1 ? [...m.values()].sort((a, b) => DATA.sub_order.indexOf(a.name) - DATA.sub_order.indexOf(b.name)) : [];
}
function askSub() {
  const all = subs(), brand = $("brand").value;
  const row = (s, label, val) => {
    const r = el("button", "brand"), logo = el("div", "logo"); logo.append(s.pic ? picture(s.pic, "") : "📹");
    r.append(logo, el("b", null, label), el("small", "hint", T`${s.n} ta model`));
    r.onclick = () => { layers.pop(); $("types").hidden = true; document.body.style.overflow = ""; sub = val; applyFilter(); save(); };
    return r;
  };
  sub = ""; applyFilter();
  $("t-cat").textContent = catName() + (brand ? " · " + T(brand) : "");
  fill($("t-list"), all.map((s) => row(s, T(s.name), s.name)).concat(row({ n: all.reduce((n, s) => n + s.n, 0) }, T`Hammasi`, "")));
  show("types");
}
/** Brend logosi; rasmi yo'q brendda nomi yoziladi. */
function brandLogo(val) {
  const logo = el("div", "logo", val ? null : "🛍");
  if (val) { const im = el("img"); im.src = "brands/" + val.toLowerCase().replace(/^aux$/, "aux_") + ".webp"; im.alt = ""; im.onerror = () => { logo.textContent = T(val); }; logo.append(im); }
  return logo;
}
const brandLine = (val) => [brandLogo(val), el("span", null, val ? T(val) : T`Barcha brendlar`)];
$("brand-dd").ontoggle = () => {
  if ($("brand-dd").open) fill($("brand-rows"), [...$("brand").options].map((o) => {
    const b = el("button"); b.append(...brandLine(o.value)); b.setAttribute("aria-pressed", String(o.value === $("brand").value));
    b.onclick = () => setBrand(o.value);
    return b;
  }));
};
document.addEventListener("click", (e) => { if (!$("brand-dd").contains(e.target)) $("brand-dd").open = false; });
function askBrand(found) {
  const row = (b, label, val) => {
    const r = el("button", "brand");
    r.append(brandLogo(val), el("b", null, label), el("small", "hint", T`${b.n} ta model`));
    r.onclick = () => pickBrand(val);
    return r;
  };
  $("b-cat").textContent = swapFor ? T`${swapFor.it.code} o'rniga: brendni tanlang` : catName();
  fill($("b-list"), [row({ n: list.length }, T`Barcha brendlar`, "")].concat(found.map((b) => row(b, T(b.name), b.name))));
  show("brands");
}
function openMenu() { fill($("menu"), [catRow("🏠", T`Bosh sahifa`, null, null), catRow("🔥", T`Chegirmalar`, DATA.items.filter(onSale).length, "@sale")].concat(catRows(), menuLinks())); $("shade").hidden = false; $("drawer").hidden = false; document.body.style.overflow = "hidden"; save(); $("menu-close").focus(); }
function menuLinks() {
  const row = (icon, label, go) => { const b = el("button", "cat"); b.append(el("div", "ico", icon), el("div", "txt", label), el("span", "arr", "›")); b.onclick = go; return b; };
  const link = (url) => () => { if (inTelegram && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank"); };
  return [el("div", "label", T`Yana`), row("📦", T`Buyurtmalarim`, openOrders), row("❤️", T`Sevimlilar`, () => goCat("@fav")), row("📤", T`Do'konni do'stlarga yuborish`, shareShop),
    row("📣", T`AZSTORE kanali va aloqa`, link("https://t.me/azstoreuz"))]
    .concat(own ? row("⚙️", "Parametrlar", () => { if (sessionStorage.getItem("azstore_set")) location.href = "admin.html#hub"; else askKey(); }) : []); // faqat admin qurilmasida
}
function closeMenu() {
  if ($("drawer").hidden) return;
  $("shade").hidden = true; $("drawer").hidden = true; document.body.style.overflow = ""; $("menu-btn").focus(); save();
}
document.querySelectorAll(".lang").forEach((b) => {
  b.setAttribute("aria-pressed", String(ru));
  b.onclick = () => { localStorage.setItem("azstore_lang", ru ? "uz" : "ru"); location.reload(); };
});
document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => goCat(b.dataset.go)));
$("menu-btn").onclick = openMenu;
$("menu-close").onclick = closeMenu;
$("shade").onclick = closeMenu;
window.addEventListener("keydown", (e) => { 
  if (layers[layers.length - 1] === "photo") {
    if (e.key === "Escape") return hide();
    if (e.key === "ArrowLeft") return photoGo(PH.i - 1);
    if (e.key === "ArrowRight") return photoGo(PH.i + 1);
  }
  if (e.key === "Escape") closeMenu();
});
function setup() {
  fill($("home"), catRows());
  const h = new Date().getHours();
  $("hello").textContent = h < 5 ? T`Xayrli tun` : h < 11 ? T`Xayrli tong` : h < 18 ? T`Xayrli kun` : T`Xayrli kech`;
  $("stat").textContent = T`${models} ta model` + " · " + T`${DATA.brands.length} ta brend`;
  const day = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), end = DATA.sale_until;
  $("ny").hidden = !(end >= day);
  if (end) $("ny-sub").textContent = T`Narxlar tushdi` + " · " + T`${end.slice(8) + "." + end.slice(5, 7)} gacha`;
  deals();
  brandOptions();
}
/** Bosh sahifadagi chegirma bo'limi: eng katta chegirma oldinda. */
function deals() {
  const cut = DATA.items.filter(onSale).sort((a, b) => salePct(b) - salePct(a));
  $("deals").hidden = !cut.length;
  $("deals-sub").textContent = cut.length ? T`${cut.length} ta tovar · −${salePct(cut[0])}% gacha` : "";
  fill($("deals-row"), cut.slice(0, 12).map(tile));
}
$("sale").onclick = () => { saleOnly = !saleOnly; applyFilter(); };
if (tg) {
  tg.ready(); tg.expand();
  try { tg.setHeaderColor("#04369a"); tg.setBackgroundColor("#f1f5fc"); } catch (e) { /* eski Telegram: o'z rangida qoladi */ }
  tg.BackButton.onClick(hide);
}
// Kompyuterda bo'limlar qatori: g'ildirak bilan va ushlab tortib gorizontal surish.
(function chipScroll(box) {
  box.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && box.scrollWidth > box.clientWidth) { box.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  let x0 = null, s0 = 0, moved = false;
  box.addEventListener("mousedown", (e) => { x0 = e.clientX; s0 = box.scrollLeft; moved = false; });
  window.addEventListener("mousemove", (e) => {
    if (x0 === null) return;
    if (Math.abs(e.clientX - x0) > 4) moved = true;
    box.scrollLeft = s0 - (e.clientX - x0);
  });
  window.addEventListener("mouseup", () => { x0 = null; });
  box.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true); // tortishdan keyin chip bosilmasin
})($("chips"));
let qT;
// Klaviatura ochilganda ekran tor: savat ro'yxati vaqtincha yig'iladi, tugma qoladi
$("q").onfocus = () => { typing = true; renderDock(); };
$("q").onblur = () => { typing = false; renderDock(); };
$("q").addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(() => { applyFilter(); save(); }, 200); });
$("sort").onchange = applyFilter;
new IntersectionObserver((e) => { if (e[0].isIntersecting && shown < list.length) more(); }, { rootMargin: "600px" }).observe($("more"));

// Xato yashirilmasin: console'ga va ekranga qisqa sababi bilan chiqadi. Yuklash va chizish xatolari alohida.
function showError(where, e) {
  console.error("[AZSTORE] " + where + ":", e);
  $("count").textContent = (where === "yuklash" ? T`Katalogni yuklab bo'lmadi` : T`Katalogni ko'rsatishda xato`) +
    " (" + (e && e.message ? e.message : String(e)) + "). " + T`Keyinroq qayta oching.`;
}
window.addEventListener("error", (ev) => console.error("[AZSTORE] global:", ev.error || ev.message));
const getJson = (f) => fetch(f, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
/** Ruscha nom, xarakteristika va rasm izohi. Ranglar o'zbekcha nom bo'yicha guruhlangandan keyin qo'yiladi. */
function russian(names) {
  for (const it of DATA.items) {
    const r = names[it.code]; if (!r) continue;
    it.uz = it.name; it.name = r.n; it.specs = r.s; it.image_note = r.i;
  }
}
// Ruscha fayl ochilmasa, sayt o'zbekcha nomlar bilan ishlayveradi
Promise.all([getJson("catalog.json"), ru ? getJson("catalog_ru.json").catch(() => ({})) : {}])
  .then(([d, names]) => {
    try {
      DATA = d; byCode = new Map(d.items.map((it) => [it.code, it]));
      for (const c in d.subs) byCode.get(c).sub = d.subs[c];
      applyPromos(); groupColors(); russian(names); models = oneEach(d.items).length; setup(); curButtons(); ownButtons(); applyFilter(); save();
      const it = START.pid && d.items.find((x) => x.pid === START.pid);
      const want = START.cat && { all: "", sale: "@sale", stock: "@stock" }[START.cat], c = want ?? DATA.categories.find((x) => slug(x) === START.cat || (START.cat === "domofonlar" && slug(x) === "videokuzatuv")); // domofonlar kuzatuv bo'limi ichiga ko'chgan, eski havola ochilsin
      const gone = START.swap && d.items.find((x) => x.pid === START.swap[2]);
      if (gone) { swapFor = { id: Number(START.swap[1]), it: gone }; $("swap").hidden = false; $("swap-t").textContent = T`${gone.code} o'rniga boshqasini tanlang`; $("swap-b").onclick = () => goCat(gone.category); }
      if (it) openCard(it);
      else if (START.cat && c != null) {
        goCat(c);
        const b = START.brand && [...$("brand").options].find((o) => slug(o.value) === START.brand);
        if (b && layers.includes("brands")) pickBrand(b.value);
        const t = START.type && subs().find((s) => slug(s.name) === START.type);
        if (t) { if (layers.includes("brands")) pickBrand(""); layers.pop(); $("types").hidden = true; document.body.style.overflow = ""; sub = t.name; applyFilter(); save(); }
      }
      else if (START.q) { try { $("q").value = decodeURIComponent(START.q); } catch (e) { /* buzuq havola */ } applyFilter(); save(); }
    } catch (e) { showError("chizish", e); }
  }, (e) => showError("yuklash", e));
