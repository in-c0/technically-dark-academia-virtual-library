// The Living World: an interactive Earth of real libraries and bookshops that offer a verified
// virtual visit. Adapted from Career Universe's OCEAN globe (in-c0/job-hunt universe/src/app.js):
// fibonacci dot sphere with a land mask rastered from world-atlas 110m, drag with inertia,
// pick + fly-to. Markers, list and counts are drawn from the same filtered venue set.
import * as THREE from "three";
import { geoEquirectangular, geoPath } from "https://cdn.jsdelivr.net/npm/d3-geo@3/+esm";
import { feature } from "https://cdn.jsdelivr.net/npm/topojson-client@3/+esm";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ENV = { official_360: "Official 360° tour", official_virtual_walkthrough: "Official online tour", authorized_digital_twin: "Authorised digital twin", tda_interpretation: "TDA interpretation" };
const STATUS = { verified_available: "Checked 2026-12-02 on the official site", listed_official: "Listed on the official site; format not confirmed", unknown: "Announced, live tour not confirmed", restricted: "Offered with a purchase only" };
const DEFAULT_OK = new Set(["verified_available"]);
const ss = { get(k, d) { try { return JSON.parse(sessionStorage.getItem("tda2w:" + k)) ?? d; } catch { return d; } }, set(k, v) { try { sessionStorage.setItem("tda2w:" + k, JSON.stringify(v)); } catch {} } };

export async function mountWorld(canvas, listEl) {
  const [V, W] = await Promise.all([fetch("data/venues.json").then((r) => r.json()), fetch("data/world-110m.json").then((r) => r.json())]);
  const feats = feature(W.topo, W.topo.objects.countries).features;
  const filt = ss.get("filt", { unconfirmed: false, type: "all" });
  let selected = ss.get("sel", null);

  // ---- list (accessible alternative; same filtered set as the markers) ----
  const visible = () => V.venues.filter((v) => (filt.unconfirmed || DEFAULT_OK.has(v.visit_status)) && (filt.type === "all" || v.venue_type === filt.type));
  function renderList() {
    const vs = visible();
    const types = [...new Set(V.venues.filter((v) => filt.unconfirmed || DEFAULT_OK.has(v.visit_status)).map((v) => v.venue_type))];
    if (!types.includes(filt.type)) filt.type = "all";
    listEl.innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
      <strong style="font:600 20px var(--serif)">${vs.length} ${filt.unconfirmed ? "" : "checked "}virtual visit${vs.length === 1 ? "" : "s"}</strong>
      ${types.length > 1 ? `<select id="wtype" aria-label="Venue type" style="background:#0b1013;color:inherit;border:1px solid #ffffff22;border-radius:8px;padding:4px 8px"><option value="all">All</option>${types.map((t) => `<option value="${t}">${t === "bookstore" ? "Bookshops" : "Libraries"}</option>`).join("")}</select>` : ""}
      <label style="font-size:13px;color:#c3baa6"><input type="checkbox" id="wunc" ${filt.unconfirmed ? "checked" : ""}> also show ${V.venues.filter((v) => !DEFAULT_OK.has(v.visit_status)).length} not yet confirmed or purchase-only</label></div>
      <p style="font-size:12px;color:#a59d8c;margin:4px 0 6px">${esc(V.method)}</p>` +
      (vs.length ? vs.map((v) => `<button class="venue ${v.venue_id === selected ? "on" : ""}" data-v="${v.venue_id}"><h4>${esc(v.name)}</h4><p>${esc(v.locality)}, ${esc(v.country)} · ${v.venue_type === "bookstore" ? "Bookshop" : "Library"}</p><p>${esc(ENV[v.environment_type] || v.environment_type)} · ${esc(STATUS[v.visit_status])}</p>${v.venue_id === selected ? `<p style="margin-top:8px">${esc(v.experience)}</p><p style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><a href="${esc(v.visit_url)}" target="_blank" rel="noopener" style="padding:7px 12px;border-radius:999px;background:var(--brass);color:#14100a;text-decoration:none;font-weight:600">Visit (opens the venue's own tour) ↗</a><a href="${esc(v.collection_url || v.official_url)}" target="_blank" rel="noopener">Collections ↗</a><a href="${esc(v.source_url)}" target="_blank" rel="noopener">Source</a></p><p style="font-size:11px;color:#8d8676">Coordinates: ${v.coordinate_source === "cited" ? "from a public reference page" : "approximate (±300 m)"}. A pin is not a partnership.</p>` : ""}</button>`).join("") : `<p class="empty">No venue matches these filters.</p>`);
    if (listEl.querySelector("#wtype")) listEl.querySelector("#wtype").value = filt.type;
    if (listEl.querySelector("#wtype")) listEl.querySelector("#wtype").onchange = (e) => { filt.type = e.target.value; ss.set("filt", filt); renderList(); drawMarkers(); };
    listEl.querySelector("#wunc").onchange = (e) => { filt.unconfirmed = e.target.checked; ss.set("filt", filt); renderList(); drawMarkers(); };
    listEl.querySelectorAll("[data-v]").forEach((b) => b.onclick = (e) => { if (e.target.closest("a")) return; select(b.dataset.v === selected ? null : b.dataset.v, true); });
  }

  // ---- globe ----
  let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { renderList(); listEl.insertAdjacentHTML("afterbegin", `<p class="empty">3D globe unavailable on this device; the list has every venue.</p>`); return; }
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100); cam.position.set(0, 0, 4.6);
  const dirOf = (lat, lon) => { const la = lat * Math.PI / 180, lo = lon * Math.PI / 180; return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)); };
  const isLand = (() => { const w = 720, h = 360; const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); const pr = geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, h / 2]); x.fillStyle = "#fff"; x.beginPath(); geoPath(pr, x)({ type: "FeatureCollection", features: feats }); x.fill(); const d = x.getImageData(0, 0, w, h).data; return (lat, lon) => d[(Math.min(h - 1, Math.max(0, Math.floor((90 - lat) / 180 * h))) * w + Math.min(w - 1, Math.max(0, Math.floor((lon + 180) / 360 * w)))) * 4] > 127; })();
  const globe = new THREE.Group(); scene.add(globe);
  const N = 16000, land = [], sea = [];
  for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963; const x = Math.cos(th) * r, z = Math.sin(th) * r; if (isLand(Math.asin(y) * 180 / Math.PI, Math.atan2(-z, x) * 180 / Math.PI)) land.push(x, y, z); else if (i % 4 === 0) sea.push(x, y, z); }
  const pts = (arr, color, size, opacity) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ size, color, transparent: true, opacity, depthWrite: false, sizeAttenuation: true })); };
  globe.add(pts(land, "#e3c48d", 0.016, 0.95), pts(sea, "#3d6070", 0.009, 0.45));
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), new THREE.MeshBasicMaterial({ color: "#0b1418" })));
  const markers = new THREE.Group(); globe.add(markers);
  const ringTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, "#fff"); gr.addColorStop(0.25, "#ffd79a"); gr.addColorStop(0.5, "#bb945e88"); gr.addColorStop(1, "#bb945e00"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function drawMarkers() {
    markers.clear();
    for (const v of visible()) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, depthTest: true, transparent: true, color: v.venue_id === selected ? "#ffffff" : v.visit_status === "verified_available" ? "#ffe2b0" : "#9cc4e0" }));
      s.position.copy(dirOf(v.latitude, v.longitude).multiplyScalar(1.01)); const k = v.venue_id === selected ? 0.11 : 0.075; s.scale.set(k, k, k); s.userData.v = v; markers.add(s);
    }
  }
  const rot = ss.get("rot", { x: 0.45, y: 0.3 }); const vel = { x: 0, y: 0 }; let zoom = ss.get("zoom", 4.6); let fly = null;
  function select(id, flyTo) {
    selected = id; ss.set("sel", id); renderList(); drawMarkers();
    const v = V.venues.find((x) => x.venue_id === id);
    if (v && flyTo) { let ty = -(v.longitude) * Math.PI / 180 - Math.PI / 2; ty += Math.round((rot.y - ty) / (2 * Math.PI)) * 2 * Math.PI; fly = { y: ty, x: v.latitude * Math.PI / 180, z: 3.3 }; }
    listEl.querySelector(".venue.on")?.scrollIntoView({ block: "nearest" });
  }
  function layout() { const r = canvas.getBoundingClientRect(); R.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); }
  layout(); new ResizeObserver(layout).observe(canvas);
  let drag = null; const ray = new THREE.Raycaster(); ray.params.Sprite = {};
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); fly = null; });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); vel.y = dx * 0.005; vel.x = dy * 0.005; rot.y += vel.y; rot.x = Math.max(-1.3, Math.min(1.3, rot.x + vel.x)); drag.x = e.clientX; drag.y = e.clientY; });
  canvas.addEventListener("pointerup", (e) => {
    if (drag && drag.moved < 6) { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam); const hit = ray.intersectObjects(markers.children)[0]; if (hit) select(hit.object.userData.v.venue_id, true); }
    drag = null; ss.set("rot", rot);
  });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.max(2.2, Math.min(6, zoom * (1 + e.deltaY * 0.001))); ss.set("zoom", zoom); }, { passive: false });
  let pinch = null;
  canvas.addEventListener("touchmove", (e) => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) zoom = Math.max(2.2, Math.min(6, zoom * pinch / d)); pinch = d; } }, { passive: true });
  canvas.addEventListener("touchend", () => { pinch = null; });
  canvas.tabIndex = 0; canvas.setAttribute("aria-label", "Globe of verified virtual library and bookshop visits. Arrow keys rotate, plus and minus zoom. The list beside it has every venue.");
  canvas.addEventListener("keydown", (e) => { const k = e.key; if (k === "ArrowLeft") rot.y -= 0.15; else if (k === "ArrowRight") rot.y += 0.15; else if (k === "ArrowUp") rot.x -= 0.12; else if (k === "ArrowDown") rot.x += 0.12; else if (k === "+" || k === "=") zoom = Math.max(2.2, zoom * 0.9); else if (k === "-") zoom = Math.min(6, zoom * 1.1); else return; e.preventDefault(); ss.set("rot", rot); });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  (function frame() {
    if (!canvas.isConnected) { R.dispose(); return; }
    requestAnimationFrame(frame); const dt = Math.min(0.05, clock.getDelta());
    if (fly) { rot.y += (fly.y - rot.y) * Math.min(1, dt * 3); rot.x += (fly.x - rot.x) * Math.min(1, dt * 3); zoom += (fly.z - zoom) * Math.min(1, dt * 2); if (Math.abs(fly.y - rot.y) < 0.002) { ss.set("rot", rot); ss.set("zoom", zoom); fly = null; } }
    else if (!drag) { vel.y *= Math.pow(0.05, dt); vel.x *= Math.pow(0.05, dt); rot.y += vel.y + (reduce || selected ? 0 : dt * 0.05); }
    globe.rotation.set(rot.x, rot.y, 0); cam.position.z += (zoom - cam.position.z) * Math.min(1, dt * 6);
    const t = performance.now() / 1000; markers.children.forEach((s, i) => { const base = s.userData.v.venue_id === selected ? 0.11 : 0.075; const k = base * (1 + (reduce ? 0 : Math.sin(t * 2 + i) * 0.08)); s.scale.set(k, k, k); });
    R.render(scene, cam);
  })();
  renderList(); drawMarkers();
  if (selected) select(selected, false);
  window.__TDA_WORLD = { visible, venues: V.venues, get selected() { return selected; }, select, markers: () => markers.children.length };
}
