// 每間教室用自己的背景、操作物和提示。出題、批改與接續一律交給同一個 round。
import { playGame } from './round.js';
import { place, stand } from './place.js';
import { act, roundGuide } from '../../games/math/room-play.js';
import { isNumberTrip, spokenNumberQuestion } from '../../games/math/number-trips.js';
import { tx } from '../../games/math/room-text.js';
import { t, localized } from '../../shared/i18n.js';
import { kit } from '../../games/math/room-art.js';
import { scene, choices, DATA_ACTIONS, ID_ACTIONS, PRIMARY, DOCK_RESET } from '../../games/math/scene-parts.js';
import { evaluateProgram, weightTotal } from '../../games/math/workshop.js';
import { trackConnected } from '../../games/math/adventure.js';
import { ticketTotals } from '../../games/math/tickets.js';

const drum = { circle: 'drum-a', square: 'drum-b', triangle: 'drum-c', diamond: 'drum-d' };
export const auto = {
  sharing: (q, r) => r.shares.reduce((a,b) => a+b, 0) === q.total,
  balance: (q, r) => weightTotal(q, r.workshop.weights) >= q.target,
  boarding: (q, r) => !!r.boardingInput && (String(q.answer) === r.boardingInput || !String(q.answer).startsWith(r.boardingInput)),
  tickets: (q, r) => ticketTotals(q, r.tickets.assignments)?.every((n,i) => n >= q.tickets[i].fare),
  luggage: (q, r) => !r.explorer.luggageAssignments.includes(null),
  tracks: (q, r) => trackConnected(q, r.rotations),
  mosaic: (q, r) => q.answer.every((c,i) => c === r.discovery.mosaicCells[i]),
};
function actionFor(b) {
  if (b.dataset.room === 'count-step') return ['count-step'];
  if (ID_ACTIONS.includes(b.id) || b.id === 'program-run') return [b.id];
  for (const [key,type] of DATA_ACTIONS) if (b.dataset[key] !== undefined) return [type, b.dataset[key]];
  return [];
}

// 迷宮和方向指令沿著可通行的路示範一步，手指不會指向牆。
export function nextTurn(q, at) {
  const queue = [[at,null]], seen = new Set([at]);
  for (const [cell,first] of queue) {
    if (cell === q.finish) return first;
    for (const [bit,step,word] of [[1,-q.columns,'up'],[2,1,'right'],[4,q.columns,'down'],[8,-1,'left']]) {
      const n = cell + step;
      if ((q.walls[cell] & bit) || n < 0 || n >= q.walls.length || seen.has(n)) continue;
      seen.add(n); queue.push([n,first || word]);
    }
  }
}

export function demonstrate(game, q, r, find) {
  const data = (name,v) => find('[data-' + name + '="' + v + '"]');
  if (game === 'count') return find('.person:not(.counted)') || data('answer', q.count);
  if (isNumberTrip(game) && r.attempts >= 2 && r.countStep < (game==='missing-car'?1:q.answer)) return find('.number-help');
  if (game === 'maze') return data('maze-direction',nextTurn(q,r.explorer.mazePosition));
  if (game === 'program') {
    const cmds = r.workshop.commands, run = cmds.length && evaluateProgram(q,cmds);
    if (run?.arrived) return find('#program-run');
    if (run?.blocked || cmds.length === q.maxCommands) return find('#program-reset');
    return data('program-direction', nextTurn(q,run ? run.position : q.start));
  }
  if (game === 'tracks') return data('rotate', q.tiles.findIndex((v,i) => v.kind !== 'empty' && (v.solution-r.rotations[i]) % (v.kind === 'straight' ? 2 : 4)));
  if (game === 'sharing') {
    const i = r.shares.findIndex((n,j) => n > q.answer[j]);
    return i < 0 ? data('share',r.shares.indexOf(Math.min(...r.shares))) : data('return-snack', i);
  }
  if (game === 'balance') {
    const left = q.target - weightTotal(q,r.workshop.weights);
    const can = new Set([0]);
    const spare = q.maxBoxes - r.workshop.weights.length;
    for (let i = 1; i < spare; i++) for (const n of [...can]) for (const w of q.allowedWeights) can.add(n+w);
    const weight = spare > 0 && [...q.allowedWeights].reverse().find(w => can.has(left-w));
    return weight ? data('balance-weight',weight) : find('[data-balance-remove]');
  }
  if (game === 'luggage') {
    const s = r.explorer;
    if (s.luggageSelected != null) return data('luggage-bin', q.answer[s.luggageSelected]);
    return data('luggage-item', s.luggageAssignments.findIndex((x,i)=>x !== q.answer[i]));
  }
  if (game === 'mosaic') {
    const i = q.answer.findIndex((v,j) => r.discovery.mosaicCells[j] !== v);
    return q.answer[i] === r.discovery.mosaicColor ? data('mosaic-cell',i) : data('mosaic-color',q.answer[i]) || data('mosaic-cell',i);
  }
  if (game === 'boarding') {
    const s = r.boardingInput;
    return data('digit', String(q.answer).startsWith(s) ? String(q.answer)[s.length] : 'clear');
  }
  if (game === 'treasure') return data('find',q.items.findIndex((v,i)=>v===q.target&&!r.found.has(i)));
  if (game === 'differences') return data('difference-cell',q.differences.find(i=>!r.discovery.differencesFound.has(i)));
  if (game === 'tickets') {
    const {activeTicket:i, assignments:a}=r.tickets, totals=ticketTotals(q,a);
    const due=q.tickets[i].fare-totals[i];
    if (due<0) return data('ticket-remove',a.indexOf(i));
    if (!due) return data('ticket-select',totals.findIndex((v,j)=>v!==q.tickets[j].fare));
    const can = q.wallet.map((v,j) => a[j] == null && v.value <= due ? v.value : 0);
    return Math.max(...can) ? data('ticket-pay',can.indexOf(Math.max(...can))) : find('#tickets-reset');
  }
  return data('answer',q.answer);
}

export function lessonBoard(ctx, game, layout, playArrival) {
  const { root } = place(ctx, 'play/places/' + game + '.webp');
  root.dataset.layout = layout;
  stand(ctx);
  const box = document.createElement('section');
  box.id = 'math-room'; root.append(box);
  const find = selector => box.querySelector(selector);
  return playGame(ctx,game,table => {
    const { round:r, stage, voice, coach, hand, sfx } = table;
    let serial = 0, interacted = false;
    const prompt = line => tx(line).replace(/個葉子/g, '片葉子').replace(/個星星/g, '顆星星');
    function render(q) {
      const title = prompt(roundGuide(r).title);
      box.innerHTML = '<section class="room-page room-play"><div class="room-body"><div class="question-head"><h1 id="room-question-title"></h1></div><div class="game-stage" id="room-stage">' + scene(r) +
        '</div></div><footer class="room-dock">' + choices(r) + '<div class="room-dock-actions"></div></footer></section>';
      const page = box.firstElementChild;
      page.dataset.game = game; page.dataset.solved = String(r.solved);
      const sign = find('#room-question-title');
      sign.textContent = title;
      if (game === 'tracks') {
        sign.textContent = r.solved
          ? localized('小火車出發！','Off we go!')
          : localized('點軌道，轉一轉','Tap to turn');
      }
      // 尋寶樣本放到題目牌上，和下面真的可以拿起來的物品分開。
      if (game === 'treasure') {
        const sample = find('.treasure-toolbar .rk');
        if (sample) sign.prepend(sample);
      }
      // 餐盤上方已有名字。按鈕留短句，讀屏仍保留完整的給予對象。
      if (game === 'sharing') {
        for (const button of box.querySelectorAll('button[data-share]')) {
          button.setAttribute('aria-label', button.textContent);
          button.textContent = localized('分一份', 'Give 1');
        }
      }
      const dock = find('.room-dock-actions'), reset = DOCK_RESET[game], primary = PRIMARY[game] && find('#'+PRIMARY[game]);
      if (reset) {
        const button = find('#'+reset[0]);
        if (button) { button.setAttribute('aria-label',t(reset[1])); button.innerHTML = kit('arrow','rk-arrow',3); dock.append(button); }
      }
      if (primary) {
        if (game === 'program') { primary.innerHTML = kit('go','rk-arrow'); dock.append(primary); }
        else primary.remove();
      }
      for (const b of box.querySelectorAll('button')) {
        const [type,val] = actionFor(b);
        b.type = 'button'; b.dataset.tapKey = [game, r.index, type, val].join('-');
      }
      const field = find('input');
      if (field) field.readOnly = true;
    }
    function demo() {
      const button = demonstrate(game,table.q,r,find);
      if (!button || button.disabled || !button.offsetWidth) return;
      const b = button.getBoundingClientRect(), u = stage.view.unit;
      return hand.tap({ x:(b.x+b.width/2)/u, y:(b.y+b.height/2)/u });
    }
    function hear(q) {
      return prompt(isNumberTrip(game) ? spokenNumberQuestion(q) : roundGuide(r).title);
    }
    function submit(type, value) {
      if (table.locked || stage.frozen || r.programRunning) return;
      const out = act(r,{type,value});
      if (out.kind === 'noop') return;
      interacted = true;
      if (type === 'count') void voice.say('num/'+r.counted.size, {}, { force:true });
      if (game === 'pattern' && drum[value]) sfx.play(drum[value]);
      if (out.kind === 'run') {
        void table.hold(async () => {
          for (const [i,position] of out.run.trace.entries()) {
            act(r,{type:'program-step', value:{position,trace:out.run.trace.slice(0,i+1)}});
            render(table.q); await stage.wait(360);
          }
        }).then(() => {
          if (!stage.dead) finish(act(r,{type:'program-done',value:out.run}));
        });
        return;
      }
      finish(out);
    }
    function finish(out) {
      render(table.q);
      if (r.solved) { table.complete(); return; }
      if (out.kind === 'wrong' || out.kind === 'blocked') {
        interacted = false; table.miss(); void voice.read(tx(out.message),{demo});
        if (game === 'boarding') { r.boardingInput=''; render(table.q); }
        if (game === 'balance') box.querySelector('.balance-stage')?.setAttribute('data-tilted','true');
      } else if (out.kind === 'counted' && r.countStep) void voice.say('num/'+r.countStep);
      table.check();
    }
    function keys(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || table.locked || stage.frozen || !ctx.input.enabled) return;
      const direction = {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[e.key];
      if (direction && (game==='maze' || game==='program')) submit(game==='maze'?'maze':'program-direction',direction);
      else if (game==='program' && e.key==='Enter') submit('program-run');
      else if (game==='boarding' && (/^[0-9]$/.test(e.key) || e.key==='Backspace')) submit('digit',e.key==='Backspace'?'backspace':e.key);
      else if (/^[0-9]$/.test(e.key) && find('[data-answer="'+e.key+'"]')) submit('answer',e.key);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown',keys);
    box.addEventListener('click',e => {
      const b=e.target.closest('button'); if (!b || b.disabled) return;
      const [type,value]=actionFor(b); if (type) submit(type,value);
    });
    return {
      ask(q, {resume}) {
        serial++; interacted=!!resume; render(q);
        if (game === 'pattern' && q.kind === 'shape') {
          const turn = serial;
          q.sequence.forEach((key,i)=>stage.after(350+i*440,()=>{
            if (turn !== serial || interacted || !drum[key]) return;
            sfx.play(drum[key]);
            const item = box.querySelectorAll('.pattern-carriage')[i];
            item?.animate([{filter:'brightness(1.45)'},{filter:'none'}],{duration:410});
          }));
        }
        return {text:hear(q),demo};
      },
      judge(q) {
        return interacted && auto[game]?.(q,r) ? {right:()=>submit(PRIMARY[game]),ms:game === 'boarding' ? 1350 : 730} : {};
      },
      help:demo, hint:demo,
      async win(q) {
        serial++; box.dataset.success = '';
        if (game === 'balance') sfx.play('scale-ding');
        ctx.buzz('tap');
        if (playArrival) await playArrival({ stage, box, q, sfx });
        else await stage.wait(850);
        delete box.dataset.success;
      },
      leave() { window.removeEventListener('keydown',keys); if (r.programRunning) act(r,{type:'program-stop'}); coach.quiet(); voice.stop(); },
    };
  });
}
