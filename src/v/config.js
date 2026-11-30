// One place for the look (palette) and the feel (tuning).
// Round 2: the palette follows the style reference — a deep cobalt sky falling to a pale cyan horizon, towering
// white cumulus with cream highlights and blue shadows, yellow-green patchwork fields, a turquoise river,
// orange roofs, warm light against cool shade, and brown-red outlines instead of black.

export const PAL = {
  // sky
  skyTop: 0x0c3288, skyMid: 0x2676d4, skyHorizon: 0x8fdaf6, fog: 0xa6dbf5, sunGlow: 0xfff1c4,
  // clouds: white, cream where the sun catches them, blue in the shade
  cloudLit: 0xffffff, cloudWarm: 0xfff0cf, cloudMid: 0xd6e4f8, cloudShade: 0x93b0e0,
  // land
  grassA: 0x9fcf52, grassB: 0x78b84a, grassDark: 0x4c9a4e, grassTip: 0xdcee7a,
  forest: 0x3f8f58, rock: 0x8b98bd, rockDark: 0x6a7aa8, peak: 0x86a4dc, snow: 0xf8fbff,
  path: 0xf3e2ac, pathEdge: 0xdcc07e, sand: 0xf6e8b6, plaza: 0xefe9dc, plazaLine: 0xd2cabb,
  wheat: 0xefc94e, wheatTip: 0xffe98a, lavender: 0xb99cf2, veg: 0x58b05c, tilled: 0xc1905a,
  waterDeep: 0x1f9fd0, waterShallow: 0x67d4e8, foam: 0xffffff,
  // trees
  leafA: 0x4aa64a, leafB: 0x8ace4c, leafDark: 0x2c7a52, pine: 0x2f8a66, pineDark: 0x1f6a5c, trunk: 0x8a5a3c,
  // village: white walls, orange roofs
  wall: 0xfff6e2, wallShade: 0xf3e0ba, roofRed: 0xf0863a, roofBlue: 0xd9603a, wood: 0x9a6a42, stone: 0xc3c6d0, window: 0xffe08a,
  // forecourt props and accents
  stPanel: 0xe2e6ec, stDark: 0x3a4150, orange: 0xff6a1f, orangeDark: 0xd94e1f, glass: 0x86cdf5, glassDark: 0x3f8fd2, metal: 0xaab2c2,
  // characters
  skin: 0xffd2b0, hair: 0x2f2a3a, jacket: 0xc8372d, scarf: 0xff5a4a, pants: 0x2d3a5c, shoe: 0xffffff, pack: 0x1f8f8a,
  drone: 0xeef1f5, droneDark: 0x3c4352, droneAccent: 0xff6a1f,
  vestA: 0xc9b48a, shirtA: 0x4a78c8, vestB: 0x4f7a5a, shirtB: 0xd8dde8, cam: 0x2c2f3a, lens: 0x596275, lensWhite: 0xf2f2ee, flash: 0xfff6c8,
  outline: 0x4a2a30, bolt: 0xffb52e, boltCore: 0xfff4c2,
};

// The mount grows with every enemy sent home: the flame changes colour, the last stage adds lightning.
export const WEAPON = [
  { name: '橙焰', kills: 0, color: 0xff9a2e, core: 0xfff4c2, dmg: 1.0, rate: 8.5, speed: 62 },
  { name: '金焰', kills: 3, color: 0xffe14a, core: 0xffffff, dmg: 1.25, rate: 9.5, speed: 66 },
  { name: '蓝焰', kills: 8, color: 0x4ac8ff, core: 0xeafcff, dmg: 1.6, rate: 10, speed: 72 },
  { name: '紫焰', kills: 14, color: 0xb48aff, core: 0xf6edff, dmg: 1.9, rate: 10.5, speed: 76, twin: true },
  { name: '雷霆', kills: 21, color: 0xd9c8ff, core: 0xffffff, dmg: 2.0, rate: 10.5, speed: 80, twin: true, lightning: { every: 0.7, dmg: 4, chain: 3, reach: 11 } },
];

// Round 3 — FPV proportions. The pilot and drone are a small first-person-view machine; everything built for
// people (the building, its furniture, the forecourt kit, the crew themselves) is HUMAN times a 1.8 m figure.
// Fly under desks, between tripod legs, through the truss. Change `human` alone to resize the built world.
export const SCALE = { human: 3.0, tree: 2.0, house: 1.6 };
const H = SCALE.human;

export const TUNE = {
  player: {
    hp: 100, stamina: 100, radius: 0.3, scale: 0.3,   // scale: the pilot and drone model (1.1 m across the rotors); radius: what collides
    cruise: 14, boost: 25, fireSpeed: 11.5, climb: 10, accel: 6.2, coast: 6.0,
    boostCost: 13, staminaRegen: 26, regenDelay: 0.55,
    dodgeCost: 22, dodgeDist: 8.5, dodgeTime: 0.4, dodgeIFrames: 0.36, dodgeCooldown: 0.5,
    boltLife: 1.1, healOnDefeat: 3, pickupHeal: 14,
    ringStamina: 34, ringRush: 1.25, rushSpeed: 27,     // flying through a wind ring: battery back, and a short free burst of speed
  },
  enemy: {
    // the crew are life-size people next to a small drone: long reach, long strides
    scale: H,
    prime: { hp: 13, ring: [16, 23], run: 8.6, charge: 12.5, strafe: 4.4, range: 21, close: 11, cone: 0.52, windup: 0.9, lock: 0.22, damage: 14, interrupt: 5, engage: 46 },
    tele: { hp: 10, ring: [32, 42], run: 6.4, charge: 6.4, strafe: 2.8, range: 84, width: 1.15, windup: 1.4, lock: 0.3, damage: 20, interrupt: 4, engage: 78 },
    drone: { hp: 7, ring: [12, 16], run: 8.5, strafe: 4.6, windup: 0.9, damage: 9, orbSpeed: 17, orbs: 3, interrupt: 4, engage: 34, range: 38 },
    boss: { hp: 2600, damageSweep: 14, damageOrb: 7, damagePano: 20, panoRange: 42 },
    recover: 0.8, tokens: 2, grantGap: 0.6,
  },
  // chase camera: close behind and just above, wide lens; `fpv` is the view from the nose
  camera: { dist: 3.3, fireDist: 2.9, boostDist: 4.1, fov: 68, height: 0.34, lift: 0.42, shoulder: 0.36, fpvFov: 96, roll: 0.22, fpvRoll: 0.8 },
};

// Quality tiers. Phones start low, tablets medium, laptops high; the renderer also scales resolution on the fly.
export const QUALITY = {
  high: { name: '高', dpr: 2, shadow: 2048, grass: 9000, trees: 520, clouds: 720, cloudDetail: 2, terrain: 220, map: 2048, outline: true, aa: true, particles: 640, post: 2, decor: 1 },
  med: { name: '中', dpr: 1.75, shadow: 1024, grass: 5000, trees: 380, clouds: 480, cloudDetail: 2, terrain: 180, map: 2048, outline: true, aa: false, particles: 448, post: 1, decor: 0.8 },
  low: { name: '低', dpr: 1.5, shadow: 0, grass: 2200, trees: 240, clouds: 300, cloudDetail: 1, terrain: 140, map: 1024, outline: false, aa: false, particles: 320, post: 0, decor: 0.5 },
};
