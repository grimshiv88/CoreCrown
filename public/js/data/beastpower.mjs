// Monster-form powers. Every monster race has one power of its own that only its full monster body
// can use: the Dragonewt's fire comes from its dragon throat, the Slime's swallow needs its blob of
// gel. In humanoid form (data/game-data.mjs mayChangeForm, from level 100) the power sleeps, and it
// wakes again the moment they take monster form. Player races have none.
//
// A power is used like a skill (the same shape as data/skills.mjs skills, `unique` so it hits with
// whichever is stronger, ATK or MATK, as a Unique Skill does), on its own key (data/controls.mjs
// 'beast'). It grows with every evolution (stage 0-5): harder, wider, longer.
import { RACES } from './game-data.mjs';

// each: its name and icon, element, kind of blow (as skills), how foes it kills die (world/deaths.js),
// SP and rest, its numbers at stage 0 (`base`) and what each evolution adds (`grow`), and what it looks like
export const BEAST_POWERS = {
  goblin: { name: 'Ambush Pounce', icon: '🐾', element: 'Shadow', type: 'dash', how: 'pierce', sp: 10, cd: 14,
    base: { mult: 1.8, dist: 7 }, grow: { mult: 0.35, dist: 1 }, effect: 'poison',
    text: 'Drops low on all fours and leaps at the foe ahead, sinking dirty claws in. The wound festers with poison.' },
  slime: { name: 'Engulf', icon: '🫧', element: 'Water', type: 'strike', how: 'devour', sp: 12, cd: 18,
    base: { mult: 1.6, drain: 0.35 }, grow: { mult: 0.3, drain: 0.05 },
    text: 'The gel body surges over the foe in front and swallows it, healing the slime by part of the harm done.' },
  fairy: { name: 'Glimmer Dust', icon: '✨', element: 'Light', type: 'sweep', how: 'light', sp: 10, cd: 16,
    base: { mult: 0.8, radius: 4, hold: 4 }, grow: { mult: 0.2, radius: 0.6, hold: 0.5 },
    text: 'Beats its wings hard and showers glittering dust all around. Every foe it touches goes slow and dazed.' },
  lizardman: { name: 'Tail Sweep', icon: '🌊', element: 'Water', type: 'sweep', how: 'blunt', sp: 12, cd: 15,
    base: { mult: 1.4, radius: 3.5, stun: 1.2 }, grow: { mult: 0.3, radius: 0.4, stun: 0.15 },
    text: 'Spins and lashes the heavy tail round in a full circle, knocking every foe near it off its feet for a moment.' },
  naga: { name: 'Venom Spit', icon: '🧪', element: 'Water', type: 'bolt', how: 'poison', sp: 10, cd: 12,
    base: { mult: 1.5, reach: 14 }, grow: { mult: 0.3, reach: 2 }, effect: 'poison',
    text: 'Rears up on the serpent coils and spits a long jet of venom at a foe, which keeps burning through it after.' },
  dragonewt: { name: 'Dragon Breath', icon: '🔥', element: 'Fire', type: 'bolt', breath: true, how: 'fire', sp: 15, cd: 20,
    base: { mult: 2, reach: 20 }, grow: { mult: 0.45, reach: 4 }, effect: 'burn',
    text: 'Draws a deep breath and blasts a long cone of dragon fire from the throat. It burns every foe along it, hardest up close and weaker far off, and what it hits keeps burning.' },
};

// the power that belongs to this race's monster body (whatever form they are in now), or null
export const racePower = (race) => (RACES[race]?.side === 'monster' && BEAST_POWERS[race]) || null;
// may they use it right now? only a monster in monster form
export const inMonsterForm = (c) => !!c && c.side === 'monster' && c.form !== 'humanoid';

const r1 = (v) => Math.round(v * 100) / 100;
// The power as the world uses it, at this character's evolution, or null when they have none or are in
// humanoid form. `any` gives it even in humanoid form (to show it in the Skills window, greyed out).
export function beastPower(c, any = false) {
  const p = racePower(c?.race);
  if (!p || (!any && !inMonsterForm(c))) return null;
  const t = Math.max(0, Math.min(5, Math.floor(Number(c.stage) || 0)));
  const at = (k) => (p.base[k] == null ? undefined : r1(p.base[k] + (p.grow[k] || 0) * t));
  const sk = {
    id: 'beast', unique: true, beast: true, breath: !!p.breath, name: p.name, icon: p.icon, element: p.element, type: p.type, how: p.how, tier: t,
    sp: p.sp + t * 3, cd: p.cd, mult: at('mult'), dist: at('dist'), reach: at('reach'), radius: at('radius'),
    hold: at('hold'), stun: at('stun'), drain: at('drain'), effect: p.effect || null,
  };
  sk.text = `${p.text} Now: ${powerWhat(sk)}. ${sk.sp} GP, rests ${sk.cd} s. Monster form only.`;
  return sk;
}

function powerWhat(sk) {
  const dmg = `${sk.mult}× damage`;
  if (sk.type === 'dash') return `rush ${sk.dist} m and strike for ${dmg}${sk.effect ? `, and ${sk.effect}s it` : ''}`;
  if (sk.breath) return `${dmg} close up (130% within 3 m, falling to 35% at the end), every foe in a cone up to ${sk.reach} m${sk.effect === 'burn' ? ', and sets them burning' : ''}`;
  if (sk.type === 'bolt') return `${dmg} up to ${sk.reach} m away${sk.effect ? `, and ${sk.effect === 'burn' ? 'sets it burning' : `${sk.effect}s it`}` : ''}`;
  if (sk.type === 'sweep') return `${dmg} to every foe within ${sk.radius} m${sk.hold ? `, slowed for ${sk.hold} s` : ''}${sk.stun ? `, knocked down for ${sk.stun} s` : ''}`;
  return `one blow for ${dmg}${sk.drain ? ` that heals you by ${Math.round(sk.drain * 100)}% of it` : ''}`;
}
