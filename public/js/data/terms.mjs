// The game's legal pages: the Terms of Service, the Privacy Policy, the Refund Policy and the Cookie
// Policy. Every player accepts all four with one tick box before playing: at sign-up, and again on
// their next visit whenever TERMS_VERSION goes up (raise it whenever a rule here changes in a way
// players must agree to). Each policy's name opens it to read (termsview.js in the game, the
// #/legal pages on the website). Shared by the game, the website and the server.
import { MIN_AGE, GORE_AGE, VOICE_AGE } from './birthdate.mjs';

export const TERMS_VERSION = 2;
export const TERMS_DATE = '1 December 2026';

// Who runs the game. Fill these in with the owner's real details (never invented): until then the
// pages say "the owner of Corecrown" and point to the Support page.
export const OWNER = {
  name: 'Mohammad Abdulla Abdulqader Alhajri', // the owner's full legal name, or the registered company's name
  licence: '', // the trade licence or company registration number, if a company
  address: 'Al Mizhar 1, Dubai, United Arab Emirates', // a business or postal address (the city and country at least)
  email: 'Mohammed.daily09@gmail.com', // the email for support, privacy and legal questions
};
const who = () => OWNER.name || 'the owner of Corecrown';
const reach = () => `${OWNER.email ? `email ${OWNER.email}, or ` : ''}write to the Support Team on the Support page of the game's website (in the game, the Report button reaches them too)`;
// the owner's details as lines (the website footer and the "Who we are" sections)
export function ownerLines() {
  return [
    `Corecrown is run by ${who()}${OWNER.licence ? ` (licence ${OWNER.licence})` : ''}.`,
    OWNER.address ? `Address: ${OWNER.address}.` : null,
    OWNER.email ? `Email: ${OWNER.email}.` : 'Contact: the Support page on the game\'s website.',
  ].filter(Boolean);
}

// [heading, [paragraph, ...]]; a paragraph starting with "• " is a point in a list
export const TERMS = [
  ['1. Who we are and these terms', [
    `Corecrown ("the game") is an online adventure game run by ${who()} ("we", "us"). These Terms of Service, together with our Privacy Policy, Refund Policy and Cookie Policy, are the agreement between you and us. By making an account or playing, you agree to all four. If you do not agree, please do not play.`,
    'If you are under 18, read these terms with a parent or guardian. They must agree to them for you, and they are responsible for how you use the game.',
    `Questions, appeals and requests: ${reach()}.`,
  ]],
  ['2. Age rules', [
    `• You must be ${MIN_AGE} or older to play. Accounts of players under ${MIN_AGE} are blocked.`,
    `• Every being in the game is a Construct (a machine with skin, run by a Heart Gem), not a living creature. Players under ${GORE_AGE} see no torn skin, spilt oil or cut-off limbs. Fallen creatures simply fall.`,
    `• Voice chat is for players ${VOICE_AGE} and over.`,
    '• Your birth date must be your real one. You cannot change it later. An account made with a false birth date may be closed.',
  ]],
  ['3. Your account', [
    '• Keep your password to yourself. You are responsible for everything done on your account. We recommend turning on 2-step sign-in.',
    '• Do not share, sell, buy or lend accounts, characters, items or coins for real money or anything outside the game.',
    '• Your username must not contain bad words, hate, or the name of a real person you are pretending to be.',
    '• You need a real, working email: made-up addresses, throwaway email services and domains that can\'t receive mail are refused (no code is sent to check it). It lets you get your account back, and carries 2-step sign-in codes if you turn them on.',
    '• You can delete your account yourself at any time (see section 13).',
  ]],
  ['4. How to behave', [
    'The realm is shared by players of many ages, countries and faiths. Treat everyone with respect.',
    '• No bad words, swearing or insults, in any language, in the chat or in voice chat.',
    '• No bullying, harassment, threats, hate speech, or mocking anyone\'s religion, race, country or family.',
    '• No sexual talk or content of any kind, and never ask anyone for photos, meetings or personal details.',
    '• Never share your own or anyone else\'s real name, address, phone number, school or passwords.',
    '• No pretending to be the game\'s owner, an admin or the Support Team.',
    '• No spam, advertising, links to other sites, or scams (including fake trades).',
  ]],
  ['5. Automatic bans for bad words', [
    'Every chat message, and while your mic is on, everything you say in voice chat, is checked for bad words in many languages. Mild words are only hidden with ####. A strong bad word (swearing, insults, slurs, sexual words or threats) is a strike, and you are banned straight away:',
    '• 1st strike: banned 1 day. 2nd strike: 3 days. 3rd strike: 7 days. 4th strike: 30 days. 5th strike: banned for good.',
    '• A strike stops counting one year after it was given.',
    '• The game\'s owner is told about every strike and can read what was said. If a strike was a mistake, the owner can pardon it, which lifts the ban.',
  ]],
  ['6. Fair play', [
    '• No cheating: no hacks, bots, scripts, macros that play for you, modified game files, or tools that read or change the game\'s data.',
    '• No using bugs or glitches to gain coins, items, levels or an advantage. If you find one, report it, do not use it.',
    '• No attacking, overloading or trying to break into the game\'s servers, or other players\' accounts.',
    'Breaking these rules can lead to a ban of any length, removal of what was gained, or closing the account, decided by the game\'s owner.',
  ]],
  ['7. Bans, mutes and appeals', [
    'The game\'s owner and the admins the owner appoints may warn, mute, ban or close accounts that break these rules. A banned player is shown the reason and how long the ban lasts. If you think a ban was a mistake, tell the Support Team; the owner will look at it.',
  ]],
  ['8. The game world and its items', [
    '• Coins, items, land, houses, pets and everything else in the game are part of the game. They have no real-money value and are not your property: you may use them in the game while your account is in good standing.',
    '• To keep the game fair and working, we may change, balance, move or reset things in the game, including characters, items and prices.',
    '• The game has no music, no alcohol or other haram goods, and no gambling.',
  ]],
  ['9. Buying the game and paying in it', [
    'Corecrown is a paid game: you buy it to play, and some extras can be bought in the game with real money.',
    '• The full price, including any tax, is shown before you pay. There are no hidden fees and no charges you did not choose.',
    '• Nothing sold is random: no loot boxes, prize draws or gambling of any kind.',
    '• Nothing sold makes a character stronger than players who do not pay.',
    '• Nothing renews by itself unless you clearly chose a subscription, and every subscription can be cancelled in two clicks.',
    '• Players under 18 need a parent\'s or guardian\'s permission to pay.',
    '• What you buy is a licence to use it in the game on your account; like everything else in the game it has no cash value, cannot be sold or traded for money, and goes if the account is deleted.',
    '• Refunds follow the Refund Policy.',
  ]],
  ['10. What you write', [
    'You are responsible for what you write and say in the game and on its website (chat, names, signs, notes, profile, support messages). By posting it you allow the game to show it to the players it is meant for. We may hide or remove anything that breaks these rules.',
  ]],
  ['11. Our game and its content', [
    'The game, its world, art, names, text and code belong to us, apart from the parts made by others that we use under their licences (listed in the Cookie Policy\'s last section, "Parts made by others"). You may play it and share screenshots and videos of your own play. Do not copy, sell, re-upload or change the game or its files.',
  ]],
  ['12. The game as it is', [
    'The game is still being built. It may change, stop for updates, lose progress through a fault, or be down at times, and updates may be required to keep playing. We work to keep it safe and running, but we provide it as it is, without promises, and are not responsible for losses caused by downtime, bugs or other players, as far as the law allows.',
  ]],
  ['13. Ending your account', [
    'You may stop playing at any time. You can delete your account yourself: in the game under Options, Settings, "Delete my account", or on the website under Profile. Deleting removes your account, character and everything they own straight away, and it cannot be undone. A parent or guardian can also ask the Support Team to delete their child\'s account.',
    'We may close an account that seriously or repeatedly breaks these terms.',
  ]],
  ['14. Changes to these terms', [
    'When these terms or the other policies change, you are asked to read and accept them again before you play. The date at the top shows the latest version.',
  ]],
  ['15. Law', [
    'These terms follow the laws of the United Arab Emirates. Nothing here takes away rights that the law of your own country gives you, including your rights as a consumer.',
  ]],
];

export const PRIVACY = [
  ['1. Who looks after your data', [
    `${who()} runs Corecrown and is responsible for the personal data it keeps (the "data controller"). For any question about your data, or to use any of your rights below, ${reach()}.`,
  ]],
  ['2. What the game keeps about you', [
    'We ask only for what the game needs to work.',
    '• Your account: username, email, password (only in a scrambled form that nobody can read back, not even us), birth date, the country you chose, the server you chose, and when you accepted these policies.',
    '• Your character and progress: level, items, coins, land, friends, settings, keys, and where you are in the world.',
    '• What you write: chat messages (the general chat keeps only the newest 300; private chats are kept for the two players in them), messages to the Support Team, player reports, map notes, and what you put on your website profile (including a picture, if you add one).',
    '• Strikes: when a bad word is found, what was said and the ban it gave, for the owner to check.',
    '• Signing in: a sign-in token kept in your browser, and the codes we email you (each runs out within minutes).',
    '• Payments: what you bought and when. Card details are handled by the payment service and never reach us.',
    '• Technical records: the server that runs the game keeps short records of requests (including your IP address and browser type) for a short time, to keep the game safe and fix faults.',
  ]],
  ['3. Voice', [
    `• Voice chat (${VOICE_AGE} and over) goes through LiveKit, a voice service. We do not record it.`,
    '• While your mic is on in voice chat, your browser\'s own speech recognition (made by your browser\'s maker, such as Google for Chrome or Apple for Safari) turns what you say into text. Only that text comes to the game\'s server, which checks it for bad words and keeps nothing, unless it found a strong bad word (then it is kept as a strike).',
    '• Voice commands use the same speech recognition. What you say for a command is never shown to other players.',
    '• Your mic is only used after you allow it in your browser, and you can turn it off at any time.',
  ]],
  ['4. Prayer times', [
    'The game pauses for the five prayers at your local times. To know them it uses either a city you choose or, only if you allow it in your browser, your device\'s location rounded to about 1 km. That location stays on your device. Only a rougher spot (about 10 km) is sent through our server to the Aladhan prayer-time service to get the day\'s times, without your name or account.',
  ]],
  ['5. Why we keep it', [
    '• To run the game for you and save your progress (needed to give you the game you signed up for).',
    '• To take payments, deliver what you bought, handle refunds, and keep the records tax law requires.',
    '• To keep accounts safe (email codes, 2-step sign-in), apply the age rules, keep the chat clean and enforce the Terms (our legitimate interest in a safe game, and our duty to protect young players).',
    '• To send the emails you need (confirming your email, sign-in codes, password changes) and the Colosseum notices, which you can turn off at any time.',
    '• Voice chat, voice commands and device location are used only if you choose to turn them on (your consent, which you can take back at any time).',
    'We never sell your data, show no adverts, do not track you across other sites, and do not use your data to build advertising profiles.',
  ]],
  ['6. Who else handles it', [
    'Only services that run the game for us, each bound to use the data only for that:',
    '• Vercel (runs the game\'s server and website).',
    '• Supabase (the database).',
    '• Resend (sends the game\'s emails).',
    '• LiveKit (voice chat, only when you use it).',
    '• Aladhan (prayer times, given only a rough spot, as above).',
    '• A payment service, once buying opens (it handles your card or payment details; we see only what was bought).',
    '• Your browser\'s speech recognition (only when you use voice).',
    'Some of these services work from other countries, including the United States and the European Union. When your data goes abroad, we use services that protect it to the standard the law requires. We may also share data when the law requires it, or to protect players from serious harm.',
  ]],
  ['7. Who can see what', [
    '• Other players see your username, character and what you write in the chat. Your Status, location on the map and party invites follow the privacy choices in your Status window.',
    '• Nobody else sees your email, birth date or password.',
    '• The game\'s owner and the admins the owner appoints can see accounts and chat to keep the game safe.',
  ]],
  ['8. How long it is kept', [
    'Your account and character are kept while your account exists. When you delete your account, its data is removed straight away from the live game, and from backups within 30 days. Lines you wrote in the general chat roll away as newer ones come in. Strike records are kept for up to two years, or until the account is deleted. Records of payments are kept for as long as tax law requires (in the UAE, at least five years), even after an account is deleted. The server\'s technical records are kept only for a short time.',
  ]],
  ['9. Children', [
    `Nobody under ${MIN_AGE} can play: the birth date given at sign-up is checked. We ask only for what the game needs. Young players see no blood or wounds, cannot use voice chat until ${VOICE_AGE}, and are protected by the chat rules. A parent or guardian can ask the Support Team to see or delete their child's account.`,
  ]],
  ['10. Your rights', [
    'Wherever you live, you can ask us:',
    '• to show you what we keep about you, and give you a copy you can take elsewhere;',
    '• to correct it (your birth date can only be corrected by the game\'s owner);',
    '• to delete it (you can also delete your account yourself, see the Terms, section 13);',
    '• to stop or limit using it, and to take back any consent you gave.',
    'We answer within one month. If you are not happy with our answer, you can complain to the data protection authority of your country.',
  ]],
  ['11. Keeping it safe', [
    'Passwords are scrambled with a strong one-way method, 2-step sign-in is available, connections are encrypted, and the database cannot be read from outside the game\'s own server. If a breach ever puts your data at risk, we will tell you and the authorities as the law requires.',
  ]],
  ['12. Changes', [
    'When this policy changes in a way that matters, you are asked to read and accept it again before you play.',
  ]],
];

export const REFUNDS = [
  ['1. What this covers', [
    'This policy covers everything you pay real money for in Corecrown: buying the game itself, and extras bought in the game. Coins, items and everything else earned by playing have no real-money value and are never exchanged for money.',
    'If you bought the game or an extra through another store (such as an app store or a console store), that store handles the payment and its own refund rules apply as well; we will help you where we can.',
  ]],
  ['2. Before you pay', [
    '• The full price, including any tax, is shown before you pay. No hidden fees.',
    '• Nothing sold is random, and nothing sold makes a character stronger than players who do not pay.',
    '• Players under 18 need a parent\'s or guardian\'s permission to pay.',
  ]],
  ['3. Buying the game', [
    '• If the game does not work on your device and our Support Team cannot fix it, you get a full refund.',
    '• Within 14 days of buying, if you have played for less than 2 hours, you can ask for a full refund for any reason.',
  ]],
  ['4. Extras bought in the game', [
    '• You were charged by mistake, charged twice, or did not get what you paid for: always refunded in full.',
    '• Within 14 days of buying, an extra you have not yet used or opened: refunded in full.',
    '• Digital extras are delivered at once. Before you pay, the shop asks you to agree that delivery starts straight away; once you have used an extra, the 14-day change of mind no longer applies to it.',
  ]],
  ['5. Always', [
    '• Someone paid with your account or card without your permission: tell us straight away and we will refund it and help secure the account.',
    '• A ban for breaking the Terms does not by itself give a refund, but this never takes away a right the law gives you.',
    '• Where the law of your country gives you a stronger right, that right applies.',
  ]],
  ['6. How to ask', [
    `${reach()[0].toUpperCase()}${reach().slice(1)}, with your username, the date and what was bought. We answer within 5 working days, and an accepted refund goes back the way you paid, usually within 14 days.`,
    'Please ask us before disputing a payment with your bank, so we can sort it out quickly.',
  ]],
  ['7. Subscriptions', [
    'If the game ever offers a subscription, it can be cancelled at any time in two clicks, the price and renewal date are shown before you join, and we remind you by email before it renews. Cancelling stops the next payment; the time already paid for stays yours to use.',
  ]],
];

export const COOKIES = [
  ['1. In short', [
    'Corecrown uses no advertising or tracking cookies and no analytics. It keeps only what is needed for the game to work on your device. Because nothing optional is kept, there is nothing to switch off: the notice you see on your first visit only tells you this.',
  ]],
  ['2. What is kept on your device', [
    'The game and its website do not set cookies. They use your browser\'s own storage (called local storage), which works like a cookie and stays on your device:',
    '• Your sign-in token, so you stay signed in (only if you choose "Keep me signed in"; otherwise it is forgotten when you close the browser).',
    '• Your settings: keys, graphics quality, sound, screen layout, map choices, prayer-time city or location, and which tips and notices you have closed.',
    '• That you have seen the notice about this policy.',
    'All of these are needed for the game to work as you set it, so the law does not need your consent for them. None are shared with anyone.',
  ]],
  ['3. Services from others', [
    'The game\'s fonts and pictures are served from our own server. When you use voice chat, your browser connects to LiveKit, which may keep what it needs to carry the call. When you use speech recognition, your browser\'s maker handles it under its own privacy policy.',
  ]],
  ['4. How to clear it', [
    'You can clear this storage at any time in your browser\'s settings (usually "Clear site data" or "Cookies and site data"). You will be signed out and your device settings will go back to normal; your character and progress are kept safe on the server.',
  ]],
  ['5. Parts made by others', [
    'The game is built with parts others made, used under their licences: three.js (MIT licence) for the 3D world, LiveKit (Apache 2.0 licence) for voice, Express, ws and node-postgres (MIT licence) for the server, and the Cinzel, Cinzel Decorative, Oswald and Alegreya fonts (SIL Open Font Licence). The game\'s own art, models and trailer are made for the game; it uses no stock photos.',
  ]],
];

// The four policies, in the order they are shown and linked
export const DOCS = [
  { id: 'terms', title: 'Terms of Service', sections: TERMS },
  { id: 'privacy', title: 'Privacy Policy', sections: PRIVACY },
  { id: 'refunds', title: 'Refund Policy', sections: REFUNDS },
  { id: 'cookies', title: 'Cookie Policy', sections: COOKIES },
];
export const docOf = (id) => DOCS.find((d) => d.id === id) || DOCS[0];

import { esc } from '../esc.mjs';
// one policy as HTML (for the game's reading window)
export function docHtml(id) {
  const doc = docOf(id);
  let html = `<h3 id="doc-${doc.id}">${esc(doc.title)}</h3><p class="terms-date">Version ${TERMS_VERSION}, ${esc(TERMS_DATE)}</p>`;
  for (const [h, paras] of doc.sections) {
    html += `<h4>${esc(h)}</h4>`;
    let open = false;
    for (const p of paras) {
      const point = p.startsWith('• ');
      if (point && !open) { html += '<ul>'; open = true; }
      if (!point && open) { html += '</ul>'; open = false; }
      html += point ? `<li>${esc(p.slice(2))}</li>` : `<p>${esc(p)}</p>`;
    }
    if (open) html += '</ul>';
  }
  return html;
}
