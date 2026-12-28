// Ported from Taiwan Train Math 1.11.0 (src/activities.js), Copyright 2026 mars-tw.
// Code: Apache-2.0; original educational text: CC-BY-4.0.
// Changed for the academy: header added, "?v=1.11.0" import cache queries removed, line endings normalised; logic unchanged.
// See public/licenses/taiwan-train-math/NOTICE.txt.

import { SHAPES, clockLabel } from "./engine.js";
import { t } from "../../shared/i18n.js";
import { tx } from "./room-text.js";
import { appUrl } from "../../shared/paths.js";
import { kit, picture, engine, numberWagon } from "./room-art.js";

const escapeText = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export function patternToken(q, value) {
  return q.kind === "number"
    ? `<span class="pattern-number">${numberWagon(value)}</span>`
    : `<span class="pattern-shape shape-${value}" aria-label="${escapeText(tx(SHAPES[value].name))}">${kit(value)}</span>`;
}
export function patternName(q, value) {
  return q.kind === "number" ? t("數字 {n}", { n: value }) : tx(SHAPES[value].name);
}
export function clockFace(q) {
  const label = escapeText(q.minute ? t("車站類比時鐘：短時針在 {a} 與 {b} 之間，長分針指向 {m}", { a: q.hour, b: q.hour === 12 ? 1 : q.hour + 1, m: 6 }) : t("車站類比時鐘：短時針在 {h}，長分針指向 {m}", { h: q.hour, m: 12 }));
  const numbers = Array.from({ length:12 }, (_,i) => {
    const angle = (i+1)*Math.PI/6;
    return '<b style="left:'+(50+31*Math.sin(angle))+'%;top:'+(50-31*Math.cos(angle))+'%">'+(i+1)+'</b>';
  }).join('');
  const hand = (kind,angle) => '<img alt="" class="'+kind+'-hand" src="'+appUrl('art/r54/hand-'+kind+'.webp')+'" style="transform:rotate('+angle+'deg)">';
  return '<div class="station-clock" role="img" aria-label="'+label+'">'+picture('clock','dial')+numbers
    + hand('hour',(q.hour%12)*30+q.minute/2) + hand('minute',q.minute*6)+'</div>';
}
export function activityScene(q, trip, { byId, image, esc }) {
  if (q.game === "pattern")
    return `<div class="pattern-stage"><span class="stage-label">${t(q.kind === "number" ? "看看相鄰車廂，每次多了多少？" : "形狀和顏色一起看，找出重複的一組")}</span><div class="pattern-track">${engine("pattern-engine")}${q.sequence.map((value, i) => `<div class="pattern-carriage rail-car kind-${q.kind}" aria-label="${escapeText(t("第 {n} 節，{name}", { n: i + 1, name: patternName(q, value) }))}">${patternToken(q, value)}</div>`).join("")}<div class="pattern-carriage rail-car ${trip.solved ? `kind-${q.kind} is-answer` : "missing"}" aria-label="${escapeText(t("下一節待填車廂"))}">${trip.solved ? patternToken(q, q.answer) : "<b>?</b>"}</div></div></div>`;
  if (q.game === "memory")
    return `<div class="memory-stage"><div class="memory-status">${t("找到 {found} / {total} 對", { found: trip.memory.matched.length / 2, total: q.pairs.length })} · ${t(trip.memoryPeek ? "一起看看，按「記住了」再配對" : "點兩張卡看看")}</div><div class="memory-grid pairs-${q.pairs.length}">${q.deck
      .map((id, i) => {
        const matched = trip.memory.matched.includes(i),
          shown = matched || trip.memory.open.includes(i) || trip.memoryPeek,
          train = byId(id);
        return `<button class="memory-card ${shown ? "revealed" : ""} ${matched ? "matched" : ""}" data-memory="${i}" ${trip.solved || matched || trip.memoryPeek || trip.memory.open.includes(i) || trip.memory.open.length === 2 ? "disabled" : ""} aria-label="${esc(shown ? t(matched ? "第 {n} 張，{name}，已配對" : "第 {n} 張，{name}", { n: i + 1, name: tx(train.cardLabel) }) : t("第 {n} 張，翻開列車卡", { n: i + 1 }))}">${shown ? `${image(train)}<strong>${esc(tx(train.name))}</strong><small>${esc(tx(train.model))}</small>${matched ? '<span class="memory-check" aria-hidden="true">✓</span>' : ""}` : `<span class="memory-back">${kit("train")}</span><small>${t("第 {n} 張", { n: i + 1 })}</small>`}</button>`;
      })
      .join(
        "",
      )}</div>${trip.memoryPeek ? `<button id="memory-hide" class="secondary-btn">${t("記住了，開始配對 →")}</button>` : trip.memory.open.length === 2 ? `<p>${t("這兩張不一樣，慢慢記住它們的位置。")}</p><button id="memory-hide" class="secondary-btn">${t("再試一組 ↺")}</button>` : `<p class="memory-help">${t("相同的兩張會留在車庫，沒有時間限制。")}</p>`}</div>`;
  if (q.game === "clock")
    return `<div class="clock-stage"><span class="stage-label">${t("看短時針，再看長分針")}</span>${clockFace(q)}<div class="clock-key"><span><i class="hand-key hour"></i>${t("短短的：時針")}</span><span><i class="hand-key minute"></i>${t("長長的：分針")}</span></div>${trip.solved ? `<strong class="clock-result">${t("列車在 {time} 出發", { time: tx(clockLabel(q.answer)) })}</strong>` : ""}</div>`;
  return "";
}
