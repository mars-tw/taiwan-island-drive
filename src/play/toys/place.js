// 場景使用同一座舞台。畫面上的玩具收 DOM 點擊，阿路、房子和示範手仍由舞台控制。
import './place.css';
import { appUrl } from '../../shared/paths.js';

export function place(ctx, path) {
  const { stage, id, input, voice, hand, coach, progress, bus, sfx, buzz, go, celebrate } = ctx;
  const root = document.createElement('div'), game = id.split('/').at(-1);
  root.id = 'academy-lobby';
  root.className = 'academy-game art-r4 art-r5 art-r6 art-r7 art-r8';
  root.dataset.kind = id.startsWith('game/') ? 'game' : id.replace('/', '-');
  root.dataset.game = game;
  root.dataset.paper = '';
  stage.root.append(root);
  const background = (file) => { root.style.backgroundImage = 'url("' + appUrl(file) + '")'; };
  background(path);
  let ended = false;
  const protect = e => {
    if (!input.enabled || stage.frozen || ended) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  root.addEventListener('pointerdown', protect, true);
  root.addEventListener('click', protect, true);
  root.addEventListener('pointerdown', e => {
    const hit = !!e.target.closest('button,[data-hold],input');
    bus.emit('touch', { box: input, hit });
    if (hit) { sfx.play('tap'); buzz('tap'); }
  });
  root.addEventListener('contextmenu', e => e.preventDefault());
  function guide(text, target, hold = false) {
    const demo = () => {
      const node = target?.();
      if (!node || node.disabled || !node.isConnected) return;
      const r = node.getBoundingClientRect(), u = stage.view.unit;
      if (!r.width || !r.height) return;
      const point = { x: (r.left + r.width / 2) / u, y: (r.top + r.height / 2) / u };
      return hold ? hand.hold(point) : hand.tap(point);
    };
    if (!ended && !stage.dead) coach.guide({ text, demo });
  }
  async function done() {
    if (ended || stage.dead) return;
    ended = true; coach.quiet(); voice.stop();
    const math = id.startsWith('game/');
    const reward = math && game !== 'dispatch' ? progress.finishRound(game) : null;
    if (!reward) progress.log(math ? 'math:dispatch' : game);
    await stage.wait(850);
    await celebrate(math ? { game, stamps: reward?.stamps || 1 } : { stars: 3, say: 'win/done' });
    await go(math ? 'mathtrain' : 'island', math ? { done: game } : { from: id });
  }
  return { root, background, guide, done };
}

export function stand(ctx) {
  const actor = ctx.coach.stand({ land: ['R','B',-106,-132], port: ['R','B',-106,-148], w: 206 });
  // 舞台按安全區縮放。直接把阿路的左右與上下邊界換成點，讓木牌和乘客都能避開他。
  const reserve = ({ unit, land }) => {
    const [, , x, y] = land ? actor.opts.land : actor.opts.port;
    const style = ctx.stage.root.style;
    style.setProperty('--alu-side', Math.ceil((actor.size.w / 2 - x) * unit + 8) + 'px');
    style.setProperty('--alu-top', Math.ceil((actor.size.h / 2 - y) * unit + 8) + 'px');
  };
  reserve(ctx.stage.view);
  ctx.stage.onLayout(reserve);
  return actor;
}
