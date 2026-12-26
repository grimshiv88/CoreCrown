// The keys the game listens to. Every action can be put on any key (or a mouse button), with a main
// key and a second key, and on a gamepad button (the third slot); any of them can be left empty.
// Each kind of device keeps its own keys (a computer, a phone, a tablet, a PlayStation, an Xbox, a
// Switch, a Steam Deck, a TV: see device.mjs), each with two sets the player can swap between (Set 2
// starts as a touchpad layout on a computer). They are saved with the player's account (and in this
// browser), so a PlayStation picks up the keys saved on a PlayStation, wherever the player signs in.
// No key is fixed: even closing windows (Esc at first) can be moved. Each window also has its ×, and
// the ☰ menu, so nobody can lock themselves out.

import { DEVICE_KINDS, thisDevice } from './device.mjs';

// The tabs of the Controls screen, each with its own icon (drawn in status.js)
export const CATEGORIES = [
  ['move', 'Movement'],
  ['combat', 'Combat'],
  ['camera', 'Camera'],
  ['feel', 'Sensitivity'],
  ['fly', 'Flying & riding'],
  ['world', 'Actions'],
  ['use', 'Use key'],
  ['windows', 'Windows'],
  ['choices', 'Pop-up choices'],
  ['build', 'Building'],
  ['forge', 'Forging'],
  ['admin', 'Admin'],
];

// [action, name, [main key, second key], tab, what it does]
// Some actions only work in one place (see CONTEXT below: building, a pop-up's choices, the forge,
// a window on a gamepad), so they may share keys with the rest.
// Fly up shares the Jump key on purpose (you can't jump in the air), so the two never clash.
export const CONTROLS = [
  ['forward', 'Walk forward', ['KeyW', 'ArrowUp'], 'move', 'Tap twice quickly to walk on your own (auto-walk).'],
  ['back', 'Walk back', ['KeyS', 'ArrowDown'], 'move'],
  ['left', 'Left', ['KeyA', 'ArrowLeft'], 'move'],
  ['right', 'Right', ['KeyD', 'ArrowRight'], 'move'],
  ['run', 'Run (hold)', ['ShiftLeft', 'ShiftRight'], 'move', 'Tap it twice and hold it to sprint (uses stamina).'],
  ['jump', 'Jump', ['Space', null], 'move', 'Moving at a low fence, wall or rock: vault over it. In front of a ledge your hands reach: pull yourself up. Walk into a cliff to climb it (uses stamina).'],
  ['slide', 'Slide (while running)', ['KeyE', null], 'move', 'Running: drop into a slide. Shares E with Use: standing or walking, E uses what is in front of you.'],
  ['autowalk', 'Auto-walk on / off', [null, null], 'move', 'Keep walking forward without holding a key.'],
  ['attack', 'Attack', [null, null], 'combat', 'Clicking the game attacks. Give it a key here if you want one: only the key you pick attacks. On a dragon or wyvern, hold the left mouse button (or your Attack key) to breathe at the dot; let go and it stops.'],
  ['spell', 'Change element art (staff)', ['KeyX', null], 'combat'],
  ['unique', 'Unique Skill', ['KeyU', null], 'combat'],
  ['mythic', 'Mythic weapon skill', ['KeyJ', null], 'combat'],
  ['cp1', 'Main power: attack move', ['Numpad1', null], 'combat', 'The attack move of your main power (Invisibility, Force Field, Gravity, Space or Metal), given at the Core Awakening at level 10.'],
  ['cp2', 'Main power: control move', ['Numpad2', null], 'combat', 'The control move of your main power: a wall, a pull, copies of you, chains or a magnet grip.'],
  ['cp3', 'Main power: defence move', ['Numpad3', null], 'combat', 'The defence move of your main power: a bubble, a cloak, a lift, a step through space or iron plating.'],
  ['cp4', 'Main power: hidden move', [null, null], 'combat', 'A hidden move some powers open much later.'],
  ['beast', 'Monster form power', ['Mouse4', 'Minus'], 'combat', 'Monster races only: your race\'s own power (Dragon Breath, Engulf, Tail Sweep...). It works only in your full monster form, never in humanoid form.'],
  ['lockon', 'Lock on to a foe', ['Mouse3', 'Tab'], 'combat', 'The camera holds on the nearest foe in front of you and your blows aim at it. Press again to let go.'],
  ['useitem', 'Use the item in hand (hotbar)', ['Mouse2', null], 'combat', 'Uses the cell, can or remedy picked on the hotbar, holds a torch, or puts on (or takes off) armour there.'],
  ['hotnext', 'Hotbar: next slot', [null, null], 'combat', 'The mouse wheel zooms the camera; Controls → Sensitivity can make it move along the hotbar instead.'],
  ['hotprev', 'Hotbar: slot before', [null, null], 'combat'],
  ['hot1', 'Hotbar slot 1', [null, null], 'combat'],
  ['hot2', 'Hotbar slot 2', [null, null], 'combat'],
  ['hot3', 'Hotbar slot 3', [null, null], 'combat'],
  ['hot4', 'Hotbar slot 4', [null, null], 'combat'],
  ['hot5', 'Hotbar slot 5', [null, null], 'combat'],
  ['hot6', 'Hotbar slot 6', [null, null], 'combat'],
  ['hot7', 'Hotbar slot 7', [null, null], 'combat'],
  ['hot8', 'Hotbar slot 8', [null, null], 'combat'],
  ['guard', 'Guard / block (hold)', ['Mouse5', 'Digit3'], 'combat', 'Hold it to raise your guard: a shield on your arm, else your weapon held across, else your fists. Blows from in front do far less (each costs stamina; with none left your guard breaks). Raise it just as a blow lands to parry: no damage, and the foe is thrown off balance.'],
  ['dodge', 'Dodge roll', ['AltLeft', null], 'combat', 'A quick roll the way you are moving (or back, standing still). Nothing can hit you in the middle of it. Uses stamina. Tapping left, right or back twice rolls too (Sensitivity can turn that off).'],
  ['view', 'First / third person', ['F5', null], 'camera'],
  ['zoomin', 'Camera closer', [null, null], 'camera', 'The same as scrolling the mouse wheel up.'],
  ['zoomout', 'Camera further', [null, null], 'camera', 'The same as scrolling the mouse wheel down.'],
  ['mouse', 'Free the mouse / catch it again', [null, null], 'camera', 'Lets the mouse go so you can click windows, or catches it again to turn the camera.'],
  ['cam_left', 'Turn the camera left', [null, null], 'camera', 'Hold to turn, like moving the mouse or the right stick. Set 2 on a computer puts the four camera turns on the arrow keys, for playing on a touchpad.'],
  ['cam_right', 'Turn the camera right', [null, null], 'camera'],
  ['cam_up', 'Look up', [null, null], 'camera'],
  ['cam_down', 'Look down', [null, null], 'camera'],
  ['keyset', 'Swap key set (Set 1 / Set 2)', [null, null], 'camera', 'Each device has two sets of keys. This swaps to the other one at once (Controls shows which is on).'],
  ['mount', 'Mount: call / get on / get off', ['KeyH', null], 'fly', 'One key for every mount. Far away: the mount you chose in the Pets, mounts & ships window comes to you. Beside it: you get on. On its back: you get off (a dragon or wyvern in the air lands first). On your boat: you step off her.'],
  ['dragon', 'Your dragon: attack / come back', ['Digit7', null], 'fly', 'Sets your tamed dragon or wyvern on the foe in front of you, or calls it back. On its back, it breathes a burst at the dot in the middle of the screen.'],
  ['voicecmd', 'Voice commands on / off', ['Digit8', null], 'combat', 'Listens to your microphone: say your pet\'s name and an order ("Ignis, attack"), or a skill or element art name.'],
  ['flyup', 'Fly up / climb', ['Space', null], 'fly', 'On a dragon or wyvern, or with the admin Fly power.'],
  ['flydown', 'Fly down / dive', [null, null], 'fly', 'Pick any key you like. Until you do, Run (Shift) dives.'],
  ['interact', 'Use: talk / open / pick up / get on', ['KeyF', 'KeyE'], 'world', 'A prompt on screen says what it does where you stand. With nothing in front of you it does nothing (it never attacks). Each thing it does can have its own key instead: see the Use key tab.'],
  ['chat', 'Open chat', ['Enter', null], 'world', 'Works while the mouse turns the camera: it frees the mouse and puts you in the chat box. Send or press Esc to go back to the game.'],
  ['sleep', 'Sleep / wake', ['KeyZ', null], 'world'],
  ['torch', 'Torch', ['KeyT', null], 'world'],
  ['tent', 'Pitch / pack tent', ['KeyP', null], 'world'],
  ['portal', 'Use a portal', ['KeyG', null], 'world'],
  ['land', 'Land grid', ['KeyL', null], 'world'],
  // The Use key does all of these, whichever is in front of you. Give one its own key (or button) and
  // that key does it instead: the Use key then leaves it alone (on that keyboard or pad).
  ['use_board', 'Board or leave a boat', [null, null], 'use', 'Board your boat, take her helm, or step off her. (Mounts have their own key: Mount, on the Flying & riding tab.)'],
  ['use_body', 'Strip / collect from a wreck', [null, null], 'use', 'Strip a monster\'s wreck for struts and hide, open a hunted creature\'s wreck (drag, strip, bait, trophy), drag one to a Salvager, or bind a core.'],
  ['use_animal', 'Charge, pet and tame creatures', [null, null], 'use', 'Charge or pet a creature or your mount, collect coolant, wire wool or spark pods, turn or pick up a dragon egg, tame a worn-out beast, offer a drained cell to a dragon, or use an Emberwing Feather on a fallen pet.'],
  ['use_farm', 'Farm and recharge', [null, null], 'use', 'Plant, water, dig and harvest beds; recharge drained cells by a campfire, or put your campfire out.'],
  ['use_pickup', 'Pick up', [null, null], 'use', 'Things lying on the ground, your torches, and your tent.'],
  ['use_open', 'Open chests and doors', [null, null], 'use', 'Chests, doors, tower doors and meeting rooms.'],
  ['use_talk', 'Talk, trade and go in', [null, null], 'use', 'Talk to people, open shops, stalls, stands and the bank, go into buildings, use counters and your anvil.'],
  ['use_sit', 'Sit down / stand up / bed', [null, null], 'use', 'Chairs, benches, the Colosseum\'s stands, and your bed at the tavern.'],
  ['status', 'Status', ['KeyC', null], 'windows'],
  ['bag', 'Bag', ['KeyI', null], 'windows'],
  ['shop', 'Shop', ['KeyB', null], 'windows'],
  ['smith', 'Blacksmith', ['KeyN', null], 'windows'],
  ['quests', 'Quests', ['KeyQ', null], 'windows'],
  ['skills', 'Skills', ['KeyK', null], 'windows'],
  ['pets', 'Pets, mounts & ships', ['Digit0', null], 'windows', 'Your pets, Galemanes, farm creatures and boats: their stats, levels, skills and orders, and calling, charging and launching them.'],
  ['groups', 'Party and guild', ['KeyY', null], 'windows'],
  ['trade', 'Trade with a player', ['Digit9', null], 'windows', 'Swap items and coins with a player standing next to you.'],
  ['map', 'World map', ['KeyM', null], 'windows'],
  ['rankings', 'Top players', ['KeyR', null], 'windows'],
  ['settings', 'Settings', ['KeyO', null], 'windows'],
  ['controls', 'Controls (change keys)', [null, null], 'windows'],
  ['help', 'Key guide', ['Slash', null], 'windows'],
  ['close', 'Close the window / free the mouse', ['Escape', null], 'windows', 'Closes the window that is open and lets the mouse go. With nothing open and the mouse free, it asks whether to leave the game. (While the mouse is caught, the browser always lets it go on Esc too.)'],
  ['ui_press', 'Gamepad in a window: press', [null, null], 'windows', 'With a window open, presses the button the gamepad is on.'],
  ['ui_back', 'Gamepad in a window: close', [null, null], 'windows', 'With a window open, closes it.'],
  ['ui_up', 'Gamepad in a window: up', [null, null], 'windows', 'With a window open, moves to the button above.'],
  ['ui_down', 'Gamepad in a window: down', [null, null], 'windows', 'With a window open, moves to the button below.'],
  ['ui_left', 'Gamepad in a window: left', [null, null], 'windows', 'With a window open, moves left (or turns a slider down).'],
  ['ui_right', 'Gamepad in a window: right', [null, null], 'windows', 'With a window open, moves right (or turns a slider up).'],
  // the numbered choices on a small pop-up card (a hunted animal's wreck, trophies, seeds to plant)
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`pick${n}`, `Choice ${n}`, [`Digit${n}`, null], 'choices', n === 1 ? 'On a pop-up card, the first choice (a hunted creature: Drag it). The Use key also picks it there.' : n === 2 ? 'A hunted creature: Strip it. Trophies and seeds: the second one.' : n === 3 ? 'A hunted creature: Set it as bait.' : n === 4 ? 'A hunted creature: Trophy.' : '']),
  ['builder', 'Builder View', ['KeyV', null], 'build', 'Shift + this key builds walking around instead.'],
  ['walkbuild', 'Build walking around', [null, null], 'build'],
  ['b_place', 'Place a piece (building)', ['KeyE', null], 'build', 'Only while you build.'],
  ['b_turn', 'Turn a piece (building)', ['KeyR', null], 'build', 'Only while you build.'],
  ['b_up', 'Storey up (building)', ['PageUp', null], 'build', 'Only while you build.'],
  ['b_down', 'Storey down (building)', ['PageDown', null], 'build', 'Only while you build.'],
  // the anvil and the grinding wheel (Blacksmith forging); they only work at the forge
  ['fa_go', 'Anvil: start / take the piece', ['Enter', null], 'forge'],
  ['fa_hit', 'Anvil: strike / plunge', ['Space', null], 'forge', 'Strikes where the mouse points; at the quench, plunges the piece.'],
  ['fa_light', 'Anvil: light hits', ['Digit1', null], 'forge'],
  ['fa_strong', 'Anvil: strong hits', ['Digit2', null], 'forge'],
  ['fa_fire', 'Anvil: back into the fire', ['KeyR', null], 'forge'],
  ['fa_water', 'Anvil: water quench', ['KeyQ', null], 'forge'],
  ['fa_oil', 'Anvil: oil quench', ['KeyE', null], 'forge'],
  ['fg_grind', 'Wheel: grind (hold)', ['Space', null], 'forge'],
  ['fg_heavy', 'Wheel: heavy grind (hold)', [null, null], 'forge', 'Until you pick a key, hold Shift with the grind key.'],
  ['fg_dip', 'Wheel: dip to cool', ['KeyF', null], 'forge'],
  ['fg_strop', 'Wheel: strop', ['KeyQ', null], 'forge'],
  ['fg_finish', 'Wheel: finish', ['Enter', null], 'forge'],
  ['powers', 'Admin powers panel', [null, null], 'admin', 'For accounts the owner gave powers to.'],
  ['radar', 'Dragon radar range', [null, null], 'admin', 'For accounts with the Dragon radar power.'],
];
export const CONTROL = Object.fromEntries(CONTROLS.map((c) => [c[0], { id: c[0], name: c[1], keys: c[2], tab: c[3], about: c[4] || '' }]));

// Gamepad buttons are keys named Pad0 to Pad16, numbered as every browser numbers a standard pad
// (see gamepad.js, which presses them). The sticks are not keys: left moves you, right turns the camera.
// Where each action starts on a pad (the rest start with no button; the player can change them all):
const PAD_DEFAULTS = {
  jump: 'Pad0', flyup: 'Pad0', dodge: 'Pad1', interact: 'Pad2', mount: 'Pad3',
  spell: 'Pad4', unique: 'Pad5', run: 'Pad6', attack: 'Pad7', map: 'Pad8', bag: 'Pad9',
  autowalk: 'Pad10', lockon: 'Pad11', guard: 'Pad12', view: 'Pad16', torch: 'Pad13', quests: 'Pad14', skills: 'Pad15',
  b_place: 'Pad2', b_turn: 'Pad3', b_up: 'Pad12', b_down: 'Pad13',
  ui_press: 'Pad0', ui_back: 'Pad1', ui_up: 'Pad12', ui_down: 'Pad13', ui_left: 'Pad14', ui_right: 'Pad15',
};
export const PAD_SLOT = 2; // the gamepad's slot of an action: [main key, second key, gamepad button]
const SLOTS = [0, 1, PAD_SLOT];
export const isPad = (code) => /^Pad\d+$/.test(code || '');
// what the buttons are called on the two kinds of pad
const PAD_NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Xbox button'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'PS button'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'],
};
export const padStyleNow = () => padStyle;
let padStyle = 'xbox', padInUse = false;
// the pad in the player's hands: its kind (for the names), and whether it was the last thing they used (for hints)
export function usePad(inUse, style = padStyle) { padInUse = inUse; padStyle = PAD_NAMES[style] ? style : 'xbox'; }

// What each kind of device starts with (see startKeys below)
const BASE = Object.fromEntries(CONTROLS.map(([id, , k]) => [id, [...k, PAD_DEFAULTS[id] || null]]));
// A Switch pad: A (yes, use) is the right-hand button and B (back) the bottom one, so pressing and
// closing in windows, and the Use button, sit where Switch players expect them
const NINTENDO = { interact: 'Pad1', dodge: 'Pad2', b_place: 'Pad1', ui_press: 'Pad1', ui_back: 'Pad0' };
// Set 2 on a computer starts as a touchpad layout (no mouse): the arrows turn the camera, Right Ctrl
// attacks, full stop uses the item in hand, comma is the monster power, Tab locks on
const TOUCHPAD = {
  forward: ['KeyW', null], back: ['KeyS', null], left: ['KeyA', null], right: ['KeyD', null],
  cam_left: ['ArrowLeft', null], cam_right: ['ArrowRight', null], cam_up: ['ArrowUp', null], cam_down: ['ArrowDown', null],
  attack: ['ControlRight', null], useitem: ['Period', null], beast: ['Comma', 'Minus'], lockon: ['Tab', null],
};
// the keys a kind of device starts with, on set 0 (Set 1) or 1 (Set 2)
export function startKeys(kind, set = 0) {
  const out = {};
  for (const [id, k] of Object.entries(BASE)) {
    const v = [...k];
    if (kind === 'nintendo' && NINTENDO[id]) v[PAD_SLOT] = NINTENDO[id];
    if (set === 1 && kind === 'computer' && TOUCHPAD[id]) [v[0], v[1]] = TOUCHPAD[id];
    out[id] = v;
  }
  return out;
}
let device = 'computer', setNo = 0;
let DEFAULTS = startKeys(device, 0); // (what the keys in use started as: ↺ and "put back" go back to it)
// Where an action works: 'play' (walking about), or only while building, on a pop-up card's choices,
// at the anvil, at the grinding wheel, or in a window on a gamepad. Actions of different places may
// share a key.
const CONTEXT = (id) => (/^b_/.test(id) ? 'build' : /^pick\d$/.test(id) ? 'card' : /^fa_/.test(id) ? 'anvil' : /^fg_/.test(id) ? 'grind' : /^ui_/.test(id) ? 'menu' : 'play');
const CTX = Object.fromEntries(CONTROLS.map(([id]) => [id, CONTEXT(id)]));
export const contextOf = (id) => CTX[id];
// the things the Use key does, each of which can have its own key (the 'use' tab)
export const USE_PARTS = CONTROLS.filter((c) => c[3] === 'use').map((c) => c[0]);
// gamepad-only rows (working a window): they have no keyboard boxes
export const PAD_ONLY = new Set(CONTROLS.filter((c) => /^ui_/.test(c[0])).map((c) => c[0]));
// two actions may share a key without it being a clash
const SHARES = [['jump', 'flyup'], ['interact', 'slide'], ...USE_PARTS.map((u) => ['interact', u])]; // (Slide only while running; a Use part on the Use key's own key is the Use key)
const canShare = (a, b) => (CTX[a] !== CTX[b]) || SHARES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

const STORE = 'ar-keys';
let saver = null; // sends the keys to the account

// keys as saved: { action: [main, second, gamepad] }; older saves had no gamepad slot (it takes
// the starting button), and the oldest were { action: 'KeyX' }. `base`: what the set started as.
function clean(saved, base = DEFAULTS) {
  const out = {};
  // keys saved before the Use key moved to F (Attack was F, Use was E): F and E both use now, the
  // mouse attacks, and E also slides while running
  if (saved && !('slide' in saved) && [saved.attack].flat()[0] === 'KeyF' && [saved.interact].flat()[0] === 'KeyE') {
    saved = { ...saved, attack: [null, null], interact: ['KeyF', 'KeyE'] };
  }
  for (const id of Object.keys(base)) {
    let v = saved?.[id];
    if (typeof v === 'string' || v === null) v = [v, base[id][1]];
    if (!Array.isArray(v)) v = base[id];
    if (v.length <= PAD_SLOT) v = [v[0], v[1], base[id][PAD_SLOT]];
    out[id] = SLOTS.map((i) => (typeof v[i] === 'string' && /^[A-Za-z0-9]{1,24}$/.test(v[i]) && isPad(v[i]) === (i === PAD_SLOT) && (i === PAD_SLOT || !PAD_ONLY.has(id)) ? v[i] : null));
  }
  return out;
}

// Every device's keys: { kind: { set: 0 or 1 (the one in use), sets: [keys or null, keys or null] } }
// (null: that set was never changed, so it is just what the device starts with)
let book = {};
function readBook(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const kind of Object.keys(DEVICE_KINDS)) {
    const page = raw[kind];
    if (!page || typeof page !== 'object') continue;
    out[kind] = { set: page.set === 1 ? 1 : 0, sets: [0, 1].map((i) => (page.sets?.[i] && typeof page.sets[i] === 'object' ? clean(page.sets[i], startKeys(kind, i)) : null)) };
  }
  return out;
}
// an old save: one set for every device (the keys of the computer it was made on)
function readOld(raw) {
  if (!raw.v) {
    // (old saves: the arrows always moved and Ctrl flew down; keep the arrows, drop Ctrl)
    for (const id of ['forward', 'back', 'left', 'right']) if (typeof raw[id] === 'string') raw[id] = [raw[id], BASE[id][1]];
    if (raw.flydown === 'ControlLeft') raw.flydown = null;
    if (raw.help === 'KeyH' && raw.mount === 'KeyH') raw.help = 'Slash';
  }
  delete raw.v;
  return clean(raw, startKeys('computer', 0));
}
let keys = clean({});
// put the keys of this device's chosen set in use
function turnTo() {
  const page = (book[device] ||= { set: 0, sets: [null, null] });
  setNo = page.set;
  DEFAULTS = startKeys(device, setNo);
  keys = page.sets[setNo] ? clean(page.sets[setNo]) : clean(DEFAULTS);
}
const wire = () => ({ v: 3, book });
const keepHere = () => { try { localStorage.setItem(STORE, JSON.stringify(wire())); } catch { /* private window */ } };
const save = () => { book[device].sets[setNo] = keys; keepHere(); saver?.(wire()); };
// the device the player picked in Controls for this browser (none: the one worked out)
const PICKED = 'ar.keyDevice';
const picked = () => { try { const k = localStorage.getItem(PICKED); return DEVICE_KINDS[k] ? k : null; } catch { return null; } };
device = picked() || thisDevice().kind;
padStyle = DEVICE_KINDS[device].pad;
(function fromBrowser() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!raw) return;
    if (raw.v === 3) book = readBook(raw.book);
    else book = { computer: { set: 0, sets: [readOld(raw), null] } };
  } catch { /* nothing kept, or blocked */ }
})();
turnTo();

// The device the keys are for: worked out when the page starts (see device.mjs), or the one the
// player picked in Controls (a PlayStation pad on a computer, say). Its pad's button names come too.
// ('auto' goes back to the one worked out)
export function useKeyDevice(kind) {
  if (kind !== 'auto' && !DEVICE_KINDS[kind]) return false;
  try { if (kind === 'auto') localStorage.removeItem(PICKED); else localStorage.setItem(PICKED, kind); } catch { /* private window */ }
  device = kind === 'auto' ? thisDevice().kind : kind;
  if (!padInUse) padStyle = DEVICE_KINDS[device].pad;
  turnTo();
  return true;
}
// { kind, set, picked: whether the player chose the device rather than the game working it out }
export const keyDevice = () => ({ kind: device, set: setNo, picked: !!picked() });
// swap to Set 1 (0) or Set 2 (1) on this device; without a number, to the other one
export function useKeySet(n = 1 - setNo) {
  book[device].set = n === 1 ? 1 : 0;
  turnTo();
  keepHere(); saver?.(wire());
  return setNo;
}
// has this set been changed from how it started? (Controls says so)
export const setChanged = (n = setNo) => !!book[device]?.sets[n];

// After signing in: the account's keys win, device by device; a device the account has no keys for
// keeps this browser's. An account saved before devices had their own keys had one set: it was made
// on a computer, so it becomes the computer's Set 1.
export function useAccountKeys(saved, send) {
  saver = send;
  let had = false; try { had = !!localStorage.getItem(STORE); } catch { /* blocked */ }
  if (saved && typeof saved === 'object' && saved.v === 3) book = { ...book, ...readBook(saved.book) };
  else if (saved && typeof saved === 'object') book = { ...book, computer: { set: book.computer?.set || 0, sets: [readOld({ ...saved }), book.computer?.sets[1] || null] } };
  else if (!had) return;
  turnTo();
  keepHere();
  if (!saved || saved.v !== 3) send?.(wire()); // (the account gets the new shape)
}

// the main key of an action (or its second one, if the main is empty), for hints like "Press E";
// while the player is on a gamepad, its button comes first
export const codeFor = (id) => { const k = keys[id]; return !k ? null : (padInUse && k[PAD_SLOT]) || k[0] || k[1] || k[PAD_SLOT] || null; };
export const codesFor = (id) => keys[id] || [null, null, null];
export const isDefault = (id) => SLOTS.every((i) => keys[id][i] === DEFAULTS[id][i]);
// the action a key does while playing (building keys only while building; ctx: 'card', 'anvil',
// 'grind' or 'menu' for the other places)
export function actionFor(code, { building = false, ctx = building ? 'build' : 'play' } = {}) {
  if (!code) return null;
  for (const [id, k] of Object.entries(keys)) if (k.includes(code) && CTX[id] === ctx) return id;
  return null;
}
// does this Use part have a key of its own, on the keyboard (or, pad = true, on the gamepad)? Then
// the Use key leaves it alone there
export const ownKey = (id, pad = false) => !!keys[id] && (pad ? !!keys[id][PAD_SLOT] : !!(keys[id][0] || keys[id][1]));
// the key to show for a Use part: its own, else the Use key's
export const useCodeFor = (id) => (id && ownKey(id, padInUse) ? codeFor(id) : codeFor('interact'));
// "Press X" for any action: its key's name, or the action's name when it has none (a Use part with
// no key of its own: the Use key's)
export const keyOrName = (id) => { const c = USE_PARTS.includes(id) ? useCodeFor(id) : codeFor(id); return c ? keyName(c) : `${CONTROL[id]?.name || id} (no key)`; };
// the Close key (Esc at first) pressed? In a text box, Esc always leaves it, and a Close key that
// types a letter types it instead
export function closeKey(e) {
  const typing = !!e.target?.closest?.('input, textarea, [contenteditable]');
  return typing ? e.key === 'Escape' || (keyIs(e.code, 'close') && e.key?.length !== 1) : keyIs(e.code, 'close');
}
// text with {key:action} in it, each shown as that action's key now (for hints written as data)
export const withKeys = (text) => String(text ?? '').replace(/\{key:([a-z_0-9]+)\}/g, (_, id) => keyOrName(id));
// is this one of the action's keys? (for actions that share a key, such as Jump and Fly up)
export const keyIs = (code, id) => !!code && !!keys[id] && keys[id].includes(code);
// is this key held for the action? (keys = the Set of keys down)
export const isHeld = (down, id) => !!keys[id] && keys[id].some((k) => k && down.has(k));

// Who else uses this key (a clash), leaving out the action's own slot
export function clashFor(id, code, slot = 0) {
  if (!code) return null;
  for (const [other, k] of Object.entries(keys)) {
    for (const i of SLOTS) {
      if (other === id && i === slot) continue;
      if (k[i] === code && (other === id || !canShare(id, other))) return { id: other, slot: i };
    }
  }
  return null;
}
// Every key used twice: { 'action:slot': true } for each clashing slot (shown red)
export function clashes() {
  const out = {};
  for (const [id, k] of Object.entries(keys)) for (const i of SLOTS) if (k[i] && clashFor(id, k[i], i)) out[`${id}:${i}`] = true;
  return out;
}

// Put a key on one slot of an action. how: 'swap' (the other action gets your old key), 'take'
// (the other action loses it) or 'both' (keep both, a clash). Returns false for a gamepad button on a
// keyboard slot, or a key on the gamepad slot (or a key on a gamepad-only row).
export function setKey(id, code, slot = 0, how = 'swap') {
  if (!(id in DEFAULTS) || (code && (isPad(code) !== (slot === PAD_SLOT) || (PAD_ONLY.has(id) && slot !== PAD_SLOT)))) return false;
  if (code && how !== 'both') {
    let give = how === 'swap' ? keys[id][slot] : null; // (only the first clash gets your old key)
    for (let c = clashFor(id, code, slot); c; c = clashFor(id, code, slot)) { keys[c.id][c.slot] = give; give = null; }
  }
  keys[id][slot] = code || null;
  if (keys[id][0] && keys[id][0] === keys[id][1]) keys[id][1] = null;
  save();
  return true;
}
export const clearKey = (id, slot = 0) => setKey(id, null, slot);
export function resetKey(id) { keys[id] = [...DEFAULTS[id]]; save(); }
export function resetKeys(tab) {
  for (const [id, , , t] of CONTROLS) if (!tab || t === tab) keys[id] = [...DEFAULTS[id]];
  save();
}

// A mouse button as a key: the middle button and the two side buttons can be used
export const mouseCode = (button) => ({ 1: 'Mouse3', 2: 'Mouse2', 3: 'Mouse4', 4: 'Mouse5' })[button] || null;

// A key's name as printed on the keyboard (or on the gamepad)
export function keyName(code) {
  if (!code) return '—';
  if (isPad(code)) return PAD_NAMES[padStyle][Number(code.slice(3))] || `Button ${code.slice(3)}`;
  const named = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', MetaLeft: 'Cmd / Win', MetaRight: 'Right Cmd / Win', Enter: 'Enter', NumpadEnter: 'Num Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'Page Up', PageDown: 'Page Down', Mouse2: 'Right mouse', Mouse3: 'Middle mouse', Mouse4: 'Mouse back', Mouse5: 'Mouse forward', ContextMenu: 'Menu' };
  return named[code] || code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
}
