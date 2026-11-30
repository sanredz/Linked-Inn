import { MILESTONES, RAIDS, tierOf } from './bosses.js?v=20261130120000';
import { titleOf } from '../draft/paths.js?v=20261130120000';
import { BONUS, choiceOf, makeParty, partyBonuses, stacks } from './roles.js?v=20261130120000';
import { bossHealth, enrageTime, explain, fight } from './engine.js?v=20261130120000';
import { boonById } from './boons.js?v=20261130120000';
import { RaidScene } from './scene.js?v=20261130120000';
import { resultHtml } from '../pvp/arena.js?v=20261130120000';
import { CLASS_COLOR } from '../draft/core.js?v=20261130120000';
import { bindName, heroName, nameField, nameOk } from '../pvp/name.js?v=20261130120000';
import { goalsHtml, loadWar } from '../gates.js?v=20261123145643';
import { shouldShow, playOpening } from './aqopen.js?v=20261130120000';
import { makeWorld } from './worldui.js?v=20261130120000';
import { WORLD } from './world.js?v=20261130120000';
import { PIECES, LIGHT, earned } from './attune.js?v=20261130120000';
import { walkout } from './wloot.js?v=20261130120000';
import { consumeDrops, TIERS as CTIERS, CONSUMABLES } from './consumables.js?v=20261130120000';
import { dropsIn, dropBosses, setOpen, known } from './satchel.js?v=20261130120000';
import { LOOT as WLOOT, KEY as WKEY } from './worldloot.js?v=20261130120000';
import { HEROIC, CLASS_NAME, DRAFT_PICKS, FORGE, INGOT, INGOTS, SCEPTER, SHARDS, collect, ROLES, ROLE_NAME, addHero, classesFor, currentBoss, boonOffer, draftOffers, bossAt, effectiveTwist, fightSeed, killed, modsFor, newRun, partyStats, passDraft, receivers, reroll, resolveFight, skipSpoils, specsFor, spoilOffers, starterPicks, take, targetsOf, takeBoon, twistFor, worth } from './run.js?v=20261130120000';

const KEY = 'raidRun', WHO = 'gauntletWho';
const API = location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'http://localhost:8789' : 'https://azeroth-draft.sanredz.workers.dev';
const SLOT_NAME = { head: 'Head', neck: 'Neck', shoulder: 'Shoulders', back: 'Back', chest: 'Chest', wrist: 'Wrists', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet', finger1: 'Ring', finger2: 'Ring', trinket1: 'Trinket', trinket2: 'Trinket', main: 'Main Hand', off: 'Off Hand', ranged: 'Ranged' };
const STAT = { sta: 'Stamina', str: 'Strength', agi: 'Agility', int: 'Intellect', spi: 'Spirit', armor: 'Armor', def: 'Defense', dodge: 'Dodge', parry: 'Parry', block: 'Block', blockValue: 'Block value', heal: 'Healing', sp: 'Spell power', mp5: 'Mana per 5', ap: 'Attack power', rap: 'Ranged AP', fap: 'Feral AP', sfire: 'Fire power', sfrost: 'Frost power', sshadow: 'Shadow power', sarcane: 'Arcane power', snature: 'Nature power', sholy: 'Holy power', rholy: 'Holy res', crit: 'Crit', hit: 'Hit', scrit: 'Spell crit', shit: 'Spell hit', rfire: 'Fire res', rshadow: 'Shadow res', rarcane: 'Arcane res', rfrost: 'Frost res', rnature: 'Nature res' };
const SKILL = { 0: 'Axe', 1: 'Axe', 2: 'Bow', 3: 'Gun', 4: 'Mace', 5: 'Mace', 7: 'Sword', 8: 'Sword', 15: 'Dagger', 18: 'Crossbow' };
const WEAPON = { 0: 'Axe', 1: 'Axe', 2: 'Bow', 3: 'Gun', 4: 'Mace', 5: 'Mace', 6: 'Polearm', 7: 'Sword', 8: 'Sword', 10: 'Staff', 13: 'Fist Weapon', 15: 'Dagger', 16: 'Thrown', 18: 'Crossbow', 19: 'Wand' };
const ARMOR = { 1: 'Cloth', 2: 'Leather', 3: 'Mail', 4: 'Plate', 6: 'Shield', 7: 'Libram', 8: 'Idol', 9: 'Totem' };
const CASTER_BUILD = /^(moon|ele|shadow|shadowd|shock|fire|frost|arcane|afflic|demo|destro)$/;
const PERCENT = new Set(['dodge', 'parry', 'block', 'crit', 'hit', 'scrit', 'shit']);
const ROLE_STATS = { tank: ['def', 'dodge', 'parry', 'block', 'sta', 'armor', 'blockValue', 'str', 'agi'], heal: ['heal', 'mp5', 'int', 'spi', 'scrit', 'sta'], dps: ['ap', 'sp', 'str', 'agi', 'int', 'crit', 'scrit', 'hit', 'shit', 'sta'] };
const VERDICT = [[0, 'Deadly', 'bad'], [.4, 'Close', 'mid'], [.8, 'Comfortable', 'good']];

let dressing = Promise.resolve();
let root, scene, pool, gear, run, PANE, QUALITY, tooltip, viewing = 0, chosenCls = '', chosenSpec = '', board = [], boardRaid = 'mc', boardRow = -1, boardPick = { tank: '', heal: '', dps: '' }, boardFind = '', boardCount = null, boardTicket = 0, findTimer = 0, busy = false, offers = null, shownPick = '', shownRole = -1;
const cache = {};
let chosenPick = '', aims = {}, held = () => ({}), afterRun = () => {}, world = null;
const worldOn = () => !!(world && world.active());
const keptDrops = () => { const base = held(), c = collect([run], base); return { list: c.kept[0], have: c.have }; };
const dress = (step) => { dressing = dressing.then(step).catch(() => {}); return dressing; };

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const save = () => { try { if (run && !run.over) localStorage.setItem(KEY, JSON.stringify(run)); else localStorage.removeItem(KEY); } catch {} };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const who = () => {
  try {
    let id = localStorage.getItem(WHO);
    if (!id) { id = Math.random().toString(36).slice(2, 14); localStorage.setItem(WHO, id); }
    return id;
  } catch { return 'anon'; }
};
const iconOf = (id) => `assets/icons/${pool.items[id][4]}.png`;
const num = (v) => Math.round(v).toLocaleString('en-US');

function team() {
  const key = JSON.stringify([run.raid, run.boons, run.heroes.map((h) => [h.cls, h.build, h.v, h.picks])]);
  if (cache.key !== key) { cache.key = key; cache.heroes = makeParty(pool, run.heroes, 12, partyStats(run), run.raid); }
  return cache.heroes;
}
const built = (i) => team()[i];

function heroLine(i) {
  const h = built(i);
  if (h.role === 'tank') return `<span>Health <b>${num(h.hp)}</b></span><span>Armor <b>${num(h.armor)}</b></span><span>Crit taken <b>${h.critTaken.toFixed(0)}%</b></span><span class="${h.miss + h.dodge + h.parry + h.block >= 102.4 ? 'cap' : 'warn'}">${h.miss + h.dodge + h.parry + h.block >= 102.4 ? 'Uncrushable' : `Crushable (${(h.miss + h.dodge + h.parry + h.block).toFixed(0)}/102)`}</span>`;
  if (h.role === 'heal') return `<span>Health <b>${num(h.hp)}</b></span><span>Mana <b>${num(h.mana)}</b></span><span>Healing <b>${num(h.heal)}</b></span>`;
  return `<span>Health <b>${num(h.hp)}</b></span><span>DPS <b>${num(h.dps)}</b></span>`;
}

function partyHtml() {
  return ROLES.map((role, i) => {
    const h = run.heroes[i], now = (run.step === 'draft' || run.step === 'party') && run.at === i;
    const pips = h ? `<div class="rpips">${Array.from({ length: DRAFT_PICKS }, (_, p) => `<i class="${p < DRAFT_PICKS - h.left ? 'on' : ''}"></i>`).join('')}</div>` : '';
    return `<button class="rhero role-${role} ${now ? 'now' : ''} ${h ? 'set' : ''} ${(h || now) && viewing === i ? 'view' : ''}" ${h || now ? `data-view="${i}"` : 'disabled'}>${h ? `<img src="assets/classes/${h.cls}.png" alt="">` : '<em></em>'}<div><small>${ROLE_NAME[role]}</small><b>${h ? CLASS_NAME[h.cls] : 'Empty'}</b>${h ? `<div class="rline">${heroLine(i)}</div>` : ''}${h && now ? pips : ''}</div></button>`;
  }).join('');
}

function routeHtml() {
  const bosses = RAIDS[run.raid].bosses;
  return `<div class="rroute"><h3>The raid <em>each boss shows its twist when you reach it</em></h3><div class="rpath">${bosses.map((b, n) => `<span class="${n === bosses.length - 1 ? 'last' : ''}" style="--i:${n}"><i>${b.step + 1}</i><small>${esc(b.short || b.name.split(' ')[0])}</small></span>`).join('')}</div></div>`;
}

function bonusHtml() {
  const list = partyBonuses(run.heroes);
  return list.length ? `<div class="rbonus">${list.map((b) => `<span title="${esc(b.text)}"><b>${esc(b.n)}</b> ${esc(b.text)}</span>`).join('')}</div>` : '';
}

function boonsHtml() {
  return run.boons.length ? `<div class="rbonus rboons">${run.boons.map((id) => `<span title="${esc(boonById(id).text)}"><b>${esc(boonById(id).name)}</b></span>`).join('')}</div>` : '';
}

function ladderHtml() {
  const bosses = RAIDS[run.raid].bosses;
  return `<div class="rladder">${bosses.map((b, i) => `<i class="${i < run.boss ? 'won' : i === run.boss && run.step !== 'party' && run.step !== 'draft' ? 'now' : ''} ${b.endless ? 'last' : ''}" title="${esc(b.name)}">${i + 1}</i>`).join('')}</div>`;
}

const label = (k) => (/^sk\d+$/.test(k) ? `${SKILL[k.slice(2)] || 'Weapon'} skill` : STAT[k]);
const plainEquip = /^Equip: (\+\d+ (ranged )?Attack Power\.|Increases damage and healing|Improves your chance to (get a critical strike|hit)|Restores \d+ mana per|Increases healing done|Increased Defense|Increases your chance to (dodge|parry|block)|Increases the block value|Increases damage done by \w+ spells|Increased \w+ \+\d+)/;
const PASSIVES = [[/^Equip: Restores (\d+) health per 5 sec/, 'Health per 5'], [/^Equip: \+(\d+) Attack Power when fighting (\w+)/, 'AP vs $2'], [/^Equip: \+(\d+) Attack Power in Cat, Bear/, 'Feral AP'], [/^Equip: \+(\d+) All Resistances/, 'All resistances'], [/^Equip: Decreases the magical resistances of your spell targets by (\d+)/, 'Spell penetration'], [/^Equip: Gives you a (\d+)% chance to avoid interruption/, 'Interrupt avoidance', '%']];
const passivesOf = (id) => {
  const out = {};
  for (const line of pool.items[id][12]) {
    for (const [rule, name, tail = ''] of PASSIVES) {
      const hit = rule.exec(line);
      if (hit) { const key = name.replace('$2', hit[2]); out[key] = { n: (out[key]?.n || 0) + +hit[1], tail }; }
    }
  }
  return out;
};
const effectsOf = (id) => pool.items[id][12].filter((l) => !plainEquip.test(l) && !PASSIVES.some(([rule]) => rule.test(l)));
const signed = (d, tail = '') => `${d > 0 ? '+' : ''}${Math.abs(d) >= 20 ? Math.round(d) : Math.round(d * 10) / 10}${tail}`;
const keyOf = (o) => `${o.hero}|${o.slot}|${o.id}`;

function slotsFor(o) {
  return targetsOf(pool, run.heroes[o.hero], o.slot, o.id);
}

function aimOf(o) {
  const hero = run.heroes[o.hero], list = slotsFor(o), saved = aims[keyOf(o)];
  if (list.includes(saved)) return saved;
  return list.reduce((a, b) => (worth(pool, hero, hero.picks[b]) < worth(pool, hero, hero.picks[a]) ? b : a));
}

function replaced(hero, to, id) {
  const out = [hero.picks[to]];
  if (to === 'main' && pool.items[id][3] === 17) out.push(hero.picks.off);
  return out.filter(Boolean);
}

function wearing(hero, to, id) {
  const picks = { ...hero.picks, [to]: id };
  if (to === 'main' && pool.items[id][3] === 17) delete picks.off;
  return picks;
}

function statList(hero, to, o) {
  const gone = replaced(hero, to, o.id), it = pool.items[o.id], rows = [], total = {};
  for (const id of gone) for (const [k, v] of Object.entries(pool.items[id][7])) total[k] = (total[k] || 0) + v;
  const wep = (id) => { const w = id && pool.items[id][8]; return w && w.delay ? { dps: (w.min + w.max) / 2 / (w.delay / 1000), speed: w.delay / 1000 } : null; };
  const next = wep(o.id), past = wep(hero.picks[to]), counts = hero.role === 'tank' || (hero.role === 'dps' && !CASTER_BUILD.test(hero.build));
  if (next) {
    const d = next.dps - (past ? past.dps : 0);
    rows.push(['Weapon DPS', past ? signed(d) : next.dps.toFixed(1), counts ? (d > 0 ? 'up' : d < 0 ? 'down' : '') : '']);
    rows.push(['Speed', past && past.speed !== next.speed ? `${past.speed.toFixed(2)} → ${next.speed.toFixed(2)}` : next.speed.toFixed(2), '']);
  }
  const keys = [...new Set([...ROLE_STATS[hero.role], ...Object.keys(it[7]), ...Object.keys(total)])];
  for (const k of keys) {
    const d = (it[7][k] || 0) - (total[k] || 0);
    if (d && label(k)) rows.push([label(k), signed(d, PERCENT.has(k) ? '%' : ''), d > 0 ? 'up' : 'down']);
  }
  const was = {};
  for (const id of gone) for (const [k, v] of Object.entries(passivesOf(id))) was[k] = { n: (was[k]?.n || 0) + v.n, tail: v.tail };
  const now = passivesOf(o.id);
  for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) {
    const d = (now[k]?.n || 0) - (was[k]?.n || 0);
    if (d) rows.push([k, signed(d, (now[k] || was[k]).tail), d > 0 ? 'up' : 'down']);
  }
  return rows;
}

function statRows(hero, to, o) {
  const rows = statList(hero, to, o);
  return rows.length ? `<div class="rrows">${rows.map(([n, v, c]) => `<span><i>${n}</i><b class="${c}">${v}</b></span>`).join('')}</div>` : '';
}

function gainsHtml(hero, to, o) {
  return `<div class="rgain">${statList(hero, to, o).map(([n, v, c]) => `<span class="${c}">${n === 'Speed' ? `${n} ${v}` : `${v} ${n}`}</span>`).join('')}</div>`;
}

function noteHtml(hero, to, o) {
  const { diffs, added } = effectChanges(hero, to, o), plain = (l) => esc(l.replace(/^Equip: /, '')), after = wearing(hero, to, o.id), count = (picks, sid) => Object.values(picks).filter((id) => id && pool.items[id][9] === sid).length, tags = [];
  for (const sid of new Set([...replaced(hero, to, o.id), o.id].map((id) => pool.items[id][9]).filter(Boolean))) {
    const set = pool.sets[sid];
    for (const [need, , text] of (set ? set.b : [])) {
      if (text && count(hero.picks, sid) >= need && count(after, sid) < need) tags.push(`<span class="down">Breaks ${esc(set.n)} (${need})</span>`);
      if (text && count(hero.picks, sid) < need && count(after, sid) >= need) tags.push(`<span class="up">Completes ${esc(set.n)} (${need})</span>`);
    }
  }
  const line = diffs.length ? diffs.map((d) => `<p class="reffect ${d.up ? '' : 'worse'}">${plain(d.text)}</p>`).join('') : added.length ? `<p class="reffect ${hero.role === 'dps' ? '' : 'quiet'}">${plain(added[0])}</p>` : '';
  return line + (tags.length ? `<div class="rtags">${tags.join('')}</div>` : '');
}

function setRows(hero, to, o) {
  const after = wearing(hero, to, o.id), count = (picks, sid) => Object.values(picks).filter((id) => id && pool.items[id][9] === sid).length;
  const ids = new Set([...replaced(hero, to, o.id), o.id].map((id) => pool.items[id][9]).filter(Boolean)), out = [];
  for (const sid of ids) {
    const set = pool.sets[sid], was = count(hero.picks, sid), now = count(after, sid);
    if (!set) continue;
    for (const [need, , text] of set.b) {
      if (text && was < need && now >= need) out.push(`<li class="up">${esc(set.n)} (${need}): ${esc(text)}</li>`);
      if (text && was >= need && now < need) out.push(`<li class="down">Loses ${esc(set.n)} (${need}): ${esc(text)}</li>`);
    }
    if (pool.items[o.id][9] === sid) out.push(`<li class="gold">${esc(set.n)} ${now}/${set.i.length}</li>`);
  }
  return out;
}

function effectChanges(hero, to, o) {
  const shape = (l) => l.replace(/\d+(\.\d+)?/g, '#'), numbers = (l) => (l.match(/\d+(\.\d+)?/g) || []).map(Number), lost = replaced(hero, to, o.id).flatMap(effectsOf), diffs = [], added = [];
  for (const line of effectsOf(o.id)) {
    const at = lost.findIndex((l) => shape(l) === shape(line));
    if (at < 0) { added.push(line); continue; }
    const [old] = lost.splice(at, 1), was = numbers(old), now = numbers(line), moved = now.map((n, i) => n - was[i]);
    if (old === line) continue;
    if (moved.filter(Boolean).length !== 1) { added.push(line); lost.push(old); continue; }
    let n = -1;
    const d = moved.find(Boolean);
    diffs.push({ text: line.replace(/\d+(\.\d+)?/g, (v) => (moved[++n] ? signed(moved[n]) : v)), up: d > 0 });
  }
  return { diffs, added, lost };
}

function effectRows(hero, to, o) {
  const { diffs, added, lost } = effectChanges(hero, to, o), plain = (l) => esc(l.replace(/^Equip: /, ''));
  const out = [...diffs.map((d) => `<li class="${d.up ? 'up' : 'down'}">${plain(d.text)}</li>`), ...added.map((l) => `<li class="up">${plain(l)}</li>`), ...lost.map((l) => `<li class="down">Loses: ${plain(l)}</li>`), ...setRows(hero, to, o)];
  const note = diffs.length + added.length && hero.role !== 'dps' ? `<small class="rnote">Effects are not counted for ${hero.role === 'tank' ? 'tanks' : 'healers'}</small>` : '';
  return out.length ? `<ul class="reffects">${out.join('')}</ul>${note}` : '';
}

function offerHtml(o, withHero) {
  const hero = run.heroes[o.hero], it = pool.items[o.id], to = aimOf(o), list = slotsFor(o), key = keyOf(o), worn = list.map((s) => hero.picks[s]).filter(Boolean);
  const kind = it[5] === 2 ? WEAPON[it[6]] : ARMOR[it[6]], meta = [SLOT_NAME[o.slot], kind].filter(Boolean).join(' · ');
  const name = (s) => { const id = hero.picks[s]; return id ? pool.items[id] : null; };
  const aim = list.length > 1 ? `<div class="raims">${list.map((s) => { const w = name(s); return `<button class="${s === to ? 'on' : ''}" data-aim="${key}|${s}"><small>${SLOT_NAME[s]}${/\d$/.test(s) ? ` ${s.slice(-1)}` : ''}</small><b style="color:${w ? QUALITY[w[1]] : 'inherit'}">${w ? esc(w[0]) : 'Empty'}</b></button>`; }).join('')}</div>` : `<p class="rold">${name(to) ? `Replaces <em style="color:${QUALITY[name(to)[1]]}">${esc(name(to)[0])}</em>` : 'Empty slot'}</p>`;
  const owner = withHero ? `<div class="rforhero"><img src="assets/classes/${hero.cls}.png" alt=""><b>${CLASS_NAME[hero.cls]}</b><span>${ROLE_NAME[hero.role]}</span></div>` : '';
  return `<div class="roffer ${withHero ? `rfor role-${hero.role}` : ''}" data-look="${key}">${owner}<button class="rlook"><span class="rico" data-item="${o.id}" data-vs="${worn.join(',')}"><img src="${iconOf(o.id)}" alt=""></span><span class="rtxt"><b style="color:${QUALITY[it[1]]}">${esc(it[0])}</b><small>${meta}</small></span></button>${gainsHtml(hero, to, o)}${noteHtml(hero, to, o)}<div class="rfoot">${aim}<button class="gmini rtake" data-take="${key}|${to}">Take</button></div>${withHero ? givesHtml(o, key) : ''}</div>`;
}

function givesHtml(o, key) {
  const can = receivers(pool, run, o), others = run.heroes.map((h, i) => i).filter((i) => i !== o.hero);
  return `<div class="rgive">${others.map((i) => { const h = run.heroes[i], ok = can.includes(i); return `<button data-give="${key}|${i}" ${ok ? '' : `disabled title="${CLASS_NAME[h.cls]} can't use this"`}><img src="assets/classes/${h.cls}.png" alt="">Give to ${ROLE_NAME[h.role]}</button>`; }).join('')}</div>`;
}

function previewPicks() {
  const role = ROLES[run.at], cls = chosenCls || classesFor(role)[0];
  return starterPicks(pool, role, cls, chosenSpec || specsFor(role, cls)[0].id);
}

function dollHtml() {
  const hero = run && (run.heroes[viewing] || (run.step === 'party' ? { picks: previewPicks() } : null));
  if (!hero) return '';
  const art = (s) => (s.startsWith('finger') ? 'finger' : s.startsWith('trinket') ? 'trinket' : s);
  return PANE.map(([s, left, top]) => {
    const id = hero.picks[s], dead = s === 'shirt' || s === 'tabard';
    return `<button class="ps${id ? ' on' : ''}${dead ? ' dead' : ''}" data-item="${id || ''}" style="left:calc(var(--u)*${left});top:calc(var(--u)*${top});background-image:url(assets/draft/ui/${art(s)}.png)${id ? `;--q:${QUALITY[pool.items[id][1]]}` : ''}" tabindex="-1">${id ? `<img src="${iconOf(id)}" alt="">` : ''}</button>`;
  }).join('');
}

function compare(o) {
  document.getElementById('tip').hidden = true;
  const hero = run.heroes[o.hero], worn = slotsFor(o).filter((s) => hero.picks[s]), box = document.createElement('div');
  box.className = 'gmodal';
  box.innerHTML = `<div class="gmodalbox rcompare"><h2>${CLASS_NAME[hero.cls]}: ${SLOT_NAME[o.slot]}</h2><div class="rscroll"><div class="rfull">${statRows(hero, aimOf(o), o)}${effectRows(hero, aimOf(o), o)}</div><div class="rsides ${worn.length > 1 ? 'three' : ''}"><div><h4>New</h4><div class="gtt">${tooltip(o.id, hero.picks)}</div></div>${worn.length ? worn.map((s) => `<div><h4>${worn.length > 1 ? SLOT_NAME[s] : 'Wearing'}</h4><div class="gtt">${tooltip(hero.picks[s], hero.picks)}</div></div>`).join('') : '<div><h4>Wearing</h4><p>Nothing in this slot.</p></div>'}</div></div><div class="rbuttons"><button class="gbtn" data-yes="1">Take this</button><button class="gmini" data-no="1">Back</button></div></div>`;
  document.body.append(box);
  box.querySelector('[data-no]').onclick = () => box.remove();
  box.onclick = (e) => { if (e.target === box) box.remove(); };
  box.querySelector('[data-yes]').onclick = () => { box.remove(); chooseItem({ ...o, to: aimOf(o) }); };
}

const hintOf = (m) => (SHARDS.includes(m.id) ? `One of three Scepter Shards. Find all three, then deal ${num(FORGE[SCEPTER].score)} damage to Ossirian to forge the Scepter of the Shifting Sands.` : m.id === INGOT ? `Needed to forge Sulfuras, Hand of Ragnaros. Collect ${INGOTS} of them and the Eye of Sulfuras.` : FORGE[17182].needs.includes(m.id) ? `Needed to forge Sulfuras, Hand of Ragnaros, along with ${INGOTS} Sulfuron Ingots. Once you have it, deal ${num(FORGE[17182].score)} damage to Ragnaros.` : FORGE[19019].needs.includes(m.id) ? `Needed to forge Thunderfury. Find both Bindings, then deal ${num(FORGE[19019].score)} damage to Ragnaros.` : '');
const mountHtml = (m, tag = 'Dropped this run') => { const hint = hintOf(m); return `<div class="rmount" ${hint ? `tabindex="0" data-hint="${esc(hint)}"` : ''}><img src="assets/icons/${m.icon}.png" alt=""><span><small>${tag}</small><b>${esc(m.name)}</b></span></div>`; };

const forgedOf = (id) => { const a = world && world.attune(id); return !!(a && a.forged); };
const unsealed = () => ['kazzak', 'dream'].some((id) => { const a = world && world.attune(id); return !!(a && a.forged); });
const consDrops = (only) => (unsealed() ? consumeDrops(run.raid, killed(run), run.seed).filter((d) => only === undefined || d.boss === only) : []);
const consumeHtml = (list) => list.map((c) => `<div class="rmount rcons" style="--q:${CTIERS[c.tier].color}" tabindex="0" data-hint="${esc(`${c.line}. Drink it before a World Boss fight; one per hero.`)}"><img src="assets/icons/${c.icon}.png" alt=""><span><small>${CTIERS[c.tier].name} consumable · ${esc(RAIDS[run.raid].bosses[c.boss].name)} dropped</small><b>${esc(c.name)}</b></span></div>`).join('');

const attuneHtml = () => {
  const a = run.attune;
  if (!a) return '';
  const p = PIECES.find((x) => x.raid === run.raid), l = LIGHT.find((x) => x.raid === run.raid);
  const piece = a.piece ? `<div class="rmount rattune" tabindex="0" data-hint="${esc(`${p.text} One of three dark pieces. Something beyond the Dark Portal is waiting for them.`)}"><img src="assets/icons/${p.icon}.png" alt=""><span><small>Quest item · ${esc(p.from)} dropped</small><b>${esc(p.name)}</b></span></div>` : '';
  const light = a.light ? `<div class="rmount rattune light" tabindex="0" data-hint="Three Paladins reached ${esc(l.place)}. One of the six seals is broken."><img src="assets/icons/${l.icon}.png" alt=""><span><small>Seal broken</small><b>${esc(l.name)}</b></span></div>` : '';
  return piece + light;
};

const TEST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /^(life-preview|azeroth-preview)\./.test(location.hostname) || new URLSearchParams(location.search).has('early');
const heroicText = (id) => {
  const r = RAIDS[id] || {}, h = r.heroic || HEROIC, n = 2 + (r.bonusSpoils || 0);
  return `${Math.round((h.damage - 1) * 100)}% harder hits, ${Math.round((h.health - 1) * 100)}% more health. Pick ${n} spoils instead of ${n - 1}, with better item levels.`;
};
const UPCOMING = [['aq20', "Ruins of Ahn'Qiraj"]];
let war = null;
const opened = (id) => !!(war && war.raid === id && war.open);
const LIVE = () => ['mc', 'zg', ...UPCOMING.map(([id]) => id).filter(opened)], SOON = () => UPCOMING.filter(([id]) => !opened(id));
const PLAYABLE = () => [...LIVE(), ...(TEST || (war && war.early) ? SOON().map(([id]) => id) : [])];
loadWar().then((w) => { war = w; warDone = true; if (root && !run) render(); maybeOpening(); });
let openingShown = false, warDone = false;
function chestDemo() {
  const kind = TEST ? new URLSearchParams(location.search).get('chest') : null;
  if (kind === null) return;
  const at = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 }[kind];
  const drops = at === undefined ? [] : [{ ...WLOOT[at] }];
  const go = () => walkout({ drops, keyed: kind === 'key' ? 1 : 0, from: 'Lord Kazzak', title: 'Lord Kazzak', loot: WLOOT, have: { [WLOOT[0].id]: 1 }, owned: 1, full: kind === 'key' ? 1 : 0, key: WKEY, keys: 1, complete: 0 }).then(() => { const b = document.createElement('button'); b.className = 'rchestagain'; b.textContent = 'Play it again'; b.onclick = () => { b.remove(); go(); }; document.body.append(b); });
  setTimeout(go, 600);
}

function sealDemo() {
  const kind = TEST ? new URLSearchParams(location.search).get('seals') : null;
  const cdrop = TEST ? new URLSearchParams(location.search).get('cdrop') : null;
  if (kind !== 'drop' && kind !== 'light' && !cdrop) return;
  const real = run;
  run = { raid: 'mc', attune: { piece: kind === 'drop' ? 1 : 0, light: kind === 'light' ? 1 : 0 } };
  const extra = cdrop ? consumeHtml([{ ...CONSUMABLES.find((c) => c.raid === 'mc' && c.tier === cdrop) || CONSUMABLES[0], boss: 9 }]) : attuneHtml();
  run = real;
  const box = document.createElement('div');
  box.className = 'rsealdemo';
  box.innerHTML = `<div class="banner3d result win">${resultHtml({ title: num(kind === 'drop' ? 84213 : 61870), stats: [['Final Stand', 'Damage to Ragnaros'], [kind === 'drop' ? 96 : 71, 'Seconds survived']], extra, action: 'See your run' })}</div>`;
  document.body.append(box);
  box.querySelector('[data-next]').onclick = () => box.remove();
}

function gongFirst() {
  openingShown = true;
  if (!document.querySelector('link[href$="aqopen.css"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="raid/aqopen.css?v=20261130120000">');
  playOpening(war, { onEnter: () => begin('aq20') });
}

function maybeOpening() {
  const forced = new URLSearchParams(location.search).has('aqopen');
  if (openingShown || !root || !warDone || !forced) return;
  openingShown = true;
  if (!document.querySelector('link[href$="aqopen.css"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="raid/aqopen.css?v=20261130120000">');
  setTimeout(() => playOpening(war || { goals: [] }, { onEnter: () => { const b = root && root.querySelector('[data-act="begin"][data-raid="aq20"]'); if (b) b.click(); } }), 500);
}

const foldOf = (k, def) => { try { const v = localStorage.getItem(`fold:${k}`); return v === null ? def : v === '1'; } catch { return def; } };
if (!window.foldWired) {
  window.foldWired = 1;
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-fold]');
    if (!b) return;
    e.stopPropagation();
    const box = b.closest('[data-foldbox]');
    if (!box) return;
    const on = box.classList.toggle('folded'), what = b.dataset.what || (b.dataset.fold === 'dream' ? 'the trees' : 'the seals'), label = b.querySelector('span');
    if (label) label.textContent = `${on ? 'Show' : 'Hide'} ${what}`;
    b.setAttribute('aria-expanded', String(!on));
    try { localStorage.setItem(`fold:${b.dataset.fold}`, on ? '1' : '0'); } catch {}
  }, true);
}

function introHtml() {
  const saved = load();
  const open = LIVE().map((id) => `<button class="rraid live ${id}" data-act="begin" data-raid="${id}"><i class="rraidart" style="background-image:url(assets/draft/arena/raid-${id}.jpg)"></i><span class="rraidsay"><b class="rraidname">${RAIDS[id].name}</b><span class="rraidtext">${RAIDS[id].blurb}</span><span class="rraidgo">Begin the raid</span></span></button>`).join('');
  const soon = SOON().map(([id, name]) => `<div class="rraid soon ${id}" aria-disabled="true"><i class="rraidart" style="background-image:url(assets/draft/arena/raid-${id}.jpg)"></i><div class="rraidsay"><h3>${name}</h3>${RAIDS[id] ? `<span class="rraidtext">${RAIDS[id].blurb}</span>` : ''}${war && war.raid === id ? `<div class="rsoon"><small>The gates open when all three are reached</small>${goalsHtml(war.goals)}</div>` : '<p>Coming soon</p>'}${(TEST || (war && war.early)) && RAIDS[id] ? `<button class="gmini rearly" data-act="begin" data-raid="${id}">Play early (test only)</button>` : ''}</div></div>`).join('');
  const bosses = world ? `<div class="wbsection"><h3 class="wbtitle"><span>World Bosses</span><small>One attempt a day · full gear draft · rare collectibles · raid consumables</small></h3>${world.cardHtml()}</div>` : '';
  setOpen({ any: unsealed(), dream: forgedOf('dream') });
  const cf = foldOf('cons', !unsealed());
  const cons = `<div class="rcons ${cf ? 'folded' : ''}" data-foldbox><h3 class="rconshead">Raid consumables<small>${unsealed() ? 'rare drops for World Boss fights' : 'start dropping once you free a world boss'}</small><button type="button" class="wbfold" data-fold="cons" data-what="drops" aria-expanded="${!cf}"><span>${cf ? 'Show drops' : 'Hide drops'}</span><i aria-hidden="true"></i></button></h3><div class="rconsrow">${['mc', 'zg', 'aq20'].map((r) => `<div class="rconsraid"><small>${esc(RAIDS[r].name)}</small><span>${dropsIn(r).map(({ c, at }) => (known(c) ? `<img src="assets/icons/${c.icon}.png" alt="${esc(c.name)}" title="${esc(`${c.name} · ${dropBosses(r, at)} · ${c.line}`)}" style="--q:${CTIERS[c.tier].color}">` : `<span class="rconsq" title="${esc(`Unknown consumable · ${dropBosses(r, at)}`)}">?</span>`)).join('')}</span></div>`).join('')}<button type="button" class="rconsgo" data-act="dreamloot">Where each one drops</button></div></div>`;
  return `<div class="rraids">${open}${soon}</div>${cons}${saved ? '<button class="gresume" data-act="resume">Continue your run</button>' : ''}<ul class="rrules"><li>Draft a tank, a healer and a damage dealer</li><li>Each hero starts in their class Dungeon Set and gets ${DRAFT_PICKS} picks</li><li>Every boss killed drops a choice of new gear</li><li>One wipe ends the run</li></ul>${bosses}`;
}

const artOf = (role, cls) => `assets/game/art-${{ WARRIOR: 'warriorarms', PALADIN: 'priestholy', HUNTER: 'hunterbeastmastery', ROGUE: 'roguecombat', PRIEST: role === 'heal' ? 'priestholy' : 'priestshadow', SHAMAN: 'shamanrestoration', MAGE: 'magefire', WARLOCK: 'magearcane', DRUID: role === 'heal' ? 'druidrestoration' : 'druidferalcombat' }[cls]}.jpg`;

function classHtml() {
  const role = ROLES[run.at], classes = classesFor(role);
  if (!classes.includes(chosenCls)) chosenCls = classes[0];
  const specs = specsFor(role, chosenCls);
  if (!specs.some((s) => s.id === chosenSpec)) chosenSpec = specs.length === 1 ? specs[0].id : '';
  const spec = specs.find((s) => s.id === chosenSpec), key = `${run.at}|${chosenCls}`;
  const fresh = key !== shownPick, enter = run.at !== shownRole, choice = choiceOf(role, chosenCls);
  if (choice && !choice.list.some((x) => x.id === chosenPick)) chosenPick = (choice.suggest && choice.suggest[run.raid]) || choice.list[0].id;
  const bonus = choice ? choice.list.find((x) => x.id === chosenPick) : BONUS[role][chosenCls], short = (n) => n.replace(/ (Aura|Totem)$/, '').replace(/ Resistance$/, '');
  const before = partyBonuses(run.heroes.slice(0, run.at)), clash = (x) => before.find((o) => o.once && o.once === x.once), dup = clash(bonus);
  const choices = choice ? `<div class="rchoices" role="group" aria-label="${esc(choice.label)}">${choice.list.map((x) => `<button class="${x.id === chosenPick ? 'on' : ''} ${stacks(x, before) ? '' : 'dup'}" data-aura="${x.id}" aria-pressed="${x.id === chosenPick}" title="${esc(stacks(x, before) ? x.text : `Does not stack with ${clash(x).n}`)}">${esc(short(x.n))}</button>`).join('')}</div>` : '';
  shownPick = key;
  shownRole = run.at;
  const banners = classes.map((c, i) => `<button class="rbanner ${c === chosenCls ? 'on' : ''} ${c === chosenCls && fresh ? 'fresh' : ''}" data-cls="${c}" style="--cc:${CLASS_COLOR[c]};--i:${i}"><span class="rbannerface"><i class="rbannerart" style="background-image:url(${artOf(role, c)})"></i><img src="assets/classes/${c}.png" alt=""><b>${CLASS_NAME[c]}</b></span></button>`).join('');
  const tabs = specs.length > 1 ? `<div class="rspecpick ${spec ? '' : 'need'}"><small>Choose a spec</small><div class="rpickspecs">${specs.map((s) => `<button class="${s.id === chosenSpec ? 'on' : ''}" data-spec="${s.id}" aria-pressed="${s.id === chosenSpec}">${esc(s.name)}</button>`).join('')}</div></div>` : `<small class="rpickspec">${esc(spec.name)}</small>`;
  return `<div class="rpicker ${enter ? 'enter' : ''}" style="--cc:${CLASS_COLOR[chosenCls]}"><i class="rpickart" style="background-image:url(${artOf(role, chosenCls)})"></i><div class="rembers">${'<i></i>'.repeat(12)}</div><div class="rpickhead"><small>Hero ${run.at + 1} of ${ROLES.length}</small><h3>Choose your ${role === 'dps' ? 'damage dealer' : ROLE_NAME[role].toLowerCase()}</h3>${run.at ? '' : nameField()}</div><div class="rbanners ${classes.length > 3 ? 'many' : ''}">${banners}</div><div class="rpickinfo ${fresh ? 'fresh' : ''}"><h4>${CLASS_NAME[chosenCls]}</h4>${tabs}${spec ? `<p class="rblurb">${esc(spec.blurb)}</p>` : ''}${chosenSpec === 'fire' && run.raid === 'mc' ? '<p class="rwarn">Molten Core is a fire raid. Baron Geddon and Ragnaros are immune, and others resist fire.</p>' : ''}${run.raid === 'aq20' && role === 'dps' && chosenSpec && !CASTER_BUILD.test(chosenSpec) && !/^(bm|mm)$/.test(chosenSpec) ? '<p class="rwarn">Ayamiss flies above melee reach until 70% health. Melee only land about half of their damage on her until she lands.</p>' : ''}<div class="rseal"><i></i><div><small>${choice ? esc(choice.label) : 'Party bonus'}</small><b>${esc(bonus.n)}</b><span>${esc(bonus.text)}</span>${dup ? `<em class="rnostack">Does not stack with your ${esc(CLASS_NAME[dup.cls])}'s ${esc(dup.n)}.</em>` : ''}${choices}</div></div></div><button class="rforge" data-act="hero" ${spec ? '' : 'data-nospec disabled'} ${run.at || !spec ? '' : `data-named ${nameOk() ? '' : 'disabled'}`}><span>${spec ? `Draft your ${CLASS_NAME[chosenCls]}` : 'Choose a spec first'}</span></button></div>${routeHtml()}`;
}

function draftHtml() {
  const hero = run.heroes[run.at];
  offers = offers || draftOffers(pool, run);
  return `<div class="gpanel"><h3>${CLASS_NAME[hero.cls]} <em>pick ${DRAFT_PICKS - hero.left + 1} of ${DRAFT_PICKS}</em></h3><div class="roffers">${offers.map((o) => offerHtml(o, false)).join('') || '<p>Nothing better turned up.</p>'}</div>${offers.length ? '' : '<button class="gbtn" data-act="pass">Continue</button>'}</div>${routeHtml()}`;
}

function forecast(boss) {
  const heroes = team(), mods = modsFor(run), runs = [1, 2, 3, 4, 5].map((s) => fight(heroes, boss, run.seed + s * 977, twistFor(run, boss), mods)), heroic = [1, 2, 3].map((s) => fight(heroes, boss, run.seed + s * 977, effectiveTwist(run, boss, true), mods));
  const pick = (f) => runs.reduce((a, r) => a + f(r), 0) / runs.length, wins = runs.filter((r) => r.won).length / runs.length;
  return {
    wins, heroic: heroic.filter((r) => r.won).length / heroic.length, kill: pick((r) => r.time), tank: pick((r) => r.totals[0].took / r.time), biggest: Math.max(...runs.map((r) => r.totals[0].maxHit)), heal: pick((r) => r.totals[1].healed / r.time),
    oom: runs.filter((r) => r.totals[1].oomAt).length, dps: pick((r) => (r.totals[0].dealt + r.totals[2].dealt) / r.time),
  };
}

function bossHtml() {
  const boss = currentBoss(run), f = forecast(boss), [, word, tone] = [...VERDICT].reverse().find(([at]) => f.wins >= at);
  const twist = twistFor(run, boss), size = boss.endless ? 'Cannot be killed' : `${num(bossHealth(boss, twist))} health, enrages at ${Math.round(enrageTime(boss, twist))}s`;
  return `<div class="gpanel rboss-card"><div class="rtitle"><div><small>Boss ${run.boss + 1} of ${RAIDS[run.raid].bosses.length}</small><h3>${esc(boss.name)}</h3></div>${boss.endless ? '<span class="rverdict bad">Final Stand</span>' : `<span class="rverdict ${tone}">${word}</span>`}</div><p>${esc(boss.tip)}</p>${twist ? `<div class="rtwist ${twist.tone}"><b>${esc(twist.name)}</b><span>${esc(twist.text)}</span></div>` : ''}
    <div class="rtests ${boss.endless ? '' : ''}"><div><b>Survive</b><span>Tank takes ${num(f.tank)} a second, biggest hit ${num(f.biggest)}</span></div><div><b>Heal</b><span>Healer restores ${num(f.heal)} a second${f.oom ? ', runs out of mana' : ''}</span></div><div><b>Burn</b><span>${boss.endless ? `${num(f.dps)} DPS, every point scores` : `${num(f.dps)} DPS against ${size}`}</span></div></div>
    <div class="rpulls ${boss.endless ? 'one' : ''}"><button class="gbtn big" data-act="pull">${boss.endless ? 'Begin the Final Stand' : 'Pull'}</button>${boss.endless ? '' : `<button class="gbtn big heroic" data-act="heroic"><b>Heroic</b><small>${heroicText(run.raid)}</small></button>`}</div></div>`;
}

function spoilsHtml() {
  offers = offers || spoilOffers(pool, run);
  const boon = boonOffer(pool, run), b = boon && boonById(boon);
  return `<div class="gpanel"><div class="rtitle"><div><h3>Spoils <em>${run.spoilsLeft > 1 ? `choose ${run.spoilsLeft} of these` : 'choose 1'}</em></h3></div><button class="gmini" data-act="reroll" ${run.rerolls ? '' : 'disabled'}>Reroll (${run.rerolls} left)</button></div> <div class="roffers ${offers.length + (b ? 1 : 0) > 4 ? 'six' : 'four'}">${b ? `<div class="roffer rboon"><div class="rlook"><span class="rtxt"><small>Boon for this run</small><b>${esc(b.name)}</b><span class="rboontext">${esc(b.text)}</span></span></div><button class="gmini rtake" data-boon="${b.id}">Take</button></div>` : ''}${offers.map((o) => offerHtml(o, true)).join('')}</div><button class="gskip" data-act="pass">${run.spoilsLeft > 1 ? 'Take nothing' : 'Done'}</button></div>`;
}

function bossTable() {
  const rows = run.results.filter((r) => r.dealt);
  if (!rows.length) return '';
  const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}k` : num(n));
  return `<ul class="rbosses">${run.results.map((r, i) => {
    if (!r.dealt) return '';
    const b = RAIDS[run.raid].bosses[i], total = r.dealt.reduce((a, x) => a + x, 0), best = r.dealt.indexOf(Math.max(...r.dealt)), h = run.heroes[best];
    return `<li class="${b.endless ? 'final' : r.won ? 'won' : 'lost'}"><b>${esc(b.name)}${r.heroic ? ' <em>Heroic</em>' : ''}</b><span>${Math.round(r.time)}s</span><span>${k(total)}</span><img src="assets/classes/${h.cls}.png" alt="" title="Top damage: ${CLASS_NAME[h.cls]} ${num(r.dealt[best])}"></li>`;
  }).join('')}</ul>`;
}

function overHtml() {
  const k = killed(run), bosses = RAIDS[run.raid].bosses, finale = bosses[run.boss].endless, last = run.results[run.results.length - 1], tier = tierOf(run.score);
  const trail = bosses.map((b, i) => { const r = run.results[i]; return `<i class="${r ? (b.endless ? 'final' : r.won ? 'won' : 'lost') : ''} ${r && r.heroic ? 'heroic' : ''}" title="${esc(b.name)}${r ? ` ${Math.round(r.time)}s` : ''}">${i + 1}</i>`; }).join('');
  const heroics = run.results.filter((r) => r.heroic && r.won).length;
  const rank = run.rank ? `<div class="rrank"><b>#${num(run.rank.place)}</b><span>of ${num(run.rank.total)} ${run.rank.total === 1 ? 'run' : 'runs'} on the leaderboard</span></div>` : '';
  return `<div class="gpanel rsummary ${finale ? 'finale' : ''}"><small>${esc(RAIDS[run.raid].name)}</small>${finale ? `<h2>${tier >= 0 ? esc((RAIDS[run.raid].milestones || MILESTONES)[tier][1]) : 'Final Stand'}</h2><div class="rbig">${num(run.score)}</div><p class="rlabel">damage to ${esc(RAIDS[run.raid].finale || 'Ragnaros')}</p>${rank}` : `<h2>Fell to ${esc(bossAt(run, run.boss).name)}</h2><p class="rlabel">Reach ${esc(RAIDS[run.raid].finale || 'Ragnaros')} to earn a place on the leaderboard.</p>`}
    <div class="rtrail">${trail}</div>${bossTable()}
    ${keptDrops().list.map((m) => mountHtml(m, m.id === INGOT ? 'Found this run' : 'Dropped this run')).join('')}
    ${attuneHtml()}
    ${consumeHtml(consDrops())}
    <p>${k} of ${bosses.length - 1} bosses killed${heroics ? `, ${heroics} on Heroic` : ''}. ${esc(last.why || '')}</p>
    <div class="rsumparty">${run.heroes.map((h) => `<div class="rsumhero"><img src="assets/classes/${h.cls}.png" alt=""><span><small>${ROLE_NAME[h.role]}</small><b>${CLASS_NAME[h.cls]}</b></span></div>`).join('')}</div>
    ${run.boons.length ? `<div class="rbonus rboons">${run.boons.map((id) => `<span><b>${esc(boonById(id).name)}</b></span>`).join('')}</div>` : ''}
    <button class="gbtn big" data-act="again">New raid</button></div>`;
}

function rowDetail(r) {
  const art = (slot) => (slot.startsWith('finger') ? 'finger' : slot.startsWith('trinket') ? 'trinket' : slot);
  const heroes = (r.heroes || []).map((h) => {
    const spec = specsFor(h.role, h.cls).find((s) => s.id === h.build), items = PANE.filter(([slot]) => h.picks[slot] && pool.items[h.picks[slot]]).map(([slot]) => `<button class="ps on" data-item="${h.picks[slot]}" style="--q:${QUALITY[pool.items[h.picks[slot]][1]]};background-image:url(assets/draft/ui/${art(slot)}.png)" tabindex="-1"><img src="${iconOf(h.picks[slot])}" alt=""></button>`).join('');
    return `<div class="rrunhero role-${h.role}"><div class="rrunwho"><img src="assets/classes/${h.cls}.png" alt=""><span><b>${CLASS_NAME[h.cls]}</b><small>${ROLE_NAME[h.role]}${spec ? ` · ${esc(spec.name)}` : ''}</small></span></div><div class="gbitems">${items}</div></div>`;
  }).join('');
  const boons = r.boons === null ? '<p class="rrunnote">Boons were not recorded for this run.</p>' : r.boons.length ? `<div class="rbonus rboons">${r.boons.map((id) => `<span title="${esc(boonById(id).text)}"><b>${esc(boonById(id).name)}</b> ${esc(boonById(id).text)}</span>`).join('')}</div>` : '<p class="rrunnote">This run took no boons.</p>';
  return `<div class="rrundetail"><div class="rrunheroes">${heroes}</div>${boons}</div>`;
}

let boardWeek = false;
function boardHtml() {
  const sealedBoss = (id) => { const a = world && world.attune(id); return !!(a && !a.forged); };
  if (WORLD[boardRaid] && sealedBoss(boardRaid)) boardRaid = LIVE()[0] || 'mc';
  const isWorld = !!WORLD[boardRaid], last = isWorld ? '' : RAIDS[boardRaid].bosses.at(-1).name.split(' ')[0];
  const tabs = [...LIVE().map((id) => [id, RAIDS[id].name]), ...SOON(), ...Object.values(WORLD).filter((b) => !sealedBoss(b.id)).map((b) => [b.id, b.name])];
  const head = `<div class="rboardhead"><h3>Leaderboard <em>${isWorld ? `most kills of ${esc(WORLD[boardRaid].name)}` : `highest damage to ${esc(last)}`}</em></h3>${isWorld ? '' : `<span class="wkpick"><button type="button" data-wk="" class="${boardWeek ? '' : 'on'}">All time</button><button type="button" data-wk="1" class="${boardWeek ? 'on' : ''}">This week</button></span>`}<div class="rboardtabs">${tabs.map(([id, name]) => `<button class="gmini ${id === boardRaid ? 'on' : ''} ${WORLD[id] ? 'wbtab' : ''}" data-board="${id}"${WORLD[id] || (RAIDS[id] && (LIVE().includes(id) || TEST || (war && war.early))) ? '' : ' disabled'}>${name}</button>`).join('')}</div></div>`;
  const filter = root && root.querySelector('.rboardfilter');
  if (filter) filter.hidden = isWorld;
  if (isWorld) return head + (world ? world.boardHtml(boardRaid) : '');
  if (!board) return `${head}<p>The board could not be reached.</p>`;
  const filtered = boardFind.trim() || ROLES.some((r) => boardPick[r]), count = boardCount ? `<p class="rboardcount">${filtered ? `${num(boardCount.matched)} of ${num(boardCount.total)}` : num(boardCount.total)} ${boardCount.total === 1 ? 'run' : 'runs'}${boardWeek ? ' this week' : ''}</p>` : '';
  if (!board.length) return `${head}${count}<p>${filtered ? 'No runs match these filters.' : `Nobody has reached ${esc(last)} yet${boardWeek ? ' this week' : ''}.`}</p>`;
  return head + count + board.map((r, i) => `<div class="rrun ${i === boardRow ? 'open' : ''} ${r.mine ? 'mine' : ''}"><button class="rrow" data-row="${i}" aria-expanded="${i === boardRow}"><span>${r.pos || i + 1}</span><b>${esc(r.name)}${titleOf(r.t) ? `<small class="ttl">${esc(titleOf(r.t))}</small>` : ''}${(r.mounts || []).map((m) => `<img class="rmicon" src="assets/icons/${m.icon}.png" alt="${esc(m.name)}" title="${esc(m.name)}">`).join('')}</b><span class="rclassrow">${r.party.map((c) => `<img src="assets/classes/${c}.png" alt="${c}">`).join('')}</span><em>${num(r.score)}</em><i class="rchev"></i></button>${i === boardRow ? rowDetail(r) : ''}</div>`).join('');
}

function render() {
  if (worldOn()) { root.querySelector('.rboardlist').innerHTML = boardHtml(); return world.render(); }
  delete root.dataset.mode;
  const side = root.querySelector('.rside');
  const hidden = root.dataset.step === 'intro';
  root.dataset.step = run ? run.step : 'intro';
  document.body.classList.toggle('raidrun', !!run);
  if (hidden && run) scene.stageA.resize();
  root.querySelector('.rtop').innerHTML = run ? `${ladderHtml()}<div class="rparty">${partyHtml()}</div>${bonusHtml()}${boonsHtml()}` : '';
  if (!run) side.innerHTML = introHtml();
  else if (run.step === 'party') side.innerHTML = classHtml();
  else if (run.step === 'draft') side.innerHTML = draftHtml();
  else if (run.step === 'boss') side.innerHTML = bossHtml();
  else if (run.step === 'spoils') side.innerHTML = spoilsHtml();
  else if (run.step === 'over') side.innerHTML = overHtml();
  else side.innerHTML = '';
  const shown = run && run.heroes[viewing];
  root.querySelector('.portrait').src = `assets/classes/${shown ? shown.cls : run && run.step === 'party' ? chosenCls || 'WARRIOR' : 'WARRIOR'}.png`;
  root.querySelector('.peekwho').textContent = shown ? CLASS_NAME[shown.cls] : run && run.step === 'party' ? CLASS_NAME[chosenCls] : 'Your party';
  root.querySelector('.rstage .sub').textContent = shown ? ROLE_NAME[shown.role] : run && run.step === 'party' ? ROLE_NAME[ROLES[run.at]] : RAIDS[run ? run.raid : 'mc'].name;
  root.querySelector('.rstage').className = `rstage ${shown ? `role-${shown.role}` : run && run.step === 'party' ? `role-${ROLES[run.at]}` : ''}`;
  root.querySelector('.peekdoll').innerHTML = run && run.step === 'fight' ? '' : dollHtml();
  root.querySelector('.rctl').innerHTML = run && run.step === 'fight' ? `${[1, 2, 4].map((n) => `<button class="gmini sp ${scene.speed === n ? 'on' : ''}" data-speed="${n}">${n}x</button>`).join('')}<button class="gmini" data-act="skip">Skip</button>` : '';
  root.querySelector('.rboardlist').innerHTML = boardHtml();
  bindName(root);
  for (const el of root.querySelectorAll('[data-act]')) el.onclick = () => action(el.dataset.act, el.dataset.raid, el.dataset.how);
  for (const el of root.querySelectorAll('[data-cls]')) el.onclick = () => { chosenCls = el.dataset.cls; chosenSpec = ''; viewing = run.at; render(); showHero(); };
  for (const el of root.querySelectorAll('[data-spec]')) el.onclick = () => { chosenSpec = el.dataset.spec; viewing = run.at; render(); showHero(); };
  for (const el of root.querySelectorAll('[data-aura]')) el.onclick = () => { chosenPick = el.dataset.aura; render(); };
  for (const el of root.querySelectorAll('[data-take]')) el.onclick = () => { const [hero, slot, id, to] = el.dataset.take.split('|'); chooseItem({ hero: +hero, slot, id: +id, to }); };
  for (const el of root.querySelectorAll('[data-give]')) el.onclick = () => { const [hero, slot, id, give] = el.dataset.give.split('|'); chooseItem({ hero: +hero, slot, id: +id, to: slot, give: +give }); };
  for (const el of root.querySelectorAll('[data-aim]')) el.onclick = () => { const [hero, slot, id, to] = el.dataset.aim.split('|'); aims[`${hero}|${slot}|${id}`] = to; render(); };
  for (const el of root.querySelectorAll('[data-boon]')) el.onclick = () => { takeBoon(run, el.dataset.boon); offers = null; save(); render(); showHero(); };
  for (const el of root.querySelectorAll('[data-look]')) el.onclick = (e) => { if (e.target.closest('button:not(.rlook)')) return; const [hero, slot, id] = el.dataset.look.split('|'); compare({ hero: +hero, slot, id: +id }); };
  for (const el of root.querySelectorAll('[data-view]')) el.onclick = () => { if (run && run.step === 'fight') return; viewing = +el.dataset.view; render(); showHero(); };
  for (const el of root.querySelectorAll('[data-speed]')) el.onclick = () => { scene.speed = +el.dataset.speed; for (const b of root.querySelectorAll('.sp')) b.classList.toggle('on', b === el); };
}

function showHero() {
  if (worldOn()) return world.showHero();
  if (!run) return dress(() => scene.hero({ cls: 'WARRIOR', picks: {} }));
  if (run.step === 'party' && !run.heroes[viewing]) { const cls = chosenCls || classesFor(ROLES[run.at])[0]; const role = ROLES[run.at], picks = previewPicks(), build = chosenSpec || specsFor(role, cls)[0].id; return dress(() => scene.hero({ cls, picks, role, build })); }
  const h = run.heroes[viewing];
  if (!h) return null;
  const look = { cls: h.cls, picks: { ...h.picks }, role: h.role, build: h.build };
  return dress(() => scene.hero(look));
}

function chooseItem(choice) {
  const before = run.step, from = run.at, same = viewing === choice.hero;
  take(pool, run, choice);
  offers = null;
  if (choice.give !== undefined) viewing = choice.give;
  if (run.step === 'draft' || run.step === 'party') viewing = Math.min(run.at, 2);
  save();
  render();
  if (before === 'draft' && run.at === from && same && pool.items[choice.id][3] !== 20) dress(() => scene.wear(choice.to || choice.slot, choice.id));
  else showHero();
}

async function pull(heroic = false) {
  if (busy) return;
  busy = true;
  const boss = currentBoss(run), heroes = team(), result = resolveFight(run, heroes, heroic), why = explain(result), after = run.step;
  run.step = 'fight';
  render();
  root.querySelector('.rscene').scrollIntoView({ block: 'start', behavior: 'smooth' });
  await dress(() => scene.stageRaid(run.heroes.map((h, i) => ({ ...h, ...heroes[i] })), boss, RAIDS[run.raid]));
  run.results[run.results.length - 1].why = why;
  run.step = 'fight';
  const stored = { ...run, step: after };
  try { if (!run.over) localStorage.setItem(KEY, JSON.stringify(stored)); else localStorage.removeItem(KEY); } catch {}
  scene.banner(boss.endless ? '<small>He cannot be killed</small><h2>Final Stand</h2><small>Deal as much damage as you can</small>' : `<small>Boss ${run.results.length}</small><h2>${esc(boss.name)}</h2>`, 'vs');
  await new Promise((done) => { setTimeout(done, 1300); });
  scene.play(result, null, { onEnd: () => finished(result, why, after, boss) });
  busy = false;
}

function breakdownHtml(result) {
  const dealt = result.totals.reduce((n, h) => n + h.dealt, 0) || 1, top = Math.max(...result.totals.map((h) => h.dealt), 1), k = (n) => (n >= 1e4 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}k` : Math.round(n).toLocaleString('en-US'));
  const rows = result.totals.map((t, i) => {
    const h = run.heroes[i], spec = (specsFor(h.role, h.cls).find((x) => x.id === h.build) || {}).name || CLASS_NAME[h.cls];
    const side = h.role === 'tank' ? `Took ${k(t.took)}` : h.role === 'heal' ? `Healed ${k(t.healed)}` : `${Math.round(t.dealt / Math.max(1, result.time))} dps`;
    const by = h.role === 'dps' && built(i).by ? Object.entries(built(i).by).filter(([, v]) => v >= 1).sort((x, y) => y[1] - x[1]).slice(0, 4) : [];
    const spells = by.length > 1 ? `<li class="rspells">${by.map(([n, v]) => `<span><b>${esc(n)}</b> ${Math.round(v)}%</span>`).join('')}</li>` : '';
    return `<li class="${t.dead ? 'dead' : ''}" style="--k:${CLASS_COLOR[h.cls]};--w:${t.dealt / top}"><img src="assets/classes/${h.cls}.png" alt=""><span><b>${esc(spec)} ${CLASS_NAME[h.cls]}</b><small>${side}${t.dead ? ' · died' : ''}</small></span><i></i><em>${k(t.dealt)}<small>${Math.round(t.dealt / dealt * 100)}%</small></em></li>${spells}`;
  }).join('');
  return `<ul class="rbreak">${rows}</ul>`;
}

function finished(result, why, after, boss) {
  if (boss.endless && !run.attune) {
    const a = world && world.attune(), e = earned(run.raid, killed(run), run.seed, run.heroes);
    if (a && !a.forged && (e.piece || e.light)) run.attune = { piece: e.piece && !a.pieces[run.raid] ? 1 : 0, light: e.light && !a.light[run.raid] ? 1 : 0, again: e.piece && a.pieces[run.raid] ? 1 : 0 };
  }
  const title = result.won ? 'Victory' : boss.endless ? num(result.score) : 'Wipe';
  const dealt = result.totals.reduce((n, h) => n + h.dealt, 0), share = (h) => Math.round(h).toLocaleString('en-US');
  const kept = keptDrops(), drop = (result.won || boss.endless) && boss.drop && kept.list.includes(boss.drop);
  scene.banner(resultHtml({ title, stats: boss.endless ? [['Final Stand', `Damage to ${RAIDS[run.raid].finale || 'Ragnaros'}`], [Math.round(result.time), 'Seconds survived']] : [[Math.round(result.time), 'Seconds'], [share(dealt), 'Damage dealt'], result.won ? [run.boss, `of ${RAIDS[run.raid].bosses.length} bosses`] : [`${Math.round(result.health * 100)}%`, 'Boss health left']], note: boss.endless ? '' : esc(why), extra: breakdownHtml(result) + attuneHtml() + ((result.won || boss.endless) ? consumeHtml(consDrops(RAIDS[run.raid].bosses.findIndex((b) => b.name === boss.name))) : '') + (drop ? mountHtml(boss.drop, boss.drop.kind === 'mount' ? 'A rare mount dropped!' : SHARDS.includes(boss.drop.id) ? 'A Scepter Shard dropped!' : boss.drop.id === 21220 ? 'A rare trophy dropped!' : boss.drop.id === INGOT ? `Sulfuron Ingot ${kept.have[INGOT]} of ${INGOTS}` : 'A legendary relic dropped!') : ''), action: result.won ? 'Claim spoils' : 'See your run' }), `result ${result.won || boss.endless ? 'win' : 'lose'}`);
  root.querySelector('[data-next]').onclick = () => {
    run.step = after;
    offers = null;
    if (run.over) postResult();
    save();
    render();
    showHero();
    root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
}

async function postResult() {
  if (!run.sig) return;
  const body = { who: who(), name: heroName(), raid: run.raid, seed: run.seed, sig: run.sig, moves: run.moves };
  try {
    const r = await fetch(`${API}/raid/finish`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = r.ok ? await r.json() : null;
    if (d && d.place && run && run.over) { run.rank = { place: d.place, total: d.total }; render(); }
  } catch {}
  afterRun();
  if (world) world.refresh();
  loadBoard();
}

function filterHtml() {
  const chip = (role, cls) => `<button class="rfchip ${boardPick[role] === cls ? 'on' : ''}" data-pick="${role}" data-cls="${cls}" aria-pressed="${boardPick[role] === cls}" title="${CLASS_NAME[cls]}"><img src="assets/classes/${cls}.png" alt="${CLASS_NAME[cls]}"></button>`;
  return `${ROLES.map((role) => `<div class="rfrow"><span>${ROLE_NAME[role]}</span><div>${classesFor(role).map((c) => chip(role, c)).join('')}</div></div>`).join('')}<div class="rfind"><input type="search" maxlength="20" aria-label="Search the board by name" placeholder="Search by name" autocomplete="off" value="${esc(boardFind)}"></div>`;
}

async function loadBoard() {
  if (WORLD[boardRaid]) {
    const ticket = ++boardTicket;
    if (world) await world.loadBoard(boardRaid);
    if (ticket === boardTicket && root) root.querySelector('.rboardlist').innerHTML = boardHtml();
    return;
  }
  const ticket = ++boardTicket, picks = (boardWeek ? '&span=week' : '') + ROLES.filter((r) => boardPick[r]).map((r) => `&${r}=${boardPick[r]}`).join(''), find = boardFind.trim();
  try {
    const r = await fetch(`${API}/raid/board?raid=${boardRaid}&who=${who()}${picks}${find ? `&q=${encodeURIComponent(find)}` : ''}`);
    const d = r.ok ? await r.json() : null;
    if (ticket !== boardTicket) return;
    board = d ? d.rows : null;
    boardCount = d && Number.isInteger(d.total) ? { total: d.total, matched: d.matched } : null;
  } catch { if (ticket !== boardTicket) return; board = null; }
  boardRow = -1;
  if (root) root.querySelector('.rboardlist').innerHTML = boardHtml();
}

async function begin(raid = 'mc') {
  if (!PLAYABLE().includes(raid)) return;
  let seed, sig = '';
  try {
    const r = await fetch(`${API}/raid/start`, { method: 'POST' });
    if (r.ok) ({ seed, sig } = await r.json());
  } catch {}
  run = seed === undefined ? newRun(raid) : newRun(raid, seed);
  boardRaid = raid;
  applyTheme();
  loadBoard();
  run.sig = sig;
  viewing = 0;
  offers = null;
  chosenCls = '';
  save();
  render();
  showHero();
}

const applyTheme = () => { if (scene) scene.theme(RAIDS[run ? run.raid : 'mc'].theme); };

function action(a, raid, how) {
  if (a === 'world') { if (world) { boardRaid = raid; world.begin(raid); loadBoard(); } }
  else if (a === 'worldkey') { if (world) { boardRaid = raid; world.useKey(raid); loadBoard(); } }
  else if (a === 'worldreset') { if (world) world.reset(raid); }
  else if (a === 'worldpast') { if (world) { boardRaid = raid; world.past(raid); loadBoard(); } }
  else if (a === 'worldforge') { if (world) world.seal(raid, 'forge'); }
  else if (a === 'worldseal') { if (world) world.seal(raid, how); }
  else if (a === 'dreamloot') { if (world) world.dropList(); }
  else if (a === 'dreamtrial') { if (world) world.trial(how); }
  else if (a === 'begin') { if (raid === 'aq20' && !openingShown && war && (war.open || (TEST && war.early)) && shouldShow({ ...war, open: true })) gongFirst(); else begin(raid); }
  else if (a === 'resume') { run = load(); viewing = Math.min(run.at, 2); offers = null; boardRaid = run.raid; applyTheme(); loadBoard(); render(); showHero(); }
  else if (a === 'hero') { if (!chosenSpec) return; addHero(pool, run, chosenCls, chosenSpec, undefined, chosenPick); chosenPick = ''; viewing = run.at; offers = null; save(); render(); showHero(); }
  else if (a === 'pass') {
    if (run.step === 'spoils') skipSpoils(run); else passDraft(run);
    offers = null;
    save();
    render();
    showHero();
  } else if (a === 'reroll') { if (reroll(run)) { offers = null; save(); render(); } }
  else if (a === 'pull') pull();
  else if (a === 'heroic') pull(true);
  else if (a === 'skip') scene.skip();
  else if (a === 'again') { run = null; save(); applyTheme(); render(); showHero(); }
}

export const raidIdle = () => !worldOn() && (!run || run.over || !run.heroes.length);

export function backToRaids() {
  if (run && !run.heroes.length) { run = null; save(); render(); showHero(); }
}

export async function openRaid(data, host) {
  if (root) { scene.stageA.resize(); return; }
  gear = data.gear;
  ({ PANE, QUALITY, tooltip } = data);
  data.ownedBy(() => (run && run.heroes[viewing] ? run.heroes[viewing].picks : {}));
  if (data.held) held = data.held;
  if (data.after) afterRun = data.after;
  const [raidPool, raidGear] = await Promise.all(['raid/pool.json', 'raid/gear.json'].map((f) => fetch(f).then((r) => r.json())));
  Object.assign(gear.items, raidGear.items);
  for (const [id, row] of Object.entries(raidPool.items)) if (!data.pool.items[id]) data.pool.items[id] = row;
  for (const [id, set] of Object.entries(raidPool.sets)) if (!data.pool.sets[id]) data.pool.sets[id] = set;
  pool = raidPool;
  root = host;
  root.id = 'raid';
  root.innerHTML = '<div class="rtop"></div><div class="rmain"><div class="rstage"><div class="pane gpane"><img class="portrait" alt=""><div class="frameart"></div><div class="viewport"><div class="rscene"></div></div><div class="peekwho"></div><div class="sub"></div><div class="peekdoll"></div><div class="rctl"></div></div></div><div class="rside"></div></div><section class="gpanel rboard"><div class="rboardfilter"></div><div class="rboardlist"></div></section>';
  const filters = root.querySelector('.rboardfilter');
  filters.innerHTML = filterHtml();
  filters.querySelector('input').oninput = (e) => {
    boardFind = e.target.value;
    clearTimeout(findTimer);
    findTimer = setTimeout(loadBoard, 150);
  };
  root.querySelector('.rboard').onclick = (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      boardPick[pick.dataset.pick] = boardPick[pick.dataset.pick] === pick.dataset.cls ? '' : pick.dataset.cls;
      for (const b of filters.querySelectorAll(`[data-pick="${pick.dataset.pick}"]`)) { const on = boardPick[b.dataset.pick] === b.dataset.cls; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      loadBoard();
      return;
    }
    const row = e.target.closest('[data-row]');
    if (row) { boardRow = +row.dataset.row === boardRow ? -1 : +row.dataset.row; root.querySelector('.rboardlist').innerHTML = boardHtml(); return; }
    const b = e.target.closest('[data-board]');
    if (b && !b.disabled) { boardRaid = b.dataset.board; loadBoard(); }
  };
  scene = new RaidScene(root.querySelector('.rscene'), gear, pool);
  await scene.init();
  world = makeWorld({ root, scene, pool, API, PANE, QUALITY, tooltip: (...a) => tooltip(...a), who, heroName, nameField, nameOk, bindName, dress, artOf, redraw: () => render(), showHero: () => showHero(), raidTheme: () => RAIDS[run ? run.raid : 'mc'].theme, after: () => afterRun(), loadBoard: (id) => { boardRaid = id; loadBoard(); } });
  applyTheme();
  render();
  showHero();
  loadBoard();
  maybeOpening();
  sealDemo();
  chestDemo();
  window.raid = { scene, get run() { return run; }, set run(v) { run = v; }, render };
}
