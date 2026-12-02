// ============================================================
// Mnemosyne — application core (part B: views, events, init)
// ============================================================

// ---------- routing ----------
var route = { view: 'home' };
function go(r){ route = r; render(); window.scrollTo(0, 0); }
function findPalace(id){
  for (var i = 0; i < state.palaces.length; i++) if (state.palaces[i].id === id) return state.palaces[i];
  return null;
}
function safeRoom(opts){
  try { return SCENES.renderRoom(opts); } catch (e){ return '<svg viewBox="0 0 900 520" xmlns="http://www.w3.org/2000/svg"></svg>'; }
}
function safeThumb(opts){
  try { return SCENES.renderPalaceThumb(opts); } catch (e){ return ''; }
}

// ---------- builder state (survives re-renders) ----------
var b = { name: '', type: 'list', themeId: 'manor', text: '' };
var TYPE_META = {
  list:    { label: '📝 List',       help: 'One item per line. Order is preserved — the palace route follows your list.',
             ph: 'One thing per line…\n\nThe seven wonders, your speech outline,\nthe Krebs cycle, a shopping list…' },
  vocab:   { label: '🔤 Vocabulary', help: 'One pair per line: word = meaning. Also accepts “word — meaning”, “word: meaning”, or a tab.',
             ph: 'ubiquitous = present everywhere\nsaudade = bittersweet longing\nephemeral = lasting a very short time' },
  speech:  { label: '🎤 Speech',     help: 'Paste the whole text. Each sentence becomes one locus, anchored by its key word.',
             ph: 'Paste your speech, essay or any paragraph here.\nEvery sentence gets its own place along the route.' },
  numbers: { label: '🔢 Numbers',    help: 'One number per line. Digits become picturable words via the Major system (table below). Labels like “PIN: 4729” are kept.',
             ph: '3.14159265\nPIN: 4729\n1969' }
};

// ---------- review session ----------
var rq = null;
function startReview(pid){
  var entries = dueEntries(pid);
  rq = { pid: pid || null, entries: entries, total: entries.length, done: 0, revealed: false };
}
function applyGrade(g){
  if (!rq || !rq.entries.length) return;
  var e = rq.entries.shift();
  rq.done++;
  e.locus.card = SRS.review(e.locus.card, g, Date.now());
  state.log.push({ t: Date.now(), g: g });
  if (state.log.length > 20000) state.log = state.log.slice(-15000);
  rq.revealed = false;
  save();
  render();
}

// ---------- view: topbar ----------
function topbarHtml(due){
  function tab(label, view, act, extra){
    return '<button class="tab' + (route.view === view ? ' active' : '') + '" data-act="' + act + '">' + label + (extra || '') + '</button>';
  }
  var dueBadge = due > 0 ? ' <span class="badge badge-due">' + due + '</span>' : '';
  return '<div class="topbar">' +
    '<div class="brand" data-act="nav-home" role="button" tabindex="0">✦ Mnemosyne</div>' +
    '<div class="nav-tabs">' +
      tab('Palaces', 'home', 'nav-home') +
      tab('Review', 'review', 'nav-review', dueBadge) +
      tab('Stats', 'stats', 'nav-stats') +
    '</div>' +
    '<button class="btn btn-primary btn-small" data-act="nav-new">+ New palace</button>' +
  '</div>';
}

// ---------- view: home ----------
function homeHtml(){
  var due = dueEntries().length;
  var h = '<div class="view"><div class="hero">' +
    '<h1 class="hero-title">Mnemosyne</h1>' +
    '<p class="hero-sub">Paste anything you want to remember. It becomes a palace you can walk — every fact anchored to a place, every place impossible to forget.</p>' +
    '<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:18px">' +
      '<button class="btn btn-primary" data-act="nav-new">🏛️ Build a palace</button>' +
      (due > 0 ? '<button class="btn btn-ghost" data-act="open-review">🔁 Review ' + due + ' due</button>' : '') +
    '</div></div>';
  if (!state.palaces.length){
    h += '<div class="empty-state">No palaces yet. Build your first — it takes under a minute.</div>';
  } else {
    h += '<div class="palace-grid">';
    state.palaces.forEach(function(p){
      var n = lociCount(p), r = p.rooms.length;
      var pd = dueEntries(p.id).length;
      var th = SCENES.themes[p.themeId] || { name: p.themeId };
      h += '<div class="palace-card" data-act="open-walk" data-pid="' + esc(p.id) + '" role="button" tabindex="0">' +
        '<div class="palace-thumb">' + safeThumb({ themeId: p.themeId, uid: 't' + p.id }) + '</div>' +
        '<div class="card-body">' +
          '<div class="card-title">' + esc(p.name) + (p.sample ? ' <span class="badge">demo</span>' : '') + '</div>' +
          '<div class="card-meta">' + n + ' loci · ' + r + ' room' + (r === 1 ? '' : 's') + ' · ' + esc(th.name) + '</div>' +
          '<div style="display:flex;gap:8px;margin-top:12px;align-items:center;flex-wrap:wrap">' +
            (pd > 0 ? '<span class="badge badge-due">' + pd + ' due</span>' : '<span class="badge badge-ok">rested</span>') +
            '<span style="flex:1"></span>' +
            (pd > 0 ? '<button class="btn btn-primary btn-small" data-act="open-review" data-pid="' + esc(p.id) + '">Review</button>' : '') +
            '<button class="btn btn-ghost btn-small" data-act="open-walk" data-pid="' + esc(p.id) + '">Walk</button>' +
            '<button class="icon-btn" data-act="del-palace" data-pid="' + esc(p.id) + '" aria-label="Delete palace" title="Delete palace">🗑</button>' +
          '</div>' +
        '</div></div>';
    });
    h += '</div>';
  }
  h += '<p class="footer-tip">Everything lives in this one file, offline, in your browser. Back up from the Stats page.</p></div>';
  return h;
}

// ---------- view: builder ----------
function builderHtml(){
  var tm = TYPE_META[b.type];
  var h = '<div class="view container"><div class="card" style="padding:26px">' +
    '<h2 class="card-title" style="margin-top:0">New palace</h2>' +

    '<div class="field"><label class="label" for="b-name">Name (optional)</label>' +
    '<input class="input" id="b-name" maxlength="60" placeholder="e.g. Spanish verbs, Chapter 4, Best-man speech" value="' + esc(b.name) + '"></div>' +

    '<div class="field"><span class="label">What are you memorizing?</span><div class="seg">';
  Object.keys(TYPE_META).forEach(function(t){
    h += '<button class="seg-btn' + (b.type === t ? ' active' : '') + '" data-act="b-type" data-t="' + t + '">' + TYPE_META[t].label + '</button>';
  });
  h += '</div><p class="help">' + tm.help + '</p></div>';

  if (b.type === 'numbers'){
    h += '<div class="num-explainer card" style="padding:14px;margin-bottom:18px"><span class="label">The Major system — digits are consonant sounds</span>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:8px">';
    (NUM.explainer || []).forEach(function(x){
      h += '<div class="help" title="' + esc(x.hint) + '"><b style="color:var(--gold)">' + esc(x.digit) + '</b> → ' + esc(x.sounds) + '</div>';
    });
    h += '</div></div>';
  }

  h += '<div class="field"><label class="label" for="b-text">Your material</label>' +
    '<textarea class="textarea" id="b-text" placeholder="' + esc(tm.ph) + '">' + esc(b.text) + '</textarea>' +
    '<p class="builder-summary" id="b-summary">' + summaryText() + '</p></div>' +

    '<div class="field"><span class="label">Palace theme</span><div class="theme-picker">';
  Object.keys(SCENES.themes).forEach(function(id){
    var t = SCENES.themes[id];
    h += '<div class="theme-chip' + (b.themeId === id ? ' selected' : '') + '" data-act="b-theme" data-t="' + id + '" role="button" tabindex="0">' +
      safeThumb({ themeId: id, uid: 'c' + id }) +
      '<div style="padding:8px 10px"><div style="font-weight:600">' + esc(t.name) + '</div><div class="help" style="margin:2px 0 0">' + esc(t.tagline) + '</div></div></div>';
  });
  h += '</div></div>' +

    '<div style="display:flex;gap:12px;align-items:center;margin-top:8px">' +
      '<button class="btn btn-primary" data-act="b-generate">✨ Generate palace</button>' +
      '<button class="btn btn-ghost" data-act="nav-home">Cancel</button>' +
    '</div>' +
  '</div></div>';
  return h;
}
function summaryText(){
  var items = parseItems(b.type, b.text);
  if (!items.length) return 'Nothing to place yet — add some lines above.';
  var rooms = Math.ceil(items.length / ROOM_SIZE);
  var mins = Math.max(1, Math.round(items.length * 12 / 60));
  return items.length + ' item' + (items.length === 1 ? '' : 's') + ' → ' + rooms + ' room' + (rooms === 1 ? '' : 's') + ' · ≈ ' + mins + ' min walk';
}

// ---------- view: walkthrough ----------
function walkHtml(){
  var p = findPalace(route.pid);
  if (!p){ route = { view: 'home' }; return homeHtml(); }
  var flat = flatLoci(p), n = flat.length;
  var idx = Math.max(0, Math.min(route.idx || 0, n - 1));
  route.idx = idx;
  var e = flat[idx];
  var roomLoci = e.room.loci.map(function(l){ return { emoji: l.emoji, objectId: l.objectId }; });
  var svg = safeRoom({ themeId: p.themeId, roomIndex: e.ri, roomName: e.room.name, loci: roomLoci, activeIndex: e.li, uid: 'w' + e.ri + 'i' + idx });

  var dots = '';
  for (var i = 0; i < n; i++){
    dots += '<span class="dot' + (i < idx ? ' done' : i === idx ? ' active' : '') + '" data-act="walk-dot" data-i="' + i + '" title="Locus ' + (i + 1) + '"></span>';
  }
  var h = '<div class="view walk">' +
    '<div class="walk-head">' +
      '<div><div class="room-label card-title" style="margin:0">' + esc(e.room.name) + '</div>' +
      '<div class="card-meta">' + esc(p.name) + ' · room ' + (e.ri + 1) + ' of ' + p.rooms.length + '</div></div>' +
      '<button class="btn btn-ghost btn-small" data-act="walk-exit">Exit walk</button>' +
    '</div>' +
    '<div class="scene-wrap">' + svg + '</div>' +
    '<div class="locus-card">' +
      '<div class="locus-kicker">Locus ' + (idx + 1) + ' of ' + n + ' · the ' + esc(e.locus.objectName) + '</div>' +
      '<div class="locus-item">' + esc(e.locus.emoji) + ' ' + esc(e.locus.item) + '</div>' +
      (e.locus.meaning ? '<div class="card-meta" style="font-size:1.02em;margin-top:6px">' + esc(e.locus.meaning) + '</div>' : '') +
      '<div class="locus-mnemonic">' + esc(e.locus.mnemonic) + '</div>' +
      (e.locus.link ? '<div class="locus-link">🔗 ' + esc(e.locus.link) + '</div>' : '') +
      '<div style="margin-top:14px"><button class="btn btn-ghost btn-small" data-act="remix" title="Conjure a different image for this locus">🎲 New image</button></div>' +
    '</div>' +
    '<div class="walk-controls">' +
      '<button class="btn btn-ghost" data-act="walk-prev"' + (idx === 0 ? ' disabled' : '') + '>← Back</button>' +
      '<button class="btn btn-primary" data-act="walk-next">' + (idx === n - 1 ? 'Finish walk ✓' : 'Next →') + '</button>' +
    '</div>' +
    '<div class="progress-dots">' + dots + '</div>' +
    '<p class="footer-tip"><span class="kbd">←</span> <span class="kbd">→</span> walk · <span class="kbd">Esc</span> exit</p>' +
  '</div>';
  return h;
}
function actWalkNext(){
  var p = findPalace(route.pid);
  if (!p) return;
  var n = flatLoci(p).length;
  if (route.idx >= n - 1){
    p.walked = true; p.walkIndex = 0; save();
    go({ view: 'home' });
    toast('🏛️ Walk complete — ' + n + ' images placed. Reviews are scheduled.');
    return;
  }
  route.idx++; p.walkIndex = route.idx; save(); render();
}
function actWalkPrev(){
  var p = findPalace(route.pid);
  if (!p || route.idx <= 0) return;
  route.idx--; p.walkIndex = route.idx; save(); render();
}
function remixLocus(){
  var p = findPalace(route.pid);
  if (!p) return;
  var e = flatLoci(p)[route.idx];
  if (!e) return;
  var rng = mulberry32((hashStr(e.locus.id) + Date.now()) >>> 0);
  if (p.type === 'numbers'){
    var r = numberMnemonic(e.locus.item, NUM.encodeNumber(e.locus.item), e.locus.objectName, rng);
    e.locus.mnemonic = r.sentence; e.locus.emoji = r.emoji;
  } else {
    var m = IMG.makeMnemonic({ item: e.locus.item, meaning: e.locus.meaning, locusName: e.locus.objectName, rng: rng });
    e.locus.mnemonic = m.sentence; e.locus.emoji = m.emoji;
  }
  save(); render();
  toast('🎲 New image conjured');
}

// ---------- view: review ----------
function reviewHtml(){
  if (!rq || rq.pid !== (route.pid || null)) startReview(route.pid);
  var h = '<div class="view review">';
  if (!rq.entries.length){
    var soon = soonCount(rq.pid);
    var streak = streakDays();
    h += '<div class="review-card"><div class="review-empty">' +
      (rq.total > 0
        ? '<div style="font-size:46px">🎉</div><div class="review-prompt">Session complete — ' + rq.done + ' review' + (rq.done === 1 ? '' : 's') + '.</div>'
        : '<div style="font-size:46px">🌙</div><div class="review-prompt">Nothing due right now.</div><p class="help">Your palaces are resting. Memory grows in the gaps.</p>') +
      (soon > 0 ? '<p class="help">' + soon + ' lapsed card' + (soon === 1 ? ' returns' : 's return') + ' within 15 minutes.</p>' : '') +
      (streak > 0 ? '<p class="help">🔥 ' + streak + '-day streak</p>' : '') +
      '<div style="display:flex;gap:10px;justify-content:center;margin-top:14px">' +
        '<button class="btn btn-primary" data-act="nav-home">Back to palaces</button>' +
        (soon > 0 ? '<button class="btn btn-ghost" data-act="check-again">Check again</button>' : '') +
      '</div>' +
    '</div></div></div>';
    return h;
  }
  var e = rq.entries[0];
  var roomLoci = e.room.loci.map(function(l){
    return { emoji: l.id === e.locus.id ? '❓' : l.emoji, objectId: l.objectId };
  });
  var svg = safeRoom({ themeId: e.p.themeId, roomIndex: e.ri, roomName: e.room.name, loci: roomLoci, activeIndex: e.li, uid: 'rv' + rq.done });
  h += '<div class="review-progress">' + (rq.done + 1) + ' of ' + (rq.done + rq.entries.length) + ' · ' + esc(e.p.name) + ' · ' + esc(e.room.name) + '</div>' +
    '<div class="review-card">' +
      '<div class="review-scene">' + svg + '</div>' +
      '<div class="review-prompt">What lives at the <b>' + esc(e.locus.objectName) + '</b>?</div>';
  if (!rq.revealed){
    h += '<button class="btn btn-primary reveal-btn" data-act="reveal">Reveal</button>' +
      '<p class="footer-tip"><span class="kbd">Space</span> reveal</p>';
  } else {
    var pv = SRS.previewIntervals(e.locus.card, Date.now());
    h += '<div class="review-answer">' +
      '<div style="font-size:42px;line-height:1">' + esc(e.locus.emoji) + '</div>' +
      '<div class="locus-item">' + esc(e.locus.item) + '</div>' +
      (e.locus.meaning ? '<div class="card-meta" style="font-size:1.02em">' + esc(e.locus.meaning) + '</div>' : '') +
      '<div class="locus-mnemonic">' + esc(e.locus.mnemonic) + '</div>' +
      '<div class="grade-row">' +
        '<button class="grade-btn grade-again" data-act="grade" data-g="1">Again<span class="grade-int">' + esc(pv[1] || '') + '</span></button>' +
        '<button class="grade-btn grade-hard"  data-act="grade" data-g="2">Hard<span class="grade-int">' + esc(pv[2] || '') + '</span></button>' +
        '<button class="grade-btn grade-good"  data-act="grade" data-g="3">Good<span class="grade-int">' + esc(pv[3] || '') + '</span></button>' +
        '<button class="grade-btn grade-easy"  data-act="grade" data-g="4">Easy<span class="grade-int">' + esc(pv[4] || '') + '</span></button>' +
      '</div>' +
      '<p class="footer-tip"><span class="kbd">1</span>–<span class="kbd">4</span> grade</p>' +
    '</div>';
  }
  h += '</div></div>';
  return h;
}

// ---------- view: stats ----------
function statsHtml(){
  var totalLoci = state.palaces.reduce(function(n, p){ return n + lociCount(p); }, 0);
  var due = dueEntries().length;
  var streak = streakDays();
  var ret = retention30();
  function stat(num, label){
    return '<div class="stat"><div class="stat-num">' + num + '</div><div class="stat-label">' + label + '</div></div>';
  }
  var h = '<div class="view container">' +
    '<div class="stats-grid">' +
      stat(state.palaces.length, 'palaces') +
      stat(totalLoci, 'loci held') +
      stat(due, 'due now') +
      stat(reviewsToday(), 'reviews today') +
      stat(streak > 0 ? '🔥 ' + streak : '0', 'day streak') +
      stat(ret === null ? '—' : ret + '%', 'retention, 30d') +
    '</div>' +
    '<div class="card" style="padding:20px;margin-top:18px"><span class="label">Last 12 weeks</span>' +
      '<div class="heatmap" style="grid-template-rows:repeat(7,auto);grid-auto-flow:column;margin-top:10px">';
  heatCells().forEach(function(c){
    h += '<span class="heat-cell h' + c.lvl + '" title="' + esc(c.day) + ' · ' + c.count + ' review' + (c.count === 1 ? '' : 's') + '"></span>';
  });
  h += '</div></div>' +
    '<div class="card" style="padding:20px;margin-top:18px"><span class="label">Your data</span>' +
      '<p class="help">Everything is stored locally in this browser — nothing ever leaves your machine. Export a backup to move it or keep it safe.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">' +
        '<button class="btn btn-ghost" data-act="export">📦 Export backup</button>' +
        '<button class="btn btn-ghost" data-act="import-trigger">📥 Import backup</button>' +
        '<input type="file" id="import-file" accept=".json,application/json" style="display:none">' +
        '<span style="flex:1"></span>' +
        '<button class="btn btn-danger" data-act="reset-all">Erase everything</button>' +
      '</div></div>' +
    '<div class="card" style="padding:20px;margin-top:18px"><span class="label">How this works</span>' +
      '<p class="help">Mnemosyne is built on the <b>method of loci</b> — the 2,500-year-old technique behind every modern memory championship. Spatial memory is the strongest memory you have; this app borrows it for everything else. Each fact is fused to a place with a deliberately bizarre image (bizarre sticks), then a spaced-repetition scheduler brings each locus back just before you would forget it.</p>' +
      '<p class="help">Walk new palaces immediately, review when the badge lights up, and trust the gaps — the forgetting is part of the remembering.</p>' +
    '</div>' +
  '</div>';
  return h;
}

// ---------- render dispatch ----------
var lastRenderedDue = -1;
function render(){
  var app = $('#app');
  try {
    var due = dueEntries().length;
    var h = topbarHtml(due);
    if (route.view === 'builder') h += builderHtml();
    else if (route.view === 'walk') h += walkHtml();
    else if (route.view === 'review') h += reviewHtml();
    else if (route.view === 'stats') h += statsHtml();
    else h += homeHtml();
    app.innerHTML = h;
    lastRenderedDue = due;
  } catch (err){
    app.innerHTML = '<div class="empty-state">⚠️ Something went wrong while drawing this screen.<br><br>' +
      '<button class="btn btn-ghost" data-act="nav-home">Go home</button> ' +
      '<button class="btn btn-danger" data-act="reset-all">Reset all data</button></div>';
  }
}

// ---------- events ----------
document.addEventListener('click', function(ev){
  var t = ev.target.closest('[data-act]');
  if (!t) return;
  var d = t.dataset;
  switch (d.act){
    case 'nav-home': go({ view: 'home' }); break;
    case 'nav-new': go({ view: 'builder' }); break;
    case 'nav-review': case 'open-review': rq = null; go({ view: 'review', pid: d.pid || null }); break;
    case 'check-again': rq = null; go({ view: 'review', pid: route.pid || null }); break;
    case 'nav-stats': go({ view: 'stats' }); break;
    case 'open-walk': {
      var p = findPalace(d.pid);
      if (p) go({ view: 'walk', pid: p.id, idx: p.walkIndex || 0 });
      break;
    }
    case 'del-palace': {
      var dp = findPalace(d.pid);
      if (!dp) break;
      confirmModal('Demolish “' + dp.name + '”?', 'The palace, its ' + lociCount(dp) + ' loci and their review history will be gone for good.', 'Demolish', true, function(){
        state.palaces = state.palaces.filter(function(x){ return x.id !== d.pid; });
        save(); render(); toast('🏚️ Palace demolished');
      });
      break;
    }
    case 'walk-next': actWalkNext(); break;
    case 'walk-prev': actWalkPrev(); break;
    case 'walk-exit': go({ view: 'home' }); break;
    case 'walk-dot': {
      var wp = findPalace(route.pid);
      if (wp){ route.idx = +d.i || 0; wp.walkIndex = route.idx; save(); render(); }
      break;
    }
    case 'remix': remixLocus(); break;
    case 'b-type': b.type = d.t; render(); break;
    case 'b-theme': b.themeId = d.t; render(); break;
    case 'b-generate': {
      var np = generatePalace({ name: b.name, themeId: b.themeId, type: b.type, rawText: b.text });
      if (!np){ toast('Add at least one item first'); break; }
      state.palaces.unshift(np);
      save();
      var nl = lociCount(np), nr = np.rooms.length;
      b = { name: '', type: b.type, themeId: b.themeId, text: '' };
      rq = null;
      go({ view: 'walk', pid: np.id, idx: 0 });
      toast('✨ ' + nl + ' loci placed across ' + nr + ' room' + (nr === 1 ? '' : 's'));
      break;
    }
    case 'reveal': if (rq){ rq.revealed = true; render(); } break;
    case 'grade': applyGrade(+d.g || 3); break;
    case 'export': exportData(); break;
    case 'import-trigger': { var f = $('#import-file'); if (f) f.click(); break; }
    case 'reset-all':
      confirmModal('Erase everything?', 'All palaces, reviews and history will be wiped from this browser. Export a backup first if in doubt.', 'Erase all', true, function(){
        state = defaultState();
        ensureOnboarding();
        save(); go({ view: 'home' });
        toast('🧹 Fresh start');
      });
      break;
  }
});

document.addEventListener('input', function(ev){
  var t = ev.target;
  if (!t || !t.id) return;
  if (t.id === 'b-name') b.name = t.value;
  if (t.id === 'b-text'){
    b.text = t.value;
    var s = $('#b-summary');
    if (s) s.textContent = summaryText();
  }
});

document.addEventListener('change', function(ev){
  if (ev.target && ev.target.id === 'import-file' && ev.target.files && ev.target.files[0]){
    importData(ev.target.files[0]);
    ev.target.value = '';
  }
});

document.addEventListener('keydown', function(ev){
  var tag = (ev.target && ev.target.tagName) || '';
  if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
  if ($('#modal-root').innerHTML){
    if (ev.key === 'Escape') $('#modal-root').innerHTML = '';
    return;
  }
  var rb = ev.target && ev.target.closest ? ev.target.closest('[role="button"][data-act]') : null;
  if (rb && (ev.key === 'Enter' || ev.key === ' ')){ ev.preventDefault(); rb.click(); return; }
  if (route.view === 'walk'){
    if (ev.key === 'ArrowRight') actWalkNext();
    else if (ev.key === 'ArrowLeft') actWalkPrev();
    else if (ev.key === 'Escape') go({ view: 'home' });
  } else if (route.view === 'review' && rq){
    if ((ev.key === ' ' || ev.key === 'Enter') && rq.entries.length && !rq.revealed){
      ev.preventDefault(); rq.revealed = true; render();
    } else if (rq.revealed && rq.entries.length && ['1','2','3','4'].indexOf(ev.key) !== -1){
      applyGrade(+ev.key);
    } else if (ev.key === 'Escape'){
      go({ view: 'home' });
    }
  }
});

// ---------- boot ----------
function init(){
  var app = $('#app');
  if (!IMG || !NUM || !SRS || !SCENES){
    app.innerHTML = '<div class="empty-state">⚠️ Mnemosyne failed to load its engine modules. The file may be corrupted — please re-download it.</div>';
    return;
  }
  state = loadState() || defaultState();
  ensureOnboarding();
  render();
  setInterval(maybeRefresh, 30000);
  window.addEventListener('focus', maybeRefresh);
}
// keep the due badge honest as time passes, without disturbing whatever the user is doing
function maybeRefresh(){
  if (!state) return;
  if ($('#modal-root').innerHTML) return;
  if (route.view === 'builder' || route.view === 'walk') return;
  if (route.view === 'review' && rq){
    if (rq.entries.length) return;
    if (dueEntries(rq.pid).length){ rq = null; render(); return; }
  }
  if (dueEntries().length !== lastRenderedDue) render();
}
init();

})();
