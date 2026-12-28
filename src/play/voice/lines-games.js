// 小遊戲的台詞（規格 6.6、9.1）。一句最多 14 個字、一次只講一件事。
// {n:箱} 會自己念成「兩箱」；英文寫 {n:單數|複數}。
const zh = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
const en = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const numbers = Object.fromEntries(zh.map((word, n) => [`num/${n}`, { zh: word, en: en[n] }]));

// 二十七個小遊戲的名字：旁白念的、貼紙簿點貼紙時阿路念的。英文沿用原本的譯名。
const names = {
  count: ['數數看', 'Count them'], boarding: ['上車下車', 'On and off'], 'boarding-count': ['海風站上下車', 'On and off at Sea Breeze'], 'empty-seats': ['找空位', 'Empty seats'], dispatch: ['拆合車廂', 'Split and join'],
  cargo: ['貨物裝箱', 'Load the boxes'], balance: ['貨運天平', 'Cargo scale'], luggage: ['行李分類站', 'Bag sorting'], 'bag-drop': ['還剩幾個書包', 'Bags left'],
  'ticket-sum': ['車票加一加', 'Add tickets'], tickets: ['車票小幫手', 'Ticket helper'], compare: ['比一比', 'Compare'], clock: ['車站時鐘', 'Station clock'], 'platform-timetable': ['月台時刻表', 'Platform timetable'],
  order: ['排車廂', 'Line up train cars'], pattern: ['規律小火車', 'Pattern train'], 'missing-car': ['消失的車號', 'Missing number'], 'shunting-yard': ['調車場排車廂', 'Train yard lineup'],
  tracks: ['路線小工程師', 'Little track builder'], maze: ['車站迷宮', 'Station maze'], program: ['指令小司機', 'Route planner'], 'switch-platform': ['轉轍器分月台', 'Switch tracks'], 'single-line-meet': ['單線會車', 'Single-track passing'],
  sharing: ['列車點心派對', 'Train snack party'], treasure: ['山海尋寶', 'Treasure hunt'], differences: ['眼力找不同', 'Spot the difference'], mosaic: ['圖形拼搭', 'Shape builder'],
};
const named = Object.fromEntries(Object.entries(names).map(([id, [a, b]]) => [`name/${id}`, { zh: a, en: b }]));

export default {
  ...numbers,
  ...named,

  // 旁白念的東西名字（畫面上看不到字）
  'thing/crate': { zh: '一箱', en: 'One crate' }, 'thing/bundle': { zh: '五箱', en: 'Five crates' }, 'thing/wagon': { zh: '台車', en: 'Wagon' },
  'thing/car': { zh: '{n}號車廂', en: 'Car number {n}' },

  // 貨物裝箱
  'cargo/ask': { zh: '台車要裝{n:箱}。', en: 'This wagon needs {n:crate|crates}.' },
  'cargo/over': { zh: '滿出來了，先放回去。', en: 'Too many. Some go back.' },
  'cargo/few': { zh: '拉不走耶，還有空位。', en: "It won't go yet. There's still room." },
  'cargo/help': { zh: '一格放一箱，看還有幾格空的。', en: 'One crate in each space. How many are empty?' },
  'cargo/done': { zh: '{n:箱}，剛剛好！', en: '{n:crate|crates}. Just right!' },

  // 排車廂
  'order/ask': { zh: '最小的先接上去。', en: 'The smallest one goes first.' },
  'order/help': { zh: '剩下的裡面，誰最小？', en: 'Which one is the smallest now?' },
  'order/done': { zh: '從小到大，出發！', en: 'Small to big. All aboard!' },

  // 數學小火車
  'math/later': { zh: '這個再大一點玩。', en: "You can play this when you're bigger." },
  'math/pick': { zh: '這個在動耶，去玩玩看！', en: 'This one is moving. Go and see!' },
  'math/back': { zh: '再玩一個，還是換這個？', en: 'Same one again, or this one?' },
  'math/soon': { zh: '這個還在修，先玩別的！', en: "I'm still fixing this one. Pick another!" },
};
