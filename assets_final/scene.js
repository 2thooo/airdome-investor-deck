// X Bowling Air Dome, conceptual 3D scene. Units are metres.
// Footprint 55 m x 25 m, membrane crown about 9 m, signage to about 14 m.
export function createScene(T, opts = {}) {
  const doc = opts.document || globalThis.document;
  const makeCanvas = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeBack = t => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const bounce = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function tex(w, h, draw, { repeat, srgb = true } = {}) {
    const c = makeCanvas(w, h); const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    t.anisotropy = 8; return t;
  }

  // ---------- shape of the dome ----------
  const N = 5, a = 27.5, b = 12.5, H = 9.2, SLAB = 0.35;
  const sr = (x, z) => Math.pow(Math.pow(Math.abs(x) / a, N) + Math.pow(Math.abs(z) / b, N), 1 / N);
  const hf = s => s >= 1 ? 0 : H * Math.pow(1 - Math.pow(s, 2.6), 0.62);
  const edge = (th, sa = a, sb = b, n = N) => { const c = Math.cos(th), s = Math.sin(th); return [sa * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), sb * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]; };
  const hxz = (x, z) => hf(Math.min(sr(x, z), .99999));
  function normalAt(x, z) { const e = .05; const dx = (hxz(x + e, z) - hxz(x - e, z)) / (2 * e), dz = (hxz(x, z + e) - hxz(x, z - e)) / (2 * e); const v = new T.Vector3(-dx, 1, -dz); return v.normalize(); }
  function superShape(sa, sb, n = N, seg = 160) { const sh = new T.Shape(); for (let i = 0; i <= seg; i++) { const [x, z] = edge(i / seg * Math.PI * 2, sa, sb, n); if (i === 0) sh.moveTo(x, -z); else sh.lineTo(x, -z); } return sh; }

  // ---------- materials ----------
  const clip = new T.Plane(new T.Vector3(0, -1, 0), 1000);
  const clipped = m => { m.clippingPlanes = [clip]; m.clipShadows = true; return m; };
  const paving = tex(512, 512, (g, w) => {
    g.fillStyle = '#d8d0c1'; g.fillRect(0, 0, w, w);
    const n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const l = 78 + rnd() * 8; g.fillStyle = `hsl(36,14%,${l}%)`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); }
    g.strokeStyle = 'rgba(120,105,85,.35)'; g.lineWidth = 3;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, w); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
  }, { repeat: [.25, .25] });
  const road = tex(256, 512, (g, w, h) => {
    g.fillStyle = '#4a4d50'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.fillStyle = '#e9e4d8'; g.fillRect(6, 0, 5, h); g.fillRect(w - 11, 0, 5, h);
    g.fillStyle = '#d9b44a'; g.fillRect(w / 2 - 4, 0, 3, h); g.fillRect(w / 2 + 2, 0, 3, h);
    g.fillStyle = '#e9e4d8'; for (let y = 0; y < h; y += 128) { g.fillRect(w / 4 - 2, y, 4, 64); g.fillRect(3 * w / 4 - 2, y, 4, 64); }
  }, { repeat: [1, 1] });
  road.repeat.set(1, 300 / 32);
  const waterNormal = (() => {
    const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'); const img = g.createImageData(S, S); const d = img.data;
    const hgt = (x, y) => Math.sin(x * .19 + Math.sin(y * .05) * 2) * .5 + Math.sin(y * .23 + x * .07) * .4 + Math.sin((x + y) * .11) * .3;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1); const nx = -dx, ny = -dy, nz = 2; const l = Math.hypot(nx, ny, nz); const i = (y * S + x) * 4;
      d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (nz / l * .5 + .5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(30, 15); return t;
  })();
  const grille = tex(128, 128, (g, w) => { g.fillStyle = '#9aa3a3'; g.fillRect(0, 0, w, w); g.fillStyle = '#5b6363'; for (let y = 6; y < w; y += 10) g.fillRect(6, y, w - 12, 4); });
  const signTex = tex(2048, 380, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#355f4d'); gr.addColorStop(1, '#22443a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(232,196,120,.8)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
    const font = '"Sora","Inter","Helvetica Neue",Arial,sans-serif';
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = `700 230px ${font}`; g.fillStyle = '#e9c47a'; const xw = g.measureText('X').width;
    g.font = `700 170px ${font}`; const bw = g.measureText('BOWLING').width;
    const gap = 60, total = xw + gap + bw * 1.08, x0 = w / 2 - total / 2;
    g.font = `700 230px ${font}`; g.fillText('X', x0 + xw / 2, h / 2 + 8);
    g.font = `700 170px ${font}`; g.fillStyle = '#fbf6ec'; if ('letterSpacing' in g) g.letterSpacing = '14px'; g.fillText('BOWLING', x0 + xw + gap + bw * .54, h / 2 + 8);
  });
  const stripeTex = tex(64, 512, (g, w, h) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(0, h * (1 - .70), w, h * .022); g.fillRect(0, h * (1 - .665), w, h * .022); });

  const M = {
    membrane: clipped(new T.MeshPhysicalMaterial({ color: 0xf6f1e8, roughness: .55, metalness: 0, clearcoat: .35, clearcoatRoughness: .5, sheen: .5, sheenColor: new T.Color(0xffffff), side: T.DoubleSide, transparent: true, opacity: 1 })),
    net: clipped(new T.LineBasicMaterial({ color: 0x8a8172, transparent: true, opacity: .55 })),
    slab: new T.MeshStandardMaterial({ color: 0xcfc7b8, roughness: .85 }),
    plaza: new T.MeshStandardMaterial({ map: paving, roughness: .88 }),
    ground: new T.MeshStandardMaterial({ color: 0xd9cfb6, roughness: 1 }),
    grass: new T.MeshStandardMaterial({ color: 0x8aa165, roughness: 1 }),
    road: new T.MeshStandardMaterial({ map: road, roughness: .92 }),
    curb: new T.MeshStandardMaterial({ color: 0xe8e2d6, roughness: .8 }),
    water: new T.MeshStandardMaterial({ color: 0x2f7078, roughness: .1, metalness: .2, normalMap: waterNormal, normalScale: new T.Vector2(.35, .35) }),
    bronze: clipped(new T.MeshStandardMaterial({ color: 0x9c6b3a, metalness: .85, roughness: .32 })),
    darkBronze: clipped(new T.MeshStandardMaterial({ color: 0x4a3524, metalness: .7, roughness: .4 })),
    wood: clipped(new T.MeshStandardMaterial({ color: 0xa0693b, roughness: .55 })),
    glass: clipped(new T.MeshPhysicalMaterial({ color: 0xa9c4c2, roughness: .04, metalness: .1, transparent: true, opacity: .32, envMapIntensity: 1.6, side: T.DoubleSide, depthWrite: false })),
    glow: clipped(new T.MeshBasicMaterial({ color: 0xffc06a, transparent: true, opacity: .35 })),
    led: clipped(new T.MeshBasicMaterial({ color: 0xffd28a })),
    sign: clipped(new T.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: .05, roughness: .45, transparent: true })),
    pin: clipped(new T.MeshPhysicalMaterial({ map: stripeTex, roughness: .18, clearcoat: 1, clearcoatRoughness: .1 })),
    ball: clipped(new T.MeshStandardMaterial({ color: 0xc89a3e, metalness: 1, roughness: .2 })),
    hole: clipped(new T.MeshBasicMaterial({ color: 0x2a1d0e })),
    plant: new T.MeshStandardMaterial({ color: 0xb9c0bf, roughness: .5, metalness: .4, map: grille }),
    plantDark: new T.MeshStandardMaterial({ color: 0x59605f, roughness: .6, metalness: .3 }),
    trunk: new T.MeshStandardMaterial({ color: 0x8a6a4a, roughness: .9 }),
    frond: new T.MeshStandardMaterial({ color: 0x4f7a3b, roughness: .75, side: T.DoubleSide }),
    shrub: new T.MeshStandardMaterial({ color: 0x5f8546, roughness: .9 }),
    canvas: new T.MeshStandardMaterial({ color: 0xf4ede0, roughness: .8, side: T.DoubleSide }),
    lampHead: new T.MeshBasicMaterial({ color: 0xbfb9ad }),
    floor: new T.MeshStandardMaterial({ color: 0x5b412e, roughness: .6 }),
    carpet: new T.MeshStandardMaterial({ color: 0x2b3c3a, roughness: .95 }),
    lane: new T.MeshPhysicalMaterial({ color: 0xdcbc8c, roughness: .25, clearcoat: .8, clearcoatRoughness: .2 }),
    gutter: new T.MeshStandardMaterial({ color: 0x23272a, roughness: .5 }),
    ret: new T.MeshStandardMaterial({ color: 0x2e4b40, roughness: .5, metalness: .2 }),
    pinW: new T.MeshStandardMaterial({ color: 0xfaf7f1, roughness: .3 }),
    mask: new T.MeshStandardMaterial({ color: 0x1d2a33, roughness: .5, emissive: 0x3a6f8f, emissiveIntensity: .35 }),
    screen: new T.MeshBasicMaterial({ color: 0x7fc8ff }),
    sofa: new T.MeshStandardMaterial({ color: 0x6b6f45, roughness: .85 }),
    table: new T.MeshStandardMaterial({ color: 0x8c5e36, roughness: .5 }),
    felt: new T.MeshStandardMaterial({ color: 0x1f6b4d, roughness: .9 }),
    cab: new T.MeshStandardMaterial({ color: 0x2b2f3a, roughness: .5 }),
    counter: new T.MeshStandardMaterial({ color: 0x3a2b22, roughness: .4, metalness: .1 }),
    wall: new T.MeshStandardMaterial({ color: 0xece5d8, roughness: .9 }),
  };
  const glowMats = [];
  const screens = [0x7fc8ff, 0xff8fb1, 0x9ef0c4, 0xffd17f, 0xb59bff].map(c => { const m = new T.MeshBasicMaterial({ color: c }); glowMats.push(m); return m; });

  const root = new T.Group();
  const mesh = (geo, mat, parent = root, shadow = true) => { const m = new T.Mesh(geo, mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = root, shadow = true) => { const m = mesh(new T.BoxGeometry(w, h, d), mat, parent, shadow); m.position.set(x, y, z); return m; };

  // ---------- site ----------
  const site = new T.Group(); root.add(site);
  const ground = mesh(new T.PlaneGeometry(700, 335), M.ground, site, false); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, 132.5); ground.receiveShadow = true;
  const plaza = mesh(new T.ShapeGeometry(superShape(a + 17, b + 14.5, 4)), M.plaza, site, false); plaza.rotation.x = -Math.PI / 2; plaza.position.y = .01; plaza.receiveShadow = true;
  // lawn strips each side of the plaza
  for (const sx of [-1, 1]) { const l = mesh(new T.PlaneGeometry(40, 24), M.grass, site, false); l.rotation.x = -Math.PI / 2; l.position.set(sx * 68, .005, 4); l.receiveShadow = true; }
  // promenade and water
  box(700, .6, 5, M.curb, 0, -.2, -36.5, site, false).receiveShadow = true;
  const water = mesh(new T.PlaneGeometry(700, 320), M.water, site, false); water.rotation.x = -Math.PI / 2; water.position.set(0, -.55, -199); water.receiveShadow = true;
  // road
  box(700, .18, 2.2, M.curb, 0, .09, 32.2, site, false);
  const rd = mesh(new T.PlaneGeometry(16, 700), M.road, site, false); rd.rotation.x = -Math.PI / 2; rd.rotation.z = Math.PI / 2; rd.position.set(0, .02, 41.3); rd.receiveShadow = true;
  box(700, .18, 2.2, M.curb, 0, .09, 50.4, site, false);

  // palms
  const leafGeo = (() => {
    const g = new T.PlaneGeometry(1, 1, 2, 12); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i) + .5, L = 4.6;
      const w = Math.sin(Math.PI * Math.min(1, v * 1.08 + .02)) * 1.0 * (1 - v * .4);
      p.setXYZ(i, u * w, .9 * v - 2.2 * v * v - Math.abs(u) * w * .35, v * L);
    }
    g.computeVertexNormals(); return g;
  })();
  const palms = [];
  function palm(x, z, h = 8.5) {
    const g = new T.Group(); g.position.set(x, 0, z); site.add(g);
    const lean = (rnd() - .5) * .5, dir = rnd() * Math.PI * 2;
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new T.Vector3(Math.cos(dir) * lean * t * t * 2, t * h, Math.sin(dir) * lean * t * t * 2)); }
    const curve = new T.CatmullRomCurve3(pts);
    mesh(new T.TubeGeometry(curve, 16, .2, 7), M.trunk, g);
    const crown = new T.Group(); crown.position.copy(pts[8]); g.add(crown);
    const n = 10; for (let k = 0; k < n; k++) { const f = mesh(leafGeo, M.frond, crown); f.rotation.y = k / n * Math.PI * 2 + rnd() * .3; f.rotation.x = -.15 - rnd() * .25; }
    palms.push({ crown, ph: rnd() * 6 }); return g;
  }
  for (let i = 0; i < 7; i++) { palm(-38 + i * 12.6, 26.5, 7.5 + rnd() * 2); }
  for (let i = 0; i < 9; i++) { palm(-60 + i * 15, -31.5, 7 + rnd() * 2.5); }
  for (const [x, z] of [[-40, 6], [-42, -8], [41, 9], [43, -6], [-48, 18], [49, 17]]) palm(x, z, 8 + rnd() * 1.5);
  // shrubs and planters along the front of the plaza
  const shrubGeo = new T.SphereGeometry(1, 14, 10);
  for (let x = -40; x <= 40; x += 5) { if (Math.abs(x) < 12) continue; const p = box(3.2, .55, 1.4, M.curb, x, .28, 23.5, site); p.castShadow = false; for (let k = 0; k < 3; k++) { const s = mesh(shrubGeo, M.shrub, site); s.scale.set(.6 + rnd() * .3, .45 + rnd() * .2, .55); s.position.set(x - 1 + k, .75, 23.5); } }
  // cafe umbrellas
  const umbGeo = new T.ConeGeometry(1.7, .7, 18, 1, true);
  for (const [x, z] of [[-14, 17.5], [-18.5, 19], [-23, 17], [14, 17.5], [18.5, 19], [23, 17]]) {
    const u = new T.Group(); u.position.set(x, 0, z); site.add(u);
    mesh(new T.CylinderGeometry(.05, .05, 2.6, 6), M.darkBronze, u).position.y = 1.3;
    mesh(umbGeo, M.canvas, u).position.y = 2.65;
    mesh(new T.CylinderGeometry(.55, .55, .06, 18), M.table, u).position.y = .75;
    mesh(new T.CylinderGeometry(.06, .06, .75, 6), M.darkBronze, u).position.y = .37;
  }
  // street lamps
  const lamps = [];
  for (let x = -72; x <= 72; x += 18) {
    const g = new T.Group(); g.position.set(x, 0, 30.6); site.add(g);
    mesh(new T.CylinderGeometry(.08, .12, 6, 8), M.plantDark, g).position.y = 3;
    const head = mesh(new T.BoxGeometry(1.1, .18, .4), M.lampHead, g); head.position.set(0, 6, .4); lamps.push(head);
  }
  // cars
  const cars = [];
  const carCols = [0xe9e6df, 0x2d3436, 0x8a9ba8, 0xb33a2f, 0xd8d2c2, 0x41566b, 0x1f1f22, 0xcfc9bd];
  const carGlass = new T.MeshStandardMaterial({ color: 0x1b2328, roughness: .1, metalness: .6 });
  const headMat = new T.MeshBasicMaterial({ color: 0xfff2cc }), tailMat = new T.MeshBasicMaterial({ color: 0x8a1d12 });
  glowMats.push(headMat, tailMat);
  carCols.forEach((c, i) => {
    const g = new T.Group(); site.add(g);
    const body = new T.MeshStandardMaterial({ color: c, metalness: .55, roughness: .35 });
    box(4.4, .8, 1.85, body, 0, .65, 0, g); box(2.4, .62, 1.6, carGlass, -.2, 1.35, 0, g);
    box(.06, .18, 1.5, headMat, 2.22, .7, 0, g, false); box(.06, .18, 1.5, tailMat, -2.22, .75, 0, g, false);
    const lane = [37.5, 39.5, 43.2, 45.2][i % 4], dirn = i % 4 < 2 ? 1 : -1;
    g.position.set(-150 + i * 41, 0, lane); g.rotation.y = dirn > 0 ? 0 : Math.PI;
    cars.push({ g, dirn, speed: 9 + rnd() * 5 });
  });

  // ---------- building ----------
  const building = new T.Group(); root.add(building);
  // foundation slab
  const slabGeo = new T.ExtrudeGeometry(superShape(a + .9, b + .9), { depth: SLAB, bevelEnabled: false, curveSegments: 4 }); slabGeo.rotateX(-Math.PI / 2);
  const slab = mesh(slabGeo, M.slab, building);
  const upper = new T.Group(); upper.position.y = SLAB; building.add(upper);

  // membrane
  const membraneGroup = new T.Group(); upper.add(membraneGroup);
  const domeGeo = (() => {
    const R = 48, S = 200, pos = [], uv = [], idx = [];
    for (let i = 0; i <= R; i++) { const s = Math.pow(i / R, .9); const y = i === R ? 0 : hf(s); for (let j = 0; j <= S; j++) { const [ex, ez] = edge(j / S * Math.PI * 2); pos.push(ex * s, y, ez * s); uv.push(j / S, 1 - s); } }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const p = i * (S + 1) + j, q = p + S + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const membrane = mesh(domeGeo, M.membrane, membraneGroup);
  // cable net
  const netGeo = (() => {
    const segs = [];
    for (const ang of [.52, -.52]) {
      const dx = Math.cos(ang), dz = Math.sin(ang), nx = -dz, nz = dx;
      for (let c = -40; c <= 40; c += 2.35) {
        let prev = null;
        for (let t = -40; t <= 40; t += .5) {
          const x = nx * c + dx * t, z = nz * c + dz * t; const s = sr(x, z);
          if (s < .993) { const n = normalAt(x, z); const y = hf(s); const p = [x + n.x * .07, y + n.y * .07, z + n.z * .07]; if (prev) segs.push(...prev, ...p); prev = p; } else prev = null;
        }
      }
    }
    for (const s of [.993, .62]) { let prev = null; for (let j = 0; j <= 240; j++) { const [ex, ez] = edge(j / 240 * Math.PI * 2); const p = [ex * s, hf(s) + .07, ez * s]; if (prev) segs.push(...prev, ...p); prev = p; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(segs, 3)); return g;
  })();
  const net = new T.LineSegments(netGeo, M.net); membraneGroup.add(net);
  const netCount = netGeo.attributes.position.count;

  // sign band conforming to the dome
  const signGeo = (() => {
    const X = 10, z0 = 3.6, z1 = 7.2, nx = 64, nz = 12, pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -X + 2 * X * i / nx, z = z0 + (z1 - z0) * j / nz; const n = normalAt(x, z), y = hxz(x, z); pos.push(x + n.x * .12, y + n.y * .12, z + n.z * .12); uv.push(i / nx, 1 - j / nz); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const sign = mesh(signGeo, M.sign, membraneGroup, false);

  // entrance: arched bronze portal with timber fins and a glass wall
  const facade = new T.Group(); upper.add(facade);
  const W = 9, AH = 6.4, D0 = 7.6, D1 = 14.4;
  const ring = new T.Shape(); ring.moveTo(-(W + .8), 0); ring.absellipse(0, 0, W + .8, AH + .7, Math.PI, 0, true); ring.absellipse(0, 0, W, AH, 0, Math.PI, false);
  const archGeo = new T.ExtrudeGeometry(ring, { depth: D1 - D0, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 2, curveSegments: 48 });
  const arch = mesh(archGeo, M.bronze, facade); arch.position.z = D0;
  for (let k = 0; k <= 44; k++) { const th = Math.PI * k / 44; const fx = Math.cos(th) * (W + .4), fy = Math.sin(th) * (AH + .35); const f = box(.14, 1.25, .7, M.wood, fx, fy, D1 + .35, facade); f.rotation.z = Math.atan2(fy / (AH + .35) / (AH + .35), fx / (W + .4) / (W + .4)) - Math.PI / 2; }
  const half = new T.Shape(); half.moveTo(-W, 0); half.absellipse(0, 0, W, AH, Math.PI, 0, true); half.lineTo(-W, 0);
  const glassGeo = new T.ShapeGeometry(half, 48);
  const glow = mesh(glassGeo, M.glow, facade, false); glow.position.z = D1 - 1.6;
  const glass = mesh(glassGeo, M.glass, facade, false); glass.position.z = D1 - .15; glass.renderOrder = 2;
  for (let x = -8; x <= 8.01; x += 1.6) { const hh = AH * Math.sqrt(Math.max(0, 1 - (x / W) ** 2)); box(.09, hh, .14, M.darkBronze, x, hh / 2, D1 - .1, facade); }
  for (const y of [2.9, 4.9]) { const ww = 2 * W * Math.sqrt(1 - (y / AH) ** 2); box(ww, .09, .14, M.darkBronze, 0, y, D1 - .1, facade); }
  const ledPts = []; for (let k = 0; k <= 64; k++) { const th = Math.PI * k / 64; ledPts.push(new T.Vector3(Math.cos(th) * (W + .06), Math.sin(th) * (AH + .06), D1 + .05)); }
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ledPts), 96, .07, 6), M.led, facade, false);
  const door = new T.Group(); door.position.set(0, 0, D1 + .9); facade.add(door);
  mesh(new T.CylinderGeometry(1.35, 1.35, 2.7, 32, 1, true), M.glass, door, false).position.y = 1.35;
  mesh(new T.CylinderGeometry(1.45, 1.45, .25, 32), M.darkBronze, door).position.y = 2.82;
  const leaves = new T.Group(); door.add(leaves);
  for (let k = 0; k < 4; k++) { const l = box(2.5, 2.55, .05, M.glass, 0, 1.3, 0, leaves, false); l.rotation.y = k * Math.PI / 4; }

  // topper: bowling pin and golden ball
  const topper = new T.Group(); upper.add(topper);
  const pinProfile = [[0, 0], [.15, 0], [.2, .06], [.27, .22], [.28, .32], [.24, .45], [.16, .58], [.115, .65], [.11, .7], [.135, .79], [.15, .86], [.13, .94], [.07, .985], [0, 1]].map(([r, y]) => new T.Vector2(r, y));
  const pinGeo = new T.LatheGeometry(pinProfile, 40);
  const bigPin = mesh(pinGeo, M.pin, topper); bigPin.scale.set(4.4, 5.4, 4.4); bigPin.position.set(-3.2, H - .45, -1.2);
  const ballR = 1.75;
  const ball = mesh(new T.SphereGeometry(ballR, 48, 32), M.ball, topper); ball.position.set(.9, H - .3 + ballR * .82, .3);
  for (const [u, v] of [[.38, .25], [.62, .3], [.5, .5]]) { const h = mesh(new T.CircleGeometry(.2, 18), M.hole, ball, false); const th = (u - .5) * 1.3, ph = .35 + v * .5; h.position.set(Math.sin(th) * Math.cos(ph) * (ballR + .01), Math.sin(ph) * (ballR + .01), Math.cos(th) * Math.cos(ph) * (ballR + .01)); h.lookAt(h.position.clone().multiplyScalar(2)); }
  const topperBase = { pin: bigPin.position.y, ball: ball.position.y };

  // mechanical plant behind the dome
  const plant = new T.Group(); building.add(plant);
  for (const x of [8, 13]) { box(4, 2.3, 2.2, M.plant, x, 1.15, -15.8, plant); for (const dx of [-1, 1]) mesh(new T.CylinderGeometry(.7, .7, .2, 24), M.plantDark, plant).position.set(x + dx, 2.4, -15.8); }
  box(3.6, 2, 1.8, M.plantDark, 19, 1, -15.6, plant);
  for (const x of [8, 13]) { const d = mesh(new T.CylinderGeometry(.45, .45, 3.2, 16), M.plant, plant); d.rotation.x = Math.PI / 2; d.position.set(x, 1.3, -13.4); }

  // ---------- interior fit-out ----------
  const interior = new T.Group(); interior.position.y = SLAB; building.add(interior);
  const fl = mesh(new T.ShapeGeometry(superShape(a - .35, b - .35)), M.floor, interior, false); fl.rotation.x = -Math.PI / 2; fl.position.y = .015; fl.receiveShadow = true;
  const cp = mesh(new T.PlaneGeometry(6.5, 19), M.carpet, interior, false); cp.rotation.x = -Math.PI / 2; cp.position.set(-1, .03, 0); cp.receiveShadow = true;
  // twelve lanes
  const laneLen = 20.2, laneX = -24.2 + laneLen / 2;
  const laneZ = []; { let z = -9.1; for (let p = 0; p < 6; p++) { for (let k = 0; k < 2; k++) { laneZ.push(z + .675); z += 1.35; } z += .35; } }
  const inst = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = true; m.receiveShadow = true; interior.add(m); return m; };
  const dummy = new T.Object3D();
  const lanesM = inst(new T.BoxGeometry(laneLen, .08, .96), M.lane, 12), gutM = inst(new T.BoxGeometry(laneLen, .05, .2), M.gutter, 24);
  laneZ.forEach((z, i) => { dummy.position.set(laneX, .06, z); dummy.updateMatrix(); lanesM.setMatrixAt(i, dummy.matrix); for (const s of [-1, 1]) { dummy.position.set(laneX, .04, z + s * .58); dummy.updateMatrix(); gutM.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), dummy.matrix); } });
  const retM = inst(new T.BoxGeometry(2.4, .55, .3), M.ret, 6);
  for (let p = 0; p < 6; p++) { dummy.position.set(-5.4, .3, (laneZ[p * 2] + laneZ[p * 2 + 1]) / 2); dummy.updateMatrix(); retM.setMatrixAt(p, dummy.matrix); }
  const smallPin = pinGeo.clone(); smallPin.scale(.32, .38, .32);
  const pinsM = inst(smallPin, M.pinW, 120); let pi = 0;
  laneZ.forEach(z => { for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) { dummy.position.set(-23.4 - r * .26, .1, z + (k - r / 2) * .3); dummy.updateMatrix(); pinsM.setMatrixAt(pi++, dummy.matrix); } });
  for (let p = 0; p < 6; p++) { const z = (laneZ[p * 2] + laneZ[p * 2 + 1]) / 2; box(.5, 1.1, 2.7, M.mask, -24.9, 1.55, z, interior); box(.06, .55, .9, screens[p % 5], -3.6, 2.25, z, interior, false); }
  // lounge sofas
  const sofaGeo = new T.TorusGeometry(1.25, .32, 8, 24, Math.PI);
  for (let k = 0; k < 5; k++) { const s = mesh(sofaGeo, M.sofa, interior); s.rotation.x = -Math.PI / 2; s.rotation.z = Math.PI / 2; s.position.set(-.4, .35, -7.6 + k * 3.8); mesh(new T.CylinderGeometry(.45, .45, .5, 18), M.table, interior).position.set(-1.2, .27, -7.6 + k * 3.8); }
  // reception
  mesh(new T.CylinderGeometry(1.7, 1.7, 1.05, 40, 1, true, 0, Math.PI * 1.5), M.counter, interior).position.set(0, .55, 9);
  // billiards
  for (const x of [5.5, 10, 14.5]) for (const z of [-1.8, 3.2]) { const tb = new T.Group(); tb.position.set(x, 0, z); interior.add(tb); box(2.7, .16, 1.5, M.felt, 0, .82, 0, tb); box(2.9, .12, 1.7, M.table, 0, .72, 0, tb); box(2.4, .6, 1.1, M.table, 0, .36, 0, tb); box(1.8, .06, .3, M.lampHead, 0, 2.25, 0, tb, false); }
  // gaming rooms along the back
  for (let k = 0; k < 4; k++) { const x = 3.6 + k * 2.6; box(.12, 2.3, 2.6, M.wall, x - 1.3, 1.15, -8.4, interior); box(1.5, .85, .06, screens[k % 5], x, 1.25, -9.55, interior, false); mesh(sofaGeo, M.sofa, interior).position.set(x, .3, -7.6); }
  box(.12, 2.3, 2.6, M.wall, 3.6 + 4 * 2.6 - 1.3, 1.15, -8.4, interior);
  // gaming PCs and simulators
  for (let k = 0; k < 8; k++) { const x = 15.4 + k * 1.05; box(.9, .08, .6, M.table, x, .75, -9, interior); box(.7, .42, .04, screens[(k + 2) % 5], x, 1.12, -9.25, interior, false); }
  for (let k = 0; k < 4; k++) { const x = 16 + k * 2.3; box(.8, .7, 1.6, M.cab, x, .35, -5.2, interior); box(1.4, .8, .06, screens[(k + 1) % 5], x, 1.2, -6.1, interior, false); }
  // arcade cabinets
  for (let k = 0; k < 6; k++) { const x = 18.6 + (k % 3) * 1.6, z = 1 + Math.floor(k / 3) * 2.4; box(.8, 1.8, .8, M.cab, x, .9, z, interior); box(.62, .5, .04, screens[k % 5], x, 1.35, z + .42, interior, false); }
  // cafe
  box(6.5, 1.05, .8, M.counter, 20.5, .53, 8.4, interior); box(6.5, 1.4, .3, M.wall, 20.5, 1.6, 9.9, interior); box(6, .08, .25, M.led, 20.5, 2.25, 9.7, interior, false);
  for (let k = 0; k < 3; k++) for (const z of [5.6, 3.8]) { mesh(new T.CylinderGeometry(.42, .42, .05, 18), M.table, interior).position.set(9 + k * 3, .75, z + 3); mesh(new T.CylinderGeometry(.05, .05, .75, 6), M.cab, interior).position.set(9 + k * 3, .37, z + 3); }
  const interiorLights = [];
  for (const [x, z] of [[-14, 0], [2, 0], [15, 2]]) { const l = new T.PointLight(0xffb469, 0, 34, 1.6); l.position.set(x, 3, z); interior.add(l); interiorLights.push(l); }

  // ---------- state ----------
  const state = { build: null, cut: 1000, cutTarget: 1000, dusk: 0, duskTarget: 0 };
  function setCutaway(on) { state.cutTarget = on ? 2.9 : 1000; }
  function setDusk(on) { state.duskTarget = on ? 1 : 0; }
  const stages = [
    [0, .12, 'Prepare the site and foundation'],
    [.12, .2, 'Anchor the structure and set the plant'],
    [.2, .45, 'Inflate the membrane'],
    [.45, .66, 'Tension the cable net and build the entrance'],
    [.66, .78, 'Install the signage'],
    [.78, .94, 'Fit out lanes, games and café'],
    [.94, 1.0001, 'Open for guests'],
  ];
  function stageOf(p) { for (let i = 0; i < stages.length; i++) if (p < stages[i][1]) return i; return stages.length - 1; }
  function applyBuild(p) {
    const done = p === null; const k = (s, e) => done ? 1 : clamp((p - s) / (e - s), 0, 1);
    slab.position.y = -.5 * (1 - ease(k(0, .1)));
    upper.position.y = SLAB + slab.position.y;
    interior.position.y = SLAB + slab.position.y;
    plant.visible = done || p > .12; plant.scale.setScalar(Math.max(.001, easeBack(k(.12, .2))));
    const inf = k(.2, .45); membraneGroup.visible = done || p > .2;
    membraneGroup.scale.set(.97 + .03 * inf, Math.max(.015, easeBack(inf)), .97 + .03 * inf);
    const nd = k(.42, .6); netGeo.setDrawRange(0, done ? netCount : Math.floor(nd * netCount / 2) * 2);
    facade.visible = done || p > .5; facade.scale.set(1, Math.max(.001, easeOut(k(.5, .64))), 1);
    M.sign.opacity = k(.62, .7);
    topper.visible = done || p > .66;
    const dp = k(.66, .78); bigPin.position.y = topperBase.pin + (1 - bounce(clamp(dp * 1.2, 0, 1))) * 14; ball.position.y = topperBase.ball + (1 - bounce(clamp(dp * 1.2 - .2, 0, 1))) * 14;
    interior.visible = done || p > .78;
    const fit = k(.78, .88); interior.scale.set(1, Math.max(.001, easeOut(fit)), 1);
    if (!done) { const down = ease(k(.77, .82)), up = ease(k(.92, .98)); state.buildCut = down > 0 && up < 1 ? lerp(30, 2.9, down) + (1000 - 2.9) * up * up : null; }
    else state.buildCut = null;
    state.buildDusk = done ? null : (p > .94 ? ease(k(.94, 1)) * .7 : 0);
  }

  const cDay = { sun: new T.Color(0xfff0d8), hemiS: new T.Color(0xe3edf5), hemiG: new T.Color(0xcab796), top: new T.Color(0x6fa3cf), mid: new T.Color(0xdbe7ef), bot: new T.Color(0xd8ccb2), fog: new T.Color(0xdde6ea) };
  const cDusk = { sun: new T.Color(0xff9a5c), hemiS: new T.Color(0x6d6f9a), hemiG: new T.Color(0x7a5a46), top: new T.Color(0x2a3466), mid: new T.Color(0xf0a26b), bot: new T.Color(0x3c3640), fog: new T.Color(0xb98a78) };
  const tmp = new T.Color();
  const lights = {
    hemi: new T.HemisphereLight(0xe3edf5, 0xcab796, .9),
    sun: new T.DirectionalLight(0xfff0d8, 3),
  };
  lights.sun.castShadow = true; lights.sun.shadow.mapSize.set(2048, 2048);
  Object.assign(lights.sun.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 10, far: 220 });
  lights.sun.shadow.bias = -.0004; lights.sun.shadow.normalBias = .03;
  root.add(lights.hemi, lights.sun, lights.sun.target);
  const sky = new T.Mesh(new T.SphereGeometry(460, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: cDay.top.clone() }, mid: { value: cDay.mid.clone() }, bot: { value: cDay.bot.clone() }, sunDir: { value: new T.Vector3(.5, .6, .4).normalize() }, sunCol: { value: new T.Color(0xfff3dc) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP; void main(){ vec3 d = normalize(vP); float h = d.y; vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(mid, bot, pow(clamp(-h,0.0,1.0), 0.35)); float s = max(dot(d, sunDir), 0.0); c += sunCol * (pow(s, 64.0) * 0.6 + pow(s, 6.0) * 0.18); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  sky.renderOrder = -1; root.add(sky);
  const fog = new T.Fog(cDay.fog.getHex(), 140, 460);

  function applyLight(k) {
    const sunDay = new T.Vector3(45, 70, 35), sunDusk = new T.Vector3(-70, 16, 40);
    lights.sun.position.lerpVectors(sunDay, sunDusk, k); lights.sun.target.position.set(0, 0, 0);
    lights.sun.color.copy(cDay.sun).lerp(cDusk.sun, k); lights.sun.intensity = lerp(3.1, 1.25, k);
    lights.hemi.color.copy(cDay.hemiS).lerp(cDusk.hemiS, k); lights.hemi.groundColor.copy(cDay.hemiG).lerp(cDusk.hemiG, k); lights.hemi.intensity = lerp(.95, .45, k);
    const u = sky.material.uniforms; u.top.value.copy(cDay.top).lerp(cDusk.top, k); u.mid.value.copy(cDay.mid).lerp(cDusk.mid, k); u.bot.value.copy(cDay.bot).lerp(cDusk.bot, k);
    u.sunDir.value.copy(lights.sun.position).normalize(); u.sunCol.value.set(0xfff3dc).lerp(tmp.set(0xffb27a), k);
    fog.color.copy(cDay.fog).lerp(cDusk.fog, k);
    const g = .35 + .65 * k;
    M.glow.opacity = lerp(.28, .9, k); M.led.color.setRGB(1, .82, .54).multiplyScalar(lerp(.75, 1.6, k));
    M.sign.emissiveIntensity = lerp(.05, .75, k);
    M.lampHead.color.set(0xbfb9ad).lerp(tmp.set(0xffe2a8), k).multiplyScalar(lerp(1, 1.8, k));
    headMat.color.set(0xfff2cc).multiplyScalar(lerp(.8, 2.2, k)); tailMat.color.set(0x8a1d12).lerp(tmp.set(0xff3b26), k);
    M.mask.emissiveIntensity = lerp(.35, 1.2, k);
    interiorLights.forEach(l => { l.intensity = lerp(60, 220, k); });
    screens.forEach(m => m.color.multiplyScalar(1));
    return g;
  }

  // ---------- views ----------
  const views = {
    street: { yaw: .42, pitch: .2, dist: 82, target: [0, 4, 4] },
    aerial: { yaw: .8, pitch: .88, dist: 100, target: [0, 2, 0] },
    entrance: { yaw: .06, pitch: .1, dist: 40, target: [0, 4.5, 9] },
    inside: { yaw: .55, pitch: 1.0, dist: 64, target: [0, 0, 0], cut: true },
    waterfront: { yaw: 2.6, pitch: .3, dist: 90, target: [0, 4, 0] },
  };

  let time = 0;
  function update(dt) {
    time += dt;
    // smooth state
    state.dusk += (state.duskTarget - state.dusk) * Math.min(1, dt * 2.2);
    const cutGoal = state.buildCut != null ? state.buildCut : state.cutTarget;
    state.cut += (cutGoal - state.cut) * Math.min(1, dt * (cutGoal > 100 || state.cut > 100 ? 1.6 : 3));
    if (cutGoal > 100 && state.cut > 60) state.cut = Math.min(1000, state.cut * (1 + dt * 4));
    clip.constant = state.cut;
    const duskNow = state.buildDusk != null ? Math.max(state.dusk, state.buildDusk) : state.dusk;
    applyLight(duskNow);
    const cutMode = state.cut < 20;
    M.membrane.opacity = cutMode ? .9 : 1;
    interior.visible = interior.visible && true;
    if (state.build === null) interior.visible = cutMode || state.cut < 40;
    // life
    waterNormal.offset.x = time * .006; waterNormal.offset.y = time * .004;
    palms.forEach(p => { p.crown.rotation.z = Math.sin(time * .9 + p.ph) * .035; p.crown.rotation.x = Math.cos(time * .7 + p.ph) * .025; });
    cars.forEach(c => { c.g.position.x += c.dirn * c.speed * dt; if (c.g.position.x > 170) c.g.position.x = -170; if (c.g.position.x < -170) c.g.position.x = 170; });
    leaves.rotation.y += dt * .35;
    return { cutMode, dusk: duskNow };
  }
  function setBuild(p) { state.build = p; applyBuild(p); }
  applyBuild(null); applyLight(0);

  return { root, fog, lights, views, stages, stageOf, update, setBuild, setCutaway, setDusk, state, footprint: { a, b, H } };
}

// A soft studio environment for reflections, made from a gradient room.
export function makeEnvironment(T, renderer) {
  const pm = new T.PMREMGenerator(renderer);
  const s = new T.Scene();
  const geo = new T.SphereGeometry(50, 32, 16);
  const mat = new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c = mix(vec3(0.55,0.5,0.44), vec3(1.0,0.98,0.95), smoothstep(-0.3,0.6,h)); c += vec3(1.2,1.1,0.95)*smoothstep(0.92,1.0,h); gl_FragColor=vec4(c,1.0);}' });
  s.add(new T.Mesh(geo, mat));
  const panel = new T.Mesh(new T.PlaneGeometry(30, 10), new T.MeshBasicMaterial({ color: 0xffffff }));
  panel.position.set(0, 20, -30); panel.lookAt(0, 0, 0); s.add(panel);
  const rt = pm.fromScene(s, .04); pm.dispose(); return rt.texture;
}
