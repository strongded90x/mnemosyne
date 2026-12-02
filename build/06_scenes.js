// MNEMOSYNE module 06 — procedural SVG scene engine
// Themes, locus objects, one-point-perspective room renderer, palace thumbnails.
// Pure string-building: no DOM, no network, no timers, no clock, no Math.random.
window.MNEMO_SCENES = (function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* small utilities                                                     */
  /* ------------------------------------------------------------------ */

  function num(v, fb) {
    v = Number(v);
    return Number.isFinite(v) ? v : fb;
  }

  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  function fmt(n) {
    n = num(n, 0);
    var r = Math.round(n * 10) / 10;
    return String(r);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeUid(uid) {
    var s = (uid === undefined || uid === null) ? '' : String(uid);
    s = s.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
    return s || 'mn';
  }

  function safeEmoji(e) {
    if (e === undefined || e === null) return '✦'; // ✦
    var s = String(e)
      .replace(/[<>&"'`]/g, '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim();
    var pts = Array.from(s).slice(0, 8);
    s = pts.join('');
    return s || '✦';
  }

  // deterministic PRNG (mulberry32-style); never reads the clock
  function makeRnd(seed) {
    var s = (Math.floor(Math.abs(num(seed, 1))) + 0x9e3779b9) >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(str) {
    var s = String(str == null ? '' : str);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h = (h ^ s.charCodeAt(i)) >>> 0;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function hexToRgb(h) {
    if (typeof h !== 'string') return null;
    var m = h.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (!m) return null;
    var s = m[1];
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16)
    };
  }

  function mix(a, b, t) {
    var A = hexToRgb(a) || { r: 24, g: 20, b: 32 };
    var B = hexToRgb(b) || A;
    t = clamp(num(t, 0.5), 0, 1);
    function ch(x, y) {
      var v = Math.round(x + (y - x) * t);
      return ('0' + clamp(v, 0, 255).toString(16)).slice(-2);
    }
    return '#' + ch(A.r, B.r) + ch(A.g, B.g) + ch(A.b, B.b);
  }

  var FALLBACK_PALETTE = {
    bg1: '#161020', bg2: '#261a2c',
    wall: '#43293c', wallShade: '#301d2e',
    floor: '#33221b', floorShade: '#241612',
    accent: '#e6a84e', glow: '#ffd98f', line: '#7a5470'
  };

  function normPalette(p) {
    var out = {};
    p = (p && typeof p === 'object') ? p : {};
    for (var k in FALLBACK_PALETTE) {
      out[k] = hexToRgb(p[k]) ? String(p[k]).trim() : FALLBACK_PALETTE[k];
    }
    return out;
  }

  // shared tone set for locus objects
  function tones(P) {
    return {
      dk: mix(P.wallShade, '#000000', 0.42),
      md: P.wall,
      lt: mix(P.wall, P.glow, 0.32),
      ac: P.accent,
      gl: P.glow,
      ln: P.line,
      deep: mix(P.bg1, '#000000', 0.35)
    };
  }

  /* ------------------------------------------------------------------ */
  /* 1. themes                                                           */
  /* ------------------------------------------------------------------ */

  var themes = {
    manor: {
      id: 'manor',
      name: 'The Candlelit Manor',
      tagline: 'A Victorian house that remembers by candlelight.',
      palette: {
        bg1: '#161020', bg2: '#271a2e',
        wall: '#43293c', wallShade: '#2f1d2d',
        floor: '#34221b', floorShade: '#231611',
        accent: '#e6a84e', glow: '#ffd98f', line: '#7a5470'
      },
      roomNames: [
        'The Long Gallery', 'The Candle Study', 'The Velvet Parlour',
        'The Portrait Hall', 'The Winter Library', 'The Clockwork Landing',
        'The Drawing Room', 'The Servants’ Stair', 'The Conservatory',
        'The Attic of Letters'
      ]
    },
    observatory: {
      id: 'observatory',
      name: 'The Night Observatory',
      tagline: 'Where every thought is pinned to a star.',
      palette: {
        bg1: '#090d1d', bg2: '#131b38',
        wall: '#1f2b54', wallShade: '#161f41',
        floor: '#19213f', floorShade: '#111731',
        accent: '#8db4ff', glow: '#d6e5ff', line: '#41538f'
      },
      roomNames: [
        'The Star Chart Room', 'The Meridian Hall', 'The Orrery Chamber',
        'The Lens Gallery', 'The Comet Archive', 'The Equatorial Deck',
        'The Hall of Eclipses', 'The Astrolabe Study', 'The Night Vault'
      ]
    },
    garden: {
      id: 'garden',
      name: 'The Moonlit Garden',
      tagline: 'A walled garden that blooms only in memory.',
      palette: {
        bg1: '#0b130e', bg2: '#152419',
        wall: '#29412f', wallShade: '#1d3023',
        floor: '#213120', floorShade: '#162215',
        accent: '#a9d6a4', glow: '#eaf6c8', line: '#476c4e'
      },
      roomNames: [
        'The Moon Gate', 'The Rose Parterre', 'The Reflecting Pool',
        'The Yew Walk', 'The Herbalist’s Corner', 'The Ivy Cloister',
        'The Sundial Lawn', 'The Fern Grotto', 'The Wisteria Arbor'
      ]
    },
    galleon: {
      id: 'galleon',
      name: 'The Wandering Galleon',
      tagline: 'A creaking ship whose hold is full of recollections.',
      palette: {
        bg1: '#0c1220', bg2: '#192337',
        wall: '#41301f', wallShade: '#2e2217',
        floor: '#3a2c1c', floorShade: '#281d12',
        accent: '#e09a4a', glow: '#ffd089', line: '#6e563a'
      },
      roomNames: [
        'The Captain’s Quarters', 'The Chart Room', 'The Gun Deck',
        'The Crow’s Nest', 'The Forecastle', 'The Hold of Curiosities',
        'The Galley', 'The Quarterdeck', 'The Lantern Deck'
      ]
    },
    temple: {
      id: 'temple',
      name: 'The Overgrown Temple',
      tagline: 'Stone halls where the forest keeps your secrets.',
      palette: {
        bg1: '#0e150f', bg2: '#1a2a1d',
        wall: '#3d4a36', wallShade: '#2c3a2a',
        floor: '#32402c', floorShade: '#243020',
        accent: '#d9b04f', glow: '#bfeaa6', line: '#5d7050'
      },
      roomNames: [
        'The Moss Court', 'The Hall of Roots', 'The Sunken Shrine',
        'The Stone Antechamber', 'The Vine Stair', 'The Whispering Apse',
        'The Offering Terrace', 'The Broken Colonnade', 'The Seed Vault'
      ]
    }
  };

  /* ------------------------------------------------------------------ */
  /* 2. locus objects                                                    */
  /* local box: ~0..160 wide, 0..200 tall, base resting at y = 200       */
  /* ------------------------------------------------------------------ */

  var locusObjects = [
    {
      id: 'statue', name: 'Marble Statue',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<path d="M44 200 L116 200 L110 178 L50 178 Z" fill="' + T.dk + '"/>' +
          '<rect x="46" y="170" width="68" height="9" rx="2" fill="' + T.md + '"/>' +
          '<path d="M52 178 L108 178" stroke="' + T.ln + '" stroke-width="1.5" opacity="0.4"/>' +
          '<path d="M62 170 C58 134 62 112 71 98 L89 98 C98 112 102 134 98 170 Z" fill="' + T.dk + '"/>' +
          '<path d="M73 170 C70 138 72 118 78 102 L82 102 C80 122 79 146 81 170 Z" fill="' + T.md + '" opacity="0.5"/>' +
          '<path d="M66 102 C66 86 72 76 80 76 C88 76 94 86 94 102 Z" fill="' + T.dk + '"/>' +
          '<circle cx="80" cy="66" r="10" fill="' + T.dk + '"/>' +
          '<path d="M92 94 C101 86 106 76 108 66" fill="none" stroke="' + T.dk + '" stroke-width="7" stroke-linecap="round"/>' +
          '<circle cx="110" cy="58" r="12" fill="' + T.gl + '" opacity="0.16"/>' +
          '<circle cx="110" cy="58" r="6.5" fill="' + T.ac + '"/>' +
          '<circle cx="108" cy="56" r="2" fill="' + T.gl + '"/>' +
          '</g>';
      }
    },
    {
      id: 'fireplace', name: 'Hearth',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<path d="M24 200 L24 100 L136 100 L136 200 L118 200 L118 116 L42 116 L42 200 Z" fill="' + T.md + '"/>' +
          '<rect x="16" y="90" width="128" height="11" rx="2" fill="' + T.dk + '"/>' +
          '<path d="M73 101 L87 101 L84 116 L76 116 Z" fill="' + T.dk + '" opacity="0.8"/>' +
          '<path d="M42 200 L42 134 Q80 112 118 134 L118 200 Z" fill="' + T.deep + '"/>' +
          '<circle cx="80" cy="172" r="30" fill="' + T.gl + '" opacity="0.12"/>' +
          '<ellipse cx="80" cy="196" rx="32" ry="9" fill="' + T.gl + '" opacity="0.18"/>' +
          '<rect x="58" y="188" width="44" height="6" rx="3" fill="' + T.dk + '"/>' +
          '<rect x="64" y="182" width="32" height="6" rx="3" fill="' + mix(T.dk, '#000000', 0.2) + '"/>' +
          '<path d="M80 184 C68 172 70 158 80 144 C83 154 90 156 88 166 C95 160 95 152 92 146 C102 158 100 174 90 184 Z" fill="' + T.ac + '"/>' +
          '<path d="M80 184 C75 176 76 166 80 158 C83 166 86 172 83 184 Z" fill="' + T.gl + '"/>' +
          '<rect x="26" y="74" width="5" height="16" rx="2" fill="' + T.lt + '"/>' +
          '<ellipse cx="28.5" cy="70" rx="2.4" ry="4.5" fill="' + T.ac + '"/>' +
          '<circle cx="28.5" cy="70" r="8" fill="' + T.gl + '" opacity="0.15"/>' +
          '<rect x="129" y="74" width="5" height="16" rx="2" fill="' + T.lt + '"/>' +
          '<ellipse cx="131.5" cy="70" rx="2.4" ry="4.5" fill="' + T.ac + '"/>' +
          '<circle cx="131.5" cy="70" r="8" fill="' + T.gl + '" opacity="0.15"/>' +
          '</g>';
      }
    },
    {
      id: 'clock', name: 'Grandfather Clock',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<rect x="54" y="36" width="52" height="164" rx="4" fill="' + T.dk + '"/>' +
          '<path d="M48 40 L80 16 L112 40 Z" fill="' + T.dk + '"/>' +
          '<circle cx="80" cy="13" r="3" fill="' + T.ac + '"/>' +
          '<rect x="50" y="38" width="60" height="7" rx="2" fill="' + T.md + '"/>' +
          '<line x1="60" y1="48" x2="60" y2="186" stroke="' + T.ln + '" stroke-width="1" opacity="0.35"/>' +
          '<line x1="100" y1="48" x2="100" y2="186" stroke="' + T.ln + '" stroke-width="1" opacity="0.35"/>' +
          '<circle cx="80" cy="68" r="17" fill="' + T.lt + '"/>' +
          '<circle cx="80" cy="68" r="17" fill="none" stroke="' + T.ac + '" stroke-width="2"/>' +
          '<path d="M80 53 L80 56 M80 80 L80 83 M65 68 L68 68 M92 68 L95 68" stroke="' + T.dk + '" stroke-width="1.5"/>' +
          '<path d="M80 68 L80 56" stroke="' + T.dk + '" stroke-width="2.5" stroke-linecap="round"/>' +
          '<path d="M80 68 L89 71" stroke="' + T.dk + '" stroke-width="2.5" stroke-linecap="round"/>' +
          '<circle cx="80" cy="68" r="2" fill="' + T.ac + '"/>' +
          '<rect x="66" y="96" width="28" height="78" rx="13" fill="' + T.deep + '"/>' +
          '<line x1="80" y1="98" x2="73" y2="148" stroke="' + T.ac + '" stroke-width="2" opacity="0.9"/>' +
          '<circle cx="73" cy="154" r="13" fill="' + T.gl + '" opacity="0.18"/>' +
          '<circle cx="73" cy="154" r="8" fill="' + T.ac + '"/>' +
          '<rect x="48" y="188" width="64" height="12" rx="2" fill="' + T.md + '"/>' +
          '</g>';
      }
    },
    {
      id: 'mirror', name: 'Standing Mirror',
      svg: function (palette, uid) {
        var T = tones(normPalette(palette));
        var id = safeUid(uid) + '-mg';
        return '<g>' +
          '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="' + T.gl + '" stop-opacity="0.30"/>' +
          '<stop offset="0.45" stop-color="' + T.gl + '" stop-opacity="0.05"/>' +
          '<stop offset="1" stop-color="' + T.gl + '" stop-opacity="0.16"/>' +
          '</linearGradient></defs>' +
          '<path d="M56 200 L74 150" stroke="' + T.dk + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M104 200 L86 150" stroke="' + T.dk + '" stroke-width="5" stroke-linecap="round"/>' +
          '<line x1="62" y1="184" x2="98" y2="184" stroke="' + T.dk + '" stroke-width="3.5"/>' +
          '<ellipse cx="80" cy="92" rx="42" ry="62" fill="' + T.dk + '"/>' +
          '<ellipse cx="80" cy="92" rx="34" ry="53" fill="' + mix(T.deep, '#ffffff', 0.09) + '"/>' +
          '<ellipse cx="80" cy="92" rx="34" ry="53" fill="url(#' + id + ')"/>' +
          '<line x1="64" y1="118" x2="96" y2="60" stroke="' + T.gl + '" stroke-width="5" opacity="0.16" stroke-linecap="round"/>' +
          '<line x1="72" y1="124" x2="100" y2="74" stroke="' + T.gl + '" stroke-width="2.5" opacity="0.25" stroke-linecap="round"/>' +
          '<circle cx="80" cy="26" r="4" fill="' + T.ac + '"/>' +
          '<circle cx="38" cy="92" r="3.5" fill="' + T.ac + '"/>' +
          '<circle cx="122" cy="92" r="3.5" fill="' + T.ac + '"/>' +
          '</g>';
      }
    },
    {
      id: 'chest', name: 'Treasure Chest',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        var strap = mix(T.dk, '#000000', 0.25);
        return '<g>' +
          '<rect x="30" y="148" width="100" height="52" rx="5" fill="' + T.dk + '"/>' +
          '<path d="M30 150 L30 134 Q80 110 130 134 L130 150 Z" fill="' + T.md + '"/>' +
          '<line x1="31" y1="150" x2="129" y2="150" stroke="' + T.gl + '" stroke-width="1.5" opacity="0.35"/>' +
          '<rect x="50" y="148" width="9" height="52" fill="' + strap + '"/>' +
          '<rect x="101" y="148" width="9" height="52" fill="' + strap + '"/>' +
          '<path d="M50 150 L50 126 L59 124 L59 150 Z" fill="' + strap + '"/>' +
          '<path d="M101 150 L101 124 L110 126 L110 150 Z" fill="' + strap + '"/>' +
          '<circle cx="54.5" cy="160" r="1.2" fill="' + T.ln + '" opacity="0.7"/>' +
          '<circle cx="54.5" cy="188" r="1.2" fill="' + T.ln + '" opacity="0.7"/>' +
          '<circle cx="105.5" cy="160" r="1.2" fill="' + T.ln + '" opacity="0.7"/>' +
          '<circle cx="105.5" cy="188" r="1.2" fill="' + T.ln + '" opacity="0.7"/>' +
          '<rect x="71" y="140" width="18" height="22" rx="3" fill="' + T.ac + '"/>' +
          '<circle cx="80" cy="148" r="2.6" fill="' + T.dk + '"/>' +
          '<path d="M78.6 149 L81.4 149 L80.6 157 L79.4 157 Z" fill="' + T.dk + '"/>' +
          '</g>';
      }
    },
    {
      id: 'candelabra', name: 'Candelabra',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        function candle(cx, top) {
          return '<rect x="' + (cx - 3) + '" y="' + top + '" width="6" height="21" rx="2" fill="' + T.lt + '"/>' +
            '<circle cx="' + cx + '" cy="' + (top - 7) + '" r="10" fill="' + T.gl + '" opacity="0.15"/>' +
            '<ellipse cx="' + cx + '" cy="' + (top - 7) + '" rx="3" ry="6.5" fill="' + T.ac + '"/>' +
            '<ellipse cx="' + cx + '" cy="' + (top - 5) + '" rx="1.5" ry="3.2" fill="' + T.gl + '"/>';
        }
        return '<g>' +
          '<path d="M56 200 L104 200 L96 190 L64 190 Z" fill="' + T.dk + '"/>' +
          '<ellipse cx="80" cy="190" rx="17" ry="4" fill="' + T.md + '"/>' +
          '<path d="M80 188 L80 142" stroke="' + T.dk + '" stroke-width="6"/>' +
          '<circle cx="80" cy="160" r="5.5" fill="' + T.dk + '"/>' +
          '<path d="M80 140 C60 138 46 124 46 106" fill="none" stroke="' + T.dk + '" stroke-width="5"/>' +
          '<path d="M80 140 C100 138 114 124 114 106" fill="none" stroke="' + T.dk + '" stroke-width="5"/>' +
          '<line x1="80" y1="142" x2="80" y2="102" stroke="' + T.dk + '" stroke-width="5"/>' +
          '<ellipse cx="46" cy="104" rx="7" ry="2.5" fill="' + T.md + '"/>' +
          '<ellipse cx="80" cy="100" rx="7" ry="2.5" fill="' + T.md + '"/>' +
          '<ellipse cx="114" cy="104" rx="7" ry="2.5" fill="' + T.md + '"/>' +
          candle(46, 82) + candle(80, 78) + candle(114, 82) +
          '</g>';
      }
    },
    {
      id: 'armchair', name: 'Wingback Armchair',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<path d="M44 172 L44 92 Q44 70 66 70 L94 70 Q116 70 116 92 L116 172 Z" fill="' + T.dk + '"/>' +
          '<path d="M52 160 L52 96 Q52 78 68 78 L92 78 Q108 78 108 96 L108 160 Z" fill="' + T.md + '" opacity="0.25"/>' +
          '<path d="M44 156 C28 146 24 116 34 92 L44 98 Z" fill="' + T.dk + '"/>' +
          '<path d="M116 156 C132 146 136 116 126 92 L116 98 Z" fill="' + T.dk + '"/>' +
          '<circle cx="80" cy="100" r="1.8" fill="' + T.ln + '" opacity="0.6"/>' +
          '<circle cx="68" cy="116" r="1.8" fill="' + T.ln + '" opacity="0.6"/>' +
          '<circle cx="92" cy="116" r="1.8" fill="' + T.ln + '" opacity="0.6"/>' +
          '<circle cx="80" cy="132" r="1.8" fill="' + T.ln + '" opacity="0.6"/>' +
          '<rect x="40" y="146" width="80" height="20" rx="9" fill="' + T.md + '"/>' +
          '<path d="M34 188 L34 170 Q34 162 42 162 L118 162 Q126 162 126 170 L126 188 Z" fill="' + T.dk + '"/>' +
          '<ellipse cx="40" cy="150" rx="9" ry="13" fill="' + T.md + '"/>' +
          '<ellipse cx="120" cy="150" rx="9" ry="13" fill="' + T.md + '"/>' +
          '<path d="M104 140 L126 140 L126 164 L116 156 L108 160 Z" fill="' + T.ac + '" opacity="0.92"/>' +
          '<path d="M42 188 L38 200" stroke="' + T.dk + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M118 188 L122 200" stroke="' + T.dk + '" stroke-width="5" stroke-linecap="round"/>' +
          '</g>';
      }
    },
    {
      id: 'globe', name: 'Celestial Globe',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<ellipse cx="80" cy="195" rx="24" ry="5" fill="' + T.dk + '"/>' +
          '<path d="M76 194 L78 166 L82 166 L84 194 Z" fill="' + T.dk + '"/>' +
          '<path d="M44 112 C40 150 58 170 80 170" fill="none" stroke="' + T.dk + '" stroke-width="4"/>' +
          '<circle cx="80" cy="112" r="42" fill="' + T.md + '"/>' +
          '<path d="M58 96 C66 86 80 84 88 92 C84 100 72 104 64 104 Z" fill="' + T.dk + '" opacity="0.75"/>' +
          '<path d="M86 118 C98 112 108 116 110 124 C102 132 90 132 84 128 Z" fill="' + T.dk + '" opacity="0.75"/>' +
          '<path d="M62 124 C68 120 76 122 78 128 C72 134 64 132 60 128 Z" fill="' + T.dk + '" opacity="0.75"/>' +
          '<ellipse cx="80" cy="112" rx="42" ry="12" fill="none" stroke="' + T.ln + '" stroke-width="1.2" opacity="0.5" transform="rotate(-18 80 112)"/>' +
          '<circle cx="80" cy="112" r="47" fill="none" stroke="' + T.ac + '" stroke-width="2.2" opacity="0.85"/>' +
          '<circle cx="64" cy="68" r="3.5" fill="' + T.ac + '"/>' +
          '<circle cx="96" cy="156" r="3.5" fill="' + T.ac + '"/>' +
          '<path d="M52 92 A42 42 0 0 1 76 72" fill="none" stroke="' + T.gl + '" stroke-width="5" opacity="0.22" stroke-linecap="round"/>' +
          '</g>';
      }
    },
    {
      id: 'harp', name: 'Concert Harp',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        var strings = '';
        for (var i = 0; i < 7; i++) {
          var t = i / 6;
          strings += '<line x1="' + fmt(70 + 36 * t) + '" y1="' + fmt(60 + 10 * t) +
            '" x2="' + fmt(90 + 14 * t) + '" y2="' + fmt(182 - 98 * t) +
            '" stroke="' + T.gl + '" stroke-width="1" opacity="' + fmt(0.45 + t * 0.3) + '"/>';
        }
        return '<g>' +
          '<path d="M44 200 L116 200 L108 188 L52 188 Z" fill="' + T.dk + '"/>' +
          '<path d="M100 190 L112 72 L98 76 L86 186 Z" fill="' + T.md + '"/>' +
          strings +
          '<path d="M58 190 C50 150 52 104 66 64" fill="none" stroke="' + T.dk + '" stroke-width="8" stroke-linecap="round"/>' +
          '<path d="M66 64 C76 46 98 48 112 72" fill="none" stroke="' + T.dk + '" stroke-width="8" stroke-linecap="round"/>' +
          '<circle cx="64" cy="60" r="5" fill="' + T.ac + '"/>' +
          '<circle cx="78" cy="55" r="1.4" fill="' + T.ln + '"/>' +
          '<circle cx="88" cy="54" r="1.4" fill="' + T.ln + '"/>' +
          '<circle cx="98" cy="57" r="1.4" fill="' + T.ln + '"/>' +
          '<circle cx="106" cy="63" r="1.4" fill="' + T.ln + '"/>' +
          '</g>';
      }
    },
    {
      id: 'fountain', name: 'Stone Fountain',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        var water = mix(normPalette(palette).bg2, T.gl, 0.3);
        return '<g>' +
          '<ellipse cx="80" cy="189" rx="54" ry="11" fill="' + T.dk + '"/>' +
          '<rect x="26" y="178" width="108" height="12" rx="6" fill="' + T.md + '"/>' +
          '<ellipse cx="80" cy="178" rx="48" ry="8" fill="' + water + '" opacity="0.95"/>' +
          '<ellipse cx="80" cy="178" rx="40" ry="6" fill="' + T.gl + '" opacity="0.15"/>' +
          '<path d="M72 176 L70 140 L90 140 L88 176 Z" fill="' + T.dk + '"/>' +
          '<path d="M50 132 Q80 152 110 132 L106 126 L54 126 Z" fill="' + T.md + '"/>' +
          '<ellipse cx="80" cy="127" rx="27" ry="5" fill="' + water + '" opacity="0.9"/>' +
          '<rect x="77.5" y="100" width="5" height="28" fill="' + T.dk + '"/>' +
          '<circle cx="80" cy="98" r="4" fill="' + T.ac + '"/>' +
          '<path d="M80 100 C62 104 54 140 62 176" fill="none" stroke="' + T.gl + '" stroke-width="2.2" opacity="0.75"/>' +
          '<path d="M80 100 C98 104 106 140 98 176" fill="none" stroke="' + T.gl + '" stroke-width="2.2" opacity="0.75"/>' +
          '<line x1="80" y1="104" x2="80" y2="124" stroke="' + T.gl + '" stroke-width="2" opacity="0.6"/>' +
          '<circle cx="58" cy="150" r="1.6" fill="' + T.gl + '" opacity="0.8"/>' +
          '<circle cx="102" cy="150" r="1.6" fill="' + T.gl + '" opacity="0.8"/>' +
          '<circle cx="64" cy="168" r="1.6" fill="' + T.gl + '" opacity="0.8"/>' +
          '<circle cx="96" cy="168" r="1.6" fill="' + T.gl + '" opacity="0.8"/>' +
          '</g>';
      }
    },
    {
      id: 'telescope', name: 'Brass Telescope',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<path d="M80 134 L50 200" stroke="' + T.dk + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M80 134 L110 200" stroke="' + T.dk + '" stroke-width="5" stroke-linecap="round"/>' +
          '<line x1="80" y1="134" x2="80" y2="198" stroke="' + T.dk + '" stroke-width="4"/>' +
          '<line x1="62" y1="172" x2="98" y2="172" stroke="' + T.dk + '" stroke-width="2.5" opacity="0.8"/>' +
          '<g transform="rotate(-32 80 132)">' +
          '<rect x="34" y="123" width="118" height="18" rx="7" fill="' + T.md + '"/>' +
          '<rect x="58" y="121" width="7" height="22" rx="2" fill="' + T.dk + '"/>' +
          '<rect x="110" y="121" width="7" height="22" rx="2" fill="' + T.dk + '"/>' +
          '<rect x="24" y="127" width="12" height="10" rx="2" fill="' + T.dk + '"/>' +
          '<rect x="148" y="120" width="6" height="24" rx="2" fill="' + T.ac + '"/>' +
          '</g>' +
          '<circle cx="80" cy="132" r="7" fill="' + T.dk + '"/>' +
          '<circle cx="150" cy="74" r="8" fill="' + T.gl + '" opacity="0.2"/>' +
          '<path d="M150 66 L150 82 M142 74 L158 74" stroke="' + T.gl + '" stroke-width="1.5" opacity="0.8"/>' +
          '<circle cx="150" cy="74" r="2.2" fill="' + T.gl + '"/>' +
          '</g>';
      }
    },
    {
      id: 'bookshelf', name: 'Bookshelf',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        var cols = [
          mix(T.md, '#000000', 0.15),
          mix(T.md, T.gl, 0.22),
          mix(T.ln, T.md, 0.4),
          T.ac
        ];
        var pattern = [0, 1, 0, 2, 1, 0, 3, 1, 0, 2];
        var widths = [9, 7, 11, 8, 10, 7, 9];
        var books = '';
        for (var r = 0; r < 3; r++) {
          var shelfY = 86 + r * 48;
          var x = 39, bi = 0;
          var maxX = (r === 1) ? 98 : 118;
          while (true) {
            var w = widths[(bi + r * 2) % widths.length];
            if (x + w > maxX) break;
            var h = 24 + ((bi * 5 + r * 7) % 14);
            var c = cols[pattern[(bi + r * 3) % pattern.length]];
            books += '<rect x="' + x + '" y="' + (shelfY - h) + '" width="' + w + '" height="' + h + '" rx="1.5" fill="' + c + '"/>';
            x += w + 2;
            bi++;
          }
        }
        return '<g>' +
          '<rect x="28" y="30" width="104" height="170" fill="' + T.dk + '"/>' +
          '<rect x="22" y="24" width="116" height="10" rx="2" fill="' + T.md + '"/>' +
          '<rect x="36" y="40" width="88" height="148" fill="' + T.deep + '"/>' +
          books +
          '<rect x="100" y="129" width="22" height="4.5" rx="1" fill="' + cols[1] + '"/>' +
          '<rect x="102" y="124" width="19" height="4.5" rx="1" fill="' + cols[2] + '"/>' +
          '<circle cx="111" cy="119" r="7" fill="' + T.gl + '" opacity="0.18"/>' +
          '<circle cx="111" cy="119" r="4" fill="' + T.ac + '"/>' +
          '<rect x="36" y="86" width="88" height="5" fill="' + mix(T.md, '#000000', 0.05) + '"/>' +
          '<rect x="36" y="134" width="88" height="5" fill="' + mix(T.md, '#000000', 0.05) + '"/>' +
          '<rect x="36" y="182" width="88" height="5" fill="' + mix(T.md, '#000000', 0.05) + '"/>' +
          '<rect x="24" y="192" width="112" height="8" fill="' + T.dk + '"/>' +
          '</g>';
      }
    },
    {
      id: 'urn', name: 'Garden Urn',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<path d="M60 200 L100 200 L93 188 L67 188 Z" fill="' + T.dk + '"/>' +
          '<rect x="73" y="178" width="14" height="11" fill="' + T.dk + '"/>' +
          '<path d="M52 122 C36 116 32 138 50 144" fill="none" stroke="' + T.dk + '" stroke-width="5"/>' +
          '<path d="M108 122 C124 116 128 138 110 144" fill="none" stroke="' + T.dk + '" stroke-width="5"/>' +
          '<path d="M50 128 C50 160 62 180 80 180 C98 180 110 160 110 128 C110 116 100 108 80 108 C60 108 50 116 50 128 Z" fill="' + T.md + '"/>' +
          '<path d="M50 128 C50 160 62 180 80 180 C70 168 64 148 66 112 C56 116 50 120 50 128 Z" fill="' + T.dk + '" opacity="0.35"/>' +
          '<path d="M52 136 Q80 148 108 136" fill="none" stroke="' + T.ac + '" stroke-width="2.5" opacity="0.9"/>' +
          '<circle cx="68" cy="141" r="1.3" fill="' + T.gl + '" opacity="0.7"/>' +
          '<circle cx="80" cy="143" r="1.3" fill="' + T.gl + '" opacity="0.7"/>' +
          '<circle cx="92" cy="141" r="1.3" fill="' + T.gl + '" opacity="0.7"/>' +
          '<rect x="71" y="96" width="18" height="13" fill="' + T.dk + '"/>' +
          '<rect x="63" y="89" width="34" height="8" rx="3" fill="' + T.dk + '"/>' +
          '<path d="M80 89 C74 74 62 66 48 66" fill="none" stroke="' + T.md + '" stroke-width="2"/>' +
          '<ellipse cx="58" cy="68" rx="6" ry="2.6" fill="' + T.md + '" transform="rotate(-15 58 68)"/>' +
          '<ellipse cx="70" cy="76" rx="5" ry="2.3" fill="' + T.md + '" transform="rotate(-30 70 76)"/>' +
          '<path d="M80 89 C88 72 100 64 114 66" fill="none" stroke="' + T.md + '" stroke-width="2"/>' +
          '<ellipse cx="102" cy="68" rx="6" ry="2.6" fill="' + T.md + '" transform="rotate(15 102 68)"/>' +
          '<ellipse cx="90" cy="76" rx="5" ry="2.3" fill="' + T.md + '" transform="rotate(30 90 76)"/>' +
          '<line x1="80" y1="89" x2="80" y2="70" stroke="' + T.md + '" stroke-width="2"/>' +
          '<circle cx="80" cy="66" r="3.5" fill="' + T.ac + '"/>' +
          '</g>';
      }
    },
    {
      id: 'armor', name: 'Suit of Armor',
      svg: function (palette) {
        var T = tones(normPalette(palette));
        return '<g>' +
          '<line x1="118" y1="198" x2="118" y2="58" stroke="' + T.dk + '" stroke-width="3.5"/>' +
          '<path d="M118 58 C108 50 108 36 118 26 C128 36 128 50 118 58 Z" fill="' + T.md + '"/>' +
          '<circle cx="118" cy="24" r="2.5" fill="' + T.ac + '"/>' +
          '<rect x="40" y="190" width="80" height="10" rx="2" fill="' + T.dk + '"/>' +
          '<path d="M64 188 L62 150 L74 150 L74 188 Z" fill="' + T.md + '"/>' +
          '<path d="M86 188 L86 150 L98 150 L96 188 Z" fill="' + T.md + '"/>' +
          '<path d="M58 150 L102 150 L96 124 L64 124 Z" fill="' + T.dk + '"/>' +
          '<path d="M62 124 C58 100 64 88 80 88 C96 88 102 100 98 124 Z" fill="' + T.md + '"/>' +
          '<path d="M80 92 L80 122" stroke="' + T.dk + '" stroke-width="1.5" opacity="0.7"/>' +
          '<ellipse cx="58" cy="96" rx="12" ry="9" fill="' + T.dk + '"/>' +
          '<ellipse cx="102" cy="96" rx="12" ry="9" fill="' + T.dk + '"/>' +
          '<path d="M52 102 L47 140" stroke="' + T.md + '" stroke-width="7" stroke-linecap="round"/>' +
          '<path d="M108 102 L113 140" stroke="' + T.md + '" stroke-width="7" stroke-linecap="round"/>' +
          '<circle cx="46" cy="146" r="4.5" fill="' + T.dk + '"/>' +
          '<circle cx="114" cy="146" r="4.5" fill="' + T.dk + '"/>' +
          '<path d="M68 84 L68 64 Q68 52 80 52 Q92 52 92 64 L92 84 Z" fill="' + T.md + '"/>' +
          '<rect x="70" y="66" width="20" height="3.5" rx="1.5" fill="' + T.dk + '"/>' +
          '<rect x="73" y="66.8" width="14" height="2" fill="' + T.gl + '" opacity="0.85"/>' +
          '<path d="M80 52 C78 38 86 30 98 28 C90 38 88 46 86 52 Z" fill="' + T.ac + '"/>' +
          '</g>';
      }
    }
  ];

  var objById = {};
  for (var oi = 0; oi < locusObjects.length; oi++) {
    objById[locusObjects[oi].id] = locusObjects[oi];
  }

  /* ------------------------------------------------------------------ */
  /* scene decoration helpers                                            */
  /* ------------------------------------------------------------------ */

  function starsStr(rnd, x0, y0, w, h, count, color) {
    var s = '';
    for (var i = 0; i < count; i++) {
      var x = x0 + rnd() * w;
      var y = y0 + rnd() * h;
      var r = 0.7 + rnd() * 1.1;
      var o = 0.35 + rnd() * 0.6;
      s += '<circle cx="' + fmt(x) + '" cy="' + fmt(y) + '" r="' + fmt(r) +
        '" fill="' + color + '" opacity="' + fmt(o) + '"/>';
    }
    return s;
  }

  function motesStr(rnd, x0, y0, w, h, count, color) {
    var s = '';
    for (var i = 0; i < count; i++) {
      var x = x0 + rnd() * w;
      var y = y0 + rnd() * h;
      var r = 1 + rnd() * 1.2;
      s += '<circle cx="' + fmt(x) + '" cy="' + fmt(y) + '" r="' + fmt(r * 4) +
        '" fill="' + color + '" opacity="0.07"/>' +
        '<circle cx="' + fmt(x) + '" cy="' + fmt(y) + '" r="' + fmt(r) +
        '" fill="' + color + '" opacity="' + fmt(0.55 + rnd() * 0.35) + '"/>';
    }
    return s;
  }

  function vineStr(x0, y0, len, dir, P, rnd) {
    var leafFill = mix(P.wall, P.glow, 0.28);
    var stem = mix(P.wallShade, '#000000', 0.2);
    var seg = Math.max(3, Math.round(len / 26));
    var d = 'M' + fmt(x0) + ' ' + fmt(y0);
    var x = x0, y = y0;
    var leaves = '';
    for (var i = 0; i < seg; i++) {
      var nx = x + (rnd() - 0.5) * 18 + dir * 4;
      var ny = y + len / seg;
      d += ' Q' + fmt(x + (rnd() - 0.5) * 14) + ' ' + fmt(y + (len / seg) * 0.5) +
        ' ' + fmt(nx) + ' ' + fmt(ny);
      var ang = Math.round(-40 + rnd() * 80);
      leaves += '<ellipse cx="' + fmt(nx + (rnd() < 0.5 ? -5 : 5)) + '" cy="' + fmt(ny - 4) +
        '" rx="4.5" ry="2" fill="' + leafFill + '" opacity="0.75" transform="rotate(' +
        ang + ' ' + fmt(nx) + ' ' + fmt(ny - 4) + ')"/>';
      x = nx; y = ny;
    }
    return '<path d="' + d + '" fill="none" stroke="' + stem + '" stroke-width="2"/>' + leaves;
  }

  function floorLinesStr(P) {
    var s = '';
    var xs = [250, 350, 450, 550, 650];
    for (var i = 0; i < xs.length; i++) {
      var fx = 450 + (xs[i] - 450) * 1.5;
      s += '<line x1="' + xs[i] + '" y1="330" x2="' + fmt(fx) +
        '" y2="520" stroke="' + P.line + '" stroke-width="1.2" opacity="0.18"/>';
    }
    var ys = [388, 452];
    for (var j = 0; j < ys.length; j++) {
      var t = (ys[j] - 330) / 190;
      var half = 300 + t * 150;
      s += '<line x1="' + fmt(450 - half) + '" y1="' + ys[j] + '" x2="' + fmt(450 + half) +
        '" y2="' + ys[j] + '" stroke="' + P.line + '" stroke-width="1" opacity="0.12"/>';
    }
    return s;
  }

  function ceilLinesStr(P) {
    var s = '';
    var xs = [300, 450, 600];
    for (var i = 0; i < xs.length; i++) {
      var fx = 450 + (xs[i] - 450) * 1.5;
      s += '<line x1="' + xs[i] + '" y1="60" x2="' + fmt(fx) +
        '" y2="0" stroke="' + P.line + '" stroke-width="1" opacity="0.1"/>';
    }
    return s;
  }

  function moonStr(cx, cy, r, U) {
    return '<circle cx="' + fmt(cx) + '" cy="' + fmt(cy) + '" r="' + fmt(r * 2.3) +
      '" fill="url(#' + U + '-halo)"/>' +
      '<circle cx="' + fmt(cx) + '" cy="' + fmt(cy) + '" r="' + fmt(r) +
      '" fill="url(#' + U + '-moon)"/>';
  }

  /* per-theme backdrop: returns { wall: svg-behind-floor, front: svg-over-floor } */
  function backdropFor(themeKey, P, U, rnd) {
    var fr = mix(P.wallShade, '#000000', 0.35); // dark frame / silhouette tone
    var deep = mix(P.bg1, '#000000', 0.3);
    var s = '';
    var front = '';

    if (themeKey === 'observatory') {
      // grand circular aperture onto the night sky
      s += '<circle cx="450" cy="192" r="106" fill="' + fr + '"/>';
      s += '<circle cx="450" cy="192" r="92" fill="url(#' + U + '-sky)"/>';
      s += starsStr(rnd, 372, 118, 156, 148, 26, P.glow);
      s += '<line x1="395" y1="135" x2="425" y2="155" stroke="' + P.glow + '" stroke-width="1.5" opacity="0.6"/>';
      s += '<circle cx="425" cy="155" r="2.2" fill="' + P.glow + '"/>';
      s += '<circle cx="492" cy="156" r="13" fill="' + mix(P.accent, '#ffffff', 0.12) + '"/>';
      s += '<ellipse cx="492" cy="156" rx="23" ry="6.5" fill="none" stroke="' + P.glow +
        '" stroke-width="2" opacity="0.8" transform="rotate(-18 492 156)"/>';
      s += '<line x1="450" y1="100" x2="450" y2="284" stroke="' + fr + '" stroke-width="5"/>';
      s += '<line x1="358" y1="192" x2="542" y2="192" stroke="' + fr + '" stroke-width="5"/>';
      s += '<circle cx="450" cy="192" r="99" fill="none" stroke="' + P.line + '" stroke-width="1.5" opacity="0.5"/>';
      for (var b = 0; b < 8; b++) {
        var a = b * Math.PI / 4;
        s += '<circle cx="' + fmt(450 + 99 * Math.cos(a)) + '" cy="' + fmt(192 + 99 * Math.sin(a)) +
          '" r="2" fill="' + P.accent + '" opacity="0.6"/>';
      }
      // hanging armillary sphere
      s += '<line x1="235" y1="20" x2="235" y2="122" stroke="' + fr + '" stroke-width="2"/>';
      s += '<circle cx="235" cy="148" r="26" fill="none" stroke="' + P.accent + '" stroke-width="2" opacity="0.85"/>';
      s += '<ellipse cx="235" cy="148" rx="26" ry="9" fill="none" stroke="' + P.accent + '" stroke-width="1.6" opacity="0.6"/>';
      s += '<ellipse cx="235" cy="148" rx="26" ry="9" fill="none" stroke="' + P.accent +
        '" stroke-width="1.6" opacity="0.6" transform="rotate(60 235 148)"/>';
      s += '<circle cx="235" cy="148" r="10" fill="' + P.glow + '" opacity="0.18"/>';
      s += '<circle cx="235" cy="148" r="4" fill="' + P.glow + '"/>';
      // wall constellation
      var px = 0, py = 0, cons = '', dots = '';
      for (var c = 0; c < 6; c++) {
        var nx = 628 + rnd() * 96;
        var ny = 128 + rnd() * 104;
        if (c > 0) {
          cons += '<line x1="' + fmt(px) + '" y1="' + fmt(py) + '" x2="' + fmt(nx) + '" y2="' + fmt(ny) +
            '" stroke="' + P.glow + '" stroke-width="1" opacity="0.3"/>';
        }
        dots += '<circle cx="' + fmt(nx) + '" cy="' + fmt(ny) + '" r="1.7" fill="' + P.glow + '" opacity="0.85"/>';
        px = nx; py = ny;
      }
      s += cons + dots;

    } else if (themeKey === 'garden') {
      // stone coursing on the wall
      for (var row = 0; row < 5; row++) {
        var ry = 104 + row * 44;
        s += '<line x1="150" y1="' + ry + '" x2="750" y2="' + ry + '" stroke="' + P.line +
          '" stroke-width="1" opacity="0.12"/>';
        for (var tx = 150 + (row % 2) * 45 + 45; tx < 750; tx += 90) {
          s += '<line x1="' + tx + '" y1="' + ry + '" x2="' + tx + '" y2="' + (ry + 26) +
            '" stroke="' + P.line + '" stroke-width="1" opacity="0.09"/>';
        }
      }
      // circular moon gate
      s += '<circle cx="450" cy="208" r="100" fill="' + mix(P.wall, '#000000', 0.3) + '"/>';
      s += '<clipPath id="' + U + '-gate"><circle cx="450" cy="208" r="87"/></clipPath>';
      s += '<g clip-path="url(#' + U + '-gate)">';
      s += '<rect x="363" y="121" width="174" height="174" fill="url(#' + U + '-sky)"/>';
      s += starsStr(rnd, 372, 128, 156, 90, 14, P.glow);
      s += moonStr(482, 170, 24, U);
      s += '<path d="M363 268 C400 252 420 258 450 266 C480 258 510 250 537 262 L537 296 L363 296 Z" fill="' + deep + '"/>';
      s += '<path d="M398 268 C394 244 396 230 401 222 C406 230 408 244 404 268 Z" fill="' + deep + '"/>';
      s += '<path d="M505 264 C501 242 503 230 508 223 C513 230 515 242 511 264 Z" fill="' + deep + '"/>';
      s += '<ellipse cx="450" cy="270" rx="80" ry="10" fill="' + P.glow + '" opacity="0.08"/>';
      s += '</g>';
      s += '<circle cx="450" cy="208" r="87" fill="none" stroke="' + mix(P.wall, P.glow, 0.2) +
        '" stroke-width="3" opacity="0.6"/>';
      s += '<path d="M396 300 L504 300 L514 330 L386 330 Z" fill="' + mix(P.wall, '#000000', 0.4) + '"/>';
      // hanging ivy
      s += vineStr(195, 60, 96, 1, P, rnd);
      s += vineStr(265, 60, 70, -1, P, rnd);
      s += vineStr(630, 60, 110, -1, P, rnd);
      s += vineStr(706, 60, 76, 1, P, rnd);
      front = motesStr(rnd, 180, 300, 540, 180, 9, P.glow);

    } else if (themeKey === 'galleon') {
      // hull planking and ribs
      for (var pl = 0; pl < 10; pl++) {
        var ply = 84 + pl * 26;
        s += '<line x1="150" y1="' + ply + '" x2="750" y2="' + ply + '" stroke="' + P.line +
          '" stroke-width="1" opacity="0.15"/>';
      }
      s += '<path d="M170 60 C160 150 160 240 170 330" fill="none" stroke="' + fr + '" stroke-width="6" opacity="0.8"/>';
      s += '<path d="M730 60 C740 150 740 240 730 330" fill="none" stroke="' + fr + '" stroke-width="6" opacity="0.8"/>';
      // three stern windows onto the sea
      var cxs = [330, 450, 570];
      for (var wi = 0; wi < 3; wi++) {
        var wx = cxs[wi] - 45;
        s += '<rect x="' + wx + '" y="128" width="90" height="96" rx="10" fill="' + fr + '"/>';
        s += '<rect x="' + (wx + 7) + '" y="135" width="76" height="82" rx="7" fill="url(#' + U + '-sky)"/>';
        s += starsStr(rnd, wx + 12, 140, 66, 40, 5, P.glow);
        if (wi === 1) s += moonStr(466, 156, 13, U);
        s += '<line x1="' + (wx + 7) + '" y1="188" x2="' + (wx + 83) + '" y2="188" stroke="' +
          mix(P.glow, P.bg2, 0.5) + '" stroke-width="1.5" opacity="0.7"/>';
        s += '<path d="M' + (wx + 11) + ' 198 Q' + (wx + 19) + ' 195 ' + (wx + 27) + ' 198" fill="none" stroke="' +
          P.glow + '" stroke-width="1.2" opacity="0.35"/>';
        s += '<path d="M' + (wx + 45) + ' 206 Q' + (wx + 53) + ' 203 ' + (wx + 61) + ' 206" fill="none" stroke="' +
          P.glow + '" stroke-width="1.2" opacity="0.3"/>';
        s += '<line x1="' + cxs[wi] + '" y1="135" x2="' + cxs[wi] + '" y2="217" stroke="' + fr + '" stroke-width="4"/>';
        s += '<line x1="' + (wx + 7) + '" y1="176" x2="' + (wx + 83) + '" y2="176" stroke="' + fr + '" stroke-width="4"/>';
      }
      // hanging lantern
      s += '<line x1="235" y1="22" x2="235" y2="120" stroke="' + fr + '" stroke-width="2"/>';
      s += '<circle cx="235" cy="140" r="46" fill="url(#' + U + '-halo)"/>';
      s += '<path d="M225 120 L245 120 L241 112 L229 112 Z" fill="' + fr + '"/>';
      s += '<rect x="222" y="120" width="26" height="36" rx="4" fill="' + fr + '"/>';
      s += '<rect x="226" y="126" width="18" height="24" rx="2" fill="' + P.accent + '" opacity="0.9"/>';
      s += '<line x1="231" y1="126" x2="231" y2="150" stroke="' + fr + '" stroke-width="1.5"/>';
      s += '<line x1="239" y1="126" x2="239" y2="150" stroke="' + fr + '" stroke-width="1.5"/>';
      // rigging
      s += '<line x1="158" y1="62" x2="36" y2="430" stroke="' + fr + '" stroke-width="2.5" opacity="0.7"/>';
      s += '<line x1="196" y1="60" x2="96" y2="470" stroke="' + fr + '" stroke-width="2.5" opacity="0.7"/>';
      s += '<line x1="128.8" y1="150" x2="174" y2="150" stroke="' + fr + '" stroke-width="1.5" opacity="0.5"/>';
      s += '<line x1="102.3" y1="230" x2="154.5" y2="230" stroke="' + fr + '" stroke-width="1.5" opacity="0.5"/>';
      s += '<line x1="75.8" y1="310" x2="135" y2="310" stroke="' + fr + '" stroke-width="1.5" opacity="0.5"/>';
      s += '<line x1="742" y1="62" x2="862" y2="420" stroke="' + fr + '" stroke-width="2.5" opacity="0.7"/>';

    } else if (themeKey === 'temple') {
      var moss = mix(P.wall, P.glow, 0.3);
      // mossy corners and cracks
      s += '<path d="M150 60 Q210 78 270 64 Q230 92 150 86 Z" fill="' + moss + '" opacity="0.32"/>';
      s += '<path d="M750 60 Q690 78 630 64 Q670 92 750 86 Z" fill="' + moss + '" opacity="0.32"/>';
      s += '<path d="M250 60 L262 120 L254 168" fill="none" stroke="' + mix(P.wallShade, '#000000', 0.4) +
        '" stroke-width="1.5" opacity="0.7"/>';
      s += '<path d="M660 80 L648 138 L658 190" fill="none" stroke="' + mix(P.wallShade, '#000000', 0.4) +
        '" stroke-width="1.5" opacity="0.7"/>';
      // glyph columns
      for (var g = 0; g < 6; g++) {
        var gy = 150 + g * 26;
        s += '<rect x="316" y="' + gy + '" width="9" height="9" rx="1" fill="' + P.accent +
          '" opacity="0.3" transform="rotate(45 320.5 ' + (gy + 4.5) + ')"/>';
        s += '<rect x="576" y="' + (gy + 12) + '" width="9" height="9" rx="1" fill="' + P.accent +
          '" opacity="0.3" transform="rotate(45 580.5 ' + (gy + 16.5) + ')"/>';
      }
      // broken doorway onto the forest
      s += '<rect x="370" y="118" width="34" height="212" fill="' + fr + '"/>';
      s += '<rect x="496" y="118" width="34" height="212" fill="' + fr + '"/>';
      s += '<clipPath id="' + U + '-door"><rect x="404" y="126" width="92" height="204"/></clipPath>';
      s += '<g clip-path="url(#' + U + '-door)">';
      s += '<rect x="404" y="126" width="92" height="204" fill="url(#' + U + '-sky)"/>';
      s += '<circle cx="420" cy="150" r="18" fill="' + deep + '" opacity="0.9"/>';
      s += '<circle cx="470" cy="142" r="22" fill="' + deep + '" opacity="0.9"/>';
      s += '<path d="M404 126 L496 126 L496 168 C470 150 430 156 404 144 Z" fill="' + deep + '"/>';
      s += '<line x1="428" y1="330" x2="424" y2="170" stroke="' + deep + '" stroke-width="5"/>';
      s += '<line x1="472" y1="330" x2="478" y2="186" stroke="' + deep + '" stroke-width="4"/>';
      s += '<path d="M414 126 L444 126 L424 330 L398 330 Z" fill="' + P.glow + '" opacity="0.1"/>';
      s += '<path d="M462 126 L480 126 L500 330 L478 330 Z" fill="' + P.glow + '" opacity="0.07"/>';
      s += '<path d="M438 296 L462 296 L462 268 Q462 258 450 258 Q438 258 438 268 Z" fill="' +
        mix(P.bg1, '#000000', 0.4) + '"/>';
      s += '<circle cx="450" cy="272" r="10" fill="' + P.glow + '" opacity="0.2"/>';
      s += '<circle cx="445" cy="272" r="1.8" fill="' + P.accent + '"/>';
      s += '<circle cx="455" cy="272" r="1.8" fill="' + P.accent + '"/>';
      s += '<ellipse cx="450" cy="320" rx="60" ry="12" fill="' + P.glow + '" opacity="0.08"/>';
      s += '</g>';
      s += '<g transform="rotate(-2.5 450 112)"><rect x="356" y="98" width="188" height="28" rx="3" fill="' + fr + '"/>' +
        '<rect x="390" y="107" width="9" height="9" rx="1" fill="' + P.accent + '" opacity="0.5"/>' +
        '<rect x="428" y="107" width="9" height="9" rx="1" fill="' + P.accent + '" opacity="0.5"/>' +
        '<rect x="466" y="107" width="9" height="9" rx="1" fill="' + P.accent + '" opacity="0.5"/>' +
        '<rect x="504" y="107" width="9" height="9" rx="1" fill="' + P.accent + '" opacity="0.5"/></g>';
      // hanging roots
      s += vineStr(225, 60, 86, -1, P, rnd);
      s += vineStr(320, 60, 60, 1, P, rnd);
      s += vineStr(662, 60, 96, 1, P, rnd);
      front = motesStr(rnd, 200, 280, 500, 200, 8, P.glow);

    } else {
      // manor (default): two arched windows, ancestral portrait, chandelier, sconces
      var lt = mix(P.wall, P.glow, 0.32);
      function archWindow(x0, withMoon) {
        var w = '<path d="M' + x0 + ' 290 L' + x0 + ' 150 Q' + x0 + ' 98 ' + (x0 + 50) + ' 98 Q' +
          (x0 + 100) + ' 98 ' + (x0 + 100) + ' 150 L' + (x0 + 100) + ' 290 Z" fill="' + fr + '"/>';
        w += '<path d="M' + (x0 + 8) + ' 282 L' + (x0 + 8) + ' 152 Q' + (x0 + 8) + ' 106 ' + (x0 + 50) +
          ' 106 Q' + (x0 + 92) + ' 106 ' + (x0 + 92) + ' 152 L' + (x0 + 92) + ' 282 Z" fill="url(#' + U + '-sky)"/>';
        w += starsStr(rnd, x0 + 14, 112, 72, 64, 7, P.glow);
        if (withMoon) w += moonStr(x0 + 56, 148, 19, U);
        w += '<line x1="' + (x0 + 50) + '" y1="106" x2="' + (x0 + 50) + '" y2="282" stroke="' + fr + '" stroke-width="4"/>';
        w += '<line x1="' + (x0 + 8) + '" y1="170" x2="' + (x0 + 92) + '" y2="170" stroke="' + fr + '" stroke-width="3"/>';
        w += '<line x1="' + (x0 + 8) + '" y1="226" x2="' + (x0 + 92) + '" y2="226" stroke="' + fr + '" stroke-width="3"/>';
        w += '<rect x="' + (x0 - 6) + '" y="288" width="112" height="8" rx="2" fill="' + fr + '"/>';
        return w;
      }
      s += archWindow(270, false);
      s += archWindow(530, true);
      // portrait
      s += '<rect x="408" y="128" width="84" height="112" fill="' + deep + '" stroke="' + P.accent +
        '" stroke-opacity="0.5" stroke-width="3"/>';
      s += '<rect x="414" y="134" width="72" height="100" fill="none" stroke="' + P.line +
        '" stroke-opacity="0.35" stroke-width="1.5"/>';
      s += '<path d="M433 234 C433 212 440 202 450 202 C460 202 467 212 467 234 Z" fill="' +
        mix(P.wallShade, '#000000', 0.5) + '"/>';
      s += '<circle cx="450" cy="190" r="13" fill="' + mix(P.wallShade, '#000000', 0.5) + '"/>';
      s += '<rect x="438" y="244" width="24" height="6" rx="2" fill="' + P.accent + '" opacity="0.5"/>';
      // chandelier
      s += '<circle cx="450" cy="100" r="55" fill="url(#' + U + '-halo)" opacity="0.5"/>';
      s += '<line x1="450" y1="20" x2="450" y2="86" stroke="' + fr + '" stroke-width="2.5"/>';
      s += '<path d="M450 86 C414 86 396 102 396 118" fill="none" stroke="' + fr + '" stroke-width="3"/>';
      s += '<path d="M450 86 C486 86 504 102 504 118" fill="none" stroke="' + fr + '" stroke-width="3"/>';
      s += '<path d="M450 86 C432 92 424 106 424 116" fill="none" stroke="' + fr + '" stroke-width="3"/>';
      s += '<path d="M450 86 C468 92 476 106 476 116" fill="none" stroke="' + fr + '" stroke-width="3"/>';
      s += '<circle cx="450" cy="90" r="5" fill="' + fr + '"/>';
      s += '<path d="M450 95 L446 108 L450 120 L454 108 Z" fill="' + fr + '"/>';
      var cps = [[396, 118], [424, 116], [476, 116], [504, 118]];
      for (var ci = 0; ci < cps.length; ci++) {
        var cpx = cps[ci][0], cpy = cps[ci][1];
        s += '<rect x="' + (cpx - 2.5) + '" y="' + (cpy - 10) + '" width="5" height="10" rx="1.5" fill="' + lt + '"/>';
        s += '<circle cx="' + cpx + '" cy="' + (cpy - 15) + '" r="9" fill="' + P.glow + '" opacity="0.18"/>';
        s += '<ellipse cx="' + cpx + '" cy="' + (cpy - 15) + '" rx="2" ry="4.2" fill="' + P.accent + '"/>';
      }
      // wall sconces
      function sconce(sx) {
        return '<path d="M' + sx + ' 268 L' + sx + ' 256" stroke="' + fr + '" stroke-width="3"/>' +
          '<rect x="' + (sx - 3) + '" y="242" width="6" height="15" rx="2" fill="' + lt + '"/>' +
          '<circle cx="' + sx + '" cy="237" r="16" fill="' + P.glow + '" opacity="0.14"/>' +
          '<ellipse cx="' + sx + '" cy="237" rx="2.4" ry="5" fill="' + P.accent + '"/>';
      }
      s += sconce(84) + sconce(816);
    }

    return { wall: s, front: front };
  }

  /* ------------------------------------------------------------------ */
  /* 3. renderRoom                                                       */
  /* ------------------------------------------------------------------ */

  function fallbackSvg(vb, color) {
    var parts = String(vb).split(' ');
    return '<svg viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="0" y="0" width="' + (parts[2] || 100) + '" height="' + (parts[3] || 100) +
      '" fill="' + (color || '#15101c') + '"/></svg>';
  }

  function layoutLoci(n, rnd) {
    var arr = [];
    for (var i = 0; i < n; i++) {
      var t = (n === 1) ? 0.5 : i / (n - 1);
      var x = 130 + t * 640;
      var depth;
      if (n <= 2) depth = (i === 0) ? 0.42 : 0.68;
      else depth = (i % 2 === 0) ? 0.24 : 0.78;
      depth += (rnd() - 0.5) * 0.18;
      depth = clamp(depth, 0.05, 1);
      arr.push({
        x: x,
        baseY: 392 + depth * 98,
        s: 0.6 + depth * 0.32
      });
    }
    return arr;
  }

  function renderRoom(opts) {
    try {
      opts = (opts && typeof opts === 'object') ? opts : {};
      var themeKey = (opts.themeId && themes[opts.themeId]) ? String(opts.themeId) : 'manor';
      var theme = themes[themeKey];
      var P = normPalette(theme.palette);
      var U = safeUid(opts.uid);
      var roomIndex = Math.abs(Math.floor(num(opts.roomIndex, 0)));
      var rnd = makeRnd(hashStr(themeKey) + roomIndex * 7919);
      var lociIn = Array.isArray(opts.loci) ? opts.loci.slice(0, 6) : [];
      var activeIndex = Math.floor(num(opts.activeIndex, -1));

      var roomName = (typeof opts.roomName === 'string' && opts.roomName)
        ? opts.roomName
        : (theme.roomNames[roomIndex % theme.roomNames.length] || theme.name);

      // normalize loci
      var loci = [];
      for (var i = 0; i < lociIn.length; i++) {
        var raw = lociIn[i];
        var entry = (raw && typeof raw === 'object') ? raw : { emoji: raw };
        var obj = objById[String(entry.objectId)] || locusObjects[0];
        loci.push({ emoji: safeEmoji(entry.emoji), obj: obj });
      }

      var pos = layoutLoci(loci.length, rnd);

      var svg = '<svg viewBox="0 0 900 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
        esc(roomName) + '" preserveAspectRatio="xMidYMid meet">';

      // defs
      svg += '<defs>';
      svg += '<linearGradient id="' + U + '-wall" x1="0" y1="60" x2="0" y2="330" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0" stop-color="' + mix(P.wall, '#000000', 0.18) + '"/>' +
        '<stop offset="0.4" stop-color="' + P.wall + '"/>' +
        '<stop offset="1" stop-color="' + P.wallShade + '"/></linearGradient>';
      svg += '<linearGradient id="' + U + '-floor" x1="0" y1="330" x2="0" y2="520" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0" stop-color="' + P.floorShade + '"/>' +
        '<stop offset="0.45" stop-color="' + P.floor + '"/>' +
        '<stop offset="1" stop-color="' + mix(P.floor, '#000000', 0.35) + '"/></linearGradient>';
      svg += '<linearGradient id="' + U + '-sky" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + mix(P.bg2, P.glow, 0.12) + '"/>' +
        '<stop offset="0.55" stop-color="' + P.bg2 + '"/>' +
        '<stop offset="1" stop-color="' + mix(P.bg1, '#000000', 0.2) + '"/></linearGradient>';
      svg += '<radialGradient id="' + U + '-halo">' +
        '<stop offset="0" stop-color="' + P.glow + '" stop-opacity="0.55"/>' +
        '<stop offset="0.45" stop-color="' + P.glow + '" stop-opacity="0.16"/>' +
        '<stop offset="1" stop-color="' + P.glow + '" stop-opacity="0"/></radialGradient>';
      svg += '<radialGradient id="' + U + '-moon">' +
        '<stop offset="0" stop-color="' + mix(P.glow, '#ffffff', 0.7) + '"/>' +
        '<stop offset="0.6" stop-color="' + P.glow + '"/>' +
        '<stop offset="1" stop-color="' + mix(P.glow, P.bg2, 0.45) + '"/></radialGradient>';
      svg += '<radialGradient id="' + U + '-vig" cx="0.5" cy="0.42" r="0.72">' +
        '<stop offset="0" stop-color="#000000" stop-opacity="0"/>' +
        '<stop offset="0.62" stop-color="#000000" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#000000" stop-opacity="0.5"/></radialGradient>';
      svg += '</defs>';

      // room shell
      svg += '<rect x="0" y="0" width="900" height="520" fill="' + P.bg1 + '"/>';
      svg += '<path d="M0 0 L900 0 L750 60 L150 60 Z" fill="' + mix(P.wallShade, '#000000', 0.45) + '"/>';
      svg += ceilLinesStr(P);
      svg += '<path d="M0 0 L150 60 L150 330 L0 520 Z" fill="' + mix(P.wallShade, '#000000', 0.08) + '"/>';
      svg += '<path d="M900 0 L750 60 L750 330 L900 520 Z" fill="' + mix(P.wallShade, '#000000', 0.18) + '"/>';
      svg += '<rect x="150" y="60" width="600" height="270" fill="url(#' + U + '-wall)"/>';
      // cornice + wainscot
      svg += '<line x1="150" y1="60" x2="750" y2="60" stroke="' + P.line + '" stroke-width="2" opacity="0.45"/>';
      svg += '<line x1="0" y1="0" x2="150" y2="60" stroke="' + P.line + '" stroke-width="1.5" opacity="0.3"/>';
      svg += '<line x1="900" y1="0" x2="750" y2="60" stroke="' + P.line + '" stroke-width="1.5" opacity="0.3"/>';
      svg += '<line x1="150" y1="268" x2="750" y2="268" stroke="' + P.line + '" stroke-width="1.5" opacity="0.3"/>';
      svg += '<line x1="0" y1="401" x2="150" y2="268" stroke="' + P.line + '" stroke-width="1.2" opacity="0.22"/>';
      svg += '<line x1="900" y1="401" x2="750" y2="268" stroke="' + P.line + '" stroke-width="1.2" opacity="0.22"/>';

      // theme backdrop on the walls
      var bd = backdropFor(themeKey, P, U, rnd);
      svg += bd.wall;

      // floor
      svg += '<path d="M150 330 L750 330 L900 520 L0 520 Z" fill="url(#' + U + '-floor)"/>';
      svg += floorLinesStr(P);
      svg += '<line x1="150" y1="330" x2="750" y2="330" stroke="' + mix(P.wallShade, '#000000', 0.4) +
        '" stroke-width="3"/>';
      svg += '<line x1="150" y1="330" x2="750" y2="330" stroke="' + P.glow + '" stroke-width="1" opacity="0.12"/>';
      svg += '<line x1="0" y1="520" x2="150" y2="330" stroke="' + mix(P.wallShade, '#000000', 0.4) +
        '" stroke-width="2.5" opacity="0.8"/>';
      svg += '<line x1="900" y1="520" x2="750" y2="330" stroke="' + mix(P.wallShade, '#000000', 0.4) +
        '" stroke-width="2.5" opacity="0.8"/>';

      // free-floating theme details over the floor (fireflies, motes)
      svg += bd.front;

      // the memory journey: dotted path connecting loci in order
      if (pos.length >= 2) {
        var pd = 'M' + fmt(pos[0].x) + ' ' + fmt(pos[0].baseY - 4);
        for (var pj = 1; pj < pos.length; pj++) {
          var mx = (pos[pj - 1].x + pos[pj].x) / 2;
          pd += ' Q' + fmt(mx) + ' ' + fmt((pos[pj - 1].baseY + pos[pj].baseY) / 2 + 26) +
            ' ' + fmt(pos[pj].x) + ' ' + fmt(pos[pj].baseY - 4);
        }
        svg += '<path d="' + pd + '" fill="none" stroke="' + P.glow +
          '" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 12" opacity="0.3"/>';
      }

      // loci, far-to-near
      var order = [];
      for (var k = 0; k < pos.length; k++) order.push(k);
      order.sort(function (a, b) { return pos[a].baseY - pos[b].baseY; });

      for (var oi2 = 0; oi2 < order.length; oi2++) {
        var idx = order[oi2];
        var p = pos[idx];
        var isActive = (idx === activeIndex);
        var s = p.s * (isActive ? 1.08 : 1);
        var topY = p.baseY - 200 * s;
        var emojiY = topY - 14;
        var medY = emojiY - 46;

        var piece = '';
        if (isActive) {
          piece += '<ellipse cx="' + fmt(p.x) + '" cy="' + fmt(p.baseY - 95 * s) + '" rx="' + fmt(108 * s) +
            '" ry="' + fmt(120 * s) + '" fill="url(#' + U + '-halo)"/>';
          piece += '<ellipse cx="' + fmt(p.x) + '" cy="' + fmt(p.baseY) + '" rx="' + fmt(92 * s) +
            '" ry="' + fmt(17 * s) + '" fill="url(#' + U + '-halo)" opacity="0.8"/>';
        }
        piece += '<ellipse cx="' + fmt(p.x) + '" cy="' + fmt(p.baseY - 2) + '" rx="' + fmt(62 * s) +
          '" ry="' + fmt(11 * s) + '" fill="#000000" opacity="0.28"/>';

        var frag = '';
        try {
          frag = String(loci[idx].obj.svg(P, U + '-o' + idx) || '');
        } catch (e) { frag = ''; }
        piece += '<g transform="translate(' + fmt(p.x - 80 * s) + ' ' + fmt(p.baseY - 200 * s) +
          ') scale(' + fmt(s) + ')">' + frag + '</g>';

        // emoji
        piece += '<text x="' + fmt(p.x) + '" y="' + fmt(emojiY) +
          '" font-size="28" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif">' +
          esc(loci[idx].emoji) + '</text>';

        // numbered medallion
        var medFill = isActive ? P.accent : mix(P.bg1, '#000000', 0.15);
        var medStroke = isActive ? P.glow : P.line;
        var numFill = isActive ? mix(P.bg1, '#000000', 0.3) : P.glow;
        if (isActive) {
          piece += '<circle cx="' + fmt(p.x) + '" cy="' + fmt(medY) + '" r="22" fill="url(#' + U + '-halo)"/>';
        }
        piece += '<circle cx="' + fmt(p.x) + '" cy="' + fmt(medY) + '" r="13" fill="' + medFill +
          '" stroke="' + medStroke + '" stroke-width="' + (isActive ? 2 : 1.5) + '"' +
          (isActive ? '' : ' opacity="0.92"') + '/>';
        piece += '<text x="' + fmt(p.x) + '" y="' + fmt(medY + 4.5) +
          '" font-size="13" font-weight="600" text-anchor="middle" fill="' + numFill +
          '" font-family="Georgia, \'Times New Roman\', serif">' + (idx + 1) + '</text>';

        svg += piece;
      }

      // vignette
      svg += '<rect x="0" y="0" width="900" height="520" fill="url(#' + U + '-vig)"/>';
      svg += '</svg>';
      return svg;
    } catch (e) {
      return fallbackSvg('0 0 900 520');
    }
  }

  /* ------------------------------------------------------------------ */
  /* 4. renderPalaceThumb                                                */
  /* ------------------------------------------------------------------ */

  function renderPalaceThumb(opts) {
    try {
      opts = (opts && typeof opts === 'object') ? opts : {};
      var themeKey = (opts.themeId && themes[opts.themeId]) ? String(opts.themeId) : 'manor';
      var theme = themes[themeKey];
      var P = normPalette(theme.palette);
      var U = safeUid(opts.uid) + '-t';
      var rnd = makeRnd(hashStr('thumb:' + themeKey));

      var sil = mix(P.bg1, '#000000', 0.5);
      var sil2 = mix(P.bg1, P.bg2, 0.55);
      var darkest = mix(P.bg1, '#000000', 0.65);

      var svg = '<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
        esc(theme.name) + '" preserveAspectRatio="xMidYMid slice">';
      svg += '<defs>';
      svg += '<linearGradient id="' + U + '-sky" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + mix(P.bg2, P.glow, 0.1) + '"/>' +
        '<stop offset="0.55" stop-color="' + P.bg2 + '"/>' +
        '<stop offset="1" stop-color="' + P.bg1 + '"/></linearGradient>';
      svg += '<radialGradient id="' + U + '-halo">' +
        '<stop offset="0" stop-color="' + P.glow + '" stop-opacity="0.5"/>' +
        '<stop offset="0.5" stop-color="' + P.glow + '" stop-opacity="0.14"/>' +
        '<stop offset="1" stop-color="' + P.glow + '" stop-opacity="0"/></radialGradient>';
      svg += '<radialGradient id="' + U + '-moon">' +
        '<stop offset="0" stop-color="' + mix(P.glow, '#ffffff', 0.7) + '"/>' +
        '<stop offset="0.6" stop-color="' + P.glow + '"/>' +
        '<stop offset="1" stop-color="' + mix(P.glow, P.bg2, 0.45) + '"/></radialGradient>';
      svg += '<radialGradient id="' + U + '-vig" cx="0.5" cy="0.45" r="0.75">' +
        '<stop offset="0" stop-color="#000000" stop-opacity="0"/>' +
        '<stop offset="0.6" stop-color="#000000" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#000000" stop-opacity="0.45"/></radialGradient>';
      svg += '</defs>';
      svg += '<rect x="0" y="0" width="320" height="180" fill="url(#' + U + '-sky)"/>';
      svg += starsStr(rnd, 0, 0, 320, 100, 18, P.glow);

      if (themeKey === 'observatory') {
        svg += starsStr(rnd, 0, 0, 320, 140, 16, P.glow);
        svg += '<path d="M236 28 L240 38 L250 40 L240 44 L236 54 L232 44 L222 40 L232 38 Z" fill="' +
          P.glow + '" opacity="0.9"/>';
        svg += '<line x1="40" y1="28" x2="80" y2="44" stroke="' + P.glow + '" stroke-width="1.5" opacity="0.6"/>';
        svg += '<circle cx="80" cy="44" r="2.2" fill="' + P.glow + '"/>';
        svg += '<path d="M0 152 C60 140 120 132 180 134 C240 136 290 144 320 150 L320 180 L0 180 Z" fill="' + darkest + '"/>';
        svg += '<path d="M156 72 L164 72 L186 0 L160 0 Z" fill="' + P.glow + '" opacity="0.12"/>';
        svg += '<rect x="118" y="108" width="84" height="34" fill="' + sil + '"/>';
        svg += '<path d="M118 110 A42 42 0 0 1 202 110 Z" fill="' + sil + '"/>';
        svg += '<path d="M152 70 L168 70 L172 110 L148 110 Z" fill="' + darkest + '"/>';
        svg += '<path d="M156 72 L164 72 L166 110 L154 110 Z" fill="' + P.accent + '" opacity="0.9"/>';
        svg += '<rect x="86" y="124" width="32" height="18" fill="' + sil + '"/>';
        svg += '<rect x="146" y="126" width="9" height="16" fill="' + P.accent + '" opacity="0.8"/>';
        svg += '<circle cx="150" cy="134" r="14" fill="url(#' + U + '-halo)"/>';

      } else if (themeKey === 'garden') {
        svg += '<rect x="0" y="96" width="320" height="58" fill="' + sil + '"/>';
        svg += '<rect x="0" y="91" width="320" height="6" fill="' + sil2 + '"/>';
        svg += '<path d="M0 96 Q40 110 84 98 Q56 118 16 112 L0 107 Z" fill="' + mix(P.wall, P.glow, 0.18) +
          '" opacity="0.45"/>';
        svg += '<path d="M320 96 Q280 112 240 100 Q268 118 308 113 L320 108 Z" fill="' + mix(P.wall, P.glow, 0.18) +
          '" opacity="0.45"/>';
        svg += '<circle cx="160" cy="124" r="36" fill="' + sil2 + '"/>';
        svg += '<circle cx="160" cy="124" r="30" fill="url(#' + U + '-sky)"/>';
        svg += '<circle cx="168" cy="114" r="22" fill="url(#' + U + '-halo)"/>';
        svg += '<circle cx="168" cy="114" r="10" fill="url(#' + U + '-moon)"/>';
        svg += '<path d="M132 144 Q160 132 188 144 L188 154 L132 154 Z" fill="' + darkest + '"/>';
        svg += '<path d="M44 150 C38 118 40 96 50 82 C60 96 62 118 56 150 Z" fill="' + darkest + '"/>';
        svg += '<path d="M276 150 C272 126 273 110 280 100 C287 110 288 126 284 150 Z" fill="' + darkest + '"/>';
        svg += '<rect x="0" y="150" width="320" height="30" fill="' + darkest + '"/>';
        svg += '<path d="M70 150 L72 142 M120 152 L123 144 M212 152 L209 144 M250 150 L252 143" stroke="' +
          sil2 + '" stroke-width="1.5" opacity="0.8"/>';
        svg += motesStr(rnd, 30, 100, 260, 64, 6, P.glow);

      } else if (themeKey === 'galleon') {
        svg += moonStr(84, 48, 18, U);
        svg += '<rect x="0" y="118" width="320" height="62" fill="' + mix(P.bg1, '#000000', 0.35) + '"/>';
        svg += '<line x1="0" y1="118" x2="320" y2="118" stroke="' + mix(P.glow, P.bg2, 0.5) +
          '" stroke-width="1" opacity="0.6"/>';
        svg += '<path d="M70 128 Q78 125 86 128 M64 140 Q74 136 84 140 M76 152 Q86 149 96 152" fill="none" stroke="' +
          P.glow + '" stroke-width="1.2" opacity="0.35"/>';
        svg += '<path d="M30 134 Q44 130 58 134 M236 146 Q252 142 268 146 M120 160 Q136 156 152 160" fill="none" stroke="' +
          P.glow + '" stroke-width="1.2" opacity="0.2"/>';
        svg += '<line x1="150" y1="124" x2="122" y2="110" stroke="' + sil + '" stroke-width="2.5"/>';
        svg += '<path d="M128 110 L176 56 L176 106 Z" fill="' + sil2 + '"/>';
        svg += '<line x1="182" y1="122" x2="182" y2="42" stroke="' + sil + '" stroke-width="3"/>';
        svg += '<line x1="216" y1="122" x2="216" y2="34" stroke="' + sil + '" stroke-width="3"/>';
        svg += '<line x1="244" y1="122" x2="244" y2="56" stroke="' + sil + '" stroke-width="2.5"/>';
        svg += '<path d="M182 46 L182 88 C196 84 204 70 206 52 Z" fill="' + sil2 + '"/>';
        svg += '<path d="M216 38 L216 86 C232 82 240 64 242 46 Z" fill="' + sil2 + '"/>';
        svg += '<path d="M244 60 L244 92 C254 88 259 76 260 64 Z" fill="' + sil2 + '"/>';
        svg += '<path d="M182 42 L194 45 L182 49 Z" fill="' + P.accent + '" opacity="0.9"/>';
        svg += '<path d="M148 122 L268 122 L258 140 C220 148 180 146 160 138 Z" fill="' + sil + '"/>';
        svg += '<path d="M252 122 L268 122 L264 104 L252 110 Z" fill="' + sil + '"/>';
        svg += '<circle cx="262" cy="108" r="10" fill="url(#' + U + '-halo)"/>';
        svg += '<circle cx="262" cy="108" r="3" fill="' + P.accent + '"/>';

      } else if (themeKey === 'temple') {
        svg += '<circle cx="52" cy="38" r="12" fill="url(#' + U + '-moon)"/>';
        svg += '<circle cx="57" cy="35" r="11" fill="' + P.bg1 + '" opacity="0.92"/>';
        svg += '<path d="M0 120 Q30 96 60 110 Q90 84 130 104 Q170 80 210 102 Q250 86 280 106 Q300 96 320 108 L320 180 L0 180 Z" fill="' +
          mix(P.bg2, '#000000', 0.25) + '"/>';
        svg += '<path d="M0 138 Q40 120 84 130 Q130 112 180 128 Q230 114 270 130 Q296 122 320 132 L320 180 L0 180 Z" fill="' +
          mix(P.bg1, '#000000', 0.3) + '"/>';
        svg += '<rect x="112" y="132" width="96" height="16" fill="' + sil + '"/>';
        svg += '<rect x="126" y="114" width="68" height="18" fill="' + sil + '"/>';
        svg += '<rect x="138" y="98" width="44" height="16" fill="' + sil + '"/>';
        svg += '<rect x="148" y="82" width="24" height="16" fill="' + sil + '"/>';
        svg += '<path d="M144 82 L176 82 L160 70 Z" fill="' + sil + '"/>';
        svg += '<rect x="134" y="138" width="7" height="7" rx="1" fill="' + P.accent +
          '" opacity="0.5" transform="rotate(45 137.5 141.5)"/>';
        svg += '<rect x="180" y="138" width="7" height="7" rx="1" fill="' + P.accent +
          '" opacity="0.5" transform="rotate(45 183.5 141.5)"/>';
        svg += '<circle cx="160" cy="140" r="16" fill="url(#' + U + '-halo)"/>';
        svg += '<rect x="154" y="134" width="12" height="14" fill="' + P.accent + '" opacity="0.9"/>';
        svg += '<path d="M126 114 C130 124 128 134 122 142 M194 114 C190 124 192 134 198 142" fill="none" stroke="' +
          mix(P.wall, P.glow, 0.25) + '" stroke-width="2" opacity="0.6"/>';
        svg += '<path d="M0 180 Q24 150 56 162 Q30 172 36 180 Z" fill="' + darkest + '"/>';
        svg += '<path d="M320 180 Q296 148 262 160 Q290 172 284 180 Z" fill="' + darkest + '"/>';
        svg += motesStr(rnd, 40, 90, 240, 80, 7, P.glow);

      } else {
        // manor
        svg += moonStr(252, 42, 15, U);
        svg += '<path d="M0 138 C60 132 120 136 200 134 C260 132 300 136 320 134 L320 180 L0 180 Z" fill="' +
          darkest + '"/>';
        svg += '<path d="M40 132 L40 88 L64 70 L88 88 L88 80 L120 80 L120 132 Z M120 132 L120 74 L196 74 L196 132 Z M196 132 L196 56 L210 44 L224 56 L224 132 Z" fill="' +
          sil + '"/>';
        svg += '<rect x="100" y="62" width="7" height="20" fill="' + sil + '"/>';
        svg += '<rect x="150" y="56" width="7" height="20" fill="' + sil + '"/>';
        svg += '<rect x="52" y="100" width="6" height="10" fill="' + P.accent + '" opacity="0.9"/>';
        svg += '<rect x="70" y="100" width="6" height="10" fill="' + P.accent + '" opacity="0.5"/>';
        svg += '<rect x="130" y="90" width="7" height="12" fill="' + P.accent + '" opacity="0.95"/>';
        svg += '<rect x="146" y="90" width="7" height="12" fill="' + P.accent + '" opacity="0.55"/>';
        svg += '<rect x="162" y="90" width="7" height="12" fill="' + P.accent + '" opacity="0.85"/>';
        svg += '<rect x="205" y="70" width="6" height="9" fill="' + P.accent + '" opacity="0.7"/>';
        svg += '<circle cx="158" cy="120" r="20" fill="url(#' + U + '-halo)"/>';
        svg += '<rect x="152" y="112" width="12" height="20" fill="' + P.accent + '" opacity="0.9"/>';
        svg += '<path d="M286 134 L286 106 M286 116 C278 108 274 100 274 92 M286 112 C294 104 298 96 300 90" fill="none" stroke="' +
          sil + '" stroke-width="3" stroke-linecap="round"/>';
        svg += '<ellipse cx="160" cy="142" rx="150" ry="10" fill="' + P.glow + '" opacity="0.06"/>';
      }

      svg += '<rect x="0" y="0" width="320" height="180" fill="url(#' + U + '-vig)"/>';
      svg += '</svg>';
      return svg;
    } catch (e) {
      return fallbackSvg('0 0 320 180');
    }
  }

  /* ------------------------------------------------------------------ */

  return {
    themes: themes,
    locusObjects: locusObjects,
    renderRoom: renderRoom,
    renderPalaceThumb: renderPalaceThumb
  };
})();
