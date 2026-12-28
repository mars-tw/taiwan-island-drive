// 小島地圖：三塊地在橫向、直向各擺哪裡，每樣東西站在哪塊地的哪裡。
// 位置用地塊圖上的像素（底邊中央），橫直共用；兩邊真的不一樣的才另外寫 port。改這裡就好，場景會自己算。
export const PLATES = {
  land: { world: [2440, 900], home: 72, scale: .74, at: { airport: [870, 70], station: [10, 236], harbor: [1392, 270] }, k: { airport: .7, harbor: .7 } },
  port: { world: [860, 1500], home: 0, scale: .66, at: { airport: [-34, 96], station: [-56, 500], harbor: [-52, 912] }, k: { airport: .66, harbor: .66 } },
};
export const ORDER = ['airport', 'station', 'harbor'];        // 遠的先畫

/** [地塊, x, y, 橫向寬 su, 直向寬 su, 圖] */
export const PLACES = {
  station: ['station', 985, 335, 440, 424, 'island/station'], carpark: ['station', 380, 300, 330, 312, 'island/places-1#carpark'], cake: ['station', 318, 470, 286, 270, 'island/places-1#cake'],
  airport: ['airport', 300, 330, 330, 322, 'island/places-1#airport'], garage: ['airport', 1052, 256, 330, 300, 'island/places-1#garage'], lighthouse: ['airport', 1278, 100, 300, 280, 'island/places-2#lighthouse'],
  booth: ['harbor', 510, 238, 300, 280, 'island/places-2#booth'], pier: ['harbor', 1085, 705, 310, 280, 'island/places-2#pier'], ferry: ['harbor', 1270, 760, 250, 220, 'island/places-2#ferry'],
  signal: ['station', 1408, 472, 118, 116, 'island/rewards#signal-off'], zebra: ['station', 1172, 484, 184, 176, 'island/zebra'],
  car: ['station', 400, 318, 190, 180, 'island/vehicles#car'], plane: ['airport', 640, 262, 210, 200, 'island/vehicles#plane'], stop: ['station', 604, 372, 156, 150, 'island/rail-bits#stop'],
  backpack: ['station', 640, 520, 124, 128, 'island/backpack#closed'], alu: ['station', 880, 560, 296, 296, 'coach/coach-idle#idle-0'],
};
/** 橫直不一樣的位置。 */
export const PORT = { signal: [1262, 452], zebra: [1105, 520], alu: [850, 566], whale: ['harbor', 560, 940] };

/** 阿路站在今天要去的地方旁邊（[地塊, x, y, 直向 x, 直向 y]）。 */
export const BESIDE = {
  station: ['station', 880, 560], carpark: ['station', 700, 560], airport: ['airport', 560, 440], math: ['station', 900, 560], garage: ['airport', 800, 430], cake: ['station', 610, 560], signal: ['station', 1190, 580, 1060, 572], zebra: ['station', 940, 566], booth: ['harbor', 760, 400], pier: ['harbor', 800, 620],
};

/** 數學小火車的路：每塊地一條，兩頭鑽進山洞。y 是軌道中央。 */
export const RAILS = { station: [[70, 384], [440, 380], [900, 380], [1440, 372]], airport: [[80, 388], [560, 372], [980, 330], [1370, 262]], harbor: [[50, 330], [560, 336], [1000, 336], [1420, 326]] };
export const TUNNELS = { station: [[76, 412, true], [1440, 402, false]], airport: [[84, 418, true], [1372, 292, false]], harbor: [[56, 362, true], [1412, 358, false]] };

/** 十二間小房子：火車的在車站那塊、飛機的在機場那塊、汽車的在碼頭那塊。 */
export const HOUSES = {
  'train-1': ['station', 1360, 268, 'a'], 'train-2': ['station', 655, 172, 'b'], 'train-3': ['station', 1310, 172, 'c'], 'train-4': ['station', 130, 262, 'd'],
  'flight-1': ['airport', 210, 470, 'b'], 'flight-2': ['airport', 380, 520, 'd'], 'flight-3': ['airport', 1010, 480, 'a'], 'flight-4': ['airport', 1190, 370, 'c'],
  'car-1': ['harbor', 850, 190, 'a'], 'car-2': ['harbor', 1010, 176, 'c'], 'car-3': ['harbor', 940, 254, 'd'], 'car-4': ['harbor', 1120, 238, 'b'],
};
export const HOUSE_W = [104, 100];

/** 二十七張貼紙變成的小擺設。 */
export const DECOR = {
  cargo: ['harbor', 960, 640], sharing: ['harbor', 700, 470], clock: ['station', 1160, 420], treasure: ['harbor', 520, 640], maze: ['airport', 860, 520], mosaic: ['airport', 700, 560], sticker: null,
  count: ['harbor', 300, 400], order: ['station', 540, 425], compare: ['airport', 500, 470], boarding: ['station', 800, 425], pattern: ['airport', 150, 400], differences: ['harbor', 380, 540], tracks: ['airport', 1130, 440], program: ['airport', 600, 470],
  luggage: ['harbor', 830, 560], balance: ['harbor', 200, 470], tickets: ['harbor', 660, 260], 'ticket-sum': ['harbor', 360, 262], 'bag-drop': ['station', 470, 500], 'empty-seats': ['station', 1060, 430], 'missing-car': ['station', 260, 425],
  dispatch: ['station', 1310, 420], 'switch-platform': ['airport', 960, 400], 'shunting-yard': ['airport', 820, 440], 'single-line-meet': ['airport', 300, 420], 'boarding-count': ['harbor', 1150, 430], 'platform-timetable': ['harbor', 480, 420],
};
delete DECOR.sticker;

/** 搬來住的動物：[地塊, x, y, 橫向寬, 走多遠（圖上像素，0 就站著）] */
export const ANIMALS = {
  goat: ['airport', 480, 420, 104, 130], egret: ['harbor', 600, 690, 84, 60], macaque: ['airport', 1010, 420, 92, 0], turtle: ['harbor', 780, 700, 96, 120], cat: ['station', 1120, 552, 78, 60],
  bear: ['airport', 760, 340, 120, 100], deer: ['harbor', 900, 420, 108, 130], pangolin: ['harbor', 330, 470, 92, 90], whale: ['station', 760, 760, 190, 160], gull: ['harbor', 1010, 600, 70, 0],
};
/** 不能玩、但是碰了有反應的：樹、路燈、花、石頭。 */
export const PLANTS = [
  ['station', 455, 575, 'lamp', 46], ['station', 95, 470, 'flower', 84], ['station', 1350, 560, 'flower', 84], ['station', 1015, 600, 'grass', 80], ['station', 560, 250, 'bench', 96],
  ['airport', 1270, 250, 'palm', 104], ['airport', 80, 330, 'cherry', 170], ['airport', 930, 590, 'flower', 80], ['airport', 520, 560, 'rock', 78],
  ['harbor', 180, 330, 'banyan', 190], ['harbor', 1240, 400, 'cherry', 160], ['harbor', 640, 560, 'fence', 90], ['harbor', 250, 600, 'palm', 110], ['harbor', 1180, 470, 'bench', 92],
];
export const BRIDGES = { land: [[1253, 466, 350]], port: [] };   // 直向的地塊上下疊著，橋接不起來就不放

/** 地塊上的像素 → 世界座標（su）。 */
export function onPlate(plate, x, y, land) { const P = PLATES[land ? 'land' : 'port'], s = P.k[plate] || P.scale, [ox, oy] = P.at[plate]; return { x: ox + x * s, y: oy + y * s, s }; }
export const plateBox = (plate, size, land) => { const a = onPlate(plate, 0, 0, land); return { x: a.x + size[0] * a.s / 2, y: a.y + size[1] * a.s / 2, w: size[0] * a.s, h: size[1] * a.s }; };
/** 世界座標 → 場景裡用的位置：鏡頭原位時，世界中央對著畫面中央。 */
export const worldSize = land => PLATES[land ? 'land' : 'port'].world;
