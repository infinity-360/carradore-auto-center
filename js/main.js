(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => document.querySelector(s);

  document.getElementById("year").textContent = new Date().getFullYear();

  // Mobile menu
  const burger = $(".burger"), nav = $("#nav");
  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", open);
  });
  nav.addEventListener("click", (e) => {
    if (e.target.tagName === "A") { nav.classList.remove("open"); burger.setAttribute("aria-expanded", false); }
  });

  // Tachometer: 0–8 (x1000 rpm) over a 240° sweep, redline from 6.5
  const MAX = 8, SWEEP = 240, START = -120;
  const ticks = $("#ticks");
  const polar = (deg, r) => {
    const a = (deg - 90) * Math.PI / 180;
    return [150 + r * Math.cos(a), 150 + r * Math.sin(a)];
  };
  let svg = "";
  const [rx1, ry1] = polar(START + SWEEP * 6.5 / MAX, 128);
  const [rx2, ry2] = polar(START + SWEEP, 128);
  svg += `<path class="redzone" d="M${rx1} ${ry1} A128 128 0 0 1 ${rx2} ${ry2}"/>`;
  for (let v = 0; v <= MAX * 10; v += 2) {
    const deg = START + SWEEP * (v / 10) / MAX;
    const major = v % 10 === 0, red = v / 10 >= 6.5;
    const [x1, y1] = polar(deg, major ? 112 : 120);
    const [x2, y2] = polar(deg, 132);
    svg += `<line class="tick${major ? " tick--major" : ""}${red ? " tick--red" : ""}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    if (major) {
      const [tx, ty] = polar(deg, 94);
      svg += `<text class="num${red ? " num--red" : ""}" x="${tx}" y="${ty}">${v / 10}</text>`;
    }
  }
  ticks.innerHTML = svg;

  const needle = $("#needle"), rpmOut = $("#rpm");
  let rpm = 0, target = 0.9, startup = !reduce;
  const setNeedle = (v) => {
    needle.style.transform = `rotate(${START + SWEEP * v / MAX}deg)`;
    rpmOut.textContent = v.toFixed(1);
  };

  // Startup "rev" when the gauge first comes into view: sweep to redline and back, then idle
  const hero = $(".hero");
  if (startup) {
    const gio = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      gio.disconnect();
      const t0 = performance.now() + 300;
      const rev = (t) => {
        const p = Math.max(0, Math.min((t - t0) / 1400, 1));
        rpm = MAX * Math.sin(p * Math.PI) * (1 - p * 0.1);
        setNeedle(rpm);
        if (p < 1) requestAnimationFrame(rev); else { startup = false; loop(); }
      };
      requestAnimationFrame(rev);
    }, { threshold: 0.5 });
    gio.observe($(".gauge"));
  } else loop();

  function loop() {
    // Needle follows scroll through the hero; small jitter at idle feels like a running engine
    const p = Math.max(0, Math.min(-hero.getBoundingClientRect().top / innerHeight, 1));
    target = 0.9 + p * 6.6 + (reduce ? 0 : (Math.random() - 0.5) * 0.06);
    rpm += (target - rpm) * 0.12;
    setNeedle(rpm);
    if (!reduce) requestAnimationFrame(loop);
  }
  if (reduce) addEventListener("scroll", loop, { passive: true });

  // Shift lights + header state + tyre rotation on scroll
  const lights = document.querySelectorAll(".shift-lights i");
  const header = $(".header"), tyre = $("#tyre");
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    const on = Math.round(p * lights.length);
    lights.forEach((l, i) => l.classList.toggle("on", i < on));
    header.classList.toggle("is-scrolled", scrollY > 10);
    tyre.style.transform = `rotate(${scrollY * 0.35}deg)`;
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Reveal + counters
  const counters = new WeakSet();
  const count = (el) => {
    const end = +el.dataset.count, k = el.dataset.format === "k";
    const fmt = (n) => k ? (n / 1000).toFixed(1).replace(".", ",") + " mil" : Math.round(n) + "x";
    if (reduce) { el.textContent = fmt(end); return; }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min((t - t0) / 1600, 1);
      el.textContent = fmt(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      e.target.querySelectorAll("[data-count]").forEach((c) => {
        if (!counters.has(c)) { counters.add(c); count(c); }
      });
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach((el) => {
    const sib = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    el.style.setProperty("--d", `${Math.min(sib.indexOf(el), 6) * 0.07}s`);
    io.observe(el);
  });

})();
