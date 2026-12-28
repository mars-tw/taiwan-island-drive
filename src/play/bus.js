// 整個遊戲只有這一條事件：'progress' | 'freeze' | 'language' | 'mute' | 'layout' | 'touch' | 'scene'
const map = new Map();
export const bus = {
  on(name, fn) { (map.get(name) || map.set(name, new Set()).get(name)).add(fn); return () => map.get(name)?.delete(fn); },
  emit(name, detail) { for (const fn of [...(map.get(name) || [])]) try { fn(detail); } catch (error) { console.error(error); } },
};
