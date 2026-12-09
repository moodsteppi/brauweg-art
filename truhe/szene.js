// Offline-Truhe: echte Bretter, Beschläge, Licht und Bloom — Bild für Bild gerendert.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const STIL = {
  holz:    { panel: 'holz', brett: '#c98140', fuge: '#3d1e0a', band: { art: 'metall', farbe: '#9ea8b9', rau: 0.38 }, zier: '#f2bf48', edel: null, muenzen: 14, licht: '#ffcf7a', emblem: null, name: 'Holztruhe' },
  bronze:  { panel: 'holz', brett: '#a8502a', fuge: '#3a140a', band: { art: 'metall', farbe: '#d8814a', rau: 0.3 }, zier: '#f2bf48', edel: null, muenzen: 20, licht: '#ffbf80', emblem: null, name: 'Bronzetruhe' },
  silber:  { panel: 'lack', brett: '#2d6fe0', fuge: '#0d2a66', band: { art: 'metall', farbe: '#c7d2e0', rau: 0.3 }, zier: '#f2bf48', edel: '#35b6ff', muenzen: 28, licht: '#cfeaff', emblem: 'stein', name: 'Silbertruhe' },
  gold:    { panel: 'metall', brett: '#ffd65a', fuge: '#8a5200', band: { art: 'lack', farbe: '#1c46b6', rau: 0.3 }, zier: '#ffc63e', edel: null, rauten: true, muenzen: 36, licht: '#ffd56e', emblem: 'raute', name: 'Goldtruhe' },
  diamant: { panel: 'lack', brett: '#1a4cc8', fuge: '#061a52', band: { art: 'metall', farbe: '#ffc540', rau: 0.22 }, zier: '#ffc540', edel: '#5cdcff', muenzen: 46, licht: '#9ff0ff', emblem: 'grossstein', name: 'Diamanttruhe' },
  // Tageskiste wie das Hub-Bild kiste-tag.webp: grüne Bretter, Goldbeschlag, rote Schleife mit Anhänger.
  tag:     { panel: 'holz', brett: '#2c7a2a', fuge: '#0c300e', band: { art: 'metall', farbe: '#f3b83c', rau: 0.28 }, zier: '#ffcf4a', edel: null, muenzen: 24, licht: '#ffe08a', emblem: null, schleife: true, name: 'Tageskiste' },
};

/** Farben der Seltenheiten wie die Joker-/Teil-Bilder in public/kisten. */
const STUFE = { selten: '#3b8cff', episch: '#a24dff', legendaer: '#ffc233' };
/** Wo die Funde schweben: Bildmitte über der offenen Truhe (Kamera nach dem Schwenk). */
const SCHWEBE = new THREE.Vector3(0, 3.62, 1.5);
/**
 * Raus-Filme: erst springt der Fund heraus (bis SCHLEIFE[art]), danach eine
 * nahtlose Schleife von SCHLEIFE_L Sekunden — die App springt am Ende auf
 * SCHLEIFE[art] zurück (Schlüsselbild genau dort, siehe render.mjs).
 */
export const SCHLEIFE_L = 2.0;
export const SCHLEIFE = { muenzen: 2.1, edelsteine: 0.9, joker: 0.9, teil: 0.9, bild: 1.3 };
/** Strahlen: 18 Zacken, je Schleife genau zwei Zacken weiter, damit die Naht nicht springt. */
const STRAHL_W = (2 * Math.PI / 18) * 2 / SCHLEIFE_L;

// ---------- Hilfen ----------
function zufall(saat) { let a = saat >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const klemme = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sanft = x => { const t = klemme(x); return t * t * (3 - 2 * t); };
const mische = (a, b, t) => a + (b - a) * t;
function farbe(hex, f = 1) { const c = new THREE.Color(hex); return `rgb(${Math.round(klemme(c.r * f) * 255)},${Math.round(klemme(c.g * f) * 255)},${Math.round(klemme(c.b * f) * 255)})`; }
function leinwand(b, h, malen) { const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d'), b, h); return c; }
function textur(c, farbig = true) { const t = new THREE.CanvasTexture(c); if (farbig) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/** Gemalte Bretter: Farbe + passende Höhenkarte (Fugen tief, Maserung leicht). */
function bretter(stil, anzahl, saat) {
  const r = zufall(saat), B = 1024, H = 512, hoehe = H / anzahl;
  const linien = [];
  const farbbild = leinwand(B, H, (s) => {
    for (let i = 0; i < anzahl; i++) {
      const y0 = i * hoehe, ton = 0.88 + r() * 0.24;
      const g = s.createLinearGradient(0, y0, 0, y0 + hoehe);
      g.addColorStop(0, farbe(stil.brett, ton * 1.22)); g.addColorStop(0.18, farbe(stil.brett, ton * 1.05));
      g.addColorStop(0.8, farbe(stil.brett, ton * 0.9)); g.addColorStop(1, farbe(stil.brett, ton * 0.62));
      s.fillStyle = g; s.fillRect(0, y0, B, hoehe);
      for (let k = 0; k < 26; k++) {
        const y = y0 + 6 + r() * (hoehe - 12), x = -80 + r() * B, l = 160 + r() * 420, w = (r() - 0.5) * 10;
        s.strokeStyle = r() < 0.55 ? farbe(stil.brett, ton * 0.7) : farbe(stil.brett, ton * 1.3); s.globalAlpha = 0.35 + r() * 0.35;
        s.lineWidth = 1 + r() * 2.4; s.beginPath(); s.moveTo(x, y); s.bezierCurveTo(x + l * 0.3, y + w, x + l * 0.7, y - w, x + l, y + w * 0.4); s.stroke();
        linien.push([x, y, l, w]);
      }
      s.globalAlpha = 1;
      if (r() < 0.7) { const kx = 120 + r() * (B - 240), ky = y0 + hoehe * (0.35 + r() * 0.3);
        s.fillStyle = farbe(stil.brett, ton * 0.55); s.beginPath(); s.ellipse(kx, ky, 16 + r() * 10, 7 + r() * 4, 0, 0, Math.PI * 2); s.fill();
        s.strokeStyle = farbe(stil.brett, ton * 0.75); s.lineWidth = 2; s.beginPath(); s.ellipse(kx, ky, 26, 12, 0, 0, Math.PI * 2); s.stroke(); }
      s.fillStyle = stil.fuge; s.fillRect(0, y0 + hoehe - 5, B, 5);
      s.fillStyle = farbe(stil.brett, 1.55); s.globalAlpha = 0.55; s.fillRect(0, y0, B, 3); s.globalAlpha = 1;
    }
  });
  const hoehenbild = leinwand(B, H, (s) => {
    for (let i = 0; i < anzahl; i++) {
      const y0 = i * hoehe, g = s.createLinearGradient(0, y0, 0, y0 + hoehe);
      g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.12, '#d0d0d0'); g.addColorStop(0.85, '#c2c2c2'); g.addColorStop(1, '#5a5a5a');
      s.fillStyle = g; s.fillRect(0, y0, B, hoehe); s.fillStyle = '#000'; s.fillRect(0, y0 + hoehe - 5, B, 5);
    }
    s.strokeStyle = '#8a8a8a'; s.lineWidth = 2;
    for (const [x, y, l, w] of linien) { s.beginPath(); s.moveTo(x, y); s.bezierCurveTo(x + l * 0.3, y + w, x + l * 0.7, y - w, x + l, y + w * 0.4); s.stroke(); }
  });
  return { map: textur(farbbild), bump: textur(hoehenbild, false) };
}

function muenzbild() {
  const B = 256;
  const map = leinwand(B, B, (s) => {
    const g = s.createRadialGradient(100, 90, 10, 128, 128, 128);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#ffc83d'); g.addColorStop(1, '#c97d12');
    s.fillStyle = g; s.fillRect(0, 0, B, B);
    s.strokeStyle = '#a8650c'; s.lineWidth = 10; s.beginPath(); s.arc(128, 128, 104, 0, Math.PI * 2); s.stroke();
    s.strokeStyle = '#fff0a8'; s.lineWidth = 4; s.beginPath(); s.arc(128, 128, 96, 0, Math.PI * 2); s.stroke();
    s.save(); s.translate(128, 132); s.beginPath();
    for (let i = 0; i < 10; i++) { const w = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 28 : 64; s.lineTo(Math.cos(w) * rr, Math.sin(w) * rr); }
    s.closePath(); s.fillStyle = '#ffe27a'; s.fill(); s.lineWidth = 6; s.strokeStyle = '#b4700e'; s.stroke(); s.restore();
  });
  const bump = leinwand(B, B, (s) => {
    s.fillStyle = '#808080'; s.fillRect(0, 0, B, B);
    s.strokeStyle = '#fff'; s.lineWidth = 12; s.beginPath(); s.arc(128, 128, 106, 0, Math.PI * 2); s.stroke();
    s.strokeStyle = '#303030'; s.lineWidth = 4; s.beginPath(); s.arc(128, 128, 94, 0, Math.PI * 2); s.stroke();
    s.save(); s.translate(128, 132); s.beginPath();
    for (let i = 0; i < 10; i++) { const w = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 28 : 64; s.lineTo(Math.cos(w) * rr, Math.sin(w) * rr); }
    s.closePath(); s.fillStyle = '#e0e0e0'; s.fill(); s.restore();
  });
  const rand = leinwand(256, 16, (s) => { for (let x = 0; x < 256; x += 8) { s.fillStyle = '#ffd25a'; s.fillRect(x, 0, 5, 16); s.fillStyle = '#c47a14'; s.fillRect(x + 5, 0, 3, 16); } });
  return { map: textur(map), bump: textur(bump, false), rand: textur(rand) };
}

function weichpunkt(innen = 'rgba(255,255,255,1)', mitte = 'rgba(255,255,255,0.35)') {
  return textur(leinwand(128, 128, (s) => { const g = s.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, innen); g.addColorStop(0.3, mitte); g.addColorStop(1, 'rgba(255,255,255,0)'); s.fillStyle = g; s.fillRect(0, 0, 128, 128); }));
}
function funkelbild() {
  return textur(leinwand(128, 128, (s) => {
    const g = s.createRadialGradient(64, 64, 0, 64, 64, 22); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); s.fillStyle = g; s.fillRect(0, 0, 128, 128);
    s.globalCompositeOperation = 'lighter';
    for (const [b, h] of [[3, 60], [60, 3]]) { const l = s.createLinearGradient(64 - h, 64 - b, 64 + h, 64 + b); s.fillStyle = l; }
    s.fillStyle = 'rgba(255,255,255,0.9)';
    s.beginPath(); s.moveTo(64, 2); s.quadraticCurveTo(68, 60, 126, 64); s.quadraticCurveTo(68, 68, 64, 126); s.quadraticCurveTo(60, 68, 2, 64); s.quadraticCurveTo(60, 60, 64, 2); s.fill();
  }));
}
function strahlenbild() {
  return textur(leinwand(1024, 1024, (s) => {
    s.translate(512, 512);
    for (let i = 0; i < 18; i++) {
      s.rotate(Math.PI * 2 / 18); const g = s.createLinearGradient(0, 0, 512, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.6, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      s.fillStyle = g; s.beginPath(); s.moveTo(0, 0); s.lineTo(512, -46); s.lineTo(512, 46); s.closePath(); s.fill();
    }
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'destination-in';
    const m = s.createRadialGradient(512, 512, 40, 512, 512, 512); m.addColorStop(0, 'rgba(0,0,0,0.2)'); m.addColorStop(0.2, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
    s.fillStyle = m; s.fillRect(0, 0, 1024, 1024);
  }));
}
function saeulenbild() {
  return textur(leinwand(64, 256, (s) => {
    const g = s.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    s.fillStyle = g; s.fillRect(0, 0, 64, 256);
    s.globalCompositeOperation = 'destination-in'; const q = s.createLinearGradient(0, 0, 64, 0);
    q.addColorStop(0, 'rgba(0,0,0,0.15)'); q.addColorStop(0.5, '#000'); q.addColorStop(1, 'rgba(0,0,0,0.15)'); s.fillStyle = q; s.fillRect(0, 0, 64, 256);
  }));
}

// ---------- Szene ----------
let renderer, composer, bloom, scene, kamera, welt = {};

function metallMat(stil) { return new THREE.MeshStandardMaterial({ color: stil.metall, metalness: 1, roughness: stil.rau, envMapIntensity: 1.0 }); }
function ellipse(rz, ry, n = 24) { const p = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([Math.cos(a) * rz, Math.sin(a) * ry]); } return p; }

function bogenring(rz, ry, dicke, breite, mat) {
  const aussen = ellipse(rz + dicke, ry + dicke), innen = ellipse(rz - 0.005, ry - 0.005).reverse();
  const s = new THREE.Shape(); aussen.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); innen.forEach(([z, y]) => s.lineTo(z, y)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: breite, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -breite / 2); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function klotz(b, h, t, mat, r = 0.03) { const m = new THREE.Mesh(new RoundedBoxGeometry(b, h, t, 3, r), mat); m.castShadow = true; m.receiveShadow = true; return m; }
function niete(mat, r = 0.032) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat); m.castShadow = true; return m; }
function sternform(a, i) { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const w = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? i : a; k ? s.lineTo(Math.cos(w) * rr, Math.sin(w) * rr) : s.moveTo(Math.cos(w) * rr, Math.sin(w) * rr); } s.closePath(); return s; }
function edelstein(farbe, gross = 0.12) {
  const pkt = [new THREE.Vector2(0, -gross), new THREE.Vector2(gross, gross * 0.15), new THREE.Vector2(gross * 0.72, gross * 0.5), new THREE.Vector2(0, gross * 0.5)];
  const g = new THREE.LatheGeometry(pkt, 8);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: farbe, metalness: 0.05, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: farbe, emissiveIntensity: 0.35, flatShading: true, envMapIntensity: 2.2 }));
  m.castShadow = true; return m;
}

function panelMat(stil) {
  const t3 = bretter(stil, 3, 7), t1 = bretter(stil, 1, 11);
  const mach = ({ map, bump }) => stil.panel === 'holz'
    ? new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.4, roughness: 0.8, envMapIntensity: 0.3 })
    : stil.panel === 'lack'
      ? new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.4, clearcoat: 0.9, clearcoatRoughness: 0.18, envMapIntensity: 0.65 })
      : new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.4, metalness: 0.6, roughness: 0.36, envMapIntensity: 0.9 });
  return { drei: mach(t3), eins: mach(t1), t1 };
}
function bandMat(b) {
  return b.art === 'metall'
    ? new THREE.MeshStandardMaterial({ color: b.farbe, metalness: 1, roughness: b.rau, envMapIntensity: 1 })
    : new THREE.MeshPhysicalMaterial({ color: b.farbe, roughness: b.rau, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.8 });
}
/** Raute mit Goldfassung; zeigt nach +z. */
function raute(stil, zier, gross = 0.1, nurMetall = false) {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(0, gross * 1.35); s.lineTo(gross, 0); s.lineTo(0, -gross * 1.35); s.lineTo(-gross, 0); s.closePath();
  const loch = new THREE.Path(); const k = 0.68; loch.moveTo(0, gross * 1.35 * k); loch.lineTo(-gross * k, 0); loch.lineTo(0, -gross * 1.35 * k); loch.lineTo(gross * k, 0); loch.closePath();
  if (!nurMetall) s.holes.push(loch);
  const fassung = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), zier);
  fassung.castShadow = true; g.add(fassung);
  if (!nurMetall) {
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(gross * 0.72, 0), new THREE.MeshPhysicalMaterial({ color: stil.edel, metalness: 0.05, roughness: 0.05, clearcoat: 1, emissive: stil.edel, emissiveIntensity: 0.28, flatShading: true, envMapIntensity: 2.4 }));
    st.scale.set(1, 1.35, 0.55); st.position.z = 0.03; g.add(st);
  }
  return g;
}
const MASS = { B: 2.0, H: 0.95, T: 1.45, W: 0.1, deckelH: 0.6, bandB: 0.36 };
function aufBogen(obj, a, rz, ry, ab = 0) {
  const z = Math.cos(a) * rz, y = Math.sin(a) * ry, n = new THREE.Vector2(z / (rz * rz), y / (ry * ry)).normalize();
  obj.position.set(obj.position.x, y + n.y * ab, z + n.x * ab); obj.rotation.x = -Math.atan2(n.y, n.x); return obj;
}

function baueTruhe(stil) {
  const { B, H, T, W, deckelH, bandB } = MASS;
  const truhe = new THREE.Group();
  const panel = panelMat(stil), band = bandMat(stil.band);
  const zier = new THREE.MeshStandardMaterial({ color: stil.zier, metalness: 0.7, roughness: 0.3, envMapIntensity: 1.2 });
  const kante = stil.band.art === 'lack';
  const bx = B / 2 - bandB / 2 + 0.01;

  const korpus = new THREE.Group(); truhe.add(korpus);
  const vorne = klotz(B, H, W, panel.drei, 0.04); vorne.position.set(0, H / 2, T / 2 - W / 2); korpus.add(vorne);
  const hinten = vorne.clone(); hinten.position.z = -(T / 2 - W / 2); korpus.add(hinten);
  for (const s of [-1, 1]) { const w = klotz(W, H, T - 2 * W + 0.02, panel.drei, 0.04); w.position.set(s * (B / 2 - W / 2), H / 2, 0); korpus.add(w); }
  const boden = klotz(B, W, T, band, 0.03); boden.position.y = W / 2; korpus.add(boden);
  const innen = new THREE.Mesh(new THREE.BoxGeometry(B - 2 * W - 0.01, H - W, T - 2 * W - 0.01), new THREE.MeshStandardMaterial({ color: new THREE.Color(stil.fuge).multiplyScalar(1.4), roughness: 0.95, side: THREE.BackSide }));
  innen.position.y = W + (H - W) / 2; korpus.add(innen);
  const glut = new THREE.Mesh(new THREE.PlaneGeometry(B - 2 * W - 0.04, T - 2 * W - 0.04), new THREE.MeshBasicMaterial({ color: stil.licht, toneMapped: false }));
  glut.rotation.x = -Math.PI / 2; glut.position.y = H - 0.24; korpus.add(glut);
  const fuge = new THREE.Mesh(new THREE.BoxGeometry(B - 0.06, 0.03, T - 0.06), new THREE.MeshBasicMaterial({ color: stil.licht, toneMapped: false }));
  fuge.position.y = H + 0.005; korpus.add(fuge);

  // Breite Endbänder vorne/hinten und an den Seiten, Sockel und Lippe.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const b = klotz(bandB, H + 0.02, 0.07, band, 0.03); b.position.set(sx * bx, H / 2 + 0.01, sz * (T / 2 + 0.02)); korpus.add(b);
      const seite = klotz(0.07, H + 0.02, 0.3, band, 0.03); seite.position.set(sx * (B / 2 + 0.02), H / 2 + 0.01, sz * (T / 2 - 0.13)); korpus.add(seite);
      if (kante) for (const kx of [bx - bandB / 2, bx + bandB / 2]) { const k = klotz(0.035, H + 0.03, 0.08, zier, 0.012); k.position.set(sx * kx, H / 2 + 0.01, sz * (T / 2 + 0.025)); korpus.add(k); }
      for (const y of [0.2, H - 0.2]) { const n = niete(zier, 0.045); n.rotation.x = sz * Math.PI / 2; n.position.set(sx * bx, y, sz * (T / 2 + 0.055)); korpus.add(n); }
      if (stil.edel || stil.rauten) { const r = raute(stil, zier, 0.075, !stil.edel); r.position.set(sx * bx, H / 2 + 0.01, sz * (T / 2 + 0.055)); if (sz < 0) r.rotation.y = Math.PI; korpus.add(r); }
    }
    const seitenMitte = klotz(0.06, 0.2, T - 0.5, band, 0.03); seitenMitte.position.set(sx * (B / 2 + 0.015), H * 0.5, 0); korpus.add(seitenMitte);
  }
  const sockel = klotz(B + 0.1, 0.14, T + 0.1, band, 0.045); sockel.position.y = 0.07; korpus.add(sockel);
  const lippe = klotz(B + 0.08, 0.1, T + 0.08, band, 0.035); lippe.position.y = H - 0.05; korpus.add(lippe);
  if (kante) { for (const y of [0.145, H - 0.105, H + 0.005]) { const k = klotz(B + 0.1, 0.03, T + 0.1, zier, 0.012); k.position.y = y; korpus.add(k); } }

  // Großes Schloss mitten auf der Fuge.
  const schild = new THREE.Shape(); schild.moveTo(-0.25, 0.16); schild.quadraticCurveTo(-0.25, 0.22, -0.19, 0.22); schild.lineTo(0.19, 0.22); schild.quadraticCurveTo(0.25, 0.22, 0.25, 0.16);
  schild.lineTo(0.25, -0.16); schild.quadraticCurveTo(0.25, -0.32, 0, -0.4); schild.quadraticCurveTo(-0.25, -0.32, -0.25, -0.16); schild.closePath();
  const schloss = new THREE.Mesh(new THREE.ExtrudeGeometry(schild, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4, curveSegments: 16 }), zier);
  schloss.position.set(0, H - 0.2, T / 2 + 0.03); schloss.castShadow = true; korpus.add(schloss);
  const lochMat = new THREE.MeshStandardMaterial({ color: '#160b04', roughness: 1 });
  const loch = new THREE.Shape(); loch.absarc(0, 0.04, 0.055, 0, Math.PI * 2, false);
  const lochUnten = new THREE.Shape(); lochUnten.moveTo(-0.03, 0.01); lochUnten.lineTo(0.03, 0.01); lochUnten.lineTo(0.05, -0.15); lochUnten.lineTo(-0.05, -0.15); lochUnten.closePath();
  for (const f of [loch, lochUnten]) { const l = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.01, bevelEnabled: false }), lochMat); l.position.set(0, H - 0.22, T / 2 + 0.122); korpus.add(l); }
  welt.lochMat = lochMat;

  // Deckel
  const deckel = new THREE.Group(); deckel.position.set(0, H, -T / 2); truhe.add(deckel);
  const inhalt = new THREE.Group(); inhalt.position.z = T / 2; deckel.add(inhalt);
  const rz = T / 2, ry = deckelH, staebe = 6;
  for (let i = 0; i < staebe; i++) {
    const a0 = Math.PI * i / staebe, a1 = Math.PI * (i + 1) / staebe;
    const p0 = new THREE.Vector2(Math.cos(a0) * rz, Math.sin(a0) * ry), p1 = new THREE.Vector2(Math.cos(a1) * rz, Math.sin(a1) * ry);
    const mitte = p0.clone().add(p1).multiplyScalar(0.5), lang = p0.distanceTo(p1);
    const stab = klotz(B - 0.1, 0.085, lang + 0.035, panel.eins, 0.03);
    const n = new THREE.Vector2(mitte.x / (rz * rz), mitte.y / (ry * ry)).normalize();
    stab.position.set(0, mitte.y - n.y * 0.035, mitte.x - n.x * 0.035);
    stab.rotation.x = -Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI; inhalt.add(stab);
  }
  const stirn = new THREE.Shape(); ellipse(rz - 0.01, ry - 0.01).forEach(([z, y], i) => i ? stirn.lineTo(z, y) : stirn.moveTo(z, y)); stirn.closePath();
  const stirnGeo = new THREE.ExtrudeGeometry(stirn, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  for (const s of [-1, 1]) { const st = new THREE.Mesh(stirnGeo, band); st.rotation.y = -Math.PI / 2; st.position.x = s * (B / 2 - 0.05) + 0.045; st.castShadow = true; inhalt.add(st); }
  for (const s of [-1, 1]) {
    const ring = bogenring(rz, ry, 0.065, bandB, band); ring.position.x = s * bx; inhalt.add(ring);
    if (kante) for (const kx of [bx - bandB / 2, bx + bandB / 2]) { const k = bogenring(rz + 0.005, ry + 0.005, 0.075, 0.035, zier); k.position.x = s * kx; inhalt.add(k); }
    for (const a of [0.42, Math.PI / 2, Math.PI - 0.42]) { const n = niete(zier, 0.045); n.position.x = s * bx; aufBogen(n, a, rz, ry, 0.07); n.rotateX(Math.PI / 2); inhalt.add(n); }
    if (stil.edel || stil.rauten) for (const a of [0.95, Math.PI - 0.95]) { const r = raute(stil, zier, 0.07, !stil.edel); r.position.x = s * bx; aufBogen(r, a, rz, ry, 0.075); inhalt.add(r); }
  }
  const deckelLippe = klotz(B + 0.08, 0.1, 0.12, band, 0.035); deckelLippe.position.set(0, 0.05, rz - 0.02); inhalt.add(deckelLippe);
  const hintenLippe = deckelLippe.clone(); hintenLippe.position.z = -rz + 0.02; inhalt.add(hintenLippe);
  if (kante) { const k = klotz(B + 0.1, 0.03, 0.13, zier, 0.012); k.position.set(0, 0.1, rz - 0.02); inhalt.add(k); }
  const lasche = klotz(0.3, 0.2, 0.06, zier, 0.04); lasche.position.set(0, 0.02, rz + 0.06); inhalt.add(lasche);
  // Emblem oben auf dem Deckel
  if (stil.emblem === 'stein' || stil.emblem === 'raute') { const r = raute(stil, zier, 0.11, stil.emblem === 'raute'); aufBogen(r, 1.05, rz, ry, 0.03); inhalt.add(r); }
  if (stil.emblem === 'grossstein') {
    const r = raute(stil, zier, 0.17); aufBogen(r, 1.15, rz, ry, 0.03); inhalt.add(r);
    for (const sx of [-0.45, 0.45]) { const k = raute(stil, zier, 0.07); k.position.x = sx; aufBogen(k, 1.0, rz, ry, 0.03); inhalt.add(k); }
  }

  if (stil.schleife) baueSchleife(korpus, inhalt, rz, ry);

  truhe.traverse(o => { if (o.isMesh && o !== glut && o !== fuge) { o.castShadow = true; o.receiveShadow = true; } });
  return { truhe, korpus, deckel, glut, fuge };
}

/** Rote Satinschleife: Band vorne über Korpus und Deckel, Schleife oben, Papieranhänger. */
function baueSchleife(korpus, deckelInhalt, rz, ry) {
  const { H, T } = MASS;
  const rot = new THREE.MeshPhysicalMaterial({ color: '#d61f2a', roughness: 0.32, sheen: 1, sheenColor: new THREE.Color('#ff8a8a'), sheenRoughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.9 });
  const bandB = 0.24;
  // Korpus: vorne senkrecht (das Schloss sitzt darauf), hinten ebenso.
  for (const sz of [-1, 1]) { const b = klotz(bandB, H - 0.12, 0.03, rot, 0.012); b.position.set(0, H / 2 + 0.02, sz * (T / 2 + 0.045)); korpus.add(b); }
  // Deckel: Bogen über die Mitte.
  const bogen = bogenring(rz + 0.01, ry + 0.01, 0.035, bandB, rot); deckelInhalt.add(bogen);
  // Schleife oben auf dem Deckel: zwei Schlaufen, Knoten, zwei Enden.
  const schleife = new THREE.Group();
  const schlaufe = new THREE.TorusGeometry(0.2, 0.07, 16, 44);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(schlaufe, rot); m.scale.set(1.3, 0.85, 0.75); m.position.set(s * 0.25, 0.1, 0); m.rotation.set(1.1, s * 0.25, s * -0.3); schleife.add(m);
    const ende = klotz(0.13, 0.42, 0.03, rot, 0.012); ende.position.set(s * 0.12, 0.02, 0.22); ende.rotation.set(1.25, 0, s * 0.5); schleife.add(ende);
  }
  const knoten = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), rot); knoten.scale.set(1.2, 1.0, 1.0); knoten.position.y = 0.08; schleife.add(knoten);
  // Anhänger an einer Schnur, schräg nach vorne rechts.
  const papier = new THREE.MeshStandardMaterial({ map: textur(leinwand(128, 192, (s) => {
    s.fillStyle = '#f1d9a6'; s.fillRect(0, 0, 128, 192); s.fillStyle = '#d8b878'; for (let i = 0; i < 40; i++) s.fillRect(Math.random() * 128, Math.random() * 192, 2, 2);
    s.fillStyle = '#c4202a'; s.beginPath(); s.arc(64, 120, 22, 0, Math.PI * 2); s.fill(); s.fillStyle = '#e8484f'; s.beginPath(); s.arc(58, 114, 8, 0, Math.PI * 2); s.fill();
    s.fillStyle = '#7a5a2a'; s.beginPath(); s.arc(64, 30, 8, 0, Math.PI * 2); s.fill();
  })), roughness: 0.85, side: THREE.DoubleSide });
  const anh = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), papier); anh.position.set(0.42, -0.2, 0.1); anh.rotation.set(0.2, -0.5, -0.35); schleife.add(anh);
  const schnur = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 6), new THREE.MeshStandardMaterial({ color: '#b89860', roughness: 0.9 }));
  schnur.position.set(0.24, -0.02, 0.06); schnur.rotation.z = 1.15; schleife.add(schnur);
  aufBogen(schleife, Math.PI / 2, rz, ry, 0.08); schleife.rotation.x = 0; deckelInhalt.add(schleife);
}

// ---------- Funde, die einzeln aus der Truhe springen ----------
/** Puzzleteil (Joker, Teil): Nasen oben und rechts, Kerben unten und links. */
function puzzleForm(g = 0.5) {
  const s = new THREE.Shape(); s.moveTo(-g, -g);
  const kante = (ax, ay, bx, by, nx, ny, vz) => {
    const L = Math.hypot(bx - ax, by - ay), P = (u, v) => [ax + (bx - ax) * u + nx * v * L * 0.55 * vz, ay + (by - ay) * u + ny * v * L * 0.55 * vz];
    s.lineTo(...P(0.35, 0));
    s.bezierCurveTo(...P(0.40, 0.10), ...P(0.28, 0.20), ...P(0.32, 0.34));
    s.bezierCurveTo(...P(0.36, 0.48), ...P(0.64, 0.48), ...P(0.68, 0.34));
    s.bezierCurveTo(...P(0.72, 0.20), ...P(0.60, 0.10), ...P(0.65, 0));
    s.lineTo(bx, by);
  };
  kante(-g, -g, g, -g, 0, -1, -1); kante(g, -g, g, g, 1, 0, 1); kante(g, g, -g, g, 0, 1, 1); kante(-g, g, -g, -g, -1, 0, -1);
  return s;
}
function puzzleGeo(tiefe = 0.16, fase = 0.08) {
  const g = new THREE.ExtrudeGeometry(puzzleForm(), { depth: tiefe, bevelEnabled: true, bevelThickness: fase, bevelSize: fase * 0.85, bevelSegments: 6, curveSegments: 28 });
  g.translate(-0.132, -0.132, -tiefe / 2); return g;
}
function stern3d(a, i, mat, tiefe = 0.03) {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sternform(a, i), { depth: tiefe, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 3 }), mat); m.castShadow = true; return m;
}
/** Joker: glänzendes Gummi-Puzzleteil mit Stern, Farbe je Seltenheit. */
function baueJoker(stufe) {
  const f = new THREE.Color(STUFE[stufe]), gold = stufe === 'legendaer';
  const mat = new THREE.MeshPhysicalMaterial({ color: f, metalness: gold ? 0.55 : 0.05, roughness: gold ? 0.22 : 0.14, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: gold ? 0.2 : 0.55, iridescenceIOR: 1.6, emissive: f, emissiveIntensity: 0.12, envMapIntensity: 1.6 });
  const g = new THREE.Group(), stueck = new THREE.Mesh(puzzleGeo(), mat); stueck.castShadow = true; g.add(stueck);
  const sMat = mat.clone(); sMat.color = f.clone().multiplyScalar(0.72); sMat.emissiveIntensity = 0.05;
  const st = stern3d(0.27, 0.12, sMat); st.position.set(-0.132, -0.132, 0.135); g.add(st);
  return g;
}
/** Teil: Stoff-Puzzleteil mit heller Naht und Goldstern (wie teil-<stufe>.webp). */
function baueTeil(stufe) {
  const f = new THREE.Color(STUFE[stufe]), naht = f.clone().lerp(new THREE.Color('#fff2c8'), 0.75);
  const T = 512, umfang = 1.7, form = puzzleForm(0.5 * 0.84);
  const bild = leinwand(T, T, (s) => {
    s.fillStyle = farbe(STUFE[stufe], 0.95); s.fillRect(0, 0, T, T);
    const r = zufall(9); for (let i = 0; i < 3000; i++) { s.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; s.fillRect(r() * T, r() * T, 2, 2); }
    s.strokeStyle = `#${naht.getHexString()}`; s.lineWidth = 9; s.setLineDash([22, 14]); s.lineCap = 'round'; s.beginPath();
    form.getPoints(40).forEach((p, i) => { const x = (p.x / umfang + 0.5) * T, y = (1 - (p.y / umfang + 0.5)) * T; i ? s.lineTo(x, y) : s.moveTo(x, y); }); s.closePath(); s.stroke();
  });
  const tex = textur(bild); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.repeat.set(1 / umfang, 1 / umfang); tex.offset.set(0.5, 0.5);
  const stoff = { color: '#ffffff', roughness: 0.88, sheen: 1, sheenColor: f.clone().lerp(new THREE.Color('#ffffff'), 0.5), sheenRoughness: 0.5, envMapIntensity: 0.6 };
  const deckel = new THREE.MeshPhysicalMaterial({ ...stoff, map: tex }), seite = new THREE.MeshPhysicalMaterial({ ...stoff, color: f.clone().multiplyScalar(0.85) });
  const g = new THREE.Group(), stueck = new THREE.Mesh(puzzleGeo(0.2, 0.1), [deckel, seite]); stueck.castShadow = true; g.add(stueck);
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcc3a', metalness: 0.8, roughness: 0.28, envMapIntensity: 1.3 });
  const st = stern3d(0.2, 0.09, gold, 0.04); st.position.set(-0.132, -0.132, 0.18); g.add(st);
  return g;
}
/** Brillant mit Tafel oben; flach schattiert, damit jede Facette blitzt. */
function brillant(farbe, r) {
  const p = [new THREE.Vector2(0, -r * 0.95), new THREE.Vector2(r, -r * 0.02), new THREE.Vector2(r, r * 0.07), new THREE.Vector2(r * 0.6, r * 0.42), new THREE.Vector2(0, r * 0.42)];
  const m = new THREE.Mesh(new THREE.LatheGeometry(p, 10), new THREE.MeshPhysicalMaterial({ color: farbe, metalness: 0, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.01, emissive: farbe, emissiveIntensity: 0.32, flatShading: true, envMapIntensity: 3, iridescence: 0.3 }));
  m.castShadow = true; return m;
}
function baueEdelsteine() {
  const g = new THREE.Group(), gross = brillant('#1e8cff', 0.52); g.add(gross);
  const kreis = new THREE.Group(); g.add(kreis);
  for (let i = 0; i < 5; i++) { const k = brillant(['#5cd0ff', '#2a8cff', '#7fe6ff'][i % 3], 0.13); const w = i / 5 * Math.PI * 2; k.position.set(Math.cos(w) * 0.78, Math.sin(i * 2.1) * 0.12, Math.sin(w) * 0.66); k.rotation.set(0.4, w, 0.2); kreis.add(k); }
  g.userData.kreis = kreis; g.userData.gross = gross; return g;
}
/** Leuchtkugel für Funde mit eigenem Bild (Boost, Skin, Tischware): Die App legt das Bild darüber. */
function baueKugel(stil) {
  const g = new THREE.Group(), punkt = weichpunkt();
  const kern = new THREE.Sprite(new THREE.SpriteMaterial({ map: punkt, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); g.add(kern);
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: punkt, color: stil.licht, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); g.add(hof);
  const kranz = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: strahlenbild(), color: stil.licht, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); kranz.position.z = -0.4; g.add(kranz);
  const funken = [], ft = funkelbild();
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: i % 2 ? stil.licht : '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.userData.w = i / 16 * Math.PI * 2 + (i % 3) * 0.13; s.userData.v = 1.4 + (i % 4) * 0.35; g.add(s); funken.push(s); }
  Object.assign(g.userData, { kern, hof, kranz, funken }); return g;
}
function baueDinge(stil, grad) {
  const d = { muenzen: haufenGruppe(grad), edelsteine: baueEdelsteine(), bild: baueKugel(stil) };
  for (const st of Object.keys(STUFE)) { d[`joker-${st}`] = baueJoker(st); d[`teil-${st}`] = baueTeil(st); }
  for (const o of Object.values(d)) { o.visible = false; scene.add(o); }
  return d;
}

function baueMuenze(bilder) {
  const g = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 40, 1);
  const seite = new THREE.MeshStandardMaterial({ map: bilder.rand, metalness: 0.75, roughness: 0.3, color: '#ffffff' });
  bilder.rand.repeat.set(4, 1);
  const flaeche = new THREE.MeshStandardMaterial({ map: bilder.map, bumpMap: bilder.bump, bumpScale: 3, metalness: 0.5, roughness: 0.32 });
  return () => { const m = new THREE.Mesh(g, [seite, flaeche, flaeche]); m.castShadow = true; m.receiveShadow = true; return m; };
}

export function aufbauen(grad, breite = 1080, hoehe = 1920, modus = 'film') {
  const stil = STIL[grad];
  welt = { stil, grad, modus };
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    document.body.appendChild(renderer.domElement);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  }
  renderer.setPixelRatio(1); renderer.setSize(breite, hoehe, false);
  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;

  kamera = new THREE.PerspectiveCamera(26, breite / hoehe, 0.1, 60);

  if (modus === 'film') {
    const hinter = leinwand(512, 910, (s, b, h) => { const g = s.createRadialGradient(b / 2, h * 0.5, 0, b / 2, h * 0.5, h * 0.62); g.addColorStop(0, '#22406e'); g.addColorStop(0.42, '#112142'); g.addColorStop(0.86, '#080f23'); g.addColorStop(1, '#080f23'); s.fillStyle = g; s.fillRect(0, 0, b, h); });
    scene.background = textur(hinter);
    renderer.setClearColor('#080f23', 1);
  } else { scene.background = null; renderer.setClearColor('#000000', 0); }

  // Licht
  scene.add(new THREE.HemisphereLight('#c6dcff', '#24131a', 0.5));
  const haupt = new THREE.DirectionalLight('#ffe7c8', 2.4); haupt.position.set(-3.2, 6, 5); haupt.castShadow = true;
  haupt.shadow.mapSize.set(4096, 4096); haupt.shadow.camera.left = -9; haupt.shadow.camera.right = 9; haupt.shadow.camera.top = 9; haupt.shadow.camera.bottom = -9; haupt.shadow.camera.far = 40; haupt.shadow.radius = 5; haupt.shadow.bias = -0.0004; haupt.shadow.normalBias = 0.02;
  scene.add(haupt);
  const kante = new THREE.DirectionalLight('#7fb2ff', 1.9); kante.position.set(4, 3.5, -4.5); scene.add(kante);
  const fuell = new THREE.DirectionalLight('#a9c0ff', 0.45); fuell.position.set(4, 1.5, 5); scene.add(fuell);
  const innenLicht = new THREE.PointLight(stil.licht, 0, 7, 1.6); innenLicht.position.set(0, MASS.H + 0.3, 0.1); scene.add(innenLicht);
  welt.innenLicht = innenLicht;

  // Boden
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.55, color: '#020512' }));
  boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; scene.add(boden);
  if (modus === 'film') {
    const buehne = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshBasicMaterial({ map: weichpunkt('rgba(90,140,220,0.38)', 'rgba(60,100,180,0.16)'), transparent: true, depthWrite: false }));
    buehne.rotation.x = -Math.PI / 2; buehne.position.y = 0.002; scene.add(buehne);
  }
  const klecks = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), new THREE.MeshBasicMaterial({ map: weichpunkt('rgba(0,0,0,0.75)', 'rgba(0,0,0,0.4)'), transparent: true, depthWrite: false }));
  klecks.rotation.x = -Math.PI / 2; klecks.position.y = 0.004; scene.add(klecks); welt.klecks = klecks;

  const bilder = muenzbild(); welt.neueMuenze = baueMuenze(bilder);
  if (modus === 'film') {
    const t = baueTruhe(stil); Object.assign(welt, t); scene.add(t.truhe);
    t.truhe.rotation.y = -0.24;
    // Effekte
    const strahlen = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: strahlenbild(), color: stil.licht, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    strahlen.position.set(0, 1.6, -2.4); scene.add(strahlen); welt.strahlen = strahlen;
    const saeule = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.72, 5.2, 48, 1, true), new THREE.MeshBasicMaterial({ map: saeulenbild(), color: stil.licht, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    saeule.position.set(0, MASS.H + 2.5, 0); scene.add(saeule); welt.saeule = saeule;
    const schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: weichpunkt(), color: stil.licht, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    schein.position.set(0, MASS.H + 0.4, 0.2); schein.scale.set(4, 4, 1); scene.add(schein); welt.schein = schein;
    baueTeilchen(stil);
    welt.dinge = baueDinge(stil, grad);
  }

  // Nachbearbeitung
  const ziel = new THREE.WebGLRenderTarget(breite, hoehe, { type: THREE.HalfFloatType, samples: 8 });
  composer = new EffectComposer(renderer, ziel);
  composer.addPass(new RenderPass(scene, kamera));
  bloom = new UnrealBloomPass(new THREE.Vector2(breite, hoehe), 0.3, 0.4, 1.5);
  if (modus === 'film') composer.addPass(bloom);
  composer.addPass(new OutputPass());
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92;
  return true;
}

// ---------- Teilchen und Münzen ----------
function baueTeilchen(stil) {
  const r = zufall(42);
  const staub = [], staubTex = weichpunkt('rgba(200,215,240,0.9)', 'rgba(170,190,230,0.35)');
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: staubTex, transparent: true, opacity: 0, depthWrite: false, color: '#a9bde4' }));
    const w = (i / 26) * Math.PI * 2 + r() * 0.2; s.userData = { w, v: 1.6 + r() * 1.6, g: 0.5 + r() * 0.6, h: 0.1 + r() * 0.25 }; scene.add(s); staub.push(s);
  }
  const funkTex = funkelbild(), punktTex = weichpunkt();
  const funken = [];
  for (let i = 0; i < 70; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 3 ? punktTex : funkTex, color: i % 4 ? stil.licht : '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const w = r() * Math.PI * 2, kegel = 0.2 + r() * 0.75;
    s.userData = { start: r() * 0.18, vx: Math.cos(w) * kegel * (2 + r() * 3), vz: Math.sin(w) * kegel * (2 + r() * 3) + 0.6, vy: 3.5 + r() * 5.5, leben: 0.6 + r() * 1.0, gross: 0.06 + r() * 0.12, x: (r() - 0.5) * 1.2, z: (r() - 0.5) * 0.6 };
    scene.add(s); funken.push(s);
  }
  const glitzer = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: funkTex, color: i % 2 ? stil.licht : '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.userData = { x: (r() - 0.5) * 2.8, y: 0.3 + r() * 1.7, z: 0.3 + r() * 0.9, phase: r(), gross: 0.12 + r() * 0.16 }; scene.add(s); glitzer.push(s);
  }
  // Münzen und Steine mit fest vorberechneter Flugbahn.
  const muenzen = [];
  const anzahl = stil.muenzen;
  for (let i = 0; i < anzahl; i++) {
    const istStein = false;
    const m = istStein ? edelstein(stil.edel, 0.11 + r() * 0.04) : welt.neueMuenze();
    m.visible = false; scene.add(m);
    const w = (r() - 0.5) * 2.2;
    m.userData = { start: (i / anzahl) * 0.34 + r() * 0.04, p: new THREE.Vector3((r() - 0.5) * 1.1, MASS.H - 0.1, (r() - 0.5) * 0.5 + 0.1),
      v: new THREE.Vector3(Math.sin(w) * (1 + r() * 2.2), 5.6 + r() * 3.6, 0.8 + r() * 3.4), dreh: new THREE.Vector3((r() - 0.5) * 22, (r() - 0.5) * 14, (r() - 0.5) * 22), stein: istStein };
    muenzen.push(m);
  }
  Object.assign(welt, { staub, funken, glitzer, muenzen });
}

function flug(m, t) {
  const d = m.userData, p = d.p.clone(), v = d.v.clone(), rot = new THREE.Vector3(0, 0, 0), dreh = d.dreh.clone();
  let liegt = false; const dt = 1 / 240;
  for (let s = 0; s < t; s += dt) {
    v.y -= 15 * dt; p.addScaledVector(v, dt); rot.addScaledVector(dreh, dt);
    const r = d.stein ? 0.06 : 0.02;
    const imKasten = Math.abs(p.x) < MASS.B / 2 + 0.05 && Math.abs(p.z) < MASS.T / 2 + 0.05 && p.y > 0.3;
    if (p.y < r && !imKasten && Math.hypot(p.x, p.z) < 5) {
      p.y = r; if (Math.abs(v.y) < 1.2) { v.set(0, 0, 0); dreh.set(0, 0, 0); liegt = true; } else { v.y = -v.y * 0.32; v.x *= 0.6; v.z *= 0.6; dreh.multiplyScalar(0.5); }
    }
  }
  if (liegt && !d.stein) { rot.x = Math.PI / 2 * 0; rot.z = 0; }
  return { p, rot };
}

// ---------- Posen ----------
// „leer" ist „auf" ohne Münzregen und mit schnellerem Kameraschwenk: Danach
// springen die Funde einzeln als eigene „raus-…"-Filme aus der Truhe, und
// Münzen passten nicht zu jedem Inhalt (Robin, 07.12.2026).
export const DAUER = { landen: 1.3, warten: 2.0, auf: 2.6, leer: 1.6 };
export const RAUS = ['muenzen', 'edelsteine', 'joker-selten', 'joker-episch', 'joker-legendaer', 'teil-selten', 'teil-episch', 'teil-legendaer', 'bild'];
for (const a of RAUS) DAUER[`raus-${a}`] = SCHLEIFE[a.split('-')[0]] + SCHLEIFE_L;
/** Wo der Strahlenkranz am Ende von „leer" steht — dort setzen die Raus-Filme an. */
const STRAHL_START = DAUER.leer * 0.35;
const BASIS_Y = -0.24;

function setze(seg, t) {
  const W = welt, s = W.stil;
  let y = 0, sx = 1, sy = 1, rz = 0, ry = BASIS_Y, px = 0, deckel = 0, fuge = 0, glut = 0, saeule = 0, strahlen = 0, schein = 0, bloomS = 0.28, wackel = 0, nah = 0, lochGlut = 0;
  const staubT = seg === 'landen' ? t - 0.36 : -1;
  let funkT = -1, muenzT = -1;
  if (seg === 'landen') {
    const tf = 0.36;
    if (t < tf) { const p = t / tf; y = 4.6 * (1 - p * p); ry = BASIS_Y + 0.55 * (1 - p) ** 2; sy = 1.1; sx = 0.95; }
    else { const d = t - tf, f = Math.exp(-d * 6.5); sy = 1 - 0.22 * f * Math.cos(d * 21); sx = 1 + 0.12 * f * Math.cos(d * 21); deckel = -0.28 * Math.exp(-d * 8) * Math.abs(Math.sin(d * 17)); wackel = 0.09 * Math.exp(-d * 11); }
  } else if (seg === 'warten') {
    const w = 0.5 - 0.5 * Math.cos(Math.PI * 2 * t / DAUER.warten);
    sy = 1 + 0.018 * Math.sin(Math.PI * 2 * t / DAUER.warten); sx = 1 - 0.01 * Math.sin(Math.PI * 2 * t / DAUER.warten);
    deckel = -0.035 * w * (0.6 + 0.4 * Math.sin(Math.PI * 2 * t * 3 / DAUER.warten) ** 2); fuge = 1.2 * w; lochGlut = w;
  } else if (seg === 'auf' || seg === 'leer') {
    const ta = 0.6;
    if (t < ta) { const k = t / ta; sy = 1 - 0.1 * k * k; sx = 1 + 0.05 * k; rz = Math.sin(t * 58) * 0.055 * k; px = Math.sin(t * 71) * 0.025 * k; deckel = -0.07 * k * (0.5 + 0.5 * Math.sin(t * 47)); fuge = 0.6 + 2.2 * k * k; lochGlut = 1 + k; bloomS = 0.28 + 0.25 * k; }
    else {
      const b = t - ta, f = Math.exp(-b * 6);
      y = b < 0.34 ? 0.32 * Math.sin(b / 0.34 * Math.PI) : 0; sy = 1 + 0.2 * f * Math.cos(b * 18); sx = 1 - 0.1 * f * Math.cos(b * 18);
      deckel = -1.85 * (1 - Math.exp(-b * 9) * Math.cos(b * 14));
      glut = 0.85 + 1.6 * Math.exp(-b * 3); fuge = 0; saeule = sanft(b / 0.12) * (0.55 + 0.45 * Math.exp(-b * 2.2)); strahlen = sanft(b / 0.25) * (0.13 + 0.25 * Math.exp(-b * 2.5));
      schein = 1.1 * Math.exp(-b * 9) + 0.25; bloomS = 0.3 + 0.6 * Math.exp(-b * 6); wackel = 0.08 * Math.exp(-b * 9); nah = seg === 'leer' ? sanft((b - 0.1) / 0.85) : sanft((b - 0.35) / 1.1); lochGlut = 2;
      funkT = b; muenzT = seg === 'auf' ? b : -1;
    }
  } else if (seg.startsWith('raus-')) {
    // Truhe offen und ruhig wie am Ende von „leer"; beim Herausspringen ein Lichtstoß.
    const R = SCHLEIFE[seg.slice(5).split('-')[0]];
    const puls = sanft(t / 0.06) * (1 - sanft((t - 0.08) / Math.min(0.75, R * 0.8)));
    deckel = -1.85; glut = 0.86 + 1.3 * puls; saeule = 0.56 + 0.35 * puls; strahlen = 0.135 + 0.12 * puls; schein = 0.25 + 0.9 * puls; bloomS = 0.3 + 0.35 * puls; nah = 1; lochGlut = 2;
    const f = Math.exp(-t * 7) * sanft(t / 0.03); y = t < 0.22 ? 0.1 * Math.sin(t / 0.22 * Math.PI) : 0; sy = 1 + 0.08 * f * Math.cos(t * 20); sx = 1 - 0.04 * f * Math.cos(t * 20); wackel = 0.05 * f;
    funkT = t * 2.2; muenzT = seg === 'raus-muenzen' ? t : -1;
  }
  const T = W.truhe; T.position.set(px, y, 0); T.scale.set(sx, sy, sx); T.rotation.set(0, ry, rz);
  W.deckel.rotation.x = deckel;
  W.fuge.material.color.set(s.licht).multiplyScalar(fuge); W.fuge.visible = fuge > 0.01;
  W.glut.material.color.set(s.licht).multiplyScalar(glut); W.glut.visible = glut > 0.01;
  W.lochMat.emissive.set(s.licht); W.lochMat.emissiveIntensity = lochGlut * 0.9;
  W.innenLicht.intensity = glut * 4.5 + fuge * 1.2;
  W.saeule.material.opacity = saeule * 0.42; W.saeule.scale.set(1, 0.6 + 0.4 * sanft(saeule * 2), 1);
  W.strahlen.material.opacity = strahlen; W.strahlen.rotation.z = seg.startsWith('raus-') ? STRAHL_START + t * STRAHL_W : (seg === 'auf' || seg === 'leer' ? t : 0) * 0.35;
  W.schein.material.opacity = schein * 0.32; W.schein.scale.setScalar(3 + schein * 2.5);
  bloom.strength = bloomS;
  const hoch = y; W.klecks.scale.setScalar(1 / (1 + hoch * 0.35)); W.klecks.material.opacity = 1 / (1 + hoch * 0.8);
  // Staubring beim Aufprall
  for (const p of W.staub) { const d = p.userData; if (staubT < 0 || staubT > 0.9) { p.material.opacity = 0; continue; }
    const r = 1.0 + d.v * (1 - Math.exp(-staubT * 3.5)) * 0.6; p.position.set(Math.cos(d.w) * r * 1.2, d.h + staubT * d.g * 0.5, Math.sin(d.w) * r * 0.8);
    p.scale.setScalar(0.45 + staubT * 1.1); p.material.opacity = 0.55 * (1 - staubT / 0.9) * sanft(staubT / 0.05); }
  // Funken
  for (const p of W.funken) { const d = p.userData, tt = funkT - d.start; if (funkT < 0 || tt < 0 || tt > d.leben) { p.material.opacity = 0; continue; }
    p.position.set(d.x + d.vx * tt, MASS.H + d.vy * tt - 4 * tt * tt, d.z + d.vz * tt); const l = tt / d.leben; p.scale.setScalar(d.gross * (1.4 - l)); p.material.opacity = (1 - l) * sanft(tt / 0.03); }
  // Glitzern (warten + nach dem Öffnen)
  for (const p of W.glitzer) { const d = p.userData; let a = 0;
    if (seg === 'warten') { const ph = (t / DAUER.warten + d.phase) % 1; a = Math.max(0, Math.sin(ph * Math.PI * 2)) ** 6; }
    if ((seg === 'auf' || seg === 'leer') && funkT > 0.5) { const ph = ((funkT - 0.5) / 1.1 + d.phase) % 1; a = Math.max(0, Math.sin(ph * Math.PI * 2)) ** 6 * sanft((2.6 - 0.6 - funkT) / 0.3 + 1); }
    if (seg.startsWith('raus-')) { const ph = (((t / SCHLEIFE_L + d.phase) % 1) + 1) % 1; a = Math.max(0, Math.sin(ph * Math.PI * 2)) ** 6; }
    p.position.set(d.x, d.y + (seg === 'warten' ? 0 : 0.4), d.z); p.scale.setScalar(d.gross * (0.3 + a)); p.material.opacity = a; }
  // Münzen (im Raus-Film eingefroren, sobald die Schleife beginnt — dann liegen alle)
  const bisSchleife = seg === 'raus-muenzen' ? SCHLEIFE.muenzen : Infinity;
  for (const m of W.muenzen) { const tt = Math.min(muenzT, bisSchleife) - m.userData.start; if (muenzT < 0 || tt < 0) { m.visible = false; continue; }
    m.visible = true; const { p, rot } = flug(m, tt); m.position.copy(p); m.rotation.set(rot.x, rot.y, rot.z); }
  // Funde
  for (const o of Object.values(W.dinge)) o.visible = false;
  if (seg.startsWith('raus-')) dingPose(seg.slice(5), t);
  // Kamera
  const r = zufall(Math.floor(t * 60) + 1);
  // Nach dem Aufplatzen schwenkt die Kamera hoch: Die Truhe rutscht nach unten
  // und macht in der Bildmitte Platz für die Belohnungskarte.
  kamera.position.set((r() - 0.5) * wackel, 3.1 + (r() - 0.5) * wackel + nah * 0.7, 12.0 + nah * 1.6);
  kamera.lookAt(0, 1.45 + nah * 0.95, 0);
}

const zurueck = (u, c = 1.5) => 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
/** Flug aus der Truhe zur Schwebestelle; danach eine Schwebe-Schleife mit Periode SCHLEIFE_L. */
function dingPose(art, t) {
  const typ = art.split('-')[0], o = welt.dinge[art], R = SCHLEIFE[typ];
  const t0 = typ === 'muenzen' ? 0.35 : 0, D = 0.62, u = klemme((t - t0) / D);
  if (t < t0) return;
  o.visible = true;
  const ph = Math.PI * 2 * (t - R) / SCHLEIFE_L, e = zurueck(u);
  const von = new THREE.Vector3(0, MASS.H - 0.15, 0.05);
  o.position.lerpVectors(von, SCHWEBE, e); o.position.y += Math.sin(Math.PI * u) * 0.35 + 0.06 * Math.sin(ph);
  const gross = 0.18 + 0.82 * sanft(u / 0.75), wirbel = Math.PI * 4 * (1 - (1 - u) ** 3);
  if (typ === 'joker' || typ === 'teil') {
    o.scale.setScalar(1.12 * gross); o.rotation.set(-0.09 + 0.06 * Math.sin(ph + 1), wirbel + 0.32 * Math.sin(ph), 0.1 + 0.05 * Math.sin(ph + 2));
  } else if (typ === 'edelsteine') {
    o.scale.setScalar(1.3 * gross); o.rotation.set(0.02, 0.25 * Math.sin(ph), 0.06 * Math.sin(ph + 1));
    o.userData.gross.rotation.set(0.16, wirbel + (Math.PI * 2 / 10) * (t - R) / SCHLEIFE_L, 0);
    o.userData.kreis.rotation.y = Math.PI * 2 * (t - R) / SCHLEIFE_L;
  } else if (typ === 'muenzen') {
    o.scale.setScalar(1.95 * gross); o.position.y -= 0.12 * gross; o.rotation.set(0.62, wirbel * 0.5 + 0.3 * Math.sin(ph), 0.05 * Math.sin(ph + 1));
  } else {
    // Leuchtkugel: steigt auf, platzt bei tp — ab da liegt das Bild der App darüber.
    const { kern, hof, kranz, funken } = o.userData, tp = 0.68, nach = t - tp;
    o.scale.setScalar(1); o.rotation.set(0, 0, 0);
    const k = nach < 0 ? 0.45 + 0.4 * u : 0.85 + 1.1 * sanft(nach / 0.12);
    kern.scale.setScalar(k); kern.material.opacity = nach < 0 ? 1 : 1 - sanft(nach / 0.35);
    hof.scale.setScalar(nach < 0 ? 1.0 + 0.6 * u : 2.0 + 0.1 * Math.sin(ph)); hof.material.opacity = nach < 0 ? 0.55 : 0.4 + 0.3 * Math.exp(-nach * 6) * (1 - sanft((nach - 0.5) / 0.1));
    kranz.material.opacity = nach < 0 ? 0 : 0.34 * sanft(nach / 0.25); kranz.rotation.z = STRAHL_W * (t - R);
    for (const s of funken) { if (nach < 0 || nach > 0.55) { s.material.opacity = 0; continue; }
      const r = s.userData.v * nach * (1 - nach * 0.7); s.position.set(Math.cos(s.userData.w) * r, Math.sin(s.userData.w) * r, 0.2); s.scale.setScalar(0.22 * (1 - nach / 0.55) + 0.05); s.material.opacity = 1 - sanft(nach / 0.55); }
  }
}

export function bild(seg, t) { setze(seg, t); composer.render(); return renderer.domElement.toDataURL('image/png'); }

/** Münzstapel je Stufe — für das Kartenbild und als schwebender Fund im Raus-Film. */
function haufenGruppe(grad) {
  const r = zufall(5 + grad.length);
  const stapel = { holz: [[0, 0, 4]], bronze: [[-0.18, 0, 5], [0.2, 0.05, 3]], silber: [[-0.25, 0, 6], [0.22, -0.05, 4], [0, 0.25, 3]], tag: [[-0.25, 0, 6], [0.22, -0.05, 4], [0, 0.25, 3]], gold: [[-0.3, 0, 7], [0.28, -0.04, 6], [0, 0.26, 5], [0.05, -0.28, 3]], diamant: [[-0.34, 0, 9], [0.32, -0.04, 7], [0, 0.3, 6], [0.04, -0.3, 4], [-0.2, -0.3, 2]] }[grad];
  const gruppe = new THREE.Group();
  for (const [x, z, n] of stapel) for (let i = 0; i < n; i++) { const m = welt.neueMuenze(); m.position.set(x + (r() - 0.5) * 0.03, 0.02 + i * 0.042, z + (r() - 0.5) * 0.03); m.rotation.y = r() * 6; gruppe.add(m); }
  const lose = { holz: 3, bronze: 4, silber: 6, tag: 6, gold: 8, diamant: 10 }[grad];
  for (let i = 0; i < lose; i++) { const m = welt.neueMuenze(); const w = r() * Math.PI * 2, d = 0.35 + r() * 0.25; m.position.set(Math.cos(w) * d, 0.06, Math.sin(w) * d * 0.7 + 0.08); m.rotation.set(0.35 + r() * 0.5, r() * 6, (r() - 0.5) * 0.6); gruppe.add(m); }
  return gruppe;
}

// Münzhaufen als freigestelltes Bild für die Belohnungskarte.
export function haufen(grad) {
  scene.add(haufenGruppe(grad));
  kamera.fov = 30; kamera.aspect = 1; kamera.updateProjectionMatrix();
  kamera.position.set(0, 1.55, 2.6); kamera.lookAt(0, 0.16, 0);
  welt.klecks.visible = false;
  composer.render(); return renderer.domElement.toDataURL('image/png');
}

window.truhe = { aufbauen, bild, haufen, DAUER, SCHLEIFE, SCHLEIFE_L, gpu: () => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; } };
window.bereit = true;
