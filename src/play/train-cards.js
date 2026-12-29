import { localized } from '../shared/i18n.js';
// 舊版收藏以 id 存檔，展示名稱和口語提示分開，換圖也能接回來。
// 型號沿用小小列車長的分類，照片、營運單位與查證欄位不進遊戲。
// 表內每列依序為識別碼、型號或暱稱、中英觀察提示。
export const DOORS = [
  ['thsr', '高速', 'Fast', '700t'], ['tra', '客貨', 'Rail', 'e300'],
  ['forest', '森林', 'Forest', 'forest-dl25-30'], ['tourism', '旅行', 'Tours', 'island-star'],
  ['heritage', '蒸汽', 'Steam', 'ct273'], ['bullet', '子彈', 'Bullet', 'e5'],
  ['maglev', '磁浮', 'Maglev', 'l0'], ['stars', '喜歡', 'Stars', null],
];

const groups = {
  thsr: [
    ['700t', '700T', '我的車頭長長的，像不像海豚？', 'My nose is long. Does it look like a dolphin?'],
    ['n700st', 'N700ST', '沿著橘色的線找找看，哪一頭尖尖的？', 'Follow the orange stripe. Which end is pointy?'],
  ],
  tra: [
    ['emu3000', 'EMU3000', '我有一扇圓圓的大黑窗。', 'Look at my big, round, dark window.'],
    ['temu1000', 'TEMU1000', '兩盞亮亮的車燈，躲在橘色線上。', 'My two bright lights sit on an orange stripe.'],
    ['temu2000', 'TEMU2000', '你看，我的車頭紅通通的！', 'Look at my bright red nose!'],
    ['e1000', 'E1000', '車頂上有一隻手，伸上去接電。', 'The arm on my roof reaches up for power.'],
    ['emu900', 'EMU900', '車窗下面，藏著一條綠色的線。', 'Find the green stripe below my windows.'],
    ['emu800', 'EMU800', '我有黃色的臉，數數看上面有幾盞燈。', 'Count the lights at the top of my yellow face.'],
    ['emu700', 'EMU700', '上面是奶油色，下面是海水的顏色。', 'Cream on top and ocean blue below!'],
    ['emu600', 'EMU600', '兩扇窗戶中間，還有一扇門。', 'A door sits between my two front windows.'],
    ['emu500', 'EMU500', '我穿著深藍色的外套，門上有一道銀色邊。', 'My coat is dark blue. My door has a silver frame.'],
    ['e500', 'E500', '我的大窗戶像一副太陽眼鏡。', 'My big window looks like sunglasses.'],
    ['e200', 'E200', '找找看，黑黃相間的斜線在哪裡？', 'Can you find the black and yellow stripes?'],
    ['e300', 'E300', '看車頂，我的集電弓像不像菱形？', 'Can you see the diamond shape on my roof?'],
    ['e400', 'E400', '我拉著藍色的貨車，沿著河邊走。', 'I pull blue freight cars along the river.'],
    ['r200', 'R200', '我的白外套上，有一條橘色的線。', 'My white coat has an orange stripe.'],
    ['r20', 'R20', '找找看，司機坐在哪一頭？', 'Which end has the cab where the driver sits?'],
    ['r100', 'R100', '跟著我，坐橘色的車廂去看海。', 'Ride in an orange coach to see the sea.'],
    ['r150', 'R150', '車頭有一條白線，像鳥兒張開翅膀。', 'My white stripe looks like a bird spreading its wings.'],
    ['r180', 'R180', '看，貨車跟著我一起過橋了。', 'My freight cars follow me across the bridge.'],
    ['r190', 'R190', '車頭有小樓梯，司機從這裡爬上去。', 'Find the little steps up to the cab.'],
    ['dr1000', 'DR1000', '黃門旁邊的兩扇窗，像兩隻眼睛。', 'My yellow door has a window on each side.'],
    ['drc1000', 'DRC1000', '從我的車窗看出去，田裡綠油油的。', 'Look out the window at those green fields.'],
    ['dr3100', 'DR3100', '跟著紅線走，穿過黃門，再往哪邊走？', 'Trace my red stripe across the yellow door.'],
    ['dhl100', 'DHL100', '我幫忙把車廂排好，準備出發！', 'I help line up the cars before the trip.'],
    ['dl2500', 'DL2500', '我個子小小的，也能推動車廂。', 'I am small, but I can move a big railcar.'],
  ],
  forest: [
    ['forest-dl25-30', 'DL25–30', '紅色的小火車，鑽進綠色的森林。', 'A little red engine rolls into the green forest.'],
    ['forest-dl31-34', 'DL31–34', '看看我正前面，哪裡有白色的線？', 'Find the white stripe on my front.'],
    ['forest-dl38', 'DL38', '我的衣服是深紅色的。山裡起霧了！', 'I wear dark red in the mountain mist.'],
    ['forest-dl39-43', 'DL39–43', '一起坐著紅色火車過橋吧。', 'Ride a little red engine over the bridge.'],
    ['forest-dl45-51', 'DL45–51', '找找跟在我後面的紅色車廂。', 'Can you spot the red coaches behind me?'],
    ['shay-21', 'SL-21', '我會用蒸汽帶動輪子爬山。', 'Steam helps my wheels climb the hill.'],
    ['shay-25', 'SL-25', '我有高高的煙囪，路邊還有小花。', 'Look up at my chimney, then down at the flowers.'],
    ['shay-26', 'SL-26', '看我的車輪旁邊，有一個金色的大齒輪。', 'Look for the big gold gear beside my wheels.'],
    ['shay-31', 'SL-31', '嘟嘟！我的煙囪冒出一朵白雲。', 'Toot toot! A little cloud puffs from my chimney.'],
  ],
  tourism: [
    ['breezy-blue', ['海藍車', 'Blue'], '我的車身和大海，哪一個藍得比較深？', 'Which is darker blue, my engine or the sea?'],
    ['future-express', ['橘黑車', 'Sunset'], '從大窗戶往外看，海邊有好多小花。', 'Look through the wide window at the flowers by the sea.'],
    ['future-kitchen', ['餐車', 'Kitchen'], '看看車上的廚房。你想吃什麼呢？', 'Here is the train kitchen. What would you like to eat?'],
    ['island-star', ['氣球車', 'Balloon'], '車身上有熱氣球，找找它們在哪裡。', 'Can you find the balloons painted on my side?'],
    ['sea-breeze', ['薄荷車', 'Mint'], '我穿上薄荷綠的外套，帶你去看海。', 'My coat is mint green. Let us ride along the shore.'],
    ['mountain-mist', ['青檸車', 'Lime'], '山裡有一輛車，顏色像青檸檬。', 'Look for a lime green train in the hills.'],
    ['formosensis', ['木頭車', 'Honey'], '我的車廂像蜂蜜一樣金黃，車窗好大呀！', 'My honey-coloured coach has big windows!'],
    ['vivid-express', ['觀景車', 'View'], '坐在窗邊，看看外面的風景吧。', 'Pick a seat by the window and enjoy the view.'],
    ['cypress-coach', ['檜木車', 'Wood'], '木頭車廂旁邊，有一排小窗戶。', 'Find the row of windows on the wooden coach.'],
    ['juguang', ['紅白車', 'Coral'], '你想坐在哪一扇窗戶旁邊？', 'Which window would you sit beside?'],
    ['xihu', ['糖田車', 'Cane'], '小火車拖著車廂，到甘蔗田玩。', 'Ride the little train into the sugar cane fields.'],
    ['suantou', ['金糖車', 'Gold'], '看，黃色的車頭拉著彩色車廂。', 'A yellow engine pulls colourful cars.'],
    ['wushulin', ['橙糖車', 'Orange'], '看看車頭，找找圓圓的車燈。', 'Look for a round light on the front.'],
    ['xinying', ['紅糖車', 'Rose'], '紅色車頭後面的車廂是什麼顏色？', 'What colour are the cars behind my red engine?'],
    ['qiaotou', ['甘蔗車', 'Sugar'], '我的車廂有屋頂，兩邊都能吹到風。', 'Feel the breeze in my open-sided cars.'],
    ['sugar-346', ['346 號', 'No. 346'], '你看，是一台小小的蒸汽火車！', 'Look at this tiny steam engine!'],
  ],
  heritage: [
    ['ct273', 'CT273', '我冒著白煙，拉著車廂過橋。', 'A puff of white smoke as I cross the bridge!'],
    ['dt668', 'DT668', '一起數數看，紅色的大輪子有幾個？', 'How many big red wheels can you count?'],
    ['ck124', 'CK124', '找找看，金色的線繞著哪裡？', 'Follow the golden lines on my sides.'],
    ['ck101', 'CK101', '車頭前面有個大架子，像不像梳子？', 'Does the big guard on my front look like a comb?'],
    ['ldk59', 'LDK59', '我開到果園了。你找到樹上的橘子了嗎？', 'We are in an orchard. Can you spot the oranges?'],
  ],
  bullet: [
    ['e5', 'E5', '我的車頭好長，還穿著粉紅腰帶。', 'I have a long nose and a pink belt.'],
    ['n700s', 'N700S', '我穿著白衣服，繫了一條藍腰帶。', 'I wear a white coat with a blue belt.'],
  ],
  maglev: [
    ['l0', 'L0', '我是磁浮列車，跑起來能浮在軌道上。', 'Magnets let me float above the track as I travel.'],
  ],
};

export const cards = Object.entries(groups).flatMap(([category, entries]) =>
  entries.map(([id, title, zh, en]) => ({
    id, category, title: Array.isArray(title) ? title : [title, title],
    hint: [zh, en], inside: id === 'future-kitchen' || id === 'vivid-express',
  })));
export const cardPath = id => id ? `art/trains/${id}.webp` : 'play/roundhouse/favourite.webp';
export const titleOf = (card, lang = 'zh') => localized(card.title[0],card.title[1],lang);
export function describe(card, lang) {
  const en = lang === 'en';
  const name = titleOf(card, lang).replace('–', en ? ' to ' : localized(' 到 ', undefined, lang));
  return en ? `${name}. ${card.hint[1]}` : `${name}。${localized(card.hint[0],card.hint[1],lang)}`;
}
export const trainsIn = (door, stars = []) =>
  cards.filter(card => door === 'stars' ? stars.includes(card.id) : card.category === door);
