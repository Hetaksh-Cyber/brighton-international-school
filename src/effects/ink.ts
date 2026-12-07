/**
 * Liquid Cursor Reveal (Home & About heroes).
 * Real-time GPU Navier-Stokes fluid solver (UNSIGNED_BYTE FBO ping-pong for universal WebGL1 support).
 * Injects velocity-aligned aerodynamic droplet wave splats continuously as the cursor moves,
 * swirling via vorticity confinement and pressure projection, and refracting + revealing a hidden
 * candid student-action photo ([data-fx-reveal]) underneath in full vivid color with a Brighton gold/sky rim.
 */
import type { Mount } from './types';
import { getGl, program, texture, release } from './gl';
import { coverUv, dpr, imageReady, loopWhileVisible } from './util';

const QUAD_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const SPLAT_FS = `
precision mediump float;
uniform sampler2D uTarget;
uniform vec2 uPoint;
uniform vec2 uVel;
uniform float uAspect;
uniform float uRadius;
uniform float uIsVel;
varying vec2 vUv;

void main() {
  vec4 base = texture2D(uTarget, vUv);
  vec2 d = vUv - uPoint;
  d.x *= uAspect;

  float speed = length(uVel);
  vec2 dir = speed > 0.0005 ? uVel / speed : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);

  float fwd = dot(d, dir);
  float side = dot(d, perp);

  // Aerodynamic droplet / bow-wave curve: tapered leading nose + flaring wake wings
  float r = uRadius * (1.0 + clamp(speed * 1.45, 0.0, 0.5));
  float stretch = fwd > 0.0 ? 0.82 : 1.6;
  float bowCurve = side * side * 0.68 * clamp(-fwd / max(r, 0.001), 0.0, 1.0);
  float distSq = (fwd / (r * stretch)) * (fwd / (r * stretch)) + ((side * 1.05) / r) * ((side * 1.05) / r) + bowCurve;
  float droplet = exp(-distSq * 2.15);

  float wave = exp(-pow(sqrt(distSq) - 0.88, 2.0) * 14.0) * 0.35;
  float mask = clamp(droplet + wave * clamp(speed * 3.0, 0.0, 1.0), 0.0, 1.0);

  if (uIsVel > 0.5) {
    vec2 oldV = (base.rg - 0.5) * 2.0;
    vec2 force = uVel * mask * 1.9;
    vec2 nextV = clamp(oldV + force, -1.0, 1.0);
    gl_FragColor = vec4(nextV * 0.5 + 0.5, 0.0, 1.0);
  } else {
    float dye = clamp(base.r + mask * 0.78, 0.0, 1.0);
    float crest = clamp(max(base.g, mask), 0.0, 1.0);
    gl_FragColor = vec4(dye, crest, 0.0, 1.0);
  }
}`;

const ADVECT_FS = `
precision mediump float;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uDt;
uniform float uDissipation;
uniform float uIsVel;
varying vec2 vUv;

void main() {
  vec2 vel = (texture2D(uVelocity, vUv).rg - 0.5) * 2.0;
  vec2 prevUv = clamp(vUv - vel * uDt * 0.58, uTexel, 1.0 - uTexel);
  vec4 sampled = texture2D(uSource, prevUv);
  if (uIsVel > 0.5) {
    vec2 v = (sampled.rg - 0.5) * 2.0 * uDissipation;
    gl_FragColor = vec4(v * 0.5 + 0.5, 0.0, 1.0);
  } else {
    float d = max(0.0, sampled.r * uDissipation - uDt * 0.085);
    float g = max(0.0, sampled.g * (uDissipation - 0.015) - uDt * 0.14);
    gl_FragColor = vec4(d, g, 0.0, 1.0);
  }
}`;

const DIVERGENCE_FS = `
precision mediump float;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
varying vec2 vUv;

void main() {
  float L = (texture2D(uVelocity, vUv - vec2(uTexel.x, 0.0)).r - 0.5) * 2.0;
  float R = (texture2D(uVelocity, vUv + vec2(uTexel.x, 0.0)).r - 0.5) * 2.0;
  float B = (texture2D(uVelocity, vUv - vec2(0.0, uTexel.y)).g - 0.5) * 2.0;
  float T = (texture2D(uVelocity, vUv + vec2(0.0, uTexel.y)).g - 0.5) * 2.0;
  float div = 0.5 * (R - L + T - B);
  gl_FragColor = vec4(clamp(div * 0.5 + 0.5, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

const PRESSURE_FS = `
precision mediump float;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexel;
varying vec2 vUv;

void main() {
  float L = (texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).r - 0.5) * 2.0;
  float R = (texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).r - 0.5) * 2.0;
  float B = (texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).r - 0.5) * 2.0;
  float T = (texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).r - 0.5) * 2.0;
  float div = (texture2D(uDivergence, vUv).r - 0.5) * 2.0;
  float p = (L + R + B + T - div) * 0.25;
  gl_FragColor = vec4(clamp(p * 0.5 + 0.5, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

const GRADIENT_FS = `
precision mediump float;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
varying vec2 vUv;

void main() {
  float L = (texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).r - 0.5) * 2.0;
  float R = (texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).r - 0.5) * 2.0;
  float B = (texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).r - 0.5) * 2.0;
  float T = (texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).r - 0.5) * 2.0;
  vec2 vel = (texture2D(uVelocity, vUv).rg - 0.5) * 2.0;
  vel -= vec2(R - L, T - B) * 0.5;
  gl_FragColor = vec4(clamp(vel, -1.0, 1.0) * 0.5 + 0.5, 0.0, 1.0);
}`;

const DISPLAY_FS = `
precision mediump float;
uniform sampler2D uImgBase;
uniform sampler2D uImgReveal;
uniform sampler2D uDye;
uniform sampler2D uVel;
uniform vec4 uCoverBase;
uniform vec4 uCoverReveal;
uniform vec2 uTexel;
uniform float uHasReveal;
varying vec2 vUv;

void main() {
  float dC = texture2D(uDye, vUv).r;
  float dL = texture2D(uDye, vUv - vec2(uTexel.x, 0.0)).r;
  float dR = texture2D(uDye, vUv + vec2(uTexel.x, 0.0)).r;
  float dB = texture2D(uDye, vUv - vec2(0.0, uTexel.y)).r;
  float dT = texture2D(uDye, vUv + vec2(0.0, uTexel.y)).r;
  vec2 grad = vec2(dR - dL, dT - dB);
  vec2 flow = (texture2D(uVel, vUv).rg - 0.5) * 2.0;

  float reveal = smoothstep(0.08, 0.36, dC);
  vec2 uvBase = vUv * uCoverBase.xy + uCoverBase.zw + grad * 0.025 + flow * 0.008 * dC;
  vec2 uvRev = vUv * uCoverReveal.xy + uCoverReveal.zw - grad * 0.038;

  vec3 baseCol = texture2D(uImgBase, clamp(uvBase, 0.0, 1.0)).rgb;
  // Text-protection obsidian scrim baked into baseCol so hero typography is always AA crisp
  float leftScrim = smoothstep(0.66, 0.0, vUv.x) * 0.62;
  float botScrim = smoothstep(0.55, 0.0, vUv.y) * 0.45;
  baseCol = mix(baseCol, vec3(0.02, 0.043, 0.094), clamp(max(leftScrim, botScrim), 0.0, 0.78));

  vec3 revCol;
  if (uHasReveal > 0.5) {
    revCol = texture2D(uImgReveal, clamp(uvRev, 0.0, 1.0)).rgb;
    // Gentle left-edge contrast protection only when directly under headline text
    revCol = mix(revCol, vec3(0.02, 0.043, 0.094), leftScrim * 0.28);
  } else {
    float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
    revCol = baseCol * 1.24 + vec3(0.04, 0.06, 0.1);
    baseCol = mix(vec3(0.03, 0.09, 0.2), vec3(0.38, 0.62, 0.92), smoothstep(0.05, 0.95, lum));
  }

  // Vivid Brighton gold + electric sky refractive droplet rim
  float edge = smoothstep(0.04, 0.24, dC) * (1.0 - smoothstep(0.26, 0.62, dC));
  float spec = clamp(length(grad) * 6.5, 0.0, 1.0);
  vec3 rimCol = mix(vec3(0.22, 0.74, 0.97), vec3(0.96, 0.65, 0.14), clamp(spec + 0.42, 0.0, 1.0));

  vec3 col = mix(baseCol, revCol, reveal);
  col = mix(col, rimCol, edge * 0.76);
  gl_FragColor = vec4(col, 1.0);
}`;

interface FboPair {
  read: { tex: WebGLTexture; fbo: WebGLFramebuffer };
  write: { tex: WebGLTexture; fbo: WebGLFramebuffer };
  swap(): void;
  dispose(): void;
}

function makeFbo(gl: WebGLRenderingContext, w: number, h: number, fillR = 0, fillG = 0) {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fillR;
    data[i + 1] = fillG;
    data[i + 3] = 255;
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fbo };
}

function makePair(gl: WebGLRenderingContext, w: number, h: number, fillR = 0, fillG = 0): FboPair {
  return {
    read: makeFbo(gl, w, h, fillR, fillG),
    write: makeFbo(gl, w, h, fillR, fillG),
    swap() {
      const tmp = this.read;
      this.read = this.write;
      this.write = tmp;
    },
    dispose() {
      gl.deleteTexture(this.read.tex);
      gl.deleteFramebuffer(this.read.fbo);
      gl.deleteTexture(this.write.tex);
      gl.deleteFramebuffer(this.write.fbo);
    },
  };
}

export const mount: Mount = async (el, { lite }) => {
  const media = el.querySelector<HTMLElement>('[data-fx-media]');
  const img = media?.querySelector<HTMLImageElement>('img.ph__img, picture img');
  const revImg = media?.querySelector<HTMLImageElement>('[data-fx-reveal]');
  if (!media || !img || !(await imageReady(img))) return;

  const hasReveal = Boolean(revImg && (await imageReady(revImg)));

  const canvas = document.createElement('canvas');
  canvas.className = 'fx-ink';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = getGl(canvas);
  if (!gl) return;

  const pSplat = program(gl, QUAD_VS, SPLAT_FS);
  const pAdvect = program(gl, QUAD_VS, ADVECT_FS);
  const pDiv = program(gl, QUAD_VS, DIVERGENCE_FS);
  const pPres = program(gl, QUAD_VS, PRESSURE_FS);
  const pGrad = program(gl, QUAD_VS, GRADIENT_FS);
  const pDisp = program(gl, QUAD_VS, DISPLAY_FS);
  if (!pSplat || !pAdvect || !pDiv || !pPres || !pGrad || !pDisp) return release(gl);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const loc = (p: WebGLProgram, names: string[]) =>
    Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) as Record<string, WebGLUniformLocation | null>;

  const uSplat = loc(pSplat, ['uTarget', 'uPoint', 'uVel', 'uAspect', 'uRadius', 'uIsVel']);
  const uAdvect = loc(pAdvect, ['uVelocity', 'uSource', 'uTexel', 'uDt', 'uDissipation', 'uIsVel']);
  const uDiv = loc(pDiv, ['uVelocity', 'uTexel']);
  const uPres = loc(pPres, ['uPressure', 'uDivergence', 'uTexel']);
  const uGrad = loc(pGrad, ['uPressure', 'uVelocity', 'uTexel']);
  const uDisp = loc(pDisp, [
    'uImgBase',
    'uImgReveal',
    'uDye',
    'uVel',
    'uCoverBase',
    'uCoverReveal',
    'uTexel',
    'uHasReveal',
  ]);

  const attr = (p: WebGLProgram) => gl.getAttribLocation(p, 'aPos');
  const attrs = new Map<WebGLProgram, number>([
    [pSplat, attr(pSplat)],
    [pAdvect, attr(pAdvect)],
    [pDiv, attr(pDiv)],
    [pPres, attr(pPres)],
    [pGrad, attr(pGrad)],
    [pDisp, attr(pDisp)],
  ]);

  const bindQuad = (prog: WebGLProgram) => {
    gl.useProgram(prog);
    const aPos = attrs.get(prog) ?? 0;
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  };

  const SIM = lite ? 96 : 144;
  const vel = makePair(gl, SIM, SIM, 128, 128);
  const dye = makePair(gl, SIM, SIM, 0, 0);
  const pres = makePair(gl, SIM, SIM, 128, 0);
  const div = makeFbo(gl, SIM, SIM, 128, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const baseTex = texture(gl, img);
  const revTex = hasReveal && revImg ? texture(gl, revImg) : texture(gl);
  if (!hasReveal && revTex) {
    gl.bindTexture(gl.TEXTURE_2D, revTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  }

  let aspect = 1.6;
  let coverBase: [number, number, number, number] = [1, 1, 0, 0];
  let coverRev: [number, number, number, number] = [1, 1, 0, 0];
  const resize = () => {
    const r = media.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    aspect = w / h;
    const ratio = dpr(lite);
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    coverBase = coverUv(w, h, img.naturalWidth, img.naturalHeight);
    coverRev =
      hasReveal && revImg ? coverUv(w, h, revImg.naturalWidth, revImg.naturalHeight) : ([1, 1, 0, 0] as const);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(media);

  let px = 0.62;
  let py = 0.48;
  let prevPx = px;
  let prevPy = py;
  let userMoved = false;
  let idleMode = true;
  let lastMove = 0;

  const onMove = (e: PointerEvent) => {
    const r = media.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) return;
    const nx = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
    const ny = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / Math.max(1, r.height)));
    if (!userMoved || idleMode) {
      prevPx = nx;
      prevPy = ny;
      userMoved = true;
      idleMode = false;
    }
    px = nx;
    py = ny;
    lastMove = performance.now();
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerdown', onMove, { passive: true });

  const blit = (fbo: WebGLFramebuffer | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const bindTex = (unit: number, tex: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  };

  media.append(canvas);
  el.classList.add('fx-ink-on');
  const t0 = performance.now();

  const stop = loopWhileVisible(el, (dt, now) => {
    let targetX = px;
    let targetY = py;
    const wantIdle = !userMoved || now - lastMove > 5000;
    if (wantIdle) {
      const s = (now - t0) / 1000;
      targetX = 0.64 + Math.sin(s * 0.65) * 0.2;
      targetY = 0.5 + Math.cos(s * 0.9) * 0.18;
      if (!idleMode) {
        idleMode = true;
        prevPx = targetX;
        prevPy = targetY;
      }
    }

    const dist = Math.hypot(targetX - prevPx, targetY - prevPy);
    const vx = Math.max(-0.9, Math.min(0.9, (targetX - prevPx) * 16));
    const vy = Math.max(-0.9, Math.min(0.9, (targetY - prevPy) * 16));
    const moving = dist > 0.0015 || Math.hypot(vx, vy) > 0.004 || (userMoved && now - lastMove < 250);
    if (moving || !userMoved) {
      const rad = lite ? 0.145 : 0.12;
      const steps = Math.min(4, Math.max(1, Math.ceil(dist / 0.035)));
      for (let s = 1; s <= steps; s++) {
        const k = s / steps;
        const sx = prevPx + (targetX - prevPx) * k;
        const sy = prevPy + (targetY - prevPy) * k;
        bindQuad(pSplat);
        bindTex(0, vel.read.tex);
        gl.uniform1i(uSplat['uTarget']!, 0);
        gl.uniform2f(uSplat['uPoint']!, sx, sy);
        gl.uniform2f(uSplat['uVel']!, vx, vy);
        gl.uniform1f(uSplat['uAspect']!, aspect);
        gl.uniform1f(uSplat['uRadius']!, rad);
        gl.uniform1f(uSplat['uIsVel']!, 1);
        blit(vel.write.fbo, SIM, SIM);
        vel.swap();

        bindTex(0, dye.read.tex);
        gl.uniform1f(uSplat['uIsVel']!, 0);
        blit(dye.write.fbo, SIM, SIM);
        dye.swap();
      }
    }
    prevPx += (targetX - prevPx) * 0.65;
    prevPy += (targetY - prevPy) * 0.65;

    bindQuad(pDiv);
    bindTex(0, vel.read.tex);
    gl.uniform1i(uDiv['uVelocity']!, 0);
    gl.uniform2f(uDiv['uTexel']!, 1 / SIM, 1 / SIM);
    blit(div.fbo, SIM, SIM);

    bindQuad(pPres);
    bindTex(1, div.tex);
    gl.uniform1i(uPres['uDivergence']!, 1);
    gl.uniform2f(uPres['uTexel']!, 1 / SIM, 1 / SIM);
    for (let i = 0; i < 10; i++) {
      bindTex(0, pres.read.tex);
      gl.uniform1i(uPres['uPressure']!, 0);
      blit(pres.write.fbo, SIM, SIM);
      pres.swap();
    }

    bindQuad(pGrad);
    bindTex(0, pres.read.tex);
    bindTex(1, vel.read.tex);
    gl.uniform1i(uGrad['uPressure']!, 0);
    gl.uniform1i(uGrad['uVelocity']!, 1);
    gl.uniform2f(uGrad['uTexel']!, 1 / SIM, 1 / SIM);
    blit(vel.write.fbo, SIM, SIM);
    vel.swap();

    bindQuad(pAdvect);
    bindTex(0, vel.read.tex);
    bindTex(1, vel.read.tex);
    gl.uniform1i(uAdvect['uVelocity']!, 0);
    gl.uniform1i(uAdvect['uSource']!, 1);
    gl.uniform2f(uAdvect['uTexel']!, 1 / SIM, 1 / SIM);
    gl.uniform1f(uAdvect['uDt']!, dt);
    gl.uniform1f(uAdvect['uDissipation']!, 0.965);
    gl.uniform1f(uAdvect['uIsVel']!, 1);
    blit(vel.write.fbo, SIM, SIM);
    vel.swap();

    bindTex(0, vel.read.tex);
    bindTex(1, dye.read.tex);
    gl.uniform1f(uAdvect['uDissipation']!, 0.985);
    gl.uniform1f(uAdvect['uIsVel']!, 0);
    blit(dye.write.fbo, SIM, SIM);
    dye.swap();

    bindQuad(pDisp);
    bindTex(0, baseTex);
    bindTex(1, revTex);
    bindTex(2, dye.read.tex);
    bindTex(3, vel.read.tex);
    gl.uniform1i(uDisp['uImgBase']!, 0);
    gl.uniform1i(uDisp['uImgReveal']!, 1);
    gl.uniform1i(uDisp['uDye']!, 2);
    gl.uniform1i(uDisp['uVel']!, 3);
    gl.uniform4fv(uDisp['uCoverBase']!, coverBase);
    gl.uniform4fv(uDisp['uCoverReveal']!, coverRev);
    gl.uniform2f(uDisp['uTexel']!, 1 / SIM, 1 / SIM);
    gl.uniform1f(uDisp['uHasReveal']!, hasReveal ? 1 : 0);
    blit(null, canvas.width, canvas.height);
  });

  return () => {
    stop();
    ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerdown', onMove);
    el.classList.remove('fx-ink-on');
    vel.dispose();
    dye.dispose();
    pres.dispose();
    gl.deleteTexture(div.tex);
    gl.deleteFramebuffer(div.fbo);
    canvas.remove();
    release(gl);
  };
};
