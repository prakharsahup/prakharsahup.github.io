/**
 * OozeThemeTransition — Faithful WebGL2 Recreation of the Reference
 * Dark/Light Liquid Theme Transition (https://portfoliosoumacloud.vercel.app/)
 *
 * Dependencies: Zero (uses native WebGL2; falls back to instant switch if unavailable
 * or if `prefers-reduced-motion: reduce` is active).
 *
 * Reusable API:
 *   const ooze = createOozeTransition({
 *     tint: [0.96, 0.54, 0.21], // Fresnel rim accent (#f58a36)
 *     maxDpr: 1.25,
 *   });
 *   await ooze.play({
 *     originX,
 *     originY,
 *     toDark: true,           // true = Light -> Dark, false = Dark -> Light
 *     onSwap: () => { ... },  // Called at peak black coverage (zero flash)
 *   });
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

vec3 goo(vec3 n, vec3 tint) {
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float key = pow(max(dot(r, normalize(vec3(-0.45, 0.75, 0.62))), 0.0), 26.0);
  float strip = smoothstep(0.16, 0.0, abs(r.y * 0.9 + r.x * 0.35 - 0.62)) * smoothstep(0.2, 0.7, r.z + 0.5);
  float fres = pow(1.0 - n.z, 2.4);
  return vec3(0.008)
    + vec3(0.90) * key * 0.95
    + vec3(0.74) * strip * 0.38
    + vec3(0.55) * fres * 0.34 * smoothstep(-0.2, 0.8, -n.x)
    + tint * fres * 0.55 * smoothstep(-0.1, 0.8, n.x);
}

uniform vec2 uRes;
uniform vec2 uO;
uniform vec3 uTint;
uniform float uT;
uniform float uIn;
uniform float uOut;
uniform float uScale;
out vec4 o;

float field(vec2 p) {
  vec2 d = p - uO;
  float l = length(d);
  float r = l / length(max(uO, uRes - uO));
  vec2 dir = d / max(l, 1.0);

  // Going out: long organic fingers rush ahead of the liquid mass
  float f = vn(dir * 5.5 + r * 2.2 + 3.0);
  float g = vn(dir * 13.0 + r * 4.0 - uT * 0.5 + 11.0);
  float cover = uIn * 1.75 - r - 0.12
    + (pow(f, 2.6) * 0.95 + pow(g, 3.0) * 0.42 - 0.18) * min(uIn * 2.2, 1.0)
    + (vn(p / 38.0 + uT) - 0.5) * 0.035;

  // Letting go: Voronoi cellular holes tear open and leave viscous strands, far side first
  vec2 w = p + (vec2(vn(p / 90.0 + uT * 0.3), vn(p / 90.0 + 7.0 - uT * 0.3)) - 0.5) * 120.0;
  vec4 k = cells(w / vec2(150.0, 190.0));
  float go = clamp(uOut * 2.3 - (1.0 - r) * 1.15 + (vn(p / 170.0 + 4.0) - 0.5) * 0.35, 0.0, 1.2);
  return min(cover, mix(1.05, -0.03, go) - (k.y - k.x) * 1.05);
}

float height(vec2 p) {
  float f = clamp(field(p) / 0.16, 0.0, 1.0);
  return sqrt(1.0 - (1.0 - f) * (1.0 - f)) * 15.0
    + (vn(vec2(p.x + p.y * 0.5, p.y - p.x * 0.4) / vec2(330.0, 150.0) + uT * 0.35) * 96.0
      + vn(p / vec2(120.0, 64.0) - uT * 0.5) * 15.0) * f;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uScale - gl_FragCoord.y) / uScale;
  float f = field(p);
  if (f <= 0.0) {
    // Soft ambient shadow cast ahead of the liquid boundary
    o = vec4(0.0, 0.0, 0.0, smoothstep(-0.05, 0.0, f) * 0.35 * (1.0 - uOut));
    return;
  }
  float h = height(p);
  vec3 n = normalize(vec3(
    h - height(p + vec2(1.5, 0.0)),
    -(h - height(p + vec2(0.0, 1.5))),
    1.5
  ));
  o = vec4(goo(n, uTint), smoothstep(0.0, 0.012, f));
}`;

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

  function createOozeTransition(options) {
    const opts = Object.assign(
      {
        tint: [0.96, 0.54, 0.21], // Reference #f58a36 amber Fresnel rim
        maxDpr: 1.25,
        holdMs: 90,
        // Exact asymmetric reference timings (ms)
        toDarkInMs: 1150,
        toDarkOutMs: 750,
        toLightInMs: 620,
        toLightOutMs: 1350,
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
    let busy = false;
    let rafId = 0;

    function ensureInit() {
      if (gl && program) return true;
      if (reducedMotion || typeof document === "undefined") return false;

      canvas = document.createElement("canvas");
      canvas.className = "ooze-transition-canvas";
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
        uO: gl.getUniformLocation(program, "uO"),
        uTint: gl.getUniformLocation(program, "uTint"),
        uT: gl.getUniformLocation(program, "uT"),
        uIn: gl.getUniformLocation(program, "uIn"),
        uOut: gl.getUniformLocation(program, "uOut"),
        uScale: gl.getUniformLocation(program, "uScale"),
      };

      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        cancelAnimationFrame(rafId);
        if (canvas) canvas.style.display = "none";
        busy = false;
        gl = null;
        program = null;
      });

      return true;
    }

    function play(params) {
      const {
        originX = window.innerWidth - 40,
        originY = 32,
        toDark = false,
        onSwap = function () {},
      } = params || {};

      // Reference ignores clicks while an active ooze transition is in flight
      if (busy) return Promise.resolve(false);

      if (reducedMotion || !ensureInit()) {
        onSwap();
        return Promise.resolve(true);
      }

      busy = true;
      const inDur = toDark ? opts.toDarkInMs : opts.toLightInMs;
      const outDur = toDark ? opts.toDarkOutMs : opts.toLightOutMs;
      const holdMs = opts.holdMs;
      const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr);

      let width = window.innerWidth;
      let height = window.innerHeight;
      const syncSize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      syncSize();
      canvas.style.display = "block";

      let startTime = 0;
      let swapped = false;

      return new Promise((resolve) => {
        function frame(now) {
          if (!gl || !program) {
            if (!swapped) onSwap();
            busy = false;
            return resolve(false);
          }

          if (!startTime) startTime = now;
          const elapsed = now - startTime;
          const g = Math.min(elapsed / inDur, 1);
          const outRaw = Math.min(Math.max((elapsed - inDur - holdMs) / outDur, 0), 1);

          // Exact reference easing curves
          const uIn = g * g * (1.8 - 0.8 * g);
          const uOut = outRaw * outRaw * (3 - 2 * outRaw);

          // Swap underlying theme strictly when viewport is 100% covered
          if (g === 1 && !swapped) {
            swapped = true;
            onSwap();
          }

          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(program);
          gl.uniform2f(uniforms.uRes, width, height);
          gl.uniform2f(uniforms.uO, originX, originY);
          gl.uniform3f(uniforms.uTint, opts.tint[0], opts.tint[1], opts.tint[2]);
          gl.uniform1f(uniforms.uT, elapsed / 1000);
          gl.uniform1f(uniforms.uIn, uIn);
          gl.uniform1f(uniforms.uOut, uOut);
          gl.uniform1f(uniforms.uScale, dpr);
          gl.drawArrays(gl.TRIANGLES, 0, 3);

          if (outRaw < 1) {
            rafId = requestAnimationFrame(frame);
          } else {
            canvas.style.display = "none";
            gl.clear(gl.COLOR_BUFFER_BIT);
            busy = false;
            resolve(true);
          }
        }

        rafId = requestAnimationFrame(frame);
      });
    }

    function warmup() {
      try {
        ensureInit();
      } catch (err) {
        console.warn("WebGL2 ooze unavailable, switching directly.", err);
      }
    }

    return {
      play,
      warmup,
      isBusy: () => busy,
    };
  }

  global.createOozeTransition = createOozeTransition;
})(window);
