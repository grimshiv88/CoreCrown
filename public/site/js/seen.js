// What the signed-in player (or a visitor) may see of each catalogue entry (rules in
// js/data/codexview.mjs). A thing they may not see becomes "???": no name, no picture, no figures,
// and nothing a search could find it by.
import { session } from './api.js';
import { sight } from '../../js/data/codexview.mjs';

export const viewer = () => (session.me && !session.me.limited && session.me.character ? { level: session.me.character.level || 1 } : null);
const memo = new Map(); // entry -> [viewer level, what they see]
export function seen(e) {
  if (!e) return e;
  const v = viewer();
  const lv = v ? v.level : 0;
  const had = memo.get(e);
  if (had && had[0] === lv) return had[1];
  const how = sight(e, v);
  const out = how === 'full' ? e : {
    ...e, locked: how, pic: null, icon: how === 'teaser' ? '✦' : '❔', spec: '', price: null, makes: [], links: [], facts: [], more: '', facets: {}, rank: how === 'teaser' ? e.rank : null,
    name: how === 'teaser' ? e.name : '???',
    kind: how === 'teaser' ? `Secret ${e.kind.toLowerCase()}` : e.secret ? 'Secret' : e.kind,
    text: how === 'teaser' ? (e.teaser || `${String(e.text).split('. ')[0].replace(/\.$/, '')}.`)
      : e.secret ? 'A secret of the realm. Some things are only found by those who seek them.'
        : v ? `Come back when you are close to level ${e.level}.` : 'Sign in with your game account to see the high-level things you can reach.',
    nameLow: how === 'teaser' ? e.nameLow : '???', restLow: '', nameWords: how === 'teaser' ? e.nameWords : [],
  };
  memo.set(e, [lv, out]);
  return out;
}
