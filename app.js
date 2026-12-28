(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let paused = prefersReduced;
  const motionBtn = document.getElementById("motion-toggle");
  const rootEl = document.documentElement;
  let isDark = false;
  try {
    isDark = localStorage.getItem("ps-theme") === "dark";
  } catch {}
  if (isDark) rootEl.setAttribute("data-theme", "dark");

  function syncMotionBtn() {
    motionBtn.textContent = paused ? "Play animations" : "Pause animations";
    motionBtn.setAttribute("aria-pressed", String(paused));
  }
  syncMotionBtn();
  motionBtn.addEventListener("click", () => {
    paused = !paused;
    syncMotionBtn();
  });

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

  // ASCII experiment mini-canvas inside Side Quests
  const asciiCanvas = document.getElementById("ascii-canvas");
  const actx = asciiCanvas.getContext("2d");
  const ASCII_CHARS = " .:-=+*#%@";

  function drawAscii(t) {
    const r = asciiCanvas.getBoundingClientRect();
    const w = Math.max(120, Math.floor(r.width || 220));
    const h = Math.max(100, Math.floor(r.height || 150));
    if (asciiCanvas.width !== w || asciiCanvas.height !== h) {
      asciiCanvas.width = w;
      asciiCanvas.height = h;
    }
    actx.fillStyle = "#0F1014";
    actx.fillRect(0, 0, w, h);
    actx.fillStyle = "#E8E8EE";
    actx.font = '10px "VT323", monospace';
    for (let y = 10; y < h; y += 10) {
      for (let x = 4; x < w; x += 8) {
        const v = cloudLum(x * 1.4, y * 1.4, t * 1.2);
        const ci = Math.min(ASCII_CHARS.length - 1, Math.floor(v * ASCII_CHARS.length));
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
    if (paused) return;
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
  setInterval(tickAI, 2100);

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

  const artifactIcons = [
    // Tower
    `<path d="M22 6h4v4h-4V6zm-4 4h12v4H18v-4zm2 4h8v24h-8V14zm-6 24h20v4H14v-4z"/>`,
    // Card / Pouch
    `<path d="M10 14h28v22H10V14zm4 4v14h20V18H14zm3 3h14v3H17v-3zm0 6h8v3h-8v-3z"/>`,
    // Car
    `<path d="M12 18l4-7h16l4 7h4v12h-5a3 3 0 0 1-6 0H19a3 3 0 0 1-6 0H8V18h4zm6-3l-2 4h16l-2-4H18z"/>`,
    // Cap / Helmet
    `<path d="M12 24a12 12 0 0 1 24 0v6H10v-4h2v-2zm24 4h6v3h-6v-3z"/>`,
    // Guitar
    `<path d="M30 8h4v4l-9 9a8 8 0 1 1-4-4l9-9zM16 28a4 4 0 1 0 0 .1z"/>`,
    // Archway / Portal
    `<path d="M10 38V18a14 14 0 0 1 28 0v20h-8V20a6 6 0 0 0-12 0v18h-8z"/>`,
    // Camera / Synth
    `<path d="M8 15h8l2-4h12l2 4h8v20H8V15zm16 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z"/>`,
    // Building
    `<path d="M12 8h24v32H12V8zm4 4v5h6v-5h-6zm10 0v5h6v-5h-6zm-10 9v5h6v-5h-6zm10 0v5h6v-5h-6zm-5 9v10h6V30h-6z"/>`,
    // Headphones
    `<path d="M10 26a14 14 0 0 1 28 0v10h-6V26a8 8 0 0 0-16 0v10h-6V26z"/>`,
  ];
  const artifactsGrid = document.getElementById("artifacts-grid");
  artifactsGrid.innerHTML = artifactIcons
    .map(
      (d) =>
        `<div class="artifact-cell"><svg viewBox="0 0 48 48" fill="#0146FC" shape-rendering="crispEdges">${d}</svg></div>`
    )
    .join("");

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
    const data = CASE_DATA[id] || CASE_DATA["ai-review"];
    currentCase = data;
    osTitle.textContent = data.bar;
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
    el.addEventListener("click", () => openCase(el.dataset.openCase));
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
  copyBtn.addEventListener("click", () => {
    navigator.clipboard?.writeText("prakhar.sahu.2701@gmail.com").catch(() => {});
    copyHint.textContent = "COPIED";
    setTimeout(() => (copyHint.textContent = "⧉"), 1800);
  });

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
        if (target && !target.classList.contains("work-card") && !target.classList.contains("quest-card")) {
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
  const aboutPortrait = document.querySelector(".about-portrait-card");
  const aboutArtifacts = document.querySelector(".about-artifacts-grid");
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
      if (aboutPortrait) aboutPortrait.style.transform = "";
      if (aboutArtifacts) aboutArtifacts.style.transform = "";
      return;
    }

    const vh = window.innerHeight;

    // 2) Expanding clip-path reveal on #work project cards
    workFrames.forEach((wf) => {
      const r = wf.getBoundingClientRect();
      // 0 when entering bottom, 1 once comfortably in view
      const t = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.55)));
      const eased = 1 - Math.pow(1 - t, 3);
      const insetV = (1 - eased) * 10;
      const insetH = (1 - eased) * 6;
      wf.style.clipPath = `inset(${insetV.toFixed(2)}% ${insetH.toFixed(2)}% ${insetV.toFixed(2)}% ${insetH.toFixed(2)}% round 8px)`;
    });

    // 3) Subtle opposing parallax on #about split
    if (aboutSection && (aboutPortrait || aboutArtifacts)) {
      const ar = aboutSection.getBoundingClientRect();
      const ap = Math.max(-1, Math.min(1, (vh * 0.5 - (ar.top + ar.height * 0.35)) / vh));
      if (aboutPortrait) {
        aboutPortrait.style.transform = `translate3d(0, ${(ap * -18).toFixed(1)}px, 0)`;
      }
      if (aboutArtifacts) {
        aboutArtifacts.style.transform = `translate3d(0, ${(ap * 14).toFixed(1)}px, 0)`;
      }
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
    ".hero-h1, .section-header h2, .job-title, .wc-title, .sp-title"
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
