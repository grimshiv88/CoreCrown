// Front door flow: intro → title docks → Choose → Sign Up / Sign In → clouds → next screen.
import { powerMove, corePowerLevel, CORE_POWERS, knowSecrets, AWAKEN_LEVEL } from './data/corepowers.mjs';
import { aAn } from './data/words.mjs';
import { RACES, CLASSES, changeClass, changeRace, awakenClass, WATER_FIGHT, spreadPoints } from './data/game-data.mjs';
import { applyBeastRules } from './data/beasts.mjs';
import { HIDDEN_CLASSES, awakenBlocked, perkOf } from './data/hiddenclasses.mjs';
import { CLASS_CHANGE, RACE_CHANGE, socialClass, SOCIAL_NAME } from './data/standing.mjs';
import { sharedNotices } from './notices.js';
import { sharedSystemWindow, setSystemWindowSeconds } from './syswin.js';
import { TITLE_LIST, killGroup, mayClaimFirst, bonusText } from './data/titles.mjs';
import { createBossBar } from './bossbar.js';
import { trainLevel } from './data/castleplan.mjs';
import { renderCastlePlan, createCastleMini, renderCastleTrain, createCastleTraining, renderCrown } from './castleplan.js';
import { startIntro } from './intro.js';
import { createLoading } from './loading.js';
import * as api from './api.js';
import { GADGETS, readyIn, startRest, recallBlock } from './data/gadgets.mjs';
import { renderReboot } from './rebootui.js';
import { chestWindow } from './chestui.js';
import { paintCloudBanks } from './clouds.js';
import { openCreator } from './creator.js';
import { startWorld } from './world/world.js';
import { renderMap, createMinimap, mapShowsFriends, warmMap, QUEST_GOLD } from './mapview.js';
import { createCoords } from './coords.js';
import { createCompassBar } from './compassbar.js';
import { FRIEND_SPOTS_MS, cleanMarks } from './data/social.mjs';
import { wildLand, landWord, surveyTime, chartReward } from './data/discovery.mjs';
import { renderHud, renderStatus, renderSettings, renderControlsWindow, renderRankings, toggleMenu, renderWelcome, renderLeave, FEEL_DEFAULT, HUD_FLAGS, feelShown, bindHud, renderChallenge, helpHtml } from './status.js';
import { createProgress } from './progress.js';
import { wireBagDrag } from './bagdrag.js';
import { createHotbar } from './hotbar.js';
import { renderBag, renderShop, renderSmith, renderPotions, tabsHtml, setTabsClass, itemInfoHtml, orderAsk } from './bag.js';
import { ITEMS, RANKS, stoneOutFee, isGear, isPlainGear, isOwned, STOCK_MS, restockIn } from './data/items.mjs';
import { artifactOfGuard, ARTIFACT_NO } from './data/artifacts.mjs';
import { playWork } from './workscene.js';
import { playForge } from './forgeui.js';
import { qualityName } from './data/forging.mjs';
import { lookCode } from './data/forgeprint.mjs';
import { renderAssess, renderParents } from './idcard.js';
import { renderQuests, renderGuild, questTargets } from './quests.js';
import { renderLand, renderCave, renderEstate } from './landui.js';
import { setCityHomes, setFamilyHome } from './world/cityplan.js';
import { renderBank, renderDerrick, renderOilSpot } from './bankui.js';
import { renderHarbour, harbourAct } from './harbourui.js';
import { renderAscent } from './ascentui.js';
import { renderJobs, cityName } from './jobsui.js';
import { renderCaravan } from './caravanui.js';
import { JOB_OFFICE_ID, JOBS, WATCH_REACH } from './data/jobs.mjs';
import { depositById, BANK_ID, bankPlace } from './data/economy.mjs';
import { caveById } from './data/depths.mjs';
import { portalFee, portalKm, portalLevel, portalShut } from './data/portals.mjs';
import { openBuilder as openBuilderView } from './builder.js';
import { loadSculpts } from './characters/sculpt.js';

const sculptsReady = loadSculpts();
import { PLOT, REACH, inReach, plotPrice, purchaseCost, insideNation, setLandCharts, setLandBuyer, setLandOwners, setLandZones, zoneAt, nationAt, MAX_AT_ONCE } from './data/land.mjs';
import { makeStage } from './characters/stage.js';
import { buildCharacter, animateCharacter } from './characters/model.js';
import { wearGear } from './characters/gear.js';
import { fillIcons, warmIcons } from './characters/icons.js';
import { SPELLS, spellName } from './data/spells.mjs';
import { renderIdCard } from './idcard.js';
import { renderRooms } from './roomsui.js';
import { renderGroups } from './groupsui.js';
import { guildHall } from './guildhallui.js';
import { maker, makerClick, startDraft } from './badgemaker.js';
import { renderNations, nationRequest } from './nationui.js';
import { CHANGE_FEE, CAPITAL_FEE } from './data/nations.mjs';
import { renderSkills, renderSkillBar, updateSkillBar, renderPower } from './skillsui.js';
import { SKILLS } from './data/skills.mjs';
import { LIFE_SKILLS } from './data/lifeskills.mjs';
import { uniqueAbility, uniqueTier } from './data/unique.mjs';
import { racePower } from './data/beastpower.mjs';
import { awakenLook, awakened, trialState, awakeningsPassed, AWAKEN_NAMES } from './data/awakening.mjs';
import { challengeBar, applyCourtLooks } from './data/kings.mjs';
import { renderCult } from './cultui.js';
import { GATES_R } from './data/cults.mjs';
import { gameTime as realmTime, DAY_TEXT, now as realmNow } from './data/clock.mjs';
import { createDeathScreen } from './deathscreen.js';
import { PLACES, placesWithPositions, plotOf } from './data/world-layout.mjs';
import { createSocial } from './social.js';
import { createGifts } from './gifts.js';
import { createVoice } from './voice.js';
import { createPrayer } from './prayer.js';
import { createVoiceCommands } from './voicecmd.js';
import { createPowers } from './powersui.js';
import { setOrders, getOrders } from './data/weather.mjs';
import { createRadar } from './radarui.js';
import { createArena } from './arenaui.js';
import { createAwakening } from './awakening.js';
import { createMentors } from './mentorui.js';
import { knightTitle, postWords } from './data/mentors.mjs';
import { POWER_IDS } from './data/staff.mjs';

// Nothing in the game can be selected, copied or right-clicked, except the boxes you type in
const typing = (e) => e.target.closest?.('input, textarea, select, [contenteditable="true"]');
document.addEventListener('contextmenu', (e) => { if (!typing(e)) e.preventDefault(); });
document.addEventListener('selectstart', (e) => { if (!typing(e)) e.preventDefault(); });
document.addEventListener('dragstart', (e) => { if (!typing(e)) e.preventDefault(); });
import { actionFor, setKey, resetKeys, resetKey, clearKey, clashFor, CONTROL, PAD_SLOT, contextOf, isPad, codeFor, keyName, keyOrName, keyIs, closeKey, mouseCode, useAccountKeys, withKeys, useKeySet, useKeyDevice } from './data/controls.mjs';
import { createGamepad } from './gamepad.js';
import { thisDevice, uiScaleFor } from './data/device.mjs';
import { startTutorial } from './tutorial.js';
import { startJourney } from './journey.js';
import { ageOf, isChild, ceremonyDue, SCHOOLS, PARENT_JOBS, familyHome, houseDoor } from './data/birth.mjs';
import { UNDYING_LEVEL, WAIT_FROM_LEVEL, RENEW_AGE, MARRY_AGE, diedOfAge, downFor, deathWaitOff } from './data/life.mjs';
import { BODYGUARDS } from './data/hire.mjs';
import { suitorsFor } from './data/family.mjs';
import { renderFamily } from './familyui.js';
import { renderPets } from './petsui.js';
import { REVIVE_SECS, REVIVE_HP } from './data/pets.mjs';
import { renderAcademy, renderCeremony } from './schoolui.js';
import { renderAppraise } from './appraiseui.js';
import { renderLegend, judgeText } from './legendui.js';
import { renderSurgeon } from './surgeonui.js';
import { piecesCost, isRuler, largestTerritory, COUNTRY_PLOTS } from './data/building.mjs';
import { money, moneyWords } from './data/money.mjs';
import { GATE_PRICE } from './data/rifts.mjs';
import { PASS_NAME } from './data/citypass.mjs';
import { VISAS } from './data/visas.mjs';
import { flagHtml, fillFlags, countryOptions, wireCountryPicker } from './flag.js';
import { accountSteps } from './accountsteps.js';
import { openTerms } from './termsview.js';
import { serverPicker } from './serverpick.js';
import { TERMS_VERSION } from './data/terms.mjs';
import { setGore } from './world/deaths.js';
import { createTrade } from './tradeui.js';

paintCloudBanks();

const $ = (id) => document.getElementById(id);
const panels = ['choose', 'servers', 'signup', 'signin', 'story', 'forgot', 'auth-step'];

function show(panelId) {
  for (const id of panels) $(id).classList.toggle('hidden', id !== panelId);
  $(panelId).querySelector('input')?.focus();
}

// sign-in codes, adding and confirming the email, new passwords (enterRealm is hoisted)
const steps = accountSteps({ el: $('auth-step'), show, enter: (r) => enterRealm(r) });

const intro = startIntro($('scene'), {
  onFlash() {
    const flash = $('flash');
    flash.classList.remove('on');
    void flash.offsetWidth; // restart the animation
    flash.classList.add('on');
  },
  onTitle() {
    $('title').classList.remove('hidden');
    $('title').classList.add('reveal');
  },
  onDone() {
    $('title').classList.remove('reveal');
    $('title').classList.add('docked');
    // after "Switch account" the sign-in form opens straight away
    let switching = false;
    try { switching = sessionStorage.getItem('ar.switch') === '1'; sessionStorage.removeItem('ar.switch'); } catch { /* blocked */ }
    // the link in an email (confirm the email, reset the password) opens its own step
    setTimeout(async () => { if (!(await steps.fromLink())) show(switching ? 'signin' : 'choose'); }, 900);
    removeSkip();
  },
});

// Click or press a key during the intro to skip it
const skip = () => intro.skip();
function removeSkip() {
  window.removeEventListener('pointerdown', skip);
  window.removeEventListener('keydown', skip);
}
window.addEventListener('pointerdown', skip);
window.addEventListener('keydown', skip);

document.querySelectorAll('[data-go]').forEach((el) => {
  el.addEventListener('click', () => show(el.dataset.go));
});

api.isPreviewMode().then((on) => $('preview-note').classList.toggle('hidden', !on));

// Stay signed in: if this browser remembers an account, offer to go straight back in
api.resume().then((r) => {
  if (!r?.account) return;
  $('welcome-name').textContent = r.account.character?.name || r.account.username;
  if (r.account.server) $('welcome-server').textContent = `Server: ${r.account.server.name} · ${r.account.server.code}`;
  $('welcome-back').classList.remove('hidden');
  $('continue-btn').addEventListener('click', () => steps.next(r));
  $('signout-btn').addEventListener('click', async () => { await api.signOut(); $('welcome-back').classList.add('hidden'); });
});

// Clouds roll in from both sides, the next screen loads behind them, then they roll away.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// While they are closed the loading screen (loading.js) shows how far along the world is, and the
// clouds only part once it is truly ready.
const loading = createLoading($('clouds'));
async function cloudTransition(loadNext, text) {
  const clouds = $('clouds');
  clouds.classList.add('closed');
  loading.open(text);
  await wait(1300);
  try {
    await Promise.all([loadNext(), wait(1200)]);
    await loading.finish();
  } finally {
    loading.close();
    clouds.classList.remove('closed');
  }
}
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

// After signing in: character creation for a new account, otherwise straight into the world.
let myAccount = null; // the signed-in account (its email and 2-step sign-in, for Settings)
// the keys are saved with the account a moment after the last change
let keysTimer = 0;
const sendKeys = (k) => { clearTimeout(keysTimer); keysTimer = setTimeout(() => api.saveKeys(k).catch(() => {}), 800); };
function enterRealm({ account }) {
  myAccount = account;
  setGore(account.gore); // (torn skin and spilt oil only for players 14 and over)
  useAccountKeys(account.keys, sendKeys);
  return cloudTransition(async () => {
    if (account.character) loading.step('self', 0);
    await sculptsReady; // the sculpted bodies, so characters are built from them
    intro.stop();
    $('scene').classList.add('hidden');
    $('ui').classList.add('hidden');
    if (account.character) { loading.step('self', 0.6); await nextPaint(); await startGame(account.character); }
    else openCreation(account.username);
  }, account.character ? 'Loading the realm' : 'Opening character creation');
}

let creator = null;
function openCreation(username) {
  $('creator-root').classList.remove('hidden');
  creator = openCreator($('creator-root'), {
    username,
    async onBorn() {
      return (await api.createCharacter({})).character;
    },
    async onEnter(character) {
      await cloudTransition(async () => {
        loading.step('self', 0.3);
        await nextPaint();
        creator.close();
        $('creator-root').classList.add('hidden');
        await startGame(character);
      });
    },
  });
}

let world = null;
let liveRef = null; // the live link to nearby players (live.js), once it is running
let arena = null; // the Colosseum (see arenaui.js)
let awakening = null; // Awakening Trials (see awakening.js)
let mentors = null; // the masters who teach secret techniques (see mentorui.js)
let tutorial = null; // the guide for new players, while it runs (see tutorial.js)
let journey = null; // a newcomer's first journey: goals with arrows and notices (see journey.js)
let presenceOn = false; // (the loop that shows other players runs once, whatever world is current)
let prayer = null; // the prayer pause, for every player (see prayer.js)
let playerCountry = () => null; // the country of the character playing now (for its prayer-time method)
let voiceChat = null; // voice chat (see voice.js)
let adminTake = null; // takes in a change the game's owner made to the character playing now (see startGame)
let adminHintAt = 0;
// a save refused for being older than the owner's change (api.js)
window.addEventListener('ar-admin-change', () => adminTake?.());
import { esc } from './esc.mjs';
let social = null; // friends and chat
let friendSpotsTimer = null; // asks where your friends are (one at a time, whatever character is playing)
let trade = null; // trading with other players (see tradeui.js)
let gifts = null; // gifts and pet orders from the realm's keepers (gifts.js)
const settings = (() => {
  try { return { camera: 'free', ...JSON.parse(localStorage.getItem('ar-settings') || '{}') }; } catch { return { camera: 'free' }; }
})();
let coordsHud = null; // the coordinates under the minimap (coords.js)
let compassBar = null; // the compass bar across the top (compassbar.js)
let markReachTimer = null; // clears a map mark once you reach it
const saveSettings = () => { try { localStorage.setItem('ar-settings', JSON.stringify(settings)); } catch { /* private window */ } };
// The device the game is on (see data/device.mjs): the page knows it (body.dev-phone, dev-xbox ...),
// and the windows, buttons and text are drawn bigger on a TV or console (Settings → Size of windows and text)
function fitScreen() {
  const kind = thisDevice().kind, b = document.body;
  for (const c of [...b.classList]) if (c.startsWith('dev-')) b.classList.remove(c);
  b.classList.add(`dev-${kind}`);
  const size = Number(settings.uiSize) || uiScaleFor(kind);
  document.documentElement.style.setProperty('--ui-zoom', String(Math.min(1.5, Math.max(1, size))));
}
fitScreen();
setSystemWindowSeconds(settings.sysWinSec);
const FIST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.5a1.5 1.5 0 0 1 3 0V10m0-3.2a1.5 1.5 0 0 1 3 0V10m0-2.6a1.5 1.5 0 0 1 3 0V11m0-1.4a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2.2a2 2 0 0 1 2.4-2l1.6.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SWORD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4l-9.5 9.5M20 4h-4l-8 8m12-8v4l-8 8M6.5 13.5l4 4M8 15l-4 4m0 0l1 1m-1-1l-1-1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function startGame(character) {
  // your map marks out in the world (pillars of light, compass bar, minimap), or only on the world map (Settings)
  const NO_MARKS = [];
  const marksAbroad = () => (settings.marks === 'map' ? NO_MARKS : character?.mapMarks || NO_MARKS);
  // your family's house: "Home" on the world map, the minimap and the compass bar
  const home = familyHome(character);
  setFamilyHome(home);
  const homeDot = home && { id: 'home', x: home.x, z: home.z, colour: '#ff7a8a', name: 'Home', home: true };
  // where your quests send you (quests.js questTargets): a gold "!" on the world map and the minimap
  // always, and, like your marks, a pillar of light and a dot on the compass bar. Checked once a
  // second; the lists only change when the places do (a quest taken, reached or done).
  let questDots = NO_MARKS, questKey = '';
  // the places your party lit on their maps (data/groups.mjs ping): a pillar of light in each one's colour
  let partyDots = NO_MARKS, partyKey = '';
  const markLights = () => (settings.marks === 'map' ? NO_MARKS : [...marksAbroad(), ...questDots, ...partyDots]);
  let compassFrom = null, compassList = [];
  const compassMarks = () => { // (your marks, your quests' places, and Home unless a mark already stands on it; worked out only when they change)
    const list = marksAbroad();
    if (list !== compassFrom) { compassFrom = list; compassList = [...list, ...questDots, ...partyDots, ...(homeDot && !list.some((m) => Math.hypot(m.x - homeDot.x, m.z - homeDot.z) < 10) ? [homeDot] : [])]; }
    return compassList;
  };
  const refreshQuestDots = () => {
    const list = questTargets(character);
    const key = list.map((m) => `${m.id}|${m.x}|${m.z}`).join(',');
    if (key === questKey) return;
    questKey = key;
    questDots = list.map((m) => ({ ...m, colour: QUEST_GOLD, quest: true }));
    compassFrom = null;
    world?.setMarkBeams?.(markLights());
  };
  $('game').classList.remove('hidden');
  const overlay = $('overlay');
  const ui = { selected: null, pending: {}, pick: [], shopMsg: '', smithMsg: '', questMsg: '', plot: null, landChoice: 'house', landMsg: '', landBusy: false, basket: [], minePick: [], charts: {}, lockLetGo: 0 };
  // when the browser last let the mouse go (its own Esc): that Esc doesn't also ask to leave the game
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) ui.lockLetGo = performance.now(); });
  // Your own marks on the world map (kept with your character) and where your friends are (asked for
  // every few seconds while friends are shown on the map and you have a friend in the game)
  const friendSpots = { list: [], at: 0, busy: false };
  async function refreshFriendSpots(force = false) {
    if (friendSpots.busy || !mapShowsFriends()) return;
    if (!force && Date.now() - friendSpots.at < FRIEND_SPOTS_MS) return;
    friendSpots.busy = true; friendSpots.at = Date.now();
    try { friendSpots.list = (await api.friendSpots()).friends || []; } catch { /* try again in a moment */ }
    friendSpots.busy = false;
  }
  clearInterval(friendSpotsTimer);
  friendSpotsTimer = setInterval(() => {
    if (!mapShowsFriends()) { friendSpots.list = []; return; }
    const mapOpen = overlay && !overlay.classList.contains('hidden') && overlay.dataset.panel === 'map';
    // with the map shut, only bother when one of your friends is online
    if (mapOpen || (social?.friendsOnline?.() ?? true)) refreshFriendSpots();
  }, 1000);
  let marksTimer = null;
  const mapExtra = {
    pins: {
      list: () => character?.mapMarks || [],
      save(list) {
        character.mapMarks = cleanMarks(list);
        world?.setMarkBeams?.(markLights());
        clearTimeout(marksTimer);
        marksTimer = setTimeout(() => api.saveMapMarks(character.mapMarks).catch((err) => showArea(err.message)), 700);
      },
    },
    friends: { spots: () => friendSpots.list, refresh: () => refreshFriendSpots(true) },
    // your party's lights: a place you tap on the map lights up for them too (data/groups.mjs ping)
    party: {
      get on() { return !!ui.groups?.party; },
      lights: () => partyDots,
      shared: null, // (the id of your mark the party sees)
      share(m) { this.shared = m.id; api.groupsAct({ action: 'ping', kind: 'party', x: m.x, z: m.z, name: m.name }).then(takeGroups).catch((err) => showArea(err.message)); },
      clear() { this.shared = null; api.groupsAct({ action: 'ping', kind: 'party', clear: true }).then(takeGroups).catch(() => {}); },
    },
    rifts: () => world?.openRifts?.() || [], // (the Gates open now: data/rifts.mjs)
    marching: () => world?.marchingRifts?.() || [], // (dungeon breaks on the march to their towns)
    // what your map shows (data/discovery.mjs); an admin with See hidden places on sees it all
    know: {
      found: () => character.found, charts: () => ui.charts, beaten: (id) => !!character.caves?.[id],
      dens: () => character.villages?.list || [],
      get all() { return !!ui.adminPowers?.on('reveal'); },
      // name a land you found and claim it, or sell its chart to the Guild
      me: () => character.name,
      reload: () => loadCharts(),
      async chart(isle, how, name) {
        if (how === 'name') { // (a name of your own, kept with your save until you chart it)
          const n = game.nameIsle(isle, name);
          if (n.error) throw new Error(n.error);
          await game.saveNow();
          return `Saved. You call it ${n.name} on your map. Chart it to put that name on everyone's map.`;
        }
        await game.saveNow(); // (the server must know you found it)
        const r = await api.chartLand(isle, how, name);
        takeCharts(r.charts);
        game.setCoins(r.coins);
        const w = wildLand(isle), called = r.charts[isle].name;
        if (how === 'rename') return `Renamed. It is ${called} on every map now.`;
        return how === 'sell' ? `The Guild paid you ${money(r.reward)}. ${called} is on everyone's map now.`
          : w.kind === 'island' ? `${called} is yours, part of the nation you rule (found one in the Party, Guild and Nation window if you have none yet). Land on it is free for you: stand on it, open the land grid and take what you need.`
          : r.charts[isle].whole ? `You founded a nation on ${called}. It is the first land you founded, so all of it is free for you: stand on it, open the land grid and take what you need.` : `You founded a nation on ${called}. Any ${r.charts[isle].grant} plots there you choose are free for you; the rest is for other players.`;
      },
    },
    level: () => character?.level,
  };
  // the charts of the uncharted lands: what each was named and whose it is
  function takeCharts(charts) { ui.charts = charts || {}; setLandCharts(ui.charts); world?.setCharts(ui.charts); }
  const loadCharts = () => api.chartList().then((r) => takeCharts(r.charts)).catch(() => {});
  // what lifts your City Pass besides birth and level (see data/citypass.mjs): houses you own, a crown
  const passPerks = () => {
    const homes = (ui.homes || []).filter((h) => h.mine).map((h) => ({ city: h.city, tier: String(h.house).replace(/\d+$/, '') }));
    const king = (ui.courts || []).some((q) => q.king && !q.king.npc && q.king.name === character.name);
    return { homes, crowned: king ? 'King' : ui.groups?.nation ? 'Emperor' : false };
  };
  setInterval(() => world?.setPassPerks(passPerks()), 3000);
  let hudQueued = false;

  // The Unique Skill climbs a rank when a proof of growth is earned (the server checks the proof
  // and the SS / SSS world limits)
  let climbing = false;
  async function climbRank() {
    if (climbing) return;
    climbing = true;
    try {
      await game.saveNow();
      const r = await api.rankUp(character);
      if (r?.ok) {
        character.uniqueSkill = r.uniqueSkill;
        sysWin({ kind: 'rank', main: `${r.uniqueSkill.name}: rank ${r.uniqueSkill.rank}`, lines: ['Your Unique Skill grew stronger.'] });
      }
    } catch { /* not yet, or the rank is full: tried again on the next proof */ }
    climbing = false;
  }
  // The main power (data/corepowers.mjs): at level 10 the server gives it, free and for life, by a
  // roll it makes once; later it opens secret techniques. Asked on start, on levelling, and now and then.
  let coreAsking = false;
  async function checkCore() {
    if (coreAsking || !game || character.child) return;
    if (!character.corePower && (character.level || 1) < AWAKEN_LEVEL) return;
    coreAsking = true;
    try {
      await game.saveNow();
      const r = await api.corePower(character);
      if (r?.ok) {
        const had = (character.corePower?.tech || []).length;
        if (r.corePower) character.corePower = { ...r.corePower, xp: Math.max(r.corePower.xp || 0, character.corePower?.xp || 0), used: { ...(r.corePower.used || {}), ...(character.corePower?.used || {}) } };
        knowSecrets(r.secrets);
        const P = r.corePower && CORE_POWERS[r.corePower.id];
        if (r.awakened && P) {
          sysWin({ kind: 'core', main: `${P.icon} ${P.name}`, lines: [`Your ${P.part} wakes inside you. This power is yours for life.`, P.moves.map((m) => m.name).join(' · '), 'Its moves are on your skill bar.'] });
          world?.say(`Core Awakening: ${P.name}! ${P.text}`, 'exp');
        }
        const now = (character.corePower?.tech || []).length;
        if (now > had && !r.awakened) { const s = r.secrets[r.secrets.length - 1]; if (s) sysWin({ kind: 'power', main: `Secret technique: ${s.name}`, lines: [s.teaser] }); }
        drawSkillBar();
      }
    } catch { /* tried again later */ }
    coreAsking = false;
  }
  setTimeout(checkCore, 4000);
  setInterval(checkCore, 3 * 60 * 1000);
  // ---------- the System window and first titles (data/titles.mjs) ----------
  const sysWin = (w) => sharedSystemWindow($('game')).show(w);
  // who holds each first title ({ id: { name, mine } }), and the ones already asked for this session
  ui.firsts = null;
  const firstTried = new Set();
  function loadFirsts() {
    return api.titleFirsts().then((r) => {
      ui.firsts = r.firsts || {};
      // (won before, but the character's copy missed it: the server's table is the truth)
      for (const [id, f] of Object.entries(ui.firsts)) if (f.mine && !character.titlesGiven?.includes(id)) game.gainTitle(id);
      tryFirsts();
      if (overlay.dataset.panel === 'status' && !overlay.classList.contains('hidden')) drawPanel();
    }).catch(() => {});
  }
  // skills and spells that weren't of your element, and what took their place (progress.js matchElements)
  function tellSwaps(list) {
    if (!list.length) return;
    const nm = (id) => SKILLS[id]?.name || (SPELLS[id] ? spellName(SPELLS[id], character) : id);
    const one = ([a, b]) => (!b ? `${nm(a)} is gone` : ITEMS[b] ? `the ${ITEMS[b].name} came out of your gear into your bag` : `${nm(a)} became ${nm(b)}`);
    showArea(`Only skills and element arts of your own element stay with you: ${list.map(one).join(', ')}.`);
    drawSkillBar();
    game.saveNow().catch(() => {}); // (so the same swap isn't made again, differently, next time)
  }
  async function tryFirsts() {
    if (!ui.firsts) return;
    for (const t of TITLE_LIST) {
      if (t.kind !== 'first' || ui.firsts[t.id] || firstTried.has(t.id) || !mayClaimFirst(character, t.id)) continue;
      firstTried.add(t.id);
      try {
        await game.saveNow(); // (the server checks the deed on its own copy)
        const r = await api.claimFirst(t.id);
        ui.firsts[t.id] = { name: r.won ? character.name : r.holder, mine: !!r.won };
        if (r.won) game.gainTitle(t.id);
      } catch { /* tried again next session */ }
    }
  }
  const game = createProgress(character, {
    save: (p) => api.saveProgress(p).catch(() => {}),
    onChange(what) {
      // HP ticks often while resting, so the HUD redraws at most once a frame
      if (!hudQueued) { hudQueued = true; requestAnimationFrame(() => { hudQueued = false; drawHud(); }); }
      if (what === 'gear') world?.refreshGear();
      if (what === 'form') world?.rebuildAvatar();
      if (what !== 'hp' && what !== 'fatigue' && what !== 'sp' && !overlay.classList.contains('hidden')) drawPanel();
      if (what === 'skills') drawSkillBar();
    },
    onEvent(type, data) {
      // (an upgrade or evolution has its own window for the same level)
      if (type === 'level' && ui.sysUpgrade !== data) sysWin({ kind: 'level', main: `Level ${data}`, lines: ['New Stat Points and a purse of coins.', 'A little health and GP come back.', 'Place your points in Status (C).'] });
      if (type === 'level') tryFirsts();
      if (type === 'title') sysWin({ kind: data.kind === 'hidden' ? 'cleared' : data.kind === 'first' ? 'first' : 'title', main: data.name, lines: [data.how, `Worn, it gives ${bonusText(data.bonus)}.`, 'Wear up to 3 titles from Status (C), Titles.'] });
      // a knight's secret quest (data/mentors.mjs): their letter, then their summons
      if (type === 'knight-letter') sysWin({ kind: 'hidden', main: 'A sealed letter has come for you', lines: [`${data.mentor.name}, ${knightTitle(data.mentor)}, has heard of your deeds and sets you tasks.`, withKeys('Open Quests ({key:quests}) to read it.')] });
      if (type === 'knight-summons') sysWin({ kind: 'hidden', main: `${data.mentor.name} summons you`, lines: [`Your tasks are done. Go to them ${postWords(data.mentor, PLACES.find((q) => q.id === data.mentor.city)?.name)}.`, 'Your summons opens every gate of the city.'] });
      if (type === 'hidden-quest') sysWin({ kind: 'hidden', main: 'A hidden quest has begun', lines: [data.how, 'Its reward is a secret title.'] });
      if (type === 'bag-full') world?.say('Your bag is full', 'hurt');
      if (type === 'gear-wear') world?.say(data.state === 'broken' ? `Your ${data.name} has broken! ${data.weapon ? 'You fight with your fists' : 'It guards nothing'} until it is mended at a forge` : `Your ${data.name} is badly worn and ${data.weapon ? 'hits softer' : 'guards less'}. Have it mended at a forge`, 'hurt');
      if (type === 'gear-level') world?.say(`The ${data.name} needs level ${data.need} to ${data.weapon ? 'wield' : 'wear'}`, 'hurt');
      if (type === 'no-funds') noFunds(data.need);
      if (type === 'artifact-stays') showArea(ARTIFACT_NO);
      if (type === 'rank-due') climbRank();
      // a hidden class (data/hiddenclasses.mjs): a hint halfway to its deed, the offer at the end
      if (type === 'hidden-hint') showArea(HIDDEN_CLASSES[data].hint);
      if (type === 'hidden-path') offerPath(data);
      if (type === 'element-swaps') tellSwaps(data);
      if (type === 'technique') { world?.say(`New technique: ${SKILLS[data.id].name}`, 'exp'); showArea(`Your teacher taught you ${SKILLS[data.id].name}. It is on your skills now.`); drawSkillBar(); }
      if (type === 'life-level') { world?.say(`${LIFE_SKILLS[data.id].name} level ${data.level}`, 'exp'); showArea(`${LIFE_SKILLS[data.id].name} is now level ${data.level}${data.level % 10 ? '' : `: you are ${/^[AE]/.test(data.title) ? 'an' : 'a'} ${data.title}`}. See your Skills page in Status.`); }
      if (type === 'neglect') showArea('You have not visited your parents for too long. It is now on your record.');
      if (type === 'evolved') { world?.say('Your weapon evolved!', 'exp'); showArea(`Your weapon evolved into the ${data.name}!`); }
      if (type === 'spell') {
        const sp = SPELLS[data.id];
        game.attachSpell(data.id);
        world?.say(`New element art: ${sp.name}`, 'exp');
        newPower({ kind: 'spell', id: data.id });
      }
      if (type === 'upgrade') {
        ui.sysUpgrade = data.level;
        sysWin(data.evolution ? { kind: 'evolve', main: `Level ${data.level}`, lines: ['A seal breaks: you evolve.', 'Ten Stat Points, and more of your Unique Skill.'] }
          : { kind: 'upgrade', main: `Level ${data.level}`, lines: ['Every stat +2.', data.skill ? `New skill: ${SKILLS[data.skill].name}` : ''] });
        if (data.skill) { world?.say(`New skill: ${SKILLS[data.skill].name}`, 'exp'); drawSkillBar(); newPower({ kind: 'skill', id: data.skill }); }
      }
      // the Core Awakening at level 10, and the main power's own level going up
      if (type === 'level' && !character.corePower && data >= AWAKEN_LEVEL) checkCore();
      if (type === 'power-level' && character.corePower) { const P = CORE_POWERS[character.corePower.id]; if (P) { sysWin({ kind: 'power', main: `${P.name}: level ${data.level}`, lines: ['Every move lasts a little longer and hits a little harder.'] }); drawSkillBar(); } if (data.level % 10 === 0) checkCore(); }
      // an evolution lets more of the Unique Skill out
      if (type === 'level' && uniqueTier(data) > ui.uniqueTier) { ui.uniqueTier = uniqueTier(data); drawSkillBar(); newPower({ kind: 'unique' }); }
      // an Awakening Trial is ready (see awakening.js)
      if (type === 'level' && trialState(character) === 'ok' && ui.awakenTold !== awakeningsPassed(character)) {
        ui.awakenTold = awakeningsPassed(character);
        world?.say('Your Unique Skill stirs...', 'exp');
        showArea(`Your Unique Skill stirs: the ${AWAKEN_NAMES[ui.awakenTold + 1]} is ready. Open Skills to begin its trial.`);
      }
    },
  });

  // ---------- the game's owner changed you on the admin board ----------
  // No reload: the change is taken in where you stand. A beam of light comes down round you, a message
  // says what changed, and you play on. The server says there is a change in its presence replies, at
  // once through Realtime when that is on (live.js), and by refusing a save that is older than it.
  let adminTaking = false;
  const bodyOf = (ch) => JSON.stringify([ch.race, ch.form, ch.stage || 0, ch.look || {}, awakened(ch), Math.floor(ageOf(ch))]);
  adminTake = async () => {
    if (adminTaking || !world) return;
    adminTaking = true;
    const seen = api.adminRevision();
    try {
      const fresh = await api.freshCharacter();
      if (!fresh) { api.leaveQuietly(); location.reload(); return; } // (the character is gone: back to the title screen)
      if ((Number(fresh.adminRev) || 0) <= seen) return;
      const notes = (fresh.adminNotes || []).filter((n) => n.rev > seen);
      const moved = notes.some((n) => n.moved) && Number.isFinite(fresh.location?.x) && Number.isFinite(fresh.location?.z);
      const healed = fresh.hp == null || fresh.hp >= 1e6;
      // what is fresher here than in the server's copy stays: where you stand (unless you were moved),
      // hunger, SP (unless it was filled: a new level, stats or class) and HP and tiredness (unless you were healed)
      const keep = ['hunger', ...(fresh.sp == null ? [] : ['sp']), ...(moved ? [] : ['location']), ...(healed ? [] : ['hp', 'fatigue'])];
      const bodyWas = bodyOf(character);
      game.replace(fresh, keep);
      if (bodyOf(character) !== bodyWas) world.rebuildAvatar(); else world.refreshGear();
      if (moved) world.moveTo(fresh.location.x, fresh.location.z);
      if (deathScreen.showing && !(downFor(fresh, realmNow()) > 0)) deathScreen.end(); // (the wait was ended or switched off)
      ui.uniqueTier = uniqueTier(character.level);
      drawSkillBar();
      // their land, caves, houses or islands were taken back or given: everyone's land is loaded again
      if (notes.some((n) => n.land)) { api.landList().then((r) => setLands(r.plots || [], r.zones)).catch(() => {}); loadCaves(); loadCharts(); loadHomes(); }
      // (a change with no note was made by the player themselves on the website: no beam for that)
      if (!notes.length) { world.say('Your character was changed outside this window (on the website).', 'note'); return; }
      world.blessing();
      // (a friend's Core Reboot comes the same way, but it was not the owner)
      const rebooted = notes.filter((n) => n.reboot), owner = notes.filter((n) => !n.reboot);
      if (rebooted.length) world.say(`${rebooted.map((n) => n.reboot).join(' and ')} restarted your Core with a Core Reboot. You may leave the Repair Bay now`, 'area');
      if (!owner.length) return;
      const said = owner.map((n) => n.text).filter(Boolean).join('; ');
      world.say(`The game's owner changed your character${said ? `: ${said}` : ''}`, 'area');
    } catch (e) { console.warn('admin change', e); } finally { adminTaking = false; }
  };

  // ---------- not enough coins: "Insufficient funds" in the middle of the screen ----------
  let fundsTimer = null;
  function noFunds(need) {
    let el = document.getElementById('no-funds');
    if (!el) { el = document.createElement('div'); el.id = 'no-funds'; el.setAttribute('role', 'alert'); document.body.appendChild(el); }
    const have = character.coins;
    el.innerHTML = `<b>Insufficient funds</b>${need ? `<span>You need ${money(need)} and have ${money(have)}${need > have ? ` (${money((need - have))} short)` : ''}.</span>` : ''}`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(fundsTimer);
    fundsTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  window.addEventListener('ar-no-funds', (e) => noFunds(e.detail?.need));

  // ---------- a new power: a window says what it is and what it does, and where it went ----------
  ui.uniqueTier = uniqueTier(character.level);
  ui.powers = [];
  function newPower(p) {
    ui.powers.push(p);
    if (overlay.dataset.panel !== 'power' || overlay.classList.contains('hidden')) { ui.skillMsg = ''; openPanel('power'); } else drawPanel();
  }

  // ---------- the Bounty Board in the Guild Hall ----------
  function loadBounties() {
    ui.bounty = null;
    api.bountiesList().then((r) => { ui.bounty = { board: r.board }; }).catch(() => { ui.bounty = { board: [] }; })
      .then(() => { if (overlay.dataset.panel === 'guild' && !overlay.classList.contains('hidden')) drawPanel(); });
  }

  // ---------- meeting rooms in the Guild Hall ----------
  function takeRentals(list) {
    ui.rentals = list || [];
    const allowed = {};
    for (const r of ui.rentals) if (r.allowed) allowed[r.room] = r.until;
    const guildRoom = ui.groups?.hall?.guild?.room; // (your guild's own room, rented by the week)
    if (guildRoom) allowed[guildRoom.id] = guildRoom.until;
    world?.setRooms(allowed);
    castleAccess();
    if (overlay.dataset.panel === 'rooms' && !overlay.classList.contains('hidden')) drawPanel();
  }
  // parties and guilds: invites show up as a note on screen
  let seenInvites = null;
  function takeGroups(v) {
    ui.groups = v;
    // the others' party lights (yours is one of your own marks already)
    const me = myAccount?.username || '';
    const lights = (v.party?.lights || []).filter((q) => q.by.toLowerCase() !== me.toLowerCase());
    const key = lights.map((q) => `${q.by}|${q.x}|${q.z}|${q.name}|${q.colour}`).join(',');
    if (key !== partyKey) {
      partyKey = key;
      partyDots = lights.map((q) => ({ id: `party${q.by.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 11)}`, x: q.x, z: q.z, name: `${q.by}: ${q.name}`, colour: q.colour, party: q.by }));
      compassFrom = null;
      world?.setMarkBeams?.(markLights());
    }
    world?.setParty(v.party?.members.map((m) => m.name) || []); // (the others in your party glow for you)
    world?.setRiftGuild(v.guild?.id); // (a Gate your guild bought lets you in)
    const ids = new Set(v.invites.map((i) => i.id));
    if (!seenInvites && v.invites.length) showArea(`You have ${v.invites.length === 1 ? 'an invite' : `${v.invites.length} invites`} waiting. Press ${keyName(codeFor('groups'))} to answer.`);
    if (seenInvites) for (const i of v.invites) if (!seenInvites.has(i.id)) showArea(`${i.from} invites you to ${i.kind === 'party' ? 'their party' : `the guild ${i.label}`}. Press ${keyName(codeFor('groups'))} to answer.`);
    seenInvites = ids;
    if (ui.rentals) takeRentals(ui.rentals); // (your guild's room may have changed)
    castleAccess();
    if (overlay.dataset.panel === 'groups' && !overlay.classList.contains('hidden') && !ui.groupBusy) drawPanel();
  }
  // who may walk into the Emperors' Castle today, and use its private portal: the castle's own
  // people, and admins
  const castleRights = () => ({ emperor: !!ui.groups?.nation, guildMaster: !!ui.groups?.guild?.mine, guest: (ui.rentals || []).some((r) => r.room.startsWith('castle') && r.allowed && !r.mine), admin: !!ui.isAdmin || !!(myAccount?.powers || []).length });
  function castleAccess() {
    world?.setCastleAccess(castleRights());
  }
  function loadGroups() { api.groupsList().then(takeGroups).catch(() => {}); }
  // the nations and your passports (asked for at the start, for the ID card, and when the window opens)
  // the nations: whose land is closed to you goes to the world's border guards, and their
  // soldiers stand on guard round their castles (hostile to you in a war)
  function takeNations(v) {
    ui.nations = v;
    world?.setBorders(v.nations.filter((n) => n.entry && ['need', 'banned'].includes(n.entry.mine)).map((n) => ({ emperor: n.emperor, name: n.name, banned: n.entry.mine === 'banned' })));
    const foes = new Set((v.wars || []).filter((w) => w.on && w.side != null).flatMap((w) => w.sides[1 - w.side]));
    world?.setGarrisons(v.nations.filter((n) => n.seat && n.army?.guard.length).map((n) => ({ id: n.id, name: n.name, x: n.seat.x, z: n.seat.z, soldiers: n.army.guard, hostile: foes.has(n.id) && !character?.child })));
  }
  function loadNations() { api.nationsList().then((v) => { takeNations(v); if (overlay.dataset.panel === 'nations' && !overlay.classList.contains('hidden') && !ui.nationBusy) drawPanel(); }).catch(() => {}); }
  const passports = () => (ui.nations?.nations || []).filter((n) => n.role).map((n) => n.name);
  // On the land of a nation in a war that is being fought: the line to show, else null
  function warHere() {
    const v = ui.nations;
    if (!v?.wars?.some((w) => w.on) || !world) return null;
    const at = world.here(), { ix, iz } = plotOf(at.x, at.z);
    const plot = [...(ui.myPlots || []), ...(ui.otherPlots || [])].find((p) => p.ix === ix && p.iz === iz);
    if (!plot) return null;
    const owner = String(plot.owner).toLowerCase();
    const nation = v.nations.find((n) => String(v.lords?.[n.id] ?? n.emperor).toLowerCase() === owner);
    const w = nation && v.wars.find((x) => x.on && x.sides.flat().includes(nation.id));
    return w ? `War zone: the land of ${nation.name}, in the war of ${w.names[0]} against ${w.names[1]}.${w.side == null ? '' : ' Enemy players slain here score for your side.'}` : null;
  }
  // ---------- cults and the Order of the Dawn ----------
  // Missions are counted here (kills near towns, kills by night, a night visit to a village waystone)
  // and kept in this browser until done.
  const missionCount = (m) => { try { return Number(localStorage.getItem(`ar-mission-${m.id}`)) || 0; } catch { return 0; } };
  const setMissionCount = (m, n) => { try { localStorage.setItem(`ar-mission-${m.id}`, String(n)); } catch { /* private window */ } };
  function takeCult(v) {
    if (!v) return;
    ui.cult = v;
    // the Cult / Order window shows in the menu only for those who have had the call (or could found a cult)
    const menu = v.cult ? 'Syndicate' : v.order ? 'The Order' : v.canFound ? 'Syndicate' : null;
    if (menu !== (character.secretMenu || null)) { character.secretMenu = menu; drawHud(); }
    // gave the cult away: its powers and its coins are gone
    if (v.stripped && !ui.stripping) {
      ui.stripping = true;
      game.loseCult(v.stripped.reduce((a, x) => a + (x.coins || 0), 0));
      showArea('You gave the syndicate away. Its shadow powers and every coin it gave you are gone.');
      api.cultAct({ action: 'ack' }).then((r) => { ui.stripping = false; takeCult(r); }).catch(() => { ui.stripping = false; });
    }
    // the call comes out of nowhere: the message springs open at once
    if (v.invited && !ui.cultOffered) { ui.cultOffered = true; world?.say('A voice speaks in the shadows…', 'hurt'); openPanel('cult'); return; }
    if (overlay.dataset.panel === 'cult' && !overlay.classList.contains('hidden')) drawPanel();
  }
  function loadCult() { api.cultsView().then(takeCult).catch(() => {}); }
  // Something done in the world that might bring the call (which deeds count is the server's secret)
  function deed(id) { if (!ui.cult?.cult && !ui.cult?.order && !ui.cult?.choice) api.cultAct({ action: 'deed', deed: id }).then(takeCult).catch(() => {}); }
  const activeMissions = () => [...(ui.cult?.cult?.missions || []), ...(ui.cult?.order?.missions || [])];
  function missionStep(kind) {
    for (const m of activeMissions()) {
      if (m.kind !== kind || ui.missionBusy?.[m.id]) continue;
      const n = missionCount(m) + 1;
      setMissionCount(m, n);
      if (n < m.need) continue;
      (ui.missionBusy ||= {})[m.id] = true;
      api.cultAct({ action: 'done', id: m.id }).then((r) => {
        game.gainCoins(r.coins || 0);
        world?.say(`Mission done: +${money(r.coins)}`, 'exp');
        takeCult(r);
      }).catch(() => { ui.missionBusy[m.id] = false; });
    }
  }
  const towns = () => placesWithPositions().filter((p) => p.city || p.village);
  const nearTown = (p, r) => towns().some((q) => Math.hypot(q.x - p.x, q.z - p.z) < r);
  setInterval(() => {
    const p = world?.position();
    if (p && realmTime().night && activeMissions().some((m) => m.kind === 'omen') && placesWithPositions().some((q) => q.village && Math.hypot(q.x - p.x, q.z - p.z) < 25)) missionStep('omen');
  }, 3000);
  setInterval(loadCult, 60000);

  // The crowns. A monster player as strong as their race's player King challenges them at once,
  // and a challenge (or its outcome) is shown straight away to both of them, once.
  function takeCourts(courts) {
    ui.courts = courts;
    applyCourtLooks(courts); // (the titles, castle names and the rest as the owner wrote them: Admin Board)
    const me = character.name;
    const mine = courts.find((c) => c.race === character.race);
    if (mine && !challengeBar(mine, character) && !ui.challengeSent) {
      ui.challengeSent = true;
      api.kingChallenge(character.race).then((r) => takeCourts(r.courts)).catch(() => {});
    }
    for (const c of courts) {
      const ch = c.challenge;
      if (!ch || (ch.by !== me && ch.king !== me)) continue;
      const key = `ar-challenge-${c.race}-${ch.at}-${ch.settled ? 's' : ch.answered ? 'a' : 'n'}`;
      let seen = false;
      try { seen = !!localStorage.getItem(key); localStorage.setItem(key, '1'); } catch { /* private window */ }
      if (seen || (ch.settled && Date.now() - ch.settledAt > 7 * 86400000)) continue;
      ui.challengeCourt = c; ui.challengeMsg = '';
      openPanel('challenge');
      break;
    }
  }
  loadGroups();
  loadNations();
  loadRooms();
  setInterval(loadGroups, 20000);
  setInterval(loadNations, 60000); // (a visa approved, run out or a ban: the borders change)
  guildHall.here = () => world?.indoors()?.kind === 'guild';
  function loadRooms() { api.roomsList().then((r) => takeRentals(r.rentals)).catch(() => {}); }
  // while you're in the Guild Hall, keep up with who has which room (and when time runs out)
  let roomsTick = 0;
  setInterval(() => { roomsTick++; if (['guild', 'castle'].includes(world?.indoors()?.kind) || roomsTick % 4 === 0) loadRooms(); }, 15000);

  // ---------- skills ----------
  const skillBar = $('skill-bar');
  let barSig = '';
  function drawSkillBar() {
    const sig = JSON.stringify([character.skillBar, character.barLook, character.corePower?.id, corePowerLevel(character), uniqueTier(character.level), codeFor('unique'), codeFor('mythic'), game.knownSkills(), game.mythic()?.name, codeFor('beast'), game.beast()?.sp]);
    if (sig === barSig) return;
    barSig = sig;
    renderSkillBar(skillBar, game);
    skillBar.classList.toggle('bar-off', settings.skillBar === 'off');
  }
  const readyAt = {}; // skill id -> time (ms) it can be used again
  // the Unique Skill is used like a skill, at the strength its tier allows
  const rawSkill = (id) => (/^cp[1-4]$/.test(id) ? powerMove(character, id) : id === 'unique' ? uniqueAbility(character) : id === 'mythic' ? (game.mythic() || { cd: 40, sp: 0, name: 'Mythic skill' })
    : id === 'beast' ? (game.beast() || { cd: 1, sp: 0, name: racePower(character.race)?.name || 'Monster power' }) : SKILLS[id]);
  // Elves are gifted with skills: ready sooner and cheaper in SP. In deep water every skill rests longer.
  const skillOf = (id) => {
    let sk = rawSkill(id);
    if (sk && RACES[character.race]?.skillGift) sk = { ...sk, cd: sk.cd * 0.8, sp: Math.round((sk.sp || 0) * 0.85) };
    return sk && world?.swimming ? { ...sk, cd: sk.cd * WATER_FIGHT } : sk;
  };
  const cooling = (id) => Math.max(0, (readyAt[id] || 0) - performance.now()) / (skillOf(id).cd * 1000);
  function trySkill(id) {
    const sk = skillOf(id);
    if (!sk || !world) return;
    if (id === 'mythic' && !game.mythic()) { world.say('Hold a Mythic weapon to use its skill', 'hurt'); return; }
    // a monster race's own power lives in its monster body: humanoid form can't use it
    if (id === 'beast' && !game.beast()) { if (racePower(character.race)) world.say(`${sk.name} works only in your monster form`, 'hurt'); return; }
    if (SKILLS[id] && !game.knownSkills().includes(id)) { world.say(`${sk.name}: put on the gear that holds it`, 'hurt'); return; }
    // (Core Override resting: from level 200 a second press is its Rollback, data/override.mjs)
    if (cooling(id) > 0 && sk.type === 'override' && sk.rollback) { world.rollback(); return; }
    if (cooling(id) > 0) { world.say(`${sk.name}: ready in ${(cooling(id) * sk.cd).toFixed(1)}s`, 'hurt'); return; }
    const r = world.useSkill(sk);
    if (r === 'sp') world.say(`Not enough GP (${sk.name} needs ${sk.sp})`, 'hurt');
    else if (r === 'none') world.say('Nothing in reach', 'hurt');
    else if (r === 'ok') readyAt[id] = performance.now() + sk.cd * 1000;
  }
  skillBar.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-skill]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    trySkill(b.dataset.skill);
  });
  // ---------- the item hotbar (hotbar.js) ----------
  // ---------- gear and gadgets (data/gadgets.mjs, world/gadgets.js) ----------
  // where a Recall Beacon takes you: your own house in a city, else your family's house, else the nearest Beacon
  function recallTarget() {
    const own = (ui.homes || []).find((h) => h.mine);
    const door = own && houseDoor(own.city, own.house);
    if (door) return { x: door.x, z: door.z, name: 'your house' };
    const fam = familyHome(character);
    if (fam) return { x: fam.x, z: fam.z, name: 'your family\'s house' };
    const b = world.nearestBeacon();
    return { x: b.x, z: b.z, name: `the Beacon at ${b.name}` };
  }
  // use a gadget from the Bag or the hotbar: it must be yours, rested, and within your level
  function useGadget(key) {
    const e = game.entry(key), id = e?.id, g = GADGETS[id];
    if (!g || !world) return;
    const name = ITEMS[id].name;
    if (character.level < g.level) { world.say(`${name} needs level ${g.level}`, 'hurt'); return; }
    const wait = readyIn(character, id);
    if (wait > 0) { world.say(`${name}: resting, ready in ${Math.ceil(wait / 1000)} s`, 'hurt'); return; }
    let r;
    if (g.kind === 'reboot') { openReboot(); return; }
    if (g.kind === 'jets') r = world.hovering ? 'Your jets are already on.' : world.hover(g.secs, g.height);
    else if (g.kind === 'drone') r = world.gadgets.droneOut() ? 'Your drone is already out.' : world.gadgets.startDrone(id);
    else if (g.kind === 'scan') r = world.gadgets.startScan(id);
    else if (g.kind === 'repair') r = world.gadgets.repairing() ? 'A repair is already running.' : character.hp >= game.stats().hp ? 'Your frame is already whole.' : world.gadgets.startRepair(id);
    else if (g.kind === 'recall') {
      r = recallBlock(world.recallState()) || (world.gadgets.recalling() ? 'The beacon is already charging.' : null);
      if (!r) {
        const to = recallTarget();
        r = world.gadgets.startRecall(id, () => { if (world.moveTo(to.x, to.z)) world.say(`The Recall Beacon carries you to ${to.name}`, 'exp'); });
      }
    }
    if (r !== true) { world.say(r || `${name}: not now`, 'hurt'); return; }
    if (g.used) game.removeItem(key, 1);
    startRest(character, id);
    game.touch('bag');
    hotbar.draw();
    if (overlay.dataset.panel === 'bag' && !overlay.classList.contains('hidden')) { if (!game.entry(key)) ui.selected = null; drawPanel(); }
  }
  // the Core Reboot's window: who could be woken, then waking one (the server checks it all)
  function openReboot() {
    ui.reboot = { list: null, msg: '' };
    openPanel('reboot');
    api.rebootList().then((l) => { ui.reboot.list = l; }).catch((err) => { ui.reboot.list = { has: false, down: [] }; ui.reboot.msg = err.message; }).finally(() => { if (overlay.dataset.panel === 'reboot') drawPanel(); });
  }
  async function wakeFriend(name) {
    const st = ui.reboot;
    if (!st || st.busy) return;
    if (!game.entry('core_reboot')) { st.msg = 'You have no Core Reboot in your bag.'; drawPanel(); return; }
    st.busy = true; st.msg = ''; drawPanel();
    try {
      await game.saveNow(); // (the server checks the Reboot on its own copy of your bag)
      game.removeItem('core_reboot', 1); // (out of the bag first, so it can never be used twice)
      try { await api.reboot(name); } catch (err) { game.addItem('core_reboot', 1); throw err; }
      game.touch('bag');
      world?.say(`You restarted ${name}'s Core. They step out of the Repair Bay now`, 'exp');
      st.msg = `${name} is back on their feet.`;
      st.list = await api.rebootList().catch(() => st.list);
    } catch (err) { st.msg = err.message; } finally { st.busy = false; if (overlay.dataset.panel === 'reboot') drawPanel(); }
  }
  // use what is in hand: eat or drink it, hold a torch, put armour on or take it off, take up a weapon
  function useHeld() {
    const e = game.hotEntry(character.hotPick), it = e && ITEMS[e.id];
    if (!it) { world?.say('Nothing in hand. Drag things from your Bag onto the hotbar.', 'note'); return; }
    // horse and animal food in hand: fed to the horse or animal beside you, else eaten
    if (it.feed && world?.feedHere()) { /* fed */ }
    else if (it.kind === 'food') world?.say(game.use(e.uid || e.id) === 'full' ? `Your ${it.tank.el} cell is already full` : `${it.name}: used`, 'note');
    else if (it.kind === 'gadget') useGadget(e.uid || e.id);
    else if (e.id === 'torch') world?.holdTorch();
    else if (it.kind === 'armour') game.equip(e.uid);
    else if (it.kind === 'weapon') { if (character.equipped.weapon !== e.uid) game.equip(e.uid); }
    else if (it.feed) world?.say(`Go up to your Galemane or a creature with the ${it.name.toLowerCase()} in hand and press ${keyName(codeFor('interact'))} to charge it`, 'note');
    else world?.say(`Open your Bag to use the ${it.name}`, 'note');
    hotbar.draw();
  }
  // horse and animal food picked on the hotbar is held out in your hand, ready to feed
  let hotFood = null;
  function syncHeldFood() {
    const e = game.hotEntry(character.hotPick), id = e && ITEMS[e.id]?.feed ? e.id : null;
    if (!world || id === hotFood) return;
    hotFood = id;
    world.setHeldFood(id);
  }
  const hotbar = createHotbar($('game'), game, { use: useHeld });
  setInterval(() => { drawSkillBar(); updateSkillBar(skillBar, game, cooling, skillOf); hotbar.draw(); syncHeldFood(); }, 100);
  // the Potion-Maker's brewing: finished potions go into the bag
  setInterval(() => {
    const got = game.collectBrews();
    if (got.length) world?.say(`Mixed: ${got.join(', ')}`, 'exp');
    if (overlay.dataset.panel === 'potions' && !overlay.classList.contains('hidden')) drawPanel();
  }, 1000);
  // choosing a key for a skill or an action: the next key pressed is the one
  // (in Settings → Controls a key another action uses asks first: swap, take it, or keep both)
  const chooseControlKey = (code, label) => {
    const [id, slot] = ui.bindingControl.split(':');
    ui.bindingControl = null;
    const name = CONTROL[id].name;
    if (isPad(code) !== (Number(slot) === PAD_SLOT)) ui.controlMsg = isPad(code) ? `${label} is a gamepad button: it goes in the 🎮 box, the third one in each row.` : 'That box is for a gamepad button. Keys go in the first two boxes.';
    else {
      const skill = contextOf(id) === 'play' && character.skillBar.find((b) => b.key === code);
      const clash = clashFor(id, code, Number(slot));
      if (skill || clash) ui.clash = { id, slot: Number(slot), code, skill: skill?.id || null, other: clash?.id || null };
      else { setKey(id, code, Number(slot)); ui.controlMsg = `${name} is now on ${keyName(code)}.`; }
    }
    drawPanel();
  };
  window.addEventListener('keydown', (e) => {
    if (ui.bindingControl) {
      e.preventDefault(); e.stopImmediatePropagation();
      chooseControlKey(e.code, keyName(e.code));
      return;
    }
    if (!ui.binding) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!keyIs(e.code, 'close')) { // (the Close key, Esc at first, gives up choosing)
      const r = game.setSkillKey(ui.binding, e.code);
      ui.skillMsg = r === 'reserved' ? `${keyName(e.code)} is already used by the game (Settings → Controls). Pick another key.` : r === 'ok' ? `${SKILLS[ui.binding].name} is now on ${keyName(e.code)}.` : '';
    }
    ui.binding = null;
    drawPanel();
  }, true);
  // the middle and side mouse buttons can be chosen too
  window.addEventListener('mousedown', (e) => {
    const code = mouseCode(e.button);
    if (!ui.bindingControl || !code) return;
    e.preventDefault(); e.stopImmediatePropagation();
    chooseControlKey(code, keyName(code));
  }, true);

  // Land: L shows the grid of plots around you; tap one to see it in the Land window
  // everyone's plots go to the world; yours are kept for the map
  // storage chests on your own land (chestui.js)
  const chestsUi = () => chestWindow({ game, popup: showItemPop, say: showArea, setLands });
  // the Emperors' Castle (castleplan.js): its corner map, shown while you are inside, and the
  // Training Hall's bouts. Both are made the first time you walk in.
  let castleMiniUi = null, castleTrainUi = null;
  const castleMini = () => (castleMiniUi ||= (() => {
    const mini = createCastleMini($('game'), () => { ui.castleFloor = null; openPanel('map'); });
    setInterval(() => { const here = world?.indoors(); if (here?.kind === 'castle') mini.update(here); }, 400);
    return mini;
  })());
  const castleTraining = () => (castleTrainUi ||= createCastleTraining({ root: $('game'), world: () => world, game: () => game, say: (text, kind) => world?.say(text, kind), showArea }));
  // A display stand (anyone's): see what's on it; at your own, a Blacksmith puts their work on it
  // or takes it back
  function showStand(st, message = '') {
    const at = { x: st.piece.x, z: st.piece.z, l: st.piece.l };
    const shown = st.piece.show;
    const msg = message ? `<p class="shop-msg" role="status">${message}</p>` : '';
    const send = async (item, close) => {
      try {
        const r = await api.landShow({ ...at, item });
        if (item) game.takeOut(item.uid);
        else if (r.old) game.putBack(r.old);
        setLands(r.plots || []);
        close();
        showArea(item ? 'Your work is on the stand for everyone to see.' : 'You take it back off the stand.');
      } catch (err) { showStand(st, err.message || 'That did not work.'); }
    };
    if (shown) {
      const extra = st.mine
        ? `${msg}<div class="bag-actions"><button type="button" class="gold-button small" data-stand-take>Take it back</button></div>`
        : `<p class="bag-hint">Made by <b>${esc(st.owner)}</b>, shown on their stand.</p>`;
      showItemPop(itemInfoHtml(shown.id, shown, { extra, form: character.form }), (e, close) => {
        if (!e.target.closest('[data-stand-take]')) return;
        if (game.bagFull()) { showStand(st, 'Your bag is full.'); return; }
        send(null, close);
      });
      return;
    }
    if (!st.mine) { showArea(`${esc(st.owner)}'s display stand is empty.`); return; }
    if (character.cls !== 'blacksmith') { showArea('Only a Blacksmith can put their work on a display stand.'); return; }
    const gear = character.inventory.filter((e) => e.uid && !game.isEquipped(e));
    const list = gear.map((e) => `<button type="button" class="shop-row smith-row" data-stand-put="${e.uid}"><span class="smith-pic"><img class="item-pic" data-icon="${e.id}" data-plus="${e.plus || 0}" alt=""><span class="bag-icon">${ITEMS[e.id].icon}</span></span><span class="shop-name"><b>${esc(ITEMS[e.id].name)}${e.plus ? ` +${e.plus}` : ''}</b></span></button>`).join('');
    showItemPop(`<div class="item-pop-box" role="dialog" aria-label="Display stand">
        <button type="button" class="sw-close" data-pop-close aria-label="Close">×</button>
        <h3>Your display stand</h3>${msg}
        <p class="bag-hint">Choose a weapon or piece of armour to put on show. Everyone who walks by can touch it to see what it does. It stays yours: take it back whenever you like.</p>
        <div class="smith-list">${list || '<p class="bag-hint">No weapons or armour in your bag (take off what you are wearing first).</p>'}</div>
      </div>`, (e, close) => {
      const k = e.target.closest('[data-stand-put]')?.dataset.standPut;
      const item = k && game.entry(k);
      if (item) send(item, close);
    });
  }
  // everyone's plots, and (from the server) what each nation's Emperor sells and rents out
  let landSig = '';
  function setLands(list, zones) {
    ui.myPlots = list.filter((p) => p.mine); ui.otherPlots = list.filter((p) => !p.mine);
    setLandOwners(list);
    if (zones) { ui.zones = zones; setLandZones(zones); }
    world.setLands(list);
    // who may take which land changed: the grid's colours are worked out again
    const sig = `${list.length}:${JSON.stringify(ui.zones || {})}`;
    if (sig !== landSig) { landSig = sig; world.landRulesChanged(); }
  }
  const loadHomes = () => api.homeList().then((r) => setHomes(r.homes || [])).catch(() => {});
  // everyone's houses (signs on their doors), and your own social class from the ones you keep
  // (data/standing.mjs: its perks are cheaper shops, more EXP, and for Nobles a skill of their own)
  function setHomes(list) {
    ui.homes = list;
    world?.setHomes(list);
    setCityHomes(list);
    const was = character.social;
    character.social = socialClass(character, list.filter((h) => h.mine)).tier;
    if (was && was !== character.social) showArea(`Your social class is now ${SOCIAL_NAME[character.social]}.`);
    drawSkillBar();
  }
  // a house chosen on the Real Estate office's map or list: its ring's list opens with it lit up
  function pickHome(id) {
    ui.estatePick = id; ui.estateRing = id.replace(/\d+$/, ''); ui.estateMsg = '';
    drawPanel();
  }
  setInterval(() => { if (ui.homes) setHomes(ui.homes); }, 60000); // (a week of keeping can end while you play)
  const loadCaves = () => api.caveList().then((r) => { ui.caves = r.caves || []; }).catch(() => {});
  // the Bank and oil (see bankui.js and data/economy.mjs)
  const takeWells = (list) => { ui.wells = list || []; world?.setWells(ui.wells); if (ui.well) ui.well = ui.wells.find((w) => w.id === ui.well.id) || ui.well; };
  const loadOil = () => api.oilInfo().then((r) => { takeWells(r.wells); ui.bankInfo = { ...(ui.bankInfo || {}), oil: r.oil }; }).catch(() => {});
  const loadBank = () => api.bankInfo().then((r) => { game.setCoins(r.coins); ui.bankInfo = { bank: r.bank, oil: r.oil }; }).catch((e) => { ui.econMsg = e.message; ui.econBad = true; });
  // one thing done at the Bank or with oil: the server sees your latest coins, bag and spot first
  async function econ(run) {
    ui.econBusy = true; drawPanel();
    try {
      await game.saveNow();
      if (world) await api.saveLocation(world.here()).catch(() => {});
      const r = await run();
      if (r.coins != null) game.setCoins(r.coins);
      if (r.bank) ui.bankInfo = { ...(ui.bankInfo || {}), bank: r.bank };
      if (r.oil) ui.bankInfo = { ...(ui.bankInfo || {}), oil: r.oil };
      if (r.wells) takeWells(r.wells);
      ui.econMsg = r.message || ''; ui.econBad = false;
      return r;
    } catch (err) { ui.econMsg = err.message; ui.econBad = true; return null; }
    finally { ui.econBusy = false; drawPanel(); }
  }
  // dig a test pit with a Shovel, just in front of you
  let digging = false;
  function digPit() {
    if (digging) return;
    const spot = world?.digSpot();
    if (!spot || spot.error) { showArea(spot?.error || 'You can\'t dig here.'); return; }
    digging = true;
    showArea('You dig a test pit...');
    setTimeout(async () => {
      try {
        await game.saveNow();
        await api.saveLocation(world.here()).catch(() => {});
        const r = await api.oilAct({ act: 'dig', x: spot.x, z: spot.z });
        world?.digPit(spot.x, spot.z);
        if (r.oil) ui.bankInfo = { ...(ui.bankInfo || {}), oil: r.oil };
        if (r.wells) takeWells(r.wells);
        showArea(r.message);
        if (r.found) { ui.oilSpot = depositById(r.found); ui.econMsg = r.message; ui.econBad = false; openPanel('oilspot'); }
      } catch (err) { showArea(err.message); }
      digging = false;
    }, 2500);
  }
  // ---------- things on the ground (see world/drops.js, server/drops.js) ----------
  // where you stand now, for the server to check you are close enough
  const standing = () => { const p = world.presence(); return { x: p.x, z: p.z, place: p.place }; };
  // Drop from the bag: it is thrown in front of you at once, and leaves the bag when the server has it
  // (one at a time: a second press before the first is done would drop the same thing twice)
  let dropping = false;
  async function dropFromBag(key, n) {
    const e = game.entry(key);
    if (!e || !world || dropping) return;
    if (game.isEquipped(e)) { showArea('Take it off before you drop it.'); return; }
    const item = { ...e, n: e.uid ? 1 : Math.min(n, e.n) };
    const t = world.dropItem(item);
    if (!t) { showArea('You can\'t drop things right now.'); return; }
    dropping = true;
    try {
      await game.saveNow(); // (so the server sees you have it)
      const r = await api.dropAct({ action: 'drop', item, ...t.spot, at: standing() });
      if (e.uid) game.takeOut(key); else game.removeItem(key, item.n);
      // (dropping one of a stack of plain gear keeps the rest of the stack chosen)
      if (!game.entry(key)) ui.selected = (isPlainGear(e) && game.plainGear(e.id)[0]?.uid) || null;
      world.dropDone(t.key, r.drop, t.from, t.spot.place);
      game.saveNow();
    } catch (err) { world.dropFailed(t.key); showArea(err.message); }
    dropping = false;
    drawPanel();
  }
  // "Drop all" on a stack of plain gear: one piece after another, stopping if one can't be dropped
  async function dropStack(id) {
    for (const e of game.plainGear(id)) { await dropFromBag(e.uid, 1); if (game.entry(e.uid)) return; }
  }
  // E beside a thing on the ground: into your bag, if nobody got there first
  async function pickUpDrop(d) {
    const it = ITEMS[d.item.id];
    const fits = it && game.roomFor(isGear(it) ? { ...d.item, uid: d.item.uid || 'new' } : d.item);
    if (!fits) { world.say('Your bag is full', 'hurt'); d.then(false); return; }
    try {
      const r = await api.dropAct({ action: 'take', id: d.id, at: standing() });
      const x = r.item || d.item;
      if (x.uid || isGear(ITEMS[x.id])) game.putBack(x); else game.addItem(x.id, x.n);
      world.say(`Picked up ${d.name}`, 'note');
      d.then(true);
      game.saveNow();
    } catch (err) { world.say(err.message, 'hurt'); d.then(false, /first|gone/i.test(err.message)); }
  }
  function toggleLand() {
    const on = !world.landMode;
    world.setLandMode(on);
    if (on) {
      api.landList().then((r) => setLands(r.plots || [], r.zones)).catch(() => {});
      showArea(`Land: tap squares to choose them, then buy them all at once. Green is for sale, blue is river (buy it beside your land), gold is yours. You can buy up to ${REACH} m away; the Map ({key:map}) shows more. Press {key:land} to leave.`);
    } else {
      ui.basket = []; ui.minePick = [];
      showArea('Left the land grid.');
    }
  }
  // Tapping a plot (on the grid or the map): one you can buy goes into (or out of) the basket,
  // to buy together; any other opens on its own in the Land window. Returns the plot's info.
  function tapPlot(ix, iz) {
    const info = world.selectPlot({ ix, iz });
    ui.plot = info;
    ui.landMsg = '';
    ui.landChoice = info.owned?.purpose || ui.landChoice || 'house';
    const k = (p) => p.ix === ix && p.iz === iz;
    // your own plots: each tap adds one to (or takes it out of) the ones chosen to clear or flatten together
    if (info.owned?.mine) {
      if (ui.minePick.some(k)) { if (ui.minePick.length > 1) ui.minePick = ui.minePick.filter((p) => !k(p)); }
      else ui.minePick = [...ui.minePick, { ix, iz }];
      world.pickMine(ui.minePick);
      return info;
    }
    if (ui.basket.some(k)) ui.basket = ui.basket.filter((p) => !k(p));
    else if (!info.owned && !info.why) {
      const me = here();
      if (!inReach(ix, iz, me.x, me.z)) { ui.landMsg = `That plot is too far away. You can buy land up to ${REACH} m from where you stand.`; return info; }
      ui.basket = [...ui.basket, { ix, iz }];
    }
    world.choosePlots(ui.basket);
    // river plots chosen beside other chosen plots may no longer be allowed: the info is checked again
    ui.plot = world.selectPlot({ ix, iz });
    return info;
  }
  // Holding the mouse (or a finger) still on the grid, then moving it, sweeps over plots (on the Map,
  // a box of them): your own go into the ones chosen to clear or flatten, ones for sale into the
  // basket, up to MAX_AT_ONCE of each. `done` once let go.
  function sweepPlots(list, done, onMap = false) {
    const me = here();
    const mine = new Set((ui.myPlots || []).map((p) => `${p.ix},${p.iz}`));
    const keys = (arr) => new Set(arr.map((q) => `${q.ix},${q.iz}`));
    const picked = keys(ui.minePick), chosen = keys(ui.basket);
    const minePick = [...ui.minePick], basket = [...ui.basket];
    let full = false, anyMine = false;
    for (const p of list) {
      const k = `${p.ix},${p.iz}`;
      if (mine.has(k)) {
        anyMine = true;
        if (picked.has(k)) continue;
        if (minePick.length >= MAX_AT_ONCE) { full = true; continue; }
        picked.add(k); minePick.push({ ix: p.ix, iz: p.iz });
        continue;
      }
      if (chosen.has(k)) continue;
      const info = world.plotInfo(p);
      if (info.owned || info.why || !inReach(p.ix, p.iz, me.x, me.z)) continue;
      if (basket.length >= MAX_AT_ONCE) { full = true; continue; }
      chosen.add(k); basket.push({ ix: p.ix, iz: p.iz });
    }
    ui.minePick = minePick; ui.basket = basket;
    world.pickMine(ui.minePick);
    world.choosePlots(ui.basket);
    if (!done) return;
    ui.landMsg = full ? `Only ${MAX_AT_ONCE} plots can be chosen at once; the rest were left out.` : '';
    // on the Map, plots for sale stay on the map in the basket; your own open in the Land window
    if (onMap && !anyMine) { updateMapBasket(); return; }
    if (!list.length) return;
    const last = list[list.length - 1];
    ui.plot = world.selectPlot(ui.minePick.length ? ui.minePick[ui.minePick.length - 1] : last);
    overlay.dataset.panel = 'land';
    drawPanel();
    overlay.classList.remove('hidden');
  }
  const myKeys = () => new Set((ui.myPlots || []).map((p) => `${p.ix},${p.iz}`));
  const basketTotal = () => purchaseCost(ui.basket, undefined, myKeys()).total;
  // what the basket costs, and why: which plots are free (founder's grant, your island, your nation)
  const basketWhy = () => purchaseCost(ui.basket, undefined, myKeys());
  // the basket as the Land window shows it: your own nation's land (free, and how you marked it),
  // land another nation's Emperor sells or rents out, or the plot's price
  function landBasket() {
    const own = insideNation(myKeys());
    return ui.basket.map((p) => {
      const k = `${p.ix},${p.iz}`;
      if (own?.(p.ix, p.iz) || nationAt(p.ix, p.iz) === character.name) return { ...p, price: 0, nation: true, zone: ui.zones?.[k] };
      const z = zoneAt(p.ix, p.iz);
      return z ? { ...p, price: z.mode === 'sale' ? z.price : 0, offer: { mode: z.mode, price: z.price, by: z.by } } : { ...p, price: plotPrice(p.ix, p.iz) };
    });
  }
  // a plot of yours that you rent from a nation's Emperor
  const leaseOf = (plot) => { const z = plot && ui.zones?.[`${plot.ix},${plot.iz}`]; return plot?.owned?.mine && z?.renter === character.name ? { by: z.by, until: z.until, price: z.price } : null; };
  function updateMapBasket() {
    const bar = overlay.querySelector('.map-basket');
    if (!bar) return;
    bar.hidden = !ui.basket.length && !ui.landMsg;
    bar.innerHTML = ui.basket.length
      ? `<span>${ui.basket.length} plot${ui.basket.length === 1 ? '' : 's'} chosen · ${money(basketTotal())}${ui.landMsg ? ` <small>${esc(ui.landMsg)}</small>` : ''}</span><button type="button" class="sys-button" data-land-open>Buy…</button><button type="button" class="sys-button ghost" data-land-clear>Clear</button>`
      : `<span>${esc(ui.landMsg)}</span>`;
  }

  async function landAction(call, okText) {
    ui.landBusy = true; drawPanel();
    try {
      await game.saveNow(); // so the server charges from your latest coins
      const r = await call();
      game.setCoins(r.coins);
      setLands(r.plots, r.zones);
      if (r.bought || r.marked || r.rented) { ui.basket = []; world.choosePlots([]); }
      if (r.done) { ui.minePick = []; world.pickMine([]); }
      ui.plot = world.selectPlot({ ix: ui.plot.ix, iz: ui.plot.iz });
      ui.landMsg = typeof okText === 'function' ? okText(r) : okText;
    } catch (err) {
      ui.landMsg = err.message;
    }
    ui.landBusy = false;
    drawPanel();
  }

  const here = () => world?.position() || { x: character.location?.x || 0, z: character.location?.z || 0 };
  const questReady = (title) => { showArea(`${title}: done! Open Quests ({key:quests}) to claim the reward.`); world?.say('Quest ready', 'exp'); };

  function drawHud() {
    renderHud($('hud'), character, game.stats(), ui.atCave, world?.atPortal);
    const btn = $('attack-btn');
    const armed = !!game.weapon();
    // (only when it changes: a button redrawn under your thumb loses the tap)
    const label = armed ? `Attack with ${game.weapon().name}` : 'Punch';
    if (btn.getAttribute('aria-label') !== label || !btn.firstChild) {
      btn.innerHTML = armed ? SWORD : FIST;
      btn.setAttribute('aria-label', label);
      btn.classList.toggle('armed', armed);
    }
  }

  function drawPanel() {
    // keep the window scrolled where it was (buying and selling redraw it)
    const keep = overlay.dataset.shown === overlay.dataset.panel ? [...overlay.querySelectorAll('*')].filter((n) => n.scrollTop > 0).map((n) => [n.className, n.scrollTop]) : [];
    const keepSelf = overlay.dataset.shown === overlay.dataset.panel ? overlay.scrollTop : 0;
    drawPanelNow();
    overlay.dataset.shown = overlay.dataset.panel;
    overlay.scrollTop = keepSelf;
    for (const [cls, top] of keep) { const n = cls && overlay.getElementsByClassName(cls.split(' ')[0])[0]; if (n) n.scrollTop = top; }
  }
  // an open Shop keeps its countdown right, and shows the new stock the moment it changes (every 30 min)
  let stockPeriod = Math.floor(Date.now() / STOCK_MS);
  setInterval(() => {
    const p = Math.floor(Date.now() / STOCK_MS), open = !overlay.classList.contains('hidden') && ['shop', 'market'].includes(overlay.dataset.panel);
    if (open && p !== stockPeriod) drawPanel();
    else if (open) { const n = overlay.querySelector('[data-restock]'); if (n) n.textContent = restockIn(); }
    stockPeriod = p;
  }, 10000);
  function drawPanelNow() {
    const name = overlay.dataset.panel;
    if (name === 'status') renderStatus(overlay, character, ui.pending, game.stats(), passPerks(), { page: ui.statusPage, open: ui.lifeOpen, firsts: ui.firsts });
    else if (name === 'bag') renderBag(overlay, game, ui.selected, world?.heldFood?.());
    else if (name === 'shop') renderShop(overlay, game, ui.shopMsg);
    else if (name === 'market' && ui.market) renderShop(overlay, game, ui.shopMsg, ui.market);
    else if (name === 'groups') renderGroups(overlay, game, ui.groups, { message: ui.groupMsg, busy: ui.groupBusy, gates: world?.openRifts?.() || [] });
    else if (name === 'nations') renderNations(overlay, ui.nations, { pick: ui.nationPick, message: ui.nationMsg, busy: ui.nationBusy, here: world?.here() });
    else if (name === 'rooms') renderRooms(overlay, game, { rentals: ui.rentals, pick: ui.roomPick, message: ui.roomMsg, busy: ui.roomBusy, castle: !!ui.roomsCastle, emperor: !!ui.groups?.nation });
    else if (name === 'appraise') renderAppraise(overlay, game, ui.appraise || {});
    else if (name === 'legend' && ui.legend) renderLegend(overlay, game, ui.legend, ui.legendS || {});
    else if (name === 'surgeon') renderSurgeon(overlay, game, ui.surgeonS || {});
    else if (name === 'colosseum') arena?.render(overlay);
    else if (name === 'mentor') mentors?.render(overlay);
    else if (name === 'parents') renderParents(overlay, game, { visited: ui.parentsVisited });
    else if (name === 'academy') renderAcademy(overlay, game, { school: ui.academySchool, message: ui.academyMsg || '' });
    else if (name === 'ceremony') renderCeremony(overlay, game, { result: ui.grown, busy: ui.ceremonyBusy, message: ui.ceremonyMsg || '' });
    else if (name === 'gate') renderIdCard(overlay, game, { city: ui.gate?.city, leaving: ui.gate?.leaving, monster: ui.gate?.barred, barredText: ui.gate?.barred && !ui.gate?.monster ? 'The guards bare their fangs. "No outsiders in a monster city without a visa."' : null, visa: ui.gate?.barred && !ui.gate?.leaving ? ui.gate.cityId : null, message: ui.gateMsg || '', courts: ui.courts || [], nation: ui.groups?.nation?.name, passports: passports(), perks: passPerks() });
    else if (name === 'citygate' && ui.cityGate) renderIdCard(overlay, game, { city: ui.cityGate.city, inner: ui.cityGate, courts: ui.courts || [], nation: ui.groups?.nation?.name, passports: passports(), perks: passPerks(), message: ui.cityGateMsg || '' });
    else if (name === 'smith') renderSmith(overlay, game, ui.pick, ui.smithMsg, { at: ui.forgeAt });
    else if (name === 'potions') renderPotions(overlay, game, ui.potionMsg || '');
    else if (name === 'reboot') renderReboot(overlay, ui.reboot);
    else if (name === 'quests') renderQuests(overlay, game, tabsHtml, ui.questMsg);
    else if (name === 'guild') renderGuild(overlay, game, ui.questMsg, ui.bounty, here());
    else if (name === 'caravan' && ui.caravan) renderCaravan(overlay, game, ui.caravan, ui.caravanMsg || '');
    else if (name === 'pets') {
      renderPets(overlay, game, { chosen: world?.chosenMount() || null, pets: world?.pets() || [], places: world?.petPlaces() || [], names: character.petNames || {}, message: ui.petMsg || '', freeing: ui.petFree, host: world?.hostList() || null,
        tab: ui.petTab || 'pets', herd: world?.herd() || [], ships: { out: world?.boatOut() || null, harbour: world?.harbourHere() || null, dist: world?.distTo } });
    }
    else if (name === 'family') renderFamily(overlay, game, { server: ui.familyServer, message: ui.familyMsg || '' });
    else if (name === 'assess') renderAssess(overlay, character, ui.assessed);
    else if (name === 'map' && world?.indoors()?.kind === 'castle') renderCastlePlan(overlay, world.indoors(), ui.castleFloor);
    else if (name === 'castletrain') renderCastleTrain(overlay, ui.train ||= {}, castleTraining().bout, character.level);
    else if (name === 'crown') renderCrown(overlay, { emperor: castleRights().emperor || castleRights().admin, nation: ui.groups?.nation?.name });
    else if (name === 'map') renderMap(overlay, () => world?.position(), questDots,
      { plots: ui.myPlots || [], others: ui.otherPlots || [], chosen: () => ui.basket, picked: () => ui.minePick, sweep: (list) => sweepPlots(list, true, true), reach: REACH, caves: (ui.caves || []).filter((q) => q.mine).map((q) => { const cv = caveById(q.cave); return cv && { x: cv.place.x, z: cv.place.z, name: cv.name }; }).filter(Boolean) },
      world?.landMode ? (x, z) => {
        // tapping squares on the map chooses them to buy together; your own land opens in the Land window
        const info = tapPlot(Math.floor(x / PLOT), Math.floor(z / PLOT));
        if (info.owned?.mine || (info.why && !ui.basket.length)) { overlay.dataset.panel = 'land'; drawPanel(); return; }
        if (info.why) ui.landMsg = info.why;
        else if (info.owned && !info.owned.mine) ui.landMsg = `Owned by ${info.owned.owner}.`;
        updateMapBasket();
      } : null, null, ui.adminPowers?.on('teleport') ? (x, z) => {
        // an admin's Teleport power: tap the map to go there
        if (world?.teleport(x, z - 5)) { closePanel(); showArea('Teleported.'); } else showArea('You can\'t teleport from in here.');
      } : null, mapExtra);
    else if (name === 'settings') renderSettings(overlay, settings, api.deviceAccounts(), api.cloudSaves(), ui.passwordMsg || '', { country: game ? character.country || '' : undefined, account: myAccount, acct: ui.acct, prayer: prayer?.where() });
    else if (name === 'controls') renderControlsWindow(overlay, { binding: ui.bindingControl, message: ui.controlMsg || '', tab: ui.ctlTab || 'move', settings, clash: ui.clash, skillBar: character.skillBar, admin: !!ui.adminPowers || !!(myAccount?.powers || []).length });
    else if (name === 'skills') renderSkills(overlay, game, { binding: ui.binding, message: ui.skillMsg, barOff: settings.skillBar === 'off' });
    else if (name === 'power') { if (ui.powers.length) renderPower(overlay, game, ui.powers[0], { binding: ui.binding, message: ui.skillMsg, more: ui.powers.length - 1 }); else closePanel(); }
    else if (name === 'leave') renderLeave(overlay);
    else if (name === 'welcome') renderWelcome(overlay, character.name, !(character.level === 1 && !character.exp));
    else if (name === 'portal' && world?.atPortal) {
      ui.trip = { from: world.atPortal, to: null, onPick: showTrip, level: character.level, shut: (p) => portalShut(p, castleRights()) };
      renderMap(overlay, () => world?.position(), [], { plots: ui.myPlots || [], caves: [] }, null, ui.trip, null, { know: mapExtra.know });
    }
    else if (name === 'rankings') renderRankings(overlay, ui.top, character.name, ui.courts || [], ui.legends || []);
    else if (name === 'cult') renderCult(overlay, character, ui.cult, { message: ui.cultMsg || '', counts: missionCount });
    else if (name === 'challenge' && ui.challengeCourt) renderChallenge(overlay, ui.challengeCourt, character.name, ui.challengeMsg || '');
    else if (name === 'cave' && ui.atCave) {
      const own = (ui.caves || []).find((q) => q.cave === ui.atCave.id);
      renderCave(overlay, ui.atCave, game, { owner: own?.owner, mine: own?.mine, message: ui.caveMsg || '', busy: ui.caveBusy });
    }
    else if (name === 'trade' && trade) trade.render(overlay);
    else if (name === 'bank' && ui.bankCity) renderBank(overlay, game, { city: ui.bankCity, info: ui.bankInfo, tab: ui.bankTab, message: ui.econMsg || '', bad: ui.econBad, busy: ui.econBusy, wells: ui.wells || [] });
    else if (name === 'derrick' && ui.well) renderDerrick(overlay, ui.well, { message: ui.econMsg || '', bad: ui.econBad, busy: ui.econBusy });
    else if (name === 'ascent') renderAscent(overlay, ui.ascent, { message: ui.ascentMsg || '', bad: ui.ascentBad, myName: character.name });
    else if (name === 'harbour' && ui.harbour) renderHarbour(overlay, game, ui.harbour, { out: world?.boatOut(), voyage: world?.voyage(), message: ui.harbourMsg || '', bad: ui.harbourBad });
    else if (name === 'oilspot' && ui.oilSpot) renderOilSpot(overlay, game, ui.oilSpot, { info: ui.bankInfo, well: (ui.wells || []).find((w) => w.id === ui.oilSpot.id), message: ui.econMsg || '', bad: ui.econBad, busy: ui.econBusy });
    else if (name === 'jobs' && ui.jobCity) renderJobs(overlay, game, { city: ui.jobCity, message: ui.jobMsg || '' });
    else if (name === 'estate' && ui.estateCity) renderEstate(overlay, game, { city: ui.estateCity, homes: ui.homes || [], ring: ui.estateRing, pick: ui.estatePick, message: ui.estateMsg || '', busy: ui.estateBusy, onPick: pickHome });
    else if (name === 'land' && ui.plot) renderLand(overlay, ui.plot, game, { choice: ui.landChoice, message: ui.landMsg, busy: ui.landBusy, basket: landBasket(), ...((why) => ({ total: why.total, why }))(basketWhy()), toward: isRuler(ui.myPlots || []) ? null : { have: largestTerritory(ui.myPlots || []), need: COUNTRY_PLOTS }, lease: leaseOf(ui.plot), weeks: ui.rentWeeks || 1, zoneMode: ui.zoneMode || 'sale', prep: ui.landPrep || 'none', shaper: !!ui.shaper,
      mine: ui.minePick.map((p) => (ui.myPlots || []).find((q) => q.ix === p.ix && q.iz === p.iz)).filter(Boolean) });
    else overlay.innerHTML = helpHtml();
    preview.mount(overlay.querySelector('[data-preview]'));
    if (name === 'map') updateMapBasket();
    if (name === 'bag' || name === 'shop' || name === 'market' || name === 'smith' || name === 'legend' || name === 'surgeon') fillIcons(overlay);
  }
  const openPanel = (name) => {
    // the Blacksmith window (forging, merging, minting) is for Blacksmiths alone
    if (name === 'smith' && character.cls !== 'blacksmith') { showArea('Only a Blacksmith can open the Blacksmith window. A Blacksmith player can forge, merge or mint for you.'); return; }
    if (!overlay.classList.contains('hidden') && overlay.dataset.panel === name) { closePanel(); return; }
    world?.releaseMouse();
    overlay.dataset.panel = name;
    tutorial?.saw('panel', name);
    if (name !== 'power') ui.powers = [];
    ui.forgeAt = null; // the forge you stand at: 'own' | 'public' (set after the window opens)
    ui.shopMsg = ''; ui.smithMsg = ''; ui.questMsg = ''; ui.passwordMsg = ''; ui.acct = {}; ui.skillMsg = ''; ui.binding = null; ui.bindingControl = null; ui.clash = null; ui.controlMsg = '';
    if (name === 'groups') { ui.groupMsg = ''; loadGroups(); }
    if (name === 'nations') { ui.nationMsg = ''; ui.nationPick = null; loadNations(); }
    if (name === 'trade') trade?.opened();
    if (name === 'cult') { ui.cultMsg = ''; loadCult(); }
    if (name === 'family') { ui.familyMsg = ''; loadFamily(); }
    if (name === 'pets') { ui.petMsg = ''; ui.petFree = null; }
    if (name === 'rankings') {
      ui.top = null;
      game.saveNow();
      api.artifactsList().then((r) => { ui.legends = r.artifacts; }).catch(() => {})
        .then(() => api.topPlayers()).then((r) => { ui.top = r.players; }).catch(() => { ui.top = []; })
        .then(() => { if (overlay.dataset.panel === 'rankings') drawPanel(); });
    }
    drawPanel();
    overlay.classList.remove('hidden');
  };
  // A death: you wake at the nearest shrine, after a wait from level 25 (30 minutes, kept by the
  // server). No death is final, not even old age (see data/life.mjs and deathscreen.js).
  // The screen turns grey at once with the news and the wait; the heavy work of moving you
  // to the shrine (building its town and land) happens only after that has been drawn, behind a
  // dark screen, so the moment of death never freezes the game. Then you stand up again by yourself.
  // With a player close by, death waits REVIVE_SECS first: they can still bring you back with a
  // Phoenix Feather (data/pets.mjs), and then there is no wait. You can also choose not to wait.
  let reviveWait = null; // { el, timer, by, cause }
  function died(by, cause) {
    if (cause === 'age' || !world?.someoneNear(40)) { diedNow(by, cause); return; }
    if (!overlay.classList.contains('hidden')) closePanel();
    world.releaseMouse();
    world.setRevivable(true);
    const el = document.createElement('div');
    el.id = 'death-screen';
    el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="death-box"><h2>You have fallen</h2>
      <p>A player near you can still bring you back with a Emberwing Feather.</p>
      <p class="death-wait"><span data-count>${REVIVE_SECS}</span> seconds left…</p>
      <p><button type="button" class="gold-button small" data-give-up>Don't wait</button></p></div>`;
    document.body.append(el);
    document.body.classList.add('player-dead');
    const t0 = performance.now(), count = el.querySelector('[data-count]');
    const end = () => { clearInterval(reviveWait.timer); el.remove(); reviveWait = null; world.setRevivable(false); };
    const giveUp = () => { end(); diedNow(by, cause); };
    reviveWait = { end, timer: setInterval(() => {
      const left = REVIVE_SECS - (performance.now() - t0) / 1000;
      count.textContent = Math.max(0, Math.ceil(left));
      if (left <= 0) giveUp();
    }, 250) };
    el.querySelector('[data-give-up]').addEventListener('click', giveUp);
  }
  // another player's Phoenix Feather reached you in time: you stand up where you fell
  function revived(by) {
    if (!reviveWait) return;
    reviveWait.end();
    document.body.classList.remove('player-dead');
    game.heal(Math.ceil(game.stats().hp * REVIVE_HP));
    world.stand();
    drawHud();
    showArea(`${world.playerName?.(by) || 'A player'} brought you back with a Emberwing Feather. No wait.`);
  }
  async function diedNow(by, cause) {
    const out = game.die(cause);
    if (!overlay.classList.contains('hidden')) closePanel();
    world?.releaseMouse();
    const what = deathWords(by, cause);
    // the server starts the wait (a player's killing blow has already started it there)
    let until = out.waitMs ? realmNow() + out.waitMs : 0;
    try {
      const r = await api.died({ cause, by: String(by || '').slice(0, 40) });
      if (Number.isFinite(r?.downUntil)) until = r.downUntil;
    } catch { /* offline: the wait is kept here until the next save */ }
    const waits = until > realmNow();
    const note = (out.renewed ? `The Beacon renews you at the age of ${RENEW_AGE}. ` : '')
      + (waits ? `<b class="death-lives">You must wait ${Math.max(1, Math.round((until - realmNow()) / 60000))} minutes in the Repair Bay before you play again.</b>`
        : deathWaitOff(character) || out.waitMs ? 'The death wait is switched off. <b>You rise at once.</b>'
        : character.level < WAIT_FROM_LEVEL ? `Below level ${WAIT_FROM_LEVEL} there is no wait. <b>You rise at once.</b>` : `Past level ${UNDYING_LEVEL}, death cannot hold you. <b>You rise at once.</b>`);
    character.downUntil = until || null;
    deathScreen.died(what, note, until, realmNow);
  }
  const deathWords = (by, cause) => (cause === 'age' ? 'Your body gave out to old age.'
    : cause === 'fall' ? 'You fell from too high.'
    : cause === 'drown' ? 'You drowned.'
    : cause === 'fire' ? 'You burned to death in a campfire.'
    : cause === 'player' ? `You were slain by <b>${esc(by)}</b>.`
    : `You were killed by ${esc(cause === 'monster' && !/^the /i.test(by) ? aAn(by) : by)}.`);
  const deathScreen = createDeathScreen({ world: () => world, onStood: () => { character.downUntil = null; drawHud(); } });
  const closePanel = () => {
    const was = overlay.classList.contains('hidden') ? '' : overlay.dataset.panel;
    if (overlay.dataset.panel === 'power') ui.powers = [];
    overlay.classList.add('hidden'); overlay.dataset.shown = ''; preview.unmount();
    // the tutorial starts when a newcomer closes the welcome
    if (was === 'welcome' && ui.tutorialDue) { ui.tutorialDue = false; runTutorial(); }
  };

  // Your character in the Bag and the Status window, turning slowly, wearing what you have on.
  // Drag it to turn it yourself; it carries on turning a moment after you let go.
  // (Awakening rings stay in the world: in a window they only hide the body.)
  const preview = (() => {
    const canvas = document.createElement('canvas');
    canvas.className = 'bag-canvas';
    let stage = null, model = null, key = '', yaw = 0, last = 0, held = null, idleUntil = 0;
    const build = () => {
      const worn = game.worn();
      const k = JSON.stringify([character.race, character.form, character.stage || 0, Math.floor(ageOf(character) ?? -1), awakenLook(character), Object.entries(worn).map(([s, g]) => [s, g.entry.uid, g.plus])]);
      if (model && k === key) return;
      key = k;
      if (model) stage.scene.remove(model);
      model = buildCharacter({ race: character.race, form: character.form, stage: character.stage || 0, look: { ...character.look, ...awakenLook(character) }, age: ageOf(character) });
      wearGear(model, worn);
      model.userData.rig.awakenFx?.removeFromParent();
      stage.scene.add(model);
    };
    // the picture follows the box it sits in: when the window settles, turns or is resized, the
    // drawing is resized and reframed with it (never stretched to the old size)
    const fit = () => { if (!stage || !model || !canvas.isConnected) return; stage.resize(); stage.frame(model); };
    if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(canvas);
    else addEventListener('resize', fit);
    canvas.addEventListener('pointerdown', (e) => { held = e.clientX; canvas.setPointerCapture?.(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (held == null) return; yaw += (e.clientX - held) * 0.012; held = e.clientX; idleUntil = performance.now() + 2500; });
    const letGo = () => { held = null; };
    canvas.addEventListener('pointerup', letGo);
    canvas.addEventListener('pointercancel', letGo);
    return {
      mount(el) {
        if (!el) { this.unmount(); return; }
        el.append(canvas);
        stage ||= makeStage(canvas, { portrait: true });
        stage.resize();
        build();
        stage.frame(model);
        last = performance.now();
        stage.renderer.setAnimationLoop((ms) => {
          if (held == null && ms > idleUntil) yaw += (ms - last) / 2400;
          last = ms;
          model.rotation.y = yaw;
          animateCharacter(model, ms / 1000, 0);
          stage.renderer.render(stage.scene, stage.camera);
        });
      },
      unmount() { stage?.renderer.setAnimationLoop(null); canvas.remove(); },
    };
  })();

  drawHud();
  $('hud').addEventListener('click', (e) => {
    if (e.target.closest('[data-menu]')) { toggleMenu(); drawHud(); return; }
    const b = e.target.closest('[data-open]');
    if (e.target.closest('[data-signout]')) { logOut(); return; }
    if (e.target.closest('[data-switch]')) { logOut(true); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act) { toggleMenu(false); drawHud(); runAct(act); return; }
    if (b) { toggleMenu(false); drawHud(); if (b.dataset.open === 'land') toggleLand(); else openPanel(b.dataset.open); }
  });
  // (`stay`: leave the game for the title screen but stay signed in, from the Esc window)
  async function logOut(switchAccount = false, stay = false) {
    if (switchAccount) { try { sessionStorage.setItem('ar.switch', '1'); } catch { /* blocked */ } }
    await Promise.resolve(game.saveNow()).catch(() => {});
    world?.stop();
    gamepad.dispose();
    social?.dispose();
    await api.presenceLeave().catch(() => {});
    if (!stay) await api.signOut();
    api.leaveQuietly();
    location.reload();
  }
  // Settings: set a new password (for now without the old one)
  // marriage between players: proposals waiting for you, and your spouse as the server has it
  function loadFamily(r = null) {
    const done = (x) => { ui.familyServer = x; if (x.spouse && !character.spouse) game.setSpouse(x.spouse); if (overlay.dataset.panel === 'family') drawPanel(); };
    if (r) { done(r); return; }
    api.family().then(done).catch(() => {});
  }
  overlay.addEventListener('submit', async (e) => {
    if (!e.target.matches('[data-propose-form]')) return;
    e.preventDefault();
    const { to } = Object.fromEntries(new FormData(e.target));
    try { loadFamily(await api.familyAct({ act: 'propose', to })); ui.familyMsg = `You asked ${to}. They will see it in their Family window.`; } catch (err) { ui.familyMsg = err.message; }
    drawPanel();
  });
  // Controls → Sensitivity: a slider changes the feel at once (the window isn't redrawn while you drag)
  overlay.addEventListener('input', (e) => {
    if (e.target.matches?.('[data-syswin-time]')) {
      settings.sysWinSec = Number(e.target.value);
      setSystemWindowSeconds(settings.sysWinSec);
      const out = overlay.querySelector('[data-syswin-out]');
      if (out) out.textContent = `${settings.sysWinSec} s`;
      return;
    }
    const k = e.target.dataset?.feel;
    if (!k) return;
    const v = Number(e.target.value) / (k === 'fov' ? 1 : 100);
    settings.feel = { ...FEEL_DEFAULT, ...settings.feel, [k]: v };
    world?.setFeel(settings.feel);
    const out = overlay.querySelector(`[data-feel-out="${k}"]`);
    if (out) out.textContent = feelShown(k, v);
  });
  overlay.addEventListener('change', (e) => {
    if (e.target.dataset?.feel || e.target.matches?.('[data-syswin-time]')) { saveSettings(); return; }
    // Controls: which device's keys to use here
    if (e.target.matches?.('[data-key-device]')) { useKeyDevice(e.target.value); ui.bindingControl = null; ui.clash = null; ui.controlMsg = `Now using the keys for ${e.target.selectedOptions[0]?.textContent || 'this device'}.`; drawPanel(); return; }
    if (e.target.matches?.('[data-country]')) {
      game.setCountry(e.target.value);
      const f = overlay.querySelector('[data-country-flag]');
      if (f) { f.innerHTML = flagHtml(character.country); fillFlags(f); }
      return;
    }
    const i = e.target.dataset?.kidSchool;
    if (i != null) { game.setChildSchool(Number(i), e.target.value); ui.familyMsg = 'School chosen.'; }
  });
  // posting a bounty on the Guild Hall's board
  overlay.addEventListener('submit', async (e) => {
    if (!e.target.matches('[data-bounty-form]')) return;
    e.preventDefault();
    const { target, prize } = Object.fromEntries(new FormData(e.target));
    try {
      const r = await api.bountyPost(target, Number(prize));
      character.coins = r.coins;
      ui.bounty = { board: r.board, message: `Bounty posted on ${target}. The guild holds the prize.` };
      drawHud();
    } catch (err) { ui.bounty = { ...(ui.bounty || {}), message: err.message }; }
    drawPanel();
  });
  // A hidden path opens (data/hiddenclasses.mjs): the offer, which can wait at the Guild Hall
  function offerPath(id) {
    const h = HIDDEN_CLASSES[id];
    if (character.child) { showArea('Something in you has changed. Once you are grown, the Guild Hall\'s scribes will know what.'); return; }
    world?.releaseMouse?.();
    showItemPop(`<div class="item-pop-box" role="dialog" aria-label="A hidden path">
        <button type="button" class="sw-close" data-pop-close aria-label="Close">×</button>
        <p class="bag-hint">A hidden class</p>
        <h3>The path of the ${esc(h.name)}</h3>
        <p class="bag-hint">You have done what almost nobody does, and something answers. ${esc(h.blurb)}</p>
        <p class="bag-hint">Its own skill: <b>${esc(SKILLS[h.skill].name)}</b>. ${esc(SKILLS[h.skill].text.replace(/^Only for an? [^:]*: (.)/, (_, a) => a.toUpperCase()))}</p>
        <p class="bag-hint">Taking it is free. You stop being ${/^[aeiou]/i.test(CLASSES[character.cls].name) ? 'an' : 'a'} ${esc(CLASSES[character.cls].name)}: that class's bonus points give way to this one's. The Guild can change you back later for its usual fee.</p>
        <div class="pop-actions">
          <button type="button" class="gold-button small" data-awaken="${id}">Take the path</button>
          <button type="button" class="gold-button small ghost" data-pop-close>Not now (it waits at the Guild Hall)</button>
        </div>
      </div>`, (e, close) => { const v = e.target.closest('[data-awaken]')?.dataset.awaken; if (v) { close(); awaken(v); } });
  }
  async function awaken(id) {
    const why = awakenBlocked(character, id);
    if (why) { showArea(why); return; }
    try {
      await game.saveNow(); // (so the server has the deed's last count)
      await api.awaken({ cls: id });
      awakenClass(character, id); // (any save before the reload keeps the change)
      ui.questMsg = `You are now ${/^[aeiou]/i.test(HIDDEN_CLASSES[id].name) ? 'an' : 'a'} ${HIDDEN_CLASSES[id].name}. The realm remakes you…`;
      showArea(ui.questMsg);
      if (!overlay.classList.contains('hidden')) drawPanel();
      setTimeout(() => { api.leaveQuietly(); location.reload(); }, 2500);
    } catch (err) { showArea(err.message); }
  }
  overlay.addEventListener('click', (e) => { const v = e.target.closest('[data-awaken]')?.dataset.awaken; if (v) awaken(v); });
  // the Guild writes you anew as another class or race (data/standing.mjs); the game then loads the
  // character again, so every window, your body and your stats are the new ones
  overlay.addEventListener('submit', async (e) => {
    if (!e.target.matches('[data-change-form]')) return;
    e.preventDefault();
    const [k, v] = [...new FormData(e.target)][0] || [];
    const to = k === 'cls' ? CLASSES[v]?.name : RACES[v]?.name;
    if (!to || !confirm(`Become ${/^[aeiou]/i.test(to) ? 'an' : 'a'} ${to} for ${moneyWords(k === 'cls' ? CLASS_CHANGE : RACE_CHANGE)}? You can't change again for 7 days.`)) return;
    try {
      await game.saveNow(); // (so the Guild sees your latest coins)
      await api.changeSelf({ [k]: v });
      if (k === 'cls') changeClass(character, v); else changeRace(character, v); // (any save before the reload keeps the change)
      character.coins -= k === 'cls' ? CLASS_CHANGE : RACE_CHANGE;
      character.changedAt = Date.now();
      ui.questMsg = `The scribes write your new name in the Guild's book: you are now ${/^[aeiou]/i.test(to) ? 'an' : 'a'} ${to}. The realm remakes you…`;
      drawPanel();
      setTimeout(() => { api.leaveQuietly(); location.reload(); }, 2500);
    } catch (err) { ui.questMsg = err.message; drawPanel(); }
  });
  // Settings: the email and 2-step sign-in
  const acctDo = async (fn) => {
    try {
      const r = await fn();
      if (r?.account) myAccount = { ...myAccount, ...r.account };
      return r;
    } catch (err) { ui.acct = { ...(ui.acct || {}), msg: err.message, code: null }; drawPanel(); return null; }
  };
  overlay.addEventListener('submit', async (e) => {
    const kind = e.target.dataset?.acct;
    if (!kind) return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const way = e.submitter?.value;
    let r;
    if (kind === 'verify') { if ((r = await acctDo(() => api.verifyEmail({ code: f.code })))) ui.acct = { msg: 'Email confirmed. Thank you!' }; }
    else if (kind === 'email') { if ((r = await acctDo(() => api.setEmail(f.email, f.password)))) ui.acct = { msg: 'Saved.' }; }
    else if (kind === 'twofa' && way === 'email') {
      if ((r = await acctDo(() => api.twofaEmail(f.password)))) ui.acct = r.confirm ? { twofaCode: r.sentTo, code: r.previewCode } : { msg: '2-step sign-in is on: codes will come by email.' };
    } else if (kind === 'twofa-code') {
      if ((r = await acctDo(() => api.twofaEmail(undefined, f.code)))) ui.acct = { msg: 'Email confirmed. 2-step sign-in is on: codes will come by email.' };
    }
    else if (kind === 'twofa') { if ((r = await acctDo(() => api.twofaAppStart(f.password)))) ui.acct = { app: { secret: r.secret, uri: r.uri } }; }
    else if (kind === 'app-confirm') { if ((r = await acctDo(() => api.twofaAppConfirm(f.code)))) ui.acct = { msg: '2-step sign-in is on: you will need a code from the app each time you sign in.' }; }
    else if (kind === 'off') { if ((r = await acctDo(() => api.twofaOff(f.password)))) ui.acct = { msg: '2-step sign-in is off.' }; }
    else if (kind === 'delete') {
      if (!(await acctDo(() => api.deleteAccount(f.password, f.confirm)))) return;
      ui.acct = { msg: 'Your account was deleted. Goodbye, traveller.' }; drawPanel();
      setTimeout(() => { api.leaveQuietly(); location.reload(); }, 2500);
      return;
    }
    if (r) drawPanel();
  });
  overlay.addEventListener('click', async (e) => {
    if (e.target.closest('[data-acct-cancel]')) { ui.acct = {}; drawPanel(); return; }
    if (!e.target.closest('[data-acct-send]')) return;
    const r = await acctDo(() => api.sendVerify());
    if (r) { ui.acct = { verify: !r.already, msg: r.already ? 'Your email is already confirmed.' : `We sent a code to ${r.sentTo}. Type it below.`, code: r.previewCode }; drawPanel(); }
  });
  overlay.addEventListener('submit', async (e) => {
    if (!e.target.matches('[data-password]')) return;
    e.preventDefault();
    const { current, password, confirm } = Object.fromEntries(new FormData(e.target));
    try {
      if (password !== confirm) throw new Error('The two passwords don\'t match.');
      await api.changePassword(current, password);
      ui.passwordMsg = 'Password changed. Use the new one next time you sign in.';
    } catch (err) { ui.passwordMsg = err.message; }
    drawPanel();
  });
  $('attack-btn').classList.remove('hidden');
  $('attack-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); world?.attack(); });
  $('jump-btn').classList.remove('hidden');
  $('jump-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); world?.jump(); });
  // the dodge roll, and locking on to the foe in front of you (tap again to let go)
  {
    const roll = document.createElement('button');
    roll.type = 'button'; roll.id = 'roll-btn'; roll.setAttribute('aria-label', 'Dodge roll');
    roll.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15a7 7 0 1 1 3 4.5M5 15v-4m0 4h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const lock = document.createElement('button');
    lock.type = 'button'; lock.id = 'lock-btn'; lock.setAttribute('aria-label', 'Lock on to a foe');
    lock.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    $('attack-btn').after(roll, lock);
    roll.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); world?.dodge?.(); });
    lock.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); world?.lockOn?.(); lock.classList.toggle('on', !!world?.lockedOn); });
    setInterval(() => { const on = !!world?.lockedOn; if (lock.classList.contains('on') !== on) lock.classList.toggle('on', on); }, 500);
  }
  // on a dragon or wyvern: hold to fly down (tap jump to climb); swimming: hold to dive (tap jump to
  // come up). Shown only while you fly or swim
  {
    const dive = document.createElement('button');
    dive.type = 'button'; dive.id = 'dive-btn'; dive.className = 'hidden'; dive.setAttribute('aria-label', 'Fly down');
    dive.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13m-6-6 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    $('jump-btn').after(dive);
    const set = (on) => (e) => { e.preventDefault(); e.stopPropagation(); world?.flyDown?.(on); };
    dive.addEventListener('pointerdown', set(true));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) dive.addEventListener(ev, set(false));
    setInterval(() => { const on = !!world?.flying || !!world?.swimming; if (dive.classList.contains('hidden') === on) dive.classList.toggle('hidden', !on); if (!on) world?.flyDown?.(false); }, 400);
    // your tamed dragon: tap to set it on the foe in front of you (or call it back); on its back, it breathes
    const drag = document.createElement('button');
    drag.type = 'button'; drag.id = 'dragon-btn'; drag.className = 'hidden'; drag.setAttribute('aria-label', 'Your dragon: attack or come back');
    drag.textContent = '🐉';
    dive.after(drag);
    drag.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); world?.commandDragon?.(); });
    setInterval(() => { const on = !!world?.hasDragon; if (drag.classList.contains('hidden') === on) drag.classList.toggle('hidden', !on); }, 600);
  }

  const SHOP_SAYS = { ok: 'Bought. It is in your bag.', locked: 'You need a higher level for that.', coins: 'Not enough coins.', full: 'Your bag is full.', gone: 'That has just sold out. The stock changes every 30 minutes.', max: 'Your bag is as big as it can get (60 slots).' };
  // buying from the Shop or a market: what you bought, and where it went, said in the window and on screen
  function buyFrom(id, market) {
    const coinsBefore = game.character.coins, r = game.buy(id, market);
    if (r !== 'ok') { ui.shopMsg = SHOP_SAYS[r]; return; }
    const it = ITEMS[id], paid = moneyWords(coinsBefore - game.character.coins);
    ui.shopMsg = it.bagSlots ? `Bought ${it.name} for ${paid}. Your bag now has ${game.bagSlots} slots.` : `Bought ${it.unpack ? `${it.unpack[1]} ${ITEMS[it.unpack[0]].name}` : it.name} for ${paid}. ${isOwned(id) ? `It is yours: see Pets, mounts & ships (${keyName(codeFor('pets'))}).` : 'It is in your bag.'}`;
    world?.say(it.bagSlots ? `🎒 Bag upgraded: ${game.bagSlots} slots` : `Bought: ${it.name}`, 'exp');
    drawHud();
  }
  const BREW_SAYS = { ok: 'Mixing…', class: 'Only a Medicine Maker can mix.', coins: 'Not enough coins.', herbs: 'Not enough Healing Herbs. Buy them in the shop or find them on monsters.', busy: 'You are already mixing as much as you can.', pick: '' };
  const FORGE_SAYS = { class: 'Only a Blacksmith can forge.', forge: 'You need to be at a forge: a public one, or your own Anvil.', level: 'You are not high enough level for that yet.', coins: 'Not enough coins for the smith\'s labour.', parts: 'You are missing some of the materials.', full: 'Your bag is full.', pick: '' };
  setTabsClass(character.cls);
  const SMITH_SAYS = { ok: 'Merged! The item is stronger.', evolved: 'Merged, and the weapon evolved! It climbed a rank.', coins: 'Not enough coins to pay for the merge.', parts: 'You need more monster parts for this merge.', class: 'Only a Blacksmith can merge.', pick: 'Pick two items.', kind: 'Those two are different kinds.', max: 'That item is already at its strongest.' };
  // Portals: after picking where to go on the portal's map, the fee shows before you pay
  const PRIVATE_PORTAL_SAYS = 'This is the castle\'s private portal. Only Emperors, Guild Masters on council days and an Emperor\'s invited guests on trade days may use it. The public portal stands outside the south gate.';
  function showTrip(to, message = '') {
    const box = overlay.querySelector('.portal-pick');
    if (!box) return;
    const lv = portalLevel(to);
    // a portal only opens to land whose monsters are your level or lower
    if (lv > character.level) {
      box.innerHTML = `<p><b>${to.name}</b> · ${portalKm(ui.trip.from, to).toFixed(1)} km away</p>
        <p class="error">🔒 Monsters there are up to level ${lv}. The portal won't send you until you are level ${lv}.</p>`;
      return;
    }
    if (portalShut(to, castleRights())) {
      box.innerHTML = `<p><b>${to.name}</b></p><p class="error">🔒 Private: only the castle's own people may travel there.</p>`;
      return;
    }
    const fee = portalFee(ui.trip.from, to);
    box.innerHTML = `<p><b>${to.name}</b> · ${portalKm(ui.trip.from, to).toFixed(1)} km away · monsters up to Lv ${lv}</p>
      <p>Fee: <b>${fee ? money(fee) : 'free (the castle\'s own portal)'}</b> <small>(you have ${money(character.coins)})</small></p>
      ${message ? `<p class="error">${message}</p>` : ''}
      <button type="button" class="gold-button" data-portal-go="${to.id}">${fee ? `Pay ${money(fee)} and travel` : 'Travel'}</button>`;
  }
  function openPortal() {
    if (world?.underground) { showArea(world.indoors() ? 'Go outside to use a portal.' : 'There are no portals underground.'); return; }
    if (!world?.atPortal) { showArea('Stand on a portal stone to use it. The map ({key:map}) shows them as purple rings.'); return; }
    if (portalShut(world.atPortal, castleRights())) { showArea(PRIVATE_PORTAL_SAYS); return; }
    openPanel('portal');
  }

  // The Builder View: your land in 3D, to put up buildings
  // Build from your character, in the world itself (a see-through piece shows in front of you)
  async function walkBuild() {
    if (ui.walk) { ui.walk.stop(); return; }
    if (world?.underground) { showArea(world.indoors() ? 'Go outside to build.' : 'Come up to the surface to build.'); return; }
    if (world?.gapAhead() || world?.bridgeHere()?.mine) { bridgeBuild(); return; } // (at a canyon's edge: a bridge across it)
    let list;
    try { list = (await api.landList()).plots || []; } catch (err) { showArea(err.message); return; }
    setLands(list);
    if (!list.some((p) => p.mine)) { showArea("You don't own any land yet. Press {key:land} for the land grid and buy a plot, then build on it. (At the edge of a canyon you can build a bridge across it.)"); return; }
    closePanel();
    ui.walk = world.startWalkBuild(document.body, {
      plots: list,
      cls: character.cls,
      coins: () => character.coins,
      known: () => game.known(),
      async build(body) {
        await game.saveNow();
        const r = await api.landBuild(body);
        game.setCoins(r.coins);
        setLands(r.plots);
        drawHud();
        return r.plots;
      },
      onClose: () => { ui.walk = null; },
    });
  }
  // A bridge across the canyon in front of you (see world/bridgebuild.js): anyone can build one, on
  // nobody's land or their own, and everyone can cross it
  function bridgeBuild() {
    if (ui.walk) { ui.walk.stop(); return; }
    if (world?.underground) { showArea('Come up to the surface to build a bridge.'); return; }
    closePanel();
    ui.walk = world.startBridgeBuild(document.body, {
      cls: character.cls,
      coins: () => character.coins,
      known: () => game.known(),
      mine: () => bridges.filter((b) => b.mine),
      async build(body) {
        await game.saveNow(); // so the server charges from your latest coins
        takeBridges(await api.bridgeAct({ action: 'build', ...body, at: standing() }));
      },
      async remove(id) { takeBridges(await api.bridgeAct({ action: 'remove', id })); },
      onClose: () => { ui.walk = null; },
    });
  }
  let bridges = [];
  function takeBridges(r) {
    if (r.coins != null) { game.setCoins(r.coins); drawHud(); }
    bridges = r.bridges || [];
    world?.setBridges(bridges);
  }
  const loadBridges = () => api.bridgeList().then(takeBridges).catch(() => {});
  async function openBuilder() {
    if (ui.walk) { ui.walk.stop(); return; }
    if (ui.builder) { ui.builder.close(); return; }
    if (world?.underground) { showArea(world.indoors() ? 'Go outside to build.' : 'Come up to the surface to build.'); return; }
    world?.releaseMouse();
    closePanel();
    let list;
    try { list = (await api.landList()).plots || []; } catch (err) { showArea(err.message); return; }
    setLands(list);
    const view = (plots, group) => openBuilderView($('builder-host'), {
      plots,
      near: world?.position(),
      group,
      cls: character.cls,
      coins: () => character.coins,
      known: () => game.known(),
      count: (item) => game.count(item),
      discover: (id, built) => game.discover(id, built),
      async build(body) {
        await game.saveNow(); // so the server charges from your latest coins
        const r = await api.landBuild(body);
        game.setCoins(r.coins);
        setLands(r.plots);
        drawHud();
        return r.plots;
      },
      onClose: () => { ui.builder = null; world?.hold('builder', false); },
      onWalk: () => walkBuild(),
      onBridge: () => bridgeBuild(),
      // "Flatten land": the Land window, with every plot here that isn't flat yet chosen together
      onFlatten: (list) => {
        if (!world.landMode) toggleLand();
        ui.minePick = list.slice(0, MAX_AT_ONCE); ui.basket = []; world.choosePlots([]);
        world.pickMine(ui.minePick);
        ui.plot = world.selectPlot(ui.minePick[0]); ui.landMsg = ''; ui.landChoice = ui.plot.owned?.purpose || 'house';
        openPanel('land');
      },
      onOther: (now, next) => { ui.builder = view(now, next); },
    });
    ui.builder = view(list, 0);
    if (ui.builder) world?.hold('builder', true);
    else if (world?.gapAhead()) bridgeBuild(); // (no land, but at a canyon's edge: a bridge across it)
    else showArea("You don't own any land yet. Press {key:land} for the land grid and buy a plot, then build on it here. (At the edge of a canyon you can build a bridge across it.)");
  }
  // actions the menu and the Controls window can run, like their keys do
  function runAct(act) {
    if (act === 'sleep') world?.sleep();
    if (act === 'tent') world?.pitchTent();
    if (act === 'torch') world?.placeTorch();
    if (act === 'land') toggleLand();
    if (act === 'builder') openBuilder();
    if (act === 'portal') openPortal();
  }
  // a press in a window: windows that redraw by themselves wait until it is over (see trade's redraw)
  overlay.addEventListener('pointerdown', () => { ui.pressing = true; });
  window.addEventListener('pointerup', () => { if (!ui.pressing) return; ui.pressing = false; if (ui.redrawAfterPress) { ui.redrawAfterPress = false; setTimeout(() => { if (overlay.dataset.panel === 'trade' && !overlay.classList.contains('hidden')) drawPanel(); }, 0); } }, true);
  window.addEventListener('pointercancel', () => { ui.pressing = false; }, true);
  // use a food, drink or bottle from the Bag (a bottle of an element is refused when that cell is full)
  const useFood = (key) => { const it = ITEMS[game.entry(key)?.id]; if (game.use(key) === 'full') world?.say(`Your ${it.tank.el} cell is already full`, 'note'); };
  // dragging in the Bag: swap slots, put gear on or take it off, drop things out of the window
  wireBagDrag(overlay, () => overlay.dataset.panel === 'bag' && !overlay.classList.contains('hidden'), {
    hot: (i, key) => { if (game.setHot(i, key) === 'full') world?.say('Your bag is full: make room before taking it off the hotbar.', 'note'); drawPanel(); },
    hotSwap: (i, j) => { game.swapHot(i, j); drawPanel(); },
    move: (key, to) => { game.moveInBag(key, to); drawPanel(); },
    wear: (key) => { const it = ITEMS[game.entry(key)?.id]; if (isGear(it)) { game.equip(key); ui.selected = key; } else if (it?.kind === 'food') useFood(key); else if (it?.kind === 'gadget') { useGadget(key); return; } drawPanel(); },
    takeOff: (key) => { game.equip(key); drawPanel(); },
    drop: (key) => dropFromBag(key, 1),
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-close]')) { closePanel(); return; }
    if (overlay.dataset.panel === 'trade' && trade?.click(e)) return;
    // touching an item (its picture, name or box) shows what it does; its buttons still do their job
    const info = e.target.closest('[data-info],[data-info-entry]'), btn = e.target.closest('button');
    if (info && (!btn || btn.contains(info))) {
      const k = info.dataset.infoEntry;
      const entry = k ? game.entry(k) : null;
      showItemPop(itemInfoHtml(entry?.id || info.dataset.info, entry, { form: character.form }));
      return;
    }
    const t = (attr) => e.target.closest(`[${attr}]`)?.getAttribute(attr);
    let v;
    if ((v = t('data-act')) != null && overlay.dataset.panel === 'controls') { closePanel(); runAct(v); return; }
    if ((v = t('data-open')) != null) {
      const tab = e.target.closest('[data-open]')?.dataset.ctlTab;
      if (v === 'controls' && tab) { ui.ctlTab = tab; ui.bindingControl = null; ui.clash = null; ui.controlMsg = ''; } overlay.dataset.panel = ''; if (v === 'portal') { closePanel(); openPortal(); } else openPanel(v); return; }
    if ((v = t('data-portal-go')) != null) {
      const to = ui.trip?.to;
      const r = to ? game.usePortal(ui.trip.from.id, v, castleRights()) : 'pick';
      if (r === 'ok') {
        closePanel();
        world.teleport(to.x, to.z);
        showArea(`The portal hums and you step out at ${to.name}.`);
        drawHud();
      } else if (to) showTrip(to, r === 'coins' ? 'Not enough coins.' : r === 'level' ? 'The monsters there are stronger than you.' : r === 'private' ? 'That is the castle\'s private portal.' : 'That portal is across the sea.');
      return;
    }
    if (t('data-treat') != null) {
      const r = game.treat();
      ui.shopMsg = { treated: 'The healer sets and binds it. Come back tomorrow for the next treatment.', healed: 'The strut has been mended. Your frame is whole again.', coins: 'Not enough coins.', wait: 'Too soon: one treatment a day.', none: 'Nothing to treat.' }[r];
      drawHud(); drawPanel(); return;
    }
    if ((v = t('data-room')) != null) {
      const r = v === 'rent' ? game.rentRoom() : game.sleepInRoom();
      ui.shopMsg = { ok: v === 'rent' ? `The room is yours for a day of the realm (${DAY_TEXT}).` : 'You sleep in your room and wake fully rested.', coins: 'Not enough coins.', have: 'You already have a room.', none: 'Rent a room first.' }[r];
      if (v === 'sleep' && r === 'ok') { world?.say('Fully rested', 'exp'); drawHud(); }
      drawPanel(); return;
    }
    const board = t('data-board') || 'quests';
    if ((v = t('data-quest-accept')) != null) {
      const r = game.questAccept(Number(v), board);
      ui.questMsg = { ok: board === 'guild' ? 'Guild request accepted.' : 'Quest accepted.', limit: `You have taken on 3 quests today. Come back tomorrow (a day of the realm is ${DAY_TEXT}).`, one: 'You can hold only one guild request at a time.', card: 'You need a Hunter\'s Guild Card first. Ask for one at the counter.', rank: 'That request is above your card\'s rank.', pick: '' }[r];
      drawPanel(); return;
    }
    if ((v = t('data-quest-drop')) != null) { game.questDrop(Number(v), here(), board); ui.questMsg = 'Given up. A new one is posted every 20 minutes.'; drawPanel(); return; }
    if ((v = t('data-quest-claim')) != null) {
      const r = game.questClaim(Number(v), here(), board);
      if (r) { ui.questMsg = `Quest complete: +${r.exp} EXP, +${money(r.coins)}${r.item ? `, ${r.item.replace(/_/g, ' ')}` : ''}.`; world?.say('Quest complete!', 'exp'); }
      drawPanel(); return;
    }
    if ((v = t('data-land-pick')) != null) { ui.landChoice = v; ui.landMsg = ''; drawPanel(); return; }
    if ((v = t('data-land-prep')) != null) { ui.landPrep = v; drawPanel(); return; }
    if (t('data-land-buy') != null) {
      const how = ui.landPrep || 'none', list = ui.basket.map(({ ix, iz }) => ({ ix, iz }));
      landAction(async () => {
        // the server checks the distance from where you are saved, so save it first
        const at = world.here();
        await api.saveLocation(at);
        const r = await api.landBuy(list, ui.landChoice, at);
        if (how === 'none') return r;
        // then the workers clear (or flatten) it at once; if that can't be paid, the land is still yours
        try { return { ...(await api.landPrepareMany(list, how)), bought: r.bought, prepped: how }; } catch (err) { return { ...r, prepErr: err.message }; }
      }, (r) => `${r.bought > 1 ? `${r.bought} plots are yours` : 'The land is yours'}${r.prepped === 'flatten' ? ', cleared and flattened, ready to build on!' : r.prepped === 'clear' ? ', cleared of trees, rocks and grass!' : '!'}${r.prepErr ? ` It was not cleared: ${r.prepErr} Tap it on the grid to clear or flatten it later.` : ''}`);
      return;
    }
    if ((v = t('data-land-weeks')) != null) { ui.rentWeeks = Number(v); drawPanel(); return; }
    if ((v = t('data-zone-mode')) != null) { ui.zoneMode = v; drawPanel(); return; }
    if (t('data-land-rent') != null || t('data-land-rent-more') != null) {
      const more = t('data-land-rent-more') != null;
      landAction(async () => {
        const at = world.here();
        await api.saveLocation(at);
        return api.landRent(more ? [{ ix: ui.plot.ix, iz: ui.plot.iz }] : ui.basket, ui.rentWeeks || 1, ui.landChoice, at);
      }, (r) => (more ? 'Rented for longer.' : r.rented > 1 ? `${r.rented} plots are yours to use while you pay.` : 'The land is yours to use while you pay.'));
      return;
    }
    if (t('data-land-zone') != null) {
      const mode = ui.zoneMode || 'sale';
      const silver = Number(overlay.querySelector('[data-zone-price]')?.value || 0);
      landAction(() => api.landZone(ui.basket, mode, Math.round(silver * 100)), (r) => `${r.marked} plot${r.marked === 1 ? '' : 's'} of your nation marked ${{ closed: 'not for sale', sale: 'for sale', rent: 'for rent' }[mode]}.`);
      return;
    }
    if ((v = t('data-land-unpick')) != null) {
      const [ix, iz] = v.split(',').map(Number);
      tapPlot(ix, iz);
      drawPanel(); return;
    }
    if (t('data-land-clear') != null) {
      ui.basket = []; world.choosePlots([]); ui.landMsg = '';
      if (overlay.dataset.panel === 'map') updateMapBasket(); else drawPanel();
      return;
    }
    if (t('data-land-open') != null) { overlay.dataset.panel = 'land'; drawPanel(); return; }
    if (t('data-land-open-basket') != null && ui.basket.length) { ui.plot = world.selectPlot(ui.basket[0]); ui.landMsg = ''; drawPanel(); return; }
    if (t('data-land-change') != null) { landAction(() => api.landPurpose(ui.plot.ix, ui.plot.iz, ui.landChoice), 'Purpose changed.'); return; }
    if ((v = t('data-land-prepare-all')) != null) {
      landAction(() => api.landPrepareMany(ui.minePick, v), (r) => (v === 'clear' ? `${r.done} plots cleared. The trees, rocks and grass are gone.` : `${r.done} plots flattened. Ready to build on.`));
      return;
    }
    if (t('data-land-mine-none') != null) { const one = ui.minePick[ui.minePick.length - 1]; ui.minePick = one ? [one] : []; world.pickMine(ui.minePick); if (one) ui.plot = world.selectPlot(one); drawPanel(); return; }
    if ((v = t('data-land-unpick-mine')) != null) { const [ix, iz] = v.split(',').map(Number); ui.minePick = ui.minePick.filter((p) => p.ix !== ix || p.iz !== iz); world.pickMine(ui.minePick); if (ui.minePick.length) ui.plot = world.selectPlot(ui.minePick[ui.minePick.length - 1]); drawPanel(); return; }
    // an admin with Shape the land: clear or flatten anyone's plot (or all the chosen ones of yours) for nothing
    if ((v = t('data-land-shape')) != null) { landAction(() => api.landPrepare(ui.plot.ix, ui.plot.iz, v, true), v === 'clear' ? 'Cleared (admin).' : 'Flattened (admin).'); return; }
    if ((v = t('data-land-shape-all')) != null) { landAction(() => api.landPrepareMany(ui.minePick, v, true), (r) => `${r.done} plots flattened (admin).`); return; }
    if ((v = t('data-land-prepare')) != null) { landAction(() => api.landPrepare(ui.plot.ix, ui.plot.iz, v), v === 'clear' ? 'Cleared. The trees, rocks and grass are gone; the ground keeps its shape.' : 'Flattened. Ready to build on.'); return; }
    if (t('data-signout') != null) { logOut(); return; }
    if (t('data-leave') != null) { overlay.innerHTML = '<div class="status-window leave-window" role="dialog"><h2>Saving…</h2></div>'; logOut(false, true); return; }
    if (t('data-switch') != null) { logOut(true); return; }
    if (t('data-show-pw') != null) {
      const btn = e.target.closest('[data-show-pw]');
      const on = btn.getAttribute('aria-pressed') !== 'true';
      for (const i of overlay.querySelectorAll('[data-password] input')) i.type = on ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Hide' : 'Show';
      return;
    }
    if (t('data-open-nations') != null) { openPanel('nations'); return; }
    // the castle: its map's floors, the Training Hall and the Crown Room
    if ((v = t('data-castle-floor')) != null) { ui.castleFloor = Number(v); drawPanel(); return; }
    if (t('data-train-start') != null) {
      const tr = (ui.train ||= {});
      tr.kind = overlay.querySelector('[data-train-kind]')?.value;
      tr.level = trainLevel(overlay.querySelector('[data-train-level]')?.value);
      tr.msg = castleTraining().start(tr.kind, tr.level);
      if (tr.msg) drawPanel(); else closePanel();
      return;
    }
    if (t('data-train-stop') != null) { castleTraining().stop('You stop the bout.'); drawPanel(); return; }
    if ((v = t('data-crown')) != null) {
      if (v === 'nations') openPanel('nations');
      else { ui.roomsCastle = true; ui.roomPick = null; ui.roomMsg = ''; loadRooms(); openPanel('rooms'); }
      return;
    }
    if ((v = t('data-nation-pick')) != null) { ui.nationPick = v === '' ? null : Number(v); ui.nationMsg = ''; drawPanel(); return; }
    if ((v = t('data-nation-op')) != null) {
      const body = nationRequest(e.target.closest('[data-nation-op]'), ui.nationPick);
      const sure = { renounce: 'Really give up this passport?', revoke: `Really take ${body.name}'s passport?`, office: ui.nations?.nations.find((n) => n.id === ui.nationPick)?.office ? `Moving the capital to this castle costs ${money(CAPITAL_FEE)}. Go ahead?` : 'Open the Head Office in this castle?', design: ui.nations?.nations.find((n) => n.id === ui.nationPick)?.flag ? `Changing the flag and passport costs ${money(CHANGE_FEE)}. Go ahead?` : null }[v];
      if (sure && !confirm(sure)) return;
      ui.nationBusy = true; drawPanel();
      (async () => {
        try {
          // so the server sees your latest coins and where you stand
          await game.saveNow();
          if (world) await api.saveLocation(world.here()).catch(() => {});
          const r = await api.nationsAct(body);
          game.setCoins(r.coins);
          takeNations(r);
          ui.nationMsg = r.text;
        } catch (err) { ui.nationMsg = err.message; }
        ui.nationBusy = false; drawPanel();
      })();
      return;
    }
    if (t('data-open-groups') != null) { ui.groupMsg = ''; loadGroups(); openPanel('groups'); return; }
    // a Guild Master buys a Gate for the guild (data/rifts.mjs)
    if ((v = t('data-buy-gate')) != null) {
      const id = Number(v);
      const g = (world?.openRifts?.() || []).find((x) => x.id === id);
      if (!g || !confirm(`Buy the ${g.rank}-Rank Gate for your guild for ${moneyWords(GATE_PRICE[g.rank])}? Only your guild's members will be able to go in. If nobody closes it in time, it still breaks.`)) return;
      ui.groupBusy = true; drawPanel();
      (async () => {
        try {
          await game.saveNow(); // so the server sees your latest coins
          const r = await api.riftBuy(id);
          if (r.coins !== undefined) game.setCoins(r.coins);
          world?.riftBought(id, r.owner);
          ui.groupMsg = `Your guild now holds the ${g.rank}-Rank Gate. Only your members may go in. Close it before it breaks!`;
        } catch (err) { ui.groupMsg = err.message; }
        ui.groupBusy = false; drawPanel();
      })();
      return;
    }
    if ((v = t('data-group')) != null) {
      const btn = e.target.closest('[data-group]');
      const kind = btn.dataset.kind;
      const body = { action: v, kind, name: btn.dataset.name, id: Number(btn.dataset.id), accept: btn.dataset.accept === '1' };
      if (v === 'invite') body.name = overlay.querySelector(`[data-group-name="${kind}"]`)?.value.trim();
      if (v === 'found') { body.name = overlay.querySelector('[data-guild-name]')?.value.trim(); body.badge = maker.draft; }
      if (v === 'nation' || v === 'rename-nation') body.name = overlay.querySelector('[data-nation-name]')?.value.trim();
      if (v === 'rename-nation' && !confirm(`Renaming your nation costs ${money(CHANGE_FEE)}. Rename it to ${body.name}?`)) return;
      if ((v === 'disband' || (v === 'leave' && kind === 'guild')) && !confirm(v === 'disband' ? `Really ${kind === 'party' ? 'break up the party' : 'disband the guild'}?` : 'Really leave the guild?')) return;
      ui.groupBusy = true; drawPanel();
      (async () => {
        try {
          if (v === 'found' || v === 'rename-nation') await game.saveNow(); // so the server sees your latest coins
          const r = await api.groupsAct(body);
          if (r.coins !== undefined) game.setCoins(r.coins);
          ui.groups = r;
          if (v === 'found') maker.draft = null;
          ui.groupMsg = { invite: `Invite sent to ${body.name}.`, respond: body.accept ? 'Welcome aboard! Its chat is a new tab in the chat.' : 'Invite turned down.', leave: `You left the ${kind}.`, remove: `${body.name} was removed.`, lead: `${body.name} now leads.`, disband: kind === 'party' ? 'The party broke up.' : 'The guild is disbanded.', found: `You founded ${body.name}! You are its Guild Master.`, nation: `You founded the nation of ${body.name}. Hail, Emperor! Now design its flag and passport (Nations and passports).`, 'rename-nation': `Your nation is now ${body.name}.` }[v] || '';
          social?.refresh();
        } catch (err) { ui.groupMsg = err.message; }
        ui.groupBusy = false; drawPanel();
      })();
      return;
    }
    // the badge maker, and what a guild does at the Hall (data/groups.mjs guildAct)
    if (makerClick(e)) { drawPanel(); return; }
    if (t('data-guild-badge-edit') != null) { startDraft(ui.groups?.hall?.guild?.badge); maker.editing = true; drawPanel(); return; }
    if (t('data-guild-badge-cancel') != null) { maker.editing = false; drawPanel(); return; }
    if ((v = t('data-guild')) != null) {
      const btn = e.target.closest('[data-guild]');
      const body = { action: v, kind: 'guild', name: btn.dataset.name, id: Number(btn.dataset.id), accept: btn.dataset.accept === '1', room: btn.dataset.room };
      if (v === 'badge') body.badge = maker.draft;
      if (v === 'rules') { body.minLevel = Number(overlay.querySelector('[data-guild-minlevel]')?.value); body.open = !!overlay.querySelector('[data-guild-open]')?.checked; }
      if (v === 'npc') body.minLevel = Number(overlay.querySelector('[data-guild-npclevel]')?.value);
      if (v === 'invite') body.action = 'invite'; // (from the list of players looking for a guild)
      if (v === 'npc-off' && !confirm('Let the recruiter go? The rest of their week is not paid back.')) return;
      ui.groupBusy = true; drawPanel();
      (async () => {
        try {
          if (['badge', 'npc', 'room'].includes(v)) await game.saveNow(); // so the server sees your latest coins
          const r = await api.groupsAct(body);
          if (r.coins !== undefined) game.setCoins(r.coins);
          takeGroups(r);
          if (v === 'badge') maker.editing = false;
          ui.groupMsg = { badge: 'The guild has its new badge.', recruiter: 'Recruiters updated.', rules: 'Saved.', npc: `${r.hall?.guild?.npc?.name || 'The recruiter'} is at work for your guild.`, 'npc-off': 'The recruiter has gone.', room: 'The room is your guild\'s for the week. Its door is upstairs in the Main Guild Hall.', apply: 'Your request was sent. You will see the answer here.', unapply: 'Request taken back.', decide: body.accept ? 'Welcome them aboard!' : 'Request turned down.', seek: r.hall?.seeking ? 'Recruiters can see you now.' : 'Your name is off the list.', invite: `Invite sent to ${body.name}.` }[v] || '';
          social?.refresh();
        } catch (err) { ui.groupMsg = err.message; }
        ui.groupBusy = false; drawPanel();
      })();
      return;
    }
    if (t('data-guild-draw') != null) {
      const n = game.drawFoundSites();
      ui.questMsg = n ? `The Cartographer drew ${n} place${n === 1 ? '' : 's'} on your map.` : '';
      drawPanel(); return;
    }
    if (t('data-card-request') != null) {
      const r = game.requestCard();
      ui.questMsg = { ok: `Paid. Now go to the Assessment Room (the glowing crystal in the back left corner of the hall) and press ${keyOrName('use_talk')} to have your card read.`, coins: 'Not enough coins.', level: 'You must be level 20 to be a hunter.', pending: 'Your card is waiting in the Assessment Room.', have: 'You already have a card.' }[r];
      drawPanel(); return;
    }
    if (t('data-open-rooms') != null) { ui.roomMsg = ''; ui.roomsCastle = false; loadRooms(); openPanel('rooms'); return; }
    if ((v = t('data-room-pick')) != null) { ui.roomPick = v; ui.roomMsg = ''; drawPanel(); return; }
    if ((v = t('data-room-chat')) != null) { closePanel(); social?.openRoom(v); return; }
    if ((v = t('data-room-rent')) != null || (v = t('data-room-save')) != null) {
      const renting = e.target.closest('[data-room-rent]');
      const names = (renting ? overlay.querySelector('[data-room-guests]') : overlay.querySelector(`[data-room-edit="${v}"]`))?.value.split(',').map((x) => x.trim()).filter(Boolean) || [];
      const minutes = Number(overlay.querySelector('[data-room-minutes]')?.value || 0);
      ui.roomBusy = true; drawPanel();
      (async () => {
        try {
          if (renting) {
            await game.saveNow(); // so the server sees your latest coins
            const r = await api.roomRent(v, minutes, names);
            game.setCoins(r.coins);
            takeRentals(r.rentals);
            ui.roomPick = null;
            ui.roomMsg = v.startsWith('castle') ? 'The chamber is open. Its door is upstairs in the East Wing; your guests can come in too, and on trade days they may enter the castle. Its private chat is a new tab in the chat (bottom left).' : 'The room is yours. Go up the stairs to its door; your guests can come in too. Its private chat is a new tab in the chat (bottom left).';
            social?.refresh();
          } else {
            const r = await api.roomGuests(Number(v), names);
            takeRentals(r.rentals);
            ui.roomMsg = 'Saved: those players can come in now.';
            social?.refresh();
          }
        } catch (err) { ui.roomMsg = err.message; }
        ui.roomBusy = false; drawPanel();
      })();
      return;
    }
    if (t('data-appraise') != null) {
      const name = overlay.querySelector('[data-appraise-name]')?.value.trim();
      if (!name) return;
      ui.appraise = { ...(ui.appraise || {}), busy: true, message: '' }; drawPanel();
      api.appraise(name).then((r) => { ui.appraise.person = r.player; }).catch((err) => { ui.appraise.message = err.message; ui.appraise.person = null; })
        .then(() => { ui.appraise.busy = false; drawPanel(); });
      return;
    }
    if ((v = t('data-school')) != null) { game.setSchool(v); ui.academyMsg = `You are registered at the ${SCHOOLS[v].academy}. Stand on the red training mat beside your teacher to train.`; drawPanel(); return; }
    if (t('data-open-family') != null) { openPanel('family'); return; }
    if ((v = t('data-marry')) != null) {
      const s2 = suitorsFor(character, realmTime().day)[Number(v)];
      const r = s2 ? game.marryNpc(s2) : 'gone';
      ui.familyMsg = { married: `You and ${s2?.name} are married at the Beacon!`, coins: 'You cannot afford the wedding.', young: `You must be ${MARRY_AGE} to marry.`, 'married-already': 'You are already married.' }[r] || '';
      drawPanel(); drawHud(); return;
    }
    if ((v = t('data-answer')) != null) {
      const [from, yes] = v.split(':');
      api.familyAct({ act: 'answer', from, yes: yes === '1' }).then((r) => { if (r.married) game.setSpouse(r.married); ui.familyMsg = r.married ? `You and ${from} are married!` : 'You said no.'; loadFamily(r); })
        .catch((err) => { ui.familyMsg = err.message; drawPanel(); });
      return;
    }
    if (t('data-have-child') != null || t('data-adopt') != null) {
      const school = overlay.querySelector('[data-new-school]')?.value || null;
      const r = game.haveChild(school, t('data-adopt') != null);
      const kid = character.children?.[character.children.length - 1];
      ui.familyMsg = { born: `Welcome, ${kid?.name}!`, coins: 'You cannot afford that.', wait: 'Not yet.', single: 'You need to be married first.', full: 'Your house is full.' }[r] || '';
      drawPanel(); drawHud(); return;
    }
    if ((v = t('data-guard')) != null) {
      const [tier, mins] = v.split(':');
      const r = game.hireGuard(tier, Number(mins));
      ui.questMsg = { hired: `Your ${BODYGUARDS[tier].name} is ready. They will follow you and fight anything that comes near.`, coins: 'You cannot afford that hunter.', busy: 'You already have a bodyguard.' }[r] || '';
      world?.refreshGuard(); drawPanel(); return;
    }
    // merchant caravans: escort work at the Guild, and buying from a wagon (data/caravans.mjs)
    if ((v = t('data-escort')) != null) {
      const r = game.escortTake(v);
      ui.questMsg = { ok: 'The escort is yours. Be at the wagon before it sets out: a pillar of light marks it.', card: 'You need a Hunter\'s Guild Card first.', busy: 'You are already escorting a caravan.', late: 'That caravan has already gone.' }[r] || '';
      drawPanel(); return;
    }
    if (t('data-escort-drop') != null) { game.escortDrop(); ui.questMsg = 'You give up the escort.'; drawPanel(); return; }
    if ((v = t('data-caravan-buy')) != null && ui.caravan) {
      const near = world?.caravanTrader();
      if (!near || near.key !== ui.caravan.key) { ui.caravanMsg = 'The wagon has moved on. Walk up to it again.'; drawPanel(); return; }
      const r = game.caravanBuy(ui.caravan.key, v);
      ui.caravanMsg = { ok: `Bought: ${ITEMS[v]?.name}.`, gone: 'Sold out.', full: 'Your bag is full.', coins: 'You cannot afford that.' }[r] || '';
      drawPanel(); drawHud(); return;
    }
    if (t('data-guard-dismiss') != null) { game.dismissGuard(); world?.refreshGuard(); ui.questMsg = 'Your bodyguard heads home.'; drawPanel(); return; }
    if (t('data-ceremony') != null) {
      ui.ceremonyBusy = true; drawPanel();
      game.saveNow?.();
      api.ceremony().then((r) => {
        game.grownUp(r.character);
        ui.grown = r.character;
        world?.rebuildAvatar(); drawHud(); drawSkillBar();
        loadCityGates(); // your card goes up in the sky over the shrine
      }).catch((err) => { ui.ceremonyMsg = err.message; }).then(() => { ui.ceremonyBusy = false; drawPanel(); });
      return;
    }
    if (t('data-show-id') != null) { if (world?.passGate()) closePanel(); return; }
    // a visa at the Visa Office by the gate of a city of the other side (see data/visas.mjs)
    if (t('data-visa-apply') != null && ui.gate?.cityId) {
      const kind = overlay.querySelector('input[name="visa-kind"]:checked')?.value, why = overlay.querySelector('select[name="visa-why"]')?.value;
      const r = game.applyVisa(ui.gate.cityId, kind, why);
      if (r.error) { ui.gateMsg = r.error; drawPanel(); return; }
      drawHud(); closePanel();
      showArea(`Visa stamped: ${VISAS[r.visa.kind].name} for ${ui.gate.city}. Walk on in.`);
      return;
    }
    // a day pass at a gate between a city's rings
    if ((v = t('data-day-pass')) != null) {
      const r = game.buyDayPass(v, ui.cityGate?.cityId);
      if (r === 'bought') { ui.cityGateMsg = ''; drawHud(); closePanel(); showArea(`Day pass bought: the ${PASS_NAME[v]} is open to you for one day of the realm.`); }
      else { ui.cityGateMsg = r === 'coins' ? 'Insufficient funds.' : 'The guard shakes their head.'; drawPanel(); }
      return;
    }
    if (t('data-awaken-trial') != null) { const why = awakening.start(); if (why) { ui.skillMsg = why; drawPanel(); } else { ui.skillMsg = ''; closePanel(); } return; }
    if ((v = t('data-spell')) != null) { const r = game.attachSpell(v); ui.skillMsg = { ok: `${SPELLS[v].name} attached to your staff.`, full: 'Your staff is full: detach an element art first.', staff: 'Hold a staff first.' }[r] || ''; drawPanel(); return; }
    if ((v = t('data-unspell')) != null) { game.detachSpell(v); ui.skillMsg = `${SPELLS[v].name} detached.`; drawPanel(); return; }
    if ((v = t('data-ready')) != null) { game.readySkill(v); ui.skillMsg = ''; drawPanel(); return; }
    if ((v = t('data-barmove')) != null) { game.moveBarSkill(v, Number(e.target.closest('[data-dir]').dataset.dir)); drawPanel(); return; }
    if ((v = t('data-barhide')) != null) { const was = game.barEntries().find((x) => x.id === v)?.hidden; game.toggleBarSkill(v); ui.skillMsg = was ? 'Shown on the skill bar again.' : 'Hidden from the skill bar. Its key still works.'; drawPanel(); return; }
    if ((v = t('data-store')) != null) { game.storeSkill(v); ui.skillMsg = `${SKILLS[v].name} stored.`; drawPanel(); return; }
    if (t('data-power-next') != null) { ui.powers.shift(); ui.skillMsg = ''; if (ui.powers.length) drawPanel(); else closePanel(); return; }
    if ((v = t('data-bind')) != null) { ui.binding = v; ui.skillMsg = 'Press the key you want for this skill (Esc to cancel).'; drawPanel(); return; }
    if (t('data-torch') != null) { closePanel(); world?.placeTorch(true); return; }
    if ((v = t('data-chest-place')) != null) { closePanel(); if (world) chestsUi().place(v, world.cellHere()); return; }
    if (t('data-hold-torch') != null) { closePanel(); world?.holdTorch(); return; }
    if ((v = t('data-hold-food')) != null) { closePanel(); world?.holdFood(v); return; }
    if ((v = t('data-let-out')) != null) { if (world?.letOut(v) === 'ok' && overlay.dataset.panel !== 'pets') closePanel(); else drawPanel(); return; }
    if (t('data-dig') != null) { closePanel(); digPit(); return; }
    if ((v = t('data-bank-tab')) != null) { ui.bankTab = v; ui.econMsg = ''; drawPanel(); return; }
    if ((v = t('data-bank')) != null) {
      const box = overlay.querySelector('#bank-amount');
      const amount = box && box.value !== '' ? Math.floor(Number(box.value)) : undefined;
      const name = overlay.querySelector('#bank-company')?.value;
      if (v === 'found') econ(() => api.oilAct({ act: 'found', name, city: ui.bankCity?.id }));
      else econ(() => api.bankAct({ act: v, amount, cur: e.target.closest('[data-cur]')?.dataset.cur || overlay.querySelector('#bank-from')?.value, to: overlay.querySelector('#bank-to')?.value, from: e.target.closest('[data-from]')?.dataset.from, city: ui.bankCity?.id }));
      return;
    }
    if ((v = t('data-ascent')) != null && world) {
      const from = Number(v.split(':')[1]);
      ui.ascentMsg = 'The Teleporter wakes…'; ui.ascentBad = false; drawPanel();
      api.ascentAct({ do: 'start', from }).then((r) => {
        if (!world.ascentStart(from)) { api.ascentAct({ do: 'end' }).catch(() => {}); throw new Error('Stand in the Teleporter, in the middle of the Lobby, to go up.'); }
        closePanel();
      }).catch((e) => { ui.ascentMsg = e.message; ui.ascentBad = true; if (overlay.dataset.panel === 'ascent') drawPanel(); });
      return;
    }
    if ((v = t('data-harbour')) != null && ui.harbour && world) { const r = harbourAct(v, game, world, ui.harbour); if (r.close) { closePanel(); if (r.message) showArea(r.message); return; } ui.harbourMsg = r.message; ui.harbourBad = r.bad; drawPanel(); return; }
    if ((v = t('data-oil')) != null) {
      if (v === 'drill' && ui.oilSpot) econ(() => api.oilAct({ act: 'drill', x: ui.oilSpot.x, z: ui.oilSpot.z })).then((r) => { if (r?.ok) { ui.well = (ui.wells || []).find((w) => w.id === ui.oilSpot.id); if (ui.well) { overlay.dataset.panel = 'derrick'; drawPanel(); } } });
      else if (ui.well) econ(() => api.oilAct({ act: v, id: ui.well.id })).then((r) => { if (r?.ok && v === 'close') { ui.well = null; closePanel(); showArea(r.message); } });
      return;
    }
    // the Job Office counter
    if ((v = t('data-job-apply')) != null && ui.jobCity) {
      const r = game.jobApply(v, ui.jobCity.id);
      ui.jobMsg = r === 'ok' ? `You are hired: ${JOBS[v].name} at ${JOBS[v].at}. Here is today's work order.` : '';
      drawPanel(); return;
    }
    if ((v = t('data-job-hand')) != null) {
      const r = game.jobHandIn(Number(v));
      ui.jobMsg = r.n ? `The clerk counts your work and pays you ${moneyWords(r.pay)}.${r.done ? ' That finishes today\'s order: the bonus is in your pay.' : ''}` : '';
      drawPanel(); return;
    }
    if (t('data-job-collect') != null) { const pay = game.jobCollect(); ui.jobMsg = pay ? `The clerk pays you ${moneyWords(pay)}.` : ''; drawPanel(); return; }
    if (t('data-job-quit') != null) { const pay = game.jobQuit(); ui.jobMsg = `You have left your job${pay ? ` and were paid the ${moneyWords(pay)} you were owed` : ''}.`; drawPanel(); return; }
    if ((v = t('data-estate-ring')) != null) { ui.estateRing = v; ui.estateMsg = ''; if (!ui.estatePick?.startsWith(v)) ui.estatePick = null; drawPanel(); return; }
    if ((v = t('data-home-buy')) != null && ui.estateCity) {
      ui.estateBusy = true; drawPanel();
      (async () => {
        try {
          await game.saveNow(); // so the server sees your latest coins
          const r = await api.homeBuy(ui.estateCity.id, v);
          game.setCoins(r.coins);
          setHomes(r.homes);
          ui.estateMsg = 'The house is yours! Its sign now shows your name. Its first week of upkeep is paid.';
        } catch (err) { ui.estateMsg = err.message; }
        ui.estateBusy = false; drawPanel();
      })();
      return;
    }
    if ((v = t('data-home-upkeep')) != null && ui.estateCity) {
      ui.estateBusy = true; drawPanel();
      (async () => {
        try {
          await game.saveNow();
          const r = await api.homeUpkeep(ui.estateCity.id, v, 1);
          game.setCoins(r.coins);
          setHomes(r.homes);
          ui.estateMsg = 'Upkeep paid for another week.';
        } catch (err) { ui.estateMsg = err.message; }
        ui.estateBusy = false; drawPanel();
      })();
      return;
    }
    if ((v = t('data-home-pick')) != null && ui.estateCity) { pickHome(v); return; }
    if ((v = t('data-cave-buy')) != null) {
      ui.caveBusy = true; drawPanel();
      (async () => {
        try {
          await game.saveNow(); // so the server sees your latest coins and the beaten boss
          const r = await api.caveBuy(v);
          game.setCoins(r.coins);
          ui.caves = r.caves;
          ui.caveMsg = 'The cave is yours! It shows in gold on your map.';
        } catch (err) { ui.caveMsg = err.message; }
        ui.caveBusy = false; drawPanel();
      })();
      return;
    }
    if (t('data-tent') != null) { closePanel(); world?.pitchTent(); return; }
    if (t('data-campfire') != null) { closePanel(); world?.lightCampfire(); return; }
    if ((v = t('data-plant')) != null) { closePanel(); world?.plantSeed(v); return; }
    // the Pets window (petsui.js): orders, sending home or to your land, setting free
    if ((v = t('data-pets-tab')) != null) { ui.petTab = v; ui.petMsg = ''; ui.petFree = null; drawPanel(); return; }
    // its Ships part: put one of your boats in the water at the harbour you stand at, or take her out
    if ((v = t('data-ship')) != null) { const h = world?.harbourHere(); if (h) { const r = harbourAct(v, game, world, { harbour: h }); ui.petMsg = r.message; } drawPanel(); return; }
    if ((v = t('data-pet-order')) != null) { const [item, order] = v.split(':'); ui.petMsg = world?.petSetOrder(item, order) || ''; drawPanel(); return; }
    if ((v = t('data-pet-along')) != null) { ui.petMsg = world?.petAlong(v) || ''; drawPanel(); return; }
    if ((v = t('data-pet-send')) != null) { const [item, where] = v.split(':'); ui.petMsg = world?.petSend(item, where) || ''; drawPanel(); return; }
    if ((v = t('data-pet-free')) != null) { ui.petFree = v || null; drawPanel(); return; }
    // a Soulbinder's host, in the same window
    if ((v = t('data-host-order')) != null) { ui.petMsg = world?.hostOrder(v) || ''; drawPanel(); return; }
    if ((v = t('data-host-out')) != null) { ui.petMsg = world?.hostCall(v, true) || ''; drawPanel(); return; }
    if ((v = t('data-host-in')) != null) { ui.petMsg = world?.hostCall(v, false) || ''; drawPanel(); return; }
    if ((v = t('data-host-free-yes')) != null) { ui.petFree = null; ui.petMsg = world?.hostRelease(v) || ''; drawPanel(); return; }
    if ((v = t('data-pet-free-yes')) != null) { ui.petFree = null; ui.petMsg = world?.petRelease(v) || ''; drawPanel(); return; }
    if (t('data-feather') != null) { closePanel(); if (world?.useFeather() === 'nothing') showArea('Nothing fallen is close enough, or it fell more than 15 seconds ago. Stand beside it and use the feather at once.'); return; }
    if ((v = t('data-mount')) != null) { closePanel(); world?.callMount(v); return; }
    if ((v = t('data-mount-pick')) != null) { game.character.chosenMount = v; game.touch('bag'); ui.petMsg = `Your ${(ITEMS[v]?.name || 'mount').toLowerCase()} is now the one that comes when you press ${keyOrName('mount')}`; drawPanel(); return; }
    if (t('data-feed-mount') != null) { const r = world?.feedMount(); if (r === 'far' || r === 'none') world?.say('Call your mount over first ({key:mount}), then charge it beside it', 'note'); drawPanel(); return; }
    if ((v = t('data-ride')) != null) { closePanel(); world?.rideMount(v); return; }
    if ((v = t('data-open-gift')) != null) { gifts?.open(v); return; }
    if ((v = t('data-egg')) != null) { closePanel(); world?.placeEgg(v); return; }
    if ((v = t('data-cult')) != null) {
      const btn = e.target.closest('[data-cult]');
      const body = { action: v };
      if (v === 'answer') body.choice = btn.dataset.choice;
      if (v === 'found') body.name = overlay.querySelector('[data-cult-found]')?.value;
      if (v === 'give') { body.name = btn.dataset.name; body.pick = Number(overlay.querySelector(`[data-cult-pick="${CSS.escape(btn.dataset.name)}"]`)?.value) || 0; }
      api.cultAct(body).then((r) => {
        if (r.reward) {
          // the Dark Side's magic: a spell in each of your elements, at once
          for (const id of game.takePact(r.reward)) { game.attachSpell(id); world?.say(`New element art: ${SPELLS[id].name}`, 'exp'); newPower({ kind: 'spell', id }); }
        }
        if (r.mage) { game.becameMage(r.mage.cls, r.mage.stats); world?.say('You are an Elementalist now', 'exp'); }
        ui.cultMsg = { mage: 'You are an Elementalist now. The Elementalist ranks are yours to climb.', answer: { dark: 'You have joined the Shadow Side. Shadow element power fills you. Tell no one.', light: 'You have become Light. The Book of the Dawn is in your bag. Tell no one.', none: 'The voice fades. You must never speak of it.' }[body.choice], found: 'Your syndicate is founded. You are its Syndicate Boss.',
          ask: 'A new mission.', give: 'The mission has gone down to them.' }[v] || '';
        takeCult(r);
        if (v === 'answer' && body.choice === 'none') closePanel(); else drawPanel();
      }).catch((err) => { ui.cultMsg = err.message; if (v === 'answer') loadCult(); drawPanel(); });
      return;
    }
    if ((v = t('data-answer-challenge')) != null) {
      api.kingChallenge(v, true).then((r) => { ui.courts = r.courts; ui.challengeCourt = r.courts.find((c) => c.race === v); ui.challengeMsg = 'You have accepted the duel.'; drawPanel(); })
        .catch((err) => { ui.challengeMsg = err.message; drawPanel(); });
      return;
    }
    // Skill Stones: set into a piece of gear, or taken out again
    if ((v = t('data-set-stone')) != null) {
      const [u, st] = v.split('|'); const r = game.setStone(u, st);
      if (r === 'ok') deed('stone_set');
      world?.say({ ok: 'The stone sinks into the metal. Its skill is yours while you wear it (taking it out again costs coins).', full: 'No room for another skill.', have: 'It already holds that skill.', rank: 'Only Rare or better gear can hold skills.', element: 'That skill is not of your element: you can sell or trade the stone.' }[r] || 'That stone is gone.', r === 'ok' ? 'exp' : 'hurt');
      drawPanel(); return;
    }
    if ((v = t('data-take-stone')) != null) {
      const [u, id] = v.split('|'); const g = game.entry(u);
      const fee = g ? stoneOutFee(ITEMS[g.id], g.plus || 0, id) : 0;
      if (!g || !confirm(`Take ${SKILLS[id].name} out of your ${ITEMS[g.id].name}? It costs ${moneyWords(fee)}, and the stone goes back in your bag.`)) return;
      const r = game.takeStone(u, id);
      world?.say(r === 'ok' ? `${SKILLS[id].name} Stone back in your bag (paid ${money(fee)})` : r === 'poor' ? `Taking it out costs ${money(fee)}` : r === 'full' ? 'Your bag is full' : 'Nothing to take out', r === 'ok' ? 'note' : 'hurt');
      drawPanel(); return;
    }
    // Settings → Controls
    if ((v = t('data-key-set')) != null) { useKeySet(Number(v)); ui.bindingControl = null; ui.clash = null; ui.controlMsg = `Set ${Number(v) + 1} is on.`; drawPanel(); return; }
    if ((v = t('data-ctl-tab')) != null) { ui.ctlTab = v; ui.bindingControl = null; ui.clash = null; ui.controlMsg = ''; drawPanel(); return; }
    if ((v = t('data-control')) != null) { ui.bindingControl = ui.bindingControl === v ? null : v; ui.clash = null; ui.controlMsg = ''; drawPanel(); return; }
    if ((v = t('data-control-clear')) != null) { const [id, sl] = v.split(':'); clearKey(id, Number(sl)); ui.clash = null; ui.controlMsg = `${CONTROL[id].name}: that key is now empty.`; drawPanel(); return; }
    if ((v = t('data-control-default')) != null) { resetKey(v); ui.clash = null; ui.controlMsg = `${CONTROL[v].name} is back on its first key.`; drawPanel(); return; }
    if ((v = t('data-clash')) != null) {
      const c = ui.clash; ui.clash = null;
      if (c && v !== 'cancel') {
        if (c.skill) { const b = character.skillBar.find((x) => x.id === c.skill); if (b) { b.key = null; game.touch('skills'); } }
        setKey(c.id, c.code, c.slot, v);
        ui.controlMsg = `${CONTROL[c.id].name} is now on ${keyName(c.code)}.${v === 'both' ? ' Both actions are on it: they happen together.' : ''}`;
      }
      drawPanel(); return;
    }
    if ((v = t('data-controls-reset')) != null) { resetKeys(v || undefined); ui.clash = null; ui.controlMsg = v ? 'The keys on this tab are back to how they started.' : 'Every key is back to how it started.'; drawPanel(); return; }
    if ((v = t('data-mouse')) != null) { settings.mouse = v; saveSettings(); world?.setMouseMode(v); drawPanel(); return; }
    if ((v = t('data-view')) != null) { settings.view = v; saveSettings(); world?.setView(v); drawPanel(); return; }
    if ((v = t('data-ui-size')) != null) { settings.uiSize = v === 'auto' ? undefined : v; saveSettings(); fitScreen(); drawPanel(); return; }
    if ((v = t('data-graphics')) != null) { settings.graphics = v; saveSettings(); settings.graphicsNow = world?.setGraphics(v); drawPanel(); return; }
    if ((v = t('data-camera')) != null) { settings.camera = v; saveSettings(); world?.setCameraMode(v); drawPanel(); return; }
    if ((v = t('data-feel-invert')) != null) { settings.feel = { ...FEEL_DEFAULT, ...settings.feel, invertY: v === 'on' }; saveSettings(); world?.setFeel(settings.feel); drawPanel(); return; }
    if ((v = t('data-feel-flag')) != null) { const on = e.target.closest('[data-flag-on]').getAttribute('data-flag-on') === '1'; settings.feel = { ...FEEL_DEFAULT, ...settings.feel, [v]: on }; saveSettings(); world?.setFeel(settings.feel); drawPanel(); return; }
    if ((v = t('data-feel-pick')) != null) { settings.feel = { ...FEEL_DEFAULT, ...settings.feel, [v]: t('data-pick') }; saveSettings(); world?.setFeel(settings.feel); drawPanel(); return; }
    if (t('data-feel-reset') != null) { settings.feel = { ...FEEL_DEFAULT, ...Object.fromEntries(HUD_FLAGS.map((k) => [k, settings.feel?.[k] !== false])) }; saveSettings(); world?.setFeel(settings.feel); drawPanel(); return; }
    if (e.target.closest('[data-tutorial-replay]')) { closePanel(); runTutorial(true); return; }
    if (e.target.closest('[data-prayer-setup]')) { closePanel(); prayer?.openSetup(); return; }
    if ((v = t('data-awaken-rings')) != null) { settings.awakenRings = v; saveSettings(); world?.setAwakenRings(v); drawPanel(); return; }
    if ((v = t('data-cam-follow')) != null) { settings.camFollow = v; saveSettings(); world?.setCameraFollow(v); drawPanel(); return; }
    if ((v = t('data-marks')) != null) { settings.marks = v; saveSettings(); world?.setMarkBeams?.(markLights()); drawPanel(); return; }
    if ((v = t('data-coords')) != null) { settings.coords = v; saveSettings(); coordsHud?.show(v !== 'off'); drawPanel(); return; }
    // the skill buttons at the bottom of the screen, all shown or all hidden (the keys work either way)
    if ((v = t('data-skillbar')) != null) { settings.skillBar = v; saveSettings(); skillBar.classList.toggle('bar-off', v === 'off'); ui.skillMsg = v === 'off' ? 'Skill bar hidden. Every skill still works with its key.' : 'Skill bar shown.'; drawPanel(); return; }
    if ((v = t('data-sound')) != null) { settings.sound = v; saveSettings(); world?.setSound(v); drawPanel(); return; }
    if ((v = t('data-status-page')) != null) { ui.statusPage = v; if (v === 'titles') loadFirsts(); drawPanel(); return; }
    if ((v = t('data-wear-title')) != null) { game.wearTitle(v, true); drawPanel(); return; }
    if ((v = t('data-unwear-title')) != null) { game.wearTitle(v, false); drawPanel(); return; }
    if ((v = t('data-life')) != null) { ui.lifeOpen = ui.lifeOpen === v ? null : v; drawPanel(); return; }
    if ((v = t('data-add')) != null) { ui.pending[v] = (ui.pending[v] || 0) + 1; drawPanel(); return; }
    if ((v = t('data-party-invites')) != null) {
      const before = character.partyInvites;
      character.partyInvites = v; drawPanel();
      api.setPartyInvites(v).catch((err) => { character.partyInvites = before; drawPanel(); showArea(err.message); });
      return;
    }
    if ((v = t('data-share-location')) != null) {
      const before = character.shareLocation;
      character.shareLocation = v; drawPanel();
      api.setShareLocation(v).catch((err) => { character.shareLocation = before; drawPanel(); showArea(err.message); });
      return;
    }
    if ((v = t('data-privacy')) != null) {
      const before = character.privacy;
      character.privacy = v; drawPanel();
      api.setPrivacy(v).catch((err) => { character.privacy = before; drawPanel(); showArea(err.message); });
      return;
    }
    if (t('data-confirm-points') != null) { game.spendPoints(ui.pending); ui.pending = {}; drawPanel(); return; }
    if (t('data-reset-points') != null) { ui.pending = {}; drawPanel(); return; }
    // a plan fills the placed points as a preview: nothing is spent until Confirm
    if ((v = t('data-spread')) != null) { ui.pending = spreadPoints(character, character.unspentPoints, v); drawPanel(); return; }
    if ((v = t('data-equip')) != null) { game.equip(v); return; }
    if ((v = t('data-use')) != null) { useFood(v); if (!game.entry(v)) ui.selected = null; drawPanel(); return; }
    if ((v = t('data-gadget')) != null) { if (GADGETS[game.entry(v)?.id]?.kind !== 'reboot') closePanel(); useGadget(v); return; }
    if ((v = t('data-reboot-wake')) != null) { wakeFriend(v); return; }
    if ((v = t('data-drop')) != null) { dropFromBag(v, 1); return; }
    if ((v = t('data-drop-all')) != null) { if (v.startsWith('gear:')) dropStack(v.slice(5)); else dropFromBag(v, Infinity); return; }
    if ((v = t('data-craft')) != null) { game.craft(game.recipes.find((r) => r.makes === v)); return; }
    if ((v = t('data-item')) != null) { ui.selected = ui.selected === v ? null : v; drawPanel(); return; }
    // at a Living Legend's workshop (legendui.js): a piece judged, an art learned, a mark stamped
    // at the Core Surgeon's (surgeonui.js): choose an element, then fit it (the server checks and takes the price)
    if ((v = t('data-surgeon-pick')) != null) { ui.surgeonS = { pick: v }; drawPanel(); return; }
    if ((v = t('data-surgeon-fit')) != null) {
      ui.surgeonS = { pick: v, busy: true }; drawPanel();
      (async () => {
        await game.saveNow?.();
        const r = await api.buyCore(v).catch((e) => ({ error: e.message }));
        if (r?.ok) {
          Object.assign(game.character, { boughtCore: r.boughtCore, coins: r.coins, inventory: r.inventory });
          game.touch?.('coins'); game.touch?.('bag');
          ui.surgeonS = { message: `${r.replaced ? `The ${r.replaced} core comes out and is gone. ` : ''}The Surgeon fits the ${v} core beside your own. ${v} Element Arts and skills are open to you now.` };
          drawHud();
        } else ui.surgeonS = { pick: v, bad: true, message: r?.error || 'The Surgeon could not do it.' };
        drawPanel();
      })();
      return;
    }
    if ((v = t('data-legend-judge')) != null && ui.legend) { ui.legendS = { judged: { key: v, text: judgeText(ui.legend, game.entry(v)) } }; drawPanel(); return; }
    if ((v = t('data-legend-learn')) != null && ui.legend) {
      const r = game.learnArt(ui.legend.id, v);
      ui.legendS = r === 'ok' ? { message: `${ui.legend.name} turns your piece over in the light, and nods. You learned ${ui.legend.art.name}.` } : { bad: true, message: r === 'trial' ? 'That piece is not good enough to show.' : r === 'known' ? 'You already know this art.' : 'Only Blacksmiths can learn this.' };
      drawPanel(); return;
    }
    if ((v = t('data-legend-mark')) != null && ui.legend) {
      const r = game.markPiece(ui.legend.id, v);
      ui.legendS = r === 'ok' ? { message: `${ui.legend.name} stamps the mark into the metal, just below the guard.` } : { bad: true, message: r === 'coins' ? 'Not enough coins.' : 'That piece cannot take a mark.' };
      drawHud(); drawPanel(); return;
    }
    if ((v = t('data-mint')) != null) {
      const made = game.mint(v);
      ui.smithMsg = made ? `The Blacksmith strikes your ${ITEMS[v].name} into ${moneyWords(made)}.` : 'You have none of that ore.';
      drawHud(); drawPanel(); return;
    }
    // in the tavern a drink is ordered: paid at the counter, made by the keeper, brought by the waiter
    if ((v = t('data-buy')) != null && overlay.dataset.panel === 'market' && ui.market === 'tavern' && ITEMS[v]?.kind === 'food' && world?.indoors()?.kind === 'tavern') {
      const r = game.order(v, ui.market);
      if (r === 'ok') {
        const name = ITEMS[v].name;
        world.tavernOrder(() => { game.serve(v); world?.say(`The waiter brings your ${name}. Refreshing!`, 'exp'); drawHud(); });
        ui.shopMsg = `Ordered: ${name}. Take a seat and the waiter will bring it to you.`;
      } else ui.shopMsg = SHOP_SAYS[r];
      drawPanel(); return;
    }
    if ((v = t('data-buy')) != null) { buyFrom(v, overlay.dataset.panel === 'market' ? ui.market : null); drawPanel(); return; }
    if ((v = t('data-sell')) != null || (v = t('data-sell-all')) != null) {
      const all = t('data-sell-all') != null, mkt = overlay.dataset.panel === 'market' ? ui.market : null;
      // (several pieces of the same plain gear are sold together from one row: 'gear:<item id>')
      const gear = all && v.startsWith('gear:') ? v.slice(5) : null;
      const n = gear ? game.plainGear(gear).length : all ? game.entry(v)?.n : 1;
      const got = gear ? game.sellAllOf(gear, mkt) : game.sell(v, n, mkt);
      ui.shopMsg = got ? `Sold ${all ? `${n} ` : ''}for ${moneyWords(got)}.` : '';
      if (got) world?.say(`+${money(got)}`, 'exp');
      // a Businessman's trade: a big sale, or a deal at a market stall in the dark
      if (got && character.cls === 'businessman') {
        if (got >= 2000) deed('big_sale');
        if (overlay.dataset.panel === 'market' && realmTime().night) deed('night_trade');
      }
      drawPanel(); return;
    }
    if (t('data-form') != null) {
      if (game.changeForm() === 'ok') {
        const pw = racePower(character.race);
        showArea(`You take your ${character.form} form.${pw ? ` ${pw.name} ${character.form === 'humanoid' ? 'sleeps until you take monster form again' : 'is yours again'}.` : ''}`);
      }
      drawPanel(); return;
    }
    if ((v = t('data-pick')) != null) {
      if (ui.pick.includes(v)) ui.pick = ui.pick.filter((k) => k !== v);
      else ui.pick = [...ui.pick, v].slice(-2);
      ui.smithMsg = ''; drawPanel(); return;
    }
    if (t('data-merge') != null) {
      // remember the two pieces for the work scene before they're merged
      const pieces = ui.pick.map((k) => game.entry(k)).map((e) => e && { item: ITEMS[e.id], plus: e.plus || 0 });
      const out = game.mergePreview(...ui.pick);
      const r = game.merge(...ui.pick);
      ui.smithMsg = r === 'new' ? `Merged into a new piece: the ${ITEMS[out.id].name}${out.plus ? ` +${out.plus}` : ''}!` : SMITH_SAYS[r];
      if (r === 'ok' || r === 'evolved' || r === 'new') {
        if (out.plus >= 9) deed('merge_ascend'); else if (out.plus >= 6) deed('merge_awaken');
        ui.pick = [ui.pick[0]];
        playWork('smith', character, game.worn(), { pieces, result: { item: ITEMS[out.id], plus: out.plus }, doneText: ui.smithMsg }, drawPanel);
      }
      drawPanel(); return;
    }
    if ((v = t('data-forge')) != null) {
      // the materials go on the anvil, then the hammer work decides how good the piece is
      const at = ui.forgeAt, r = game.forgeBegin(v, t('data-ore') || null, at);
      ui.smithMsg = r === 'ok' ? '' : FORGE_SAYS[r];
      const now = r === 'ok' && game.forgingNow();
      if (r === 'ok') playForge({ item: ITEMS[v], level: character.level, need: game.forgeNeed(v, at), eye: game.artEye(v), ore: now.ore, metal: now.ore, hammer: now.hammer, str: now.str,
        nameOk: (t) => game.weaponName(t), canInlay: game.canInlay, start: (body) => api.forgeStart(body), finish: (run, steps, local) => api.forgeFinish(run, steps, local) }, (made) => {
        const job = game.forgeEnd(made ? made.quality.q : null, made?.w, made || {});
        ui.smithMsg = job ? `Forged: ${made.nm ? `${made.nm}, ` : ''}${qualityName(ITEMS[v].name, made.quality.q)}${job.plus ? ` +${job.plus}` : ''} (score ${made.total} of 100). It is in your bag.` : 'You scrapped the piece. The materials are gone.';
        drawPanel();
      });
      drawPanel(); return;
    }
    if ((v = t('data-smelt')) != null) {
      const scrap = v.startsWith('scrap');
      const n = game.smelt(ui.forgeAt, v.endsWith('all'), scrap);
      ui.smithMsg = n ? `Smelted ${n} Steel Ingot${n > 1 ? 's' : ''}.` : `You need ${scrap ? '4 Scrap Metal' : '2 Iron Ore'} and a bundle of Firewood for each ingot.`;
      drawPanel(); return;
    }
    if (t('data-order-place') != null) {
      const a = orderAsk(), r = game.order(a.design, a.rank, a.level, a.parts, ui.market);
      ui.shopMsg = r === 'ok' ? `The smith forges you ${aAn(`${RANKS[a.rank].name} ${ITEMS[a.design].name}`)} for level ${a.level}. It is in your bag.` : FORGE_SAYS[r];
      drawPanel(); return;
    }
    if ((v = t('data-mend')) != null) {
      const r = game.repair(v, 'public');
      ui.shopMsg = r === 'ok' ? 'Mended, good as it can be.' : r === 'parts' ? 'You need a piece of its own metal and a bundle of Firewood to mend it.' : r === 'coins' ? 'You need more coins to have it mended.' : 'It needs no mending.';
      drawPanel(); return;
    }
    if (t('data-use-forge') != null) { openPanel('smith'); ui.forgeAt = 'public'; drawPanel(); return; }
    if ((v = t('data-coat')) != null) {
      const r = game.coat(game.gearIn('weapon')?.entry.uid, v);
      ui.smithMsg = r === 'ok' ? 'Your weapon is coated.' : r === 'class' ? 'Only a Blacksmith can coat weapons.' : 'Equip a weapon first.';
      drawPanel(); return;
    }
    if ((v = t('data-brew')) != null) {
      const r = game.brew(v);
      ui.potionMsg = BREW_SAYS[r];
      if (r === 'ok') playWork('brew', character, game.worn(), {}, drawPanel);
      drawPanel(); return;
    }
  });

  // If the page closed by itself last time while you were in the world (a phone out of memory),
  // this time the world opens on Battery saver, and says so. Leaving normally clears the mark.
  let closedBySelf = false;
  try { closedBySelf = localStorage.getItem('ar.inWorld') === '1'; localStorage.setItem('ar.inWorld', '1'); } catch { /* private window */ }
  const markInWorld = (on) => { try { if (on) localStorage.setItem('ar.inWorld', '1'); else localStorage.removeItem('ar.inWorld'); } catch { /* private window */ } };
  window.addEventListener('pagehide', () => markInWorld(false));
  document.addEventListener('visibilitychange', () => markInWorld(document.visibilityState !== 'hidden'));
  const safeStart = closedBySelf && settings.graphics !== 'low';
  if (safeStart) setTimeout(() => showArea('The game closed last time, so it is on Battery saver for now (Settings to change it)'), 4000);

  // painted now, behind the loading clouds, so the first look at the map or the bag doesn't stall
  try { warmMap(mapExtra.know); warmIcons([...(character.inventory || []).map((e) => e.id), ...Object.values(character.equipped || {}).map((e) => e?.id).filter(Boolean)]); } catch { /* only a head start */ }
  // a gamepad: its buttons arrive as keys (Settings → Controls, the third box), its sticks go to the world
  const gamepad = createGamepad({
    windowOpen: () => !overlay.classList.contains('hidden') || !!social?.typing,
    choosing: () => !!(ui.bindingControl || ui.binding),
    onPad: (style) => showArea(`${({ ps: 'PlayStation', nintendo: 'Switch' })[style] || 'Xbox'} gamepad ready (Settings → Controls to change its buttons)`),
  });
  world = startWorld($('world'), character, {
    game,
    view: { camera: settings.camera, camFollow: settings.camFollow, awakenRings: settings.awakenRings, feel: settings.feel, mouse: settings.mouse, view: settings.view, graphics: safeStart ? 'low' : settings.graphics, sound: settings.sound },
    // the wheel zooms the camera, unless the player chose it to move along the hotbar (Sensitivity)
    onWheel: (dy) => !!settings.feel?.wheelHotbar && overlay.classList.contains('hidden') && hotbar.wheel(dy),
    onView(v) { settings.view = v; saveSettings(); showArea(v === 'first' ? 'First person view' : 'Third person view'); if (overlay.dataset.panel === 'settings' && !overlay.classList.contains('hidden')) drawPanel(); },
    onArea: (name) => showArea(name),
    onSweep: (list, done) => sweepPlots(list, done),
    onPlot(info) {
      tapPlot(info.ix, info.iz);
      overlay.dataset.panel = 'land';
      drawPanel();
      overlay.classList.remove('hidden');
    },
    // the player pressed Esc while the mouse was captured
    windowOpen: () => !overlay.classList.contains('hidden') || !!social?.typing,
    pad: gamepad,
    // Esc while the mouse turns the camera only lets the mouse go (no window opens)
    onMouseFreed: () => { ui.freedAt = performance.now(); },
    onSaveLocation: (loc) => { character.location = { ...character.location, ...loc }; api.saveLocation(loc).catch(() => {}); },
    onEvent(type, data) {
      // an attack or spell you did: players close by see it (live.js)
      if (type === 'act') { liveRef?.act(data); return; }
      // things on the ground: you picked one up, your animal or monster reached one, a monster dropped one
      if (type === 'pickup') { pickUpDrop(data); return; }
      if (type === 'drop-reach') { api.dropAct({ action: data.eat ? 'eat' : 'grab', id: data.id, at: standing() }).then(() => data.then(true), () => data.then(false)); return; }
      if (type === 'drop-spill') { api.dropAct({ action: 'spill', id: data.id, x: data.x, y: data.y, z: data.z, place: data.place, at: standing() }).then((r) => data.then(r.drop), () => {}); return; }
      tutorial?.saw(type, data);
      journey?.saw(type, data);
      // the Colosseum's board, blows in a duel, sitting in the stands (see arenaui.js)
      if (arena?.onWorldEvent(type, data)) return;
      // the phone took the graphics away for a moment (see world.js): wait, or reload if they don't come back
      if (type === 'graphicsLost') { showArea('Getting the graphics back...'); return; }
      if (type === 'graphicsBack') { showArea('Graphics are back'); return; }
      // Automatic brought the graphics down a step to stop the lag (and this device starts there next time)
      if (type === 'graphicsLowered') { settings.graphicsNow = world?.graphics; showArea(`The game was running slowly, so the graphics are now on ${data} (Settings to change it)`); return; }
      if (type === 'graphicsGone') { markInWorld(false); Promise.resolve(game.saveNow()).finally(() => { api.leaveQuietly(); location.reload(); }); return; }
      if (type === 'carcass') { showCarcass(data); return; }
      if (type === 'plant') { showPlant(data); return; }
      if (type === 'kill') for (const title of game.questKill(data.kind, data.level, data.boss || data.chief)) questReady(title);
      if (type === 'cleared') for (const title of game.questClear(data.what)) questReady(title);
      // a monster felled near the city you keep watch over counts for a City Watch job
      if (type === 'kill' && character.job) {
        const p = world?.position(), city = p && placesWithPositions().find((q) => q.id === character.job.city);
        const r = city && Math.hypot(city.x - p.x, city.z - p.z) < WATCH_REACH ? game.jobKill(data.level, city.id) : false;
        if (r === 'done') showArea(`Your watch is done for today. Collect your wages at the Job Office in ${cityName(city.id)}.`);
      }
      // life skills that grow from what just happened in the world (data/lifeskills.mjs)
      if (type === 'kill') { const w = game.weapon(); game.practise(w?.type === 'bow' ? 'archery' : w?.magic ? 'magic' : 'blade', (10 + (data.level || 0)) * (data.boss || data.chief ? 3 : 1)); }
      if (type === 'hunt') game.practise('hunting', 12 + (data.level || 0));
      if (type === 'tamed') game.practise('taming', 200);
      if (type === 'hatched') game.practise('taming', 60);
      if (type === 'chest' && !data.village) game.practise('exploring', 20);
      // deeds that may open a hidden class, and a Treasure Seeker's luck with chests
      if (type === 'kill' && data.mine) game.tallyKill({ race: data.race, unarmed: data.mine.unarmed, level: data.level, night: data.night });
      if (type === 'tamed' || type === 'hatched') game.tally('tamed');
      if (type === 'chest') { game.tally('chests'); const more = Math.round((data.coins || 0) * ((perkOf(character.cls).chest || 1) - 1)); if (more > 0) { game.gainCoins(more); world?.say(`+${money(more)} (Treasure Seeker)`, 'exp'); } }
      // deeds counted for titles (data/titles.mjs)
      if (type === 'kill') {
        const t = realmTime(), group = killGroup(data.kind);
        game.deed('kill');
        if (group) game.deed(`kill:${group}`);
        if (data.boss) game.deed('boss');
        if (data.chief) game.deed('chief');
        if (t.night) game.deed('night');
        if (!game.weapon()) game.deed('bare');
        if (data.level >= 50 && Math.floor(t.hour) === 0) game.deed('midnight');
      }
      if (type === 'cleared') game.deed(data.what === 'tower' ? 'tower' : 'den');
      if (type === 'hunt') game.deed('hunt');
      if (type === 'chest') game.deed('chest');
      if (type === 'tamed') game.deed('tame');
      if (type === 'kill') {
        const t = realmTime();
        if (data.chief) deed(t.night ? 'village_chief_night' : 'village_chief');
        if (data.boss && data.depth) deed(t.night ? 'cave_boss_night' : 'cave_boss');
        if (data.royal) deed('royal_guard');
        if (data.level >= 50 && Math.floor(t.hour) === 0) deed('midnight_kill');
      }
      if (type === 'chest' && data.village) deed('village_loot');
      if (type === 'kill' && activeMissions().length) {
        const p = world?.position();
        if (p && nearTown(p, GATES_R)) missionStep('gates');
        if (realmTime().night) missionStep('night');
      }
      if (type === 'depths') $('minimap').classList.add('hidden'); // no map underground
      if (type === 'depths' && data.cave.tower) { showArea(`${data.cave.name}: a maze. Find the green Rising Gate to go up${data.cave.tower % 5 === 0 ? ' (dark and sealed until the Floor Boss is beaten)' : ''}. Watch for trap plates, chasms and chests that bite. The red light where you arrived takes you back down to the Lobby.`); return; }
      if (type === 'depths') showArea(`${data.cave.name}: ${data.cave.size === 'great' ? 'a Great Cavern, rare and huge, far deeper than any other, with twice the ore and a much stronger boss' : `${{ small: 'a small', medium: 'a winding', deep: 'a deep' }[data.cave.size]} ${data.cave.dungeon ? 'dungeon in the mountain' : 'cave'}`}. Not every tunnel leads down to the boss: some are false routes that go deep and end in rock. ${world?.holding ? '' : 'Shadow: light a torch ({key:torch}) to see far. '}Mine glowing ore veins, break nests, and find the boss at the bottom.`);
      if (type === 'rift-enter') showArea(`You step through the ${data.cave.name}. A dungeon from another world: beat the boss in its last hall to close the Gate for the whole realm before it breaks. If someone else closes it first, or it breaks, you are thrown back out.`);
      // a Gate's boss is beaten: the server closes the Gate (the first to beat it is named) (data/rifts.mjs)
      if (type === 'rift-boss') { Promise.resolve(game.saveNow()).then(() => api.riftClear(data.id)).then((r) => world?.riftClosed(r, data.id)).catch((e) => showArea(e.message)); return; }
      if (type === 'practice-tip') { showArea(data); return; }
      if (type === 'surface') { ui.atCave = null; drawHud(); $('minimap').classList.remove('hidden'); }
      if (type === 'cave') {
        ui.atCave = data; ui.caveMsg = '';
        drawHud();
        const own = data && (ui.caves || []).find((q) => q.cave === data.id);
        if (data && game.caveCleared(data.id) && !own) showArea(`You beat this cave's boss: you can buy ${data.name} (tap its name under your bars).`);
      }
      // a guardian fell (a great beast, a Keeper of the Hoard, a Warden, a boss, a secret chest): if
      // an artifact still rests with it, it is yours now (see data/artifacts.mjs)
      if (type === 'guard-beaten') {
        const id = artifactOfGuard(data);
        if (id) Promise.resolve(game.saveNow()).then(() => api.artifactClaim(id)).then((r) => {
          if (r.won) { game.bearArtifacts(r.held); showArea(`✦ ${ITEMS[id].name} is yours! There is only one in the whole world, and you bear it now. Look at it in your bag.`); }
          else if (!r.mine) showArea(`${ITEMS[id].name} once rested here, but it is gone: ${r.bearer} bears it now.`);
        }).catch((e) => showArea(e.message));
        return;
      }
      if (type === 'cave-boss') showArea(`You beat the boss of the ${data.name}! Open its chest, and the cave can now be bought up top.`);
      if (type === 'king-slain') {
        showArea(`${data.name}, ${data.title}, has fallen!`);
        api.kingSlain(data.race).then((r) => {
          ui.courts = r.courts;
          showArea(r.crowned ? `You beat the King in a fight and take the crown: you are the ${data.title}!` : `${data.name} has fallen. You take the EXP and loot; the strongest Overlord will take the throne.`);
        }).catch(() => {});
      }
      if (type === 'market' && data === 'real_estate') {
        const p = world?.outdoors();
        ui.estateCity = p && placesWithPositions().filter((q) => q.city).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        ui.estateMsg = ''; ui.estateRing ||= 'common'; ui.estatePick = null;
        loadHomes().then(drawPanel);
        openPanel('estate');
        return; // the office's own window, not a shop (it used to fall through and open a plain shop)
      }
      // the clerk's counter in a city's Job Office
      if (type === 'market' && data === JOB_OFFICE_ID) {
        const p = world?.outdoors();
        ui.jobCity = p && placesWithPositions().filter((q) => q.city).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        ui.jobMsg = '';
        if (ui.jobCity) openPanel('jobs');
        return;
      }
      // the counter of a city's Bank, or a village's Bank Kiosk: the window opens only there
      if ((type === 'market' && data === BANK_ID) || type === 'kiosk') {
        const p = world?.outdoors();
        const city = type === 'kiosk' ? null : p && placesWithPositions().filter((q) => q.city).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        ui.bankCity = bankPlace(type === 'kiosk' ? data : city?.id);
        if (!ui.bankCity) return;
        if (!ui.bankCity.full && ui.bankTab === 'loan') ui.bankTab = 'safe';
        ui.econMsg = ''; ui.econBad = false; ui.bankTab ||= 'safe';
        loadBank().then(loadOil).then(drawPanel);
        openPanel('bank');
        return;
      }
      // the Tower of Ascent (see world/ascent.js): its window, and each floor cleared or climb ended
      if (type === 'ascent') {
        ui.ascent = null; ui.ascentMsg = ''; ui.ascentBad = false;
        openPanel('ascent');
        Promise.resolve(game.saveNow()).catch(() => {}).then(() => api.ascentBoard()).then((r) => { ui.ascent = r; }).catch((e) => { ui.ascentMsg = e.message; ui.ascentBad = true; })
          .then(() => { if (overlay.dataset.panel === 'ascent') drawPanel(); });
        return;
      }
      if (type === 'ascent-cleared') { api.ascentAct({ do: 'clear', floor: data.floor }).catch((e) => console.warn('Tower of Ascent:', e.message)); return; }
      if (type === 'ascent-end') { api.ascentAct({ do: 'end' }).catch(() => {}); return; }
      if (type === 'harbour') { ui.harbour = data; ui.harbourMsg = ''; ui.harbourBad = false; openPanel('harbour'); return; }
      if (type === 'derrick') { ui.well = data; ui.econMsg = ''; ui.econBad = false; openPanel('derrick'); loadOil().then(drawPanel); return; }
      if (type === 'oil-spot') { ui.oilSpot = data; ui.econMsg = ''; ui.econBad = false; openPanel('oilspot'); loadOil().then(drawPanel); return; }
      else if (type === 'market') { ui.market = data; game.setShopSpot(world?.outdoors?.()); openPanel('market'); }
      if (type === 'indoors') {
        $('minimap').classList.add('hidden');
        if (data.kind === 'castle') {
          showArea("The Emperors' Castle: the Head Butler's desk in the Entrance Hall ({key:use_talk}) opens the chambers. The wings on both floors lead to the rooms; the corner map shows the way.");
          loadRooms();
          ui.castleFloor = null;
          castleMini().show(true);
        }
        else if (data.kind === 'rest') showArea('Repair Bay: walk about, or sit on a bench ({key:use_sit}), while you wait. The doors open when your wait is over.');
        else if (data.kind === 'academy') showArea(isChild(character)
          ? (character.child.school === data.shop.school ? `${data.shop.name}: stand on the red mat beside your teacher to train.` : `${data.shop.name}: register at the counter ({key:use_talk}), then train on the red mat beside the teacher.`)
          : `${data.shop.name}: the Academies are for children before their Ceremony.`);
        else showArea(data.kind === 'guild' ? 'Main Guild Hall: the counter ({key:use_talk}) has guild requests; the Recruiters\' desk ({key:use_talk}, far left) is for founding, joining and recruiting; sit at a table ({key:use_sit} by a chair); the stairs lead up to the meeting rooms and the guild rooms.' : `${data.shop.name}: walk up to the counter and press {key:use_talk}. Sit on a chair with {key:use_sit}.`);
        if (data.kind === 'guild') loadRooms();
      }
      if (type === 'outdoors') { $('minimap').classList.remove('hidden'); castleMini().show(false); }
      if (type === 'castle-train') { (ui.train ||= {}).msg = ''; openPanel('castletrain'); }
      if (type === 'crown') openPanel('crown');
      if (type === 'castle') { ui.roomsCastle = true; ui.roomPick = null; ui.roomMsg = ''; loadRooms(); openPanel('rooms'); }
      if (type === 'stand') showStand(data);
      if (type === 'storechest') chestsUi().open(data);
      if (type === 'anvil') {
        // your own anvil: the Blacksmith window, with the workshop pieces to forge too (Blacksmiths only)
        openPanel('smith');
        if (character.cls !== 'blacksmith') return;
        ui.forgeAt = 'own';
        drawPanel();
      }
      if (type === 'castle-denied') showArea(data.day === 'council' ? "Today is a council day: only Emperors and Guild Masters may enter the Emperors' Castle." : "Today is a trade day: only Emperors and the guests they invited may enter the Emperors' Castle.");
      if (type === 'meeting-room') { ui.roomsCastle = data.id.startsWith('castle'); ui.roomPick = data.id; ui.roomMsg = ''; loadRooms(); if (overlay.classList.contains('hidden') || overlay.dataset.panel !== 'rooms') openPanel('rooms'); }
      if (type === 'room-ended') { showArea('Your time in the meeting room is up. You are back in the hallway.'); loadRooms(); }
      // townsfolk: your own parents, other families, and the merchants of the plaza
      if (type === 'npc' && mentors?.onTalk(data)) return;
      if (type === 'npc' && data.kind === 'parent' && data.mine) {
        game.visitParents();
        ui.parentsVisited = !isChild(character);
        openPanel('parents');
        return;
      }
      if (type === 'npc' && data.kind === 'stall') { ui.market = data.market; openPanel('market'); return; }
      // a town near a monster attack talks of nothing else (see world/raids.js)
      const news = type === 'npc' && !(data.kind === 'parent' && data.mine) && data.kind !== 'teacher' && data.kind !== 'child' ? world?.raidTalk(data, String(data.name || '').length) : null;
      if (news) { showArea(`${data.name}: "${news}"`); return; }
      if (type === 'npc') {
        const job = PARENT_JOBS[data.job]?.name;
        const line = data.kind === 'parent'
          ? (data.mine ? (isChild(character) ? `${data.name}, your parent (${job}): "Off to Academy Street with you! Pick the Academy of the class you want, register, and work hard."` : `${data.name}, your parent (${job}): "We are proud of you. Come home safe."`) : `${data.name} (${job}): "Good day to you."`)
          : data.kind === 'teacher' ? `${data.name}, teacher of the ${SCHOOLS[data.school].name}: "${isChild(character) ? (character.child.school === data.school ? 'Stand here with me and practise. Every minute counts, and soon you will learn our techniques.' : 'Is this your school? Choose it at the Academy, then come and train with me.') : 'You have grown well. Come back and teach the little ones some day.'}"`
          : data.kind === 'child' ? `${data.name}: "Want to play? Catch me if you can!"`
          : data.kind === 'shopper' ? `${data.name}: "Busy market today. The cells here are fresh off the charger."`
          : data.kind === 'idler' ? (data.pose === 'lying' ? `${data.name} is fast asleep on an old blanket.` : `${data.name}: "Spare a coin? No? Then mind the mud, friend."`)
          : data.kind === 'businessman' ? `${data.name}, ${data.title}: "Looking for a shop of your own? Come and see me once you are grown."` : `${data.name}, ${data.title}: "The finest goods in the city, for those with coin."`;
        showArea(line);
      }
      if (type === 'academy') { ui.academyMsg = ''; ui.academySchool = data; openPanel('academy'); }
      // Appraisal: the monster in front, then the land underfoot (looked up)
      if (type === 'appraise') {
        ui.appraise = { ...(ui.appraise || {}), monster: data.monster, land: null, message: '' };
        openPanel('appraise');
        const at = world?.position();
        api.landList().then((r) => {
          if (!at) return;
          const ix = Math.floor(at.x / 20), iz = Math.floor(at.z / 20);
          const p = (r.plots || []).find((q) => q.ix === ix && q.iz === iz);
          if (!p) return;
          ui.appraise.land = { ix, iz, owner: p.mine ? 'you' : p.owner, price: plotPrice(ix, iz), pieces: (p.pieces || []).length, built: piecesCost(p.pieces || [], 'other') };
          if (overlay.dataset.panel === 'appraise') drawPanel();
        }).catch(() => {});
      }
      if (type === 'citygate') { ui.cityGate = data; ui.cityGateMsg = ''; if (overlay.classList.contains('hidden') || overlay.dataset.panel !== 'citygate') openPanel('citygate'); }
      if (type === 'gate') { ui.gate = data; ui.gateMsg = ''; if (overlay.classList.contains('hidden') || overlay.dataset.panel !== 'gate') openPanel('gate'); }
      if (type === 'guild') { game.fillQuests(here(), 'guild'); openPanel('guild'); loadBounties(); }
      if (type === 'recruit') { ui.groupMsg = ''; openPanel('groups'); } // the recruiters' desk: founding, joining, recruiting
      if (type === 'caravan') { ui.caravan = data; ui.caravanMsg = ''; openPanel('caravan'); }
      if (type === 'guild-denied') showArea(`The guards at the Main Guild Hall turn you away: only hunters of level ${data.level} or more may enter.`);
      if (type === 'assess') {
        const r = game.assessCard();
        if (r === 'none') showArea('The crystal stays dark. Ask for a Hunter Card at the counter first.');
        else { ui.assessed = r; openPanel('assess'); }
      }
      if (type === 'chest') showArea(`The chest held ${money(data.coins)}, ${data.items.join(', ')}.`);
      if (type === 'portal') drawHud();
      if (type === 'portal' && data) showArea(portalShut(data, castleRights()) ? `${data.name}: private, for the castle's own people. The public portal stands outside the south gate.` : `${data.name}: press {key:portal} (or tap Portal) to travel to another portal on this continent.`);
      if (type === 'wonder' && data) showArea(`${data.name}: ${data.text}`);
      // the Living Legends (data/smiths.mjs): found, and talked to
      if (type === 'legend-found' && data && game.meetLegend(data.id)) showArea(`You found ${data.shop}, the workshop of ${data.name}, a Living Legend of the forge. It is on your map now.`);
      if (type === 'legend' && data) { game.meetLegend(data.id); ui.legend = data; ui.legendS = {}; openPanel('legend'); }
      // the Core Surgeon (data/boughtcore.mjs): found, and talked to
      if (type === 'surgeon-found' && data) showArea(`You found ${data.shop}, the clinic of ${data.name}, the ${data.title}. A second element core can be fitted here.`);
      if (type === 'surgeon') { ui.surgeonS = {}; openPanel('surgeon'); }
      if (type === 'found-isle') {
        const w = wildLand(data), chart = ui.charts[data];
        showArea(chart ? `Land ahead: ${chart.name}, charted by ${chart.by}${chart.owner ? `, the nation of ${chart.owner}` : ''}.`
          : `You sighted an uncharted ${landWord(w)}! No map shows it. Set foot on it and stay alive there for ${Math.ceil(surveyTime(w) / 60)} minutes, and you may chart it.`);
        loadCharts();
      }
      if (type === 'surveyed-isle') showArea(`You know this ${landWord(wildLand(data))} now. Open your map ({key:map}) to name it, then claim it or sell its chart to the Guild (${money(chartReward(wildLand(data)))}). Do neither and it stays your secret.`);
      if (type === 'ambush') showArea(`Ambush! ${data.n} goblins leap out of hiding!`);
      if (type === 'tired') showArea('You are getting very tired. Sleep ({key:sleep}) by a fire or a torch before you collapse.');
      if (type === 'collapsed') showArea('You collapsed from exhaustion! Monsters may find you…');
      if (type === 'defeated') died(data.by, data.cause);
      if (type === 'pet-fell' && overlay.dataset.panel === 'pets' && !overlay.classList.contains('hidden')) drawPanel();
    },
    onKey(e) {
      const act = actionFor(e.code);
      const open = { status: 'status', bag: 'bag', shop: 'shop', smith: 'smith', quests: 'quests', help: 'help', map: 'map', settings: 'settings', controls: 'controls', rankings: 'rankings', skills: 'skills', groups: 'groups', trade: 'trade', pets: 'pets' }[act];
      if (open) openPanel(open);
      if (act === 'builder' && !ui.builder) { if (e.shiftKey && !ui.walk) walkBuild(); else openBuilder(); }
      if (act === 'walkbuild' && !ui.builder && !ui.walk) walkBuild();
      if (act === 'powers') document.querySelector('#game .pw-toggle')?.click();
      if (act === 'radar') document.querySelector('#game .rd:not([hidden]) .rd-disc')?.click();
      if (act === 'portal') { if (overlay.dataset.panel === 'portal' && !overlay.classList.contains('hidden')) closePanel(); else openPortal(); }
      if (overlay.classList.contains('hidden')) {
        const hot = /^hot([1-8])$/.exec(act || '');
        if (hot) { game.pickHot(Number(hot[1]) - 1); hotbar.draw(); }
        if (act === 'hotnext' || act === 'hotprev') { game.pickHot(character.hotPick + (act === 'hotnext' ? 1 : -1)); hotbar.draw(); }
        if (act === 'useitem' && !e.repeat) useHeld();
      }
      if (overlay.classList.contains('hidden')) { const b = character.skillBar.find((x) => x.key === e.code); if (b) trySkill(b.id); else if (act === 'unique') trySkill('unique'); else if (/^cp[1-4]$/.test(act || '')) trySkill(act); else if (act === 'mythic') trySkill('mythic'); else if (act === 'beast') trySkill('beast'); }
      if (act === 'land') toggleLand();
      if (act === 'keyset' && !e.repeat) { const n = useKeySet(); showArea(`Key set ${n + 1} is on`); if (overlay.dataset.panel === 'controls' && !overlay.classList.contains('hidden')) drawPanel(); }
      if (act === 'voicecmd' && !e.repeat) ui.voiceCmd?.toggle();
      if (act === 'view') { e.preventDefault(); if (!e.repeat) world?.toggleView(); }
      if (act === 'chat') { e.preventDefault(); world?.releaseMouse(); social?.focusChat(); }
      // Esc closes the window that is open, and frees the mouse. With the mouse already free and no
      // window open it asks whether to leave the game (so with the mouse caught for the camera, that
      // is the second Esc: the browser takes the first one to let the mouse go)
      if (keyIs(e.code, 'close') && !e.repeat) {
        if (!overlay.classList.contains('hidden')) closePanel();
        else if (!document.pointerLockElement && performance.now() - ui.lockLetGo > 400 && !ui.builder && !ui.walk && !world?.dead && !document.querySelector('.item-pop') && !e.target.closest?.('.item-pop')) openPanel('leave');
      }
    },
  });
  settings.graphicsNow = world.graphics; // what "Automatic" chose for this device
  if (ui.rentals) takeRentals(ui.rentals); else castleAccess(); // the world is here now
  if (ui.groups) { world.setParty(ui.groups.party?.members.map((m) => m.name) || []); world.setRiftGuild(ui.groups.guild?.id); }
  if (ui.nations) takeNations(ui.nations);
  ui.nationTimer ||= setInterval(loadNations, 5 * 60 * 1000); // (wars begin and end, armies grow: keep the world true)
  refreshQuestDots(); world.setMarkBeams?.(markLights()); // a pillar of light over each place you marked on the map, and where your quests send you
  if (/[?&]debug\b/.test(location.search)) { window.__world = world; window.__game = game; window.__revived = revived; } // for tests

  window.addEventListener('pagehide', () => game.saveNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') game.saveNow(); }); // (a phone may close a hidden tab)
  // Friends and chat: search at the top right, chat at the bottom left
  // Trading with a player standing close by: the Trade window, and requests to trade as a small card
  trade?.dispose();
  trade = createTrade({
    game, api, root: $('game'),
    isOpen: () => overlay.dataset.panel === 'trade' && !overlay.classList.contains('hidden'),
    open: () => { if (overlay.dataset.panel !== 'trade' || overlay.classList.contains('hidden')) openPanel('trade'); },
    close: () => { if (overlay.dataset.panel === 'trade' && !overlay.classList.contains('hidden')) closePanel(); },
    // (not while a finger or button is pressed in the window: a button redrawn under it loses the press)
    redraw: () => { if (overlay.dataset.panel === 'trade' && !overlay.classList.contains('hidden') && !overlay.contains(document.activeElement?.tagName === 'INPUT' ? document.activeElement : null)) { if (ui.pressing) ui.redrawAfterPress = true; else drawPanel(); } },
    say: (text) => showArea(text),
    nearby: () => { const me = world?.position(); return me ? (ui.nearPlayers || []).map((p) => ({ name: p.name, dist: Math.hypot(p.x - me.x, p.z - me.z) })).sort((a, b) => a.dist - b.dist) : []; },
  });
  if (!window.arTradeHooked) { window.arTradeHooked = true; window.addEventListener('ar-trade', (e) => trade?.ask(e.detail?.name)); }
  // gifts and pet orders from the realm's keepers, monster attacks on the towns, and great beasts
  // brought back to life: they come with the chat's check every few seconds (no reload needed)
  gifts?.dispose();
  gifts = createGifts({ game, world: () => world, say: (t) => world?.say(t, 'note'), onBag: () => { if (overlay.dataset.panel === 'bag' && !overlay.classList.contains('hidden')) drawPanel(); } });
  let reviveSeen = null, beastRulesAt = null;
  const onWorld = (r) => {
    if (r.deliveries) gifts.take(r.deliveries);
    if (r.monitor) monitorNotice(r.monitor);
    if (r.raids) world?.setRaids(r.raids);
    if (r.worldBosses) world?.setWorldBosses(r.worldBosses);
    if (r.rifts) world?.setRifts(r.rifts, r.riftOwners);
    if (r.revive !== undefined) {
      const at = r.revive?.at || 0;
      if (reviveSeen !== null && at > reviveSeen) world?.reviveBeasts(r.revive.kind);
      reviveSeen = at;
    }
    // the owner's changes to the great beasts (Admin Board): levels, health, strength, names, speed
    if (r.beastRules && r.beastRules.at !== beastRulesAt) {
      beastRulesAt = r.beastRules.at;
      applyBeastRules(r.beastRules.rules);
      world?.retuneBeasts();
    }
  };
  // for the owner and admins who handle reports: each new ban for a bad word shows as a notice
  // (the Admin Board's Monitor tab has what was said)
  let monitorSeen = null;
  const monitorNotice = (list) => {
    const newest = list[0]?.id || 0;
    if (monitorSeen !== null) for (const m of list.filter((x) => x.id > monitorSeen).reverse()) sharedNotices($('game')).say(`Monitor: ${m.name} was banned ${m.ban} for a bad word in ${m.source}. See the Admin Board.`, 'hurt');
    monitorSeen = Math.max(monitorSeen || 0, newest);
  };
  social = createSocial($('game'), { onDone: () => world?.lockMouse(), onWorld });
  // Other players close by: every second or so the game says where you are and draws who is near
  // (every few seconds while nobody is). Your body is sent again whenever it or your gear changes.
  if (!presenceOn) (async () => {
    presenceOn = true;
    const P = await import('./data/presence.mjs');
    let sentSig = '', sentAt = 0, busy = false, revAsked = 0, torchSig = '';
    // live movement: about 10 updates a second between players close by (see live.js), or with the
    // game's own server, one open connection that carries everything 20 times a second
    let live = null, liveAsked = false, ownServer = false;
    const startLiveMoves = async (r) => {
      if (typeof WebSocket === 'undefined') return;
      if (r.server) {
        const { startGameServer } = await import('./live.js');
        ownServer = true;
        live = startGameServer(api.liveToken(), {
          onMove: (m) => world?.moveOther(m),
          onPlayers: (list) => { world?.showOthers(list); ui.nearPlayers = list; },
          onAct: (m) => { if ((m.k !== 'mobhit' && m.k !== 'mobwon') || m.o === r.me) world?.actOther(m); },
          // a move the server refused (further than anyone could go): back where the server has you
          onFix: (m) => world?.putBack(m.x, m.y, m.z),
          onState: (state, why) => { if (state === 'bye' && why) world?.say(why, 'hurt'); },
          onFight: (m) => world?.fightNews(m),
          onAdmin: () => adminTake?.(),
          onWeather: (list) => setOrders(list), // (weather an admin called, for everyone)
          onBoss: (m) => world?.worldBossNews(m.b),
        });
        liveRef = live;
        // fights between players out in the wild go through this connection (data/pvp.mjs)
        world?.setPvp({ hit: (b) => live.hit(b), override: (o) => live.override(o), rollback: () => live.rollback(), hold: (b) => live.hold(b), me: () => live.me });
        let bodyAt = 0, wild = null, warSaid = null;
        setInterval(() => {
          if (!world || document.visibilityState === 'hidden') return;
          const spot = world.presence();
          const ring = arena?.place();
          if (ring) spot.place = ring;
          // (your look is checked for changes once a second: new gear shows to others in a moment)
          if (performance.now() - bodyAt > 1000) {
            bodyAt = performance.now(); live.body(myBody());
            // stepping out past the safe ground (or back in): say so once
            const fight = world.fightingGround;
            if (wild !== null && fight !== wild) showArea(fight ? 'You left the safe ground: out here other players can attack you.' : 'Safe ground: no player can hurt you here.');
            wild = fight;
            document.body.classList.toggle('pvp-ground', fight);
            // the land of a nation at war (data/nations.mjs): say so once on the way in
            const war = fight ? warHere() : null;
            if (war && war !== warSaid) showArea(war);
            warSaid = war;
            document.body.classList.toggle('war-ground', !!war);
          }
          live.update(spot);
          live.hp(character.hp ?? game.stats().hp);
        }, 25);
        return;
      }
      if (!r.live || !r.me) return;
      const { startLive } = await import('./live.js');
      live = startLive(r.live, r.me, (m) => world?.moveOther(m), (state, why) => { if (state === 'refused') console.warn('live movement refused', why); }, (m) => { if (m.k === 'revive') { if (m.to === r.me) revived(m.i); return; } if ((m.k !== 'mobhit' && m.k !== 'mobwon') || m.o === r.me) world?.actOther(m);  },
        () => { if (Date.now() - adminHintAt > 2000) { adminHintAt = Date.now(); adminTake?.(); } });
      liveRef = live;
      setInterval(() => { if (world && document.visibilityState !== 'hidden') live.update(world.presence(), world.othersNear > 0); }, 50);
    };
    const myBody = () => {
      const gear = {};
      for (const [slot, g] of Object.entries(game.worn())) gear[slot] = { id: g.entry?.id || g.id, plus: g.plus || 0, ...(g.entry?.inl ? { inl: g.entry.inl } : {}), ...((l) => (l ? { look: l } : {}))(slot === 'weapon' && g.entry && lookCode(ITEMS[g.entry.id], g.entry)) };
      return { race: character.race, form: character.form, stage: character.stage || 0, look: { ...character.look, ...awakenLook(character) }, age: ageOf(character), gear, ...(character.titlesWorn?.length ? { titles: character.titlesWorn } : {}) };
    };
    // admins: how many are in the world right now; tap it for who and where
    let onlineBtn = null, onlineList = null;
    const showOnline = (n) => {
      if (!onlineBtn) {
        onlineBtn = document.createElement('button');
        onlineBtn.type = 'button'; onlineBtn.id = 'online-now'; onlineBtn.setAttribute('aria-expanded', 'false');
        onlineList = document.createElement('div');
        onlineList.id = 'online-list'; onlineList.hidden = true;
        // beside Find a player and Friends at the top right (it sat on the coordinates under the minimap)
        const top = document.querySelector('#social-top');
        if (top) { top.querySelector('.so-search').prepend(onlineBtn); top.append(onlineList); } else $('game').append(onlineBtn, onlineList);
        onlineBtn.addEventListener('click', async () => {
          onlineList.hidden = !onlineList.hidden;
          onlineBtn.setAttribute('aria-expanded', String(!onlineList.hidden));
          if (onlineList.hidden) return;
          onlineList.innerHTML = '<p>Looking…</p>';
          try {
            const { players } = await api.onlineNow();
            const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
            onlineList.innerHTML = `<h3>In the world now (${players.length})</h3><ul>${players.map((p) => `<li><b>${esc(p.username)}</b>${p.level ? ` <span>Lv ${p.level} ${esc(p.race || '')}</span>` : ''}<small>${esc(p.where)}</small></li>`).join('')}</ul>`;
          } catch (e) { onlineList.innerHTML = `<p>${e.message}</p>`; }
        });
      }
      onlineBtn.innerHTML = `<span class="on-dot"></span>${n} online`;
    };
    const tick = async () => {
      let wait = P.POLL_ALONE_MS;
      if (world && !busy && document.visibilityState !== 'hidden') {
        busy = true;
        try {
          const spot = world.presence();
          // in a Colosseum fight, or watching one: seen there by the fighters and those watching
          const ring = arena?.place();
          if (ring) spot.place = ring;
          if (arena?.watchId()) spot.watch = arena.watchId();
          const body = myBody(), sig = P.bodySig(body);
          // the body goes with the first report, when it changes, and once a minute in case the server forgot it
          if (sig !== sentSig || Date.now() - sentAt > 60000) { spot.body = body; sentSig = sig; sentAt = Date.now(); }
          // the torches you stood in the ground: sent when they change, for players close by to see
          const tsig = JSON.stringify(character.torches || []);
          if (tsig !== torchSig) { spot.torches = character.torches || []; torchSig = tsig; }
          if (!liveAsked) spot.wantLive = true;
          const r = await api.presence(spot);
          // the preview page has nobody else in it (its drops are kept in this browser)
          if (r.preview) { world.showDrops(await api.dropsAround(spot)); return; }
          if (r.drops) world.showDrops(r.drops);
          // the game's owner made a change this game hasn't taken in (asked about once per change)
          if (r.rev > api.adminRevision() && r.rev !== revAsked) { revAsked = r.rev; adminTake?.(); }
          // (on the game's own server, who is near comes through the live connection instead)
          if (!ownServer) { world.showOthers(r.players || []); ui.nearPlayers = r.players || []; }
          if (r.torches) world.showOtherTorches(r.torches);
          if (!liveAsked) { liveAsked = true; startLiveMoves(r); }
          if (ownServer) wait = P.POLL_SERVER_MS;
          else if (r.players?.length) wait = live?.on ? P.POLL_LIVE_MS : P.POLL_MS;
          if (r.online != null) showOnline(r.online);
          arena?.take(r.arena);
          if (arena?.fast()) wait = 600; // a fight on: both HP bars keep up
        } catch (e) { sentSig = ''; torchSig = ''; console.warn('presence', e); } finally { busy = false; }
      }
      setTimeout(tick, wait);
    };
    tick();
  })();
  // The Colosseum: challenges, the summons to a fight, the fight's bars, the board (see arenaui.js)
  arena = createArena({
    root: $('game'), overlay, api, world: () => world, game, me: () => myAccount,
    say: (text, kind) => world?.say(text, kind), showArea,
    openPanel, closePanel, drawPanel, isOpen: () => !overlay.classList.contains('hidden') && overlay.dataset.panel === 'colosseum',
  });
  // Awakening Trials: your shadow to beat, and your Unique Skill and body grow when you do
  awakening = createAwakening({
    root: $('game'), world: () => world, game, say: (text, kind) => world?.say(text, kind), showArea,
    onAwakened() { world?.rebuildAvatar(); drawSkillBar(); },
  });
  // The masters who teach secret techniques after a sparring bout (see mentorui.js)
  mentors = createMentors({ root: $('game'), overlay, world: () => world, game, say: (text, kind) => world?.say(text, kind), showArea, openPanel, closePanel, drawPanel });
  // Voice chat (16+): a mic button under the chat button; voices fade with distance
  ui.voiceChat = voiceChat = createVoice($('game'), { position: () => world?.position(), otherListening: () => !!ui.voiceCmd?.on });
  // The prayer pause: from 10 minutes before each Iqama to 10 after (Maghrib: from 5 minutes before its Athan), the game stops for
  // everyone (no setting turns it off), the mic goes quiet, and then it carries on (see prayer.js)
  playerCountry = () => game.character.country || null;
  prayer ||= createPrayer($('game'), {
    api,
    country: () => playerCountry(),
    say: (t) => world?.say(t, 'note'),
    onPause(on) {
      world?.hold('prayer', on);
      if (!on) return;
      world?.releaseMouse();
      if (voiceChat?.on) voiceChat.stop('Voice chat ended for prayer time.');
    },
  });
  prayer.start();
  // Voice commands: your pet's name and an order, or a skill or spell name, said aloud
  ui.voiceCmd ||= createVoiceCommands($('game'), {
    say: (t, k) => world?.say(t, k),
    heard: (t) => ui.voiceChat?.heard(t), // (voice chat checks what you say for bad words)
    inParty: async () => !!(await api.groupsList())?.party,
    pet: () => world?.petNow() || null,
    petName: (item) => (item && game.character.petNames?.[item]) || null,
    setPetName(item, name) {
      if (!item) return;
      const c = game.character;
      c.petNames = { ...(c.petNames || {}) };
      if (name) c.petNames[item] = name; else delete c.petNames[item];
      game.touch('bag');
    },
    order: (o, what) => world?.petOrder(o, what),
    skills: () => {
      const out = game.knownSkills().filter((id) => SKILLS[id]).map((id) => ({ id, name: SKILLS[id].name }));
      const u = uniqueAbility(character);
      if (u?.name) out.push({ id: 'unique', name: u.name });
      if (game.mythic()?.name) out.push({ id: 'mythic', name: game.mythic().name });
      if (game.beast()) out.push({ id: 'beast', name: game.beast().name });
      return out;
    },
    spells: () => (game.character.spells || []).filter((id) => SPELLS[id]).map((id) => ({ id, name: SPELLS[id].name })),
    useSkill: (id) => trySkill(id),
    castSpell(id) {
      const r = world?.castSpellNamed(id);
      const sp = SPELLS[id], n = sp ? spellName(sp, game.character) : 'That element art';
      const why = { staff: `${n}: hold a staff to use element arts`, off: `${n} is not on your staff. Put it on in the Skills window ({key:skills})`, unknown: `You don't know ${n}`, cooling: `${n} is not ready yet`, sp: `Not enough GP for ${n}` }[r];
      if (why) world.say(why, 'hurt');
    },
    onOpen: () => world?.releaseMouse(),
  });
  if (/[?&]debug\b/.test(location.search)) window.__voice = ui.voiceCmd; // (for tests: __voice.hear('dragon attack'))
  // An admin's powers (fly, can't die, run fast, teleport), given by the owner on the Admin Board.
  // The private preview page belongs to the owner, so there every power is there to switch on.
  api.isPreviewMode().then((preview) => {
    const radar = (preview || (myAccount?.powers || []).includes('radar')) ? createRadar($('game'), { read: () => world?.radar(), onOpen: () => world?.releaseMouse() }) : null;
    ui.isAdmin = preview || !!(myAccount?.powers || []).length;
    ui.shaper = preview || (myAccount?.powers || []).includes('land');
    castleAccess(); // (an admin is let into the castle)
    ui.adminPowers = createPowers($('game'), preview ? POWER_IDS : myAccount?.powers || [], {
      apply(p, down) {
        world?.setPowers(p);
        game.setNoDeath(p.nodeath);
        if (down !== undefined) world?.flyDown(down);
        radar?.show(!!p.radar);
        if (p.reveal !== ui.revealOn) { ui.revealOn = p.reveal; if (overlay.dataset.panel === 'map' && !overlay.classList.contains('hidden')) drawPanel(); }
      },
      say: (text) => world?.say(text, 'note'),
      // "Call the weather": through the game's own server it is for everyone; without one (the
      // preview) it is on this computer only
      weather(kind) {
        if (!world) return;
        if (kind === 'natural') { if (liveRef?.callWeather) liveRef.callWeather({ k: kind }); else setOrders([]); return; }
        const o = world.weatherOrder(kind);
        if (liveRef?.callWeather) liveRef.callWeather({ k: o.k, x: o.x, z: o.z, h: o.h });
        else setOrders([...getOrders().filter((q) => q.until > o.from), o]);
      },
    });
  }).catch(() => {});
  // Everyone's land: posts on owned plots, and levelled ground
  api.landList().then((r) => setLands(r.plots || [], r.zones)).catch(() => {});
  loadCaves();
  setLandBuyer(character.name);
  loadCharts();
  loadHomes();
  // titles from what you found or became outside the deeds (lands, towns, life skills), and firsts
  loadFirsts();
  setInterval(() => { game.checkTitles(); tryFirsts(); }, 5000);
  tellSwaps(game.elementSwaps());
  loadOil();
  setInterval(loadOil, 120000); // derricks' tanks fill, and others put new ones up
  loadBridges();
  setInterval(loadBridges, 180000); // (others build bridges too)
  api.kingsList().then((r) => { takeCourts(r.courts); world.setCourts(r.courts); }).catch(() => {});
  setInterval(() => api.kingsList().then((r) => { takeCourts(r.courts); world?.setCourts(r.courts); }).catch(() => {}), 60000);
  loadCult(); // a cult's offer, a mission, or news that you were stripped
  // Explore quests finish when you reach the place
  game.fillQuests(here());
  setInterval(() => {
    const p = world?.position();
    if (p) for (const title of game.questVisit(p.x, p.z)) questReady(title);
  }, 1500);
  // a new quest is posted on the board every 20 minutes
  setInterval(() => {
    const before = (character.quests || []).length;
    game.fillQuests(here());
    if (character.guildQuests) game.fillQuests(here(), 'guild');
    if ((character.quests || []).length > before) { showArea('A new quest was posted on the board ({key:quests}).'); if (overlay.dataset.panel === 'quests' && !overlay.classList.contains('hidden')) drawPanel(); }
  }, 10000);
  drawSkillBar();
  bindHud($('hud'), drawHud);
  // real time played, for the ID card: counted while the game is open and showing
  setInterval(() => {
    if (document.hidden) return;
    game.addPlayTime(60000);
    // a life runs out at its race's age (see data/life.mjs)
    if (diedOfAge(character)) { world?.oldAge(); return; }
    // childhood: training at the Academy, growing a little, and the Ceremony at 7
    if (!isChild(character)) return;
    // training: inside your own class's Academy, on its mat beside the teacher
    const at = world?.trainingAt();
    if (character.child.school && at === character.child.school) { game.train(60000); if (overlay.dataset.panel === 'academy' && !overlay.classList.contains('hidden')) drawPanel(); }
    else if (at) showArea(character.child.school ? `You are registered at the ${SCHOOLS[character.child.school].academy}. Register here at the counter ({key:use_talk}) to train here instead.` : 'Register at the counter ({key:use_talk}) before you train.');
    world?.rebuildAvatar();
  }, 60000);
  // the Ceremony is held at the shrine in the middle of your city: when you are old enough, go there
  let ceremonyNag = 0;
  setInterval(() => {
    if (!ceremonyDue(character) || overlay.dataset.panel === 'ceremony' && !overlay.classList.contains('hidden')) return;
    if (world?.atShrine()) { if (!ui.ceremonyShown) { ui.ceremonyShown = true; ui.grown = null; openPanel('ceremony'); } return; }
    ui.ceremonyShown = false;
    if (Date.now() - ceremonyNag > 90000) { ceremonyNag = Date.now(); showArea('You are 7! Go to the Beacon in the middle of your city for your Ceremony of Revealing.'); }
  }, 2000);
  // the bridges over the city moats: raised in times of war or attack (set by the realm's keepers)
  const loadCityGates = () => api.cityGates().then((r) => { world?.setCityGates(r.raised); world?.setCeremonies(r.ceremonies || []); }).catch(() => {});
  loadCityGates();
  setInterval(loadCityGates, 60000);
  // a death costs 30 minutes, so warn when HP runs low
  let warnedAt = 0;
  setInterval(() => {
    const max = game.stats().hp, hp = character.hp ?? max;
    if (hp > 0 && hp < max * 0.25 && Date.now() - warnedAt > 60000) { warnedAt = Date.now(); world?.say('Low HP! Heal or run: a death means 30 minutes away', 'hurt'); }
  }, 1000);
  // the minimap in the corner follows you; tap it for the world map
  createMinimap($('minimap'), () => world?.position(), () => openPanel('map'), { plots: () => ui.myPlots || [], pins: marksAbroad, party: () => (settings.marks === 'map' ? NO_MARKS : partyDots), quests: () => questDots, friends: () => friendSpots.list, level: () => character?.level, know: mapExtra.know, rifts: mapExtra.rifts, marching: mapExtra.marching });
  // your coordinates and the way you face, under the minimap (Settings → Coordinates)
  coordsHud?.stop();
  // (made here if the page has none, so an older index.html can't stop the game from starting)
  const coordsEl = $('coords') || $('minimap').insertAdjacentElement('afterend', Object.assign(document.createElement('div'), { id: 'coords', hidden: true }));
  coordsHud = createCoords(coordsEl, () => world?.position(), () => !$('minimap').classList.contains('hidden'));
  coordsHud.show(settings.coords !== 'off');
  // reach a place you marked (within 25 m: a mark put down on the map is only as exact as a tap) and
  // its mark is done: it goes (checked once a second). Only a mark you have been 50 m away from: one
  // put down where you stand stays until you come back.
  clearInterval(markReachTimer);
  const markAway = new Set();
  markReachTimer = setInterval(() => {
    refreshQuestDots();
    const p = world?.position(), list = character?.mapMarks;
    if (!p || !list?.length || $('minimap').classList.contains('hidden')) return;
    for (const m of list) if (Math.hypot(m.x - p.x, m.z - p.z) > 50) markAway.add(m.id);
    const here = list.filter((m) => markAway.has(m.id) && Math.hypot(m.x - p.x, m.z - p.z) < 25);
    if (!here.length) return;
    mapExtra.pins.save(list.filter((m) => !here.includes(m)));
    showArea(`You reached ${here[0].name || 'your mark'}. The mark is cleared.`);
  }, 1000);
  // the compass bar across the top, with a dot for each of your map marks (Settings → Your map marks)
  compassBar?.stop();
  compassBar = createCompassBar($('game'), () => world?.position(), compassMarks, () => settings.marks !== 'map' && !$('minimap').classList.contains('hidden'));
  // a boss's name, level and health at the top of the screen while you are near it
  createBossBar($('game'), () => world?.nearBoss());
  // The tutorial: shown once per account to a newcomer (a child just born, or a brand-new
  // character), after the welcome. It can be skipped, and played again from Settings.
  const who = (myAccount?.username || character.name || '').toLowerCase();
  const tutDoneHere = () => { try { return localStorage.getItem(`ar-tut-done:${who}`) === '1'; } catch { return false; } };
  function runTutorial(fromStart = false) {
    tutorial?.stop();
    const storeKey = `ar-tut-step:${who}`;
    if (fromStart) try { localStorage.removeItem(storeKey); } catch { /* private window */ }
    // the first journey follows the tutorial (played again from Settings, it starts over if it was hidden)
    if (fromStart && character.journey?.off) { game.setJourney({ ...character.journey, off: false }); runJourney(); }
    tutorial = startTutorial($('game'), {
      character, getWorld: () => world, storeKey,
      onEnd() {
        tutorial = null;
        try { localStorage.setItem(`ar-tut-done:${who}`, '1'); } catch { /* private window */ }
        if (myAccount && !myAccount.tutorialDone) { myAccount.tutorialDone = true; api.setTutorialDone().catch(() => {}); }
      },
    });
  }
  const newcomer = !!character.child || (character.level <= 1 && !character.exp);
  ui.tutorialDue = newcomer && !myAccount?.tutorialDone && !tutDoneHere();
  // a newcomer's first journey (kept on the character, so it carries on after a reload)
  function runJourney() {
    journey?.stop();
    journey = startJourney($('game'), { character, game, getWorld: () => world, paused: () => !!tutorial?.running });
  }
  if (ui.tutorialDue && !character.journey) game.setJourney({ seen: [], off: false });
  runJourney();
  openPanel('welcome');
  // back before a death's wait is over: lying at the shrine, with the countdown again
  if (downFor(character, realmNow()) > 0) deathScreen.resume(character.downCause === 'player' && character.downBy ? `You were slain by <b>${esc(character.downBy)}</b>.` : 'You are resting at the Beacon after your death.', character.downUntil, realmNow);
  // the loading clouds stay up until the world has caught up (see world.settle)
  return world.settle?.(14000, (key, frac) => loading.step(key, frac)) || Promise.resolve();
}

// The region name fades in at the top of the screen when you enter a new area
let areaTimer = null;
// The pop-up an item opens (see bag.js itemInfoHtml). `onClick(e, close)` handles its buttons.
// A hunted animal's body: drag it to a Butcher, cut it up here, or set it as bait over a snare
// (keys: E or 1 drags, 2 cuts, 3 baits)
function showCarcass(d) {
  world?.releaseMouse?.();
  const pop = showItemPop(`<div class="item-pop-box" role="dialog" aria-label="Hunted creature">
      <button type="button" class="sw-close" data-pop-close aria-label="Close">×</button>
      <h3>${esc(d.name)}${d.sizeWord ? ` <span class="bag-hint">· ${esc(d.sizeWord)}</span>` : ''}</h3>
      ${d.meat && d.full ? `<p class="bag-hint">About ${d.full} ${esc(d.meatName || 'cells')} in this wreck. A Salvager keeps them all.${d.tool ? ` Stripped with your ${esc(d.tool)}, you keep about ${d.share}% (${d.keep < 1 ? 1 : Math.round(d.keep)}).` : ''} Bigger, stronger animals give more; a better blade wastes less.</p>` : ''}
      <p class="bag-hint">${d.meat ? 'Take it whole to a Salvager on a farm (he strips it and recharges the cells for a small fee), or strip it here and recharge the cells over a fire.' : 'It carries no cell worth taking, but its hide and fangs can be sold.'}</p>
      <div class="pop-actions">
        <button type="button" class="gold-button small" data-carcass="drag">Drag it${pickKey(1)}</button>
        <button type="button" class="gold-button small" data-carcass="cut"${d.blade ? '' : ' title="You need a Salvage Knife, or a sword, dagger or axe in your hand"'}>Strip it${pickKey(2)}${d.blade ? '' : ': needs a blade'}</button>
        ${d.baited ? '' : `<button type="button" class="gold-button small" data-carcass="bait"${d.snare ? '' : ' title="You need a Hunter\'s Snare Trap"'}>Set it as bait${pickKey(3)}${d.snare ? '' : ': needs a Snare Trap'}</button>`}
        ${d.canStuff && !d.trophy && !d.baited ? `<button type="button" class="gold-button small" data-carcass="stuff">Trophy${pickKey(4)}</button>` : ''}
      </div>
      <p class="bag-hint">${d.baited ? 'Your snare is set under it. Stay back and wait for a bigger creature to come for the bait.' : 'As bait, with a Hunter\'s Snare Trap under it, the hum of its cell draws a bigger hunter (an Emberbrush, jackal, lynx, Ashfang or bear, by the land), and the snare holds it fast.'}</p>
    </div>`, (e, close) => {
    const act = e.target.closest('[data-carcass]')?.dataset.carcass;
    if (!act) return;
    close(); window.removeEventListener('keydown', keys, true);
    carcassAct(act);
  });
  function carcassAct(act) {
    if (act === 'drag') world?.dragCarcass(); else if (act === 'bait') world?.baitCarcass(); else if (act === 'stuff') showTaxidermy(d); else world?.cutCarcass();
  }
  function keys(e) {
    if (!document.body.contains(pop)) { window.removeEventListener('keydown', keys, true); return; }
    // (the Use key, or the body's own Use key, picks the first: drag it)
    const n = pickNumber(e.code) || (!e.repeat && (keyIs(e.code, 'interact') || keyIs(e.code, 'use_body')) ? 1 : 0);
    const act = n === 1 ? 'drag' : n === 2 ? 'cut' : n === 3 && !d.baited ? 'bait' : n === 4 && d.canStuff && !d.trophy && !d.baited ? 'stuff' : null;
    if (!act) return;
    e.preventDefault(); e.stopPropagation();
    pop.remove(); window.removeEventListener('keydown', keys, true);
    carcassAct(act);
  }
  setTimeout(() => window.addEventListener('keydown', keys, true), 50);
}
// Trophies: keep the head, the head and paws (or hooves, or feet), or the whole body (keys 1 to 3)
function showTaxidermy(d) {
  world?.releaseMouse?.();
  const L = d.limbs, opts = [
    ['head', 'Head only', 1, 'Mounted on a plaque. The wreck stays, to strip for cells and hide.'],
    ['paws', `Head and ${L}`, 2, `Mounted together. The wreck stays, to strip (a little less hide).`],
    ['full', 'Full body', 3, 'The whole frame, set on a stand. Nothing is left to strip.'],
  ];
  const pop = showItemPop(`<div class="item-pop-box" role="dialog" aria-label="Trophy">
      <button type="button" class="sw-close" data-pop-close aria-label="Close">×</button>
      <h3>Trophy: ${esc(d.name)}</h3>
      <p class="bag-hint">You have ${d.kits} Trophy Kit${d.kits === 1 ? '' : 's'}. You also need a blade in hand or a Salvage Knife. The trophy goes in your bag as furniture for a home, or to sell.</p>
      <div class="pop-actions" style="flex-direction:column;align-items:stretch">
        ${opts.map(([how, label, kits, about], i) => `<button type="button" class="gold-button small" data-stuff="${how}"${d.kits < kits ? ` title="Needs ${kits} kits"` : ''}>${label}${pickKey(i + 1)} · ${kits} kit${kits > 1 ? 's' : ''}</button><p class="bag-hint" style="margin:2px 0 8px">${about}</p>`).join('')}
      </div>
    </div>`, (e, close) => {
    const how = e.target.closest('[data-stuff]')?.dataset.stuff;
    if (!how) return;
    close(); window.removeEventListener('keydown', keys, true);
    world?.stuffCarcass(how);
  });
  function keys(e) {
    if (!document.body.contains(pop)) { window.removeEventListener('keydown', keys, true); return; }
    const how = [null, 'head', 'paws', 'full'][pickNumber(e.code)];
    if (!how) return;
    e.preventDefault(); e.stopPropagation();
    pop.remove(); window.removeEventListener('keydown', keys, true);
    world?.stuffCarcass(how);
  }
  setTimeout(() => window.addEventListener('keydown', keys, true), 50);
}
// Which seeds to plant in this bed (when you carry more than one kind); the choice keys (1 to 9 at
// first, Controls → Pop-up choices) pick one too
function showPlant(d) {
  world?.releaseMouse?.();
  const pop = showItemPop(`<div class="item-pop-box" role="dialog" aria-label="Plant seeds">
      <button type="button" class="sw-close" data-pop-close aria-label="Close">×</button>
      <h3>🌱 What will you plant?</h3>
      <p class="bag-hint">One packet plants the whole bed. It grows even while you are away.</p>
      <div class="pop-actions">${d.seeds.map((q, i) => `<button type="button" class="gold-button small" data-plant-seed="${q.id}">${esc(q.crop)} <small>${pickKey(i + 1)} · ${q.mins} min</small></button>`).join('')}</div>
    </div>`, (e, close) => {
    const id = e.target.closest('[data-plant-seed]')?.dataset.plantSeed;
    if (!id) return;
    close(); window.removeEventListener('keydown', keys, true);
    world?.plantSeed(id);
  });
  function keys(e) {
    if (!document.body.contains(pop)) { window.removeEventListener('keydown', keys, true); return; }
    const n = pickNumber(e.code);
    const q = n && d.seeds[n - 1];
    if (!q) return;
    e.preventDefault(); e.stopPropagation();
    pop.remove(); window.removeEventListener('keydown', keys, true);
    world?.plantSeed(q.id);
  }
  setTimeout(() => window.addEventListener('keydown', keys, true), 50);
}
// the choice keys on a pop-up card (Controls → Pop-up choices): which choice a key is (1-9, 0 for
// none), and " (key)" to show on a choice's button
const pickNumber = (code) => Number(/^pick(\d)$/.exec(actionFor(code, { ctx: 'card' }) || '')?.[1] || 0);
const pickKey = (n) => (codeFor(`pick${n}`) ? ` (${esc(keyName(codeFor(`pick${n}`)))})` : '');

function showItemPop(html, onClick = null) {
  let pop = document.getElementById('item-pop');
  if (!pop) {
    pop = document.createElement('div');
    pop.id = 'item-pop';
    pop.className = 'item-pop';
    document.body.appendChild(pop);
    pop.addEventListener('click', (e) => {
      if (e.target === pop || e.target.closest('[data-pop-close]')) { pop.remove(); return; }
      pop.onPick?.(e, () => pop.remove());
    });
    pop.addEventListener('keydown', (e) => { if (closeKey(e)) pop.remove(); });
  }
  pop.innerHTML = html;
  pop.onPick = onClick;
  fillIcons(pop);
  pop.querySelector('[data-pop-close]')?.focus();
  return pop;
}

// The gold banner is for place names. Whole sentences ("Your teacher taught you ...") go to the message
// stack instead, so a second one can't wipe the first off the screen before you have read it.
function showArea(name) {
  name = withKeys(name);
  if (name.length > 40) { sharedNotices($('game')).say(name, 'area'); return; }
  const el = $('area');
  el.textContent = name;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(areaTimer);
  areaTimer = setTimeout(() => el.classList.remove('show'), 5000);
}

function wireForm(formId, action, after = (result) => steps.next(result)) {
  const form = $(formId);
  const error = form.querySelector('.error');
  const button = form.querySelector('button[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    button.disabled = true;
    try {
      const result = await action(Object.fromEntries(new FormData(form)));
      form.reset();
      form.querySelectorAll('.reveal[aria-pressed="true"]').forEach((b) => b.click());
      await after(result);
    } catch (err) {
      error.textContent = err.message;
      // the account is on another of the game's servers: a link straight to it
      if (err.goTo) { const a = document.createElement('a'); a.href = err.goTo; a.textContent = ' Go to that server'; a.className = 'link-inline'; error.append(a); }
    } finally {
      button.disabled = false;
    }
  });
}

// Eye buttons show or hide the password while typing
document.querySelectorAll('.reveal').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const input = btn.previousElementSibling;
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.setAttribute('aria-pressed', String(!showing));
    btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });
});

// the country picker on the sign-up form, with its flag beside it
$('signup-country').innerHTML = countryOptions('');
wireCountryPicker($('signup-country'), $('signup-flag'));
// Signing up starts with the server (see serverpick.js): once one is chosen the form opens for it
const picker = serverPicker({
  panel: $('servers'), load: api.servers, wanted: new URLSearchParams(location.search).get('server') || '',
  wantedGender: ['male', 'female'].find((g) => g === new URLSearchParams(location.search).get('gender')) || '',
  onPick(s) { $('signup-server').textContent = picker.line(s); show('signup'); },
});
const chooseServer = async () => { show('servers'); await picker.refresh(); };
$('signup-btn').addEventListener('click', chooseServer);
$('signup-server-change').addEventListener('click', chooseServer);
wireForm('signup-form', ({ confirm, terms, ...fields }) => {
  if (fields.password !== confirm) throw new Error('The two passwords don\'t match.');
  if (terms === undefined) throw new Error('Please tick the box to accept the game\'s policies to make an account.');
  if (!picker.chosen() || !picker.gender()) throw new Error('Please choose your server first.');
  return api.signUp({ ...fields, terms: TERMS_VERSION, server: picker.chosen().code, gender: picker.gender() });
});
// the game's policies, opened by their names on the sign-up form and the accept screen
document.addEventListener('click', (e) => { const b = e.target.closest('[data-terms]'); if (b) { e.preventDefault(); openTerms(b.dataset.terms); } });
// the first visit: what the game keeps on the device (on the title screen only). Loaded on its own,
// so the game still opens if a browser's blocker refuses it (Brave and ad-blockers refuse files named
// like cookie notices; one did, and the whole game stayed black).
import('./devicenote.js').then((m) => m.deviceNote(() => openTerms('cookies'), $('ui'))).catch(() => {});
wireForm('signin-form', api.signIn);
wireForm('forgot-form', ({ login }) => api.forgotPassword(login), (f) => steps.askReset(f));

