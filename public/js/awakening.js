// Awakening Trials on screen (rules in data/awakening.mjs): the trial's part of the Skills window,
// the fight against the Trial Warden (both health bars and the time left across the top), and the
// end of it. Nothing runs while no trial is on.
import { trialState, wardenFor, awakeningsPassed, awakened, nextAwakenLevel, ELEMENT_GLOW, AWAKEN_NAMES, AWAKEN_LEVELS, AWAKENINGS, AWAKEN_POWER, AWAKEN_REST, TRIAL_SECS, TRIAL_RETRY_MS, TRIAL_FLEE } from './data/awakening.mjs';

import { esc } from './esc.mjs';
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const bar = (name, hp, max, side) => `<div class="arena-side ${side}"><b>${esc(name)}</b><span class="arena-bar"><i style="width:${Math.max(0, Math.min(100, (100 * hp) / Math.max(1, max)))}%"></i></span><small>${Math.max(0, Math.round(hp))} / ${Math.round(max)}</small></div>`;
const WHY = { inside: 'Step outside first: the trial is fought in the open.', mounted: 'Get down from your mount or boat first.', water: 'Find dry ground first.', dead: 'Not now.' };

// The trial's part of the Skills window, under the Unique Skill
export function awakeningHtml(c, msg = '') {
  const st = trialState(c), n = awakeningsPassed(c), on = awakened(c);
  if (st === 'none' || st === 'child') return '';
  const next = nextAwakenLevel(c);
  const line = st === 'done' ? 'Every Awakening is passed. Your Unique Skill is fully awakened.'
    : st === 'ok' ? `<b>Your Unique Skill stirs.</b> The ${AWAKEN_NAMES[n + 1]} is ready: beat your shadow, the Trial Warden, within ${TRIAL_SECS / 60} minutes. A lost trial never costs a life.`
    : st === 'rest' ? `You lost the last trial. Rest a while and try again in ${mmss((c.awaken?.failAt || 0) + TRIAL_RETRY_MS - Date.now())}.`
    : `The ${AWAKEN_NAMES[n + 1]} comes at level ${next}.`;
  const shown = on < n ? ` <small>(${n - on} more come back as you reach level ${AWAKEN_LEVELS[on]})</small>` : '';
  return `<h3 class="bag-sub">Awakening <small>(${n} of ${AWAKENINGS})</small></h3>
    <p class="bag-hint">${line}${on ? ` Awakened: +${Math.round(on * AWAKEN_POWER * 100)}% power, ${Math.round(on * AWAKEN_REST * 100)}% less rest.` : ''}${shown}</p>
    ${st === 'ok' ? '<button type="button" class="gold-button small" data-awaken-trial>Begin the trial</button>' : ''}
    ${msg ? `<p class="bag-hint"><b>${esc(msg)}</b></p>` : ''}`;
}

// `world()` is the world, `game` the character's progress; `onAwakened(n)` when a trial is won
export function createAwakening({ root, world, game, say, showArea, onAwakened }) {
  const hud = document.createElement('div');
  hud.className = 'arena-hud hidden';
  root.append(hud);
  let trial = null;

  function draw() {
    if (!trial) return;
    const w = trial.handle.hp();
    const html = `${bar('You', trial.hp, trial.max, 'me')}<div class="arena-mid"><b>${esc(AWAKEN_NAMES[trial.n])}</b><small>${mmss(trial.ends - Date.now())}</small><button type="button" class="link-button" data-awaken-quit>Give up</button></div>${bar(`Trial Warden Lv ${trial.level}`, w.hp, w.max, 'foe')}`;
    if (hud.innerHTML !== html) hud.innerHTML = html;
  }
  function end(won, text) {
    if (!trial) return;
    clearInterval(trial.timer);
    if (!won) trial.handle.stop(); // (a beaten Warden fades by itself)
    const n = trial.n;
    trial = null;
    hud.classList.add('hidden');
    const c = game.character;
    c.awaken = won ? { n, failAt: 0 } : { n: awakeningsPassed(c), failAt: Date.now() };
    game.saveNow();
    say(text, won ? 'exp' : 'hurt');
    showArea(text);
    if (won) onAwakened?.(n);
  }

  // returns '' when it began, else why not
  function start() {
    const c = game.character;
    if (trial) return 'A trial is already on.';
    const st = trialState(c);
    if (st !== 'ok') return st === 'rest' ? 'Rest a while before you try again.' : 'There is no trial for you yet.';
    const n = awakeningsPassed(c) + 1, tint = ELEMENT_GLOW[c.uniqueSkill.element] || '#fff1a8';
    // your shadow: your own body, dark as night, with the rings of the Awakening it guards
    const look = { ...c.look, skin: '#1d1a2b', hair: '#0c0a14', accent: '#2a2540', eyes: tint, awaken: n, awakenTint: tint };
    const s = game.stats(), max = s.hp;
    const t = { n, hp: max, max, ends: Date.now() + TRIAL_SECS * 1000 };
    const w = wardenFor(c, s);
    const handle = world()?.awakeningTrial(w, look, {
      onStrike(dmg) { if (trial !== t) return; t.hp -= dmg; if (t.hp <= 0) end(false, 'Your shadow casts you down. The trial is lost: rest, grow stronger and try again.'); },
      onYield() { if (trial === t) end(true, `The Trial Warden kneels and fades into you. ${AWAKEN_NAMES[n]}! Your Unique Skill grows stronger.`); },
    });
    if (!handle || handle.error) return WHY[handle?.error] || 'Not here.';
    t.handle = handle; t.level = w.level;
    t.timer = setInterval(() => {
      if (Date.now() >= t.ends) end(false, 'Time is up. The Trial Warden fades away: the trial is lost.');
      else if (handle.away() > TRIAL_FLEE) end(false, 'You ran from your shadow. The trial is lost.');
      else if (game.character.hp <= 0) end(false, 'You fell. The trial is lost.');
      else draw();
    }, 250);
    trial = t;
    hud.classList.remove('hidden');
    draw();
    say(`Your shadow steps out to face you: a level ${w.level} Trial Warden, as tough and as strong as you!`, 'note');
    return '';
  }

  hud.addEventListener('click', (e) => { if (e.target.closest('[data-awaken-quit]')) end(false, 'You give up the trial. Rest a while and try again.'); });
  return { start, get on() { return !!trial; }, quit: () => end(false, 'The trial is over.') };
}
