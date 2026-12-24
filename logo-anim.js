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
// LOGO_NY boshi (data/logo/bolak_ny.py yozadi)
const NY_W = 1008, NY_H = 504, NY_MS = 2560, LOGO_NY = [
  ["pol", 38, 431, 934, 61, 0, 0, 500, "translate3d(0,260px,0)"],
  ["arcT", 52, 117, 245, 129, 63, 60, 700, "translate3d(-300px,-300px,-700px) rotateZ(-200deg) rotateY(120deg)"],
  ["arcB", 157, 355, 182, 74, 194, 140, 700, "translate3d(-300px,400px,-700px) rotateZ(-200deg) rotateY(-120deg)"],
  ["arcR", 270, 162, 79, 54, 270, 240, 600, "translate3d(200px,-300px,-600px) rotateY(180deg)"],
  ["A", 52, 174, 246, 186, 326, 300, 700, "translate3d(-120px,-560px,500px) rotateX(120deg) rotateZ(-30deg)"],
  ["Z", 246, 256, 340, 104, 514, 640, 600, "translate3d(200px,-520px,500px) rotateY(200deg)"],
  ["S", 399, 260, 107, 100, 620, 740, 600, "translate3d(260px,520px,500px) rotateX(-200deg)"],
  ["T", 510, 261, 107, 99, 722, 840, 600, "translate3d(120px,-560px,560px) rotateY(-200deg)"],
  ["O", 619, 258, 108, 102, 823, 940, 600, "translate3d(300px,520px,500px) rotateX(200deg)"],
  ["R", 727, 251, 111, 109, 927, 1040, 600, "translate3d(380px,-460px,560px) rotateY(200deg)"],
  ["E", 836, 252, 113, 108, 1038, 1140, 600, "translate3d(620px,120px,500px) rotateY(-220deg)"],
  ["arrow", 197, 124, 186, 95, 1148, 1300, 460, "translate3d(-700px,420px,300px) rotateZ(-40deg)"],
  ["bar1", 218, 204, 454, 64, 1245, 1400, 520, "translate3d(1200px,0,200px) rotateY(-70deg)"],
  ["bar2", 333, 347, 585, 62, 1311, 1520, 520, "translate3d(-1300px,0,200px) rotateY(70deg)"],
  ["hat", 83, 19, 178, 155, 1375, 1960, 560, "translate3d(-60px,-620px,200px) rotateZ(-50deg)"],
];
// LOGO_NY oxiri
/** Yangi yil varianti: 3D qorli bo'laklar uch o'lchamda uchib keladi, oxirida shapka tushadi va logotip bir marta sekin buriladi. */
function azLogoNy(host, width) {
  const k = width / NY_W, wrap = document.createElement("div"), box = document.createElement("div");
  wrap.style.cssText = `position:absolute;left:0;top:0;width:${NY_W}px;height:${NY_H}px;transform-origin:0 0;transform:scale(${k});perspective:1500px`;
  box.style.cssText = "position:absolute;inset:0;transform-style:preserve-3d"; wrap.append(box);
  host.style.width = width + "px"; host.style.height = NY_H * k + "px"; host.replaceChildren(wrap);
  LOGO_NY.forEach(([, x, y, w, h, sy, delay, duration, from], i) => {
    const p = document.createElement("div");
    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:url(logo-ny-parts.webp?v=2) 0 ${-sy}px no-repeat`;
    box.append(p); const z = ` translateZ(${i * 0.5}px)`; // qatlamlar tartibi 3D da ham saqlansin
    p.animate([{ transform: from + z, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "translate3d(0,0,0) rotateX(0)" + z, opacity: 1 }], { delay, duration, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "both" });
  });
  box.animate([{ transform: "rotateY(-26deg) rotateX(8deg)" }, { transform: "rotateY(10deg) rotateX(-3deg)", offset: 0.75 }, { transform: "none" }], { duration: NY_MS + 300, easing: "ease-in-out", fill: "both" });
}
// Ilova ochilganda bir marta; tegilsa darhol yopiladi, harakatni kamaytirish yoqilgan telefonda chiqmaydi
(() => {
  const el = document.getElementById("splash"); if (!el) return;
  const close = () => { el.classList.add("off"); setTimeout(() => el.remove(), 260); };
  let seen = false; try { seen = sessionStorage.getItem("azstore_splash"); sessionStorage.setItem("azstore_splash", "1"); } catch (e) { /* xotira yopiq */ }
  if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return el.remove();
  el.onclick = close;
  const ny = new Date() < new Date("2027-02-01T00:00:00+05:00"); // ny.js bilan bir kunda tugaydi
  if (ny) {
    el.classList.add("ny");
    for (let i = 0; i < 34; i++) { // qor
      const s = document.createElement("i"), r = Math.random, d = 3 + r() * 7;
      s.style.cssText = `left:${r() * 100}%;width:${d}px;height:${d}px;opacity:${.5 + r() * .5}`; el.append(s);
      s.animate([{ transform: "translate(0,-4vh)" }, { transform: `translate(${r() * 60 - 30}px,104vh)` }], { duration: 3500 + r() * 4500, delay: -r() * 8000, iterations: Infinity });
    }
  }
  const im = new Image(); im.onerror = close; im.src = ny ? "logo-ny-parts.webp?v=2" : "logo-parts.webp";
  const late = setTimeout(close, 2500); // internet sekin bo'lsa kutib o'tirmaydi
  im.onload = () => {
    if (!el.isConnected || el.classList.contains("off")) return; clearTimeout(late);
    if (ny) azLogoNy(el.firstElementChild, Math.min(innerWidth * 0.96, 720)); else azLogo(el.firstElementChild, Math.min(innerWidth * 0.84, 560));
    setTimeout(close, ny ? NY_MS + 750 : LOGO_MS + 250);
  };
})();
