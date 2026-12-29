// 每一站先駕駛、途中處理兩次路況、停妥才服務乘客或出勤。
// 里程由速度積分，停下來思考時不會錯過站牌。存檔只在完成一站時前進。
export const TEAMS = {
  metro: ['捷運', 'Metro'], bus: ['公車', 'Bus'], fire: ['消防車', 'Fire truck'],
  airport: ['地勤車', 'Airport tug'], recycle: ['垃圾車', 'Trash truck'], medic: ['救護車', 'Ambulance'],
};
export const STOPS = ['station','coast','rain','cave','market'];
export const stopArt = (team, stop) => 'routes/' + (team === 'metro' ? STOPS[stop] : team + '-' + (stop + 1));
const START = { metro:'lever', bus:'wheel', fire:'beacon', airport:'batons', recycle:'chime', medic:'dispatch' };
const job = (name, en, road, work, learned, skill) => ({ name, en, road, work, learned, skill });
export const JOURNALS = {
  metro: [
    job('櫻花月台','Blossom','green bell','open board close','看綠燈發車，停穩再開門','Signals and platform doors'),
    job('海風快車','Sea breeze','slow green','open board board close','減速進站，等兩位乘客上車','Slowing down and taking turns'),
    job('雨中慢行','Rain ride','rain slow','open case close','雨天減速，幫忙拿行李','Wet tracks and luggage'),
    job('山洞亮了','Tunnel lights','light bell','open kitten close','進山洞開燈，接小貓上車','Tunnel lights and pet care'),
    job('夜市末班車','Last train','red light','open exit close','紅燈停車，先讓乘客下車','Red signals and getting off'),
  ],
  bus: [
    job('車站接人','First stop','right bell','open board close','靠右停車，開門接人','Pulling over to pick up a rider'),
    job('海邊野餐','Picnic','left right','open cake close','分辨左右，送野餐蛋糕','Left and right turns'),
    job('雨天接送','Rainy day','rain right','open board board close','雨中慢行，等乘客上車','Driving in rain and waiting'),
    job('山路轉彎','Hill road','light left','open case close','轉彎開燈，幫忙搬行李','Headlights and luggage'),
    job('夜市下車','Night stop','bell right','open exit cake close','聽下車鈴，記得拿隨身物品','Stop request and belongings'),
  ],
  fire: [
    job('消防演習','Fire drill','green slow','hydrant hose','接上消防栓，練習瞄準','Connecting a hose and aiming'),
    job('海邊巡邏','Beach patrol','right bell','cone cone','停妥再放三角錐，留出安全距離','Marking a safe area'),
    job('屋簷小貓','Kitten call','rain left','ladder kitten','先架好梯子，再接小貓','Ladder rescue sequence'),
    job('山洞照明','Cave patrol','light slow','cone light board','照亮山洞，帶朋友到安全的地方','Lighting an exit and helping a friend'),
    job('夜市救援','Market rescue','bell red','cone hydrant hose hose','圍好現場、接水、依序瞄準兩處','Cones, water and two targets'),
  ],
  airport: [
    job('機棚早安','Hangar','green right','cone salute','排好三角錐，舉棒引導飛機','Marking the apron and guiding a plane'),
    job('海風跑道','Sea runway','slow bell','cone chocks','停車後用輪擋固定拖車','Securing a cart with wheel chocks'),
    job('行李轉盤','Baggage','rain right','bag tow','認出行李箱，裝好再接拖車','Finding luggage and hitching a cart'),
    job('山谷郵局','Air mail','left light','parcel parcel tow','分清行李和郵包，運送兩件郵包','Sorting bags and counting parcels'),
    job('星空班機','Night flight','red light','meal tow salute','先送點心，再揮棒送飛機起飛','Delivering snacks before seeing a plane off'),
  ],
  recycle: [
    job('巷口收垃圾','Collection','right slow','bin liftBin','把垃圾桶推到車邊，再升起來','Positioning and lifting a wheelie bin'),
    job('沙灘尋寶','Bottle hunt','left green','bottle bottle liftBin','從沙灘撿出兩個空瓶回收','Finding and recycling two empty bottles'),
    job('報紙街','Paper route','rain slow','paper towPaper','挑出舊報紙，整捆送上車','Separating paper and loading a bundle'),
    job('落葉小徑','Leaf trail','light left','broom leaf','掃成一堆，再把落葉裝進桶子','Sweeping leaves before collecting them'),
    job('夜市收攤','Clean-up','red bell','bottle paper leaf','依圖案分好瓶子、廢紙和落葉','Sorting bottles, paper and leaves by picture'),
  ],
  medic: [
    job('公園集合','Park call','green right','bandage kit','幫救護員收好貼布和急救箱','Packing a bandage and a first aid kit'),
    job('海邊球場','Ball court','slow left','ice kit','找到冰袋，把急救箱送上車','Finding a cold pack for the medical kit'),
    job('雨天等車','Rain shelter','rain right','blanket heart','送毛毯給等車的朋友，陪他等車','Bringing a blanket and keeping a friend company'),
    job('山林營地','Campground','light slow','cone stretcher','留出空間，幫忙推擔架床','Making room for a stretcher'),
    job('晚安診所','Night clinic','red light','doorbell handoff heart','按門鈴，把急救箱交給診所的朋友','Ringing the doorbell and handing over the kit'),
  ],
};
export function itinerary(team, stop) {
  const task = JOURNALS[team][stop];
  return [START[team], ...task.road.split(' '), 'brake', ...task.work.split(' ')];
}
export function loadRoute(raw, team) {
  const r = raw?.[team];
  const count = Number.isSafeInteger(r?.count) && r.count > 0 ? r.count : 0;
  return { count, stop: count % STOPS.length };
}
// 五位路邊朋友各佔一站，跨趟累積。舊檔只有 count 時從零開始，不改原本的到站進度。
export function friendMask(raw, team) {
  const value = raw?.[team]?.friends;
  return Number.isInteger(value) && value >= 0 && value < 1 << STOPS.length ? value : 0;
}
export function friendCount(mask) {
  return STOPS.reduce((sum, _, i) => sum + ((mask >> i) & 1), 0);
}
// 先讓孩子補剛錯過的朋友。已經找齊的人也能再挑一位坐車，原本的星星不會重算。
export function nextPassenger(friends, stop) {
  const full = (1 << STOPS.length) - 1;
  const found = friends & full;
  const start = found === full ? (stop + 1) % STOPS.length : stop;
  for (let n = 0; n < STOPS.length; n++) {
    const i = (start + n) % STOPS.length;
    if (!(found & (1 << i))) return i;
  }
  return start;
}

// 將實際到站位置固定在最後一段。即使錯過煞車，也只會停在月台前等孩子。
export const MARKS = [0, 0.31, 0.66, 0.91, 1];
export function advance(vehicle, step, seconds, action, next) {
  const limit = action === 'rain' || action === 'slow' ? .041 : .052;
  const left = Math.max(0, MARKS[step] - vehicle.distance);
  const target = next === 'brake' || action === 'brake' || action === 'red' ? .031 : limit;
  const dt = Math.min(.05, Math.max(0, seconds));
  const speed = Math.max(0, Math.min(target, vehicle.speed + .085 * dt));
  vehicle.distance += Math.min(left, speed * dt);
  vehicle.speed = left <= speed * dt ? 0 : speed;
  return vehicle.speed === 0 && left <= speed * dt;
}

export const ACTIONS = {
  lever: ['推拉桿', 'Start', '把綠色拉桿往上推，出發囉！', 'Push up the green lever.', 'lever', 'click-latch'],
  wheel: ['發車', 'Go', '點方向盤，公車出發！', 'Tap the wheel to start.', 'wheel', 'pedal'],
  beacon: ['開警示燈','Beacon','點亮車頂的警示燈。','Turn on the beacon.', 'beacon','click-latch'],
  green: ['看綠燈','Green','綠燈亮了，點綠燈。','Find the green light.','green','bell'],
  red: ['紅燈停','Red light','紅燈了，踩一下煞車。','Red light. Press the brake.', 'brake','pedal'],
  bell: ['按鈴','Bell','叮咚！按一下鈴。','Ring the bell.', 'bell','bell'],
  slow: ['慢一點','Slow','前面有個彎，輕踩煞車。','Slow down for the bend.', 'brake','pedal'],
  rain: ['雨天慢行','Wet road','下雨了，踩煞車慢慢開。','Rain ahead. Slow down.', 'brake','pedal'],
  light: ['開燈','Lights','天暗了，打開車燈。','Turn on the lights.', 'light','lamp'],
  brake: ['停車','Stop','快到了，踩下紅色煞車。','Press the red brake to stop.', 'brake','pedal'],
  left: ['向左轉','Turn left','往左邊轉，跟著箭頭走。','Turn left. Follow the arrow.', 'left','snap'],
  right: ['向右轉','Turn right','往右邊轉，跟著箭頭走。','Turn right. Follow the arrow.', 'right','snap'],
  open: ['開門','Open','停好了，把車門打開吧。','All stopped. Open the doors.', 'open','door-open'],
  close: ['關門','Close','大家都站好了，關門囉。','Everyone is clear. Close the doors.', 'close','door-close'],
  board: ['上車','Board','點一下等車的朋友。','Tap the waiting friend.', 'friend','tap'],
  exit: ['下車','Get off','點一下車上的朋友，讓他先下車。','Tap the rider to let them off.', 'friend','tap'],
  case: ['提行李','Bags','把行李放上車。','Put the bag on board.', 'case','lift'],
  cake: ['拿蛋糕','Cake','別忘了草莓蛋糕！','Pick up the strawberry cake.', 'cake','lift'],
  kitten: ['接小貓','Kitten','小貓在這裡，輕輕點牠。','Gently tap the kitten.', 'kitten','cat-purr'],
  ladder: ['架梯子','Ladder','小貓在高處，先架好梯子。','Set up the ladder first.', 'ladder','clunk'],
  cone: ['放三角錐','Cone','放好三角錐，提醒大家繞路。','Put down a cone.', 'cone','thud'],
  hydrant: ['接水','Water','找到紅色消防栓，接上水帶。','Connect to the red hydrant.', 'hydrant','couple'],
  hose: ['瞄準','Spray','對準小火苗，按住就能噴水。','Hold the flame to spray water.', 'flame','splash'],
  batons: ['舉起棒子','Guide','把指揮棒往上推，地勤車出發！','Slide the batons up to start.', 'batons','click-latch'],
  salute: ['揮揮棒子','Wave','把指揮棒往上舉，跟飛機打招呼。','Raise the batons to wave to the plane.', 'batons','wind'],
  chocks: ['擋住輪子','Chocks','把黃色輪擋放到拖車輪子旁。','Put the chocks by the cart wheels.', 'chocks','clunk'],
  bag: ['裝行李','Suitcase','把行李箱放上拖車。','Put the suitcase on the cart.', 'bag','lift'],
  parcel: ['送郵包','Parcel','把綁了繩子的郵包放上拖車。','Find the tied parcel for the cart.', 'parcel','thud'],
  meal: ['送點心','Snack','把蛋糕送上拖車，飛機快起飛了。','Load the cake before takeoff.', 'cake','lift'],
  tow: ['接拖車','Hitch','往左推，把拖車接上地勤車。','Push left to hitch the cart.', 'cart','couple'],
  chime: ['按鈴出發','Chime','按下鈴鐺，垃圾車出發囉！','Ring the bell to start the truck.', 'bell','bell'],
  bin: ['推到車邊','Roll bin','把綠色桶子推到垃圾車旁邊。','Roll the green bin to the truck.', 'bin','thud'],
  liftBin: ['升起桶子','Lift bin','把桶子往上推。','Slide the bin up.', 'bin','clunk'],
  bottle: ['收空瓶','Bottles','找找空瓶子，放進回收桶。','Find the empty bottle for the bin.', 'bottle','snap'],
  paper: ['收報紙','Paper','把舊報紙放進回收桶。','Put the old newspapers in the bin.', 'paper','paper'],
  towPaper: ['搬上車','Load','把整捆報紙往左推上車。','Slide the stack of papers to the left.', 'paper','paper'],
  broom: ['掃落葉','Sweep','拿掃把，把落葉掃成一堆。','Take the broom to the leaves.', 'broom','leaf'],
  leaf: ['裝落葉','Leaves','把落葉放進桶子裡。','Put the leaves into the bin.', 'leaf','leaf'],
  dispatch: ['亮燈出發','Lights on','點一下警示燈，救護車要出發了。','Tap the beacon to set off.', 'beacon','lamp'],
  bandage: ['收貼布','Bandage','把貼布放進急救箱。','Pack the bandage in the kit.', 'bandage','snap'],
  kit: ['送急救箱','Load kit','把急救箱送上救護車。','Load the first aid kit.', 'kit','click-latch'],
  ice: ['找冰袋','Ice pack','救護員需要冰袋，幫忙放進急救箱。','Pack the ice pack for the crew.', 'ice','snap'],
  blanket: ['送毛毯','Blanket','朋友在等車，拿毛毯給他吧。','Bring a blanket to your friend.', 'blanket','lift'],
  stretcher: ['推擔架床','Roll left','往左推，把擔架床推到車邊。','Roll the stretcher left to the ambulance.', 'stretcher','couple'],
  doorbell: ['按門鈴','Ring bell','診所到了，按一下門鈴。','Ring the clinic doorbell.', 'bell','door-bell'],
  handoff: ['交給朋友','Give kit','把急救箱交給診所的朋友。','Give the kit to your friend at the clinic.', 'kit','lift'],
  heart: ['送愛心','Kindness','把愛心送給朋友吧！','Give your friend a heart.', 'heart','star-2'],
};

// 看樣品配對，既可拖進指定位置，也可輕點完成。每一組是「目的地、另一個選項」。
export const MATCH = {
  chocks:['cart','cone'], bag:['cart','parcel'], parcel:['cart','bag'], meal:['cart','bag'],
  bin:['vehicle','paper'], bottle:['bin','paper'], paper:['bin','bottle'], broom:['leaf','cone'], leaf:['bin','bottle'],
  bandage:['kit','ice'], kit:['vehicle','cart'], ice:['kit','blanket'], blanket:['friend','kit'], heart:['friend','bell'], handoff:['friend','bag'],
};
export const SLIDES = {
  batons:['y',-90], salute:['y',-90], liftBin:['y',-105],
  tow:['x',-125], towPaper:['x',-125], stretcher:['x',-125],
};
