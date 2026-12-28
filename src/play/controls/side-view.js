// 開門時窗戶裡的畫面：月台側面、車廂、兩片車門，朋友一個一個走進去，車窗上多一張臉。
// 整組掛在一個看不見的底座上一起淡入淡出。底座的原點是「月台邊緣那條線、畫面正中間」。
const P = 'ride-train/', S = 'ride-train/side-people#';
const EDGE = 0.726;                                        // 月台邊緣在底圖高度的哪裡
// 車身圖 1536×640：門洞中心 (780, 336)、門洞底 515，中間兩扇窗的中心在 446、1106，窗底 394
const K = 1240 / 1536, BODY = -8 - (515 - 320) * K, DOOR = { x: 12 * K, y: BODY + 16 * K, w: 144 * K };
const FEET = 74, KID = { w: 140, h: 216 };
const SEATS = [446 - 52, 1106, 446 + 52].map(x => ({ x: (x - 768) * K, y: BODY + (394 - 320) * K - 86 }));

export function createSideView({ stage, z = 5 }) {
  const layer = stage.layer('side', { z });
  const root = layer.actor('', { land: ['C', 'T', 0, 402], port: ['C', 'T', 0, 830], w: 4, h: 4, z: 0, live: true, alpha: 0, name: 'side' });
  const group = (z2, name) => { const g = layer.actor('', { land: ['C', 'C', 0, 0], port: ['C', 'C', 0, 0], w: 4, h: 4, z: z2, name }); root.add(g); return g; };
  const wide = { land: 1680, port: 1700 }, drop = w => w * 896 / 1536 * (0.5 - EDGE);
  const ground = (z2, name) => { const g = layer.actor(`${P}side`, { land: ['C', 'C', 0, drop(wide.land)], port: ['C', 'C', 0, drop(wide.port)], w: wide, z: z2, name }); root.add(g); return g; };
  const platform=ground(0, 'platform'), train = group(1, 'side-train'), floor = ground(2, 'floor'), people = group(3, 'people');
  floor.el.style.clipPath = `inset(${EDGE * 100}% 0 0 0)`;                       // 月台蓋住車輪
  const size = () => {
    const v=stage.view, k=v.land ? .92 : .8;
    train.set({ scale:k }); people.set({ scale:k });
    // 同時放大月台的前後兩層，地面接到儀表板下方，門檻和乘客腳底維持在同一條線上。
    const edge=v.safe.t+(v.land?402:830);
    const width=Math.max(v.land?1680:1700, v.w+8, (v.h-edge-(v.land?193:225)) / (1-EDGE) * 1536 / 896);
    for (const tile of [platform,floor]) {
      tile.resize(width);
      tile.opts.land[3]=tile.opts.port[3]=drop(width);
      void tile.to({x:0,y:drop(width)},0);
    }
  }; size(); stage.onLayout(size);
  // 車身左右各再接一節，寬螢幕才看不到車尾
  for (const n of [-1, 0, 1]) { const b = layer.actor(`${P}side-train#body`, { land: ['C', 'C', n * 1238, BODY], w: 1240, z: 0, name: 'side-body' }); train.add(b); }
  const doors = [-1, 1].map(sign => { const d = layer.actor(`${P}side-train#door-${sign < 0 ? 'l' : 'r'}`, { land: ['C', 'C', DOOR.x + sign * DOOR.w / 2, DOOR.y], w: DOOR.w, z: 2, live: true, name: 'side-door' }); train.add(d); d.sign = sign; return d; });
  let shown = false, run = 0, extras = []; root.hide();
  const slide = (open, ms) => { for (const d of doors) void d.to({ x: DOOR.x + d.sign * DOOR.w * (open ? 1.46 : 0.5) }, ms, 'inOut'); };
  const clear = () => { for (const a of extras) a.remove(); extras = []; };

  return {
    get shown() { return shown; }, root,
    /** 門打開，friends 是三位乘客的編號（1～6），seconds 秒內全部坐好。 */
    open({ friends, seconds = 3.7, onIn }) {
      const mine = ++run; shown = true; clear(); slide(false, 0);
      root.show(); void root.to({ alpha: 1 }, 400); void stage.wait(260).then(() => mine === run && slide(true, 380));
      const each = (seconds - 0.7) / friends.length * 1000;
      friends.forEach((n, k) => {
        const left = k % 2 === 0, from = left ? -210 - k * 60 : 230, kid = layer.actor(`${S}p${n}-stand`, { w: KID.w, z: 10 + k, live: true, name: `friend-${k + 1}` }); people.add(kid); kid.set({ x: from, y: FEET - KID.h / 2 }); extras.push(kid);
        void (async () => {
          await stage.wait(420 + k * each); if (mine !== run) return;
          kid.set({ flip: !left }); kid.clip(`${S}p${n}-walk`, { fps: 7 }); await kid.to({ x: DOOR.x, y: FEET - KID.h / 2 - 16 }, each * 0.7, 'inOut'); if (mine !== run) return;
          await kid.to({ y: -KID.h / 2 - 22, scale: 0.92 }, each * 0.17, 'out'); if (mine !== run) return;         // 踏上車
          await kid.to({ x: DOOR.x + (left ? -40 : 40), scale: 0.84, alpha: 0 }, each * 0.13, 'in'); if (mine !== run) return;
          const face = layer.actor(`${S}p${n}-sit`, { land: ['C', 'C', SEATS[k].x, SEATS[k].y], w: 112, z: 1, name: `seated-${k + 1}` }); train.add(face); extras.push(face); void face.pop(); onIn?.(k + 1);
        })();
      });
    },
    /** 門關上，窗戶換回前面的鐵道。 */
    close() {
      if (!shown) return; const mine = ++run; slide(false, 300);
      void stage.wait(380).then(() => { if (mine !== run) return; void root.to({ alpha: 0 }, 400).then(() => { if (mine !== run) return; shown = false; root.hide(); clear(); }); });
    },
  };
}
