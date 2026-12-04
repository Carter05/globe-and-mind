// ===== The mental maths tricks and strategies, and the learning path =====
// This file is the single source of truth: the Learning path, Practice, Timed test and
// Custom mix all read it. MATH_UNITS (at the bottom) sets the order they're learned in.
//
// Each trick has:
//   name    – the title shown in the list
//   level   – "easy", "medium" or "hard". Medium and hard tricks have a full lesson
//             (js/mind/lessons.js) and unlock for Timed tests and Mixed after a mastery check.
//   basics  – true for the multiplication and division strategies that "Which strategy
//             fits?" asks about (js/mind/basics.js).
//   how     – the explanation. Maths goes between \( and \) so KaTeX draws it.
//   example – one worked example, written in TeX (shown big, on its own line)
//   drill   – true for the times-table drills
//
// String.raw`...` lets us write TeX backslashes (like \times) exactly once,
// instead of having to double them up as \\times.

const TRICKS = [
  {
    name: "Multiply by 11",
    level: "medium",
    basics: true,
    how: String.raw`Two digits: add them and put the sum in the middle. If the sum is \(10\) or more, carry the \(1\) to the left digit: \(87 \times 11 = 957\). Three digits \(a\,b\,c\): the answer is \(a \,|\, a{+}b \,|\, b{+}c \,|\, c\), carrying \(1\) to the left when a middle sum is \(10\) or more: \(352 \times 11 = 3 \,|\, 8 \,|\, 7 \,|\, 2 = 3872\), and \(789 \times 11 = 7 \,|\, 15 \,|\, 17 \,|\, 9 \rightarrow 8679\).`,
    example: String.raw`43 \times 11 = 4\,\underline{7}\,3 = 473`
  },
  {
    name: "Square a number ending in 5",
    level: "medium",
    how: String.raw`Let \(n\) be the digits before the \(5\). Work out \(n \times (n+1)\), then write \(25\) after it.`,
    example: String.raw`35^2:\ 3 \times 4 = 12 \Rightarrow 1225`
  },
  {
    name: "Multiply by 5",
    level: "easy",
    basics: true,
    how: String.raw`Halve the number, then multiply by \(10\).`,
    example: String.raw`48 \times 5 = 24 \times 10 = 240`
  },
  {
    name: "Multiply by 25",
    level: "medium",
    how: String.raw`Divide by \(4\), then multiply by \(100\).`,
    example: String.raw`36 \times 25 = 9 \times 100 = 900`
  },
  {
    name: "Multiply by 9",
    level: "easy",
    basics: true,
    how: String.raw`Multiply by \(10\), then subtract the number.`,
    example: String.raw`27 \times 9 = 270 - 27 = 243`
  },
  {
    name: "Percent swap",
    level: "easy",
    how: String.raw`\(x\%\) of \(y\) equals \(y\%\) of \(x\). Swap them when the other way round is easier.`,
    example: String.raw`8\%\text{ of }50 = 50\%\text{ of }8 = 4`
  },
  {
    name: "Difference of squares",
    level: "hard",
    how: String.raw`\((a-b)(a+b) = a^2 - b^2\). Use it when both numbers are the same distance from an easy middle number.`,
    example: String.raw`47 \times 53 = 50^2 - 3^2 = 2491`
  },
  {
    name: "Near 100",
    level: "hard",
    how: String.raw`Find how far each number is below \(100\). Left part: one number minus the other's distance. Right part: the two distances multiplied, always written as two digits. For \(98 \times 97\): \(95 \,\vert\, 06 = 9506\).`,
    example: String.raw`97 \times 96:\ 93 \,\vert\, 12 = 9312`
  },
  {
    name: "Square near 50",
    level: "hard",
    how: String.raw`\((50+d)^2 = (25+d) \times 100 + d^2\). Works below \(50\) too, with \(d\) negative: \(47^2 = 2200 + 9 = 2209\).`,
    example: String.raw`53^2 = 2800 + 9 = 2809`
  },
  {
    name: "Round and fix",
    level: "medium",
    basics: true,
    how: String.raw`Round to an easy number, do the sum, then correct for the bit you added or removed: \(19 \times 6 = 20 \times 6 - 6\).`,
    example: String.raw`298 \times 4 = 1200 - 8 = 1192`
  },
  {
    name: "Left-to-right adding",
    level: "easy",
    how: String.raw`Add the biggest place values first (hundreds, then tens, then ones), then combine.`,
    example: String.raw`476 + 358 = 700 + 120 + 14 = 834`
  },
  {
    name: "Divisibility rules",
    level: "medium",
    basics: true,
    how: String.raw`Check without dividing. \(2\): the last digit is even. \(5\): it ends in \(0\) or \(5\). \(10\): it ends in \(0\). \(3\): the digits add up to a multiple of \(3\). \(9\): the digits add up to a multiple of \(9\). \(4\): the last two digits make a multiple of \(4\). \(6\): it passes the tests for both \(2\) and \(3\).`,
    example: String.raw`741 \div 3?\ 7+4+1 = 12\ \checkmark`
  },
  {
    name: "Rule of 72",
    level: "medium",
    how: String.raw`Money growing at a yearly rate doubles in roughly \(\dfrac{72}{\text{rate}}\) years.`,
    example: String.raw`\text{at }8\%:\ \dfrac{72}{8} \approx 9\text{ years}`
  },
  {
    name: "Fraction to decimal",
    level: "hard",
    how: String.raw`Memorize the decimals for \(\tfrac{1}{7}\) to \(\tfrac{1}{16}\).`,
    example: String.raw`\tfrac{1}{8} = 0.125`
  },
  {
    name: "Split and multiply",
    level: "medium",
    basics: true,
    how: String.raw`Break one number apart into easy parts (tens and ones), multiply each part, then add: \(7 \times 36 = 7 \times 30 + 7 \times 6\).`,
    example: String.raw`34 \times 7 = 210 + 28 = 238`
  },

  // ----- 16 onwards: "Times tables & division" (drills and strategies) -----
  {
    name: "Times tables 2–12",
    level: "easy",
    drill: true,
    how: String.raw`Know these by heart. Stuck? Build from a fact you know: \(\times 5\) is half of \(\times 10\), so \(7 \times 8 = 7 \times 5 + 7 \times 3 = 35 + 21\).`,
    example: String.raw`7 \times 8 = 35 + 21 = 56`
  },
  {
    name: "Times tables 13–20",
    level: "medium",
    drill: true,
    how: String.raw`Split the teen number into \(10\) and the rest: \(16 \times 7 = 10 \times 7 + 6 \times 7\). Two teens (Hard): add one number to the other's ones digit, times \(10\), plus the ones multiplied: \(13 \times 14 = 170 + 12 = 182\).`,
    example: String.raw`16 \times 7 = 70 + 42 = 112`
  },
  {
    name: "2-digit × 1-digit",
    level: "easy",
    drill: true,
    how: String.raw`Multiply the tens, then the ones, then add: \(47 \times 6 = 240 + 42\).`,
    example: String.raw`47 \times 6 = 240 + 42 = 282`
  },
  {
    name: "2-digit × 2-digit",
    level: "hard",
    drill: true,
    how: String.raw`Split the second number into tens and ones, do two easier multiplications, then add: \(34 \times 27 = 34 \times 20 + 34 \times 7\).`,
    example: String.raw`34 \times 27 = 680 + 238 = 918`
  },
  {
    name: "Doubling (×2, ×4, ×8)",
    level: "easy",
    basics: true,
    how: String.raw`\(\times 2\) is one double, \(\times 4\) is double twice, \(\times 8\) is double three times.`,
    example: String.raw`37 \times 4:\ 37 \rightarrow 74 \rightarrow 148`
  },
  {
    name: "Multiply by 12",
    level: "easy",
    basics: true,
    how: String.raw`\(\times 12 = \times 10 + \times 2\): add ten times the number and double the number.`,
    example: String.raw`23 \times 12 = 230 + 46 = 276`
  },
  {
    name: "Multiply by 15",
    level: "medium",
    basics: true,
    how: String.raw`\(\times 15 = \times 10\) plus half of that: ten times the number, then add its half.`,
    example: String.raw`26 \times 15 = 260 + 130 = 390`
  },
  {
    name: "Double and halve",
    level: "medium",
    basics: true,
    how: String.raw`Halve one number and double the other: the answer stays the same. Repeat until the sum is easy: \(16 \times 25 = 8 \times 50 = 4 \times 100\).`,
    example: String.raw`16 \times 25 = 8 \times 50 = 4 \times 100 = 400`
  },
  {
    name: "Halving (÷2, ÷4, ÷8)",
    level: "easy",
    basics: true,
    how: String.raw`\(\div 2\) is one half, \(\div 4\) is halve twice, \(\div 8\) is halve three times.`,
    example: String.raw`312 \div 4:\ 312 \rightarrow 156 \rightarrow 78`
  },
  {
    name: "Divide by 5",
    level: "easy",
    basics: true,
    how: String.raw`Double the number, then divide by \(10\) (because \(\div 5\) is the same as \(\times 2 \div 10\)).`,
    example: String.raw`85 \div 5 = 170 \div 10 = 17`
  },
  {
    name: "Divide by 25",
    level: "medium",
    basics: true,
    how: String.raw`Multiply by \(4\), then divide by \(100\) (because \(25 \times 4 = 100\)).`,
    example: String.raw`325 \div 25 = 1300 \div 100 = 13`
  },
  {
    name: "Chunking",
    level: "medium",
    basics: true,
    how: String.raw`Take away a big, easy chunk (ten or twenty lots of the number), divide the rest, then add the two answers: \(156 \div 12 = 120 \div 12 + 36 \div 12\).`,
    example: String.raw`156 \div 12 = 10 + 3 = 13`
  },
  {
    name: "Times tables backwards",
    level: "easy",
    basics: true,
    how: String.raw`Ask "what times this makes that?": \(56 \div 7\) is the number that makes \(7 \times {?} = 56\).`,
    example: String.raw`7 \times 8 = 56 \Rightarrow 56 \div 7 = 8`
  },
  {
    name: "Estimate first",
    level: "hard",
    basics: true,
    how: String.raw`Round both numbers to get a quick estimate, then check numbers near it with one multiplication: \(391 \div 17 \approx 400 \div 20 = 20\), and \(17 \times 23 = 391\).`,
    example: String.raw`391 \div 17 \approx 20 \Rightarrow 23`
  }
];

// ===== The learning path: 6 units, each building on the one before =====
// Inside a unit, tricks go Easy → Medium → Hard. Every trick is in exactly one unit.
// The last unit, Mixed mastery, has activities instead of tricks: you pick the trick.
const MATH_UNITS = [
  {
    title: "Foundations",
    blurb: "Times tables, dividing with them, adding fast and spotting what divides.",
    tricks: ["Times tables 2–12", "2-digit × 1-digit", "Times tables backwards", "Left-to-right adding",
             "Divisibility rules", "Times tables 13–20"]
  },
  {
    title: "Multiplication strategies",
    blurb: "Quick ways to multiply: double, halve, break apart and round.",
    tricks: ["Doubling (×2, ×4, ×8)", "Multiply by 5", "Multiply by 9", "Multiply by 12",
             "Multiply by 11", "Multiply by 15", "Split and multiply", "Round and fix",
             "Double and halve", "Multiply by 25", "2-digit × 2-digit"]
  },
  {
    title: "Division strategies",
    blurb: "Halve, double, chunk and estimate your way through division.",
    tricks: ["Halving (÷2, ÷4, ÷8)", "Divide by 5", "Divide by 25", "Chunking", "Estimate first"]
  },
  {
    title: "Squares and special products",
    blurb: "Square numbers in your head and multiply numbers that are close together.",
    tricks: ["Square a number ending in 5", "Square near 50", "Near 100", "Difference of squares"]
  },
  {
    title: "Percentages and finance",
    blurb: "Percentages, doubling money and turning fractions into decimals.",
    tricks: ["Percent swap", "Rule of 72", "Fraction to decimal"]
  },
  {
    title: "Mixed mastery",
    blurb: "A problem appears and YOU decide which trick fits, then solve it.",
    tricks: [],
    activities: [
      { id: "Which strategy fits?", mode: "fit", say: "Pick the fastest multiplication or division strategy, then solve" },
      { id: "Name the trick", mode: "spot", say: "Any trick from the path: name it, then solve" }
    ]
  }
];

// The strategies "Which strategy fits?" asks about.
function basicsStrategies() {
  return TRICKS.filter(function (trick) { return trick.basics; });
}

// The tricks of one unit, in path order (Easy → Medium → Hard).
function tricksInUnit(unit) {
  return unit.tricks.map(function (name) {
    return TRICKS.find(function (trick) { return trick.name === name; });
  });
}

// The unit a trick belongs to.
function unitOf(name) {
  return MATH_UNITS.find(function (unit) { return unit.tricks.includes(name); });
}

// Every trick, in path order.
function pathOrder() {
  return MATH_UNITS.reduce(function (names, unit) { return names.concat(unit.tricks); }, []);
}
