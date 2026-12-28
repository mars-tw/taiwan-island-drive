// 只查詢下一個能前進的動作。孩子移動了車廂、選錯線或重排後，都用現在的盤面重算。
import { currentTrain, switchesFor } from './switch-platform.js';
import { shuntingPrefix, movableCar } from './shunting-yard.js';
import { canMove, meetStatus, moveTrain, solveMeet } from './single-line-meet.js';

function switchTarget(round) {
  const train = currentTrain(round);
  if (!train) return null;
  const path = switchesFor(round.layout, train.target, round.switches);
  const change = Object.keys(path).find(id => path[id] !== round.switches[id]);
  return change ? `[data-switch="${change}"]` : '.rp-go';
}

function yardTarget(round, selected) {
  const prefix = shuntingPrefix(round);
  if (prefix === round.target.length) return null;
  let from, to;
  if (round.tracks.out.length > prefix) {
    // 放錯的先拉出來，讓出發線上只留下排對的車廂。
    from = 'out';
    to = round.tracks.a.length < round.tracks.b.length ? 'a' : 'b';
  } else {
    const wanted = round.target[prefix];
    from = round.tracks.a.includes(wanted) ? 'a' : 'b';
    to = movableCar(round, from) === wanted ? 'out' : (from === 'a' ? 'b' : 'a');
  }
  // 若已選到別條線，再點同一條就能先放下，避免移錯車廂。
  return `[data-track="${selected === from ? to : selected || from}"]`;
}

function meetTarget(round, pending) {
  if (meetStatus(round) === 'won') return null;
  // 綠燈只代表前方有空位。先確認這一步不會把兩邊的列車堵住。
  for (const { id } of round.trains) {
    if (pending && id !== pending) continue;
    const check = canMove(round, id);
    if (!check.ok) continue;
    for (const track of check.options) {
      const next = moveTrain(round, id, track);
      if (next.ok && Number.isFinite(solveMeet(next.round).moves)) {
        return pending ? `.rp-choose-${track}` : `button[data-train="${id}"]`;
      }
    }
  }
  return pending ? '.rp-choose-cancel' : '.rp-undo';
}

export function railTarget(name, game) {
  if (!game) return null;
  if (name === 'switch-platform') return switchTarget(game.round);
  if (name === 'shunting-yard') return yardTarget(game.round, game.selected);
  if (name === 'single-line-meet') return meetTarget(game.round, game.pending);
  // 算乘客與時刻表各自標記正確圖卡。答完後只剩開往下一站的木牌。
  return '.rp-controls .rp-answer.is-match, .rp-controls .rp-primary';
}
