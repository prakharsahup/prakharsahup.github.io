/**
 * SymbiotePixelTransition — Zero-Dependency WebGL2 Theme Transition Engine
 * Combines organic Venom-like branching tendrils with Florian Boelter-inspired
 * multi-scale pixel quantization, Bayer ordered dithering, and digital fragmentation.
 *
 * Variations:
 *   - "pixelated" : Variation A — Chunky multi-scale pixelated symbiote tendrils
 *   - "dithered"  : Variation B — Bayer 4x4/8x8 ordered dithering infection
 *   - "digital"   : Variation C — Aggressive branching + glitch slices & fragments
 *
 * Supports:
 *   - Both Light->Dark and Dark->Light directions
 *   - Exact click/toggle origin point
 *   - Graceful mid-animation reversal on repeated clicks
 *   - prefers-reduced-motion fallback & WebGL context-loss recovery
 *   - Full cleanup via destroy()
 */
(function (global) {
  "use strict";

  const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uTime;
uniform float uIn;       // 0 -> 1 engulfing phase
uniform float uOut;      // 0 -> 1 dissolving/retreating phase
uniform float uToDark;   // 1.0 = Light->Dark (black symbiote), 0.0 = Dark->Light (paper symbiote)
uniform int uMode;       // 0 = pixelated, 1 = dithered, 2 = digital

out vec4 o;

// --- Hash & Value Noise ---
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  return vn(p) * 0.54 + vn(p * 2.13 + 7.3) * 0.29 + vn(p * 4.27 + 3.1) * 0.17;
}

// --- Voronoi Cells for Strands & Webs ---
vec4 cells(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec4 r = vec4(9.0, 9.0, 0.0, 0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = i + g;
      float d = length(g + vec2(hash(c + 0.7), hash(c + 5.3)) - f);
      if (d < r.x) {
        r = vec4(d, r.x, c);
      } else if (d < r.y) {
        r.y = d;
      }
    }
  }
  return r;
}

// --- Bayer 4x4 & 8x8 Ordered Dithering ---
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x * 0.5 + a.y * a.y * 0.75);
}

float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

float bayer8(vec2 a) {
  return bayer4(0.5 * a) * 0.25 + bayer2(a);
}

// --- Shared Organic Symbiote Field ---
// Returns signed density: > 0 is inside symbiote, <= 0 is outside.
float symbioteField(vec2 p, float aggressive) {
  vec2 d = p - uOrigin;
  float l = length(d);
  float maxD = length(max(uOrigin, uRes - uOrigin));
  float r = l / max(maxD, 1.0);
  vec2 dir = d / max(l, 1.0);

  // Domain-warped tendrils moving at different angular speeds
  float ang = atan(dir.y, dir.x);
  float branchA = vn(vec2(ang * (3.0 + aggressive * 2.5), r * 2.4 - uTime * 0.55) + 3.1);
  float branchB = vn(dir * (9.5 + aggressive * 5.0) + r * 3.8 - uTime * 0.4 + 11.4);
  float branchC = fbm(p / (95.0 - aggressive * 24.0) + vec2(uTime * 0.22, -uTime * 0.18));

  // Long irregular fingers shooting ahead of the main body
  float tendrils =
    pow(branchA, 2.2 - aggressive * 0.2) * (0.92 + aggressive * 0.35) +
    pow(branchB, 2.8) * (0.48 + aggressive * 0.28) +
    (branchC - 0.45) * 0.42;

  float cover = uIn * 1.88 - r - 0.14 + tendrils * min(uIn * 2.1, 1.0);

  // Retreat / dissolve: warped Voronoi web holes tear open from the far side first
  vec2 w = p + (vec2(vn(p / 95.0 + uTime * 0.32), vn(p / 95.0 + 7.2 - uTime * 0.28)) - 0.5) * 125.0;
  vec4 k = cells(w / vec2(138.0, 168.0));
  float edgeWeb = k.y - k.x;
  float go = clamp(uOut * 2.35 - (1.0 - r) * 1.1 + (vn(p / 150.0 + 4.0) - 0.5) * 0.36, 0.0, 1.25);
  float tear = mix(1.12, -0.05, go) - edgeWeb * (1.0 + aggressive * 0.25);

  return min(cover, tear);
}

// Snap coordinates to square pixel cells
vec2 snapGrid(vec2 p, float cell) {
  return (floor(p / cell) + 0.5) * cell;
}

void main() {
  vec2 rawP = vec2(gl_FragCoord.x, uRes.y * uScale - gl_FragCoord.y) / uScale;

  // Base theme colors matching the demo palette
  vec3 bodyCol = uToDark > 0.5 ? vec3(0.031, 0.035, 0.043) : vec3(0.945, 0.941, 0.922);
  vec3 accentCol = vec3(0.004, 0.275, 0.988);   // Florian electric blue (#0146FC)
  vec3 skyCol = vec3(0.353, 0.565, 1.0);        // Secondary bright blue (#5A90FF)
  vec3 rimNeutral = uToDark > 0.5 ? vec3(0.88, 0.9, 0.96) : vec3(0.11, 0.11, 0.13);

  float alpha = 0.0;
  vec3 color = bodyCol;

  // =========================================================================
  // VARIATION A: PIXELATED SYMBIOTE
  // Multi-scale chunky square voxels driven directly by organic tendril math
  // =========================================================================
  if (uMode == 0) {
    float rawF = symbioteField(rawP, 0.15);

    // Choose pixel size dynamically based on proximity to the crawling boundary
    float edgeBand = abs(rawF);
    float cell = edgeBand < 0.12 ? 6.0 : (edgeBand < 0.28 ? 12.0 : 18.0);
    vec2 qp = snapGrid(rawP, cell);
    float f = symbioteField(qp, 0.15);

    // Small pixel clusters breaking off ahead of the tendrils
    vec2 fineP = snapGrid(rawP, 4.0);
    float fineF = symbioteField(fineP, 0.15);
    float fragNoise = hash(floor(rawP / 4.0) + floor(uTime * 10.0) * 0.01);
    bool detachedShard = fineF > -0.14 && fineF <= 0.0 && fragNoise > 0.78 - fineF * 4.5;

    // Slight square-edge bevel lighting inside the pixel mass
    float rightF = symbioteField(qp + vec2(cell, 0.0), 0.15);
    float topF = symbioteField(qp - vec2(0.0, cell), 0.15);
    bool isRim = f > 0.0 && (rightF <= 0.0 || topF <= 0.0);

    if (f > 0.0) {
      alpha = 1.0;
      float sheen = fbm(qp / 90.0 + uTime * 0.25);
      if (isRim) {
        color = mix(bodyCol, accentCol, 0.78);
      } else if (f < 0.10) {
        color = mix(bodyCol, rimNeutral, 0.16);
      } else {
        color = mix(bodyCol, bodyCol + vec3(0.055 * (uToDark > 0.5 ? 1.0 : -1.0)), smoothstep(0.58, 0.85, sheen));
      }
    } else if (detachedShard) {
      alpha = 1.0;
      color = fragNoise > 0.90 ? accentCol : bodyCol;
    } else if (rawF > -0.06 && rawF <= 0.0) {
      // Soft creeping shadow ahead of the pixel body
      alpha = smoothstep(-0.06, 0.0, rawF) * 0.26 * (1.0 - uOut);
      color = vec3(0.0);
    }
  }

  // =========================================================================
  // VARIATION B: DITHERED INFECTION
  // Bayer 4x4 & 8x8 ordered dithering merged with organic cellular spread
  // =========================================================================
  else if (uMode == 1) {
    float cell = 3.0;
    vec2 qp = snapGrid(rawP, cell);
    float f = symbioteField(qp, 0.25);
    float rawEdge = fbm(qp / 52.0 - uTime * 0.2);

    // Dual-layer Bayer threshold creates an authentic editorial print transition
    float b8 = bayer8(rawP / cell);
    float b4 = bayer4(rawP / (cell * 2.0));
    float dither = mix(b8, b4, 0.35);

    // Normalize field across a wide, rich dither zone
    float density = clamp((f + 0.34) / 0.52 + (rawEdge - 0.5) * 0.28, 0.0, 1.0);

    // Sparse infection speckles right on the threshold edge
    float infectLine = smoothstep(0.18, 0.45, density) * smoothstep(0.72, 0.45, density);
    float sparkle = hash(floor(rawP / cell) + floor(uTime * 12.0));

    if (density > dither) {
      alpha = 1.0;
      if (infectLine > 0.35 && sparkle > 0.86) {
        color = uToDark > 0.5 ? accentCol : skyCol;
      } else {
        color = bodyCol;
      }
    } else if (f > -0.26 && f <= -0.10) {
      // Faint ordered-dither precursor dots
      float pre = clamp((f + 0.26) / 0.16, 0.0, 1.0);
      if (pre * 0.42 > b8) {
        alpha = 0.32 * (1.0 - uOut);
        color = accentCol;
      }
    }
  }

  // =========================================================================
  // VARIATION C: DIGITAL VENOM
  // Aggressive tendrils + horizontal glitch slices + scattered fragments
  // =========================================================================
  else {
    float beat = floor(uTime * 18.0);
    float rowH = 8.0 + 18.0 * hash(vec2(beat, floor(rawP.y / 28.0)));
    float stripId = floor(rawP.y / rowH);
    float stripChance = hash(vec2(stripId, beat));

    // Only slice strips near the advancing/retreating edge
    float baseF = symbioteField(rawP, 0.55);
    float edgeMask = smoothstep(0.32, 0.04, abs(baseF));
    float glitchAmt = step(0.68, stripChance) * edgeMask * (hash(vec2(stripId, beat + 5.0)) - 0.5) * 86.0;

    vec2 gp = rawP + vec2(glitchAmt, 0.0);
    float cell = abs(baseF) < 0.16 ? 5.0 : 11.0;
    vec2 qp = snapGrid(gp, cell);
    float f = symbioteField(qp, 0.55);

    // Chromatic digital pixel tears along the outer edge
    float b = bayer4(gp / 4.0);
    float flick = hash(floor(gp / 6.0) + beat * 0.17);
    float shard = step(0.84, flick) * smoothstep(-0.24, -0.01, f) * step(f, 0.0);

    if (f > 0.0) {
      alpha = 1.0;
      float vein = smoothstep(0.0, 0.06, f) * smoothstep(0.14, 0.05, f);
      if (vein > 0.4 && flick > 0.72) {
        color = flick > 0.90 ? vec3(1.0) : skyCol;
      } else if (f < 0.045) {
        color = accentCol;
      } else if (f < 0.15 && f > b * 0.14) {
        color = bodyCol;
      } else {
        color = mix(bodyCol, accentCol, 0.06 * smoothstep(0.55, 0.9, flick));
      }
    } else if (shard > 0.5) {
      alpha = 1.0;
      color = flick > 0.93 ? accentCol : (flick > 0.88 ? skyCol : bodyCol);
    } else if (abs(glitchAmt) > 12.0 && baseF > -0.10) {
      alpha = 0.22;
      color = accentCol;
    }
  }

  o = vec4(color, alpha);
}`;

  const MODE_MAP = {
    pixelated: 0,
    dithered: 1,
    digital: 2,
  };

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Shader compile error: " + log);
    }
    return shader;
  }

  function createSymbioteTransition(options) {
    const opts = Object.assign(
      {
        mode: "pixelated",
        maxDpr: 1.5,
        inMs: 760,
        holdMs: 70,
        outMs: 760,
        zIndex: 9999,
      },
      options || {}
    );

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let canvas = null;
    let gl = null;
    let program = null;
    let uniforms = null;
    let rafId = 0;

    // Active animation state — supports smooth mid-animation reversal!
    let state = null;

    function ensureInit() {
      if (gl && program) return true;
      if (reducedMotion || typeof document === "undefined") return false;

      canvas = document.createElement("canvas");
      canvas.className = "symbiote-pixel-canvas";
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText = [
        "position:fixed",
        "inset:0",
        "width:100vw",
        "height:100vh",
        "pointer-events:none",
        "display:none",
        `z-index:${opts.zIndex}`,
      ].join(";");
      document.body.appendChild(canvas);

      gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
        failIfMajorPerformanceCaveat: false,
      });

      if (!gl) {
        canvas.remove();
        canvas = null;
        return false;
      }

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        canvas.remove();
        gl = null;
        canvas = null;
        throw new Error("WebGL2 link error: " + log);
      }

      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(
        gl.SRC_ALPHA,
        gl.ONE_MINUS_SRC_ALPHA,
        gl.ONE,
        gl.ONE_MINUS_SRC_ALPHA
      );

      uniforms = {
        uRes: gl.getUniformLocation(program, "uRes"),
        uOrigin: gl.getUniformLocation(program, "uOrigin"),
        uScale: gl.getUniformLocation(program, "uScale"),
        uTime: gl.getUniformLocation(program, "uTime"),
        uIn: gl.getUniformLocation(program, "uIn"),
        uOut: gl.getUniformLocation(program, "uOut"),
        uToDark: gl.getUniformLocation(program, "uToDark"),
        uMode: gl.getUniformLocation(program, "uMode"),
      };

      canvas.addEventListener("webglcontextlost", handleContextLost);
      return true;
    }

    function handleContextLost(e) {
      e.preventDefault();
      cancelAnimationFrame(rafId);
      if (state && !state.swapped) state.onSwap();
      if (canvas) canvas.style.display = "none";
      state = null;
      gl = null;
      program = null;
    }

    function syncSize() {
      if (!canvas || !gl) return { w: 1, h: 1, dpr: 1 };
      const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
      }
      return { w, h, dpr };
    }

    function setMode(nextMode) {
      if (nextMode in MODE_MAP) opts.mode = nextMode;
    }

    function play(params) {
      const {
        originX = window.innerWidth - 40,
        originY = 32,
        toDark = false,
        mode = opts.mode,
        onSwap = function () {},
        onComplete = function () {},
      } = params || {};

      if (reducedMotion || !ensureInit()) {
        onSwap();
        onComplete();
        return Promise.resolve(true);
      }

      // If already animating, gracefully handle mid-animation click:
      // Finish the pending theme swap immediately if it hasn't fired, then smoothly
      // reverse/retarget from the current visual coverage without flashing!
      if (state) {
        if (!state.swapped) {
          state.onSwap();
          state.swapped = true;
        }
        state.toDark = toDark;
        state.originX = originX;
        state.originY = originY;
        state.mode = MODE_MAP[mode] ?? MODE_MAP.pixelated;
        state.onSwap = onSwap;
        state.onComplete = onComplete;
        state.swapped = false;
        // Reverse cleanly back through engulf -> reveal
        state.phase = "in";
        state.phaseProgress = Math.max(0, 1 - state.outProgress);
        return state.promise;
      }

      syncSize();
      canvas.style.display = "block";

      let resolvePromise;
      const promise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      state = {
        originX,
        originY,
        toDark,
        mode: MODE_MAP[mode] ?? MODE_MAP.pixelated,
        onSwap,
        onComplete,
        swapped: false,
        phase: "in", // "in" -> "hold" -> "out"
        phaseProgress: 0,
        inProgress: 0,
        outProgress: 0,
        holdElapsed: 0,
        elapsed: 0,
        lastNow: 0,
        promise,
        resolve: resolvePromise,
      };

      rafId = requestAnimationFrame(tick);
      return promise;
    }

    function tick(now) {
      if (!state || !gl || !program) return;
      if (!state.lastNow) state.lastNow = now;
      const dt = Math.min(50, now - state.lastNow);
      state.lastNow = now;
      state.elapsed += dt;

      if (state.phase === "in") {
        state.phaseProgress = Math.min(1, state.phaseProgress + dt / opts.inMs);
        state.inProgress = state.phaseProgress;
        state.outProgress = 0;
        if (state.phaseProgress >= 1) {
          if (!state.swapped) {
            state.swapped = true;
            state.onSwap();
          }
          state.phase = "hold";
          state.holdElapsed = 0;
        }
      } else if (state.phase === "hold") {
        state.holdElapsed += dt;
        state.inProgress = 1;
        state.outProgress = 0;
        if (state.holdElapsed >= opts.holdMs) {
          state.phase = "out";
          state.phaseProgress = 0;
        }
      } else {
        state.phaseProgress = Math.min(1, state.phaseProgress + dt / opts.outMs);
        state.inProgress = 1;
        state.outProgress = state.phaseProgress;
      }

      const { w, h, dpr } = syncSize();
      const g = state.inProgress;
      const oRaw = state.outProgress;
      const uIn = g * g * (1.85 - 0.85 * g);
      const uOut = oRaw * oRaw * (3 - 2 * oRaw);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(uniforms.uRes, w, h);
      gl.uniform2f(uniforms.uOrigin, state.originX, state.originY);
      gl.uniform1f(uniforms.uScale, dpr);
      gl.uniform1f(uniforms.uTime, state.elapsed / 1000);
      gl.uniform1f(uniforms.uIn, uIn);
      gl.uniform1f(uniforms.uOut, uOut);
      gl.uniform1f(uniforms.uToDark, state.toDark ? 1.0 : 0.0);
      gl.uniform1i(uniforms.uMode, state.mode);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (state.phase === "out" && state.phaseProgress >= 1) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        canvas.style.display = "none";
        const doneCb = state.onComplete;
        const doneResolve = state.resolve;
        state = null;
        doneCb();
        doneResolve(true);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    }

    function warmup() {
      try {
        ensureInit();
      } catch (err) {
        console.warn("WebGL2 symbiote unavailable, switching directly.", err);
      }
    }

    function destroy() {
      cancelAnimationFrame(rafId);
      if (canvas) {
        canvas.removeEventListener("webglcontextlost", handleContextLost);
        canvas.remove();
        canvas = null;
      }
      gl = null;
      program = null;
      state = null;
    }

    return {
      play,
      warmup,
      setMode,
      destroy,
      isBusy: () => Boolean(state),
    };
  }

  global.createSymbioteTransition = createSymbioteTransition;
})(window);
