"use strict";
// Yangi yil bezagi: qorli logotip, archalar, yog'ayotgan qor. 2027-yil 1-fevraldan o'zi yo'qoladi (Yangi yil narxlari bilan birga).
if (new Date() < new Date("2027-02-01T00:00:00+05:00")) {
  document.body.classList.add("qish");
  const lg = document.getElementById("logo"); lg.width = 200; lg.height = 90; lg.src = "logo-ny.webp?v=1";
  // bosh sahifadagi ko'k kartaning burchagida qor bosgan archalar
  const archa = (x, k, c) => `<g transform="translate(${x},${120 - 100 * k}) scale(${k})"><path d="M-5 92h10v10h-10z" fill="#4a2f1b"/>` + [[62, 34, 32], [36, 27, 28], [12, 19, 24]].map(([y, w, h]) =>
    `<path d="M0 ${y - 4}L${w} ${y + h}Q0 ${y + h + 7} ${-w} ${y + h}Z" fill="${c}"/><path d="M0 ${y - 4}L${w * .5} ${y + h * .52}q${-w * .16} 8 ${-w * .3} 1 ${-w * .2} 9 ${-w * .4} 0 ${-w * .16} 7 ${-w * .3} -1Z" fill="#fff"/>`).join("") + "</g>";
  const chiroq = [[96, 52, "#ffd34d"], [116, 66, "#fff"], [90, 80, "#9fd60a"], [120, 92, "#ffd34d"], [101, 100, "#fff"], [84, 104, "#ffd34d"]].map(([x, y, c], i) => `<circle class="ch" style="animation-delay:${i * .35}s" cx="${x}" cy="${y}" r="2.600" fill="${c}"/>`).join("");
  document.querySelector(".hero").insertAdjacentHTML("beforeend", `<svg class="archa" viewBox="0 0 170 128" aria-hidden="true">${archa(40, .62, "#0f6b46")}${archa(146, .72, "#0f6b46")}${archa(102, 1.050, "#15804f")}${chiroq}<ellipse cx="96" cy="129" rx="78" ry="13" fill="#fff"/></svg>`);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.id = "qor"; c.setAttribute("aria-hidden", "true"); document.body.append(c);
    let w, h, q = [], oldin = 0;
    const r = (a, b) => a + Math.random() * (b - a);
    const yangi = (y) => { const u = Math.random() < .16; return { u, x: r(0, w), y: y ?? -20, k: u ? r(7, 12) : r(1.4, 3.6), v: r(18, 46), f: r(0, 6.3), b: r(-.8, .8) }; }; // u: olti qirrali uchqun
    const olcha = () => { const d = Math.min(devicePixelRatio || 1, 2); w = innerWidth; h = innerHeight; c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); q = Array.from({ length: Math.min(70, Math.round(w / 12) + 12) }, () => yangi(r(0, h))); };
    const chiz = (t) => {
      requestAnimationFrame(chiz); const dt = (t - oldin) / 1000; if (dt < .03) return; // 30 kadr yetadi: kuchsiz telefon qizimasin
      oldin = t; g.clearRect(0, 0, w, h); g.lineCap = "round";
      for (const p of q) {
        p.y += p.v * Math.min(dt, .1); p.f += dt; const x = p.x + Math.sin(p.f * .8) * 14;
        if (p.y > h + 20) Object.assign(p, yangi());
        if (!p.u) { g.beginPath(); g.arc(x, p.y, p.k, 0, 6.3); g.fillStyle = "rgba(255,255,255,.95)"; g.fill(); g.lineWidth = .7; g.strokeStyle = "rgba(70,125,215,.5)"; g.stroke(); continue; } // hoshiya: yorug' fonda ham ko'rinsin
        g.save(); g.translate(x, p.y); g.rotate(p.f * p.b); g.beginPath();
        for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, -p.k); g.moveTo(-p.k * .28, -p.k * .86); g.lineTo(0, -p.k * .58); g.lineTo(p.k * .28, -p.k * .86); }
        g.lineWidth = 2.6; g.strokeStyle = "rgba(70,125,215,.55)"; g.stroke(); g.lineWidth = 1.3; g.strokeStyle = "#fff"; g.stroke(); g.restore();
      }
    };
    let en = 0; const moslash = () => { if (innerWidth !== en || innerHeight > h) { en = innerWidth; olcha(); } }; // telefonda manzil qatori yashirinsa qor sakramasin
    moslash(); addEventListener("resize", moslash); requestAnimationFrame(chiz);
  }
}
