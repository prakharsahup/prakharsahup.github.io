(() => {
  const cfg = window.PORTFOLIO_CONFIG;
  const body = document.body;
  const overlay = document.getElementById("intro-overlay");
  const armCanvas = document.getElementById("armillary-canvas");
  const introCanvas = document.getElementById("intro-canvas");
  const titleCanvas = document.getElementById("title-canvas");
  const actx = armCanvas.getContext("2d");
  const ictx = introCanvas.getContext("2d");
  const tctx = titleCanvas.getContext("2d");

  const skipBtn = document.getElementById("skip-btn");
  const replayTop = document.getElementById("replay-top");
  const replayHero = document.getElementById("cta-replay");
  const progressFill = document.getElementById("intro-progress-fill");
  const scrollMeter = document.getElementById("scroll-meter");

  // Populate chrome & text from config
  document.getElementById("brand-name").textContent = cfg.brand;
  document.getElementById("footer-brand").textContent = `© 2026 ${cfg.brand}`;
  document.getElementById("hero-status").textContent = cfg.status;
  document.getElementById("hero-headline").textContent = cfg.headline;
  document.getElementById("hero-role").textContent = cfg.roleLine;
  document.getElementById("hero-tagline").textContent = cfg.tagline;
  document.getElementById("email-label").textContent = cfg.email;

  const ctaPrimary = document.getElementById("cta-primary");
  ctaPrimary.href = cfg.primaryCta.href;
  ctaPrimary.querySelector(".cta-label").textContent = `${cfg.primaryCta.label} ↓`;

  const navPill = document.getElementById("nav-pill");
  cfg.nav.forEach((item) => {
    const a = document.createElement("a");
    a.href = item.href;
    a.textContent = item.label;
    if (item.accent) a.classList.add("is-accent");
    navPill.appendChild(a);
  });

  // Timeline constants (ms) — approved Marvel flipbook + Comic Strip Slice & Slide
  const T = {
    blackEnd: 160,
    flipEnd: 1030,
    zoomEnd: 1930,
    lockEnd: 2520,
    sliceArm: 2660,
    sliceEnd: 3920,
    total: 4320,
  };

  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);
  const panelCanvases = [];
  const panelUrls = [];
  let titleTexture = null;

  let introStart = performance.now();
  let introDone = false;
  let statsAnimated = false;
  let armX = 0;
  let armY = 0;
  let armReady = false;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;



  /* =========================================================
     1. PROCEDURAL COMIC HALFTONE & GRAPHIC ARTWORK GENERATOR
     ========================================================= */
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function drawHalftoneGrid(ctx, w, h, color, step = 16, maxR = 6, angle = 0.25) {
    ctx.save();
    ctx.fillStyle = color;
    const cx = w / 2;
    const cy = h / 2;
    for (let y = -step; y < h + step; y += step) {
      for (let x = -step; x < w + step; x += step) {
        const dist = Math.hypot((x - cx) / w, (y - cy) / h);
        const wave = 0.55 + 0.45 * Math.sin(x * 0.025 + y * 0.02 + angle * 8);
        const r = Math.max(1.2, Math.min(maxR, (1.15 - dist) * maxR * wave + 1.2));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function buildPanels() {
    panelCanvases.length = 0;
    panelUrls.length = 0;
    const pw = 960;
    const ph = 540;

    cfg.panels.forEach((p, idx) => {
      const c = makeCanvas(pw, ph);
      const ctx = c.getContext("2d");

      if (p.tone === "crimson") {
        const g = ctx.createRadialGradient(pw * 0.72, ph * 0.42, 30, pw * 0.68, ph * 0.5, pw * 0.62);
        g.addColorStop(0, "#ff9d6a");
        g.addColorStop(0.32, "#d8332a");
        g.addColorStop(1, "#1e0a0e");
        ctx.fillStyle = g;
      } else if (p.tone === "lime") {
        const g = ctx.createLinearGradient(0, 0, pw, ph);
        g.addColorStop(0, "#87c954");
        g.addColorStop(0.55, "#b7ea88");
        g.addColorStop(1, "#1d2d14");
        ctx.fillStyle = g;
      } else if (p.tone === "teal") {
        const g = ctx.createRadialGradient(pw * 0.6, ph * 0.4, 20, pw * 0.6, ph * 0.5, pw * 0.6);
        g.addColorStop(0, "#70f0d6");
        g.addColorStop(0.35, "#19524c");
        g.addColorStop(1, "#081414");
        ctx.fillStyle = g;
      } else if (p.tone === "warm") {
        const g = ctx.createRadialGradient(pw * 0.55, ph * 0.38, 25, pw * 0.55, ph * 0.5, pw * 0.62);
        g.addColorStop(0, "#ffd476");
        g.addColorStop(0.4, "#8a6320");
        g.addColorStop(1, "#181207");
        ctx.fillStyle = g;
      } else {
        const g = ctx.createRadialGradient(pw * 0.6, ph * 0.42, 20, pw * 0.6, ph * 0.5, pw * 0.62);
        g.addColorStop(0, "#b8d0ff");
        g.addColorStop(0.38, "#334d82");
        g.addColorStop(1, "#0c1222");
        ctx.fillStyle = g;
      }
      ctx.fillRect(0, 0, pw, ph);

      drawHalftoneGrid(ctx, pw, ph, "rgba(255, 255, 255, 0.14)", 20, 4.4, idx * 0.7);

      ctx.save();
      if (p.art === "lock") {
        ctx.fillStyle = "#ff9f78";
        ctx.beginPath();
        ctx.arc(pw * 0.64, ph * 0.4, 150, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1d080a";
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.arc(pw * 0.62, ph * 0.4, 72, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = "#e6392a";
        ctx.fillRect(pw * 0.62 - 96, ph * 0.4, 192, 168);
        ctx.fillStyle = "#ffdfb8";
        ctx.beginPath();
        ctx.arc(pw * 0.62, ph * 0.52, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(pw * 0.62 - 8, ph * 0.54, 16, 48);
      } else if (p.art === "chain") {
        for (let i = 0; i < 4; i++) {
          ctx.strokeStyle = i === 2 ? "#ffd34d" : "#eef4ff";
          ctx.lineWidth = 22;
          ctx.beginPath();
          ctx.ellipse(pw * 0.36 + i * 138, ph * 0.52 + (i % 2 ? -18 : 18), 96, 44, -0.22, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (p.art === "layers") {
        for (let i = 0; i < 5; i++) {
          const y = 390 - i * 52;
          ctx.fillStyle = i % 2 === 0 ? "rgba(18,28,16,0.9)" : "rgba(210,255,155,0.88)";
          ctx.beginPath();
          ctx.moveTo(pw * 0.6, y - 50);
          ctx.lineTo(pw * 0.6 + 240, y + 12);
          ctx.lineTo(pw * 0.6, y + 74);
          ctx.lineTo(pw * 0.6 - 240, y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      } else if (p.art === "bars") {
        ctx.save();
        ctx.translate(pw * 0.62, ph * 0.52);
        ctx.rotate(0.45);
        ctx.fillStyle = "#111a20";
        ctx.beginPath();
        ctx.roundRect(-78, -165, 156, 330, 78);
        ctx.fill();
        ctx.fillStyle = "#4de2c2";
        ctx.fillRect(-18, -110, 36, 98);
        ctx.fillStyle = "#a2b0c4";
        ctx.beginPath();
        ctx.roundRect(-78, 0, 156, 165, [0, 0, 78, 78]);
        ctx.fill();
        ctx.restore();
      } else {
        // 3 editorial glowing document slabs
        const xs = [pw * 0.34, pw * 0.54, pw * 0.74];
        xs.forEach((x, i) => {
          ctx.fillStyle = i === 1 ? "rgba(255, 206, 98, 0.85)" : "rgba(20, 16, 10, 0.9)";
          ctx.fillRect(x - 66, 128, 132, 284);
          ctx.strokeStyle = "rgba(255, 224, 150, 0.75)";
          ctx.lineWidth = 3;
          ctx.strokeRect(x - 66, 128, 132, 284);
          ctx.fillStyle = i === 1 ? "#2b200a" : "#ffca52";
          for (let r = 0; r < 6; r++) {
            ctx.fillRect(x - 42, 168 + r * 34, i === 0 ? 52 : 84, 14);
          }
        });
      }
      ctx.restore();

      panelCanvases.push(c);
      panelUrls.push(c.toDataURL("image/webp", 0.86));
    });
  }

  function buildTitleTexture() {
    titleTexture = makeCanvas(Math.max(1, W), Math.max(1, H));
    const gctx2 = titleTexture.getContext("2d");
    const grad = gctx2.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#eef3ff");
    grad.addColorStop(0.35, "#b4c5ff");
    grad.addColorStop(0.58, "#f7f3ff");
    grad.addColorStop(0.82, "#ffba78");
    grad.addColorStop(1, "#ff8a2b");
    gctx2.fillStyle = grad;
    gctx2.fillRect(0, 0, W, H);
    drawHalftoneGrid(gctx2, W, H, "rgba(255, 255, 255, 0.08)", 14, 1.8, 0.15);
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);

    introCanvas.width = Math.floor(W * DPR);
    introCanvas.height = Math.floor(H * DPR);
    introCanvas.style.width = `${W}px`;
    introCanvas.style.height = `${H}px`;
    ictx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const tw = Math.min(Math.floor(W * 0.92), 1120);
    const th = Math.max(150, Math.min(260, Math.floor(tw * 0.23)));
    titleCanvas.width = Math.floor(tw * DPR);
    titleCanvas.height = Math.floor(th * DPR);
    titleCanvas.style.width = `${tw}px`;
    titleCanvas.style.height = `${th}px`;
    tctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // Resize Gyroscopic Armillary Sphere canvas
    const ar = armCanvas.getBoundingClientRect();
    const aSize = Math.max(240, Math.floor(ar.width || 460));
    armCanvas.width = Math.floor(aSize * DPR);
    armCanvas.height = Math.floor(aSize * DPR);
    actx.setTransform(DPR, 0, 0, DPR, 0, 0);

    buildTitleTexture();
  }

  /* =========================================================
     DETAILED 3D GYROSCOPIC ARMILLARY SPHERE (Scroll Companion)
     ========================================================= */
  function drawRing3D(ctx, R, rotX, rotY, rotZ, strokeFront, strokeBack, opts = {}) {
    const segs = 120;
    const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    const cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);

    function project(ang) {
      let x = Math.cos(ang) * R;
      let y = Math.sin(ang) * R;
      let z = 0;

      // Rotate around X
      const y1 = y * cosX - z * sinX;
      const z1 = y * sinX + z * cosX;
      y = y1; z = z1;

      // Rotate around Y
      const x2 = x * cosY + z * sinY;
      const z2 = -x * sinY + z * cosY;
      x = x2; z = z2;

      // Rotate around Z
      const x3 = x * cosZ - y * sinZ;
      const y3 = x * sinZ + y * cosZ;
      x = x3; y = y3;

      const persp = 4.2 / (4.2 - z / R);
      return { x: x * persp, y: y * persp, z };
    }

    ctx.save();
    if (opts.dashed) ctx.setLineDash([3, 7]);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = project(a0);
      const p1 = project(a1);
      const isFront = (p0.z + p1.z) * 0.5 >= 0;

      ctx.strokeStyle = isFront ? strokeFront : strokeBack;
      ctx.lineWidth = isFront ? (opts.wFront || 1.6) : (opts.wBack || 0.85);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Precision degree tick marks around major rings
    if (opts.ticks) {
      const count = opts.ticks;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const pIn = project(a);
        const major = i % 6 === 0;
        const scale = major ? 0.91 : 0.955;
        ctx.strokeStyle = pIn.z >= 0 ? (major ? strokeFront : "rgba(255,255,255,0.45)") : strokeBack;
        ctx.lineWidth = major ? 1.2 : 0.7;
        ctx.beginPath();
        ctx.moveTo(pIn.x * scale, pIn.y * scale);
        ctx.lineTo(pIn.x, pIn.y);
        ctx.stroke();
      }
    }

    // Orbiting luminous micro-sphere node
    if (typeof opts.beadAngle === "number") {
      const bp = project(opts.beadAngle);
      ctx.fillStyle = opts.beadColor || "#fff6e0";
      ctx.shadowColor = opts.beadColor || "#ff8a2b";
      ctx.shadowBlur = bp.z >= 0 ? 14 : 6;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.z >= 0 ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawArmillarySphere(p, now) {
    const w = armCanvas.width / DPR;
    const h = armCanvas.height / DPR;
    if (w < 60) return;

    actx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const R = w * 0.36;
    const t = now * 0.001;

    actx.save();
    actx.translate(cx, cy);

    // 1. Soft atmospheric radial aura behind the sphere
    const aura = actx.createRadialGradient(0, 0, 8, 0, 0, R * 1.18);
    aura.addColorStop(0, "rgba(255, 168, 86, 0.22)");
    aura.addColorStop(0.45, "rgba(180, 197, 255, 0.07)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    actx.fillStyle = aura;
    actx.beginPath();
    actx.arc(0, 0, R * 1.18, 0, Math.PI * 2);
    actx.fill();

    // 2. Polar gimbal axis spindle tilted smoothly with scroll
    const axisTilt = -0.35 + p * Math.PI * 0.72 + Math.sin(t * 0.25) * 0.04;
    actx.save();
    actx.rotate(axisTilt);
    const spindleGrad = actx.createLinearGradient(0, -R * 1.16, 0, R * 1.16);
    spindleGrad.addColorStop(0, "rgba(255, 196, 128, 0)");
    spindleGrad.addColorStop(0.18, "rgba(255, 196, 128, 0.52)");
    spindleGrad.addColorStop(0.5, "rgba(255, 240, 210, 0.72)");
    spindleGrad.addColorStop(0.82, "rgba(180, 197, 255, 0.52)");
    spindleGrad.addColorStop(1, "rgba(180, 197, 255, 0)");
    actx.strokeStyle = spindleGrad;
    actx.lineWidth = 1.1;
    actx.beginPath();
    actx.moveTo(0, -R * 1.16);
    actx.lineTo(0, R * 1.16);
    actx.stroke();

    // Crisp diamond finials at N/S poles
    [-R * 1.08, R * 1.08].forEach((py, idx) => {
      actx.fillStyle = idx === 0 ? "#ffb86c" : "#b4c5ff";
      actx.beginPath();
      actx.moveTo(0, py - 5);
      actx.lineTo(3.5, py);
      actx.lineTo(0, py + 5);
      actx.lineTo(-3.5, py);
      actx.closePath();
      actx.fill();
    });
    actx.restore();

    // 3. Five interlocking 3D gyroscopic rings with true front/back depth
    // Outer dashed celestial equator track
    drawRing3D(
      actx,
      R * 1.06,
      0.55 + p * Math.PI * 0.9,
      t * 0.08 + p * 1.4,
      0.15,
      "rgba(180, 197, 255, 0.34)",
      "rgba(180, 197, 255, 0.1)",
      { dashed: true, wFront: 1, wBack: 0.7 }
    );

    // Outer meridian ring (brushed amber-gold with 36 precision ticks)
    drawRing3D(
      actx,
      R,
      0.28 + p * Math.PI * 1.2 + t * 0.08,
      p * Math.PI * 0.75 + t * 0.12,
      -0.2 + p * 0.5,
      "rgba(255, 184, 108, 0.9)",
      "rgba(255, 138, 43, 0.24)",
      { ticks: 36, wFront: 1.9, wBack: 0.9, beadAngle: t * 0.6 + p * 4, beadColor: "#ffd494" }
    );

    // Ecliptic tilted band (cool periwinkle ice-blue with 24 ticks)
    drawRing3D(
      actx,
      R * 0.84,
      1.12 - p * Math.PI * 1.35 + t * 0.11,
      -0.45 + p * Math.PI * 1.1 - t * 0.14,
      0.55,
      "rgba(180, 197, 255, 0.9)",
      "rgba(130, 155, 235, 0.22)",
      { ticks: 24, wFront: 1.7, wBack: 0.8, beadAngle: -t * 0.85 + p * 5, beadColor: "#b4c5ff" }
    );

    // Inner equatorial ring (crisp silver-white)
    drawRing3D(
      actx,
      R * 0.66,
      -0.65 + p * Math.PI * 1.65 - t * 0.16,
      0.85 - p * Math.PI * 0.9 + t * 0.2,
      -0.4,
      "rgba(242, 245, 255, 0.82)",
      "rgba(200, 210, 240, 0.18)",
      { wFront: 1.4, wBack: 0.7, beadAngle: t * 1.25 - p * 3.5, beadColor: "#ffffff" }
    );

    // Innermost fast-precessing polar gimbal ring (warm ember)
    drawRing3D(
      actx,
      R * 0.44,
      0.85 + t * 0.28 + p * 2.8,
      -0.9 - t * 0.22 + p * 2.2,
      0.3,
      "rgba(255, 148, 72, 0.78)",
      "rgba(255, 138, 43, 0.2)",
      { wFront: 1.2, wBack: 0.6, beadAngle: t * 1.9 + p * 6, beadColor: "#ff9d5c" }
    );

    // 4. Luminous pulsing inner core star
    const corePulse = 1 + Math.sin(t * 2.4) * 0.12;
    const coreGlow = actx.createRadialGradient(0, 0, 1, 0, 0, 28 * corePulse);
    coreGlow.addColorStop(0, "rgba(255, 250, 232, 0.98)");
    coreGlow.addColorStop(0.28, "rgba(255, 178, 96, 0.62)");
    coreGlow.addColorStop(1, "rgba(255, 138, 43, 0)");
    actx.fillStyle = coreGlow;
    actx.beginPath();
    actx.arc(0, 0, 28 * corePulse, 0, Math.PI * 2);
    actx.fill();

    actx.fillStyle = "#fff8e8";
    actx.beginPath();
    actx.arc(0, 0, 4.2, 0, Math.PI * 2);
    actx.fill();

    actx.restore();
  }

  /* =========================================================
     3. POPULATE HOMEPAGE (Hero Mini-Bento + Stacked Banners + Reel)
     ========================================================= */
  function buildHomepage() {
    const heroBento = document.getElementById("hero-bento");
    heroBento.innerHTML = "";
    cfg.panels.slice(0, 3).forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mini-card${idx === 0 ? " span-2" : ""}`;
      btn.innerHTML = `
        <img src="${panelUrls[idx]}" alt="${p.title}" />
        <div class="mini-card-scrim">
          <span>${p.code} · ${p.category}</span>
          <strong>${p.title}</strong>
        </div>
      `;
      btn.addEventListener("click", () => openDrawer(idx));
      heroBento.appendChild(btn);
    });

    // Stacked Horizontal Gradient Project Banners (exact reference .lit wipe + custom cursor!)
    const bannerStack = document.getElementById("banner-stack");
    bannerStack.innerHTML = "";
    const bannerEls = [];

    function setLitBanner(activeIdx) {
      bannerEls.forEach((el, i) => el.classList.toggle("lit", i === activeIdx));
    }

    cfg.panels.forEach((p, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "project-banner reveal-on-scroll";
      card.style.setProperty("--c", p.accent || "#ff8a2b");
      card.innerHTML = `
        <div class="banner-text">
          <h3 class="banner-title">${p.title}</h3>
          <p class="banner-sub">${p.subtitle}</p>
        </div>
        <div class="banner-art">
          <img src="${panelUrls[idx]}" alt="${p.title}" />
        </div>
      `;
      card.addEventListener("pointerenter", () => {
        setLitBanner(idx);
      });
      card.addEventListener("click", () => openDrawer(idx));
      bannerStack.appendChild(card);
      bannerEls.push(card);
    });

    // Keep first card lit by default, matching the reference behavior
    if (bannerEls.length) setLitBanner(0);

    // Horizontal Film-Strip Reel
    const reelStrip = document.getElementById("reel-strip");
    reelStrip.innerHTML = "";
    cfg.panels.forEach((p, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "reel-card";
      card.innerHTML = `
        <img src="${panelUrls[idx]}" alt="${p.title}" />
        <div class="reel-card-inner">
          <span class="mono-meta">${p.code} · ${p.category} · ${p.year}</span>
          <h3>${p.title}</h3>
          <p>${p.subtitle}</p>
        </div>
      `;
      card.addEventListener("click", () => openDrawer(idx));
      reelStrip.appendChild(card);
    });

    // Stats row
    document.getElementById("stats-row").innerHTML = cfg.stats
      .map(
        (s, i) => `
        <div class="stat-item">
          <strong id="stat-${i}">0${s.suffix}</strong>
          <span>${s.label}</span>
        </div>`
      )
      .join("");

    // Capabilities grid
    document.getElementById("cap-grid").innerHTML = cfg.capabilities
      .map(
        (c) => `
        <article class="cap-card reveal-on-scroll">
          <span class="mono-meta">${c.index}</span>
          <h3>${c.title}</h3>
          <p>${c.copy}</p>
          <div class="tag-row">
            ${c.tags.map((t) => `<span class="tag">${t}</span>`).join("")}
          </div>
        </article>`
      )
      .join("");
  }

  /* =========================================================
     4. CASE STUDY DRAWER, TOAST, CLOCK, STATS
     ========================================================= */
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const drawerClose = document.getElementById("drawer-close");
  const drawerCta = document.getElementById("drawer-cta");

  function openDrawer(idx) {
    const p = cfg.panels[idx];
    document.getElementById("drawer-meta").textContent = `${p.code} · ${p.year} · ${p.category}`;
    const img = document.getElementById("drawer-img");
    img.src = panelUrls[idx];
    img.alt = p.title;
    document.getElementById("drawer-title").textContent = p.title;
    document.getElementById("drawer-sub").textContent = p.subtitle;
    document.getElementById("drawer-summary").textContent = p.summary;
    document.getElementById("drawer-tags").innerHTML = p.tags
      .map((t) => `<span class="tag">${t}</span>`)
      .join("");
    drawerBackdrop.classList.add("open");
    drawerBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    drawerBackdrop.classList.remove("open");
    drawerBackdrop.setAttribute("aria-hidden", "true");
  }

  drawerClose.addEventListener("click", closeDrawer);
  drawerCta.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", (e) => {
    if (e.target === drawerBackdrop) closeDrawer();
  });

  const toast = document.getElementById("toast");
  document.getElementById("copy-email").addEventListener("click", () => {
    navigator.clipboard?.writeText(cfg.email).catch(() => {});
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2200);
  });

  const clockEl = document.getElementById("hero-clock");
  function updateClock() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    clockEl.textContent = `${hh}:${mm}:${ss} LOCAL`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  function animateStats() {
    if (statsAnimated) return;
    statsAnimated = true;
    cfg.stats.forEach((s, i) => {
      const el = document.getElementById(`stat-${i}`);
      const start = performance.now();
      const dur = 1100;
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = `${Math.round(s.value * eased)}${s.suffix}`;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          if (entry.target.closest("#about")) animateStats();
        }
      });
    },
    { threshold: 0.14 }
  );

  /* =========================================================
     5. INTRO ENGINE (Marvel Flipbook + Comic Strip Slice & Slide)
     ========================================================= */
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function renderTitle(text, sourceCanvas, opts = {}) {
    const cw = titleCanvas.width / DPR;
    const ch = titleCanvas.height / DPR;
    const scale = opts.scale || 1;
    const sweep = opts.sweep;

    tctx.clearRect(0, 0, cw, ch);
    tctx.save();
    tctx.translate(cw / 2, ch / 2);
    tctx.scale(scale, scale);

    const baseSize = Math.min(ch * 0.62, cw / Math.max(6, text.length * 0.56));
    tctx.font = `900 ${baseSize}px "Mona Sans", "Inter", system-ui, sans-serif`;
    tctx.textAlign = "center";
    tctx.textBaseline = "middle";
    tctx.fillStyle = "#ffffff";
    tctx.fillText(text, 0, 0);

    tctx.globalCompositeOperation = "source-in";
    if (sourceCanvas) tctx.drawImage(sourceCanvas, -cw / 2, -ch / 2, cw, ch);

    if (typeof sweep === "number" && titleTexture) {
      const sw = cw * clamp(sweep, 0, 1);
      tctx.save();
      tctx.beginPath();
      tctx.rect(-cw / 2, -ch / 2, sw, ch);
      tctx.clip();
      tctx.drawImage(titleTexture, -cw / 2, -ch / 2, cw, ch);
      const grad = tctx.createLinearGradient(-cw / 2 + sw - 46, 0, -cw / 2 + sw + 10, 0);
      grad.addColorStop(0, "rgba(255, 178, 92, 0)");
      grad.addColorStop(0.65, "rgba(255, 210, 145, 0.72)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0.96)");
      tctx.fillStyle = grad;
      tctx.fillRect(-cw / 2 + sw - 46, -ch / 2, 56, ch);
      tctx.restore();
    }
    tctx.restore();
  }

  function finishIntro() {
    introDone = true;
    ictx.clearRect(0, 0, W, H);
    tctx.clearRect(0, 0, titleCanvas.width / DPR, titleCanvas.height / DPR);
    overlay.classList.add("bars-out", "title-exit", "is-done");
    body.classList.remove("intro-locked");
    body.classList.add("ui-ready");
    progressFill.style.width = "100%";
  }

  function replayIntro() {
    window.scrollTo({ top: 0, behavior: "instant" });
    introDone = false;
    body.classList.remove("ui-ready");
    body.classList.add("intro-locked");
    overlay.classList.remove("bars-out", "title-exit", "is-done");
    introStart = performance.now();
    progressFill.style.width = "0%";
    if (reducedMotion) finishIntro();
  }

  /* =========================================================
     6. CONTINUOUS 60FPS LOOP (Galaxy + Intro + Scroll Reel)
     ========================================================= */
  const reelSection = document.getElementById("reel");
  const reelStrip = document.getElementById("reel-strip");
  const reelCount = document.getElementById("reel-count");
  const reelBarFill = document.getElementById("reel-bar-fill");

  function updateScrollEffects(now) {
    const sy = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pageProg = clamp(sy / maxScroll, 0, 1);
    scrollMeter.style.width = `${(pageProg * 100).toFixed(2)}%`;

    const rRect = reelSection.getBoundingClientRect();
    const rTotal = Math.max(1, reelSection.offsetHeight - window.innerHeight);
    const rProg = clamp(-rRect.top / rTotal, 0, 1);
    const inReel = rRect.top <= 0 && rRect.bottom >= window.innerHeight;

    // Alternate sides to match each section's layout:
    // Hero (center) -> Work on left (sphere RIGHT) -> Cinema Strip on right (sphere LEFT, held still inside)
    // -> Craft on left (sphere RIGHT) -> Contact on left (sphere RIGHT)
    const sphereSize = armCanvas.offsetWidth || 460;
    const maxShift = Math.max(0, (window.innerWidth - sphereSize) * 0.38);
    let targetX = armX;
    let targetY = armY;

    if (inReel) {
      // Hold completely still on the left side while scrolling through Cinema Strip
      targetX = -maxShift;
      targetY = 0;
    } else if (rRect.top > 0) {
      // Above Cinema Strip: Hero (center) -> Work (right) -> approach Reel (left)
      const workEl = document.getElementById("work");
      const wRect = workEl ? workEl.getBoundingClientRect() : null;
      if (wRect && wRect.top > window.innerHeight * 0.45) {
        targetX = 0;
      } else if (rRect.top < window.innerHeight * 0.55) {
        targetX = -maxShift;
      } else {
        targetX = maxShift;
      }
      targetY = Math.sin(pageProg * Math.PI) * 14;
    } else {
      // Below Cinema Strip: Craft is on the left (sphere RIGHT) -> Contact is centered (sphere CENTER)
      const contactEl = document.getElementById("contact");
      const cRect = contactEl ? contactEl.getBoundingClientRect() : null;
      if (cRect && cRect.top < window.innerHeight * 0.55) {
        targetX = 0;
        targetY = 0;
      } else {
        targetX = maxShift;
        targetY = Math.sin(pageProg * Math.PI) * 12;
      }
    }

    if (!armReady) {
      armX = targetX;
      armY = targetY;
      armReady = true;
    } else if (inReel) {
      // Ease gently into the locked left spot and freeze once arrived
      armX += (targetX - armX) * 0.08;
      armY += (targetY - armY) * 0.08;
    } else {
      armX += (targetX - armX) * 0.055;
      armY += (targetY - armY) * 0.055;
    }
    const scale = body.classList.contains("ui-ready") ? 1 : 0.96;
    armCanvas.style.transform = `translate3d(calc(-50% + ${armX.toFixed(1)}px), calc(-50% + ${armY.toFixed(1)}px), 0) scale(${scale})`;

    drawArmillarySphere(pageProg, now);

    const viewportW = reelSection.querySelector(".reel-viewport")?.clientWidth || window.innerWidth;
    const maxX = Math.max(0, reelStrip.scrollWidth - viewportW + 48);
    reelStrip.style.transform = `translate3d(${(-rProg * maxX).toFixed(1)}px, 0, 0)`;
    reelBarFill.style.width = `${(rProg * 100).toFixed(1)}%`;
    const activeIdx = Math.min(cfg.panels.length, Math.floor(rProg * cfg.panels.length) + 1);
    reelCount.textContent = `${String(activeIdx).padStart(2, "0")} / ${String(cfg.panels.length).padStart(2, "0")}`;
  }

  function frame(now) {
    if (!introDone) {
      const e = now - introStart;
      progressFill.style.width = `${clamp((e / T.total) * 100, 0, 100).toFixed(1)}%`;

      if (e < T.blackEnd) {
        ictx.fillStyle = "#000";
        ictx.fillRect(0, 0, W, H);
        tctx.clearRect(0, 0, titleCanvas.width / DPR, titleCanvas.height / DPR);
      } else if (e < T.flipEnd) {
        const local = e - T.blackEnd;
        const cutIdx = Math.floor(local / 145) % panelCanvases.length;
        const cutP = (local % 145) / 145;
        ictx.fillStyle = "#000";
        ictx.fillRect(0, 0, W, H);
        ictx.drawImage(panelCanvases[cutIdx], 0, 0, W, H);

        const wipeX = -W * 0.25 + cutP * W * 1.3;
        ictx.fillStyle = "rgba(0, 0, 0, 0.58)";
        ictx.beginPath();
        ictx.moveTo(wipeX, 0);
        ictx.lineTo(wipeX + 58, 0);
        ictx.lineTo(wipeX - 18, H);
        ictx.lineTo(wipeX - 76, H);
        ictx.closePath();
        ictx.fill();

        if (cutIdx % 3 === 0 && cutP < 0.22) {
          ictx.fillStyle = "rgba(230, 36, 41, 0.16)";
          ictx.fillRect(0, 0, W, H);
        }
        tctx.clearRect(0, 0, titleCanvas.width / DPR, titleCanvas.height / DPR);
      } else if (e < T.zoomEnd) {
        ictx.fillStyle = "#000";
        ictx.fillRect(0, 0, W, H);
        const p = easeOutCubic((e - T.flipEnd) / (T.zoomEnd - T.flipEnd));
        const cutIdx = Math.floor((e - T.flipEnd) / 145) % panelCanvases.length;
        renderTitle(cfg.headline, panelCanvases[cutIdx], { scale: 4.6 - p * 3.6 });
      } else if (e < T.lockEnd) {
        ictx.fillStyle = "#000";
        ictx.fillRect(0, 0, W, H);
        const p = (e - T.zoomEnd) / (T.lockEnd - T.zoomEnd);
        const cutIdx = Math.floor((e - T.zoomEnd) / 150) % panelCanvases.length;
        renderTitle(cfg.headline, panelCanvases[cutIdx], { scale: 1, sweep: p });
      } else if (e < T.sliceEnd) {
        renderTitle(cfg.headline, titleTexture, { scale: 1 });
        const stripCount = 6;
        const sh = Math.ceil(H / stripCount);

        if (e < T.sliceArm) {
          const p = easeOutCubic((e - T.lockEnd) / (T.sliceArm - T.lockEnd));
          ictx.fillStyle = "#000";
          ictx.fillRect(0, 0, W, H);
          for (let i = 1; i < stripCount; i++) {
            const y = i * sh;
            const lineW = W * p;
            ictx.fillStyle = i % 2 === 0 ? "rgba(255, 138, 43, 0.88)" : "rgba(180, 197, 255, 0.82)";
            ictx.fillRect((W - lineW) / 2, y - 0.75, lineW, 1.5);
          }
        } else {
          overlay.classList.add("bars-out");
          body.classList.add("ui-ready");
          const p = clamp((e - T.sliceArm) / (T.sliceEnd - T.sliceArm), 0, 1);
          ictx.clearRect(0, 0, W, H);

          const mid = (stripCount - 1) / 2;
          for (let i = 0; i < stripCount; i++) {
            const delay = Math.abs(i - mid) * 0.08;
            const sp = clamp((p - delay) / 0.72, 0, 1);
            if (sp >= 1) continue;

            const move = easeInOutCubic(sp);
            const dir = i % 2 === 0 ? -1 : 1;
            const x = dir * move * (W + 40);
            const y = i * sh;

            ictx.fillStyle = "#030306";
            ictx.fillRect(x, y, W, sh + 1);

            const edgeX = dir < 0 ? x + W - 3 : x;
            ictx.fillStyle = i % 2 === 0 ? "#ff8a2b" : "#b4c5ff";
            ictx.globalAlpha = 1 - move * 0.65;
            ictx.fillRect(edgeX, y, 3, sh + 1);
            ictx.globalAlpha = 1;
          }

          if (p > 0.45) overlay.classList.add("title-exit");
        }
      } else if (e >= T.total) {
        finishIntro();
      } else {
        ictx.clearRect(0, 0, W, H);
        overlay.classList.add("bars-out", "title-exit");
      }
    }

    updateScrollEffects(now);
    requestAnimationFrame(frame);
  }

  // Controls
  window.addEventListener("resize", resize);
  skipBtn.addEventListener("click", finishIntro);
  replayTop.addEventListener("click", replayIntro);
  replayHero.addEventListener("click", replayIntro);
  window.addEventListener("keydown", (ev) => {
    if (ev.key.toLowerCase() === "r" && ev.target.tagName !== "INPUT") replayIntro();
    if (ev.key === "Escape") {
      if (drawerBackdrop.classList.contains("open")) closeDrawer();
      else if (!introDone) finishIntro();
    }
  });

  // Boot
  body.classList.add("intro-locked");
  buildPanels();
  resize();
  buildHomepage();
  document.querySelectorAll(".reveal-on-scroll").forEach((el) => revealObserver.observe(el));

  if (reducedMotion) finishIntro();
  requestAnimationFrame(frame);
})();
