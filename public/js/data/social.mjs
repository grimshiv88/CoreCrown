// Friends, chat and who can see your Status. Shared by the game and the server, so both agree on
// what a message looks like once cleaned and who may see what.

import { shownOf, powerOf } from './idcard.mjs';
import { wornTitles } from './titles.mjs';

export const MAX_MESSAGE = 200;      // letters in one chat message
export const SEND_GAP_MS = 800;      // the shortest time between two messages from one player
export const KEEP_MESSAGES = 300;    // the general chat keeps this many
export const ONLINE_MS = 30000;      // seen this recently = online

// Who can see your Status when they look you up
export const PRIVACY = {
  public: { name: 'Public', text: 'Anyone who searches your username can see your Status.' },
  friends: { name: 'Friends only', text: 'Only your friends can see your Status.' },
  private: { name: 'Private', text: 'Nobody else can see your Status.' },
};
export const DEFAULT_PRIVACY = 'friends';
export const privacyOf = (c) => (PRIVACY[c?.privacy] ? c.privacy : DEFAULT_PRIVACY);
// Who can invite you to a party (chosen in the Status window)
export const PARTY_INVITES = {
  anyone: { name: 'Anyone', text: 'Any player can invite you to a party.' },
  friends: { name: 'Friends only', text: 'Only your friends can invite you to a party.' },
};
export const DEFAULT_PARTY_INVITES = 'anyone';
export const partyInvitesOf = (c) => (PARTY_INVITES[c?.partyInvites] ? c.partyInvites : DEFAULT_PARTY_INVITES);
export function canSeeStatus(c, { self = false, friend = false } = {}) {
  const p = privacyOf(c);
  return self || p === 'public' || (p === 'friends' && friend);
}
// What others see of a Status: only the parts of their ID the player left switched on (idcard.mjs)
export function statusSummary(c) {
  const on = shownOf(c);
  const held = c.equipped?.weapon && (c.inventory || []).find((e) => e.uid === c.equipped.weapon);
  return {
    name: c.name, race: c.race, cls: c.cls, side: c.side,
    level: on.level ? c.level || 1 : null, rank: on.level ? c.rank || null : null,
    stats: on.stats ? c.stats || null : null,
    weapon: on.weapon && held ? { id: held.id, ...(held.nm ? { nm: held.nm } : {}), ...(held.by ? { by: held.by } : {}), ...(held.plus ? { plus: held.plus } : {}) } : null,
    power: on.power ? powerOf(c) : null,
    titles: on.titles ? wornTitles(c).map((t) => t.name) : [],
  };
}

// ---------- the bad-word filter ----------
// The words (in many languages) are in data/badwords.mjs. Each word of a message is read a few ways
// so the usual tricks don't get past: numbers and symbols for letters (4ss, $hit), repeated letters
// (fuuuck), dots and dashes inside (f.u.c.k), accents (pùta), Cyrillic or Greek letters that look
// Latin (fuсk with a Russian с), Arabic letter forms (أ إ آ, ة, ى) and short vowel marks, and
// Arabic written with numbers (a7ba). Letters spaced out one by one (f u c k) and words split
// across spaces (kill your self) are read together too. A word found is hidden with # whole.
import { LANGUAGES, PLAIN_ONLY, ALLOW, ALLOW_START } from './badwords.mjs';

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'l', '+': 't', '€': 'e', '£': 'l' };
// Cyrillic and Greek letters that look like Latin ones (read as Latin when checking Latin words)
const LOOKALIKE = { а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's',
  α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x' };
// one spelling for Arabic, Persian and Urdu letter forms
const ARABIC = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ک': 'ك', 'ی': 'ي', 'ې': 'ي', 'ۀ': 'ه', 'ہ': 'ه', 'ھ': 'ه', 'ؤ': 'و', 'ئ': 'ي', 'ـ': '' };
const LATIN = /^[a-z0-9]+$/;
// endings and beginnings a whole word may have: English-like ones, and Arabic ones (the, and, oh, with; my, your, her...)
const ENDS = { latin: ['', 's', 'es', 'ed', 'er', 'ers', 'ing', 'y', 'ies', 'z'], arabic: ['', 'ك', 'ي', 'ها', 'هم', 'كم', 'ين', 'ات', 'ني'], other: ['', 'а', 'у', 'ы', 'е', 'и', 'ой', 'ом'] };
const STARTS = { latin: [''], arabic: ['', 'ال', 'و', 'وال', 'يا', 'ب', 'بال', 'ف', 'ل', 'لل'], other: [''] };
const scriptOf = (w) => (LATIN.test(w) ? 'latin' : /[؀-ۿ]/.test(w) ? 'arabic' : 'other');

// The plain letters of a word. `leet` reads numbers and symbols as the letters they stand for and
// look-alike letters as Latin (else numbers are kept, for Arabic written with them); `squash` drops
// repeated letters.
function plain(word, { leet = false, squash = false } = {}) {
  let s = '';
  const w = word.toLowerCase().replace(/ß/g, 'ss').normalize('NFKD').replace(/\p{M}/gu, '');
  for (let ch of w) {
    ch = ARABIC[ch] ?? ch;
    if (leet) ch = LEET[ch] ?? LOOKALIKE[ch] ?? ch;
    if (!/[\p{L}\p{N}]/u.test(ch) || (leet && /\p{N}/u.test(ch)) || (squash && s.endsWith(ch))) continue;
    s += ch;
  }
  return s;
}
const accented = (word) => word.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}]/gu, '').normalize('NFC');

// the lists, read once into the shapes they are matched in
const INSIDE = [], WHOLE = new Map(), ACCENT = new Map();
for (const [lang, L] of Object.entries(LANGUAGES)) {
  const add = (list, strong) => {
    for (const raw of list || []) {
      const w = plain(raw), sc = scriptOf(w);
      const plainOnly = sc === 'latin' && PLAIN_ONLY.includes(lang);
      for (const a of STARTS[sc]) for (const e of raw.endsWith('=') ? ['', 's'] : ENDS[sc]) if (!WHOLE.has(a + w + e) || strong) WHOLE.set(a + w + e, { lang, strong, plainOnly });
    }
  };
  for (const raw of L.inside || []) INSIDE.push({ w: plain(raw), lang, strong: true, double: /(.)\1/u.test(plain(raw)) });
  add(L.mild, false);
  add(L.whole, true);
  for (const raw of L.accent || []) ACCENT.set(accented(raw), { lang, strong: true });
}

// what a word is: { lang, strong } when it is a bad word, else null. `exact` (for words read
// together) only takes the whole of it, never a bad word inside it ("this hit" is not "shit").
const EXACT = new Map(INSIDE.map((x) => [x.w, x]));
const ALLOWED = new Set(ALLOW);
function badWord(word, exact = false) {
  const forms = new Set([plain(word), plain(word, { leet: true })]);
  // stretched letters (fuuuck) count; a single double letter (lull) is an ordinary spelling
  if (/(\p{L})\1\1/u.test(word.toLowerCase()) || /[^\p{L}\p{N}\s]/u.test(word)) for (const f of [...forms]) forms.add(f.replace(/(.)\1+/gu, '$1'));
  forms.delete('');
  if (!forms.size || [...forms].some((f) => ALLOWED.has(f) || ALLOW_START.some((a) => f.startsWith(a)))) return null;
  const hasAccent = /[^\x00-\x7f]/.test(word) && /^[\p{Script=Latin}\p{N}\p{P}\p{S}]+$/u.test(word);
  let found = ACCENT.get(accented(word)) || null;
  for (const f of forms) {
    let w = WHOLE.get(f);
    if (w?.plainOnly && hasAccent) w = null;
    if (w && (!found || w.strong)) found = w;
    if (found?.strong) return found;
    if (exact) { if (EXACT.has(f)) return EXACT.get(f); continue; }
    const squashed = f.replace(/(.)\1+/gu, '$1');
    const hit = INSIDE.find((x) => f.includes(x.w) || (!x.double && squashed.includes(x.w)));
    if (hit) return hit;
  }
  return found;
}

// Check a message: `text` is it with bad words hidden (and cut to the longest a message can be);
// `words` are the bad words found, and `strong` says whether any of them counts as a strike.
export function checkText(text) {
  const t = String(text ?? '').replace(/[\u0000-\u001f\u007f​-‏⁠﻿]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE);
  // words are what's between spaces (f.u.c.k is one word, and its dots are dropped when checking)
  const parts = t.split(/(\s+)/);
  const hits = [];
  const hidden = new Set();
  // (`said` is the word as written; words read together are listed once, as one)
  const hide = (i, hit, said = parts[i]) => {
    if (hidden.has(i)) return;
    hidden.add(i);
    if (said) hits.push({ word: said, lang: hit.lang, strong: hit.strong });
  };
  for (let i = 0; i < parts.length; i += 2) { const hit = parts[i] && badWord(parts[i]); if (hit) hide(i, hit); }
  // a few words in a row read as one: letters spaced out (f u c k) or a word split up (kill your self)
  // (bits of a word are short, so a long word starts no run and ends one)
  for (let i = 0; i < parts.length; i += 2) {
    if (!parts[i] || parts[i].length > 5) continue;
    let joined = '';
    for (let j = i; j < Math.min(parts.length, i + 32); j += 2) {
      if (parts[j].length > 8) break;
      joined += parts[j];
      if (j === i) continue;
      const hit = badWord(joined, true);
      if (!hit || (!hit.strong && hits.some((h) => h.strong))) continue;
      // (only when the words together say it, not when one of them already did)
      if ([...Array((j - i) / 2 + 1).keys()].every((k) => !hidden.has(i + 2 * k))) for (let k = i; k <= j; k += 2) hide(k, hit, k === i ? parts.slice(i, j + 1).join('') : '');
      break;
    }
  }
  for (const i of hidden) parts[i] = '#'.repeat([...parts[i]].length);
  return { text: parts.join(''), words: hits, strong: hits.some((h) => h.strong) };
}

// Clean a message: bad words become ####, and it's cut to the longest a message can be
export const cleanText = (text) => checkText(text).text;

// ---------- chat channels ----------
// 'general' for everyone; a private chat between two players is 'dm:<smaller id>:<larger id>'
export const dmChannel = (a, b) => `dm:${Math.min(a, b)}:${Math.max(a, b)}`;

// Where you are, on your friends' world maps (chosen in the Status window). Only friends can ever
// see it, and only while you are in the game; "Nobody" hides you from every map.
export const SHARE_LOCATION = {
  friends: { name: 'My friends', text: 'Your friends can see where you are on their world map while you play.' },
  off: { name: 'Nobody', text: 'Nobody can see where you are on the map.' },
};
export const DEFAULT_SHARE_LOCATION = 'friends';
export const shareLocationOf = (c) => (SHARE_LOCATION[c?.shareLocation] ? c.shareLocation : DEFAULT_SHARE_LOCATION);
export const FRIEND_SPOTS_MS = 6000; // how often the map asks where your friends are

// Your own marks on the world map: a spot and a short name. Only you ever see them.
export const MAX_MAP_MARKS = 50;
export const MARK_NAME = 30;
export const MARK_COLOURS = ['#ff6b5a', '#ffd23f', '#5ee07a', '#5ab4ff', '#c58cff', '#ffffff'];
export function cleanMarks(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const m of list.slice(0, MAX_MAP_MARKS)) {
    const x = Number(m?.x), z = Number(m?.z);
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 1e6 || Math.abs(z) > 1e6) continue;
    const id = typeof m.id === 'string' && /^[a-z0-9]{1,16}$/.test(m.id) ? m.id : Math.random().toString(36).slice(2, 10);
    const name = cleanText(String(m.name || '')).slice(0, MARK_NAME) || 'Marked place';
    const colour = MARK_COLOURS.includes(m.colour) ? m.colour : MARK_COLOURS[0];
    out.push({ id, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, name, colour });
  }
  return out;
}
