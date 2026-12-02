// Level table and story text. A level is a start point, an arena and batches of enemies; the story is the
// lines spoken between levels. Add a level by adding an entry here.
import { LAY, plan, SB } from './world/index.js';
import { COURSE, W, I } from './world/course.js';

const Y = LAY.plateau.y, s = SB.s;
const P = (u, v, h = SB.F2) => plan(u, v, h);                   // plan position on a floor
const crew = (type, u, v, h = SB.F2 + 0.05) => { const p = P(u, v, h); return [type, p.x, p.z, p.y]; };
const fly = (u, v, h) => { const p = P(u, v, h); return ['drone', p.x, p.z, p.y]; };
const a0 = P(13.6, 8.0), a1 = P(28.2, 13.0);                   // the whole atrium: where the camera drones may fly
const c0 = P(18, 9.9), c1 = P(31.6, 15.6);                       // its open timber floor, between the clothes rack and the sofas: where the crew stand
export const ROOF = Y + Math.max(26, SB.RIDGE * s + 3);          // where Tim hovers: just above the ridge
// bonus wind rings in the combat levels (loose: any order, they come back)
const GATE_RINGS = [W(80, 6.2, -81.5, 0, 2.6), W(100, 2.6, -93, 0.3 + Math.PI / 2, 1.5), W(80, 7.2, -120.5, 0, 2.4), W(58, 9.6, -101, 0.5, 1.5), W(50, 3.6, -89.5, 0.12 + Math.PI / 2, 2.0), W(108, 9.5, -96, 0.6, 2.0)];
const ATRIUM_RINGS = [I(16.4, 10.3, 6.3, Math.PI / 2, 1.6), I(24.6, 11.0, 6.4, Math.PI / 2, 1.6), I(33.0, 10.6, 9.4, Math.PI / 2, 1.6), I(21, 10.4, 9.6, Math.PI / 2, 1.7), I(26.0, 15.6, 9.2, Math.PI / 2, 1.4),      /* v12: void bays A / B and the 3F above */ I(25, 12.6, 12.2, Math.PI / 2, 1.8)];

export const LEVELS = [
  {
    id: 'gate', name: '门口的镜头', en: 'THE GATE', sub: '第一关 · 园区门前', blurb: '摄影组守在园区门口。熟悉飞行、射击和闪避。',
    start: { x: 80, y: Y + 2.4, z: -64, yaw: 0 }, startKills: 0, ceiling: 24, hpScale: 1.25, rings: GATE_RINGS,
    trigger: { x0: 36, x1: 124, z0: -128, z1: -82 }, leash: { x0: 39, x1: 121, z0: -123.5, z1: -84 },
    goal: '飞进园区大门', fight: '别被拍到！打断他们举相机的那一下',
    batches: [
      { delay: 0.8, spawn: [['prime', 70, -110], ['prime', 90, -110], ['prime', 80, -117], ['tele', 104, -119]] },
      { whenAlive: 1, orAfter: 24, banner: ['第二组到场', '还带了航拍机：光球飞得慢，横着飞就能躲开'], spawn: [['prime', 46, -106], ['prime', 114, -106], ['tele', 60, -120], ['drone', 80, -112, Y + 9], ['drone', 98, -100, Y + 8]] },
    ],
  },
  {
    id: 'atrium', name: '中庭追拍', en: 'THE ATRIUM', sub: '第二关 · 主楼二层中庭', blurb: '在真实结构的 STORMBASE 里飞：木地板中庭、三层连桥、两条滑梯。顶上有航拍机，地面有摄影组。',
    start: { ...(() => { const p = P(14.8, 12.7, SB.F2 + 1.5); return { x: p.x, y: p.y, z: p.z }; })(), yaw: -Math.PI / 2 }, startKills: 8, ceiling: 60, hpScale: 2.0, indoor: true, rings: ATRIUM_RINGS,   // life-size crew are easier to hit than the small ones were
    trigger: 'auto', leash: { x0: c0.x, x1: c1.x, z0: c0.z, z1: c1.z }, air: { x0: a0.x, x1: a1.x, z0: a0.z - 0.4, z1: a1.z + 0.4, y0: Y + (SB.F2 + 1.4) * s, y1: Y + 11.6 * s },
    goal: '穿过中庭', fight: '先打航拍机，再清地面；中庭够宽，绕着滑梯飞',
    batches: [
      { delay: 1.0, spawn: [crew('prime', 23, 12.4), crew('prime', 28, 10.8), crew('prime', 28, 14.6), fly(31, 12.7, 8.4)] },
      { whenAlive: 1, orAfter: 26, banner: ['中庭增援', '长焦守在尽头，航拍机在采光顶下面'], spawn: [crew('prime', 19, 12), crew('prime', 30.4, 13.6), crew('tele', 31.2, 12.2), fly(24, 12.7, 9.4), fly(33, 11.5, 8)] },
      { whenAlive: 1, orAfter: 26, banner: ['最后一组', '拍不到不下班'], spawn: [crew('prime', 21, 14.2), crew('prime', 29.6, 11.4), crew('tele', 18.4, 12.7)] },
    ],
  },
  {
    id: 'roof', name: 'Tim 的一镜到底', en: 'THE ROOF · BOSS', sub: '第三关 · 屋顶上空', blurb: 'Boss：Tim 亲自掌机。看准他回看素材的空当开火。',
    start: { x: 80, y: ROOF - 14, z: -84, yaw: 0, pitch: -0.32 }, startKills: 21, ceiling: 70 + ROOF - Y - 26, hpScale: 1, boss: { x: 80, y: ROOF, z: -120 },
    trigger: 'auto', leash: { x0: 39, x1: 121, z0: -123.5, z1: -84 },
    goal: '飞上屋顶', fight: '躲开追光和光球，趁 Tim 回看素材时集火', batches: [],
  },
  // not part of the story: a timed line of wind rings through the whole campus, no enemies
  {
    id: 'weave', name: '穿梭航线', en: '33 RINGS · 451 M', sub: '自由飞行 · 计时', blurb: '没有摄影组，只有风环。从大门出发：穿胶片盘、钻车底、过餐桌、进主楼上楼梯，穿过中庭的灯笼阵，从天窗冲上屋顶，再俯冲回前场。',
    start: { x: 80, y: Y + 5.8, z: -62, yaw: 0, pitch: 0.02 }, startKills: 0, ceiling: 80, hpScale: 1, course: true, rings: COURSE,   // lined up on the first ring: straight ahead starts the clock
    trigger: 'course', leash: { x0: 39, x1: 121, z0: -123.5, z1: -84 }, goal: '穿过第一个风环，开始计时', fight: '顺着亮着的风环飞；V 键切换 FPV 视角', batches: [],
  },
];
export const STORY_LEVELS = LEVELS.filter((l) => !l.course).length;
for (const l of LEVELS) l.total = l.batches.reduce((n, b) => n + b.spawn.length, 0) + (l.boss ? 1 : 0);

// speaker keys: n = narration, me = the pilot, lee = 李四维, tim = Tim, tip = how-to
export const STORY = {
  intro: [
    ['n', '入职第一天。HR 说：骑着公司的无人机，到园区门口报到就行。'],
    ['lee', '（对讲机）新人到了？各机位准备——入职 vlog，开拍！'],
    ['me', '……我今天没洗头。先别拍！'],
    ['tip', '别被拍到。用机头的火焰把相机"过曝"掉；他们举相机的那一下，打中几发就拍糊了。'],
    ['tip', '左上角："神秘感"每被拍到一次掉一截，清零就算入镜；"电量"用来加速和翻滚，会自己回。'],
  ],
  after: [
    [['lee', '门口这组素材全废了……里面的兄弟，中庭见！'], ['me', '那就进楼。二层中庭，听说还有滑梯。'], ['tip', '每送走一个，"飓风号"就涨一点经验：火焰会变色，最后还能放闪电。']],
    [['tim', '（广播）中庭也没拍到？有意思。'], ['tim', '上屋顶来。我亲自掌机，一镜到底——撑得过这一条，就算入职成功。'], ['me', '老板亲自面试是吧。飓风号，上！']],
  ],
  ending: [
    ['tim', '咔！这条过了。'],
    ['tim', '镜头感不错，躲镜头的本事更不错。欢迎加入影视飓风。'],
    ['lee', '所以入职 vlog 的素材……只有一个背影？'],
    ['me', '背影就够了。明天见。'],
  ],
};
export const SPEAKER = { n: '', me: '你', lee: '李四维', tim: 'Tim', tip: '提示' };
