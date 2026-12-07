/**
 * Hyperspace Tunnel of Media Assets (Home Campus Warp & Infrastructure Hero).
 * Extracts real Brighton campus photos from [data-tunnel-img] (or the hero image) and arranges
 * 24-28 glowing 3D media panels along the walls of a Three.js warp corridor.
 * Scrolling accelerates flight speed, widens FOV, and stretches assets to warp speed.
 */
import type { Mount } from './types';
import { clamp, dpr, imageReady, loopWhileVisible } from './util';

export const mount: Mount = async (el, { lite }) => {
  const THREE = await import('three');
  const host = el.querySelector<HTMLElement>('[data-tunnel-stage], .ph__frame') ?? el;
  const imgs = [
    ...el.querySelectorAll<HTMLImageElement>(
      '[data-tunnel-img], .tunnel-card__media img, .ph__img, [data-fx-media] img',
    ),
  ];
  await Promise.all(imgs.map((img) => imageReady(img)));

  const canvas = document.createElement('canvas');
  canvas.className = 'fx-tunnel';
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
  scene.fog = new THREE.FogExp2(0x050b18, 0.018);
  const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 180);
  camera.position.set(0, 0, 2);

  // Load textures from DOM images
  const loader = new THREE.TextureLoader();
  const textures: InstanceType<typeof THREE.Texture>[] = [];
  const seenSrc = new Set<string>();
  for (const img of imgs) {
    const src = img.currentSrc || img.src;
    if (!src || seenSrc.has(src)) continue;
    seenSrc.add(src);
    const tex = loader.load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
  }

  // Build 3D media panels along the four corridor walls
  const DEPTH = 96;
  const PANEL_COUNT = textures.length > 0 ? (lite ? 16 : 28) : 0;
  const panelGeo = new THREE.PlaneGeometry(3.4, 2.2);
  const panels: { mesh: InstanceType<typeof THREE.Mesh>; baseZ: number; wall: number }[] = [];
  const panelMats: InstanceType<typeof THREE.MeshBasicMaterial>[] = [];

  for (let i = 0; i < PANEL_COUNT; i++) {
    const tex = textures[i % textures.length]!;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    panelMats.push(mat);
    const mesh = new THREE.Mesh(panelGeo, mat);
    const wall = i % 4;
    const spread = (Math.floor(i / 4) % 2 === 0 ? -1 : 1) * 1.4;
    if (wall === 0) {
      mesh.position.set(-4.2, spread, 0);
      mesh.rotation.y = Math.PI * 0.42;
    } else if (wall === 1) {
      mesh.position.set(4.2, -spread, 0);
      mesh.rotation.y = -Math.PI * 0.42;
    } else if (wall === 2) {
      mesh.position.set(spread * 1.4, 3.2, 0);
      mesh.rotation.x = Math.PI * 0.42;
    } else {
      mesh.position.set(-spread * 1.4, -3.2, 0);
      mesh.rotation.x = -Math.PI * 0.42;
    }
    const baseZ = -(i / PANEL_COUNT) * DEPTH;
    mesh.position.z = baseZ;
    scene.add(mesh);
    panels.push({ mesh, baseZ, wall });
  }

  // Add golden & sky warp streaks
  const COUNT = lite ? 320 : 850;
  const positions = new Float32Array(COUNT * 6);
  const colors = new Float32Array(COUNT * 6);
  const angle = new Float32Array(COUNT);
  const radius = new Float32Array(COUNT);
  const z = new Float32Array(COUNT);
  const len = new Float32Array(COUNT);
  const palette = [
    new THREE.Color('#f5a524'),
    new THREE.Color('#38bdf8'),
    new THREE.Color('#ffffff'),
    new THREE.Color('#1f8fd6'),
  ];
  for (let i = 0; i < COUNT; i++) {
    angle[i] = Math.random() * Math.PI * 2;
    radius[i] = 2.0 + Math.random() * 5.5;
    z[i] = -Math.random() * DEPTH;
    len[i] = 0.7 + Math.random() * 1.8;
    const c = palette[Math.random() < 0.25 ? 0 : Math.random() < 0.55 ? 1 : 2]!;
    colors.set([c.r, c.g, c.b, c.r * 0.04, c.g * 0.04, c.b * 0.08], i * 6);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.LineSegments(geom, lineMat));

  const resize = () => {
    const r = host.getBoundingClientRect();
    renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let lastY = window.scrollY;
  let boost = 0;
  let tx = 0;
  let ty = 0;
  const onScroll = () => {
    boost = clamp(boost + Math.abs(window.scrollY - lastY) * 0.75, 0, 82);
    lastY = window.scrollY;
  };
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 0.55;
    ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 0.35;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  el.addEventListener('pointermove', onMove, { passive: true });

  const media = host.querySelector('.ph__media');
  if (media) media.after(canvas);
  else host.prepend(canvas);
  el.classList.add('fx-tunnel-on');
  let speed = 8;

  const stop = loopWhileVisible(el, (dt, now) => {
    boost *= Math.pow(0.14, dt);
    const target = 8 + boost;
    speed += (target - speed) * Math.min(1, dt * 3.2);
    const warp = clamp((speed - 8) / 60, 0, 1);

    // Dynamic warp FOV + media stretch
    const targetFov = 68 + warp * 26;
    if (Math.abs(camera.fov - targetFov) > 0.08) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }

    for (const p of panels) {
      p.baseZ += speed * 0.85 * dt;
      if (p.baseZ > 4) p.baseZ -= DEPTH;
      p.mesh.position.z = p.baseZ;
      p.mesh.scale.x = 1 + warp * 0.95;
    }

    const stretch = 1 + speed / 12;
    for (let i = 0; i < COUNT; i++) {
      let zi = z[i]! + speed * dt;
      if (zi > 2) zi -= DEPTH;
      z[i] = zi;
      const a = angle[i]! + now * 0.00005;
      const x = Math.cos(a) * radius[i]!;
      const y = Math.sin(a) * radius[i]!;
      const o = i * 6;
      positions[o] = x;
      positions[o + 1] = y;
      positions[o + 2] = zi;
      positions[o + 3] = x;
      positions[o + 4] = y;
      positions[o + 5] = zi - len[i]! * stretch;
    }
    geom.attributes['position']!.needsUpdate = true;
    camera.rotation.y += (-tx - camera.rotation.y) * Math.min(1, dt * 2.5);
    camera.rotation.x += (-ty - camera.rotation.x) * Math.min(1, dt * 2.5);
    renderer.render(scene, camera);
  });

  return () => {
    stop();
    ro.disconnect();
    window.removeEventListener('scroll', onScroll);
    el.removeEventListener('pointermove', onMove);
    el.classList.remove('fx-tunnel-on');
    panelGeo.dispose();
    panelMats.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    geom.dispose();
    lineMat.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
};
