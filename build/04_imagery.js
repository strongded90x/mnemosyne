// MNEMOSYNE module 04: mnemonic imagery engine — window.MNEMO_IMG
// Generates bizarre, interactive, multi-sensory mnemonic scenes for the method of loci,
// plus a linked "story chain" generator. Pure ES2020, no DOM, no network, no clocks.
window.MNEMO_IMG = (function () {
  "use strict";

  // ---------------------------------------------------------------- helpers

  function str(v) {
    if (v == null) return "";
    try { return String(v).trim(); } catch (e) { return ""; }
  }

  function cap(s) {
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // "a" vs "an" for the word that follows.
  function art(word) {
    return (/^[aeiou]/i.test(word || "")) ? "an" : "a";
  }

  // FNV-1a string hash -> uint32 (deterministic, no clock, no Math.random).
  function hashStr(s) {
    s = s == null ? "" : String(s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // mulberry32 PRNG factory (used only as a deterministic fallback when no rng given).
  function mulberry(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Wrap a possibly-broken user rng into one guaranteed to return [0,1) and never throw.
  function toRng(rng, seedText) {
    if (typeof rng === "function") {
      return function () {
        var r;
        try { r = rng(); } catch (e) { r = 0; }
        if (typeof r !== "number" || !isFinite(r) || r < 0) return 0;
        return r >= 1 ? r % 1 : r;
      };
    }
    return mulberry(hashStr(seedText || "mnemosyne"));
  }

  function pick(arr, rng) {
    if (!arr || !arr.length) return "";
    var r = rng();
    var i = Math.floor(r * arr.length);
    if (i < 0 || i >= arr.length) i = 0;
    return arr[i];
  }

  function pickIndex(rng, len) {
    if (!len) return 0;
    var i = Math.floor(rng() * len);
    return (i >= 0 && i < len) ? i : 0;
  }

  // ---------------------------------------------------------------- word banks

  // Each reads naturally in: "<SUBJECT> <action> the <locus object>"
  var ACTIONS = [
    "is juggling", "crashes through", "slow-dances with", "balances on top of",
    "erupts out of", "is arm-wrestling", "swallows", "headbutts",
    "tap-dances on", "wraps itself around", "licks", "devours",
    "karate-chops", "bounces off", "is riding", "lassoes",
    "vaults over", "tunnels under", "smashes into", "is tickling",
    "serenades", "interrogates", "body-slams", "pole-vaults over",
    "cartwheels across", "is gnawing on", "squeezes", "hypnotizes",
    "sets fire to", "flash-freezes", "electrocutes", "moonwalks across",
    "breakdances on", "bear-hugs", "flattens", "inflates",
    "shrinks", "paints polka dots all over", "drills into", "is knitting a sweater for",
    "is teaching algebra to", "reads bedtime stories to", "sells tickets to", "duels",
    "out-stares", "photobombs", "ambushes", "abducts",
    "marries", "babysits", "shampoos", "vacuums",
    "irons", "deep-fries", "microwaves", "mummifies",
    "bedazzles", "spray-paints", "bubble-wraps", "gift-wraps",
    "skewers", "pickles", "is snowboarding down", "surfs across",
    "parachutes onto", "crash-lands on", "teleports inside", "haunts",
    "possesses", "orbits", "magnetizes", "levitates",
    "gulps down", "chews on", "nibbles", "does push-ups on",
    "plays drums on", "strums", "rides a unicycle across", "sumo-slams",
    "tackles", "uppercuts", "steamrolls", "bulldozes",
    "tightrope-walks across", "sniffs", "slurps", "guzzles",
    "sneezes all over", "yodels at", "howls at", "argues with",
    "high-fives", "fist-bumps", "salutes", "worships",
    "auctions off", "lectures", "x-rays", "clones",
    "catapults over", "wallpapers", "repaints"
  ];

  var ADJECTIVES = [
    "neon-pink", "ten-foot-tall", "screaming", "translucent", "molten",
    "glow-in-the-dark", "gigantic", "microscopic", "inflatable", "radioactive",
    "chrome-plated", "dripping-wet", "fluorescent", "see-through", "upside-down",
    "three-headed", "polka-dotted", "zebra-striped", "gold-plated", "crystalline",
    "electric-blue", "blood-red", "slime-covered", "fur-covered", "glitter-bombed",
    "levitating", "vibrating", "smoldering", "frost-covered", "neon-green",
    "jelly-like", "marshmallow-soft", "razor-sharp", "thunderous", "whispering",
    "giggling", "sobbing", "furious", "ecstatic", "laser-eyed",
    "rocket-powered", "steam-powered", "clockwork", "origami", "balloon-shaped",
    "pixelated", "holographic", "caramel-coated", "honey-drenched", "moss-covered",
    "barnacle-crusted", "rhinestone-studded", "leopard-print", "tie-dyed", "bioluminescent",
    "magnetic", "gravity-defying", "two-ton", "skyscraper-sized", "thumb-sized",
    "wobbling", "backflipping", "opera-singing", "mustachioed", "top-hatted",
    "roller-skating", "velvet-soft", "disco-ball-bright", "lava-filled", "snoring"
  ];

  // Trailing sensory / emotional clauses (gerund or "while ...").
  var SENSORY = [
    "smelling of burnt sugar", "while sirens wail in the distance", "dripping with honey",
    "humming an off-key tune", "reeking of gasoline", "while confetti rains from the ceiling",
    "crackling like a campfire", "buzzing like a thousand bees", "while the floor turns to jelly underfoot",
    "tasting faintly of peppermint", "while an unseen crowd roars with laughter", "glowing hot enough to feel on your cheeks",
    "while thunder rattles the windows", "squelching with every move", "leaving sticky footprints everywhere",
    "while a brass band plays double-time", "smelling of fresh popcorn", "while the air shimmers with heat",
    "hissing like a punctured tire", "while ice-cold water rises to your ankles", "sparking with static that lifts your hair",
    "while church bells clang wildly", "oozing neon slime onto the floor", "while the lights strobe red and blue",
    "ringing like a fire alarm", "while rose petals swirl around your knees", "smelling of wet dog and bubblegum",
    "while a foghorn blasts three times", "rattling your teeth with each thud", "while glitter settles in your hair",
    "purring loud enough to shake the walls", "while the smell of fresh bread floods the room", "screeching like nails on a chalkboard",
    "while warm rain falls indoors", "fizzing like dropped soda", "while a choir hits an impossible high note",
    "thumping like a giant heartbeat", "while sparks sting your fingertips", "smelling of ozone before a storm",
    "while feathers drift down like snow", "gurgling like a drain", "while the room tilts sideways",
    "radiating cold that fogs your breath", "while camera flashes pop from every direction", "wailing like a cat in a bath",
    "while the carpet squirms underfoot", "smelling of campfire smoke and marshmallow", "while a kazoo solo plays somewhere upstairs",
    "wobbling like a tower of jelly", "while everyone nearby gasps at once", "snoring loud enough to flutter the curtains",
    "while soap bubbles burst on your nose", "stinking of blue cheese", "while the ground hums beneath your shoes",
    "cackling at its own joke", "while a referee's whistle shrieks nonstop", "drooling sparkling syrup",
    "while the walls breathe in and out", "clanking like a bag of spoons", "while fireworks burst in slow motion",
    "sweating tiny rainbows", "while a phone rings that no one answers", "giggling in three voices at once",
    "while the smell of vanilla turns to smoke"
  ];

  // ---------------------------------------------------------------- stopwords

  var STOPWORDS = {};
  ("the a an of to and in on at is are was were be been being am it its this that these those " +
   "with for from by as or but not no nor so if then than too very can could will would shall " +
   "should may might must do does did done have has had having he she they them him his her hers " +
   "their theirs you your yours we us our ours i me my mine what which who whom whose when where " +
   "why how all any both each few many some such more most other others own same about into over " +
   "under again further there here just also only out up down off once because until while during " +
   "before after above below between through against per via etc one two get got go goes went like " +
   "really quite rather").split(/\s+/).forEach(function (w) { STOPWORDS[w] = true; });

  // ---------------------------------------------------------------- extractKeyword

  function extractKeyword(text) {
    if (text == null) return "";
    var raw = str(text);
    if (!raw) return "";
    var cleaned;
    try {
      cleaned = raw.toLowerCase().replace(/[^\p{L}\p{N}'\-\s]/gu, " ");
    } catch (e) {
      cleaned = raw.toLowerCase().replace(/[^a-z0-9'\-\s]/g, " ");
    }
    var words = cleaned.split(/\s+/).filter(function (w) {
      return w && /[\p{L}\p{N}]/u.test(w);
    });
    var meaningful = words.filter(function (w) { return !STOPWORDS[w]; });
    for (var i = 0; i < meaningful.length; i++) {
      if (meaningful[i].length >= 4) return meaningful[i];
    }
    var pool = meaningful.length ? meaningful : words;
    var longest = "";
    for (var j = 0; j < pool.length; j++) {
      if (pool[j].length > longest.length) longest = pool[j];
    }
    if (longest) return longest;
    return raw.toLowerCase();
  }

  // ---------------------------------------------------------------- emoji map

  // Ordered: more specific keys first so e.g. "brain" wins before "rain",
  // "window" before "wind" before "win". Keys of length <= 3 match only as a
  // prefix of the keyword; longer keys match as a substring anywhere.
  var EMOJI_MAP = [
    // specific overrides (must precede shorter/generic keys)
    ["photosynth", "🌿"], ["butterfly", "🦋"], ["firefight", "🧑‍🚒"], ["teach", "🧑‍🏫"], ["strawberr", "🍓"],
    ["window", "🪟"], ["winter", "❄️"], ["wind", "💨"], ["business", "💼"], ["work", "💼"],
    ["army", "🪖"], ["airplane", "✈️"], ["plane", "✈️"], ["train", "🚆"], ["carrot", "🥕"],
    ["card", "🃏"], ["penguin", "🐧"], ["pencil", "✏️"], ["beer", "🍺"], ["beef", "🥩"],
    ["brain", "🧠"], ["glove", "🧤"], ["spring", "🌸"], ["string", "🧵"], ["warm", "🔥"],
    ["hate", "😠"], ["party", "🎉"], ["earth", "🌍"], ["think", "🤔"], ["crystal", "💎"],
    ["popcorn", "🍿"], ["vegetable", "🥦"], ["balloon", "🎈"], ["cupcake", "🧁"], ["bath", "🛁"],
    ["knight", "🗡️"], ["sword", "⚔️"], ["mango", "🥭"],
    // animals
    ["cat", "🐱"], ["dog", "🐶"], ["pupp", "🐶"], ["kitten", "🐱"], ["bird", "🐦"],
    ["fish", "🐟"], ["horse", "🐴"], ["cow", "🐄"], ["pig", "🐷"], ["sheep", "🐑"],
    ["goat", "🐐"], ["lion", "🦁"], ["tiger", "🐯"], ["bear", "🐻"], ["wolf", "🐺"],
    ["fox", "🦊"], ["rabbit", "🐰"], ["bunny", "🐰"], ["mouse", "🐭"], ["rat", "🐀"],
    ["snake", "🐍"], ["frog", "🐸"], ["monkey", "🐵"], ["gorilla", "🦍"], ["elephant", "🐘"],
    ["whale", "🐋"], ["dolphin", "🐬"], ["shark", "🦈"], ["octopus", "🐙"], ["squid", "🦑"],
    ["spider", "🕷️"], ["bee", "🐝"], ["wasp", "🐝"], ["ant", "🐜"], ["eagle", "🦅"],
    ["hawk", "🦅"], ["owl", "🦉"], ["duck", "🦆"], ["swan", "🦢"], ["chicken", "🐔"],
    ["turkey", "🦃"], ["turtle", "🐢"], ["crab", "🦀"], ["lobster", "🦞"], ["shrimp", "🦐"],
    ["bat", "🦇"], ["deer", "🦌"], ["camel", "🐫"], ["dragon", "🐉"], ["dino", "🦖"],
    ["unicorn", "🦄"], ["snail", "🐌"], ["worm", "🪱"],
    // food & drink
    ["apple", "🍎"], ["banana", "🍌"], ["bread", "🍞"], ["cheese", "🧀"], ["pizza", "🍕"],
    ["burger", "🍔"], ["cake", "🎂"], ["cookie", "🍪"], ["coffee", "☕"], ["tea", "🍵"],
    ["milk", "🥛"], ["egg", "🥚"], ["meat", "🥩"], ["rice", "🍚"], ["soup", "🍲"],
    ["salad", "🥗"], ["grape", "🍇"], ["orange", "🍊"], ["lemon", "🍋"], ["berry", "🍓"],
    ["melon", "🍉"], ["corn", "🌽"], ["potato", "🥔"], ["tomato", "🍅"], ["pepper", "🌶️"],
    ["sugar", "🍬"], ["candy", "🍬"], ["chocolat", "🍫"], ["honey", "🍯"], ["wine", "🍷"],
    ["salt", "🧂"], ["butter", "🧈"], ["cream", "🍦"], ["pasta", "🍝"], ["noodle", "🍜"],
    // body
    ["heart", "❤️"], ["eye", "👁️"], ["ear", "👂"], ["nose", "👃"], ["mouth", "👄"],
    ["tooth", "🦷"], ["teeth", "🦷"], ["hand", "✋"], ["foot", "🦶"], ["feet", "🦶"],
    ["bone", "🦴"], ["blood", "🩸"], ["muscle", "💪"], ["hair", "💇"], ["skull", "💀"],
    ["lung", "🫁"], ["arm", "💪"], ["leg", "🦵"],
    // nature
    ["tree", "🌳"], ["flower", "🌸"], ["leaf", "🍃"], ["leaves", "🍃"], ["grass", "🌱"],
    ["plant", "🌿"], ["sun", "☀️"], ["moon", "🌙"], ["star", "⭐"], ["cloud", "☁️"],
    ["rainbow", "🌈"], ["rain", "🌧️"], ["snow", "❄️"], ["storm", "⛈️"], ["thunder", "⚡"],
    ["lightning", "⚡"], ["fire", "🔥"], ["ice", "🧊"], ["mountain", "⛰️"], ["river", "🏞️"],
    ["ocean", "🌊"], ["sea", "🌊"], ["beach", "🏖️"], ["forest", "🌲"], ["desert", "🏜️"],
    ["island", "🏝️"], ["volcano", "🌋"], ["rock", "🪨"], ["stone", "🪨"], ["sky", "🌌"],
    ["water", "💧"],
    // vehicles
    ["car", "🚗"], ["bus", "🚌"], ["ship", "🚢"], ["boat", "⛵"], ["bicycle", "🚲"],
    ["bike", "🚲"], ["rocket", "🚀"], ["truck", "🚚"], ["taxi", "🚕"], ["motorcycle", "🏍️"],
    ["helicopter", "🚁"], ["subway", "🚇"], ["wheel", "🛞"],
    // people & professions
    ["doctor", "🩺"], ["nurse", "💉"], ["police", "👮"], ["chef", "👨‍🍳"], ["cook", "👨‍🍳"],
    ["farmer", "🌾"], ["farm", "🌾"], ["queen", "👑"], ["king", "👑"], ["soldier", "🪖"],
    ["pirate", "🏴‍☠️"], ["robot", "🤖"], ["ghost", "👻"], ["alien", "👽"], ["wizard", "🧙"],
    ["witch", "🧙"], ["clown", "🤡"], ["baby", "👶"], ["child", "🧒"], ["woman", "👩"],
    ["man", "👨"], ["friend", "🤝"], ["family", "👪"], ["people", "👥"], ["person", "🧑"],
    ["mother", "👩"], ["father", "👨"], ["judge", "⚖️"], ["lawyer", "⚖️"], ["student", "🎓"],
    // science
    ["atom", "⚛️"], ["chemist", "🧪"], ["chemical", "🧪"], ["science", "🔬"], ["microscope", "🔬"],
    ["laborator", "🧪"], ["dna", "🧬"], ["gene", "🧬"], ["cell", "🦠"], ["virus", "🦠"],
    ["bacteri", "🦠"], ["magnet", "🧲"], ["electric", "⚡"], ["energy", "⚡"], ["gravity", "🪐"],
    ["planet", "🪐"], ["space", "🌌"], ["telescope", "🔭"], ["math", "➗"], ["number", "🔢"],
    ["comput", "💻"], ["code", "💻"], ["data", "📊"], ["physic", "⚛️"], ["biolog", "🧬"],
    ["astro", "🔭"], ["light", "💡"],
    // emotions
    ["love", "❤️"], ["happy", "😄"], ["joy", "😄"], ["sad", "😢"], ["cry", "😭"],
    ["angry", "😠"], ["anger", "😠"], ["fear", "😱"], ["scare", "😱"], ["scary", "😱"],
    ["laugh", "😂"], ["smile", "😊"], ["surprise", "😲"], ["sleep", "😴"], ["dream", "💭"],
    ["worry", "😟"], ["calm", "😌"], ["tired", "🥱"],
    // household & objects
    ["house", "🏠"], ["home", "🏠"], ["door", "🚪"], ["key", "🔑"], ["chair", "🪑"],
    ["table", "🪑"], ["bed", "🛏️"], ["lamp", "💡"], ["clock", "🕰️"], ["watch", "⌚"],
    ["phone", "📱"], ["book", "📚"], ["pen", "🖊️"], ["paper", "📄"], ["letter", "✉️"],
    ["mail", "✉️"], ["box", "📦"], ["bag", "👜"], ["knife", "🔪"], ["spoon", "🥄"],
    ["fork", "🍴"], ["cup", "☕"], ["bottle", "🍾"], ["mirror", "🪞"], ["broom", "🧹"],
    ["soap", "🧼"], ["scissor", "✂️"], ["hammer", "🔨"], ["tool", "🔧"], ["brush", "🖌️"],
    ["candle", "🕯️"], ["umbrella", "☂️"], ["shoe", "👟"], ["shirt", "👕"], ["dress", "👗"],
    ["hat", "🎩"], ["ring", "💍"], ["money", "💰"], ["coin", "🪙"], ["gold", "🪙"],
    ["music", "🎵"], ["song", "🎵"], ["guitar", "🎸"], ["piano", "🎹"], ["drum", "🥁"],
    ["ball", "⚽"], ["game", "🎮"], ["gift", "🎁"], ["camera", "📷"], ["photo", "📷"],
    ["radio", "📻"], ["trash", "🗑️"], ["glasses", "👓"], ["wallet", "👛"],
    // abstract & places
    ["time", "⏳"], ["war", "⚔️"], ["peace", "🕊️"], ["idea", "💡"], ["death", "💀"],
    ["dead", "💀"], ["life", "🌱"], ["dance", "💃"], ["run", "🏃"], ["walk", "🚶"],
    ["swim", "🏊"], ["jump", "🤸"], ["sport", "🏅"], ["school", "🏫"], ["church", "⛪"],
    ["hospital", "🏥"], ["bank", "🏦"], ["store", "🏪"], ["shop", "🛍️"], ["city", "🏙️"],
    ["road", "🛣️"], ["street", "🛣️"], ["bridge", "🌉"], ["tower", "🗼"], ["castle", "🏰"],
    ["map", "🗺️"], ["flag", "🚩"], ["world", "🌍"], ["histor", "📜"], ["story", "📖"],
    ["word", "🔤"], ["language", "🗣️"], ["speak", "🗣️"], ["speech", "🗣️"], ["talk", "💬"],
    ["write", "✍️"], ["read", "📖"], ["learn", "🎓"], ["memory", "🧠"], ["remember", "🧠"],
    ["win", "🏆"], ["luck", "🍀"], ["magic", "✨"], ["secret", "🤫"], ["question", "❓"],
    ["answer", "✅"], ["night", "🌙"], ["morning", "🌅"], ["travel", "🧳"], ["journey", "🧳"],
    ["dollar", "💵"], ["price", "💵"], ["sale", "🏷️"], ["vote", "🗳️"], ["power", "⚡"],
    ["gun", "🔫"], ["bomb", "💣"], ["battle", "⚔️"], ["art", "🎨"], ["paint", "🎨"],
    ["color", "🎨"], ["movie", "🎬"], ["film", "🎬"], ["theater", "🎭"]
  ];

  var FALLBACK_EMOJI = [
    "🦄", "🐙", "🦖", "🛸", "🎪", "🌋", "🎩", "🧨", "🪄", "🎢",
    "🦩", "🐉", "🧿", "🪐", "🎭", "🦑", "🛼", "🪅", "🧸", "🎈",
    "🦚", "🛟", "🪩", "🌪️", "🧲", "🛎️", "🦞", "🪓", "🥌", "🪀",
    "🎺", "🛹", "🦜", "🧯", "🪂", "⚓", "🗿", "🎲", "🔮", "🥁",
    "🦔", "🪕", "🧬", "🛶"
  ];

  function emojiFor(text) {
    var kw = extractKeyword(text);
    if (kw) {
      for (var i = 0; i < EMOJI_MAP.length; i++) {
        var key = EMOJI_MAP[i][0];
        var hit = key.length <= 3 ? kw.indexOf(key) === 0 : kw.indexOf(key) !== -1;
        if (hit) return EMOJI_MAP[i][1];
      }
    }
    var basis = kw || (text == null ? "" : String(text));
    return FALLBACK_EMOJI[hashStr(basis) % FALLBACK_EMOJI.length];
  }

  // ---------------------------------------------------------------- mnemonic templates

  // Short-item templates: the item itself is the on-stage subject.
  // All return the sentence body WITHOUT final punctuation; first letter is capitalized later.
  var SHORT_TEMPLATES = [
    function (c) { return art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; },
    function (c) { return "the " + c.locus + " cracks open and " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " everything in sight, " + c.sense; },
    function (c) { return "you round the corner and " + art(c.adj) + " " + c.adj + ", " + c.adj2 + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; },
    function (c) { return "out of nowhere, " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + " again and again, " + c.sense; },
    function (c) { return "the " + c.locus + " shudders as " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " it, " + c.sense; },
    function (c) { return "the ground trembles as " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; },
    function (c) { return "look up: " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; },
    function (c) { return "a spotlight snaps on as " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; }
  ];

  // Long-item templates: a keyword is the visual subject, the full item appears verbatim in quotes.
  var LONG_TEMPLATES = [
    function (c) { return art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + " while bellowing “" + c.item + "”, " + c.sense; },
    function (c) { return "a voice booms “" + c.item + "” as " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; },
    function (c) { return "the " + c.locus + " shudders while " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " it, chanting “" + c.item + "”, " + c.sense; },
    function (c) { return "scrawled across the " + c.locus + " in dripping paint: “" + c.item + "” — and " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " it, " + c.sense; },
    function (c) { return "the " + c.locus + " starts reciting “" + c.item + "” as " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " it, " + c.sense; },
    function (c) { return "with “" + c.item + "” tattooed down its side, " + art(c.adj) + " " + c.adj + " " + c.subj + " " + c.act + " the " + c.locus + ", " + c.sense; }
  ];

  // Tails that bind the optional meaning. Each includes the final period.
  var MEANING_TAILS = [
    function (m) { return " — and it keeps shouting “" + m + "” at the top of its lungs."; },
    function (m) { return " — while a neon sign overhead flashes “" + m + "”."; },
    function (m) { return " — and every echo answers back: “" + m + "”."; },
    function (m) { return " — with “" + m + "” branded across it in glowing letters."; },
    function (m) { return " — screaming “" + m + "” the whole time."; },
    function (m) { return " — as an invisible crowd chants “" + m + "” over and over."; }
  ];

  function makeMnemonic(opts) {
    opts = (opts && typeof opts === "object") ? opts : {};
    var item = str(opts.item) || "mystery item";
    var meaning = str(opts.meaning);
    var locus = str(opts.locusName) || "doorway";
    var rng = toRng(opts.rng, item + "|" + meaning + "|" + locus);

    var isLong = item.split(/\s+/).length > 4;
    var kw = extractKeyword(item) || item;

    var adj = pick(ADJECTIVES, rng);
    var adj2 = pick(ADJECTIVES, rng);
    if (adj2 === adj) adj2 = pick(ADJECTIVES, rng);
    var c = {
      adj: adj, adj2: adj2,
      act: pick(ACTIONS, rng),
      sense: pick(SENSORY, rng),
      locus: locus,
      subj: isLong ? kw : item,
      item: item
    };

    var body = isLong ? pick(LONG_TEMPLATES, rng)(c) : pick(SHORT_TEMPLATES, rng)(c);
    var tail = meaning ? pick(MEANING_TAILS, rng)(meaning) : ".";
    var sentence = cap(body + tail);

    // Too long? Fall back to leaner constructions (item/meaning stay verbatim).
    if (sentence.length > 220) {
      body = isLong
        ? art(adj) + " " + adj + " " + kw + " " + c.act + " the " + locus + ", roaring “" + item + "”"
        : art(adj) + " " + adj + " " + item + " " + c.act + " the " + locus;
      tail = meaning ? " — “" + meaning + "”." : ".";
      sentence = cap(body + tail);
    }
    if (sentence.length > 220) {
      body = isLong
        ? "the " + kw + " " + c.act + " the " + locus + " — “" + item + "”"
        : "the " + item + " " + c.act + " the " + locus;
      tail = meaning ? " — “" + meaning + "”." : ".";
      sentence = cap(body + tail);
    }

    var locusHint = locus.split(/\s+/).length > 3 ? (extractKeyword(locus) || locus) : locus;
    var imageHint = (adj + " " + kw + ", " + locusHint).toLowerCase();

    return { sentence: sentence, emoji: emojiFor(item), imageHint: imageHint };
  }

  // ---------------------------------------------------------------- story chain (link method)

  var LINKS = [
    function (a, b) { return "The " + a + " explodes into confetti, and out of the cloud struts the " + b + "."; },
    function (a, b) { return "The " + a + " swallows the " + b + " whole, then burps out glitter."; },
    function (a, b) { return "A giant " + a + " arm-wrestles the " + b + " on a creaking table, sweat flying."; },
    function (a, b) { return "The " + a + " rides the " + b + " like a rodeo bull, sparks streaming behind them."; },
    function (a, b) { return "The " + a + " melts into bubbling goo that re-forms as the " + b + ", still steaming."; },
    function (a, b) { return "The " + a + " hurls the " + b + " across the sky like a flaming javelin."; },
    function (a, b) { return "The " + a + " unzips itself and the " + b + " steps out, grinning."; },
    function (a, b) { return "The " + a + " and the " + b + " slow-dance wildly until the floor cracks beneath them."; },
    function (a, b) { return "The " + a + " sneezes so hard that the " + b + " rockets out of its nose."; },
    function (a, b) { return "Without warning, the " + a + " paints a door in midair and the " + b + " kicks it open."; },
    function (a, b) { return "The " + a + " shrinks to the size of a pea and hides inside the " + b + ", giggling."; },
    function (a, b) { return "The " + a + " inflates like a parade balloon and drags the " + b + " into the sky."; }
  ];

  function makeStoryChain(items, rng) {
    var list;
    if (Array.isArray(items)) list = items;
    else if (items == null) list = [];
    else list = [items];

    var names = list.map(function (x) { return str(x) || "mystery item"; });
    if (!names.length) return [];

    var r = toRng(rng, names.join("|"));
    var out = [];
    var lastIdx = -1;

    for (var i = 0; i < names.length; i++) {
      var a = names[i];
      var b = names[(i + 1) % names.length];
      var s;
      if (names.length === 1) {
        s = "The " + a + " grabs its own tail and cartwheels in a circle, cackling — closing the loop.";
      } else {
        var idx = pickIndex(r, LINKS.length);
        if (idx === lastIdx) idx = (idx + 1) % LINKS.length;
        lastIdx = idx;
        s = LINKS[idx](a, b);
        if (i === names.length - 1) {
          s = s.replace(/\.$/, "") + " — and you’re right back where you started.";
        }
      }
      out.push(s);
    }
    return out;
  }

  // ---------------------------------------------------------------- public API

  return {
    actions: ACTIONS,
    adjectives: ADJECTIVES,
    sensory: SENSORY,
    emojiFor: emojiFor,
    extractKeyword: extractKeyword,
    makeMnemonic: makeMnemonic,
    makeStoryChain: makeStoryChain
  };
})();
