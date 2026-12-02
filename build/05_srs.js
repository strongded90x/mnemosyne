// 05_srs.js — MNEMOSYNE spaced-repetition scheduler (FSRS-inspired, simplified).
//
// Model overview:
//   Each card carries { state, due, stability, difficulty, reps, lapses, lastReview, step }.
//   - state: 'new' -> 'learning' -> 'review'; a lapse in review sends the card to
//     'relearning', which graduates back to 'review'.
//   - stability: memory half-life-ish quantity in DAYS. Retrievability decays as
//     R = exp(ln(0.9) * elapsedDays / stability), i.e. R = 90% exactly when the
//     elapsed time equals the stability.
//   - difficulty: 1..10 (5 = average). Each review nudges it by (3 - grade) * 0.8,
//     clamps to [1,10], then mean-reverts 5% toward 5. Higher difficulty slows
//     stability growth via factor = (11 - difficulty) * 0.18.
//   - Learning/relearning steps (minutes): Again=1m (reset step), Hard=6m,
//     Good=10m then a second Good graduates with stability >= 1 day,
//     Easy graduates immediately with stability >= 4 days.
//   - Review success: stability *= (1 + factor * (grade - 2.5)); Good is
//     guaranteed at least x1.15 growth. Hard interval x0.6 (min 1 day),
//     Easy interval x1.35. Intervals capped at 365 days.
//   - Review Again (lapse): lapses+1, stability = max(0.5, stability * 0.4),
//     state 'relearning', due in 10 minutes.
//   All times are epoch milliseconds supplied by the caller; this module never
//   reads the system clock. Fully deterministic, pure, and mutation-free:
//   review() always returns a brand-new card object.
//
// Grades: 1=Again, 2=Hard, 3=Good, 4=Easy.

window.MNEMO_SRS = (function () {
  var MINUTE = 60000;
  var HOUR = 3600000;
  var DAY = 86400000;
  var MAX_INTERVAL_DAYS = 365;

  var VALID_STATES = { 'new': true, 'learning': true, 'review': true, 'relearning': true };

  function clamp(x, lo, hi) {
    return Math.min(hi, Math.max(lo, x));
  }

  // Coerce to a finite number, else fall back.
  function num(x, fallback) {
    var n = Number(x);
    return (typeof n === 'number' && isFinite(n)) ? n : fallback;
  }

  function newCard(nowMs) {
    var now = num(nowMs, 0);
    return {
      state: 'new',
      due: now,
      stability: 0,
      difficulty: 5,
      reps: 0,
      lapses: 0,
      lastReview: 0,
      step: 0
    };
  }

  // Return a clean, defensive copy of a card; garbage input -> fresh new card.
  function sanitize(card, nowMs) {
    var now = num(nowMs, 0);
    if (!card || typeof card !== 'object') return newCard(now);
    return {
      state: VALID_STATES[card.state] ? card.state : 'new',
      due: num(card.due, now),
      stability: Math.max(0, num(card.stability, 0)),
      difficulty: clamp(num(card.difficulty, 5), 1, 10),
      reps: Math.max(0, Math.floor(num(card.reps, 0))),
      lapses: Math.max(0, Math.floor(num(card.lapses, 0))),
      lastReview: Math.max(0, num(card.lastReview, 0)),
      step: Math.max(0, Math.floor(num(card.step, 0)))
    };
  }

  // Humanize a millisecond delta: 'Nm' under 1h, 'Nh' under 1d, 'Nd' under 30d, else 'N.Nmo'.
  function humanize(ms) {
    var delta = num(ms, 0);
    if (delta < 0) delta = 0;
    var minutes = Math.round(delta / MINUTE);
    if (minutes < 60) return minutes + 'm';
    var hours = Math.round(delta / HOUR);
    if (hours < 24) return hours + 'h';
    var days = Math.round(delta / DAY);
    if (days < 30) return days + 'd';
    var months = Math.round((delta / (30 * DAY)) * 10) / 10;
    return months.toFixed(1) + 'mo';
  }

  function review(card, grade, nowMs) {
    var now = num(nowMs, 0);
    var c = sanitize(card, now);
    var g = clamp(Math.round(num(grade, 3)), 1, 4);

    var next = {
      state: c.state,
      due: c.due,
      stability: c.stability,
      difficulty: c.difficulty,
      reps: c.reps + 1,
      lapses: c.lapses,
      lastReview: now,
      step: c.step
    };

    // ----- Learning / relearning (and brand-new) cards: fixed minute steps -----
    if (c.state === 'new' || c.state === 'learning' || c.state === 'relearning') {
      var stepState = (c.state === 'relearning') ? 'relearning' : 'learning';
      if (g === 1) { // Again: back to the first step
        next.state = stepState;
        next.step = 0;
        next.due = now + 1 * MINUTE;
      } else if (g === 2) { // Hard
        next.state = stepState;
        next.due = now + 6 * MINUTE;
      } else if (g === 3) { // Good
        if (c.step >= 1) {
          // Second consecutive Good: graduate to review.
          next.state = 'review';
          next.stability = Math.max(c.stability, 1); // at least 1 day
          next.step = 0;
          next.due = now + Math.min(next.stability, MAX_INTERVAL_DAYS) * DAY;
        } else {
          next.state = stepState;
          next.step = c.step + 1;
          next.due = now + 10 * MINUTE;
        }
      } else { // Easy: graduate immediately
        next.state = 'review';
        next.stability = Math.max(c.stability, 4); // at least 4 days
        next.step = 0;
        next.due = now + Math.min(next.stability, MAX_INTERVAL_DAYS) * DAY;
      }
      return next;
    }

    // ----- Review state -----
    // Difficulty update: nudge by grade, clamp, then mean-revert 5% toward 5.
    var d2 = clamp(c.difficulty + (3 - g) * 0.8, 1, 10);
    d2 = d2 * 0.95 + 5 * 0.05;
    next.difficulty = d2;

    if (g === 1) { // Lapse
      next.lapses = c.lapses + 1;
      next.state = 'relearning';
      next.stability = Math.max(0.5, c.stability * 0.4);
      next.step = 0;
      next.due = now + 10 * MINUTE;
      return next;
    }

    // Success: grow (or, for Hard, shrink) stability.
    var factor = (11 - d2) * 0.18;
    var s2 = c.stability * (1 + factor * (g - 2.5));
    if (g === 3) s2 = Math.max(s2, c.stability * 1.15); // minimum x1.15 growth on Good
    s2 = Math.max(0.1, s2);

    var intervalDays = s2;
    if (g === 2) intervalDays = Math.max(1, intervalDays * 0.6); // Hard: shorter, min 1 day
    if (g === 4) intervalDays = intervalDays * 1.35;             // Easy: longer
    intervalDays = Math.min(intervalDays, MAX_INTERVAL_DAYS);

    next.state = 'review';
    next.stability = s2;
    next.due = now + intervalDays * DAY;
    return next;
  }

  function retrievability(card, nowMs) {
    var now = num(nowMs, 0);
    var c = sanitize(card, now);
    if (c.state === 'new') return 1;
    if ((c.state === 'review' || c.state === 'relearning') && c.stability > 0) {
      var elapsedDays = Math.max(0, (now - c.lastReview) / DAY);
      var r = Math.exp(Math.log(0.9) * elapsedDays / c.stability);
      return clamp(r, 0, 1);
    }
    return 1; // learning cards (or degenerate stability): assume still fresh
  }

  function previewIntervals(card, nowMs) {
    var now = num(nowMs, 0);
    var out = {};
    for (var g = 1; g <= 4; g++) {
      var r = review(card, g, now); // review() copies; the input is never mutated
      out[g] = humanize(r.due - now);
    }
    return out;
  }

  function nextDueText(card, nowMs) {
    var now = num(nowMs, 0);
    var c = sanitize(card, now);
    if (c.due <= now) return 'due now';
    return 'due in ' + humanize(c.due - now);
  }

  function isDue(card, nowMs) {
    var now = num(nowMs, 0);
    var c = sanitize(card, now);
    return c.due <= now;
  }

  return {
    newCard: newCard,
    review: review,
    retrievability: retrievability,
    previewIntervals: previewIntervals,
    nextDueText: nextDueText,
    isDue: isDue
  };
})();
