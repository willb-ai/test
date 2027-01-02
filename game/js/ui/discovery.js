// A checkpoint opens a chapter for play. Only a result opens its illustrations and account.
import { LEVELS } from '../levels/index.js';

// The menu inspection URL must never change the player's saved settings.
const previews = new WeakSet();
export function previewChapters(progress) { previews.add(progress); }

export function revealed(progress, i) {
  return previews.has(progress) || !!(progress?.settings?.unlockAll || progress?.results?.[i]);
}

export function playable(progress, i) {
  return i === 0 || i <= progress?.unlocked || i === progress?.last?.level || revealed(progress, i);
}

export function chapterLabel(progress, i) {
  const { num, title } = LEVELS[i];
  return revealed(progress, i) ? `${num}. ${title}` : `Chapter ${num}`;
}

// A save can have gaps after jumping to a chapter. Never infer a route from its highest number.
export function journey(progress, current) {
  const indices = LEVELS.map((_, i) => i).filter(i => i === current || revealed(progress, i));
  return indices.length ? indices : [0];
}

export function arrival(progress, meta) {
  const i = LEVELS.findIndex(l => l.id === meta.id);
  if (i < 0 || revealed(progress, i)) return meta;
  return { num: meta.num, title: meta.place, date: meta.date?.split(' – ')[0] };
}
