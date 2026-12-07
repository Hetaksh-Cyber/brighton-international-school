/**
 * Particle Disintegration (150,000 GPU particles on desktop; 32,000 on lite/mobile).
 * As your cursor sweeps through the image, nearby particles scatter dynamically in 3D waves,
 * exposing the hidden photo ([data-fx-reveal]) underneath, and smoothly spring back behind it.
 * Scrolling past also disintegrates the photo into a sweeping particle stream.
 */
import type { Mount } from './types';
import { getGl, program, texture, release } from './gl';
import { clamp, coverUv, dpr, imageReady, loopWhileVisible } from './util';

const VS = `
attribute vec2 aPos;
attribute vec3 aRnd;
uniform sampler2D uField;
uniform float uScroll;
uniform float uSize;
uniform vec4 uCover;
varying vec2 vUv;
varying float vA;
varying float vScatter;

void main() {
  vec2 uv = aPos * uCover.xy + uCover.zw;
  vUv = uv;

  vec3 field = texture2D(uField, aPos).rgb;
  vec2 fDisp = (field.rg - 0.5) * 2.0;
  float fHeat = field.b;

  float t = clamp((uScroll - aRnd.z) / 0.48, 0.0, 1.0);
  float e = t * t * (3.0 - 2.0 * t);

  vec2 p = aPos
    + fDisp * (0.28 + 0.16 * abs(aRnd.x))
    + aRnd.xy * e * 0.34
    + vec2(0.18, 0.14) * e * e;

  vScatter = clamp(fHeat + e, 0.0, 1.0);
  vA = (1.0 - e) * (1.0 - fHeat * 0.58);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uSize * (1.0 + fHeat * 0.55 - e * 0.45);
}`;

const FS = `
precision mediump float;
uniform sampler2D uImg;
varying vec2 vUv;
varying float vA;
varying float vScatter;

void main() {
  if (vA <= 0.02) discard;
  vec3 c = texture2D(uImg, clamp(vUv, 0.0, 1.0)).rgb;
  vec3 spark = mix(c, vec3(0.96, 0.72, 0.22), vScatter * 0.35);
  gl_FragColor = vec4(spark, vA);
}`;

export const mount: Mount = async (el, { lite }) => {
  const media = el.querySelector<HTMLElement>('[data-fx-media]');
  const img = media?.querySelector<HTMLImageElement>('img.ph__img, picture img');
  const revImg = media?.querySelector<HTMLImageElement>('[data-fx-reveal]');
  if (!media || !img || !(await imageReady(img))) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'fx-dust';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = getGl(canvas);
  const prog = gl && program(gl, VS, FS);
  if (!gl || !prog) return;

  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const imgTex = texture(gl, img);
  const fieldTex = texture(gl);
  gl.uniform1i(gl.getUniformLocation(prog, 'uImg'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'uField'), 1);

  const uScroll = gl.getUniformLocation(prog, 'uScroll');
  const uSize = gl.getUniformLocation(prog, 'uSize');
  const uCover = gl.getUniformLocation(prog, 'uCover');
  const posBuf = gl.createBuffer();
  const rndBuf = gl.createBuffer();
  const aPos = gl.getAttribLocation(prog, 'aPos');
  const aRnd = gl.getAttribLocation(prog, 'aRnd');

  const GW = 64;
  const GH = 64;
  const dispX = new Float32Array(GW * GH);
  const dispY = new Float32Array(GW * GH);
  const velX = new Float32Array(GW * GH);
  const velY = new Float32Array(GW * GH);
  const heat = new Float32Array(GW * GH);
  const fieldBytes = new Uint8Array(GW * GH * 4);

  let count = 0;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const build = () => {
    const r = media.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    const ratio = dpr(lite);
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);

    const targetCount = lite ? 32000 : 150000;
    const aspect = w / h;
    const rows = Math.max(40, Math.round(Math.sqrt(targetCount / aspect)));
    const cols = Math.max(40, Math.round(rows * aspect));
    count = cols * rows;

    const pos = new Float32Array(count * 2);
    const rnd = new Float32Array(count * 3);
    seed = 7;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        const u = (i + 0.5) / cols;
        const v = (j + 0.5) / rows;
        pos[k * 2] = u;
        pos[k * 2 + 1] = v;
        const a = rand() * Math.PI * 2;
        rnd[k * 3] = Math.cos(a) * (0.35 + rand());
        rnd[k * 3 + 1] = Math.sin(a) * (0.35 + rand()) + 0.2;
        rnd[k * 3 + 2] = u * 0.52 + rand() * 0.16;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, rndBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rnd, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aRnd);
    gl.vertexAttribPointer(aRnd, 3, gl.FLOAT, false, 0, 0);

    const cellPx = Math.max(w / cols, h / rows);
    gl.uniform1f(uSize, Math.max(1.6, cellPx * ratio * 1.45));
    gl.uniform4fv(uCover, coverUv(w, h, img.naturalWidth, img.naturalHeight));
  };

  let px = -1;
  let py = -1;
  let pvx = 0;
  let pvy = 0;
  let activeCursor = false;

  const onMove = (e: PointerEvent) => {
    const r = media.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) return;
    const nx = (e.clientX - r.left) / Math.max(1, r.width);
    const ny = 1 - (e.clientY - r.top) / Math.max(1, r.height);
    if (activeCursor) {
      pvx = Math.max(-2, Math.min(2, (nx - px) * 14));
      pvy = Math.max(-2, Math.min(2, (ny - py) * 14));
    }
    px = nx;
    py = ny;
    activeCursor = true;
  };
  const onLeave = () => {
    activeCursor = false;
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerleave', onLeave, { passive: true });

  if (revImg) revImg.classList.add('fx-dust-under');
  media.append(canvas);
  el.classList.add('fx-dust-on');
  build();
  const ro = new ResizeObserver(build);
  ro.observe(media);

  const stop = loopWhileVisible(el, (dt) => {
    const stiffness = 18;
    const damping = Math.pow(0.06, dt);

    for (let j = 0; j < GH; j++) {
      const v = (j + 0.5) / GH;
      for (let i = 0; i < GW; i++) {
        const u = (i + 0.5) / GW;
        const idx = j * GW + i;
        if (activeCursor) {
          const dx = u - px;
          const dy = v - py;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.22 && dist > 0.0001) {
            const k = (1 - dist / 0.22) ** 1.6;
            velX[idx] = velX[idx]! + ((dx / dist) * 2.4 + pvx * 1.4) * k * dt * 16;
            velY[idx] = velY[idx]! + ((dy / dist) * 2.4 + pvy * 1.4) * k * dt * 16;
            heat[idx] = Math.min(1, heat[idx]! + k * 0.58);
          }
        }
        velX[idx] = (velX[idx]! - dispX[idx]! * stiffness * dt) * damping;
        velY[idx] = (velY[idx]! - dispY[idx]! * stiffness * dt) * damping;
        dispX[idx] = Math.max(-1, Math.min(1, dispX[idx]! + velX[idx]! * dt));
        dispY[idx] = Math.max(-1, Math.min(1, dispY[idx]! + velY[idx]! * dt));
        heat[idx] = Math.max(0, heat[idx]! - dt * 0.9);

        const o = idx * 4;
        fieldBytes[o] = Math.round((dispX[idx]! * 0.5 + 0.5) * 255);
        fieldBytes[o + 1] = Math.round((dispY[idx]! * 0.5 + 0.5) * 255);
        fieldBytes[o + 2] = Math.round(heat[idx]! * 255);
        fieldBytes[o + 3] = 255;
      }
    }
    pvx *= 0.8;
    pvy *= 0.8;

    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = el.classList.contains('ph')
      ? clamp(-r.top / Math.max(200, r.height * 0.72))
      : clamp((vh * 0.22 - r.top) / Math.max(220, r.height * 0.85));

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, imgTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, fieldBytes);
    gl.uniform1f(uScroll, p);
    gl.drawArrays(gl.POINTS, 0, count);
  });

  return () => {
    stop();
    ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
    el.classList.remove('fx-dust-on');
    revImg?.classList.remove('fx-dust-under');
    canvas.remove();
    release(gl);
  };
};
