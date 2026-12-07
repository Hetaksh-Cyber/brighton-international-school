/**
 * 3D Tilted Cylinder Carousel (Home Activity of the Month calendars & Rays magazine covers).
 * Uses Three.js curved CylinderGeometry arc segments so every card genuinely bends around
 * a giant tilted 3D cylinder. Preserves DOM attachments so lightbox / PDF links work seamlessly.
 */
import type { Mount } from './types';
import { dpr, imageReady, loopWhileVisible } from './util';

export const mount: Mount = async (el, { lite }) => {
  const stage = el.querySelector<HTMLElement>('[data-cyl-stage]');
  const items = [...el.querySelectorAll<HTMLElement>('[data-cyl-item]')];
  if (!stage || items.length < 3) return;

  const THREE = await import('three');
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-cyl-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'low-power' });
  } catch {
    return;
  }
  renderer.setPixelRatio(dpr(lite));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 0.35, 10.6);

  const group = new THREE.Group();
  group.rotation.z = -0.14;
  group.rotation.x = 0.1;
  scene.add(group);

  // Wait for any <img> elements inside items so <Picture> resolves currentSrc cleanly
  await Promise.all(
    items.map((item) => {
      const img = item.querySelector<HTMLImageElement>('img');
      return img ? imageReady(img) : Promise.resolve(true);
    }),
  );

  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const n = items.length;
  const radius = lite ? 3.8 : 4.65;
  const cardH = lite ? 2.25 : 2.65;
  const arcStep = (Math.PI * 2) / n;
  const thetaLen = arcStep * 0.78;

  const geometries: InstanceType<typeof THREE.CylinderGeometry>[] = [];
  const materials: InstanceType<typeof THREE.MeshBasicMaterial>[] = [];
  const textures: InstanceType<typeof THREE.Texture>[] = [];
  const meshes: InstanceType<typeof THREE.Mesh>[] = [];

  const makeCoverTex = (title: string, idx: number) => {
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 560;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 420, 560);
    grad.addColorStop(0, idx % 2 === 0 ? '#13397a' : '#0b2350');
    grad.addColorStop(1, '#050b18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 420, 560);
    ctx.strokeStyle = 'rgba(245, 165, 36, 0.6)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 388, 528);
    ctx.fillStyle = '#f5a524';
    ctx.font = 'italic 700 68px Georgia, serif';
    ctx.fillText('Rays', 38, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText(title, 38, 430);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillText('Brighton International School', 38, 480);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  };

  items.forEach((item, i) => {
    const img = item.querySelector<HTMLImageElement>('img');
    const src = img?.currentSrc || img?.src;
    let tex: InstanceType<typeof THREE.Texture>;
    if (src) {
      tex = loader.load(src);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
    } else {
      tex = makeCoverTex(item.dataset['cylTitle'] || item.textContent?.trim() || `Issue ${i + 1}`, i);
    }
    textures.push(tex);

    // Note: CylinderGeometry maps u=0..1 left-to-right natively when viewed from +Z outside
    const thetaStart = i * arcStep - thetaLen * 0.5;
    const geo = new THREE.CylinderGeometry(radius, radius, cardH, 16, 1, true, thetaStart, thetaLen);
    geometries.push(geo);

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.DoubleSide,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData['index'] = i;
    group.add(mesh);
    meshes.push(mesh);
  });

  const resize = () => {
    const r = stage.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  stage.append(canvas);
  el.classList.add('fx-cyl-on');

  let angle = 0;
  let vel = 0;
  let dragging = false;
  let downX = 0;
  let lastX = 0;
  let totalDrag = 0;
  let hover = false;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const onDown = (e: PointerEvent) => {
    dragging = true;
    downX = e.clientX;
    lastX = e.clientX;
    totalDrag = 0;
    stage.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    totalDrag += Math.abs(e.clientX - downX);
    const delta = (dx / Math.max(240, stage.clientWidth)) * Math.PI * 1.9;
    angle -= delta;
    vel = -delta * 26;
  };
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    if (totalDrag < 8) {
      const r = stage.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(meshes)[0];
      if (hit) {
        const idx = hit.object.userData['index'] as number;
        const orig = items[idx];
        const trigger = orig?.querySelector<HTMLElement>('button, a') ?? orig;
        trigger?.click();
      }
    }
  };

  const prevBtn = el.querySelector<HTMLButtonElement>('[data-cyl-prev]');
  const nextBtn = el.querySelector<HTMLButtonElement>('[data-cyl-next]');
  const stepBy = (dir: number) => {
    vel += dir * 2.4;
  };
  const onPrev = () => stepBy(-1);
  const onNext = () => stepBy(1);
  prevBtn?.addEventListener('click', onPrev);
  nextBtn?.addEventListener('click', onNext);

  const onEnter = () => {
    hover = true;
  };
  const onLeave = () => {
    hover = false;
  };
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  stage.addEventListener('pointerenter', onEnter);
  stage.addEventListener('pointerleave', onLeave);

  const stop = loopWhileVisible(el, (dt) => {
    if (!dragging) {
      const auto = hover ? 0.04 : 0.16;
      angle += (vel + auto) * dt;
      vel *= Math.pow(0.08, dt);
    }
    group.rotation.y = angle;
    renderer.render(scene, camera);
  });

  return () => {
    stop();
    ro.disconnect();
    prevBtn?.removeEventListener('click', onPrev);
    nextBtn?.removeEventListener('click', onNext);
    stage.removeEventListener('pointerdown', onDown);
    stage.removeEventListener('pointermove', onMove);
    stage.removeEventListener('pointerup', onUp);
    stage.removeEventListener('pointercancel', onUp);
    stage.removeEventListener('pointerenter', onEnter);
    stage.removeEventListener('pointerleave', onLeave);
    el.classList.remove('fx-cyl-on');
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
};
