// ===== Difficulty settings: Easy, Medium and Hard =====
// Every difficulty setting in the app lives in this ONE file, so you can tweak them here.
// Times are in seconds. 0 means "no timer". Infinity means "no limit".

const DIFFICULTY = {

  // ----- Geography (all Globe games) -----
  geo: {
    easy: {
      label: "Easy",
      blurb: "Big, well-known countries and cities. Pick from 4, hints allowed, no timer, names shown on the globe.",
      places: "famous",       // which countries: see FAMOUS_COUNTRIES below
      minCityPopulation: 5000000, // cities over 5 million (plus big capitals of famous countries)
      answerBy: "choosing",   // "choosing" (multiple choice), "either" (you pick) or "typing"
      hints: Infinity,        // hints per question
      timer: 0,               // seconds per question (0 = no timer)
      labels: true            // country names written on the globe
    },
    medium: {
      label: "Medium",
      blurb: "All countries with over 1 million people. Pick or type, one hint, a relaxed timer.",
      places: "over1million",
      minCityPopulation: 1000000,
      answerBy: "either",
      hints: 1,
      timer: 25,
      labels: false
    },
    hard: {
      label: "Hard",
      blurb: "Every country and territory, even tiny ones. Typing only, no hints, no names, a fast timer.",
      places: "everything",   // all countries plus territories (Greenland, Puerto Rico, Taiwan…)
      minCityPopulation: 300000,
      answerBy: "typing",
      hints: 0,
      timer: 12,
      labels: false
    }
  },

  // ----- Maths (Mind practice and timed tests) -----
  math: {
    easy: {
      label: "Easy",
      blurb: "Small numbers (mostly 2-digit). The trick's method is shown as a hint. No timer.",
      hint: "always",         // "always" = shown with every question
      timer: 0,
      spotTheTrick: false
    },
    medium: {
      label: "Medium",
      blurb: "Bigger numbers. A hint after one wrong try. A relaxed timer.",
      hint: "afterWrong",     // first wrong answer → hint, and one more try
      timer: 30,
      spotTheTrick: false
    },
    hard: {
      label: "Hard",
      blurb: "3-digit and harder numbers. No hints, a fast timer, and Mixed makes you spot the trick.",
      hint: "never",
      timer: 15,
      spotTheTrick: true      // in "All tricks, mixed up": first pick which trick fits
    }
  }
};

// "Big and well-known" countries for Easy: any country with at least this many
// people OR this much land, plus the extra ones listed by code.
const FAMOUS_COUNTRIES = {
  minPopulation: 20000000,  // 20 million people
  minArea: 1000000,         // 1 million km²
  alsoInclude: ["NLD", "BEL", "CHE", "PRT", "GRC", "SWE", "NOR", "IRL", "DNK", "FIN", "AUT",
                "NZL", "ISR", "CUB", "CHL", "SGP", "ISL", "JAM", "CZE", "HUN", "ARE", "CRI"]
};

// Points, used by every game.
const POINTS = {
  correct: 100,      // for each right answer
  speedBonus: 50,    // up to this much extra for answering fast
  fastSeconds: 3,    // with no timer: full speed bonus if you answer within this time…
  slowSeconds: 12,   // …and none after this long
  comboStep: 10,     // extra points for each answer in a row (combo)
  comboMax: 100      // the most a combo can add
};

// Map click: each tap scores 0–100 by how far it is from the right country.
// Inside the country = 100. Otherwise score = round(100 × e^(−distance ÷ scaleKm)),
// so 500 km away ≈ 78, 1,000 km ≈ 61, 2,000 km ≈ 37, 5,000 km ≈ 8.
// Make scaleKm bigger to be kinder, smaller to be stricter.
const MAP_SCORE = {
  scaleKm: 2000,
  veryCloseKm: 500,   // closer than this: "Very close"
  regionKm: 1500      // a sea tap closer than this: "Same region"
};

// Number ranges for each maths trick at each difficulty: [smallest, biggest].
// Used by js/mind/questions.js. Change a range here to make a trick easier or harder.
const MATH_RANGES = {
  "Multiply by 11":              { easy: [10, 99],    medium: [10, 99],     hard: [100, 999] },
  "Square a number ending in 5": { easy: [1, 9],      medium: [10, 19],     hard: [20, 99] },   // the digits before the 5
  "Multiply by 5":               { easy: [12, 98],    medium: [100, 998],   hard: [101, 9999] },
  "Multiply by 25":              { easy: [3, 25],     medium: [26, 100],    hard: [101, 999] },  // easy/medium: ×4 to get the number
  "Multiply by 9":               { easy: [12, 99],    medium: [100, 999],   hard: [1000, 9999] },
  "Percent swap":                { easy: [1, 9],      medium: [1, 24],      hard: [1, 49] },     // how many "steps" the other number is
  "Difference of squares":       { easy: [1, 3],      medium: [1, 9],       hard: [1, 9] },      // how far from the middle (hard: middles over 100)
  "Near 100":                    { easy: [95, 99],    medium: [91, 99],     hard: [85, 99] },
  "Square near 50":              { easy: [1, 5],      medium: [1, 9],       hard: [10, 19] },    // how far from 50 (either side)
  "Round and fix":               { easy: [2, 5],      medium: [3, 9],       hard: [11, 19] },    // the number you multiply by
  "Left-to-right adding":        { easy: [10, 99],    medium: [100, 999],   hard: [1000, 9999] },
  "Divisibility rules":          { easy: [100, 999],  medium: [1000, 9999], hard: [100000, 999999] },
  "Rule of 72":                  { easy: [2, 12],     medium: [2, 36],      hard: [2, 36] },     // hard also asks the rate back
  "Fraction to decimal":         { easy: [7, 10],     medium: [7, 16],      hard: [7, 16] },     // hard uses top numbers above 1
  "Split and multiply":          { easy: [12, 99],    medium: [100, 999],   hard: [12, 99] },    // hard: 2-digit × 2-digit

  // ----- Times tables & division -----
  "Times tables 2–12":           { easy: [2, 10],     medium: [2, 12],      hard: [2, 12] },
  "Times tables 13–20":          { easy: [13, 20],    medium: [13, 20],     hard: [11, 19] },    // easy ×2–5, medium ×2–9, hard teen × teen
  "2-digit × 1-digit":           { easy: [12, 49],    medium: [12, 99],     hard: [12, 99] },    // hard: only ×6 to ×9
  "2-digit × 2-digit":           { easy: [11, 30],    medium: [11, 60],     hard: [11, 99] },
  "Doubling (×2, ×4, ×8)":       { easy: [11, 50],    medium: [13, 99],     hard: [101, 499] },  // easy ×2/×4, medium ×4/×8, hard ×8
  "Multiply by 12":              { easy: [3, 20],     medium: [13, 99],     hard: [101, 999] },
  "Multiply by 15":              { easy: [2, 20],     medium: [12, 99],     hard: [101, 999] },
  "Double and halve":            { easy: [3, 12],     medium: [6, 24],      hard: [3, 30] },     // half of the even number
  "Halving (÷2, ÷4, ÷8)":        { easy: [11, 60],    medium: [13, 150],    hard: [101, 600] },  // the answer
  "Divide by 5":                 { easy: [3, 40],     medium: [21, 200],    hard: [101, 999] },  // easy/medium: the answer; hard: any number (decimals)
  "Divide by 25":                { easy: [2, 20],     medium: [21, 99],     hard: [101, 999] },  // easy/medium: the answer; hard: any number (decimals)
  "Chunking":                    { easy: [11, 30],    medium: [11, 40],     hard: [21, 99] },    // the answer
  "Times tables backwards":      { easy: [2, 10],     medium: [2, 12],      hard: [2, 12] },     // hard divides by 13–20
  "Estimate first":              { easy: [11, 30],    medium: [11, 60],     hard: [21, 99] }     // the answer
};
