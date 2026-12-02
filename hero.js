// Entrance only: today's most-opened books (real Open Library covers) stand on the front table
// of the photographed hall. Pattern from the MotionSites "Bookshop" hero: a springy 3D row that
// rises under the pointer. Clicking a book opens its Living Shelf. Never used for navigation.
import * as THREE from "three";

export async function mountRow(canvas, books, { onPick, tip } = {}) {
  let R;
  try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch { return false; }
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  // warm lamp key from above-left (the brass lamps), cool fill from the windows behind
  const key = new THREE.DirectionalLight("#ffd9a8", 2.4); key.position.set(-3, 7, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 6, bottom: -4 }); scene.add(key);
  scene.add(new THREE.DirectionalLight("#9cc4e0", 0.7).translateX(4).translateY(3).translateZ(-6));
  scene.add(new THREE.HemisphereLight("#d8c6a8", "#1b2326", 0.55));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), new THREE.ShadowMaterial({ opacity: 0.45 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const phone = innerWidth < 700 || innerWidth / innerHeight < 0.8;
  const list = books.slice(0, phone ? 5 : 15);
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin("anonymous");
  const loadTex = (b) => new Promise((res) => loader.load(`https://covers.openlibrary.org/b/id/${b.cover.i}-M.jpg`, (t) => res(t), undefined, () => res(null)));
  const texes = await Promise.all(list.map(loadTex));
  const avg = (t) => { try { const c = document.createElement("canvas"); c.width = c.height = 8; const x = c.getContext("2d"); x.drawImage(t.image, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; return new THREE.Color(r / n / 255, g / n / 255, b / n / 255).multiplyScalar(0.7); } catch { return new THREE.Color("#3a2a1e"); } };
  const pages = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#e8dcc2"; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(90,60,30,${0.06 + Math.random() * 0.1})`; x.fillRect(0, i, 64, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); })();

  const meshes = [];
  const gap = 0.16; let x0 = 0; const dims = [];
  list.forEach((b, i) => { const t = texes[i]; const ar = t ? t.image.height / t.image.width : 1.5; const h = 1.5 * (0.92 + ((b.t.length * 13) % 17) / 100); dims.push([h / Math.min(1.62, Math.max(1.3, ar)), h, 0.16 + ((b.t.length * 7) % 9) / 100]); x0 += dims[i][0] + gap; });
  let x = -x0 / 2;
  list.forEach((b, i) => {
    const [w, h, d] = dims[i]; const t = texes[i];
    if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); }
    const spine = new THREE.MeshPhysicalMaterial({ color: t ? avg(t) : new THREE.Color("#3a2a1e"), roughness: 0.55, clearcoat: 0.25 });
    const front = new THREE.MeshPhysicalMaterial({ map: t, color: t ? 0xffffff : 0x3a2a1e, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.4 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [pages, spine, pages, pages, front, spine]);
    m.castShadow = true;
    const g = new THREE.Group(); g.add(m); m.position.y = h / 2;
    g.position.set(x + w / 2, 0, (i % 2 ? -0.08 : 0.04)); g.rotation.y = (i % 3 - 1) * 0.05;
    g.userData = { b, base: g.position.clone(), rotY: g.rotation.y, lift: 0, v: 0, tilt: 0, vt: 0 };
    scene.add(g); meshes.push(g); x += w + gap;
  });

  const look = new THREE.Vector3(0, 0.75, 0);
  function layout() {
    const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h;
    const span = x0 * (phone ? 1.02 : 1.08);
    const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / cam.aspect;
    cam.position.set(0, 2.1 + dist * 0.12, dist);
    // put the row in the lower part of the frame (the empty front table of the plate)
    cam.lookAt(look.x, look.y + dist * (cam.aspect < 0.8 ? 0.035 : 0.085), look.z);
    cam.updateProjectionMatrix();
  }
  layout(); addEventListener("resize", layout);

  const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2(9, 9); let hover = null, px = 0, py = 0;
  canvas.addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
  canvas.addEventListener("pointerleave", () => ptr.set(9, 9));
  canvas.addEventListener("click", () => { if (hover) onPick?.(hover.userData.b); });
  let running = true; window.__tdaRowStop = () => { running = false; R.dispose(); };
  const clock = new THREE.Clock(); let t = 0;
  function frame() {
    if (!running) return; requestAnimationFrame(frame); if (document.hidden) return;
    const dt = Math.min(0.05, clock.getDelta()); t += dt;
    ray.setFromCamera(ptr, cam);
    const hit = ray.intersectObjects(meshes, true)[0]; const g = hit ? hit.object.parent : null;
    if (g !== hover) { hover = g; canvas.style.cursor = g ? "pointer" : ""; if (tip) { tip.classList.toggle("on", !!g); if (g) { const b = g.userData.b; tip.innerHTML = `<b>${b.t.replace(/</g, "&lt;")}</b>${(b.a || []).join(", ").replace(/</g, "&lt;")}`; } } }
    if (tip && hover) { tip.style.left = px + "px"; tip.style.top = py + "px"; }
    for (const m of meshes) {
      const u = m.userData; const target = m === hover ? 0.42 : 0; const tt = m === hover ? -0.22 : 0;
      u.v += (target - u.lift) * 120 * dt; u.v *= Math.pow(0.0009, dt); u.lift += u.v * dt;
      u.vt += (tt - u.tilt) * 90 * dt; u.vt *= Math.pow(0.002, dt); u.tilt += u.vt * dt;
      m.position.y = u.base.y + u.lift + Math.sin(t * 0.8 + u.base.x) * 0.006;
      m.rotation.x = u.tilt; m.rotation.y = u.rotY + (m === hover ? -u.rotY * 0.8 : 0);
    }
    R.render(scene, cam);
  }
  frame();
  return true;
}
