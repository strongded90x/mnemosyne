// 03_num.js — MNEMOSYNE Major System number encoder.
// Maps digit pairs 00-99 (and single-digit pegs) to vivid, phonetically
// verified nouns; encodes arbitrary digit strings into imageable word chains.
// Public API: window.MNEMO_NUM = { majorDict, pegs1, encodeNumber, soundsFor, explainer }

window.MNEMO_NUM = (function () {

  // ---------------------------------------------------------------
  // Major System consonant values (SOUNDS, not spelling):
  //   0=s,z  1=t,d  2=n  3=m  4=r  5=l  6=j,sh,ch  7=k,hard g  8=f,v  9=p,b
  // Vowels and w, h, y carry no value. Silent letters are ignored.
  // Every entry below was checked phonetically: the word's consonant
  // sounds are exactly the two digits, in order, with nothing extra.
  // ---------------------------------------------------------------
  var majorDict = {
    "00": ["sauce", "seesaw", "Zeus"],            // s-s / s-s / z-s
    "01": ["seed", "soda", "suit"],               // s-d / s-d / s-t
    "02": ["sun", "swan", "sign"],                // s-n / s-(w)-n / s-n (g silent)
    "03": ["sumo", "psalm", "seam"],              // s-m / s-m (p,l silent) / s-m
    "04": ["czar", "zero", "seer"],               // z-r / z-r / s-r
    "05": ["seal", "sail", "soil"],               // s-l
    "06": ["sash", "switch", "siege"],            // s-sh / s-(w)-ch / s-j
    "07": ["sock", "sack", "ski"],                // s-k
    "08": ["safe", "sofa", "sieve"],              // s-f / s-f / s-v
    "09": ["soap", "soup", "sub"],                // s-p / s-p / s-b
    "10": ["dice", "toes", "daisy"],              // d-s / t-z / d-z
    "11": ["teddy", "tattoo", "toad", "dad"],     // t-d / t-t / t-d / d-d
    "12": ["tin", "tuna", "dune"],                // t-n / t-n / d-n
    "13": ["dime", "dam", "tomb"],                // d-m / d-m / t-m (b silent)
    "14": ["tire", "deer", "door"],               // t-r / d-r / d-r
    "15": ["doll", "towel", "tile"],              // d-l / t-(w)-l / t-l
    "16": ["dish", "ditch", "tissue"],            // d-sh / d-ch / t-sh
    "17": ["duck", "dog", "taco"],                // d-k / d-g / t-k
    "18": ["dove", "tofu", "taffy"],              // d-v / t-f / t-f
    "19": ["tub", "tape", "tuba"],                // t-b / t-p / t-b
    "20": ["nose", "noose", "ounce"],             // n-z / n-s / n-s
    "21": ["net", "nut", "knot"],                 // n-t (k silent in knot)
    "22": ["nun", "onion", "noon"],               // n-n (y in onion has no value)
    "23": ["gnome", "enemy", "name"],             // n-m (g silent in gnome)
    "24": ["Nero", "nori", "winery"],             // n-r / n-r / (w)-n-r
    "25": ["nail", "Nile"],                       // n-l
    "26": ["nacho", "notch", "niche"],            // n-ch / n-ch / n-sh
    "27": ["neck", "nag", "Nike"],                // n-k / n-g / n-k
    "28": ["knife", "navy", "nephew"],            // n-f (k silent) / n-v / n-f
    "29": ["knob", "honeybee", "nib"],            // n-b (k silent) / (h)-n-b / n-b
    "30": ["mouse", "moose", "maze"],             // m-s / m-s / m-z
    "31": ["mat", "maid", "meat"],                // m-t / m-d / m-t
    "32": ["moon", "money", "mane"],              // m-n
    "33": ["mummy", "mime", "memo"],              // m-m
    "34": ["hammer", "mare", "mower"],            // (h)-m-r / m-r / m-r
    "35": ["mole", "mule", "mail"],               // m-l
    "36": ["match", "mesh", "image"],             // m-ch / m-sh / m-j
    "37": ["mug", "hammock", "mocha"],            // m-g / (h)-m-k / m-k
    "38": ["movie", "muff", "mafia"],             // m-v / m-f / m-f
    "39": ["map", "mop", "amoeba"],               // m-p / m-p / m-b
    "40": ["rose", "rice", "horse"],              // r-z / r-s / (h)-r-s
    "41": ["rat", "road", "radio"],               // r-t / r-d / r-d
    "42": ["rain", "rhino", "heron"],             // r-n / r-n (h silent) / (h)-r-n
    "43": ["ram", "worm", "rum"],                 // r-m / (w)-r-m / r-m
    "44": ["aurora", "warrior", "rower"],         // r-r
    "45": ["rail", "reel", "roll"],               // r-l
    "46": ["roach", "ridge", "rash"],             // r-ch / r-j / r-sh
    "47": ["rock", "rake", "rug"],                // r-k / r-k / r-g
    "48": ["roof", "reef", "wharf"],              // r-f / r-f / (w)-r-f
    "49": ["rope", "harp", "rib"],                // r-p / (h)-r-p / r-b
    "50": ["lace", "lasso", "louse"],             // l-s
    "51": ["lid", "lady", "light"],               // l-d / l-d / l-t (gh silent)
    "52": ["lion", "loon", "lane"],               // l-n
    "53": ["llama", "lime", "lamb", "loom"],      // l-m (b silent in lamb)
    "54": ["lure", "lorry", "lawyer"],            // l-r (y in lawyer has no value)
    "55": ["lily", "lolly"],                      // l-l
    "56": ["leash", "latch", "lodge"],            // l-sh / l-ch / l-j
    "57": ["lock", "log", "elk"],                 // l-k / l-g / l-k
    "58": ["wolf", "leaf", "lava"],               // (w)-l-f / l-f / l-v
    "59": ["lip", "wallaby", "loop"],             // l-p / (w)-l-b / l-p
    "60": ["cheese", "juice", "shoes"],           // ch-z / j-s / sh-z
    "61": ["jet", "sheet", "shadow"],             // j-t / sh-t / sh-d
    "62": ["chain", "ocean", "gin"],              // ch-n / sh-n / j-n
    "63": ["jam", "gem", "chime"],                // j-m / j-m / ch-m
    "64": ["chair", "cherry", "shower"],          // ch-r / ch-r / sh-r
    "65": ["shell", "jail", "jewel"],             // sh-l / j-l / j-l
    "66": ["judge", "choo-choo"],                 // j-j / ch-ch
    "67": ["chick", "shack", "check"],            // ch-k / sh-k / ch-k
    "68": ["chef", "chive", "Chevy"],             // sh-f / ch-v / sh-v
    "69": ["ship", "sheep", "jeep"],              // sh-p / sh-p / j-p
    "70": ["goose", "case", "gas"],               // g-s / k-s / g-s
    "71": ["cat", "kite", "goat"],                // k-t / k-t / g-t
    "72": ["coin", "queen", "cane"],              // k-n / k-(w)-n / k-n
    "73": ["comb", "gum", "cameo"],               // k-m (b silent) / g-m / k-m
    "74": ["car", "crow", "gear"],                // k-r / k-r / g-r
    "75": ["koala", "eagle", "coal", "glue"],     // k-l / g-l / k-l / g-l
    "76": ["cage", "couch", "cash"],              // k-j / k-ch / k-sh
    "77": ["cake", "gecko", "cook"],              // k-k / g-k / k-k
    "78": ["coffee", "cave", "cuff"],             // k-f / k-v / k-f
    "79": ["cup", "cowboy", "cube"],              // k-p / k-b / k-b
    "80": ["face", "vase", "office"],             // f-s / v-s / f-s
    "81": ["photo", "foot", "food"],              // f-t / f-t / f-d
    "82": ["phone", "fan", "vine"],               // f-n / f-n / v-n
    "83": ["foam", "fume"],                       // f-m
    "84": ["fire", "fairy", "ferry"],             // f-r
    "85": ["waffle", "file", "veil"],             // (w)-f-l / f-l / v-l
    "86": ["fish", "fudge", "veggie"],            // f-sh / f-j / v-j
    "87": ["fig", "fog"],                         // f-g
    "88": ["fife", "Fifi"],                       // f-f
    "89": ["fob", "fib", "phobia"],               // f-b
    "90": ["bus", "boss", "bass"],                // b-s
    "91": ["bat", "boat", "pot"],                 // b-t / b-t / p-t
    "92": ["pan", "bone", "piano"],               // p-n / b-n / p-n
    "93": ["puma", "bomb", "poem"],               // p-m / b-m (b silent) / p-m
    "94": ["bear", "pear", "berry"],              // b-r / p-r / b-r
    "95": ["bell", "apple", "ball"],              // b-l / p-l / b-l
    "96": ["peach", "badge", "beach"],            // p-ch / b-j / b-ch
    "97": ["pig", "book", "bike"],                // p-g / b-k / b-k
    "98": ["beef", "beehive", "puff"],            // b-f / b-(h)-v / p-f
    "99": ["puppy", "pipe", "baby"]               // p-p / p-p / b-b
  };

  // Single-digit pegs: exactly ONE valued consonant sound each.
  var pegs1 = {
    "0": "sea",   // s
    "1": "tie",   // t
    "2": "hen",   // n (h has no value)
    "3": "ham",   // m (h has no value)
    "4": "oar",   // r
    "5": "owl",   // l
    "6": "shoe",  // sh
    "7": "cow",   // k (w has no value)
    "8": "ivy",   // v
    "9": "bee"    // b
  };

  var SOUND_NAMES = {
    "0": "s, z",
    "1": "t, d",
    "2": "n",
    "3": "m",
    "4": "r",
    "5": "l",
    "6": "j, sh, ch, soft g",
    "7": "k, hard g",
    "8": "f, v",
    "9": "p, b"
  };

  var explainer = [
    { digit: "0", sounds: SOUND_NAMES["0"], hint: "Zero starts with a z sound." },
    { digit: "1", sounds: SOUND_NAMES["1"], hint: "A t has one downstroke, like the digit 1." },
    { digit: "2", sounds: SOUND_NAMES["2"], hint: "An n has two downstrokes." },
    { digit: "3", sounds: SOUND_NAMES["3"], hint: "An m has three downstrokes." },
    { digit: "4", sounds: SOUND_NAMES["4"], hint: "The word four ends in an r sound." },
    { digit: "5", sounds: SOUND_NAMES["5"], hint: "L is the Roman numeral for 50." },
    { digit: "6", sounds: SOUND_NAMES["6"], hint: "A reversed 6 looks like a J." },
    { digit: "7", sounds: SOUND_NAMES["7"], hint: "7 looks like a K on its side (two 7s make a K)." },
    { digit: "8", sounds: SOUND_NAMES["8"], hint: "A cursive f has two loops, like an 8." },
    { digit: "9", sounds: SOUND_NAMES["9"], hint: "9 is a mirror image of P, or a flipped b." }
  ];

  // Defensive string coercion: never throws, always returns a string.
  function toSafeString(value) {
    if (value === null || value === undefined) { return ""; }
    try {
      return String(value);
    } catch (e) {
      return "";
    }
  }

  // soundsFor("7") -> "k, hard g". Accepts a digit character (or any
  // string containing a digit); returns "" for anything unrecognizable.
  function soundsFor(digitChar) {
    var s = toSafeString(digitChar).trim();
    if (Object.prototype.hasOwnProperty.call(SOUND_NAMES, s)) {
      return SOUND_NAMES[s];
    }
    var m = s.match(/[0-9]/);
    return m ? SOUND_NAMES[m[0]] : "";
  }

  // encodeNumber("3.14159") -> chunks "31","41","5","9"? No — non-digits
  // are stripped first ("314159"), then paired left-to-right: "31","41","59".
  // A single leftover digit at the END is encoded with pegs1.
  // Returns [] for empty/invalid input. Never throws.
  function encodeNumber(numStr) {
    var digits = toSafeString(numStr).replace(/[^0-9]/g, "");
    if (digits.length === 0) { return []; }

    var result = [];
    var i = 0;
    while (i < digits.length) {
      if (digits.length - i >= 2) {
        var pair = digits.slice(i, i + 2);
        var entries = majorDict[pair] || [];
        result.push({
          chunk: pair,
          word: entries.length > 0 ? entries[0] : "",
          alternatives: entries.slice(1)
        });
        i += 2;
      } else {
        var single = digits.charAt(i);
        result.push({
          chunk: single,
          word: pegs1[single] || "",
          alternatives: []
        });
        i += 1;
      }
    }
    return result;
  }

  return {
    majorDict: majorDict,
    pegs1: pegs1,
    encodeNumber: encodeNumber,
    soundsFor: soundsFor,
    explainer: explainer
  };
})();
