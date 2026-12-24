// Android ilova oynasi. Do'kon va admin sahifalari o'zgarmagan holda iframe'da ochiladi: bu yerda Telegram o'rnini bosamiz
// (telegram-web-app.js iframe'da hodisalarni parent'ga yuboradi). Xabarlar, tugmalar va buyurtma bot/app_api.py orqali botning o'ziga boradi.
"use strict";
if (window.top !== window) throw Error("frame"); // begona sayt ilovani o'z ichida ochib, tugmalarni bostirib yubormasin
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const BOT = "azstore_uz_bot", PARAMS = "tgWebAppPlatform=android&tgWebAppVersion=7.7"; // 7.7: joylashuv brauzer orqali olinadi
const RU = { hello: "Вход в приложение AZSTORE", s1: "Нажмите «Получить код», откроется бот в Telegram", s2: "Нажмите внизу START, бот пришлёт код", s3: "Введите код здесь", get: "Получить код", code: "Код входа", enter: "Войти",
  file: "Отправить файл", shop: "🛍 Магазин", msgs: "💬 Сообщения", bad: "Код неверный или устарел. Получите новый.", off: "Нет связи с сервером. Проверьте интернет, приложение подключится само.", soon: "Сервер приложения ещё не подключён.",
  tel: "Номер отправляется кнопкой в Telegram", gone: "Эта кнопка устарела", big: "Файл больше 20 МБ", tg: "Telegram не ответил. Откройте бота и нажмите START.", held: "Нет связи. Заказ сохранён в телефоне и будет отправлен, когда связь появится.", resend: "Связь есть. Отправить сохранённый заказ? Если он уже есть в сообщениях, нажмите «Отмена».", slow: "Слишком часто. Подождите минуту.", geo: "Местоположение не определено", err: "Не получилось, попробуйте ещё раз" };
const UZ = { hello: "AZSTORE ilovasiga kirish", s1: "\"Kod olish\" ni bosing, Telegram'da bot ochiladi", s2: "Pastdagi \"START\" ni bosing, bot kod yuboradi", s3: "Kodni shu yerga yozing", get: "Kod olish", code: "Kirish kodi", enter: "Kirish",
  file: "Fayl yuborish", shop: "🛍 Do'kon", msgs: "💬 Xabarlar", bad: "Kod noto'g'ri yoki muddati o'tgan. Yangisini oling.", off: "Server bilan aloqa yo'q. Internetni tekshiring, ilova o'zi ulanadi.", soon: "Ilova serveri hali ulanmagan.",
  tel: "Raqam Telegram'dagi tugma bilan yuboriladi", gone: "Bu tugma eskirgan", big: "Fayl 20 MB dan katta", tg: "Telegram javob bermadi. Botni ochib START ni bosing.", held: "Aloqa yo'q. Buyurtma telefonda saqlandi, aloqa tiklangach yuboriladi.", resend: "Aloqa tiklandi. Saqlangan buyurtma yuborilsinmi? Xabarlarda allaqachon bo'lsa, bekor qiling.", slow: "Juda tez-tez bosildi. Bir daqiqa kuting.", geo: "Joylashuv aniqlanmadi", err: "Bajarilmadi, qayta urinib ko'ring" };
let lang = localStorage.getItem("azstore_lang") || (/^ru/.test(navigator.language) ? "ru" : "uz"), T;
const setLang = (l) => { lang = l; T = l === "ru" ? RU : UZ; document.documentElement.lang = l; document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = T[e.dataset.t]; }); };
setLang(lang);

let api = "", token = localStorage.getItem("azstore_app") || "", rev = 0, home = "", back = false, unread = 0, toastT;
const msgs = new Map(), shop = $("shop");
const toast = (t) => { $("toast").textContent = t; $("toast").hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $("toast").hidden = true; }, 3500); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Server manzili saytda turadi: server almashsa, ilovani qayta o'rnatish kerak emas
async function findApi() {
  try { api = (await (await fetch("api.json", { cache: "no-store" })).json()).api || ""; localStorage.setItem("azstore_api", api); }
  catch { api = localStorage.getItem("azstore_api") || ""; }
  if (!api) throw Error("soon");
}
async function call(path, body, raw) {
  let r;
  try { r = await fetch(api + "/api/" + path, { method: body === undefined ? "GET" : "POST", headers: token ? { Authorization: "Bearer " + token } : {}, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) }); }
  catch { throw Error("off"); }
  if (r.status === 401 && token) { leave(); throw Error("login"); }
  if (!r.ok) throw Error(r.status === 403 ? "bad" : r.status === 404 ? "gone" : r.status === 413 ? "big" : r.status === 429 ? "slow" : r.status >= 502 ? (r.headers.get("content-type") || "").includes("json") ? "tg" : "off" : "err");
  return path.startsWith("photo/") ? r.blob() : r.json();
}
const fail = (e) => { if (e.message !== "login") toast(T[e.message] || T.err); };
function leave() { token = ""; localStorage.removeItem("azstore_app"); localStorage.removeItem("azstore_out"); location.reload(); } // qayta ochiladi: eski odamning xabarlari ekranda qolmasin

// ---------- oynalar ----------
function show(name) {
  shop.hidden = name !== "shop"; $("chat").hidden = name !== "chat";
  $("t-shop").setAttribute("aria-current", name === "shop" ? "page" : "false"); $("t-chat").setAttribute("aria-current", name === "chat" ? "page" : "false");
  if (name === "chat") { unread = 0; $("new").hidden = true; $("log").scrollTop = 1e9; }
}
function external(url) { if (/^(https?|tel|mailto|tg):/i.test(url)) { if (/AZSTOREapp/.test(navigator.userAgent)) location.href = url; else window.open(url, "_blank", "noopener"); } }
function open(url) {
  const u = new URL(url, location.href);
  if (u.origin !== location.origin) return external(u.href);
  back = false;
  // o'sha sahifaning boshqa # qismi qayta yuklanmaydi, shuning uchun manzil har safar yangi
  u.searchParams.set("i", Date.now());
  shop.src = u.href + (u.hash ? "&" : "#") + PARAMS;
  show("shop");
}
async function goHome(go = true) {
  const m = await call("me");
  if (m.lang !== lang) setLang(m.lang);
  home = m.home;
  if (go) open(home);
}
const reply = (eventType, eventData) => shop.contentWindow.postMessage(JSON.stringify({ eventType, eventData }), location.origin);
window.addEventListener("message", (ev) => { // iframe ichidagi telegram-web-app.js
  if (ev.source !== shop.contentWindow || ev.origin !== location.origin) return;
  let d; try { d = JSON.parse(ev.data); } catch { return; }
  const x = d.eventData || {};
  if (d.eventType === "web_app_data_send") say({ web: x.data }).then((ok) => { if (ok) goHome(false).then(() => { shop.src = "about:blank"; }).catch(fail); });
  else if (d.eventType === "web_app_setup_back_button") back = !!x.is_visible;
  else if (d.eventType === "web_app_open_link") external(x.url);
  else if (d.eventType === "web_app_open_tg_link") {
    const m = new RegExp("^/" + BOT + "\\?start=([\\w-]+)$", "i").exec(x.path_full || "");
    if (m) say({ text: "/start " + m[1] }); else external("https://t.me" + x.path_full); // o'z botimiz havolasi ilovadan chiqmaydi
  } else if (d.eventType === "web_app_open_popup") {
    const b = x.buttons || [], ok = b.find((i) => i.type !== "cancel") || {}, no = b.find((i) => i.type === "cancel");
    const yes = b.length > 1 ? confirm(x.message) : (alert(x.message), true);
    reply("popup_closed", yes ? { button_id: ok.id || "" } : no && no.id ? { button_id: no.id } : {});
  } else if (d.eventType === "web_app_close") show("chat");
});
window.azBack = () => { // telefonning "orqaga" tugmasi: 1 = ilova yopilmasin
  if (!token) return 0;
  if (shop.hidden) { if (shop.src === "about:blank" || !shop.src) open(home); else show("shop"); return 1; }
  if (back) { reply("back_button_pressed"); return 1; }
  return 0;
};

// ---------- xabarlar ----------
async function say(body) {
  show("chat");
  try { await call("send", body); return true; } catch (e) {
    if (body.web && e.message === "off") { hold([...held(), body.web]); alert(T.held); } else fail(e); // do'kon savatni bo'shatib bo'lgan: buyurtma yo'qolmasin
    return false;
  }
}
const held = () => JSON.parse(localStorage.getItem("azstore_out") || "[]"), hold = (list) => localStorage.setItem("azstore_out", JSON.stringify(list));
/** Aloqa yo'q paytda qolganini so'rab yuboradi: javobi kelmay qolgan buyurtma ikki marta ketmasin. */
async function sendHeld() {
  while (held().length) {
    const [web, ...rest] = held();
    hold(rest);
    if (confirm(T.resend) && !await say({ web })) return;
  }
}
async function press(id, b, btn) {
  if (b.u) { const m = new RegExp("^https://t\\.me/" + BOT + "\\?start=([\\w-]+)$", "i").exec(b.u); return m ? say({ text: "/start " + m[1] }) : open(b.u); }
  btn.disabled = true;
  try { const r = await call("press", { id, data: b.d }); if (r.toast) r.alert ? alert(r.toast) : toast(r.toast); } catch (e) { fail(e); }
  btn.disabled = false;
}
function draw(m) {
  const box = el("div", "m" + (m.mine ? " mine" : "")), b = el("div", "b");
  if (m.photo) { const i = el("img"); i.alt = ""; b.append(i); call("photo/" + m.id).then((x) => { i.src = URL.createObjectURL(x); i.onload = () => URL.revokeObjectURL(i.src); }).catch(() => i.remove()); }
  if (m.html) { const s = el("span"); s.innerHTML = m.html; b.append(s); } // Telegram'ning o'z belgilari: aiogram matnni ekranlab beradi
  if (m.file) { const f = el("button", "blue", "📄 " + m.file); f.onclick = () => call("link/" + m.id, {}).then((r) => external(api + r.path)).catch(fail); b.append(f); }
  if (m.geo) { const g = el("button", "blue", "📍 Yandex Maps"); g.onclick = () => external(`https://yandex.uz/maps/?pt=${m.geo[1]},${m.geo[0]}&z=16`); b.append(g); }
  b.append(el("small", "", new Date(m.at * 1000).toLocaleString("ru", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })));
  box.append(b);
  (m.kb || []).forEach((row) => { const r = el("div", "r"); row.forEach((k) => { const x = el("button", k.s || "", k.t); x.onclick = () => press(m.id, k, x); r.append(x); }); box.append(r); });
  return box;
}
$("log").addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { e.preventDefault(); external(a.href); } });
function put(m) {
  const old = msgs.get(m.id);
  if (m.gone) { if (old) { old.remove(); msgs.delete(m.id); } return; }
  const n = draw(m); n.dataset.id = m.id;
  msgs.set(m.id, n);
  if (old) return old.replaceWith(n);
  let after = $("log").lastElementChild; // tartib Telegram'dagidek: xabar raqami bo'yicha
  while (after && +after.dataset.id > m.id) after = after.previousElementSibling;
  if (after) after.after(n); else $("log").prepend(n);
}
function keys(rows) {
  $("keys").replaceChildren(...rows.map((row) => { const r = el("div", "r"); row.forEach((k) => { const b = el("button", "", k.t); b.onclick = () => k.u ? open(k.u) : k.tel ? toast(T.tel) : k.geo ? here() : say({ text: k.t }); r.append(b); }); return r; }));
}
const here = () => navigator.geolocation.getCurrentPosition((p) => say({ geo: [p.coords.latitude, p.coords.longitude] }), () => toast(T.geo), { enableHighAccuracy: true, timeout: 15000 });
async function listen() {
  for (let pause = 1000; token;) {
    if (document.hidden) { await wait(1000); continue; }
    try {
      const r = await call("poll?after=" + rev), first = !rev, log = $("log"), low = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
      r.msgs.forEach(put); keys(r.keys);
      if (first || low) log.scrollTop = 1e9;
      const n = r.msgs.filter((m) => !m.mine && !m.gone).length;
      if (!first && n && $("chat").hidden) { unread += n; $("new").textContent = unread; $("new").hidden = false; }
      rev = r.rev || 0; pause = 1000;
      if (held().length) await sendHeld();
      if (!rev) await wait(3000); // hali birorta xabar yo'q: server kutib turmaydi
    } catch (e) { if (e.message === "login") return; fail(e); await wait(pause); pause = Math.min(pause * 2, 30000); await findApi().catch(() => {}); } // server manzili almashgan bo'lishi mumkin
  }
}

// ---------- kirish ----------
$("get").onclick = () => external(`https://t.me/${BOT}?start=ilova`);
// Telegram'dan butun xabar nusxalansa ham kod o'zi topiladi va darhol kiradi (belgilar bot/app_api.py dagi ABC bilan bir xil)
$("code").oninput = (e) => {
  const m = /(?:^|[^A-Za-z0-9])([A-HJKMNP-Z2-9]{8})(?![A-Za-z0-9])/.exec(e.target.value);
  if (m && !$("f").querySelector("button").disabled) { e.target.value = m[1]; $("f").requestSubmit(); }
};
$("f").onsubmit = async (e) => {
  e.preventDefault(); $("err").textContent = "";
  const b = e.submitter || $("f").querySelector("button"); b.disabled = true;
  try {
    await findApi();
    token = (await call("login", { code: $("code").value, name: (/; ([^;)]+?)(?: Build|\))/.exec(navigator.userAgent) || [])[1] || "Android" })).token;
    localStorage.setItem("azstore_app", token); await begin();
  } catch (x) { $("err").textContent = T[x.message] || T.err; }
  b.disabled = false;
};
$("say").onsubmit = (e) => { e.preventDefault(); const t = $("text").value.trim(); if (t) say({ text: t }).then((ok) => { if (ok) $("text").value = ""; }); };
$("file").onchange = async () => {
  const f = $("file").files[0]; if (!f) return;
  if (f.size > 2e7) toast(T.big); else try { await call("upload?name=" + encodeURIComponent(f.name), f, true); } catch (e) { fail(e); }
  $("file").value = "";
};
$("t-shop").onclick = () => { if (shop.hidden && shop.src && shop.src !== "about:blank") show("shop"); else goHome().catch(fail); };
$("t-chat").onclick = () => show("chat");
async function begin() {
  $("login").hidden = true; $("app").hidden = false;
  for (;;) { try { await findApi(); await goHome(); break; } catch (e) { if (e.message === "login") return; show("chat"); fail(e); await wait(4000); } }
  listen();
}
if (token) begin(); else $("login").hidden = false;
