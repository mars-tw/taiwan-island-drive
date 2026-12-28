// 海岸實作課共用的短句。提示、朗讀和小手示範用同一個步驟代號。
import { getLanguage } from './i18n.js';

export const say = (zh, en) => getLanguage() === 'en' ? en : zh;
const prompts = {
  arrival: ['這一站到了！', 'We made it!'],
  delivery: ['出發囉！', 'Off we go!'],
  stopAtBay: ['到了，踩煞車停好。', 'Brake here to stop.'],
  steadyCake: ['等蛋糕站穩。', 'Let the cake settle.'],
  supportLeft: ['往左扶，扶正蛋糕。', 'Push the cake left.'],
  supportRight: ['往右扶，扶正蛋糕。', 'Push the cake right.'],
  turnRight: ['轉右邊。', 'Turn right.'],
  turnLeft: ['轉左邊。', 'Turn left.'],
  drive: ['踩綠色踏板，送蛋糕囉！', 'Tap the green pedal to drive.'],
  stopCrossing: ['先踩煞車，停在路口。', 'Brake at the crossing.'],
  depart: ['大家都過去了，出發！', 'All clear. Let’s go!'],
  waitFriends: ['等朋友走到對面。', 'Wait for your friends to cross.'],
  waitCar: ['有車來了，等一等。', 'Wait for the car.'],
  lookLeft: ['看左邊。', 'Look left.'],
  lookRight: ['看右邊。', 'Look right.'],
  match: ['找一樣的顏色和形狀。', 'Match the shape and color.'],
  go: ['按綠色踏板，到月台。', 'Go to the platform.'],
  brake: ['到站了，踩煞車。', 'Brake at the station.'],
  open: ['開門接朋友。', 'Open the door.'],
  choose: ['點點排第一個的朋友。', 'Tap the first friend in line.'],
  escort: ['點小手，陪朋友走到座位。', 'Tap the hand to walk together.'],
  retract: ['把踏板收起來。', 'Bring in the step.'],
  close: ['關上車門。', 'Close the door.'],
  ready: ['大家坐好了，出發！', 'Everyone is seated. Let’s go!'],
  wait: ['等一等。', 'Just a moment.'],
};
export const line = id => say(...prompts[id]);
