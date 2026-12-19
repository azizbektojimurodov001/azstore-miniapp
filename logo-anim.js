"use strict";
// AZSTORE logotipi bo'laklab uchib keladi: ilova ochilishi, botning salom rasmi va reklama videosi uchun bitta kod.
// [nom, x, y, en, bo'y, varaqdagi y, boshlanish ms, davomiyligi ms, boshlang'ich holat]. Bo'laklar: data/logo/bolakla.py
const LOGO_W = 1238, LOGO_H = 424, LOGO_MS = 2300;
const LOGO_PARTS = [
  ["arcT", 3, 0, 325, 167, 0, 0, 700, "rotate(-200deg) scale(.6)", "162px 165px"],
  ["arcB", 144, 336, 244, 88, 234, 120, 700, "rotate(-200deg) scale(.6)", "18px -171px"],
  ["arcR", 302, 61, 97, 63, 169, 240, 600, "rotate(-160deg)", "-137px 104px"],
  ["A", 0, 80, 330, 248, 445, 300, 600, "translateY(-420px) rotate(-25deg) scale(1.5)"],
  ["arrow", 204, 10, 246, 119, 324, 760, 480, "translate(-620px,300px)"],
  ["Z", 310, 213, 161, 113, 758, 720, 560, "translate(260px,-460px) rotate(140deg)"],
  ["S", 483, 215, 140, 112, 873, 810, 560, "translate(300px,480px) rotate(-120deg)"],
  ["T", 637, 215, 140, 112, 987, 900, 560, "translate(220px,-500px) rotate(110deg)"],
  ["O", 791, 215, 140, 112, 1101, 990, 560, "translate(340px,460px) rotate(-180deg)"],
  ["R", 944, 215, 141, 112, 1215, 1080, 560, "translate(420px,-420px) rotate(120deg)"],
  ["E", 1098, 215, 140, 112, 1329, 1170, 560, "translate(620px,120px) rotate(-90deg)"],
  ["bar1", 232, 137, 622, 61, 695, 1480, 480, "translateX(1100px) skewX(-30deg)"],
  ["bar2", 390, 336, 808, 58, 1443, 1600, 480, "translateX(-1300px) skewX(30deg)"],
];
/** host ichiga logotipni quradi (eni width px) va animatsiyani boshlaydi. Animatsiyalar ro'yxatini qaytaradi. */
function azLogo(host, width) {
  const k = width / LOGO_W, box = document.createElement("div");
  box.style.cssText = `position:absolute;left:0;top:0;width:${LOGO_W}px;height:${LOGO_H}px;transform-origin:0 0;transform:scale(${k})`;
  host.style.width = width + "px"; host.style.height = LOGO_H * k + "px"; host.replaceChildren(box);
  const anims = LOGO_PARTS.map(([, x, y, w, h, sy, delay, duration, from, origin]) => {
    const p = document.createElement("div");
    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:url(logo-parts.webp) 0 ${-sy}px no-repeat;transform-origin:${origin || "50% 50%"}`;
    box.append(p);
    return p.animate([{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "none", opacity: 1 }], { delay, duration, easing: "cubic-bezier(.2,1.25,.4,1)", fill: "both" });
  });
  anims.push(box.animate([{ transform: `scale(${k})` }, { transform: `scale(${k * 1.05})` }, { transform: `scale(${k})` }], { delay: 2000, duration: 300, easing: "ease-in-out" }));
  return anims;
}
// Ilova ochilganda bir marta; tegilsa darhol yopiladi, harakatni kamaytirish yoqilgan telefonda chiqmaydi
(() => {
  const el = document.getElementById("splash"); if (!el) return;
  const close = () => { el.classList.add("off"); setTimeout(() => el.remove(), 260); };
  let seen = false; try { seen = sessionStorage.getItem("azstore_splash"); sessionStorage.setItem("azstore_splash", "1"); } catch (e) { /* xotira yopiq */ }
  if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return el.remove();
  el.onclick = close;
  const im = new Image(); im.onerror = close; im.src = "logo-parts.webp";
  const late = setTimeout(close, 2500); // internet sekin bo'lsa kutib o'tirmaydi
  im.onload = () => { if (!el.isConnected || el.classList.contains("off")) return; clearTimeout(late); azLogo(el.firstElementChild, Math.min(innerWidth * 0.84, 560)); setTimeout(close, LOGO_MS + 250); };
})();
