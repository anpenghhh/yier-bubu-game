import { LEVEL1, type Level } from "./level";

/**
 * 测试沙盒关：只在测试环境 HTML 里用 ?lab=1 进入，不进正式选关地图、不计入存档进度。
 * 骨架沿用第一关已验证的几何，把现有机关（按钮挡板/跷跷板/蹦床/云朵电梯/拉杆）
 * 与实验机关（传送门/蒲公英风扇/蜂蜜罐箱子，靠 ?exp= 开关门控，见 features.ts）
 * 全部摆上，先在这里验证手感与规则，没问题再进正式关卡。
 */
const BASE = JSON.parse(JSON.stringify(LEVEL1)) as Level;

export const LAB_LEVEL: Level = {
  ...BASE,
  // 右侧台阶缩短让出风扇竖井：台阶原为 x800~950，正压在气流区(800~860)上方，
  // 熊会被气流顶在台阶底下出不去（试玩实测）；缩到 870~950 后气流可直达中层高度。
  platforms: BASE.platforms.map((p) =>
    p.y === 500 ? { ...p, x: 870, w: 80 } : p,
  ),
  name: "测试环境 · 沙盒关",
  theme: "forest",
  experimental: true,
  springs: [{ rect: { x: 150, y: 398, w: 56, h: 12 }, power: 900 }],
  movers: [{ rect: { x: 430, y: 322, w: 110, h: 16 }, axis: "x", range: 90, speed: 0.8, phase: 1 }],
  levers: [{ x: 770, feetY: 596, barrierId: "gate1", owner: "bubu" }],
  // 传送门两对：牛奶门 地面出生区 -> 顶层；蜂蜜门 顶层 -> 中层挡板前。
  // 两只熊都能用任意一扇，门色只区分配对（?exp=portal 开启）。
  portals: [
    { id: "milk-a", pairId: "milk", kind: "milk", rect: { x: 205, y: 524, w: 44, h: 72 } },
    { id: "milk-b", pairId: "milk", kind: "milk", rect: { x: 455, y: 178, w: 44, h: 72 } },
    { id: "honey-a", pairId: "honey", kind: "honey", rect: { x: 663, y: 178, w: 44, h: 72 } },
    { id: "honey-b", pairId: "honey", kind: "honey", rect: { x: 548, y: 338, w: 44, h: 72 } },
  ],
  // 蒲公英风扇：右侧竖井气流托人上中层右段；地面按钮踩下触发 5 秒（?exp=fan 开启）。
  fans: [
    {
      id: "dandelion1",
      x: 830,
      feetY: 596,
      zone: { x: 800, y: 300, w: 60, h: 296 },
      duration: 5,
      owner: "bubu",
    },
  ],
  // 蜂蜜罐箱子：中层左段，推到右边按钮上压住开挡板，也可垫脚（?exp=box 开启）。
  boxes: [{ x: 455, feetY: 410 }],
  // 饼干崩塌砖：地面上方两块连成小桥跨过牛奶池，踩上 0.8 秒碎、3 秒重生
  //（?exp=crumble 开启；从地面起跳正好够得着砖面）。
  crumbles: [
    { rect: { x: 205, y: 500, w: 110, h: 16 } },
    { rect: { x: 335, y: 500, w: 110, h: 16 } },
  ],
  // 冰面：出生区地面一层，布布一出生就打滑、一二站稳，名字牌写清规则（?exp=ice 开启）。
  iceZones: [{ rect: { x: 16, y: 596, w: 224, h: 14 } }],
  // 彩虹桥光线：左上阳光向右射，镜子初始 22.5° 把光斜射到跷跷板上被挡住；
  // 跳起来碰一下镜子转到 45°，光束直下照亮向日葵，打开中层挡板 gate1（?exp=rainbow 开启）。
  rainbow: [
    {
      id: "rainbow1",
      source: { x: 56, y: 250, angleDeg: 0 },
      mirrors: [
        {
          id: "mirror1",
          x: 236,
          y: 250,
          angles: [22.5, 45, 67.5, 90, 112.5, 135, 157.5, 0],
        },
      ],
      sensor: { x: 236, y: 330, radius: 24, barrierId: "gate1" },
    },
  ],
  buttons: [
    ...BASE.buttons,
    { fanId: "dandelion1", rect: { x: 720, y: 584, w: 44, h: 12 }, owner: "bubu" },
  ],
};
