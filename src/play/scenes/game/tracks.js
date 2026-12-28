import { lessonBoard } from '../../toys/lesson-board.js';
import { samplePath } from '../../stage/math.js';
import './tracks.css';

export const packs = ['coach', 'party'], via = 'train';
export const create = ctx => lessonBoard(ctx, 'tracks', 'workbench', arrive);

// 以一格為單位。彎道從入口沿四分之一圓到出口，前後車依各自的里程過彎。
// 用軌道上的位置百分比，轉螢幕時不用猜上一次的像素比例。
function route(q) {
  const points = [[-.55, .5], [0, .5]];
  for (const [i, cell] of q.path.entries()) {
    const x = cell % q.columns + .5, y = Math.floor(cell / q.columns) + .5;
    const step = (q.path[i+1] ?? cell+1) - cell;
    const dx = Math.abs(step) === 1 ? step / 2 : 0, dy = dx ? 0 : Math.sign(step) / 2;
    if (q.tiles[cell].kind === 'curve') {
      const [px, py] = points.at(-1);
      const cx = px + dx, cy = py + dy;
      for (let j=1; j<12; j++) {
        const angle = j * Math.PI / 24;
        points.push([cx - dx*Math.cos(angle) + (x-px)*Math.sin(angle),
          cy - dy*Math.cos(angle) + (y-py)*Math.sin(angle)]);
      }
    }
    points.push([x+dx, y+dy]);
  }
  return samplePath(points, 144, { smooth:false });
}

async function arrive({ stage, box, q, sfx }) {
  const cars = box.querySelectorAll('.track-vehicle i'), path = route(q);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = calm ? 0 : 1550 + 155*q.path.length;
  for (const [index, car] of cars.entries()) {
    // 車尾和車頭相距 .39 格。直線轉回來時避免從 180 度繞一大圈。
    let angle = 0;
    const frames = path.map((_,i) => {
      const distance = .72 + (path.total - .78)*i/(path.length-1) - index*.39;
      const p = path[Math.round(distance/path.total*(path.length-1))];
      angle += ((p.rot - angle + 540) % 360) - 180;
      return { left: (100*p.x/q.columns)+'%', top:(100*p.y/q.rows)+'%', rotate:angle+'deg' };
    });
    stage.animate(car,calm ? frames.slice(-1) : frames,{duration,fill:'forwards',easing:'ease-in-out'});
  }
  sfx.play('whistle-short');
  await stage.wait(duration);
  sfx.play('bell');
  await stage.wait(calm ? 850 : 420);
}
