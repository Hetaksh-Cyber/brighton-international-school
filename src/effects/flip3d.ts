/**
 * 3D Product / Emblem Flip (Home Philosophy in Action & Prism page).
 * Uses Three.js to render a faceted Brighton Prism & Golden Nib monolith that spins 180 degrees
 * as each pillar scrolls past, swapping the floating label mid-turn at the exact 90-degree point.
 */
import type { Mount } from './types';
import { clamp, dpr, loopWhileVisible } from './util';

export const mount: Mount = async (el, { lite }) => {
  const stage = el.querySelector<HTMLElement>('[data-flip-stage]');
  const items = [...el.querySelectorAll<HTMLElement>('[data-flip-item]')];
  const badge = el.querySelector<HTMLElement>('[data-flip-badge]');
  const badgeIndex = el.querySelector<HTMLElement>('[data-flip-index]');
  const badgeSub = el.querySelector<HTMLElement>('[data-flip-sub]');
  if (!stage || items.length < 2) return;

  const THREE = await import('three');
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-flip3d-canvas';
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
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(0, 0.15, 5.4);

  const group = new THREE.Group();
  scene.add(group);

  // Outer faceted crystal prism
  const prismGeo = new THREE.CylinderGeometry(1.15, 1.35, 2.25, 3, 1);
  const prismMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e56b3,
    emissive: 0x071733,
    roughness: 0.14,
    metalness: 0.25,
    clearcoat: 1,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    flatShading: true,
  });
  const prism = new THREE.Mesh(prismGeo, prismMat);
  group.add(prism);

  // Wireframe geometric edges
  const edgesGeo = new THREE.EdgesGeometry(prismGeo);
  const edgesMat = new THREE.LineBasicMaterial({ color: 0x5bb7ee, transparent: true, opacity: 0.7 });
  group.add(new THREE.LineSegments(edgesGeo, edgesMat));

  // Inner glowing Brighton gold nib octahedron core
  const coreGeo = new THREE.OctahedronGeometry(0.68, 0);
  coreGeo.scale(0.8, 1.45, 0.8);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xf5a524,
    emissive: 0x925000,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.85,
    flatShading: true,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  // Orbital golden ring
  const ringGeo = new THREE.TorusGeometry(1.75, 0.022, 12, 64);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf5a524,
    emissive: 0xf5a524,
    emissiveIntensity: 0.3,
    roughness: 0.25,
    metalness: 0.9,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI * 0.38;
  ring.rotation.y = 0.3;
  group.add(ring);

  scene.add(new THREE.AmbientLight(0xdbeafe, 1.3));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 5, 6);
  scene.add(key);
  const rim = new THREE.PointLight(0xf5a524, 4.5, 16);
  rim.position.set(-3.5, -1.5, 3);
  scene.add(rim);
  const sky = new THREE.PointLight(0x38bdf8, 3.5, 16);
  sky.position.set(3.2, 2.4, -2);
  scene.add(sky);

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

  let mx = 0;
  let my = 0;
  const onMove = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    mx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 0.45;
    my = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 0.35;
  };
  stage.addEventListener('pointermove', onMove, { passive: true });

  stage.prepend(canvas);

  let activeIdx = 0;
  let smoothAt = 0;
  const syncLabel = (idx: number) => {
    const item = items[idx];
    if (!item) return;
    if (badge) badge.textContent = item.dataset['flipTitle'] ?? '';
    if (badgeIndex) badgeIndex.textContent = String(idx + 1).padStart(2, '0');
    if (badgeSub) badgeSub.textContent = item.dataset['flipSkill'] ?? '';
    items.forEach((it, i) => it.classList.toggle('is-active', i === idx));
  };
  syncLabel(0);

  const stop = loopWhileVisible(el, (dt, now) => {
    // Determine which pillar is closest to viewport center
    const center = window.innerHeight * 0.5;
    let bestFloat = 0;
    let minDist = Infinity;
    items.forEach((item, i) => {
      const r = item.getBoundingClientRect();
      const mid = r.top + r.height * 0.5;
      const dist = Math.abs(mid - center);
      if (dist < minDist) {
        minDist = dist;
        const offset = clamp((center - mid) / Math.max(120, r.height), -0.5, 0.5);
        bestFloat = clamp(i + offset, 0, items.length - 1);
      }
    });

    smoothAt += (bestFloat - smoothAt) * Math.min(1, dt * 8);

    // Mid-turn 90deg swap happens exactly at .5 boundary
    const swappedIdx = Math.min(items.length - 1, Math.max(0, Math.round(smoothAt)));
    if (swappedIdx !== activeIdx) {
      activeIdx = swappedIdx;
      syncLabel(activeIdx);
    }

    const spin = smoothAt * Math.PI;
    const t = now * 0.001;
    group.rotation.y = spin + mx + Math.sin(t * 0.7) * 0.14;
    group.rotation.x = my + Math.cos(t * 0.55) * 0.12;
    group.rotation.z = Math.sin(smoothAt * Math.PI) * 0.16;
    core.rotation.y = -t * 0.85;
    ring.rotation.z = t * 0.4;
    renderer.render(scene, camera);
  });

  return () => {
    stop();
    ro.disconnect();
    stage.removeEventListener('pointermove', onMove);
    prismGeo.dispose();
    prismMat.dispose();
    edgesGeo.dispose();
    edgesMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
};
