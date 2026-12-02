// Campus material dictionary (hex values from docs/STORM_LANDING_1to1_DETAIL_SPEC.md, section 4).
// Light layers: 0 = sky + sun bounce, 1 = interior artificial light, 2 = exterior accent light.
import * as THREE from 'three';
import { pbr, dyn, emis, glass as glassMat, wall, wood, planks, tiles, concrete, lacquer, metal, hex, rep, V2, weaveN, brushedN, canvasTex, makeCanvas } from '../eng/mat.js';
import { dynPatch } from '../eng/gi.js';

export const EMITTERS = [];      // { mat, base, layer } — main.js scales these with the light layers
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** Light-emitting surface. L = radiance thrown into the bake, show = what the eye sees (kept lower so it doesn't clip). */
export function lamp(color, L, layer = 1, show = Math.min(L, 2.6), opts = {}) {
  const c = new THREE.Color(color), m = emis(c, show, { bake: { emit: [c.r * L, c.g * L, c.b * L], layer, albedo: [0, 0, 0] }, side: opts.side });
  m.userData.noShadow = true; m.userData.noCollide = !!opts.noCollide;
  EMITTERS.push({ mat: m, base: m.color.clone(), layer, floor: opts.floor }); return m;
}
const flat = (h, rough = 0.6, metalness = 0, extra = {}) => pbr({ color: hex(h), roughness: rough, metalness, ...extra.p }, extra.x || {});

// ---- small procedural textures -------------------------------------------------------------------------------------
function seamTex() {              // standing-seam roof: a rib every 0.4 m (tile = 0.4 m across the slope)
  const N = 64, c = makeCanvas(N, 8), g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, N, 8);
  g.fillStyle = 'rgb(60,128,235)'; g.fillRect(0, 0, 3, 8); g.fillStyle = 'rgb(196,128,235)'; g.fillRect(3, 0, 3, 8);
  return canvasTex(c, {});
}
function perfTex() {              // star-perforated aluminium, one tile = one 1.2 x 2.4 m panel
  const W = 256, H = 512, c = makeCanvas(W, H), g = c.getContext('2d'); g.fillStyle = '#eef0ec'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#c9cdc8'; g.lineWidth = 3; g.strokeRect(1, 1, W - 2, H - 2);
  for (let j = 0; j < 20; j++) for (let i = 0; i < 10; i++) {
    const x = (i + 0.5) * (W / 10), y = (j + 0.5) * (H / 20), k = Math.max(0.15, Math.abs(Math.sin(j * 0.33 + i * 0.21))), r = 3 + 6 * k;
    g.fillStyle = `rgba(70,78,84,${0.55 + 0.4 * k})`; g.beginPath();
    for (let q = 0; q < 8; q++) { const a = (q * Math.PI) / 4, rr = q % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  const t = canvasTex(c, { srgb: true }); t.repeat.set(1 / 1.2, 1 / 2.4); return t;
}
function triPerfTex() {           // v8: orange aluminium with rows of small triangular perforations (the entrance canopy), one tile = one 1.2 m panel
  const N = 256, c = makeCanvas(N, N), g = c.getContext('2d'); g.fillStyle = '#e0562a'; g.fillRect(0, 0, N, N);
  g.strokeStyle = '#b8431d'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, N - 3, N - 3);
  const n = 14, s = N / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dens = 0.55 + 0.45 * Math.sin(i * 0.9 + j * 0.37) * Math.cos(j * 0.61 - i * 0.2), r = s * (0.14 + 0.2 * Math.max(0, dens)), x = (i + 0.5) * s, y = (j + 0.5) * s, up = (i + j) % 2 ? 1 : -1;
    g.fillStyle = 'rgba(255,238,220,0.9)'; g.beginPath(); g.moveTo(x - r, y + up * r * 0.6); g.lineTo(x + r, y + up * r * 0.6); g.lineTo(x, y - up * r * 0.95); g.closePath(); g.fill(); }
  const t = canvasTex(c, { srgb: true }); t.repeat.set(1 / 1.2, 1 / 1.2); return t;
}
function gridTex(bg, line, n = 8, lw = 3, N = 256) {
  const c = makeCanvas(N, N), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, N, N); g.strokeStyle = line; g.lineWidth = lw;
  for (let i = 0; i <= n; i++) { const p = (i * N) / n; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, N); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(N, p); g.stroke(); }
  return canvasTex(c, { srgb: true });
}
function slatN(n = 16) {          // vertical slats (acoustic panels), tile 1 m
  const N = 256, c = makeCanvas(N, 4), g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, N, 4);
  for (let i = 0; i < n; i++) { const x = (i * N) / n; g.fillStyle = 'rgb(40,128,225)'; g.fillRect(x, 0, 2, 4); g.fillStyle = 'rgb(215,128,225)'; g.fillRect(x + 2, 0, 2, 4); }
  return canvasTex(c, {});
}
/** Text on a transparent or solid plate -> texture. */
export function textTex(text, { w = 1024, h = 256, font = '700 180px "Helvetica Neue", "PingFang SC", Arial, sans-serif', color = '#fff', bg = null, spacing = 0, align = 'center', draw = null } = {}) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.font = font; g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = align;
  if (spacing && 'letterSpacing' in g) g.letterSpacing = spacing + 'px';
  if (draw) draw(g, w, h); else g.fillText(text, align === 'center' ? w / 2 : 20, h / 2 + 6);
  return canvasTex(c, { srgb: true, wrap: false });
}
/** A sign: unlit-ish plate that glows a little (lit letters) or a matt printed plate. */
export function sign(text, o = {}) {
  const t = textTex(text, o);
  if (o.glow) { const m = new THREE.MeshBasicMaterial({ map: t, transparent: !o.bg, toneMapped: false, color: new THREE.Color(o.glow, o.glow, o.glow), side: THREE.DoubleSide, alphaTest: o.bg ? 0 : 0.05 }); m.userData.bake = { ignore: true }; m.userData.noShadow = true; m.userData.noCollide = true; if (o.layer !== undefined) EMITTERS.push({ mat: m, base: m.color.clone(), layer: o.layer, floor: o.floor ?? 0.35 }); return m; }
  const m = pbr({ map: t, roughness: 0.7, transparent: !o.bg, alphaTest: o.bg ? 0 : 0.4, side: THREE.DoubleSide }, { bake: { ignore: true } }); m.userData.noShadow = true; m.userData.noCollide = true; return m;
}

let _M = null;
export function mats() {
  if (_M) return _M;
  const M = {};
  // ---- exterior
  M.orange = flat('#D94E1F', 0.45, 0.12);
  M.orangeFin = flat('#D94E1F', 0.5, 0.1);
  M.orangePerf = pbr({ map: triPerfTex(), roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }, { bake: { albedo: lin('#D94E1F'), ignore: true } });   // v8 entrance canopy; v12: perforated, so it doesn't shade the bake (the 6# door under it is bright white in the 2023 tour 02:11)
  M.logo = lamp('#FFFFFF', 1.2, 2, 1.18, { noCollide: true, floor: 0.86 });                                                        // v8 the raised 影视飓风 letters (face-lit)
  M.corten = (() => { const m = concrete('corten', [0.50, 0.27, 0.19], { seed: 31, rough: 0.74, speck: 0.3 }); return m; })();
  M.brick = concrete('brick', [0.24, 0.25, 0.26], { seed: 37, rough: 0.8, speck: 0.4 });      // 3# charcoal
  M.charcoal = flat('#35383B', 0.78, 0.15);
  M.frameDark = flat('#24272A', 0.5, 0.4);
  M.roof = pbr({ color: hex('#3B4248'), roughness: 0.5, metalness: 0.5, normalMap: (() => { const t = seamTex(); t.repeat.set(1 / 0.42, 1); return t; })(), normalScale: V2(0.9) }, { bake: { albedo: lin('#3B4248') } });
  M.roofL = pbr({ color: hex('#8E9498'), roughness: 0.45, metalness: 0.45, normalMap: (() => { const t = seamTex(); t.repeat.set(1 / 0.42, 1); return t; })(), normalScale: V2(0.9) }, { bake: { albedo: lin('#8E9498') } });   // re-roofed halls (1#, 2#, 3#): light grey standing seam
  // v10 (as in the game, 结尾参考2 15:18–15:21): STORMBASE's own roof is dark standing-seam zinc, not the light grey of the
  // re-roofed halls. Swapped onto 6#'s roof mesh after it is built (b6.js), so the bake keys and vertex counts stay the same.
  // exportColor: valley2/tools/export-stormbase.mjs keeps handing the game the light sheet its roof shader recognises.
  M.zinc = pbr({ color: hex('#454C52'), roughness: 0.36, metalness: 0.62, normalMap: (() => { const t = seamTex(); t.repeat.set(1 / 0.42, 1); return t; })(), normalScale: V2(1.1) }, { bake: { albedo: lin('#454C52') } });
  M.zinc.userData.exportColor = M.roofL.color.clone();
  // v10: the roof-sign letters are white paint lit by the sun and the sky, not a light source. A real-light material (dyn), so
  // they sit outside the bake: main.js sets their sky ambient for each light (晨光 / 白昼 / 蓝调).
  M.signPaint = dyn({ color: hex('#EEEEEA'), roughness: 0.55, metalness: 0.05 }, { key: 'sign', amb: new THREE.Color(0.32, 0.36, 0.42) });   // amb: a plain daylit sky until a front end sets it
  M.bronze = flat('#79736B', 0.5, 0.3);
  M.stoneL = flat('#B9B4AB', 0.62, 0.05);                                // pale stone pilasters of the STORMBASE lawn front                                 // dark bronze-grey metal cladding / eaves of the old halls
  M.solar = pbr({ map: (() => { const t = gridTex('#1c2733', '#3c4d5e', 4, 2); t.repeat.set(1 / 2.0, 1 / 2.0); return t; })(), roughness: 0.22, metalness: 0.55 }, { bake: { albedo: [0.02, 0.03, 0.05] } });
  M.white = flat('#ECEEEB', 0.55, 0.05);
  M.whitePanel = pbr({ map: (() => { const t = gridTex('#ecefec', '#d2d6d2', 1, 3); t.repeat.set(1 / 1.2, 1 / 1.2); return t; })(), roughness: 0.5, metalness: 0.1 }, { bake: { albedo: lin('#E6E9E5') } });
  M.perf = pbr({ map: perfTex(), roughness: 0.42, metalness: 0.2 }, { bake: { albedo: lin('#D8DCD8') } });
  M.stone = concrete('stone', [0.80, 0.79, 0.76], { seed: 41, rough: 0.85, speck: 0.25 });
  M.stoneDark = concrete('stoneD', [0.20, 0.21, 0.22], { seed: 43, rough: 0.35, speck: 0.2 });
  M.asphalt = concrete('asphalt', [0.27, 0.28, 0.30], { seed: 47, rough: 0.9, speck: 0.6 });
  M.silver = metal([0.78, 0.81, 0.83], 0.3);
  M.curtain = pbr({ color: hex('#3E5F74'), roughness: 0.08, metalness: 0.75, envMapIntensity: 1.5 }, { bake: { albedo: [0.05, 0.08, 0.1] } });   // reflective glazing on shell-only buildings
  M.curtainLit = lamp('#F5D79E', 0.9, 2, 0.9, { floor: 0.02 });                           // glazing that glows at dusk
  M.glass = glassMat(0xdfeef0, 0.13, 0.03); M.glass.userData.noCollide = false;
  M.glassGreen = glassMat(0xb9d4c8, 0.2, 0.04);
  M.glassFrost = (() => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.78, 0.8, 0.82), transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }); m.userData.bake = { albedo: [0.5, 0.5, 0.5], trans: 0.7, transColor: [0.9, 0.92, 0.93], twoSided: true }; m.userData.noShadow = true; EMITTERS.push({ mat: m, base: m.color.clone(), layer: 0, floor: 0.3 }); return m; })();
  M.water = pbr({ color: hex('#22403d'), roughness: 0.06, metalness: 0.0, envMapIntensity: 1.8 }, { bake: { albedo: [0.02, 0.05, 0.05] } });
  M.pool = pbr({ color: hex('#0c1418'), roughness: 0.03, metalness: 0.2, envMapIntensity: 2.2 }, { bake: { albedo: [0.02, 0.03, 0.03] } });
  M.leaf = flat('#4A6B3B', 0.9); M.leaf2 = flat('#5E7F45', 0.9); M.leaf3 = flat('#3C5A36', 0.9); M.hedge = flat('#35502E', 0.92);
  M.cherry = flat('#EBC4CE', 0.9); M.olive = flat('#B7C2A4', 0.85); M.trunk = flat('#5E4836', 0.92); M.oliveTrunk = flat('#8B8275', 0.9);
  for (const k of ['leaf', 'leaf2', 'leaf3', 'cherry', 'olive', 'hedge']) { M[k].userData.noCollide = true; M[k].side = THREE.DoubleSide; }
  M.courtBlue = flat('#6FA3B0', 0.75); M.courtRed = flat('#B87860', 0.8);
  M.tent = pbr({ color: hex('#F4F4F0'), roughness: 0.8, side: THREE.DoubleSide }, { bake: { albedo: [0.8, 0.8, 0.78], twoSided: true, trans: 0.25 } });
  // ---- interior
  M.micro = lacquer(hex('#EFEFEF'), { rough: 0.5, ns: 0.05, r: 3 });                                 // white micro-cement floor
  M.microGrey = lacquer(hex('#D0D2D1'), { rough: 0.6, ns: 0.06, r: 3 });
  M.boothGrey = flat('#6A6D70', 0.85);
  M.silverPanel = flat('#B4B7B8', 0.42, 0.45); M.silverDeep = flat('#9A9EA0', 0.45, 0.45);      // v12: the 6# lawn facade is silver aluminium panel (2023 02:01), not bronze / charcoal
  M.lawn = lacquer(hex('#6C9443'), { rough: 0.97, ns: 0.42, r: 1.2 });                              // v12: the west lawn runs right up to 6#      // v12: the atrium booths' grey felt walls (2023 09:47)
  M.epoxyGrey = lacquer(hex('#A6ABAF'), { rough: 0.45, ns: 0.05, r: 3 });                 // v11: the LED hall's grey epoxy floor (2024 01:44)
  M.wall = wall([0.93, 0.93, 0.915], { rough: 0.9, ns: 0.1 });
  M.ceil = flat('#F4F4F2', 0.9);
  M.steelW = flat('#F2F3F0', 0.5, 0.05);                                                             // white painted steel
  M.mint = flat('#CFE3D8', 0.5, 0.05);
  M.steelG = flat('#B9BEC3', 0.5, 0.3);                                                              // light grey I-beams
  M.carpetY = pbr({ color: hex('#C7A53B'), roughness: 0.95, normalMap: rep(weaveN(64, 0.4), 3), normalScale: V2(0.6) });
  M.carpetB = pbr({ color: hex('#4F6E85'), roughness: 0.95, normalMap: rep(weaveN(64, 0.4), 3), normalScale: V2(0.6) });
  M.carpetB2 = pbr({ color: hex('#3F586E'), roughness: 0.95, normalMap: rep(weaveN(64, 0.4), 3), normalScale: V2(0.6) });
  M.carpetB3 = pbr({ color: hex('#5B768B'), roughness: 0.95, normalMap: rep(weaveN(64, 0.4), 3), normalScale: V2(0.6) });
  M.carpetG = pbr({ color: hex('#8C9094'), roughness: 0.95, normalMap: rep(weaveN(64, 0.4), 3), normalScale: V2(0.5) });
  M.birch = wood('birch', [0.87, 0.79, 0.64], { rough: 0.62, ns: 0.4, contrast: 0.6 });
  M.oak = wood('oak', [0.72, 0.56, 0.38], { rough: 0.6, ns: 0.5 });
  M.oakFloor = planks('oakF', [0.80, 0.66, 0.47], { pw: 0.14, pl: 1.2, rough: 0.9, ns: 0.6 });
  M.woodStep = wood('step', [0.78, 0.60, 0.38], { rough: 0.55, ns: 0.4 });
  M.green = lacquer(hex('#2B6B56'), { rough: 0.55, ns: 0.06, r: 3 });
  M.spaceAl = pbr({ color: hex('#C5C9CE'), roughness: 0.36, metalness: 0.6, normalMap: rep(brushedN(), 1), normalScale: V2(0.25) }, { bake: { albedo: [0.45, 0.46, 0.48] } });
  M.steelBr = pbr({ color: hex('#BFC5CC'), roughness: 0.3, metalness: 0.65, normalMap: rep(brushedN(), 1), normalScale: V2(0.3) }, { bake: { albedo: [0.45, 0.46, 0.48] } });
  M.mirror = pbr({ color: hex('#E8ECEE'), roughness: 0.05, metalness: 1 }, { bake: { albedo: [0.4, 0.4, 0.4] } });
  M.grey18 = flat('#8C9094', 0.88);
  M.beige = pbr({ color: hex('#D6C2AA'), roughness: 0.9, normalMap: rep(weaveN(96, 0.2), 4), normalScale: V2(0.4) });
  M.beigeSlat = pbr({ color: hex('#DFD3C3'), roughness: 0.8, normalMap: slatN(14), normalScale: V2(0.9) });
  M.greySlat = pbr({ color: hex('#9A9EA2'), roughness: 0.8, normalMap: (() => { const t = slatN(10); t.rotation = Math.PI / 2; return t; })(), normalScale: V2(0.9) });
  M.corr = pbr({ color: hex('#F0F1EE'), roughness: 0.55, metalness: 0.1, normalMap: slatN(22), normalScale: V2(1.0) });
  M.rubber = flat('#232629', 0.82);
  M.black = flat('#141517', 0.45, 0.1);
  M.blackGloss = flat('#0b0c0e', 0.12, 0.2);
  M.tileY = tiles('yel', [0.886, 0.78, 0.23], { tw: 0.1, th: 0.1, n: 4, grout: [0.86, 0.80, 0.45] });
  M.tileW = tiles('wht', [0.93, 0.93, 0.92], { tw: 0.1, th: 0.1, n: 4, grout: [0.8, 0.8, 0.8] });
  M.wallY = flat('#E2C73B', 0.7);
  M.purple = flat('#4E2A5E', 0.8);
  M.collider = new THREE.MeshBasicMaterial({ visible: false });      // invisible collision boxes for furniture
  M.wallGrey = wall([0.66, 0.69, 0.71], { rough: 0.85, ns: 0.08 }); M.teal = flat('#1F6E73', 0.55); M.louvre = flat('#8D949A', 0.45, 0.5);
  M.glassBlock = tiles('gblk', [0.86, 0.9, 0.9], { tw: 0.85, th: 0.62, n: 2, grout: [0.97, 0.97, 0.96] });
  M.cream = flat('#E3D6B4', 0.85);
  M.sofa = pbr({ color: hex('#F1EFEA'), roughness: 0.95, normalMap: rep(weaveN(64, 0.3), 5), normalScale: V2(0.5) });
  M.sofaTan = flat('#B98A4E', 0.9);
  M.fabricGrey = flat('#9DA3A8', 0.9);
  M.linen = pbr({ color: hex('#EFECE4'), roughness: 0.95, side: THREE.DoubleSide }, { bake: { twoSided: true, trans: 0.2 } });
  M.cyber = pbr({ color: hex('#B8BCC0'), roughness: 0.3, metalness: 0.7, normalMap: rep(brushedN(), 1), normalScale: V2(0.2) }, { bake: { albedo: [0.4, 0.4, 0.42] } });
  M.tire = flat('#17181A', 0.85);
  M.soil = flat('#4A3B2E', 0.95);
  M.cobalt = flat('#2447B8', 0.6);
  M.felt = flat('#7E8489', 0.95);
  M.pingpong = flat('#2E5FA8', 0.6);
  M.red = flat('#C8372D', 0.5);
  M.champagne = flat('#D9D3C6', 0.55, 0.15);
  // ---- light (layer 1 = interior, layer 2 = exterior accents)
  M.softbox = lamp('#FFFFFF', 5.0, 1, 4.0);                // v10: shown bright enough to burn to white like in the tours (was 2.4: a flat light grey)                // TLCI-99 stretch ceilings, 5600 K
  M.panel = lamp('#FBFCFF', 7.0, 1, 4.0);                  // flat suspended panel lights
  M.line = lamp('#FFFFFF', 12.0, 1, 4.5);                  // linear bars / coves
  M.warm = lamp('#FFD9A0', 6.0, 1, 2.4);                   // 3000 K coves, stair nosings, bunk lights
  M.skyblue = lamp('#8B7CFF', 6.0, 1, 2.2);                // catwalk light slot
  M.niche = lamp('#FFF3DC', 4.0, 1, 2.0);                  // museum niches
  M.screen = lamp('#9FB8E8', 1.4, 1, 1.3);
  M.warmExt = lamp('#FFC98A', 5.0, 2, 2.2);                // louvre up-lights, eaves
  M.onair = lamp('#FF3B30', 2.0, 1, 2.0);
  // screen-space reflections (main.js), on up-facing surfaces only: the white self-levelling floor of 1F reflects the windows
  // and the stretch ceilings like in the tours; timber and lacquer a little, carpet and plaster not at all
  for (const [k, s] of [['micro', 0.85], ['microGrey', 0.6], ['oakFloor', 0.35], ['woodStep', 0.35], ['birch', 0.2], ['oak', 0.25], ['white', 0.25], ['blackGloss', 0.75], ['black', 0.2],
    ['green', 0.35], ['tileW', 0.3], ['tileY', 0.3], ['champagne', 0.2], ['water', 0.95], ['pool', 0.95]]) if (M[k] && M[k].userData.giSSR) M[k].userData.giSSR.value = s;
  _M = M; return M;
}
/** A screen showing a soft picture (landscape gradient), lit. */
export function screenMat(kind = 'land', layer = 1) {
  const c = makeCanvas(512, 288), g = c.getContext('2d');
  if (kind === 'land') { const a = g.createLinearGradient(0, 0, 0, 288); a.addColorStop(0, '#f0b17a'); a.addColorStop(0.45, '#e9d6b4'); a.addColorStop(0.46, '#3d6b62'); a.addColorStop(1, '#17302c'); g.fillStyle = a; g.fillRect(0, 0, 512, 288); g.fillStyle = '#24463f'; g.beginPath(); g.moveTo(0, 150); for (let x = 0; x <= 512; x += 16) g.lineTo(x, 132 + 40 * Math.sin(x * 0.011) * Math.sin(x * 0.031 + 1)); g.lineTo(512, 288); g.lineTo(0, 288); g.fill(); }
  else if (kind === 'earth') { g.fillStyle = '#03060c'; g.fillRect(0, 0, 512, 288); const a = g.createRadialGradient(256, 520, 300, 256, 520, 380); a.addColorStop(0, '#1b4f9c'); a.addColorStop(0.8, '#3d8fe0'); a.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 512, 288); }
  else if (kind === 'ui') { g.fillStyle = '#0d1016'; g.fillRect(0, 0, 512, 288); for (let i = 0; i < 9; i++) { g.fillStyle = ['#2c6fd6', '#d94e1f', '#3aa675', '#c9b037'][i % 4]; g.fillRect(16 + (i % 3) * 165, 14 + Math.floor(i / 3) * 90, 150, 78); } }
  else { g.fillStyle = '#101216'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#e8e8e8'; g.font = '700 44px Helvetica, Arial'; g.textAlign = 'center'; g.fillText(kind, 256, 158); }
  const t = canvasTex(c, { srgb: true, wrap: false });
  const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) });
  m.userData.bake = { emit: [0.6, 0.7, 0.9], layer, albedo: [0, 0, 0] }; m.userData.noShadow = true; EMITTERS.push({ mat: m, base: m.color.clone(), layer, floor: 0.5 }); return m;
}
