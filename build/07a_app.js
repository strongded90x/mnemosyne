// ============================================================
// Mnemosyne — application core (part A: state, generation)
// ============================================================
(function(){
'use strict';

// ---------- tiny utilities ----------
function $(sel, el){ return (el || document).querySelector(sel); }
function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}
function hashStr(str){
  var h = 2166136261 >>> 0;
  for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed){
  var a = seed >>> 0;
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(rng, arr){ return arr[Math.floor(rng() * arr.length)] || arr[0]; }
function shuffle(arr, rng){
  for (var i = arr.length - 1; i > 0; i--){
    var j = Math.floor(rng() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function chunk(arr, n){
  var out = [];
  for (var i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
function roman(n){
  var t = [[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']], s = '';
  t.forEach(function(p){ while (n >= p[0]){ s += p[1]; n -= p[0]; } });
  return s;
}
var _uidc = 0;
function newId(p){ _uidc++; return (p || 'id') + Date.now().toString(36) + _uidc.toString(36); }
function dayKey(ts){
  var d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

var IMG = window.MNEMO_IMG, NUM = window.MNEMO_NUM, SRS = window.MNEMO_SRS, SCENES = window.MNEMO_SCENES;

// ---------- persistence ----------
var KEY = 'mnemosyne.v1';
var state = null;
function defaultState(){ return { version: 1, palaces: [], log: [], created: Date.now(), onboarded: false }; }
function validPalace(p){
  return !!p && typeof p === 'object' && Array.isArray(p.rooms) &&
    p.rooms.every(function(r){
      return !!r && Array.isArray(r.loci) &&
        r.loci.every(function(l){ return !!l && typeof l === 'object'; });
    });
}
function loadState(){
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) return null;
    var s = JSON.parse(raw);
    if (!s || !Array.isArray(s.palaces)) return null;
    s.palaces = s.palaces.filter(validPalace);
    if (!Array.isArray(s.log)) s.log = [];
    return s;
  } catch (e){ return null; }
}
function save(){
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e){ toast('⚠️ Storage is full — could not save'); }
}

// ---------- parsing the user's raw text into items ----------
var ROOM_SIZE = 5;
function parseItems(type, raw){
  var text = String(raw || '');
  var lines = text.split(/\r?\n/).map(function(l){ return l.trim(); }).filter(Boolean);
  var items = [];
  if (type === 'vocab'){
    lines.forEach(function(l){
      var m = l.match(/^(.*?)(?:\s*=\s*|\t+|\s+—\s+|\s+–\s+|\s+-\s+|\s*:\s+)(.+)$/);
      if (m && m[1].trim()) items.push({ item: m[1].trim(), meaning: m[2].trim() });
      else items.push({ item: l, meaning: '' });
    });
  } else if (type === 'speech'){
    var sentences = (text.replace(/[ \t]+/g, ' ').match(/[^.!?\r\n]+[.!?]*/g) || [])
      .map(function(s){ return s.trim(); }).filter(function(s){ return s.length > 1; });
    sentences.forEach(function(s){
      var kw = IMG.extractKeyword(s) || s.split(' ')[0];
      kw = kw.charAt(0).toUpperCase() + kw.slice(1);
      items.push({ item: kw, meaning: s });
    });
  } else if (type === 'numbers'){
    lines.forEach(function(l){
      var digits = l.replace(/\D/g, '');
      if (!digits) return;
      var label = (l !== digits) ? l : '';
      var parts = digits.match(/.{1,10}/g) || []; // long numbers span several loci, 5 word-pairs each
      parts.forEach(function(part, i){
        var m = label;
        if (parts.length > 1) m = (label || digits) + ' — part ' + (i + 1) + ' of ' + parts.length;
        items.push({ item: part, meaning: m });
      });
    });
  } else { // list
    lines.forEach(function(l){ items.push({ item: l, meaning: '' }); });
  }
  return items;
}

// ---------- number mnemonics (Major system words woven into a scene) ----------
function numberMnemonic(digits, enc, locusName, rng){
  if (!enc || !enc.length){
    return { sentence: 'Picture the number ' + digits + ' carved deep into the ' + locusName + ', glowing faintly.', emoji: '🔢' };
  }
  var shown = enc.slice(0, 5);
  var words = shown.map(function(e){ return e.word; });
  var s = '“' + digits + '” → ' + words.map(function(w){ return w.toUpperCase(); }).join(' · ');
  if (enc.length > shown.length) s += ' · …';
  var adj = pick(rng, IMG.adjectives);
  s += '. ' + (/^[aeiou]/i.test(adj) ? 'An ' : 'A ') + adj + ' ' + words[0] + ' ' + pick(rng, IMG.actions) + ' the ' + locusName;
  for (var i = 1; i < words.length; i++){
    var art = /^[aeiou]/i.test(words[i]) ? 'an ' : 'a ';
    s += (i === words.length - 1)
      ? ', and ' + art + words[i] + ' ' + pick(rng, IMG.actions) + ' it all'
      : '; ' + art + words[i] + ' ' + pick(rng, IMG.actions) + ' that';
  }
  s += ', ' + pick(rng, IMG.sensory) + '.';
  return { sentence: s, emoji: IMG.emojiFor(words[0]) };
}

// ---------- palace generation ----------
function generatePalace(opts){
  var themeId = SCENES.themes[opts.themeId] ? opts.themeId : 'manor';
  var th = SCENES.themes[themeId];
  var parsed = parseItems(opts.type, opts.rawText);
  if (!parsed.length) return null;
  if (parsed.length > 400){ parsed = parsed.slice(0, 400); toast('Capped at 400 items'); }
  var seed = (hashStr(String(opts.rawText) + '|' + String(opts.name || '')) ^ (Date.now() & 0xffffff)) >>> 0;
  var rng = mulberry32(seed);
  var groups = chunk(parsed, ROOM_SIZE);
  var chain = null;
  var avgWords = parsed.reduce(function(n, i){ return n + i.item.split(/\s+/).length; }, 0) / parsed.length;
  if (opts.type === 'list' && parsed.length >= 2 && avgWords <= 4){
    try { chain = IMG.makeStoryChain(parsed.map(function(i){ return i.item; }), rng); } catch (e){ chain = null; }
  }
  var nowMs = Date.now();
  var rooms = groups.map(function(g, ri){
    var pool = shuffle(SCENES.locusObjects.slice(), rng);
    var base = th.roomNames[ri % th.roomNames.length];
    var name = ri < th.roomNames.length ? base : base + ' ' + roman(Math.floor(ri / th.roomNames.length) + 1);
    var loci = g.map(function(it, li){
      var obj = pool[li % pool.length];
      var gi = ri * ROOM_SIZE + li;
      var emoji, sentence;
      if (opts.type === 'numbers'){
        var r = numberMnemonic(it.item, NUM.encodeNumber(it.item), obj.name, rng);
        sentence = r.sentence; emoji = r.emoji;
      } else {
        var m = IMG.makeMnemonic({ item: it.item, meaning: it.meaning, locusName: obj.name, rng: rng });
        sentence = m.sentence; emoji = m.emoji;
      }
      return {
        id: newId('l'), item: it.item, meaning: it.meaning || '',
        mnemonic: sentence, emoji: emoji,
        objectId: obj.id, objectName: obj.name,
        link: chain ? (chain[gi] || '') : '',
        card: SRS.newCard(nowMs)
      };
    });
    return { name: name, loci: loci };
  });
  return {
    id: newId('p'),
    name: (opts.name || '').trim() || autoName(opts.rawText),
    themeId: themeId, type: opts.type, seed: seed,
    createdAt: nowMs, walkIndex: 0,
    rooms: rooms
  };
}
// a palace with no name receives one, sealed from a hash of its contents
var NAME_ADJ = ['Brass','Inverted','Whispering','Gilded','Drowned','Hollow','Amber','Wandering','Velvet','Moonlit','Crooked','Silent','Burning','Paper','Iron','Sunken'];
var NAME_STRUCT = ['Conservatory','Lighthouse','Rotunda','Archive','Orrery','Atrium','Labyrinth','Reliquary','Arcade','Scriptorium','Menagerie','Vault','Gallery','Chapel','Cloister','Bazaar'];
var NAME_TAIL = ['of Nine','of Salt','of Echoes','of First Light','of the Tide','of Small Hours','of Forgotten Maps','of the North Wind','of Glass','of Ash and Honey','of the Long Year','of Hidden Doors','of Borrowed Time','of the Second Moon'];
function autoName(rawText){
  var h = hashStr(String(rawText || ''));
  return 'The ' + NAME_ADJ[h % NAME_ADJ.length] + ' ' + NAME_STRUCT[(h >>> 4) % NAME_STRUCT.length] + ' ' + NAME_TAIL[(h >>> 9) % NAME_TAIL.length];
}

// ---------- queries over palaces ----------
function flatLoci(p){
  var out = [];
  p.rooms.forEach(function(r, ri){
    r.loci.forEach(function(l, li){ out.push({ p: p, room: r, ri: ri, li: li, locus: l }); });
  });
  return out;
}
function lociCount(p){ return p.rooms.reduce(function(n, r){ return n + r.loci.length; }, 0); }
function dueEntries(pid){
  var nowMs = Date.now(), out = [];
  state.palaces.forEach(function(p){
    if (pid && p.id !== pid) return;
    flatLoci(p).forEach(function(e){ if (SRS.isDue(e.locus.card, nowMs)) out.push(e); });
  });
  out.sort(function(a, b){ return a.locus.card.due - b.locus.card.due; });
  return out;
}
function soonCount(pid){
  var nowMs = Date.now(), horizon = nowMs + 15 * 60000, n = 0;
  state.palaces.forEach(function(p){
    if (pid && p.id !== pid) return;
    flatLoci(p).forEach(function(e){
      if (!SRS.isDue(e.locus.card, nowMs) && e.locus.card.due <= horizon) n++;
    });
  });
  return n;
}

// ---------- stats helpers ----------
function reviewsToday(){
  var today = dayKey(Date.now());
  return state.log.filter(function(e){ return dayKey(e.t) === today; }).length;
}
function streakDays(){
  var days = {};
  state.log.forEach(function(e){ days[dayKey(e.t)] = true; });
  var n = 0, d = new Date();
  if (!days[dayKey(d.getTime())]) d.setDate(d.getDate() - 1); // streak survives until today is missed
  while (days[dayKey(d.getTime())]){ n++; d.setDate(d.getDate() - 1); }
  return n;
}
function retention30(){
  var cutoff = Date.now() - 30 * 86400000;
  var recent = state.log.filter(function(e){ return e.t >= cutoff; });
  if (!recent.length) return null;
  var ok = recent.filter(function(e){ return e.g >= 2; }).length;
  return Math.round(100 * ok / recent.length);
}
function heatCells(){
  var counts = {};
  state.log.forEach(function(e){ var k = dayKey(e.t); counts[k] = (counts[k] || 0) + 1; });
  var cells = [], d = new Date();
  d.setDate(d.getDate() - 83);
  for (var i = 0; i < 84; i++){
    var k = dayKey(d.getTime());
    var c = counts[k] || 0;
    var lvl = c === 0 ? 0 : c <= 2 ? 1 : c <= 5 ? 2 : c <= 10 ? 3 : 4;
    cells.push({ day: k, count: c, lvl: lvl });
    d.setDate(d.getDate() + 1);
  }
  return cells;
}

// ---------- toast & modal ----------
function toast(msg){
  var root = $('#toast-root');
  if (!root) return;
  var el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = msg;
  root.appendChild(el);
  setTimeout(function(){ el.classList.add('out'); }, 2600);
  setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 3300);
}
function confirmModal(title, body, label, danger, cb){
  var root = $('#modal-root');
  root.innerHTML =
    '<div class="modal-backdrop"><div class="modal">' +
      '<h3 class="card-title">' + esc(title) + '</h3>' +
      '<p class="help">' + esc(body) + '</p>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-ghost" data-x="cancel">Cancel</button>' +
        '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-x="ok">' + esc(label) + '</button>' +
      '</div>' +
    '</div></div>';
  $('[data-x="cancel"]', root).onclick = function(){ root.innerHTML = ''; };
  $('.modal-backdrop', root).addEventListener('click', function(ev){ if (ev.target === this) root.innerHTML = ''; });
  $('[data-x="ok"]', root).onclick = function(){ root.innerHTML = ''; cb(); };
}

// ---------- backup ----------
function exportData(){
  var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mnemosyne-backup-' + dayKey(Date.now()) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 5000);
  toast('📦 Backup downloaded');
}
function importData(file){
  var fr = new FileReader();
  fr.onload = function(){
    var s = null;
    try { s = JSON.parse(fr.result); } catch (e){}
    if (!s || !Array.isArray(s.palaces) || !s.palaces.every(validPalace)){ toast('⚠️ Not a valid Mnemosyne backup'); return; }
    confirmModal('Restore backup?',
      'This replaces your current palaces and history with the backup (' + s.palaces.length + ' palace' + (s.palaces.length === 1 ? '' : 's') + ').',
      'Restore', true,
      function(){
        s.palaces.forEach(function(p){ p.id = newId('p'); }); // ids are opaque keys; never trust imported ones
        state = s;
        if (!Array.isArray(state.log)) state.log = [];
        save(); go({ view: 'home' });
        toast('✅ Backup restored');
      });
  };
  fr.onerror = function(){ toast('⚠️ Could not read that file'); };
  fr.readAsText(file);
}

// ---------- first-run demo palace (the app teaches its own method) ----------
var SAMPLE_TEXT = [
  'The route you know by heart',
  'Images too bizarre to forget',
  'Interaction between image and place',
  'Smell, sound and touch in every scene',
  'Exaggeration — giant sizes, absurd numbers',
  'Motion and strong emotion',
  'An ordered walk, locus by locus',
  'A backwards walk to test recall',
  'Reviews spaced over growing intervals',
  'A palace reused only after it fades'
].join('\n');
function ensureOnboarding(){
  if (state.onboarded) return;
  var p = generatePalace({ name: 'The Art of Memory', themeId: 'manor', type: 'list', rawText: SAMPLE_TEXT });
  if (p){ p.sample = true; state.palaces.push(p); }
  state.onboarded = true;
  save();
}
