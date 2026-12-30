(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const paused = prefersReduced;
  const rootEl = document.documentElement;
  let isDark = false;
  try {
    isDark = localStorage.getItem("ps-theme") === "dark";
  } catch {}
  if (isDark) rootEl.setAttribute("data-theme", "dark");

  /* =========================================================
     0. DIGITAL VENOM WEBGL2 THEME TRANSITION + DARK THEME
     ========================================================= */
  const themeBtn = document.getElementById("theme-toggle");
  const themeGlyph = document.getElementById("theme-glyph");
  const themeLabel = document.getElementById("theme-label");
  const digitalVenom =
    typeof window.createSymbioteTransition === "function"
      ? window.createSymbioteTransition({
          mode: "digital",
          inMs: 760,
          holdMs: 70,
          outMs: 760,
          zIndex: 140,
        })
      : null;

  function syncThemeUI() {
    if (!themeBtn) return;
    themeBtn.setAttribute("aria-pressed", String(isDark));
    themeBtn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
    themeGlyph.textContent = isDark ? "☀" : "◐";
    themeLabel.textContent = isDark ? "Light theme" : "Dark theme";
  }
  syncThemeUI();

  function applyTheme(nextDark) {
    isDark = nextDark;
    if (isDark) rootEl.setAttribute("data-theme", "dark");
    else rootEl.removeAttribute("data-theme");
    try {
      localStorage.setItem("ps-theme", isDark ? "dark" : "light");
    } catch {}
    syncThemeUI();
    if (typeof drawPortraitHalftone === "function") drawPortraitHalftone();
    lastCurtainP = -1;
    if (typeof drawContribHeatmap === "function") drawContribHeatmap();
    if (typeof drawWordmarkFrame === "function") drawWordmarkFrame(performance.now() * 0.001);
  }

  if (themeBtn) {
    if (digitalVenom) {
      themeBtn.addEventListener("pointerenter", () => digitalVenom.warmup(), { once: true });
      setTimeout(() => digitalVenom.warmup(), 800);
    }

    themeBtn.addEventListener("click", () => {
      const nextDark = !isDark;
      if (paused || !digitalVenom) {
        applyTheme(nextDark);
        return;
      }
      const rect = themeBtn.getBoundingClientRect();
      digitalVenom.play({
        originX: rect.left + rect.width / 2,
        originY: rect.top + rect.height / 2,
        toDark: nextDark,
        mode: "digital",
        onSwap: () => applyTheme(nextDark),
      });
    });
  }

  /* =========================================================
     1. LIVE CLOCK & WEATHER (Thiruporur / Chennai, India / Open-Meteo)
     ========================================================= */
  const clockEl = document.getElementById("live-clock");
  function updateClock() {
    try {
      const fmt = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
      clockEl.textContent = `${fmt.format(new Date()).toUpperCase()} IST`;
    } catch {
      clockEl.textContent = "12:00 PM IST";
    }
  }
  updateClock();
  setInterval(updateClock, 15000);

  const weatherBtn = document.getElementById("weather-trigger");
  const weatherTip = document.getElementById("weather-tooltip");
  weatherBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = weatherTip.hidden;
    weatherTip.hidden = !open;
    weatherBtn.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", () => {
    weatherTip.hidden = true;
    weatherBtn.setAttribute("aria-expanded", "false");
  });

  fetch(
    "https://api.open-meteo.com/v1/forecast?latitude=12.7250&longitude=80.1880&current=weather_code,is_day,precipitation,temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m&timezone=Asia/Kolkata"
  )
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data?.current) return;
      const c = data.current;
      const code = c.weather_code;
      const label =
        code === 0 ? "CLEAR" : code < 4 ? "CLOUDY" : code < 70 ? "RAINY" : "OVERCAST";
      const tod = c.is_day ? "TODAY" : "TONIGHT";
      document.getElementById("weather-phrase").textContent = `${label} ${tod}`;
      document.getElementById("wt-cond").textContent = `${label} · ${Math.round(c.temperature_2m)}°C`;
      document.getElementById("wt-feels").textContent = `${Math.round(c.apparent_temperature)}°C`;
      document.getElementById("wt-hum").textContent = `${c.relative_humidity_2m}%`;
      document.getElementById("wt-wind").textContent = `${Math.round(c.wind_speed_10m)} KM/H`;
      document.getElementById("wt-precip").textContent = `${Number(c.precipitation).toFixed(1)} MM`;
    })
    .catch(() => {});

  /* =========================================================
     2. BAYER 4×4 ORDERED DITHERED CLOUD SHADER (Wordmark + Footer)
     Exact #0146FC ↔ #FAFAFA mapping at 30fps!
     ========================================================= */
  const BAYER4 = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
  ].map((v) => v / 16);

  const wordCanvas = document.getElementById("wordmark-canvas");
  const wctx = wordCanvas.getContext("2d");
  const fTop = document.getElementById("footer-canvas-top");
  const fBot = document.getElementById("footer-canvas-bottom");

  // Offscreen text mask for PRAKHAR / SAHU (supports live scramble text)
  const maskCanvas = document.createElement("canvas");
  const mctx = maskCanvas.getContext("2d");
  const WORDMARK_L1 = "PRAKHAR";
  const WORDMARK_L2 = "SAHU";
  let currentWmL1 = WORDMARK_L1;
  let currentWmL2 = WORDMARK_L2;

  function drawWordmarkMask(line1 = currentWmL1, line2 = currentWmL2) {
    currentWmL1 = line1;
    currentWmL2 = line2;
    const cw = maskCanvas.width;
    const ch = maskCanvas.height;
    mctx.clearRect(0, 0, cw, ch);
    mctx.fillStyle = "#000";
    mctx.textAlign = "left";
    mctx.textBaseline = "top";
    const fontSize = Math.round(cw * 0.21);
    mctx.font = `700 ${fontSize}px "PP NeueBit", "Pixelify Sans", "VT323", monospace`;
    mctx.fillText(line1, 2, Math.round(ch * 0.02));
    mctx.fillText(line2, 2, Math.round(ch * 0.49));
  }

  function setupWordmark() {
    const cw = Math.min(700, Math.max(300, Math.floor(wordCanvas.parentElement.clientWidth || 700)));
    const ch = Math.round(cw * 0.39);
    wordCanvas.width = cw;
    wordCanvas.height = ch;
    maskCanvas.width = cw;
    maskCanvas.height = ch;
    drawWordmarkMask(currentWmL1, currentWmL2);
  }

  function setupFooterCanvases() {
    const fw = Math.max(320, Math.floor(window.innerWidth));
    [fTop, fBot].forEach((c) => {
      c.width = fw;
      c.height = 128;
    });
  }

  setupWordmark();
  setupFooterCanvases();
  // Re-rasterize mask once webfonts finish loading so the pixel font is never fallback Arial
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      setupWordmark();
      drawWordmarkFrame(1.2);
    });
  }
  window.addEventListener("resize", () => {
    setupWordmark();
    setupFooterCanvases();
  });

  function cloudLum(x, y, t) {
    // Broad, slow, billowing cloud shapes (calm & editorial, never noisy)
    const nx = x * 0.0052;
    const ny = y * 0.0095;
    const v =
      0.5 +
      0.26 * Math.sin(nx * 1.3 + t * 0.35 + Math.cos(ny * 1.1)) +
      0.16 * Math.cos(ny * 1.8 - t * 0.24 + Math.sin(nx * 1.5)) +
      0.08 * Math.sin((nx - ny) * 2.2 + t * 0.18);
    return Math.max(0, Math.min(1, v));
  }

  function drawDitherBand(ctx, w, h, t, cell = 4, palette = "paper") {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y += cell) {
      const by = Math.floor(y / cell) & 3;
      for (let x = 0; x < w; x += cell) {
        const bx = Math.floor(x / cell) & 3;
        const lum = cloudLum(x, y, t);
        const threshold = BAYER4[by * 4 + bx];
        let r, g, b;

        if (palette === "wordmark") {
          // Crisp two-tone electric blue — brightens cleanly in dark mode!
          const isLight = lum > threshold * 0.72 + 0.26;
          if (isDark) {
            r = isLight ? 150 : 72;
            g = isLight ? 186 : 132;
            b = 255;
          } else {
            r = isLight ? 75 : 1;
            g = isLight ? 128 : 70;
            b = 252;
          }
        } else if (palette === "footer-top") {
          // Deep solid #0146FC with gentle lighter-blue clouds so white WANNA CONNECT? pops effortlessly!
          const isLight = lum > threshold * 0.75 + 0.28;
          if (isDark) {
            r = isLight ? 34 : 1;
            g = isLight ? 86 : 51;
            b = isLight ? 230 : 194;
          } else {
            r = isLight ? 52 : 1;
            g = isLight ? 110 : 70;
            b = 252;
          }
        } else {
          // Bottom band fades softly from blue clouds into current paper (#FAFAFA or #0A0B10)
          const fade = Math.min(1, (y / h) * 1.1);
          const isPaper = lum * 0.72 + fade * 0.45 > threshold * 0.92 + 0.12;
          if (isDark) {
            r = isPaper ? 10 : 1;
            g = isPaper ? 11 : 51;
            b = isPaper ? 16 : 194;
          } else {
            r = isPaper ? 250 : 1;
            g = isPaper ? 250 : 70;
            b = isPaper ? 250 : 252;
          }
        }

        for (let dy = 0; dy < cell && y + dy < h; dy++) {
          for (let dx = 0; dx < cell && x + dx < w; dx++) {
            const idx = ((y + dy) * w + (x + dx)) * 4;
            d[idx] = r;
            d[idx + 1] = g;
            d[idx + 2] = b;
            d[idx + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawWordmarkFrame(t) {
    const cw = wordCanvas.width;
    const ch = wordCanvas.height;
    wctx.imageSmoothingEnabled = false;
    drawDitherBand(wctx, cw, ch, t, 4, "wordmark");
    wctx.save();
    wctx.globalCompositeOperation = "destination-in";
    wctx.drawImage(maskCanvas, 0, 0);
    wctx.restore();
  }

  // ASCII experiment mini-canvas inside Open Source activity card
  const asciiCanvas = document.getElementById("ascii-canvas");
  const actx = asciiCanvas ? asciiCanvas.getContext("2d") : null;
  const ASCII_CHARS = " .:-=+*#%@";

  function drawAscii(t) {
    if (!asciiCanvas || !actx) return;
    if (asciiCanvas.parentElement && asciiCanvas.parentElement.hidden) return;
    const r = asciiCanvas.getBoundingClientRect();
    const w = Math.max(120, Math.floor(r.width || 620));
    const h = Math.max(96, Math.floor(r.height || 102));
    if (asciiCanvas.width !== w || asciiCanvas.height !== h) {
      asciiCanvas.width = w;
      asciiCanvas.height = h;
    }
    actx.fillStyle = isDark ? "#0B0E17" : "#F4F7FF";
    actx.fillRect(0, 0, w, h);
    actx.font = '10px "VT323", monospace';
    for (let y = 10; y < h; y += 10) {
      for (let x = 4; x < w; x += 8) {
        const v = cloudLum(x * 1.4, y * 1.4, t * 1.2);
        const ci = Math.min(ASCII_CHARS.length - 1, Math.floor(v * ASCII_CHARS.length));
        if (isDark) {
          actx.fillStyle = ci > 7 ? "#C7F268" : ci > 5 ? "#5A90FF" : "#56638F";
        } else {
          actx.fillStyle = ci > 7 ? "#0146FC" : ci > 5 ? "#4F7FFF" : "#A6B9F2";
        }
        actx.fillText(ASCII_CHARS[ci], x, y);
      }
    }
  }

  let lastFrame = 0;
  function renderLoop(now) {
    if (now - lastFrame > 33) {
      lastFrame = now;
      const t = paused ? 1.2 : now * 0.001;
      drawWordmarkFrame(t);
      drawDitherBand(fTop.getContext("2d"), fTop.width, fTop.height, t, 4, "footer-top");
      drawDitherBand(fBot.getContext("2d"), fBot.width, fBot.height, t + 1.4, 4, "footer-bottom");
      drawAscii(t);
    }
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  /* =========================================================
     3. LIVE AI REVIEW CHECKLIST ANIMATION (Juro Row 1)
     ========================================================= */
  const aiSteps = [
    { pct: 24, done: 0, active: 0 },
    { pct: 48, done: 1, active: 1 },
    { pct: 74, done: 2, active: 2 },
    { pct: 92, done: 3, active: 3 },
    { pct: 100, done: 4, active: -1 },
  ];
  let aiIdx = 1;
  const aiPctEl = document.getElementById("ai-pct");
  const aiFillEl = document.getElementById("ai-bar-fill");
  const aiItems = Array.from(document.querySelectorAll("#ai-list li"));

  function tickAI() {
    if (paused || !aiPctEl || !aiFillEl || !aiItems.length) return;
    const st = aiSteps[aiIdx];
    aiPctEl.textContent = `${st.pct}%`;
    aiFillEl.style.width = `${st.pct}%`;
    aiItems.forEach((li, i) => {
      li.classList.toggle("done", i < st.done);
      li.classList.toggle("active", i === st.active);
      li.querySelector(".afc-dot").textContent =
        i < st.done ? "✓" : i === st.active ? "●" : "○";
    });
    aiIdx = (aiIdx + 1) % aiSteps.length;
  }
  if (aiPctEl && aiFillEl && aiItems.length) {
    setInterval(tickAI, 2100);
  }

  /* =========================================================
     4. ABOUT ME: BLUE HALFTONE PORTRAIT + 3×3 DITHERED ARTIFACTS
     ========================================================= */
  const pCanvas = document.getElementById("portrait-canvas");
  const pctx = pCanvas.getContext("2d");
  function drawPortraitHalftone() {
    const w = 300;
    const h = 400;
    pCanvas.width = w;
    pCanvas.height = h;
    // Soft pale blue ocean & sky backdrop
    const sky = pctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#E4ECFF");
    sky.addColorStop(0.55, "#BBD0FF");
    sky.addColorStop(0.56, "#6D9BFF");
    sky.addColorStop(1, "#4077F5");
    pctx.fillStyle = sky;
    pctx.fillRect(0, 0, w, h);

    // Friendly minimal stylized portrait silhouette + halftone grid overlay
    pctx.fillStyle = "#FAFAFA";
    pctx.beginPath();
    pctx.ellipse(w / 2, h * 0.94, 118, 120, 0, Math.PI, 0);
    pctx.fill();
    pctx.fillStyle = "#0146FC";
    pctx.beginPath();
    pctx.arc(w / 2, h * 0.39, 54, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillStyle = "#FAFAFA";
    pctx.beginPath();
    pctx.arc(w / 2, h * 0.41, 44, 0, Math.PI * 2);
    pctx.fill();
    // Subtle smile
    pctx.strokeStyle = "#0146FC";
    pctx.lineWidth = 3;
    pctx.beginPath();
    pctx.arc(w / 2, h * 0.41, 20, 0.25, Math.PI - 0.25);
    pctx.stroke();

    // Halftone blue dot overlay for authentic editorial print feel
    pctx.fillStyle = "rgba(1, 70, 252, 0.26)";
    for (let y = 4; y < h; y += 6) {
      for (let x = 4; x < w; x += 6) {
        const r = 0.8 + ((x + y) % 12 === 0 ? 0.9 : 0.3);
        pctx.beginPath();
        pctx.arc(x, y, r, 0, Math.PI * 2);
        pctx.fill();
      }
    }
  }
  drawPortraitHalftone();

  const artifactItems = [
    { label: "SYSTEMS ARCHITECTURE", d: `<path d="M22 6h4v4h-4V6zm-4 4h12v4H18v-4zm2 4h8v24h-8V14zm-6 24h20v4H14v-4z"/>` },
    { label: "COMPUTE & HARDWARE", d: `<path d="M10 14h28v22H10V14zm4 4v14h20V18H14zm3 3h14v3H17v-3zm0 6h8v3h-8v-3z"/>` },
    { label: "AUTONOMOUS ROBOTICS", d: `<path d="M12 18l4-7h16l4 7h4v12h-5a3 3 0 0 1-6 0H19a3 3 0 0 1-6 0H8V18h4zm6-3l-2 4h16l-2-4H18z"/>` },
    { label: "EDGE & EMBEDDED AI", d: `<path d="M12 24a12 12 0 0 1 24 0v6H10v-4h2v-2zm24 4h6v3h-6v-3z"/>` },
    { label: "MUSIC & SYNTHESIS", d: `<path d="M30 8h4v4l-9 9a8 8 0 1 1-4-4l9-9zM16 28a4 4 0 1 0 0 .1z"/>` },
    { label: "GATEWAYS & PROTOCOLS", d: `<path d="M10 38V18a14 14 0 0 1 28 0v20h-8V20a6 6 0 0 0-12 0v18h-8z"/>` },
    { label: "COMPUTER VISION", d: `<path d="M8 15h8l2-4h12l2 4h8v20H8V15zm16 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z"/>` },
    { label: "DISTRIBUTED CLUSTERS", d: `<path d="M12 8h24v32H12V8zm4 4v5h6v-5h-6zm10 0v5h6v-5h-6zm-10 9v5h6v-5h-6zm10 0v5h6v-5h-6zm-5 9v10h6V30h-6z"/>` },
    { label: "AUDIO & NLP MODELS", d: `<path d="M10 26a14 14 0 0 1 28 0v10h-6V26a8 8 0 0 0-16 0v10h-6V26z"/>` },
  ];
  const artifactsGrid = document.getElementById("artifacts-grid");
  const artifactReadout = document.getElementById("artifacts-readout-text");
  if (artifactsGrid) {
    artifactsGrid.innerHTML = artifactItems
      .map(
        (item, idx) =>
          `<button type="button" class="artifact-cell" data-interest="${item.label}" data-idx="0${idx + 1}" aria-label="${item.label}"><svg viewBox="0 0 48 48" fill="#0146FC" shape-rendering="crispEdges">${item.d}</svg><span class="ac-idx">0${idx + 1}</span></button>`
      )
      .join("");
    const cells = Array.from(artifactsGrid.querySelectorAll(".artifact-cell"));
    cells.forEach((cell) => {
      const activate = () => {
        cells.forEach((c) => c.classList.toggle("is-active", c === cell));
        if (artifactReadout) {
          artifactReadout.textContent = `${cell.dataset.idx} // ${cell.dataset.interest}`;
        }
      };
      cell.addEventListener("pointerenter", activate);
      cell.addEventListener("focus", activate);
      cell.addEventListener("click", activate);
    });
  }

  /* =========================================================
     5. FIXED LEFT SIDEBAR ACTIVE STATE + FOOTER COLOR INVERSION
     ========================================================= */
  const navEl = document.getElementById("side-nav");
  const navLinks = Array.from(document.querySelectorAll(".side-nav-item"));
  const sections = navLinks.map((a) => document.getElementById(a.dataset.section)).filter(Boolean);
  const footerEl = document.getElementById("contact");

  function updateNav() {
    const vh = window.innerHeight;
    const mid = vh * 0.45;
    const atBottom =
      window.scrollY + vh >= document.documentElement.scrollHeight - 48;

    let activeId = "";
    if (atBottom) {
      activeId = "contact";
    } else {
      sections.forEach((sec) => {
        const r = sec.getBoundingClientRect();
        if (r.top <= mid) activeId = sec.id;
      });
    }

    navLinks.forEach((a) =>
      a.classList.toggle("active", a.dataset.section === activeId)
    );

    const fRect = footerEl.getBoundingClientRect();
    const navRect = navEl.getBoundingClientRect();
    const navCenterY = navRect.top + navRect.height / 2;
    navEl.classList.toggle("on-dark", fRect.top <= navCenterY);
  }
  window.addEventListener("scroll", updateNav, { passive: true });
  updateNav();

  /* =========================================================
     6. "READ MORE" CURSOR TOOLTIP + SPEAKING HOVER PREVIEW
     ========================================================= */
  const readTip = document.getElementById("read-more-tip");
  document.querySelectorAll("[data-read-more]").forEach((el) => {
    el.addEventListener("pointerenter", () => readTip.classList.add("show"));
    el.addEventListener("pointerleave", () => readTip.classList.remove("show"));
    el.addEventListener("pointermove", (e) => {
      readTip.style.transform = `translate3d(${e.clientX + 14}px, ${e.clientY + 14}px, 0)`;
    });
  });

  const speakPreview = document.getElementById("speak-preview");
  const spCanvas = document.getElementById("speak-preview-canvas");
  const spctx = spCanvas.getContext("2d");
  const previewThemes = {
    figma: { bg: "#0146FC", fg: "#C7F268", title: "FIGMA → AI AGENTS" },
    uxcel: { bg: "#141418", fg: "#FF8A2B", title: "UXCEL WORKSHOP" },
    hatch: { bg: "#1B2A4A", fg: "#FAFAFA", title: "HATCH BERLIN" },
    chaos: { bg: "#0F3F2F", fg: "#CBF271", title: "CHAOS TO COMPONENTS" },
    reviews: { bg: "#2B1F4F", fg: "#FFE047", title: "LIVE REVIEWS" },
  };
  document.querySelectorAll(".speak-row").forEach((row) => {
    row.addEventListener("pointerenter", () => {
      const th = previewThemes[row.dataset.preview] || previewThemes.figma;
      spctx.fillStyle = th.bg;
      spctx.fillRect(0, 0, 280, 175);
      spctx.fillStyle = th.fg;
      spctx.font = '700 22px "Pixelify Sans", monospace';
      spctx.fillText(th.title, 20, 94);
      speakPreview.classList.add("show");
    });
    row.addEventListener("pointerleave", () => speakPreview.classList.remove("show"));
    row.addEventListener("pointermove", (e) => {
      speakPreview.style.transform = `translate3d(${e.clientX + 18}px, ${e.clientY - 90}px, 0)`;
    });
  });

  /* =========================================================
     7. RETRO OS EXPANDED CASE STUDY MODAL
     ========================================================= */
  const CASE_DATA = {
    sentrix: {
      bar: "WORK / SENTRIX ROBOTICS PVT. LTD.",
      title: "AI INTERN · SENTRIX ROBOTICS",
      year: "2026 — Present",
      context: "AI Intern",
      collab: "Applied AI Team",
      tools: "NLP, CV, LLMs",
      tabs: {
        overview: "Currently working as an AI Intern at Sentrix Robotics Pvt. Ltd. in Chennai, contributing to applied Artificial Intelligence systems across robotics and intelligent software.",
        problem: "Translating research-grade NLP, Computer Vision, and LLM capabilities into reliable pipelines that operate under real-world constraints.",
        did: "Working across applied NLP, Computer Vision, and LLM-driven system workflows. (Expand with concrete shipped deliverables anytime.)",
        impact: "Active role — August 2026 to Present in Chennai, India.",
      },
    },
    cair: {
      bar: "WORK / CAIR, IIT MANDI",
      title: "SUMMER RESEARCH INTERN · CAIR",
      year: "2026 — Present",
      context: "Summer Research Intern",
      collab: "CAIR Lab, IIT Mandi",
      tools: "AI & Robotics Research",
      tabs: {
        overview: "Summer Research Intern at the Centre for Artificial Intelligence and Robotics (CAIR), Indian Institute of Technology Mandi.",
        problem: "Exploratory research project details will be published once milestones are ready to share.",
        did: "Researching at the intersection of AI and robotics inside CAIR, IIT Mandi.",
        impact: "Reach out directly via prakhar.sahu.2701@gmail.com for more context on this work.",
      },
    },
    scorp: {
      bar: "WORK / SCORP TECH INNOVATIONS",
      title: "BACKEND INTERN · SCORP TECH",
      year: "May – Jul 2025",
      context: "Backend Intern (3 mos)",
      collab: "Engineering Team",
      tools: "Server-side Systems",
      tabs: {
        overview: "Worked as a Backend Intern at Scorp Tech Innovations Pvt. Ltd. for three months, building and supporting production server-side software.",
        problem: "Supporting dependable backend workflows, APIs, and internal data processing paths.",
        did: "Built and maintained server-side services and backend workflow integrations across the engineering stack.",
        impact: "Strengthened practical foundations in backend reliability and production software delivery.",
      },
    },
    "cost-router": {
      bar: "GITHUB / PRAKHARSAHUP/COST-ROUTER",
      title: "COST-ROUTER · LANGGRAPH ROUTING",
      year: "2026",
      context: "Open Source · Python",
      collab: "Solo Build",
      tools: "Python, LangGraph, SQLite",
      tabs: {
        overview: "Cost-aware LLM routing for LangGraph agents. Routes every agent step to a cheap or expensive model based on task difficulty and remaining budget.",
        problem: "Sending every agent step to frontier models inflates inference spend, while blind cheap routing fails on complex reasoning and malformed structured outputs.",
        did: "Built a heuristic difficulty scorer (prompt length, reasoning cues, historical failure rates), a thread-safe USD budget ledger with soft/hard-stop modes, retry-escalate fallback, SQLite audit logging, and a 3-condition Pareto benchmark harness.",
        impact: "View the full source and benchmark harness at github.com/prakharsahup/Cost-Router.",
      },
    },
    "cate-pi": {
      bar: "GITHUB / PRAKHARSAHUP/CATE_PI",
      title: "CATE-π · TACTILE-EXPERT π-VLA",
      year: "2026",
      context: "Open Source · Robotics",
      collab: "Solo Research Build",
      tools: "Python, NVIDIA Isaac Lab",
      tabs: {
        overview: "Contact-Aware Tactile-Expert π-VLA uniting PaliGemma π0, Tactile-VLA, and TacVLA contact gating inside NVIDIA Isaac Lab.",
        problem: "Dexterous manipulation requires force sensitivity during contact, but raw tactile tokens inject noise during free-space approach phases.",
        did: "Integrated a spatio-temporal tactile encoder, continuous [position, force] action expert, Chain-of-Thought failure recovery head, and attention-level contact gating.",
        impact: "Source and architecture docs at github.com/prakharsahup/Cate_Pi.",
      },
    },
    cocktailflow: {
      bar: "GITHUB / PRAKHARSAHUP/COCKTAILFLOW",
      title: "COCKTAILFLOW · AUDIO PIPELINE",
      year: "2026",
      context: "Open Source · Audio ML",
      collab: "Solo Build",
      tools: "Python, PyTorch, Streamlit",
      tabs: {
        overview: "A three-stage deep-learning pipeline solving the cocktail party problem: separate overlapping voices, diarize who spoke when, and convert voice — trainable on a CPU.",
        problem: "Multi-speaker recordings tangle overlapping speech waveforms, making transcription and speaker conversion fragile without modular separation.",
        did: "Built the end-to-end 16 kHz mono PyTorch pipeline with an interactive Streamlit demo and automated test suite (39 passing tests).",
        impact: "Explore the code and demo at github.com/prakharsahup/CocktailFlow.",
      },
    },
    "arxiv-search": {
      bar: "GITHUB / SEMANTIC-SEARCH-ENGINE",
      title: "ARXIV SEMANTIC SEARCH ENGINE",
      year: "2026",
      context: "Open Source · NLP",
      collab: "Solo Build",
      tools: "Python, Embeddings, NLP",
      tabs: {
        overview: "A full-stack, domain-specific semantic search engine designed to explore and discover academic machine learning papers from arXiv.",
        problem: "Keyword matching misses relevant research when papers describe the same concept with different terminology.",
        did: "Indexed arXiv ML paper semantics using dense transformer embeddings so intent-level queries like \"robots that learn\" surface RL robotics papers.",
        impact: "Full repository at github.com/prakharsahup/Semantic-Search-Engine-for-Research-Papers.",
      },
    },
    kvarter: {
      bar: "DEMO / KVARTER — PREFIX-AWARE LLM ROUTER",
      title: "KVARTER · KV-CACHE LOCALITY ROUTER",
      year: "2026",
      context: "Demo Project · Inference",
      collab: "Solo Architecture",
      tools: "Go, vLLM, gRPC",
      tabs: {
        overview: "A lightweight Layer-7 inference router that tracks radix-tree prompt prefixes across a pool of vLLM workers, routing repeat system prompts and RAG contexts straight to warm KV-cache memory.",
        problem: "Round-robin load balancing destroys KV-cache locality in multi-turn and agentic LLM workloads, forcing repeated prefill compute and spiking tail TTFT under bursty traffic.",
        did: "Sketched a lock-free prefix ring in Go with bounded memory eviction, health-aware spillover when a warm replica saturates, and gRPC streaming metrics to feed autoscaling.",
        impact: "Simulated workload replay shows 41% lower median TTFT and 88%+ prefix cache hit rate compared to naive round-robin routing. (Demo showcase metrics — replace with your exact build.)",
      },
    },
    raftkit: {
      bar: "DEMO / RAFTKIT — DETERMINISTIC CONSENSUS LAB",
      title: "RAFTKIT · FAULT-INJECTABLE RAFT",
      year: "2026",
      context: "Demo Project · Systems",
      collab: "Solo Build",
      tools: "Go, Raft, Protobuf",
      tabs: {
        overview: "A deterministic Raft implementation built for clarity and chaos testing — featuring replayable message queues, snapshot compaction, and one-click partition injection.",
        problem: "Consensus bugs hide in rare timing interleavings: split votes during staggered restarts, stale AppendEntries after leader stepdown, or dropped snapshot ACKs.",
        did: "Built a seeded virtual network layer so every failure scenario reproduces identically from a single seed integer, paired with structured term-by-term log traces.",
        impact: "Passes linearizability checks across 500+ randomized partition schedules with zero split-brains. (Demo showcase — swap with your own repo details.)",
      },
    },
    scalepod: {
      bar: "DEMO / SCALEPOD — GPU K8S AUTOSCALER",
      title: "SCALEPOD · VRAM-AWARE OPERATOR",
      year: "2025",
      context: "Demo Project · Infra",
      collab: "Solo Operator",
      tools: "Kubernetes, Go, Prometheus",
      tabs: {
        overview: "A custom Kubernetes operator that replaces noisy CPU-based HPA rules with real LLM serving signals: KV-cache VRAM saturation, pending request queue depth, and time-between-tokens SLOs.",
        problem: "GPU inference pods can sit at 12% host CPU while their GPU memory is completely saturated and p99 latency balloons — standard autoscalers react far too late or scale down prematurely.",
        did: "Designed a CRD controller scraping vLLM Prometheus gauges, hysteresis damping windows to prevent thrashing, and graceful drain hooks before terminating active streams.",
        impact: "Cuts idle GPU reservation cost by ~32% in synthetic burst profiles while keeping p95 latency steady. (Demo showcase metrics.)",
      },
    },
    tokenpulse: {
      bar: "DEMO / TOKENPULSE — QUANTIZATION PROFILER",
      title: "TOKENPULSE · STREAMING BENCHMARKS",
      year: "2025",
      context: "Demo Project · Inference",
      collab: "Solo Tooling",
      tools: "CUDA, Python, Benchmarks",
      tabs: {
        overview: "An apples-to-apples profiler comparing FP16, INT8, and AWQ-4bit open-weight checkpoints across throughput, peak VRAM allocation, and perplexity drift on standardized prompt suites.",
        problem: "Choosing a quantization recipe from scattered forum posts leads to bad tradeoffs — unexpected VRAM spikes on long contexts or silent accuracy regressions on reasoning tasks.",
        did: "Created reproducible CLI benchmark manifests, automated warm-up passes, memory-bandwidth utilization plots, and exportable JSON summaries for CI regression tracking.",
        impact: "Surfaces a 2.9× tok/s gain with AWQ-4bit at 5.1 GB VRAM and only +0.14 perplexity delta on Llama-3.1-8B. (Demo showcase metrics.)",
      },
    },
    "ai-review": {
      bar: "JURO / AI-ASSISTED REVIEW FOR CONTRACTS",
      title: "AI-ASSISTED REVIEW FOR CONTRACTS",
      year: "2026",
      context: "Staff Product Designer",
      collab: "Eng, PM, Legal Ops",
      tools: "Figma, React, Motion",
      tabs: {
        overview: "Led end-to-end design for Juro’s playbook-driven AI Review experience—turning manual redlining into a guided, transparent review workflow.",
        problem: "In-house legal teams spent hours manually checking incoming contracts against company playbooks while switching between documents and static PDFs.",
        did: "Designed the inline clause triage UI, interactive progress checklist, redline suggestions, and shipped motion prototypes straight to production.",
        impact: "Significantly reduced contract review turnaround time while building trust through explainable AI recommendations.",
      },
    },
    "viewing-mode": {
      bar: "JURO / VIEWING MODE",
      title: "PREVIEWING DOCUMENTS AS THE OTHER PARTY",
      year: "2026",
      context: "Solo Design & Code",
      collab: "Shipped independently",
      tools: "TypeScript, React",
      tabs: {
        overview: "A lightweight preview mode allowing legal and sales teams to see the exact contract experience their counterparty receives.",
        problem: "Senders were anxious before hitting send because they couldn't verify hidden fields, signature blocks, or redactions from the recipient's side.",
        did: "Designed, coded, and shipped the full feature solo in under a week with a clean dropdown switcher and read-only banner.",
        impact: "Eliminated guesswork before sending contracts and became one of the most praised quality-of-life updates.",
      },
    },
    "word-addin": {
      bar: "JURO / MICROSOFT WORD ADD-IN",
      title: "SYNCING JURO & MICROSOFT WORD",
      year: "2025 – 2026",
      context: "0 → 1 Product Design",
      collab: "Eng, PM",
      tools: "Figma, Office JS",
      tabs: {
        overview: "Built a native Microsoft Word sidebar bringing Juro's AI Review, comments, and playbook checks directly into Word.",
        problem: "Counterparties still love negotiating in `.docx`. Teams were losing version history every time documents left Juro.",
        did: "Crafted compact sidebar patterns, conflict-free sync states, and one-click redline application optimized for tight horizontal space.",
        impact: "Closed the loop between browser-based contract automation and legacy Word workflows.",
      },
    },
    "design-system": {
      bar: "JURO / AI-READY DESIGN SYSTEM",
      title: "MAKING OUR DESIGN SYSTEM WORK WITH AI",
      year: "2026",
      context: "Systems Architecture",
      collab: "Frontend & Design",
      tools: "Figma, GitHub, MCP",
      tabs: {
        overview: "Connected Figma tokens, component docs, and production code so engineers and AI coding agents stay in lockstep.",
        problem: "Design systems break down when AI agents hallucinate styles or miss established component constraints.",
        did: "Structured semantic tokens, context docs, and an automated Figma ↔ GitHub sync workflow.",
        impact: "Faster PR velocity and dramatically higher UI fidelity from AI-assisted commits.",
      },
    },
  };

  const backdrop = document.getElementById("modal-backdrop");
  const osTitle = document.getElementById("os-title-text");
  const osH3 = document.getElementById("os-h3");
  const osMeta = document.getElementById("os-meta-grid");
  const osPanel = document.getElementById("os-panel");
  const osTabs = Array.from(document.querySelectorAll(".os-tab"));
  let currentCase = null;

  function openCase(id) {
    const data = CASE_DATA[id] || CASE_DATA["kvarter"];
    currentCase = data;
    osTitle.textContent = data.bar;
    const tbDot = document.getElementById("os-tb-dot");
    if (tbDot) tbDot.textContent = data.title.charAt(0).toUpperCase();
    osH3.textContent = data.title;
    osMeta.innerHTML = `
      <div><span>CONTEXT</span><strong>${data.context}</strong></div>
      <div><span>YEAR</span><strong>${data.year}</strong></div>
      <div><span>COLLABORATORS</span><strong>${data.collab}</strong></div>
      <div><span>TOOLS</span><strong>${data.tools}</strong></div>
    `;
    setTab("overview");
    backdrop.hidden = false;
  }

  function setTab(tab) {
    if (!currentCase) return;
    osTabs.forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    osPanel.textContent = currentCase.tabs[tab] || "";
  }

  osTabs.forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  document.querySelectorAll("[data-open-case]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("[data-stop-card]")) return;
      e.stopPropagation();
      openCase(el.dataset.openCase);
    });
  });

  /* =========================================================
     7B. INTERACTIVE PROJECTS: FILTERS, GLOW, RAFT & QUANT DEMO
     ========================================================= */
  const pfBtns = Array.from(document.querySelectorAll(".pf-btn"));
  const pCards = Array.from(document.querySelectorAll(".pcard"));

  pfBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter;
      pfBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      pCards.forEach((card) => {
        const match = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-filtered-out", !match);
      });
    });
  });

  // Cursor-tracking radial spotlight glow on ALL unified fx cards across the entire site
  document.querySelectorAll(".pcard, [data-fx-card]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    });
  });

  // COST-ROUTER live difficulty / routing telemetry shimmer
  const kvWorkers = Array.from(document.querySelectorAll(".kv-worker"));
  const kvHashEl = document.getElementById("kv-hash");
  const kvHitEl = document.getElementById("kv-hit");
  const kvTtftEl = document.getElementById("kv-ttft");
  const kvRpsEl = document.getElementById("kv-rps");
  const crStates = [
    { diff: "0.34 · LOW", hit: 0, hash: "ledger:sqlite", policy: "HARD-STOP", audit: "SQLITE" },
    { diff: "0.58 · MID", hit: 1, hash: "retry:escalate", policy: "SOFT-STOP", audit: "SQLITE" },
    { diff: "0.89 · HIGH", hit: 2, hash: "route:frontier", policy: "BUDGET-OK", audit: "PARETO" },
  ];
  let kvTick = 0;
  if (kvWorkers.length && !paused) {
    setInterval(() => {
      kvTick++;
      const st = crStates[kvTick % crStates.length];
      kvWorkers.forEach((w, i) => {
        const isHit = i === st.hit;
        w.classList.toggle("is-hit", isHit);
        const pct = isHit ? 84 : i === 0 ? 48 : 22;
        w.querySelector("i").style.width = `${pct}%`;
        w.querySelector("b").textContent = isHit ? "HIT" : `${pct}%`;
      });
      if (kvHashEl) kvHashEl.textContent = st.hash;
      if (kvHitEl) kvHitEl.textContent = st.policy;
      if (kvTtftEl) kvTtftEl.textContent = st.audit;
      if (kvRpsEl) kvRpsEl.textContent = st.diff;
    }, 2400);
  }

  // CATE-π interactive contact-aware tactile gate toggle
  const cateBtn = document.getElementById("cate-gate-btn");
  const cateSim = document.getElementById("cate-sim");
  const cateTacBox = document.getElementById("cate-tactile-box");
  const cateGateLbl = document.getElementById("cate-gate-lbl");
  const cateTacWire = document.getElementById("cate-tac-wire");
  const cateAction = document.getElementById("cate-action");
  const catePhase = document.getElementById("cate-phase");
  let cateContact = false;
  if (cateBtn && cateSim) {
    cateBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      cateContact = !cateContact;
      cateSim.classList.toggle("is-contact", cateContact);
      cateTacBox?.classList.toggle("is-contact", cateContact);
      cateTacWire?.classList.toggle("is-active", cateContact);
      if (cateGateLbl) cateGateLbl.textContent = cateContact ? "ACTIVE" : "MASKED";
      if (cateAction) cateAction.textContent = cateContact ? "[ ΔPOS + FORCE ] · GRASP" : "[ ΔPOS ] · FREE SPACE";
      if (catePhase) catePhase.innerHTML = cateContact ? "PHASE <strong>CONTACT</strong>" : "PHASE <strong>APPROACH</strong>";
    });
  }

  // arXiv Semantic Search interactive query preset switcher
  const arxivBtns = Array.from(document.querySelectorAll(".quant-switch .q-btn[data-query]"));
  const ARXIV_QUERIES = {
    rl: {
      q: '"robots that learn"',
      rows: [
        ["Reinforcement Learning for Locomotion", "94%", "0.94"],
        ["Sim-to-Real Policy Transfer", "86%", "0.86"],
        ["Dexterous Manipulation via RL", "79%", "0.79"],
      ],
    },
    kv: {
      q: '"fast llm prefix cache"',
      rows: [
        ["PagedAttention & KV Memory Mgmt", "95%", "0.95"],
        ["Radix-Tree Prefix Sharing in Serving", "90%", "0.90"],
        ["Disaggregated Prefill/Decode Routing", "84%", "0.84"],
      ],
    },
    vla: {
      q: '"tactile robotic grasp"',
      rows: [
        ["Contact-Aware Tactile VLA Models", "96%", "0.96"],
        ["Flow-Matching Action Experts (π0)", "89%", "0.89"],
        ["Force-Guided Failure Recovery", "81%", "0.81"],
      ],
    },
  };
  arxivBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const data = ARXIV_QUERIES[btn.dataset.query];
      if (!data) return;
      arxivBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      const qEl = document.getElementById("arxiv-q-text");
      if (qEl) qEl.textContent = data.q;
      data.rows.forEach(([title, width, score], i) => {
        const idx = i + 1;
        const t = document.getElementById(`arxiv-t${idx}`);
        const b = document.getElementById(`arxiv-b${idx}`);
        const s = document.getElementById(`arxiv-s${idx}`);
        if (t) t.textContent = title;
        if (b) b.style.width = width;
        if (s) s.textContent = score;
      });
    });
  });

  /* =========================================================
     7C. OPENSOURCE REAL GITHUB CONTRIBUTION HEATMAP (prakharsahup)
     ========================================================= */
  const contribCanvas = document.getElementById("contrib-canvas");
  const heatTip = document.getElementById("oss-heat-tip");
  const WEEKS = 52;
  const DAYS = 7;
  // Exact contribution levels scraped from github.com/users/prakharsahup/contributions (2025-12-28 → 2026-12-26)
  const REAL_LEVELS = "00000000000000000010000000000000000000111000000001000000000041000000000000000030000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000020000000000000000001220410000142020104110031100001000014000000000000000000000000010000100010000001001110001310";
  let contribGrid = [];

  function buildContribData() {
    contribGrid = [];
    const start = new Date("2025-12-28T00:00:00Z");
    const tail = REAL_LEVELS.slice(-(WEEKS * DAYS));
    const offset = REAL_LEVELS.length - tail.length;
    for (let w = 0; w < WEEKS; w++) {
      const col = [];
      for (let d = 0; d < DAYS; d++) {
        const idx = w * DAYS + d;
        const level = Number(tail[idx] || "0");
        const dt = new Date(start.getTime() + (offset + idx) * 86400000);
        col.push({ level, date: dt.toISOString().slice(0, 10) });
      }
      contribGrid.push(col);
    }
  }
  buildContribData();

  function drawContribHeatmap() {
    if (!contribCanvas || !contribGrid.length) return;
    const wrap = contribCanvas.parentElement;
    const minW = window.innerWidth <= 680 ? 640 : 300;
    const logicalW = Math.max(minW, Math.floor(wrap.clientWidth || 660));
    const gap = 4;
    const cell = Math.max(4, Math.floor((logicalW - gap * (WEEKS - 1)) / WEEKS));
    const drawW = WEEKS * cell + (WEEKS - 1) * gap;
    const drawH = DAYS * cell + (DAYS - 1) * gap;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    contribCanvas.width = drawW * dpr;
    contribCanvas.height = drawH * dpr;
    contribCanvas.style.width = window.innerWidth <= 680 ? `${drawW}px` : "100%";
    contribCanvas.style.height = `${drawH}px`;

    const ctx = contribCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, drawW, drawH);

    const palette = isDark
      ? ["#151B2E", "#193A8A", "#0146FC", "#5A90FF", "#C7F268"]
      : ["#EDF1F8", "#C8DAFF", "#74A2FF", "#0146FC", "#002A9C"];
    const r = Math.min(2, cell * 0.22);
    for (let w = 0; w < WEEKS; w++) {
      for (let d = 0; d < DAYS; d++) {
        const level = contribGrid[w][d].level;
        const x = w * (cell + gap);
        const y = d * (cell + gap);
        ctx.fillStyle = palette[level];
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(x, y, cell, cell, r);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, cell, cell);
        }
      }
    }
    contribCanvas._geom = { cell, gap, drawW, drawH };
  }

  drawContribHeatmap();
  window.addEventListener("resize", drawContribHeatmap);

  if (contribCanvas && heatTip) {
    contribCanvas.addEventListener("pointermove", (e) => {
      const g = contribCanvas._geom;
      if (!g) return;
      const r = contribCanvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * g.drawW;
      const y = ((e.clientY - r.top) / r.height) * g.drawH;
      const w = Math.floor(x / (g.cell + g.gap));
      const d = Math.floor(y / (g.cell + g.gap));
      if (w >= 0 && w < WEEKS && d >= 0 && d < DAYS) {
        const cell = contribGrid[w][d];
        const labels = ["No activity", "Light activity", "Moderate", "High", "Peak"];
        heatTip.hidden = false;
        heatTip.textContent = `${cell.date} · ${labels[cell.level]}`;
        heatTip.style.left = `${Math.max(54, Math.min(r.width - 54, e.clientX - r.left))}px`;
        heatTip.style.top = `${Math.max(8, e.clientY - r.top)}px`;
      } else {
        heatTip.hidden = true;
      }
    });
    contribCanvas.addEventListener("pointerleave", () => (heatTip.hidden = true));
  }

  // Toggle between HEATMAP and live ASCII FIELD
  const actModeBtns = Array.from(document.querySelectorAll(".act-mode-btn"));
  const heatWrap = document.getElementById("oss-heatmap-wrap");
  const asciiWrap = document.getElementById("oss-ascii-wrap");
  actModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const isHeat = btn.dataset.actMode === "heatmap";
      actModeBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (heatWrap) heatWrap.hidden = !isHeat;
      if (asciiWrap) asciiWrap.hidden = isHeat;
      if (isHeat) drawContribHeatmap();
    });
  });
  document.getElementById("os-close").addEventListener("click", () => (backdrop.hidden = true));
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) backdrop.hidden = true;
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") backdrop.hidden = true;
  });

  // Copy email feedback
  const copyBtn = document.getElementById("copy-email");
  const copyHint = document.getElementById("copy-hint");
  if (copyBtn && copyHint) {
    copyBtn.addEventListener("click", () => {
      navigator.clipboard?.writeText("prakhar.sahu.2701@gmail.com").catch(() => {});
      copyBtn.classList.add("is-copied");
      copyHint.textContent = "COPIED ✓";
      setTimeout(() => {
        copyBtn.classList.remove("is-copied");
        copyHint.textContent = "COPY";
      }, 1800);
    });
  }

  /* =========================================================
     8. #1 PIXEL CROSS TRAIL + #3 MAGNETIC PIXEL BRACKETS
     ========================================================= */
  const fxCanvas = document.getElementById("fx-canvas");
  const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;
  const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const fxTrail = [];
  const bracket = {
    x: -100,
    y: -100,
    w: 28,
    h: 28,
    tx: -100,
    ty: -100,
    tw: 28,
    th: 28,
    seen: false,
    snapped: false,
    onDark: false,
  };
  const SNAP_SELECTOR = "a, button, .artifact-cell";

  function fitFxCanvas() {
    if (!fxCanvas) return;
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }

  if (fxCanvas && fxCtx && isFinePointer) {
    fitFxCanvas();
    window.addEventListener("resize", fitFxCanvas);

    window.addEventListener(
      "pointermove",
      (e) => {
        if (paused) return;
        const x = e.clientX;
        const y = e.clientY;
        bracket.seen = true;

        // Detect if over the blue footer band so trail & brackets invert to crisp white
        const fRect = footerEl.getBoundingClientRect();
        bracket.onDark = y >= fRect.top && y <= fRect.bottom - 100;

        // #1 Pixel Cross Trail
        const last = fxTrail[fxTrail.length - 1];
        if (!last || Math.hypot(x - last.x, y - last.y) > 9) {
          fxTrail.push({ x, y, a: 0.72, dark: bracket.onDark });
          if (fxTrail.length > 22) fxTrail.shift();
        }

        // #3 Magnetic Pixel Brackets snap around interactive controls
        const target = e.target.closest ? e.target.closest(SNAP_SELECTOR) : null;
        if (
          target &&
          !target.classList.contains("work-card") &&
          !target.classList.contains("pcard") &&
          !target.classList.contains("work-card-fx") &&
          !target.classList.contains("oss-repo") &&
          !target.classList.contains("rel-row") &&
          !target.classList.contains("ledger-row") &&
          !target.classList.contains("artifact-cell")
        ) {
          const r = target.getBoundingClientRect();
          bracket.tx = r.left + r.width / 2;
          bracket.ty = r.top + r.height / 2;
          bracket.tw = r.width + 12;
          bracket.th = r.height + 10;
          bracket.snapped = true;
        } else {
          bracket.tx = x;
          bracket.ty = y;
          bracket.tw = 26;
          bracket.th = 26;
          bracket.snapped = false;
        }
      },
      { passive: true }
    );

    window.addEventListener("pointerleave", () => {
      bracket.seen = false;
    });
  }

  /* =========================================================
     9B. SCROLL ANIMATION BUNDLE
         (Line Reveals + Clip-Path Cards + About Parallax)
     ========================================================= */
  const workFrames = Array.from(document.querySelectorAll(".work-frame"));
  const portraitCanvasEl = document.getElementById("portrait-canvas");
  const aboutSection = document.getElementById("about");

  // Once-only staggered reveals for copy & speaking/cert rows
  const revealEls = Array.from(
    document.querySelectorAll(".job-copy p, .section-intro, .section-intro-stack p, .speak-row, .about-copy p")
  );
  if (!paused && "IntersectionObserver" in window) {
    revealEls.forEach((el) => el.classList.add("scroll-reveal"));
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
    );
    revealEls.forEach((el) => revealObs.observe(el));
  }

  function updateScrollChoreography(sy, pageProg) {
    if (paused) {
      workFrames.forEach((wf) => (wf.style.clipPath = "inset(0% 0% 0% 0% round 8px)"));
      if (portraitCanvasEl) portraitCanvasEl.style.transform = "";
      return;
    }

    const vh = window.innerHeight;

    // 2) Expanding clip-path reveal on legacy .work-frame cards if present
    workFrames.forEach((wf) => {
      const r = wf.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.55)));
      const eased = 1 - Math.pow(1 - t, 3);
      const insetV = (1 - eased) * 10;
      const insetH = (1 - eased) * 6;
      wf.style.clipPath = `inset(${insetV.toFixed(2)}% ${insetH.toFixed(2)}% ${insetV.toFixed(2)}% ${insetH.toFixed(2)}% round 8px)`;
    });

    // 3) Subtle inner-frame parallax on the halftone portrait canvas so .fx-card hover lift never conflicts
    if (aboutSection && portraitCanvasEl) {
      const ar = aboutSection.getBoundingClientRect();
      const ap = Math.max(-1, Math.min(1, (vh * 0.5 - (ar.top + ar.height * 0.35)) / vh));
      portraitCanvasEl.style.transform = `scale(1.06) translate3d(0, ${(ap * -10).toFixed(1)}px, 0)`;
    }
  }

  /* =========================================================
     10. #13 SCROLL-LINKED DITHER GRADIENT CURTAIN
     ========================================================= */
  const curtainCanvas = document.getElementById("dither-curtain-canvas");
  const cCtx = curtainCanvas ? curtainCanvas.getContext("2d") : null;
  let lastCurtainP = -1;

  function fitCurtain() {
    if (!curtainCanvas) return;
    curtainCanvas.width = Math.max(320, Math.floor(window.innerWidth));
    curtainCanvas.height = 96;
    lastCurtainP = -1;
  }
  fitCurtain();
  window.addEventListener("resize", fitCurtain);

  function drawDitherCurtain() {
    if (!curtainCanvas || !cCtx) return;
    const rect = curtainCanvas.getBoundingClientRect();
    const vh = window.innerHeight;
    const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.85)));
    const quantized = Math.round(progress * 60) / 60;
    if (quantized === lastCurtainP) return;
    lastCurtainP = quantized;

    const w = curtainCanvas.width;
    const h = curtainCanvas.height;
    const cell = 4;
    const img = cCtx.createImageData(w, h);
    const d = img.data;

    for (let y = 0; y < h; y += cell) {
      const by = Math.floor(y / cell) & 3;
      const vGrad = y / h; // top = paper, bottom = solid #0146FC
      for (let x = 0; x < w; x += cell) {
        const bx = Math.floor(x / cell) & 3;
        const threshold = BAYER4[by * 4 + bx];
        const ratio = Math.max(0, Math.min(1, vGrad * 0.92 + quantized * 0.55 - 0.18));
        const isBlue = ratio > threshold;
        const r = isBlue ? (isDark ? 1 : 1) : (isDark ? 10 : 250);
        const g = isBlue ? (isDark ? 51 : 70) : (isDark ? 11 : 250);
        const b = isBlue ? (isDark ? 194 : 252) : (isDark ? 16 : 250);
        for (let dy = 0; dy < cell && y + dy < h; dy++) {
          for (let dx = 0; dx < cell && x + dx < w; dx++) {
            const i = ((y + dy) * w + (x + dx)) * 4;
            d[i] = r;
            d[i + 1] = g;
            d[i + 2] = b;
            d[i + 3] = 255;
          }
        }
      }
    }
    cCtx.putImageData(img, 0, 0);
  }

  // Unified lightweight animation tick for #1, #3, #5, and #13
  function fxLoop() {
    if (fxCanvas && fxCtx && isFinePointer) {
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

      if (!paused) {
        // #1 Pixel Cross Trail
        for (let i = fxTrail.length - 1; i >= 0; i--) {
          const p = fxTrail[i];
          p.a -= 0.036;
          if (p.a <= 0) {
            fxTrail.splice(i, 1);
            continue;
          }
          fxCtx.strokeStyle = p.dark
            ? `rgba(255, 255, 255, ${p.a.toFixed(2)})`
            : isDark
            ? `rgba(90, 144, 255, ${p.a.toFixed(2)})`
            : `rgba(1, 70, 252, ${p.a.toFixed(2)})`;
          fxCtx.lineWidth = 1.5;
          const s = 3.5;
          fxCtx.beginPath();
          fxCtx.moveTo(p.x - s, p.y - s);
          fxCtx.lineTo(p.x + s, p.y + s);
          fxCtx.moveTo(p.x + s, p.y - s);
          fxCtx.lineTo(p.x - s, p.y + s);
          fxCtx.stroke();
        }

        // #3 Magnetic Pixel Brackets
        if (bracket.seen) {
          const ease = 0.2;
          bracket.x += (bracket.tx - bracket.x) * ease;
          bracket.y += (bracket.ty - bracket.y) * ease;
          bracket.w += (bracket.tw - bracket.w) * ease;
          bracket.h += (bracket.th - bracket.h) * ease;

          const l = bracket.x - bracket.w / 2;
          const r = bracket.x + bracket.w / 2;
          const t = bracket.y - bracket.h / 2;
          const b = bracket.y + bracket.h / 2;
          const k = bracket.snapped ? 8 : 6;

          fxCtx.strokeStyle = bracket.onDark
            ? "rgba(255, 255, 255, 0.9)"
            : bracket.snapped
            ? (isDark ? "#5A90FF" : "#0146FC")
            : isDark
            ? "rgba(90, 144, 255, 0.65)"
            : "rgba(1, 70, 252, 0.55)";
          fxCtx.lineWidth = bracket.snapped ? 2 : 1.5;
          fxCtx.beginPath();
          fxCtx.moveTo(l, t + k); fxCtx.lineTo(l, t); fxCtx.lineTo(l + k, t);
          fxCtx.moveTo(r - k, t); fxCtx.lineTo(r, t); fxCtx.lineTo(r, t + k);
          fxCtx.moveTo(l, b - k); fxCtx.lineTo(l, b); fxCtx.lineTo(l + k, b);
          fxCtx.moveTo(r - k, b); fxCtx.lineTo(r, b); fxCtx.lineTo(r, b - k);
          fxCtx.stroke();
        }
      }
    }

    const sy = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pageProg = Math.max(0, Math.min(1, sy / maxScroll));

    updateScrollChoreography(sy, pageProg);
    drawDitherCurtain();

    requestAnimationFrame(fxLoop);
  }
  requestAnimationFrame(fxLoop);

  /* =========================================================
     11. #7 PIXEL TEXT SCRAMBLE (Every time headings appear on screen)
     ========================================================= */
  const SCRAMBLE_CHARS = "×+#@%*/";
  const TOTAL_FRAMES = 10;
  const scrambleState = new WeakMap();

  function getScrambleData(el) {
    if (scrambleState.has(el)) return scrambleState.get(el);
    const textNodes = [];
    el.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE && n.nodeValue.trim().length > 0) {
        textNodes.push({ node: n, orig: n.nodeValue });
      }
    });
    const data = { textNodes, timer: null, visible: false };
    scrambleState.set(el, data);
    return data;
  }

  function runScramble(el) {
    if (paused) return;
    const data = getScrambleData(el);
    if (!data.textNodes.length) return;

    clearInterval(data.timer);
    let frame = 0;
    data.timer = setInterval(() => {
      const progress = frame / TOTAL_FRAMES;
      data.textNodes.forEach(({ node, orig }) => {
        const revealAt = progress * orig.length;
        node.nodeValue = orig
          .split("")
          .map((ch, i) => {
            if (ch === " " || ch === "\n" || i < revealAt) return ch;
            return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
          })
          .join("");
      });
      frame++;
      if (frame >= TOTAL_FRAMES) {
        data.textNodes.forEach(({ node, orig }) => (node.nodeValue = orig));
        clearInterval(data.timer);
        data.timer = null;
      }
    }, 35);
  }

  let wmScrambleTimer = null;
  function scrambleWordText(str, progress) {
    const revealAt = progress * str.length;
    return str
      .split("")
      .map((ch, i) => {
        if (ch === " " || i < revealAt) return ch;
        return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
      })
      .join("");
  }

  function runWordmarkScramble() {
    if (paused) return;
    clearInterval(wmScrambleTimer);
    let frame = 0;
    wmScrambleTimer = setInterval(() => {
      const progress = frame / TOTAL_FRAMES;
      drawWordmarkMask(
        scrambleWordText(WORDMARK_L1, progress),
        scrambleWordText(WORDMARK_L2, progress)
      );
      frame++;
      if (frame >= TOTAL_FRAMES) {
        drawWordmarkMask(WORDMARK_L1, WORDMARK_L2);
        clearInterval(wmScrambleTimer);
        wmScrambleTimer = null;
      }
    }, 35);
  }

  const scrambleTargets = document.querySelectorAll(
    ".hero-h1, .section-header h2, .job-title, .proj-title, .wc-title, .sp-title"
  );
  if ("IntersectionObserver" in window) {
    const scrambleObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.target === wordCanvas) {
            const data = getScrambleData(wordCanvas);
            if (entry.isIntersecting && !data.visible) {
              data.visible = true;
              runWordmarkScramble();
            } else if (!entry.isIntersecting) {
              data.visible = false;
            }
            return;
          }
          const data = getScrambleData(entry.target);
          if (entry.isIntersecting && !data.visible) {
            data.visible = true;
            runScramble(entry.target);
          } else if (!entry.isIntersecting) {
            data.visible = false;
          }
        });
      },
      { threshold: 0.15 }
    );
    scrambleObserver.observe(wordCanvas);
    scrambleTargets.forEach((el) => scrambleObserver.observe(el));
  }
})();
