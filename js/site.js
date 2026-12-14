(() => {
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;


/* ---------- reveal on scroll ---------- */
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}), { rootMargin: "0px 0px -15% 0px" });
$$("section").forEach((s) => io.observe(s));


/* ---------- header colour follows the section under it ---------- */
const hd = $("#hd");
const hio = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) hd.classList.toggle("light", !e.target.hasAttribute("data-dark"));
}), { rootMargin: "0px 0px -95% 0px" });
$$("section,footer").forEach((s) => hio.observe(s));


/* ---------- menu overlay ---------- */
const menuBtn = $("#menuBtn"), menu = $("#menu");
function openMenu() {
  menu.classList.add("open"); menu.inert = false;
  hd.classList.add("open"); document.body.classList.add("lock");
  menuBtn.setAttribute("aria-expanded", "true"); $(".ml", menuBtn).textContent = "CLOSE";
}
function closeMenu() {
  if (!menu.classList.contains("open")) return;
  menu.classList.remove("open"); menu.inert = true;
  hd.classList.remove("open"); document.body.classList.remove("lock");
  menuBtn.setAttribute("aria-expanded", "false"); $(".ml", menuBtn).textContent = "MENU";
}
menuBtn.addEventListener("click", () => (menu.classList.contains("open") ? closeMenu() : openMenu()));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) closeMenu(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });


/* ---------- image sequences ---------- */
function Seq(dir, n) { return { dir, n, img: new Array(n) }; }
function load(s, cb) {
  const order = [], seen = new Set();
  for (const st of [24, 12, 6, 3, 1]) for (let i = 0; i < s.n; i += st) if (!seen.has(i)) { seen.add(i); order.push(i); }
  if (!seen.has(s.n - 1)) order.splice(1, 0, s.n - 1);
  let k = 0, act = 0;
  const next = () => {
    while (act < 6 && k < order.length) {
      const i = order[k++];
      act++;
      const im = new Image();
      im.decoding = "async";
      im.onload = () => { s.img[i] = im; act--; cb(); next(); };
      im.onerror = () => { act--; next(); };
      im.src = s.dir + "/" + String(i).padStart(4, "0") + ".webp";
    }
  };
  next();
}
function near(s, f) {
  const i = Math.max(0, Math.min(s.n - 1, Math.round(f)));
  for (let d = 0; d < s.n; d++) {
    if (s.img[i - d]) return s.img[i - d];
    if (s.img[i + d]) return s.img[i + d];
  }
  return null;
}
function paint(cv, s, f) {
  const im = near(s, f);
  if (!im) return;
  const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  if (cv._last === im && cv._w === w) return;
  cv._last = im; cv._w = w;
  const c = cv.getContext("2d"), k = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
  c.imageSmoothingQuality = "high";
  c.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih);
}


/* ---------- hero: scroll-built tower ---------- */
const build = $(".build"), seqEl = $("#seq"), caps = $$(".cap"), prog = $("#prog i");
const bp = $("#bp"), lens = $("#lens"), ring = $("#ring"), pin = $(".bpin"), mbar = $("#mbar");
let B = null, D = null, P = 0;
let tx = 0, ty = 0, cx = 0, cy = 0, on = false; // declared before the first render()
const SUF = Math.max(innerWidth, innerHeight * 16 / 9) * (devicePixelRatio || 1) > 2800 && Math.min(screen.width, screen.height) > 700 ? "_3840" : "";

fetch("media/seq/index.json").then((r) => r.json()).then((m) => {
  B = Seq("media/seq/a" + SUF, m.build);
  D = Seq("media/seq/b" + SUF, m.day);
  load(B, render);
  setTimeout(() => load(D, drawDay), 1500);
}).catch(() => {});

function render() {
  const r = build.getBoundingClientRect(), span = r.height - innerHeight;
  P = Math.max(0, Math.min(1, -r.top / span));
  const fp = Math.max(0, Math.min(1, (P - 0.03) / 0.91));
  if (B) paint(seqEl, B, fp * (B.n - 1));
  build.classList.toggle("lens", P < 0.02 && FINE);
  if (P >= 0.02 && on) { on = false; lens.style.setProperty("--r", "0px"); ring.style.opacity = 0; }
  for (const c of caps) {
    const [a, b, d, e] = c.dataset.w.split(",").map(Number);
    const o = P < a || P > e ? 0 : P < b ? (P - a) / (b - a) : P <= d ? 1 : 1 - (P - d) / (e - d);
    c.style.opacity = o.toFixed(3);
    c.style.transform = `translateY(${((1 - o) * 22 * (P < b ? 1 : -1)).toFixed(1)}px)`;
    c.classList.toggle("off", o < 0.5);
  }
  prog.style.width = fp * 100 + "%";
  if (mbar) mbar.classList.toggle("show", P > 0.96 || r.bottom < innerHeight);
}
let ticking = false;
addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; render(); });
}, { passive: true });
addEventListener("resize", () => { seqEl._w = 0; day._w = 0; render(); drawDay(); });

if (FINE) {
  pin.addEventListener("pointermove", (e) => {
    if (P >= 0.02) return;
    tx = e.clientX; ty = e.clientY;
    if (!on) {
      on = true; cx = tx; cy = ty;
      lens.style.setProperty("--r", "140px");
      ring.style.opacity = 1;
    }
  });
  pin.addEventListener("pointerleave", () => {
    on = false;
    lens.style.setProperty("--r", "0px");
    ring.style.opacity = 0;
  });
  (function loop() {
    if (on || Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5) {
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      const b = bp.getBoundingClientRect();
      lens.style.setProperty("--x", cx - b.left + "px");
      lens.style.setProperty("--y", cy - b.top + "px");
      ring.style.transform = `translate(${cx}px,${cy}px)`;
    }
    requestAnimationFrame(loop);
  })();
}


/* ---------- counters in the overview ---------- */
const fx = $(".fx");
if (fx && !RM) {
  const co = new IntersectionObserver((es) => {
    if (!es[0].isIntersecting) return;
    co.disconnect();
    $$("[data-n]", fx).forEach((el) => {
      const n = +el.dataset.n, dec = +(el.dataset.dec || 0), suf = el.dataset.s || "", t0 = performance.now(), dur = 1500;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
        el.textContent = (n * ease).toFixed(dec) + suf;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.4 });
  co.observe(fx);
}


/* ---------- residence picker ---------- */
// f: floor, u: unit, k: bedrooms, t: title, c: carpet sq ft, b: balcony sq ft, face, p: price, s: av | rs | sd
const homes = [
  { f: 13, u: "Penthouse", k: 4, t: "4 BHK penthouse under the pergola", c: 4435, b: 1720, face: "Sea & hills", p: "On request", s: "av" },
  { f: 12, u: "12A", k: 4, t: "4 BHK, sea and city views", c: 3100, b: 667, face: "East", p: "₹4.65 Cr", s: "rs" },
  { f: 11, u: "11B", k: 3, t: "3 BHK, west light", c: 2303, b: 495, face: "West", p: "₹3.28 Cr", s: "av" },
  { f: 10, u: "10A", k: 3, t: "3 BHK, sea side", c: 2433, b: 517, face: "East", p: "₹3.52 Cr", s: "sd" },
  { f: 9, u: "9B", k: 3, t: "3 BHK, west light", c: 2282, b: 495, face: "West", p: "₹3.21 Cr", s: "av" },
  { f: 8, u: "8A", k: 3, t: "3 BHK, corner", c: 2239, b: 474, face: "North-east", p: "₹3.12 Cr", s: "av" },
  { f: 7, u: "7B", k: 2, t: "2 BHK, sea side", c: 1765, b: 409, face: "East", p: "₹2.38 Cr", s: "sd" },
  { f: 6, u: "6A", k: 2, t: "2 BHK, garden view", c: 1701, b: 388, face: "South", p: "₹2.24 Cr", s: "av" },
  { f: 5, u: "5B", k: 3, t: "3 BHK, west light", c: 2260, b: 495, face: "West", p: "₹3.02 Cr", s: "rs" },
  { f: 4, u: "4A", k: 2, t: "2 BHK, corner", c: 1744, b: 409, face: "North-east", p: "₹2.21 Cr", s: "av" },
  { f: 3, u: "3B", k: 2, t: "2 BHK, garden view", c: 1679, b: 366, face: "South", p: "₹2.12 Cr", s: "sd" },
  { f: 2, u: "2A", k: 3, t: "3 BHK with private deck", c: 2347, b: 560, face: "Podium garden", p: "₹3.05 Cr", s: "av" },
];
const ST = { av: "Available", rs: "Reserved", sd: "Sold" };
const pad = (n) => String(n).padStart(2, "0");
const sqft = (n) => n.toLocaleString("en-IN") + " sq ft";
const tower = $("#tower");

homes.forEach((h, i) => {
  const d = document.createElement("button");
  d.type = "button";
  d.className = "fl" + (h.f === 9 ? " on" : "");
  d.style.top = 14.3 + i * 5.21 + "%";
  d.setAttribute("aria-label", `${h.f === 13 ? "Penthouse" : "Floor " + h.f}, ${h.t}, ${ST[h.s]}`);
  d.innerHTML = `<i></i><span>${h.f === 13 ? "PENTHOUSE" : "FLOOR " + pad(h.f)}<em class="dot ${h.s}"></em></span>`;
  d.addEventListener("click", () => selectHome(h, d));
  tower.appendChild(d);
});

function selectHome(h, d) {
  $$(".fl").forEach((x) => x.classList.toggle("on", x === d));
  const im = $("#planimg");
  im.classList.add("sw");
  setTimeout(() => {
    const label = h.f === 13 ? "Floor 13 · Penthouse" : `Floor ${pad(h.f)} · Residence ${h.u}`;
    const sold = h.s === "sd";
    $("#pk").textContent = label;
    $("#pt").textContent = h.t;
    $("#pp").textContent = sold ? "Sold" : h.p;
    $("#ppn").textContent = sold ? "Ask us about similar homes on other floors"
      : h.p === "On request" ? "Private presentation by appointment"
      : "onwards · excl. GST, stamp duty & registration";
    $("#ps1").textContent = sqft(h.c);
    $("#ps2").textContent = sqft(h.b);
    $("#ps3").textContent = h.face;
    const st = $("#pst");
    st.textContent = ST[h.s];
    st.className = "st " + h.s;
    const q = $("#penq");
    q.textContent = sold ? "Ask for similar" : "Enquire";
    q.dataset.note = label;
    q.dataset.interest = h.f === 13 ? "The penthouse" : `A ${h.k} BHK residence`;
    im.alt = "Floor plan of " + (h.f === 13 ? "the penthouse" : "Residence " + h.u);
    im.classList.remove("sw");
  }, 300);
}


/* ---------- time-of-day slider ---------- */
const sun = $("#sun"), dusk = $("#dusk"), day = $("#day"), clock = $("#clock"), phase = $("#phase");
function drawDay() { if (D) paint(day, D, sun.value / 1e3 * (D.n - 1)); }
function onSun() {
  const t = sun.value / 1e3, m = 400 + t * (1160 - 400);
  sun.style.setProperty("--p", t * 100 + "%");
  dusk.style.setProperty("--t", Math.min(1, Math.max(0, (t - 0.62) / 0.33)));
  drawDay();
  const hh = Math.floor(m / 60), mm = Math.round(m % 60);
  clock.textContent = pad(mm === 60 ? hh + 1 : hh) + ":" + pad(mm === 60 ? 0 : mm);
  phase.textContent = t < 0.2 ? "first light" : t < 0.55 ? "full sun" : t < 0.85 ? "golden hour" : "dusk over the sea";
}
sun.addEventListener("input", onSun);
onSun();


/* ---------- amenity card tilt ---------- */
if (FINE && !RM) {
  $$(".card").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `perspective(900px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg)`;
    });
    c.addEventListener("pointerleave", () => { c.style.transform = ""; });
  });
}


/* ---------- EMI calculator ---------- */
const ef = $("#emi");
if (ef) {
  const el = ef.elements;
  const set = (id, v) => { $("#" + id).textContent = v; };
  const inr = (x) => "₹" + Math.round(x).toLocaleString("en-IN");
  const short = (x) => (x >= 1e7 ? "₹" + (x / 1e7).toFixed(2) + " Cr" : "₹" + (x / 1e5).toFixed(1) + " L");
  const calc = () => {
    const price = +el.price.value * 1e7, down = +el.down.value, rate = +el.rate.value, yrs = +el.years.value;
    const loan = price * (1 - down / 100), r = rate / 1200, n = yrs * 12, g = Math.pow(1 + r, n);
    const emi = loan * r * g / (g - 1), total = emi * n;
    set("vEmi", inr(emi));
    set("vPrice", short(price));
    set("vDown", down + "% · " + short(price * down / 100));
    set("vRate", rate.toFixed(2) + "%");
    set("vYears", yrs + " years");
    set("vLoan", short(loan));
    set("vInt", short(total - loan));
    set("vTot", short(total));
    $$("input[type=range]", ef).forEach((x) => x.style.setProperty("--p", (x.value - x.min) / (x.max - x.min) * 100 + "%"));
  };
  ef.addEventListener("input", calc);
  calc();
}


/* ---------- enquiry shortcuts ---------- */
const form = $("#vform"), re = $("#re");
function enquire(interest, note) {
  form.classList.remove("sent");
  if (interest) form.elements.interest.value = interest;
  form.elements.note.value = note || "";
  re.hidden = !note;
  re.textContent = note ? "Regarding: " + note : "";
  closeMenu();
  $("#viewing").scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" });
  setTimeout(() => form.elements.fullname.focus({ preventScroll: true }), RM ? 0 : 900);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-enquire]");
  if (!t) return;
  e.preventDefault();
  enquire(t.dataset.interest, t.dataset.note);
});


/* ---------- site-visit form ---------- */
const f = form.elements;
const tomorrow = new Date(Date.now() + 864e5);
f.date.min = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;

function fieldError(input, msg) {
  const l = input.closest("label");
  l.classList.toggle("bad", !!msg);
  $(".err", l).textContent = msg || "";
  return !msg;
}
function phoneOk(raw) {
  const dg = raw.replace(/\D/g, "");
  let local = dg;
  if (local.length === 12 && local.startsWith("91")) local = local.slice(2);
  if (local.length === 11 && local.startsWith("0")) local = local.slice(1);
  if (/^[6-9]\d{9}$/.test(local)) return true;
  return raw.trim().startsWith("+") && !raw.trim().startsWith("+91") && dg.length >= 8 && dg.length <= 15;
}
function validate() {
  const checks = [
    [f.fullname, f.fullname.value.trim().length < 2 ? "Please enter your name." : ""],
    [f.phone, !phoneOk(f.phone.value) ? "Please enter a valid mobile number." : ""],
    [f.email, f.email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim()) ? "Please check the email address." : ""],
    [f.date, f.date.value && f.date.value < f.date.min ? "Please choose a date from tomorrow." : ""],
    [f.consent, !f.consent.checked ? "Please agree so we can call you." : ""],
  ];
  let first = null;
  for (const [input, msg] of checks) if (!fieldError(input, msg) && !first) first = input;
  if (first) first.focus();
  return !first;
}
form.addEventListener("input", (e) => {
  const l = e.target.closest("label");
  if (l && l.classList.contains("bad")) fieldError(e.target, "");
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!validate()) return;
  const btn = $("button[type=submit]", form), label = $("span", btn);
  btn.disabled = true;
  label.textContent = "Sending…";
  const data = Object.fromEntries(new FormData(form));
  // Connect this to your CRM or form service, e.g.
  // fetch("https://your-endpoint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
  setTimeout(() => {
    $("#doneName").textContent = data.fullname.trim().split(/\s+/)[0];
    $("#donePhone").textContent = data.phone.trim();
    form.classList.add("sent");
    btn.disabled = false;
    label.textContent = "Request a visit";
  }, 900);
});
$("#again").addEventListener("click", () => {
  form.reset();
  re.hidden = true;
  form.classList.remove("sent");
  f.fullname.focus();
});


render();
})();
