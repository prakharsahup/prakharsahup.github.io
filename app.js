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
  if (weatherBtn && weatherTip) {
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
  }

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
     4. ABOUT ME: REAL PFP -> BAYER DITHER / ASCII / DOTS / RAW
        + CURSOR X-RAY LENS + PIXEL DECODE + CROP/FULL TOGGLE
     ========================================================= */
  const pCanvas = document.getElementById("portrait-canvas");
  const pctx = pCanvas ? pCanvas.getContext("2d") : null;
  const pStage = document.getElementById("portrait-stage");
  const pCard = document.getElementById("portrait-card");
  const pHint = document.getElementById("ap-hint");
  const pCropBtn = document.getElementById("ap-crop-btn");
  const pModeBtns = Array.from(document.querySelectorAll(".pf-mode-btn"));

  const P_W = 360;
  const P_H = 440;
  const portraitCanHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let pMode = portraitCanHover ? "dither" : "raw";
  let pFullCrop = false;
  let pDecoded = false;
  let pInView = false;
  let pDecodeTimer = null;
  const pLens = { x: P_W / 2, y: P_H / 2, tx: P_W / 2, ty: P_H / 2, r: 0, tr: 0, active: false };

  const pImg = new Image();
  pImg.decoding = "async";
  const pRawCanvas = document.createElement("canvas");
  pRawCanvas.width = P_W;
  pRawCanvas.height = P_H;
  const pRawCtx = pRawCanvas.getContext("2d", { willReadFrequently: true });

  const pStyledCanvas = document.createElement("canvas");
  pStyledCanvas.width = P_W;
  pStyledCanvas.height = P_H;
  const pStyledCtx = pStyledCanvas.getContext("2d");

  let pRawData = null;
  let pHasImage = false;
  let pTainted = false;
  let pBakedCrop = null;
  let pBakedFull = null;

  function decodeB64Lum(b64) {
    if (!b64) return null;
    try {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    } catch {
      return null;
    }
  }

  if (window.PFP_LUM) {
    pBakedCrop = decodeB64Lum(window.PFP_LUM.crop);
    pBakedFull = decodeB64Lum(window.PFP_LUM.full);
  }

  let pCropT = 0; // 0 = waist-up crop, 1 = full bookstore shot
  let pCropRaf = null;

  // Shared photo placement geometry for smooth 60fps interpolation between crop & full
  function getPortraitRect(t) {
    const iw = pImg.naturalWidth || 1254;
    const ih = pImg.naturalHeight || 1254;
    // t = 0: generous 3:4.4 waist-up crop centered on Prakhar with headroom & bookshelves
    const sw0 = iw * 0.68;
    const sh0 = sw0 * (P_H / P_W);
    const sx0 = Math.max(0, Math.min(iw - sw0, iw * 0.485 - sw0 / 2));
    const sy0 = Math.max(0, Math.min(ih - sh0, ih * 0.15));
    const s0 = P_W / sw0;
    const dx0 = -sx0 * s0;
    const dy0 = -sy0 * s0;
    const dw0 = iw * s0;
    const dh0 = ih * s0;
    // t = 1: full letterboxed bookstore shot
    const s1 = Math.min(P_W / iw, P_H / ih);
    const dw1 = iw * s1;
    const dh1 = ih * s1;
    const dx1 = (P_W - dw1) / 2;
    const dy1 = (P_H - dh1) / 2;
    return {
      dx: dx0 + (dx1 - dx0) * t,
      dy: dy0 + (dy1 - dy0) * t,
      dw: dw0 + (dw1 - dw0) * t,
      dh: dh0 + (dh1 - dh0) * t,
      fullRect: { dx: dx1, dy: dy1, dw: dw1, dh: dh1 },
    };
  }

  // Unified luminance sampler (works identically on HTTP(S) live canvas AND file:// via pfp-data.js)
  function samplePortraitLum(x, y) {
    const cx = Math.max(0, Math.min(P_W - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(P_H - 1, Math.floor(y)));
    if (pRawData && !pTainted) {
      const idx = (cy * P_W + cx) * 4;
      return (0.299 * pRawData[idx] + 0.587 * pRawData[idx + 1] + 0.114 * pRawData[idx + 2]) / 255;
    }
    if (window.PFP_LUM) {
      const lw = window.PFP_LUM.w;
      const lh = window.PFP_LUM.h;
      // Use sharp pre-cropped map when settled at t=0; interpolate inside pBakedFull during transition / full view
      if (pCropT <= 0.001 && pBakedCrop) {
        const lx = Math.max(0, Math.min(lw - 1, Math.floor((cx / P_W) * lw)));
        const ly = Math.max(0, Math.min(lh - 1, Math.floor((cy / P_H) * lh)));
        return pBakedCrop[ly * lw + lx] / 255;
      }
      if (pBakedFull) {
        const rect = getPortraitRect(pCropT);
        const u = (x - rect.dx) / rect.dw;
        const v = (y - rect.dy) / rect.dh;
        if (u < 0 || u > 1 || v < 0 || v > 1) return 0.08;
        const fx = rect.fullRect.dx + u * rect.fullRect.dw;
        const fy = rect.fullRect.dy + v * rect.fullRect.dh;
        const lx = Math.max(0, Math.min(lw - 1, Math.floor((fx / P_W) * lw)));
        const ly = Math.max(0, Math.min(lh - 1, Math.floor((fy / P_H) * lh)));
        return pBakedFull[ly * lw + lx] / 255;
      }
    }
    return 0.5;
  }

  function hasPortraitLum() {
    return Boolean((pRawData && !pTainted) || pBakedCrop || pBakedFull);
  }

  function renderRawCrop() {
    if (!pImg.complete || !pImg.naturalWidth) return false;
    const rect = getPortraitRect(pCropT);
    pRawCtx.fillStyle = isDark ? "#0E1324" : "#181412";
    pRawCtx.fillRect(0, 0, P_W, P_H);
    pRawCtx.drawImage(pImg, rect.dx, rect.dy, rect.dw, rect.dh);

    pHasImage = true;
    // During smooth tween on HTTP, keep pRawData live for real-time Bayer/ASCII/Dots zoom
    if (!pTainted) {
      try {
        pRawData = pRawCtx.getImageData(0, 0, P_W, P_H).data;
        pTainted = false;
      } catch {
        pRawData = null;
        pTainted = true;
      }
    }
    return true;
  }

  function animatePortraitCrop(toFull) {
    if (pCropRaf) {
      cancelAnimationFrame(pCropRaf);
      pCropRaf = null;
    }
    clearInterval(pDecodeTimer);
    pDecodeTimer = null;

    const target = toFull ? 1 : 0;
    if (paused) {
      pCropT = target;
      renderRawCrop();
      renderStyledLayer();
      paintPortraitFrame();
      return;
    }

    const from = pCropT;
    const duration = 560;
    const start = performance.now();

    function step(now) {
      const u = Math.max(0, Math.min(1, (now - start) / duration));
      // Smooth ease-in-out cubic camera pull-back / zoom-in
      const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      pCropT = from + (target - from) * eased;
      renderRawCrop();
      renderStyledLayer();
      paintPortraitFrame();
      if (u < 1) {
        pCropRaf = requestAnimationFrame(step);
      } else {
        pCropT = target;
        renderRawCrop();
        renderStyledLayer();
        paintPortraitFrame();
        pCropRaf = null;
      }
    }

    pCropRaf = requestAnimationFrame(step);
  }

  function renderStyledLayer(forceCell) {
    if (!pHasImage && !hasPortraitLum()) return;
    const w = P_W;
    const h = P_H;

    // 4) RAW: completely untouched warm full-color photograph
    if (pMode === "raw" && !forceCell) {
      pStyledCtx.save();
      pStyledCtx.filter = "none";
      pStyledCtx.clearRect(0, 0, w, h);
      if (pHasImage) pStyledCtx.drawImage(pRawCanvas, 0, 0);
      pStyledCtx.restore();
      return;
    }

    if (!hasPortraitLum()) {
      if (pHasImage) pStyledCtx.drawImage(pRawCanvas, 0, 0);
      return;
    }

    // 1) DITHER: strict 1-bit Bayer 4×4 ordered dither checkerboard (zero midtones)
    if (pMode === "dither" || (forceCell && pMode !== "ascii" && pMode !== "dots")) {
      const cell = forceCell || 4;
      const bg = isDark ? [10, 14, 27] : [248, 250, 255];
      const ink = isDark ? [107, 162, 255] : [1, 70, 252];
      const img = pStyledCtx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y += cell) {
        const by = Math.floor(y / cell) & 3;
        for (let x = 0; x < w; x += cell) {
          const bx = Math.floor(x / cell) & 3;
          let lum = samplePortraitLum(x + (cell >> 1), y + (cell >> 1));
          // Crisp S-curve so face, glasses, sweatshirt & shelves pop in pure 1-bit
          lum = Math.max(0, Math.min(1, (lum - 0.46) * 1.55 + 0.5));
          const th = BAYER4[by * 4 + bx];
          const col = lum < th ? ink : bg;
          for (let dy = 0; dy < cell && y + dy < h; dy++) {
            for (let dx = 0; dx < cell && x + dx < w; dx++) {
              const i = ((y + dy) * w + (x + dx)) * 4;
              d[i] = col[0];
              d[i + 1] = col[1];
              d[i + 2] = col[2];
              d[i + 3] = 255;
            }
          }
        }
      }
      pStyledCtx.putImageData(img, 0, 0);
      return;
    }

    // 2) ASCII: crisp dark terminal character portrait with luminous cobalt + lime glyphs
    if (pMode === "ascii") {
      const stepY = forceCell ? Math.max(9, forceCell) : 8;
      const stepX = Math.max(5, Math.round(stepY * 0.68));
      const ramp = " .:-=+*#%@";
      pStyledCtx.save();
      pStyledCtx.fillStyle = "#070B16";
      pStyledCtx.fillRect(0, 0, w, h);
      pStyledCtx.font = `700 ${Math.round(stepY * 1.25)}px "VT323", "Courier New", monospace`;
      pStyledCtx.textAlign = "center";
      pStyledCtx.textBaseline = "middle";
      for (let y = stepY / 2; y < h; y += stepY) {
        for (let x = stepX / 2; x < w; x += stepX) {
          let lum = samplePortraitLum(x, y);
          // Boost highlights so light sweatshirt & face emerge brightly out of dark terminal
          lum = Math.max(0, Math.min(1, (lum - 0.42) * 1.38 + 0.52));
          const ci = Math.min(ramp.length - 1, Math.floor(lum * ramp.length));
          const ch = ramp[ci];
          if (ch === " ") continue;
          if (lum > 0.72) pStyledCtx.fillStyle = "#C7F268";
          else if (lum > 0.46) pStyledCtx.fillStyle = "#6DA4FF";
          else pStyledCtx.fillStyle = "#314987";
          pStyledCtx.fillText(ch, x, y);
        }
      }
      pStyledCtx.restore();
      return;
    }

    // 3) DOTS: classic 45°-rotated newspaper/comic Ben-Day halftone dots
    if (pMode === "dots") {
      const spacing = forceCell ? Math.max(10, forceCell + 2) : 9;
      pStyledCtx.save();
      pStyledCtx.fillStyle = isDark ? "#0A0E1B" : "#FFFFFF";
      pStyledCtx.fillRect(0, 0, w, h);
      pStyledCtx.fillStyle = isDark ? "#5A90FF" : "#0146FC";
      const invSqrt2 = Math.SQRT1_2;
      const cx = w / 2;
      const cy = h / 2;
      const diag = Math.hypot(w, h) * 0.6;
      for (let v = -diag; v <= diag; v += spacing) {
        for (let u = -diag; u <= diag; u += spacing) {
          // Rotate grid coordinates by 45 degrees for authentic print halftone angle
          const px = cx + (u - v) * invSqrt2;
          const py = cy + (u + v) * invSqrt2;
          if (px < -spacing || px > w + spacing || py < -spacing || py > h + spacing) continue;
          let lum = samplePortraitLum(px, py);
          lum = Math.max(0, Math.min(1, (lum - 0.48) * 1.35 + 0.5));
          // Dark areas = big bold dots; bright areas = tiny dots or blank paper
          const darkness = isDark ? lum : 1 - lum;
          const rad = darkness * (spacing * 0.58);
          if (rad < 0.7) continue;
          pStyledCtx.beginPath();
          pStyledCtx.arc(px, py, rad, 0, Math.PI * 2);
          pStyledCtx.fill();
        }
      }
      pStyledCtx.restore();
    }
  }

  function paintPortraitFrame() {
    if (!pCanvas || !pctx) return;
    if (pCanvas.width !== P_W || pCanvas.height !== P_H) {
      pCanvas.width = P_W;
      pCanvas.height = P_H;
    }
    if (!pHasImage && !hasPortraitLum()) {
      pctx.fillStyle = isDark ? "#0E1324" : "#E8EEFF";
      pctx.fillRect(0, 0, P_W, P_H);
      return;
    }
    pctx.drawImage(pStyledCanvas, 0, 0);

    // Smooth cursor X-ray aperture lens revealing warm full-color photo
    if (pMode !== "raw" && pLens.r > 1.5) {
      pctx.save();
      pctx.beginPath();
      pctx.arc(pLens.x, pLens.y, pLens.r, 0, Math.PI * 2);
      pctx.clip();
      pctx.drawImage(pRawCanvas, 0, 0);
      pctx.restore();

      // Crisp cobalt registration ring + crosshair ticks
      pctx.save();
      pctx.strokeStyle = isDark ? "#C7F268" : "#0146FC";
      pctx.lineWidth = 2;
      pctx.beginPath();
      pctx.arc(pLens.x, pLens.y, pLens.r, 0, Math.PI * 2);
      pctx.stroke();

      pctx.lineWidth = 1.5;
      const rr = pLens.r;
      pctx.beginPath();
      pctx.moveTo(pLens.x - rr - 6, pLens.y); pctx.lineTo(pLens.x - rr + 5, pLens.y);
      pctx.moveTo(pLens.x + rr - 5, pLens.y); pctx.lineTo(pLens.x + rr + 6, pLens.y);
      pctx.moveTo(pLens.x, pLens.y - rr - 6); pctx.lineTo(pLens.x, pLens.y - rr + 5);
      pctx.moveTo(pLens.x, pLens.y + rr - 5); pctx.lineTo(pLens.x, pLens.y + rr + 6);
      pctx.stroke();
      pctx.restore();
    }
  }

  function runPortraitDecode() {
    if (paused || !hasPortraitLum() || pMode === "raw") {
      renderStyledLayer();
      paintPortraitFrame();
      return;
    }
    clearInterval(pDecodeTimer);
    const steps = pMode === "raw" ? [14, 8, 4, 0] : [16, 10, 6, 0];
    let si = 0;
    pDecodeTimer = setInterval(() => {
      const c = steps[si];
      if (c === 0) {
        clearInterval(pDecodeTimer);
        pDecodeTimer = null;
        renderStyledLayer();
      } else {
        renderStyledLayer(c);
      }
      paintPortraitFrame();
      si++;
      if (si >= steps.length) {
        clearInterval(pDecodeTimer);
        pDecodeTimer = null;
      }
    }, 95);
  }

  function drawPortraitHalftone() {
    if (renderRawCrop()) {
      renderStyledLayer();
    }
    paintPortraitFrame();
  }

  pImg.addEventListener("load", () => {
    renderRawCrop();
    renderStyledLayer();
    paintPortraitFrame();
    if (pInView && !pDecoded) {
      pDecoded = true;
      runPortraitDecode();
    }
  });
  pImg.addEventListener("error", () => {
    if (pHint) {
      pHint.textContent = "PFP.JPG NOT FOUND";
      pHint.classList.remove("is-hidden");
    }
  });
  pImg.src = "./pfp.jpg";
  if (pImg.complete && pImg.naturalWidth) {
    renderRawCrop();
  }
  renderStyledLayer();
  paintPortraitFrame();

  // Map pointer coordinates on .ap-stage -> canvas pixel space accurately even under object-fit: cover
  function mapStagePointerToCanvas(e) {
    const r = pStage.getBoundingClientRect();
    const nx = (e.clientX - r.left) / Math.max(1, r.width);
    const ny = (e.clientY - r.top) / Math.max(1, r.height);
    const stageAspect = r.width / Math.max(1, r.height);
    const canvasAspect = P_W / P_H;
    let cx, cy;
    if (stageAspect > canvasAspect) {
      // Container is wider than canvas: vertical edges cropped
      const visibleH = P_W / stageAspect;
      const offsetY = (P_H - visibleH) / 2;
      cx = nx * P_W;
      cy = offsetY + ny * visibleH;
    } else {
      // Container is taller than canvas: horizontal edges cropped
      const visibleW = P_H * stageAspect;
      const offsetX = (P_W - visibleW) / 2;
      cx = offsetX + nx * visibleW;
      cy = ny * P_H;
    }
    return { nx, ny, cx, cy };
  }

  // Animate lens radius smoothly without extra CPU when idle
  let pLensRaf = null;
  function tickPortraitLens() {
    pLens.x += (pLens.tx - pLens.x) * 0.24;
    pLens.y += (pLens.ty - pLens.y) * 0.24;
    pLens.r += (pLens.tr - pLens.r) * 0.2;
    paintPortraitFrame();
    const stillMoving =
      Math.abs(pLens.tx - pLens.x) > 0.3 ||
      Math.abs(pLens.ty - pLens.y) > 0.3 ||
      Math.abs(pLens.tr - pLens.r) > 0.3;
    if (stillMoving || pLens.active) {
      pLensRaf = requestAnimationFrame(tickPortraitLens);
    } else {
      pLens.r = 0;
      paintPortraitFrame();
      pLensRaf = null;
    }
  }
  function kickLens() {
    if (!pLensRaf) pLensRaf = requestAnimationFrame(tickPortraitLens);
  }

  if (pStage) {
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    pStage.addEventListener("pointermove", (e) => {
      const { nx, ny, cx, cy } = mapStagePointerToCanvas(e);
      pLens.tx = cx;
      pLens.ty = cy;
      if (pMode !== "raw") {
        pLens.active = true;
        pLens.tr = 78;
        if (pHint) pHint.classList.add("is-hidden");
        kickLens();
      }
      // Subtle 3D tilt + holographic sheen
      if (canHover && !paused && pCard) {
        pCard.style.setProperty("--tilt-x", `${((0.5 - ny) * 6).toFixed(2)}deg`);
        pCard.style.setProperty("--tilt-y", `${((nx - 0.5) * 6).toFixed(2)}deg`);
        pCard.style.setProperty("--sx", `${(nx * 100).toFixed(1)}%`);
        pCard.style.setProperty("--sy", `${(ny * 100).toFixed(1)}%`);
      }
    });
    pStage.addEventListener("pointerleave", () => {
      pLens.active = false;
      pLens.tr = 0;
      if (pHint) pHint.classList.remove("is-hidden");
      if (pCard) {
        pCard.style.setProperty("--tilt-x", "0deg");
        pCard.style.setProperty("--tilt-y", "0deg");
      }
      kickLens();
    });
    pStage.addEventListener("click", (e) => {
      if (pMode === "raw") return;
      const { cx, cy } = mapStagePointerToCanvas(e);
      pLens.tx = cx;
      pLens.ty = cy;
      pLens.active = !pLens.active;
      pLens.tr = pLens.active ? 86 : 0;
      if (pHint) pHint.classList.toggle("is-hidden", pLens.active);
      kickLens();
    });
  }

  // Mode buttons: DITHER / ASCII / DOTS / RAW
  function syncPortraitModeButtons() {
    pModeBtns.forEach((b) => {
      const active = b.dataset.pfMode === pMode;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (pHint) pHint.classList.toggle("is-hidden", pMode === "raw");
  }
  syncPortraitModeButtons();

  pModeBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      pMode = btn.dataset.pfMode;
      syncPortraitModeButtons();
      if (pMode === "raw") {
        pLens.active = false;
        pLens.tr = 0;
      }
      runPortraitDecode();
    });
  });

  // Crop / Full toggle with smooth animated camera zoom
  if (pCropBtn) {
    pCropBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      pFullCrop = !pFullCrop;
      pCropBtn.setAttribute("aria-pressed", String(pFullCrop));
      pCropBtn.textContent = pFullCrop ? "FULL ⇄" : "CROP ⇄";
      animatePortraitCrop(pFullCrop);
    });
  }

  // Scroll-triggered pixel decode entrance when #about enters viewport
  if (pCanvas && "IntersectionObserver" in window && !paused) {
    const pObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            pInView = true;
            if (!pDecoded && pHasImage) {
              pDecoded = true;
              runPortraitDecode();
            }
            pObs.unobserve(pCanvas);
          }
        });
      },
      { threshold: 0.28 }
    );
    pObs.observe(pCanvas);
  }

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
      year: "Aug 2026 — Present",
      context: "AI Intern",
      collab: "Applied AI Team",
      tools: "Applied AI, CV, LLMs",
      tabs: {
        overview: "AI Intern at Sentrix Robotics Pvt. Ltd. in Chennai, focusing on applied Artificial Intelligence across NLP, Computer Vision, and LLM-driven systems.",
        problem: "Translating NLP, Computer Vision, and LLM methods into dependable pipelines under real-world constraints.",
        did: "Contributing to applied AI work across NLP, Computer Vision, and LLM-driven systems.",
        impact: "Ongoing role since August 2026 in Chennai, India.",
      },
    },
    cair: {
      bar: "WORK / CAIR, IIT MANDI",
      title: "SUMMER RESEARCH INTERN · CAIR",
      year: "Summer 2026",
      context: "Summer Research Intern",
      collab: "CAIR Lab, IIT Mandi",
      tools: "AI & Robotics Research",
      tabs: {
        overview: "Completed a summer research internship at the Centre for Artificial Intelligence and Robotics (CAIR), Indian Institute of Technology Mandi.",
        problem: "Investigating research problems at the intersection of artificial intelligence and robotics within the CAIR lab.",
        did: "Conducted applied research and experimentation with the CAIR group during Summer 2026.",
        impact: "Completed internship at IIT Mandi. For non-confidential context, reach out at prakhar.sahu.2701@gmail.com.",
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
        overview: "Backend Intern at Scorp Tech Innovations Pvt. Ltd. for three months, building and supporting server-side software and backend workflows.",
        problem: "Supporting reliable backend APIs, services, and internal workflow paths.",
        did: "Built and maintained server-side software and backend workflows alongside the engineering team.",
        impact: "Completed three-month internship (May – July 2025).",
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
        overview: "A cost-aware router for LangGraph agents. It estimates task complexity for each agent step, selects a model tier according to routing policy and remaining USD budget, and records decisions for inspection.",
        problem: "Sending every agent step to expensive frontier models drives up inference spend, while routing everything to smaller models risks failures on complex reasoning or malformed structured outputs.",
        did: "Implemented a heuristic difficulty scorer, a thread-safe USD budget ledger with soft-stop and hard-stop modes, retry/escalate fallback for malformed outputs, SQLite decision logging, and a 3-condition Pareto benchmark harness.",
        impact: "Source code, tests, and benchmark harness: https://github.com/prakharsahup/Cost-Router",
      },
    },
    "cate-pi": {
      bar: "GITHUB / PRAKHARSAHUP/CATE_PI",
      title: "CATE-π · TACTILE-EXPERT π-VLA",
      year: "2026",
      context: "Open Source · Robotics Research",
      collab: "Solo Research Build",
      tools: "Python, NVIDIA Isaac Lab",
      tabs: {
        overview: "Exploring a vision-language-action (VLA) policy that uses tactile/contact feedback to improve robot manipulation when an object is touched or grasped.",
        problem: "Force sensitivity matters during object contact, but raw tactile tokens can add noise during free-space approach phases.",
        did: "Integrated PaliGemma π0 with a spatio-temporal tactile encoder, continuous [position, force] action expert, Chain-of-Thought failure recovery head, and TacVLA-style contact gating in NVIDIA Isaac Lab.",
        impact: "Active research repository: https://github.com/prakharsahup/Cate_Pi",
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
        overview: "Three-stage PyTorch pipeline addressing the cocktail party problem: audio input → speaker separation → diarization (who spoke when) → voice conversion, wrapped in a Streamlit demo.",
        problem: "Overlapping speech makes downstream transcription and voice conversion unreliable unless speakers are separated and segmented first.",
        did: "Built the end-to-end 16 kHz mono pipeline trainable on CPU, an interactive Streamlit demo, and an automated pytest suite (39 tests across pipeline stages and interfaces).",
        impact: "Source code and test suite: https://github.com/prakharsahup/CocktailFlow",
      },
    },
    "arxiv-search": {
      bar: "GITHUB / SEMANTIC-SEARCH-ENGINE",
      title: "ARXIV SEMANTIC SEARCH ENGINE",
      year: "2026",
      context: "Open Source · Retrieval",
      collab: "Solo Build",
      tools: "Python, Embeddings, NLP",
      tabs: {
        overview: "Search for machine-learning papers from arXiv by describing an idea or research question instead of guessing exact title keywords.",
        problem: "Keyword matching misses relevant papers when authors use different terminology for the same concept.",
        did: "Built an embedding-based indexing and similarity retrieval pipeline for arXiv ML papers to surface results by semantic intent.",
        impact: "Source code: https://github.com/prakharsahup/Semantic-Search-Engine-for-Research-Papers",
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

  // arXiv Semantic Search interactive query preset switcher (illustrative only)
  const arxivBtns = Array.from(document.querySelectorAll(".quant-switch .q-btn[data-query]"));
  const ARXIV_QUERIES = {
    rl: {
      q: '"robots that learn"',
      rows: [
        ["Reinforcement Learning for Locomotion", "94%", "demo"],
        ["Sim-to-Real Policy Transfer", "86%", "demo"],
        ["Dexterous Manipulation via RL", "79%", "demo"],
      ],
    },
    kv: {
      q: '"fast llm prefix cache"',
      rows: [
        ["PagedAttention & KV Memory Mgmt", "95%", "demo"],
        ["Radix-Tree Prefix Sharing in Serving", "90%", "demo"],
        ["Disaggregated Prefill/Decode Routing", "84%", "demo"],
      ],
    },
    vla: {
      q: '"tactile robotic grasp"',
      rows: [
        ["Contact-Aware Tactile VLA Models", "96%", "demo"],
        ["Flow-Matching Action Experts (π0)", "89%", "demo"],
        ["Force-Guided Failure Recovery", "81%", "demo"],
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
     7C. OPENSOURCE REAL GITHUB DATA HYDRATION + HEATMAP
         Reads window.GITHUB_DATA (auto-updated by GitHub Actions)
     ========================================================= */
  const contribCanvas = document.getElementById("contrib-canvas");
  const heatTip = document.getElementById("oss-heat-tip");
  const WEEKS = 52;
  const DAYS = 7;
  // Fallback snapshot in case github-data.js is unavailable
  const FALLBACK_LEVELS = "00000000000000000010000000000000000000111000000001000000000041000000000000000030000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000020000000000000000001220410000142020104110031100001000014000000000000000000000000010000100010000001001110001310";
  const GH_DATA = window.GITHUB_DATA || null;
  let contribGrid = [];

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function hydrateGitHubSection() {
    const syncMeta = document.getElementById("oss-sync-meta");
    if (!GH_DATA) {
      if (syncMeta) syncMeta.textContent = "SNAPSHOT FALLBACK · LIVE DATA UNAVAILABLE";
      return;
    }

    // 1) Stat cards (explicitly labeled as all-repo totals)
    if (GH_DATA.stats) {
      const statMap = {
        "PUBLIC REPOS": GH_DATA.stats.publicRepos,
        "MERGED PRs (ALL)": GH_DATA.stats.mergedPrs,
        "OPEN PRs (ALL)": GH_DATA.stats.openPrs,
        "CONTRIBS (1 YR)": GH_DATA.stats.contributionsYear,
      };
      document.querySelectorAll(".oss-stat").forEach((el) => {
        const key = el.querySelector("span")?.textContent?.trim();
        const valEl = el.querySelector("strong");
        if (key && valEl && statMap[key] !== undefined) {
          valEl.textContent = String(statMap[key]);
        }
      });
    }

    // 2) Upstream star counts on ecosystem chips
    if (GH_DATA.upstreamStars) {
      document.querySelectorAll(".eco-chip-ext").forEach((chip) => {
        const href = chip.getAttribute("href") || "";
        const m = href.match(/github\.com\/([^/]+\/[^/?#]+)/i);
        const slug = m ? m[1] : "";
        const stars = slug ? GH_DATA.upstreamStars[slug] : undefined;
        const small = chip.querySelector("small");
        if (small && typeof stars === "number" && stars >= 10) {
          small.textContent = `★${stars}`;
        }
      });
    }

    // 3) Language breakdown bar & legend
    if (Array.isArray(GH_DATA.languages) && GH_DATA.languages.length) {
      const colors = ["var(--ink)", "#2ECC71", "#FF6B2B"];
      const bar = document.querySelector(".oss-lang-bar");
      if (bar) {
        bar.innerHTML = GH_DATA.languages
          .map(
            (lang, i) =>
              `<i style="width:${lang.pct}%;background:${colors[i % colors.length]}" title="${escapeHtml(lang.name)} ${lang.pct}%"></i>`
          )
          .join("");
      }
      const legend = document.querySelector(".oss-act-legend");
      if (legend) {
        const activeDays = GH_DATA.contributions?.activeDays;
        const streakHtml =
          typeof activeDays === "number"
            ? `<span class="oss-streak">ACTIVE DAYS <strong>${activeDays} / YR</strong></span>`
            : "";
        legend.innerHTML =
          GH_DATA.languages
            .map(
              (lang, i) =>
                `<span><b style="background:${colors[i % colors.length]}"></b>${escapeHtml(lang.label)} ${lang.pct}%</span>`
            )
            .join("") + streakHtml;
      }
    }

    // 4) Open & recent upstream PRs
    if (Array.isArray(GH_DATA.recentPrs) && GH_DATA.recentPrs.length) {
      const relWrap = document.querySelector(".oss-releases");
      if (relWrap) {
        relWrap.innerHTML = GH_DATA.recentPrs
          .map((pr, i) => {
            const cls =
              pr.state === "MERGED"
                ? "semver-patch"
                : i === 2
                ? "semver-major"
                : "semver-minor";
            return `<a href="${escapeHtml(pr.url)}" target="_blank" rel="noreferrer" class="rel-row">
              <div class="rel-main">
                <span class="rel-repo"><small>${escapeHtml(pr.owner)}/</small><strong>${escapeHtml(pr.name)}</strong></span>
                <span class="rel-msg">${escapeHtml(pr.title)}</span>
              </div>
              <span class="rel-leader" aria-hidden="true"></span>
              <div class="rel-meta">
                <span class="semver ${cls}"><em class="sv-bump">#${escapeHtml(pr.number)}</em></span>
                <span class="rel-time">${escapeHtml(pr.state)}</span>
              </div>
            </a>`;
          })
          .join("");
      }
    }

    // 5) Curated merged upstream PRs ledger
    if (Array.isArray(GH_DATA.mergedUpstream) && GH_DATA.mergedUpstream.length) {
      const ledger = document.querySelector(".oss-ledger");
      if (ledger) {
        const subhead = ledger.querySelector(".oss-subhead");
        const rowsHtml = GH_DATA.mergedUpstream
          .map(
            (pr) => `<a href="${escapeHtml(pr.url)}" target="_blank" rel="noreferrer" class="ledger-row">
              <span class="lr-id">#${escapeHtml(pr.number)}</span>
              <span class="lr-repo">${escapeHtml(pr.repo)}</span>
              <span class="lr-desc">${escapeHtml(pr.title)}</span>
              <span class="lr-badge">${escapeHtml(pr.state)}</span>
            </a>`
          )
          .join("");
        ledger.innerHTML = (subhead ? subhead.outerHTML : "") + rowsHtml;
      }
    }

    // 6) Footer sync badge & dashboard sync timestamp
    const endDate = GH_DATA.contributions?.endDate || GH_DATA.syncedLabel;
    if (syncMeta && endDate) {
      syncMeta.textContent = `LAST SYNCED · ${endDate}`;
    }
    const note = document.querySelector(".oss-demo-note");
    if (note && endDate && GH_DATA.stats?.contributionsYear !== undefined) {
      note.textContent = `SYNCED · ${endDate} · ${GH_DATA.stats.contributionsYear} CONTRIBS (1 YR)`;
    }
  }

  hydrateGitHubSection();

  function buildContribData() {
    contribGrid = [];
    const rawLevels = GH_DATA?.contributions?.levels || FALLBACK_LEVELS;
    const startStr = GH_DATA?.contributions?.startDate || "2025-12-28";
    const start = new Date(`${startStr}T00:00:00Z`);
    const tail = rawLevels.slice(-(WEEKS * DAYS));
    const offset = rawLevels.length - tail.length;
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
