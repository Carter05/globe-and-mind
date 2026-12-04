// ===== Full lessons for the Medium and Hard tricks =====
// Each lesson has:
//   why      – why the trick is true: a sentence (say) and pictures (visual), see drawVisual()
//   examples – 3 worked examples, easy to harder, shown one step at a time
//              { q: the question in TeX, steps: [{ say: words, tex: one step in TeX }] }
//   mistakes – common mistakes: { tex: the WRONG working (on purpose), say: what went wrong }
// "say" text can contain maths between \( and \) (typeset by KaTeX).
// tools/check-maths.js checks that every example step adds up (mistakes are skipped, they're wrong on purpose).
//
// Pictures (visual):
//   { area: { cols, rows, cells } } – a rectangle cut into pieces (an "area model"): column and row
//        labels are the parts of each number, each cell is their product. Negative cells are red.
//   { bar: [[tex, size], ...] } – a bar cut into pieces, sized by "size"
//   { tex: "..." } – a formula on its own line

const GUIDED_QUESTIONS = 6;   // guided practice: 2 with every step, 2 with hints, 2 on your own
const MASTERY_QUESTIONS = 5;  // the mastery check…
const MASTERY_PASS = 4;       // …needs this many right to unlock the trick

const LESSONS = {
  "Multiply by 11": {
    why: {
      say: String.raw`\(\times 11\) is \(\times 10\) plus the number once more. Write the two in columns and every digit lands next to its neighbour, so neighbouring digits get added.`,
      visual: [
        { area: { cols: ["10", "1"], rows: ["352"], cells: [["3520", "352"]] } },
        { tex: String.raw`\begin{array}{r} 3520 \\ +\ \ 352 \\ \hline 3872 \end{array}` }
      ]
    },
    examples: [
      { q: String.raw`43 \times 11`, steps: [
        { say: "Keep the first and last digits, with a gap between them.", tex: String.raw`4 \,\square\, 3` },
        { say: String.raw`Add the two digits, \(4 + 3 = 7\), and put it in the gap.`, tex: String.raw`4 \,\vert\, 4{+}3 \,\vert\, 3 = 4 \,\vert\, 7 \,\vert\, 3` },
        { say: "Read it off.", tex: String.raw`43 \times 11 = 473` }
      ] },
      { q: String.raw`87 \times 11`, steps: [
        { say: String.raw`Add the digits: \(8 + 7 = 15\). That's too big for one gap.`, tex: String.raw`8 \,\vert\, 8{+}7 \,\vert\, 7 = 8 \,\vert\, 15 \,\vert\, 7` },
        { say: String.raw`Keep the \(5\) and carry the \(1\) to the left: \(8 + 1 = 9\).`, tex: String.raw`8 \,\vert\, 15 \,\vert\, 7 = 9 \,\vert\, 5 \,\vert\, 7` },
        { say: "Read it off.", tex: String.raw`87 \times 11 = 957` }
      ] },
      { q: String.raw`789 \times 11`, steps: [
        { say: "Three digits: first | first + second | second + third | last.", tex: String.raw`7 \,\vert\, 7{+}8 \,\vert\, 8{+}9 \,\vert\, 9 = 7 \,\vert\, 15 \,\vert\, 17 \,\vert\, 9` },
        { say: String.raw`Carry from the right: keep the \(7\) of \(17\), add \(1\) to \(15\).`, tex: String.raw`7 \,\vert\, 15 \,\vert\, 17 \,\vert\, 9 = 7 \,\vert\, 16 \,\vert\, 7 \,\vert\, 9` },
        { say: String.raw`Keep the \(6\) of \(16\), add \(1\) to the \(7\).`, tex: String.raw`7 \,\vert\, 16 \,\vert\, 7 \,\vert\, 9 = 8 \,\vert\, 6 \,\vert\, 7 \,\vert\, 9 = 8679` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`87 \times 11 = 8157`, say: String.raw`Forgot to carry. When a middle sum is \(10\) or more, keep its last digit and add \(1\) to the digit on its left: \(957\). Spot it: \(87 \times 11\) must be under \(1000\).` },
      { tex: String.raw`352 \times 11 = 382`, say: String.raw`Missed a sum. A 3-digit number has two neighbour pairs, so the answer has 4 digits: \(3 \,\vert\, 8 \,\vert\, 7 \,\vert\, 2 = 3872\).` }
    ]
  },

  "Square a number ending in 5": {
    why: {
      say: String.raw`Write the number as \(10n + 5\). The four pieces of its square are \(100n^2\), two lots of \(50n\), and \(25\). Together: \(100\,n(n+1) + 25\), which is "\(n\) times the next number, then \(25\)".`,
      visual: [
        { area: { cols: ["10n", "5"], rows: ["10n", "5"], cells: [["100n^2", "50n"], ["50n", "25"]], sizes: [4, 1] } },
        { tex: String.raw`(10n+5)^2 = 100n^2 + 100n + 25 = 100\,n(n+1) + 25` }
      ]
    },
    examples: [
      { q: String.raw`35^2`, steps: [
        { say: String.raw`\(n\) is the digits before the \(5\): here \(n = 3\).`, tex: String.raw`35 = 10 \times 3 + 5` },
        { say: "Multiply n by the next number up.", tex: String.raw`3 \times 4 = 12` },
        { say: String.raw`Write \(25\) after it.`, tex: String.raw`35^2 = 1225` }
      ] },
      { q: String.raw`65^2`, steps: [
        { say: String.raw`\(n = 6\), the next number is \(7\).`, tex: String.raw`6 \times 7 = 42` },
        { say: String.raw`Write \(25\) after it.`, tex: String.raw`65^2 = 4225` }
      ] },
      { q: String.raw`115^2`, steps: [
        { say: String.raw`\(n\) is everything before the \(5\): \(n = 11\).`, tex: String.raw`11 \times 12 = 132` },
        { say: String.raw`Write \(25\) after it.`, tex: String.raw`115^2 = 13225` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`35^2 = 925`, say: String.raw`Used \(n \times n\) (\(3 \times 3\)). It's \(n\) times the NEXT number: \(3 \times 4 = 12\), so \(1225\).` },
      { tex: String.raw`125^2 = 625`, say: String.raw`Took only the last digit before the 5. \(n\) is all of it, \(12\): \(12 \times 13 = 156\), so \(15625\).` }
    ]
  },

  "Multiply by 25": {
    why: {
      say: String.raw`\(25\) is a quarter of \(100\): four \(25\)s make \(100\). So \(n \times 25\) is a quarter of \(n \times 100\).`,
      visual: [
        { bar: [["25", 1], ["25", 1], ["25", 1], ["25", 1]], caption: String.raw`4 \times 25 = 100` },
        { tex: String.raw`n \times 25 = n \times \frac{100}{4} = \frac{n}{4} \times 100` }
      ]
    },
    examples: [
      { q: String.raw`36 \times 25`, steps: [
        { say: "Divide by 4.", tex: String.raw`36 \div 4 = 9` },
        { say: "Multiply by 100.", tex: String.raw`9 \times 100 = 900` },
        { say: "Done.", tex: String.raw`36 \times 25 = 900` }
      ] },
      { q: String.raw`88 \times 25`, steps: [
        { say: "Divide by 4 (halve twice: 44, then 22).", tex: String.raw`88 \div 4 = 22` },
        { say: "Multiply by 100.", tex: String.raw`88 \times 25 = 22 \times 100 = 2200` }
      ] },
      { q: String.raw`123 \times 25`, steps: [
        { say: "Divide by 4. It doesn't go exactly, and that's fine.", tex: String.raw`123 \div 4 = 30.75` },
        { say: "Multiply by 100 (move the point two places).", tex: String.raw`123 \times 25 = 30.75 \times 100 = 3075` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`36 \times 25 = 9 \times 10 = 90`, say: String.raw`Multiplied by \(10\) instead of \(100\). Spot it: \(36 \times 25\) must be more than \(36 \times 20 = 720\).` },
      { tex: String.raw`123 \times 25 = 30 \times 100 = 3000`, say: String.raw`Dropped the decimal: \(123 \div 4 = 30.75\), so the answer is \(3075\).` }
    ]
  },

  "Round and fix": {
    why: {
      say: String.raw`\(19 \times 6\) is a \(20 \times 6\) rectangle with a thin \(1 \times 6\) strip taken off. Multiply the round number, then remove the strip.`,
      visual: [
        { area: { cols: ["20", "-1"], rows: ["6"], cells: [["120", "-6"]] } },
        { tex: String.raw`19 \times 6 = 20 \times 6 - 1 \times 6 = 120 - 6 = 114` }
      ]
    },
    examples: [
      { q: String.raw`19 \times 6`, steps: [
        { say: String.raw`Round \(19\) up to \(20\) (that's \(1\) too many).`, tex: String.raw`20 \times 6 = 120` },
        { say: String.raw`You added \(1\) six times, so take off \(6\).`, tex: String.raw`19 \times 6 = 120 - 6 = 114` }
      ] },
      { q: String.raw`298 \times 4`, steps: [
        { say: String.raw`Round \(298\) up to \(300\) (\(2\) too many).`, tex: String.raw`300 \times 4 = 1200` },
        { say: String.raw`Take off the extra: \(2 \times 4 = 8\).`, tex: String.raw`298 \times 4 = 1200 - 8 = 1192` }
      ] },
      { q: String.raw`3997 \times 7`, steps: [
        { say: String.raw`Round up to \(4000\) (\(3\) too many).`, tex: String.raw`4000 \times 7 = 28000` },
        { say: String.raw`Take off \(3 \times 7 = 21\).`, tex: String.raw`3997 \times 7 = 28000 - 21 = 27979` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`298 \times 4 = 1200 - 2 = 1198`, say: String.raw`Took off just \(2\). You added \(2\) four times, so take off \(2 \times 4 = 8\): \(1192\).` },
      { tex: String.raw`19 \times 6 = 120 + 6 = 126`, say: "Wrong direction. You rounded UP, so you must take away. Spot it: 19 × 6 has to be less than 20 × 6." }
    ]
  },

  "Split and multiply": {
    why: {
      say: String.raw`Cut the rectangle \(34 \times 7\) into a \(30 \times 7\) piece and a \(4 \times 7\) piece. Two easy areas, then add.`,
      visual: [
        { area: { cols: ["30", "4"], rows: ["7"], cells: [["210", "28"]] } },
        { tex: String.raw`34 \times 7 = 30 \times 7 + 4 \times 7 = 210 + 28 = 238` }
      ]
    },
    examples: [
      { q: String.raw`34 \times 7`, steps: [
        { say: "Split 34 into 30 and 4.", tex: String.raw`34 \times 7 = 30 \times 7 + 4 \times 7` },
        { say: "Multiply each part, then add.", tex: String.raw`34 \times 7 = 210 + 28 = 238` }
      ] },
      { q: String.raw`7 \times 36`, steps: [
        { say: "Split 36 into 30 and 6.", tex: String.raw`7 \times 36 = 7 \times 30 + 7 \times 6` },
        { say: "Multiply each part, then add.", tex: String.raw`7 \times 36 = 210 + 42 = 252` }
      ] },
      { q: String.raw`234 \times 6`, steps: [
        { say: "Split 234 into 200 and 34.", tex: String.raw`234 \times 6 = 200 \times 6 + 34 \times 6` },
        { say: "Multiply each part, then add.", tex: String.raw`234 \times 6 = 1200 + 204 = 1404` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`34 \times 7 = 210 + 4 = 214`, say: String.raw`Forgot to multiply the small part. BOTH parts get \(\times 7\): \(4 \times 7 = 28\).` }
    ]
  },

  "Divisibility rules": {
    why: {
      say: String.raw`\(10 = 9 + 1\) and \(100 = 99 + 1\), and \(9\) and \(99\) divide by \(3\) and \(9\). So only the digits' sum is left over: if it divides by \(3\) (or \(9\)), so does the number. For \(4\): every hundred divides by \(4\), so only the last two digits matter.`,
      visual: [
        { tex: String.raw`741 = 7 \times 99 + 4 \times 9 + (7 + 4 + 1)` },
        { tex: String.raw`1836 = 1800 + 36 = 4 \times 450 + 4 \times 9` }
      ]
    },
    examples: [
      { q: String.raw`\text{Is }741\text{ divisible by }3\text{?}`, steps: [
        { say: "Add the digits.", tex: String.raw`7 + 4 + 1 = 12` },
        { say: String.raw`\(12 = 3 \times 4\), so yes.`, tex: String.raw`741 = 3 \times 247` }
      ] },
      { q: String.raw`\text{Is }1836\text{ divisible by }4\text{?}`, steps: [
        { say: "Look only at the last two digits: 36.", tex: String.raw`36 = 4 \times 9` },
        { say: "They make a multiple of 4, so yes.", tex: String.raw`1836 = 4 \times 459` }
      ] },
      { q: String.raw`\text{Is }2514\text{ divisible by }6\text{?}`, steps: [
        { say: "For 6 it must pass the 2 test AND the 3 test. It ends in 4, so it's even.", tex: String.raw`2514 = 2 \times 1257` },
        { say: "Digit sum for the 3 test.", tex: String.raw`2 + 5 + 1 + 4 = 12 = 3 \times 4` },
        { say: "Both pass, so yes.", tex: String.raw`2514 = 6 \times 419` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`126:\ \text{even} \Rightarrow \text{divisible by }4`, say: String.raw`Even only proves \(\div 2\). For \(4\), check the last TWO digits: \(26\) isn't a multiple of \(4\), so no.` },
      { tex: String.raw`2 + 4 + 5 = 11 \Rightarrow 245\text{ divisible by }3`, say: String.raw`\(11\) isn't a multiple of \(3\), so \(245\) does NOT divide by \(3\).` }
    ]
  },

  "Rule of 72": {
    why: {
      say: String.raw`Each year multiplies your money by \(1 + \text{rate}\). For everyday rates, \(\text{rate} \times \text{years} \approx 72\) lands very close to doubling, and \(72\) divides by lots of numbers.`,
      visual: [
        { tex: String.raw`8\% \times 9\text{ years}:\ 1.08^{9} \approx 2.00` },
        { tex: String.raw`6\% \times 12\text{ years}:\ 1.06^{12} \approx 2.01` }
      ]
    },
    examples: [
      { q: String.raw`\text{Doubling time at }8\%`, steps: [
        { say: "Divide 72 by the rate.", tex: String.raw`\dfrac{72}{8} = 9` },
        { say: "So about 9 years.", tex: String.raw`\approx 9\text{ years}` }
      ] },
      { q: String.raw`\text{Doubling time at }6\%`, steps: [
        { say: "Divide 72 by the rate.", tex: String.raw`\dfrac{72}{6} = 12` },
        { say: "So about 12 years.", tex: String.raw`\approx 12\text{ years}` }
      ] },
      { q: String.raw`\text{Doubles in }4\text{ years: rate?}`, steps: [
        { say: "Backwards: divide 72 by the years.", tex: String.raw`\dfrac{72}{4} = 18` },
        { say: "So about 18% a year.", tex: String.raw`\approx 18\%` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`\dfrac{100}{8} = 12.5\text{ years}`, say: String.raw`It's \(72\) on top, not \(100\): \(72 \div 8 = 9\) years.` },
      { tex: String.raw`8 \times 72 = 576\text{ years}`, say: "Multiplied instead of dividing. Spot it: higher rates must double FASTER, so the answer gets smaller." }
    ]
  },

  "Multiply by 15": {
    why: {
      say: String.raw`\(15 = 10 + 5\), and \(5\) is half of \(10\). So the \(\times 5\) piece is half of the \(\times 10\) piece.`,
      visual: [
        { area: { cols: ["10", "5"], rows: ["26"], cells: [["260", "130"]] } },
        { tex: String.raw`26 \times 15 = 260 + 130 = 390` }
      ]
    },
    examples: [
      { q: String.raw`26 \times 15`, steps: [
        { say: "Times 10.", tex: String.raw`26 \times 10 = 260` },
        { say: "Half of that.", tex: String.raw`260 \div 2 = 130` },
        { say: "Add.", tex: String.raw`26 \times 15 = 260 + 130 = 390` }
      ] },
      { q: String.raw`48 \times 15`, steps: [
        { say: "Times 10, and half of that.", tex: String.raw`480 \div 2 = 240` },
        { say: "Add.", tex: String.raw`48 \times 15 = 480 + 240 = 720` }
      ] },
      { q: String.raw`333 \times 15`, steps: [
        { say: "Times 10, and half of that.", tex: String.raw`3330 \div 2 = 1665` },
        { say: "Add.", tex: String.raw`333 \times 15 = 3330 + 1665 = 4995` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`26 \times 15 = 260 + 13 = 273`, say: String.raw`Halved the wrong number. Add half of \(260\) (that's \(130\)), not half of \(26\).` }
    ]
  },

  "Double and halve": {
    why: {
      say: String.raw`Cut a \(16 \times 25\) rectangle in half and put the halves end to end: it becomes \(8 \times 50\). Same area, easier sum.`,
      visual: [
        { area: { cols: ["25"], rows: ["16"], cells: [["400"]] } },
        { area: { cols: ["50"], rows: ["8"], cells: [["400"]] } }
      ]
    },
    examples: [
      { q: String.raw`16 \times 25`, steps: [
        { say: "Halve 16, double 25.", tex: String.raw`16 \times 25 = 8 \times 50` },
        { say: "Again.", tex: String.raw`8 \times 50 = 4 \times 100 = 400` }
      ] },
      { q: String.raw`14 \times 35`, steps: [
        { say: "Halve 14, double 35.", tex: String.raw`14 \times 35 = 7 \times 70` },
        { say: "Easy now.", tex: String.raw`7 \times 70 = 490` }
      ] },
      { q: String.raw`24 \times 125`, steps: [
        { say: "Halve and double.", tex: String.raw`24 \times 125 = 12 \times 250` },
        { say: "Again.", tex: String.raw`12 \times 250 = 6 \times 500 = 3000` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`16 \times 25 = 8 \times 25 = 200`, say: "Halved one number but forgot to double the other. Do BOTH: 8 × 50." }
    ]
  },

  "Divide by 25": {
    why: {
      say: String.raw`There are four \(25\)s in every \(100\). So multiply by \(4\) to count quarters, then divide by \(100\).`,
      visual: [
        { bar: [["25", 1], ["25", 1], ["25", 1], ["25", 1]], caption: String.raw`100 \div 25 = 4` },
        { tex: String.raw`\dfrac{n}{25} = \dfrac{4n}{100}` }
      ]
    },
    examples: [
      { q: String.raw`325 \div 25`, steps: [
        { say: "Times 4.", tex: String.raw`325 \times 4 = 1300` },
        { say: "Divide by 100.", tex: String.raw`325 \div 25 = 1300 \div 100 = 13` }
      ] },
      { q: String.raw`2000 \div 25`, steps: [
        { say: "Times 4.", tex: String.raw`2000 \times 4 = 8000` },
        { say: "Divide by 100.", tex: String.raw`2000 \div 25 = 8000 \div 100 = 80` }
      ] },
      { q: String.raw`130 \div 25`, steps: [
        { say: "Times 4.", tex: String.raw`130 \times 4 = 520` },
        { say: "Divide by 100: the answer can be a decimal.", tex: String.raw`130 \div 25 = 520 \div 100 = 5.2` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`325 \div 25 = 325 \div 4 \div 100`, say: String.raw`Divided by \(4\). It's TIMES \(4\), then \(\div 100\). Spot it: \(325 \div 25\) is about \(300 \div 25 = 12\).` }
    ]
  },

  "Chunking": {
    why: {
      say: String.raw`Split \(156\) into a chunk you can divide at a glance (\(120 = 10 \times 12\)) and what's left (\(36 = 3 \times 12\)). The answer is the two counts added.`,
      visual: [
        { bar: [[String.raw`120 = 10 \times 12`, 120], [String.raw`36 = 3 \times 12`, 36]], caption: String.raw`156 \div 12 = 10 + 3 = 13` }
      ]
    },
    examples: [
      { q: String.raw`156 \div 12`, steps: [
        { say: "Take a chunk of ten 12s.", tex: String.raw`156 = 120 + 36` },
        { say: "Divide both chunks.", tex: String.raw`156 \div 12 = 120 \div 12 + 36 \div 12 = 10 + 3 = 13` }
      ] },
      { q: String.raw`252 \div 14`, steps: [
        { say: "Ten 14s is 140.", tex: String.raw`252 = 140 + 112` },
        { say: "Divide both chunks.", tex: String.raw`252 \div 14 = 140 \div 14 + 112 \div 14 = 10 + 8 = 18` }
      ] },
      { q: String.raw`672 \div 16`, steps: [
        { say: "Forty 16s is 640.", tex: String.raw`672 = 640 + 32` },
        { say: "Divide both chunks.", tex: String.raw`672 \div 16 = 640 \div 16 + 32 \div 16 = 40 + 2 = 42` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`156 \div 12 = 10 + 36 = 46`, say: String.raw`Divided only the first chunk. Divide BOTH: \(36 \div 12 = 3\), so \(13\).` }
    ]
  },

  "Times tables 13–20": {
    why: {
      say: String.raw`A teen is \(10\) plus a bit. So \(16 \times 7\) is a \(10 \times 7\) piece plus a \(6 \times 7\) piece. Two teens make four pieces.`,
      visual: [
        { area: { cols: ["10", "6"], rows: ["7"], cells: [["70", "42"]] } },
        { area: { cols: ["10", "3"], rows: ["10", "4"], cells: [["100", "30"], ["40", "12"]] } }
      ]
    },
    examples: [
      { q: String.raw`16 \times 7`, steps: [
        { say: "Split 16 into 10 and 6.", tex: String.raw`16 \times 7 = 10 \times 7 + 6 \times 7` },
        { say: "Add the pieces.", tex: String.raw`16 \times 7 = 70 + 42 = 112` }
      ] },
      { q: String.raw`18 \times 9`, steps: [
        { say: "Split 18 into 10 and 8.", tex: String.raw`18 \times 9 = 90 + 72 = 162` }
      ] },
      { q: String.raw`13 \times 14`, steps: [
        { say: "Add one number to the other's ones digit, then times 10.", tex: String.raw`(13 + 4) \times 10 = 170` },
        { say: "Multiply the ones digits.", tex: String.raw`3 \times 4 = 12` },
        { say: "Add.", tex: String.raw`13 \times 14 = 170 + 12 = 182` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`16 \times 7 = 70 + 6 = 76`, say: String.raw`Forgot to multiply the \(6\): \(6 \times 7 = 42\), so \(112\).` }
    ]
  },

  "Difference of squares": {
    why: {
      say: String.raw`Write \(47 \times 53\) as \((50 - 3)(50 + 3)\). In the grid the two middle pieces, \(+150\) and \(-150\), cancel out. Only \(50^2 - 3^2\) is left.`,
      visual: [
        { area: { cols: ["50", "3"], rows: ["50", "-3"], cells: [["2500", "150"], ["-150", "-9"]] } },
        { tex: String.raw`(m-d)(m+d) = m^2 - d^2` }
      ]
    },
    examples: [
      { q: String.raw`47 \times 53`, steps: [
        { say: "Find the middle: halfway between 47 and 53 is 50, and each is 3 away.", tex: String.raw`47 \times 53 = (50-3)(50+3)` },
        { say: "Square the middle, take away the square of the distance.", tex: String.raw`50^2 - 3^2 = 2500 - 9 = 2491` }
      ] },
      { q: String.raw`38 \times 42`, steps: [
        { say: "Middle 40, distance 2.", tex: String.raw`38 \times 42 = (40-2)(40+2)` },
        { say: "Square, square, take away.", tex: String.raw`40^2 - 2^2 = 1600 - 4 = 1596` }
      ] },
      { q: String.raw`115 \times 125`, steps: [
        { say: "Middle 120, distance 5.", tex: String.raw`115 \times 125 = (120-5)(120+5)` },
        { say: "Square, square, take away.", tex: String.raw`120^2 - 5^2 = 14400 - 25 = 14375` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`47 \times 53 = 2500 + 9 = 2509`, say: String.raw`Added \(d^2\). It's always MINUS: \(2491\). Spot it: the answer must be a bit less than \(50^2\).` },
      { tex: String.raw`46 \times 53 = 50^2 - 3^2`, say: "Not the same distance on both sides (46 is 4 below 50, 53 is 3 above). The trick needs numbers evenly around a middle." }
    ]
  },

  "Near 100": {
    why: {
      say: String.raw`Write \(97 \times 96\) as \((100-3)(100-4)\). The big pieces give \(100 - 3 - 4 = 93\) hundreds; the little corner is \(3 \times 4 = 12\).`,
      visual: [
        { area: { cols: ["100", "-3"], rows: ["100", "-4"], cells: [["10000", "-300"], ["-400", "12"]] } },
        { tex: String.raw`(100-a)(100-b) = 100\,(100-a-b) + ab` }
      ]
    },
    examples: [
      { q: String.raw`97 \times 96`, steps: [
        { say: "How far below 100? 3 and 4.", tex: String.raw`97 = 100 - 3` },
        { say: "Left part: one number minus the other's distance.", tex: String.raw`97 - 4 = 93` },
        { say: "Right part: multiply the distances.", tex: String.raw`3 \times 4 = 12` },
        { say: "Put them side by side.", tex: String.raw`97 \times 96 = 93 \,\vert\, 12 = 9312` }
      ] },
      { q: String.raw`98 \times 97`, steps: [
        { say: "Distances 2 and 3. Left part:", tex: String.raw`98 - 3 = 95` },
        { say: "Right part, always two digits: 6 is written 06.", tex: String.raw`2 \times 3 = 6` },
        { say: "Put them side by side.", tex: String.raw`98 \times 97 = 95 \,\vert\, 06 = 9506` }
      ] },
      { q: String.raw`88 \times 91`, steps: [
        { say: "Distances 12 and 9. Left part:", tex: String.raw`88 - 9 = 79` },
        { say: "Right part: 108 is three digits, so its 1 carries.", tex: String.raw`12 \times 9 = 108` },
        { say: "Add instead of writing side by side.", tex: String.raw`88 \times 91 = 7900 + 108 = 8008` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`98 \times 97 = 95 \,\vert\, 6 = 956`, say: String.raw`The right part must be TWO digits: \(06\), so \(9506\). Spot it: \(98 \times 97\) is nearly \(10000\).` },
      { tex: String.raw`88 \times 91 = 79108`, say: String.raw`When the right part is \(100\) or more, carry: \(7900 + 108 = 8008\).` }
    ]
  },

  "Square near 50": {
    why: {
      say: String.raw`\(53^2\) is a \(50 \times 50\) square, two \(50 \times 3\) strips and a little \(3 \times 3\) corner: \(2500 + 300 + 9\). The \(2500 + 300\) is \((25 + 3)\) hundreds.`,
      visual: [
        { area: { cols: ["50", "3"], rows: ["50", "3"], cells: [["2500", "150"], ["150", "9"]] } },
        { tex: String.raw`(50+d)^2 = 2500 + 100d + d^2 = (25+d) \times 100 + d^2` }
      ]
    },
    examples: [
      { q: String.raw`53^2`, steps: [
        { say: "d = 3 (3 above 50). Hundreds: 25 + 3.", tex: String.raw`(25 + 3) \times 100 = 2800` },
        { say: "Add d².", tex: String.raw`53^2 = 2800 + 9 = 2809` }
      ] },
      { q: String.raw`47^2`, steps: [
        { say: "d = −3 (3 below 50). Hundreds: 25 − 3.", tex: String.raw`(25 - 3) \times 100 = 2200` },
        { say: "Add d². A negative squared is positive.", tex: String.raw`47^2 = 2200 + 9 = 2209` }
      ] },
      { q: String.raw`62^2`, steps: [
        { say: "d = 12. Hundreds: 25 + 12.", tex: String.raw`(25 + 12) \times 100 = 3700` },
        { say: "Add d².", tex: String.raw`62^2 = 3700 + 144 = 3844` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`47^2 = 2200 - 9 = 2191`, say: String.raw`\(d^2\) is always ADDED, even below \(50\): \((-3)^2 = +9\), so \(2209\).` },
      { tex: String.raw`53^2 = 2800 + 3 = 2803`, say: String.raw`Forgot to square \(d\): \(3^2 = 9\).` }
    ]
  },

  "Fraction to decimal": {
    why: {
      say: String.raw`Each fraction is \(1\) divided by the bottom number. Learn a few by heart and get the rest by halving: \(\tfrac{1}{8}\) is half of \(\tfrac{1}{4}\), \(\tfrac{1}{16}\) is half of \(\tfrac{1}{8}\), \(\tfrac{1}{12}\) is half of \(\tfrac{1}{6}\).`,
      visual: [
        { tex: String.raw`\begin{array}{c|c|c|c|c} \tfrac{1}{7} & \tfrac{1}{8} & \tfrac{1}{9} & \tfrac{1}{10} & \tfrac{1}{11} \\ \hline 0.1428\ldots & 0.125 & 0.111\ldots & 0.1 & 0.0909\ldots \end{array}` },
        { tex: String.raw`\begin{array}{c|c|c|c|c} \tfrac{1}{12} & \tfrac{1}{13} & \tfrac{1}{14} & \tfrac{1}{15} & \tfrac{1}{16} \\ \hline 0.0833\ldots & 0.0769\ldots & 0.0714\ldots & 0.0666\ldots & 0.0625 \end{array}` }
      ]
    },
    examples: [
      { q: String.raw`\tfrac{1}{8}`, steps: [
        { say: "Start from one you know.", tex: String.raw`\tfrac{1}{4} = 0.25` },
        { say: "Half of it.", tex: String.raw`\tfrac{1}{8} = 0.25 \div 2 = 0.125` }
      ] },
      { q: String.raw`\tfrac{1}{16}`, steps: [
        { say: "Half of an eighth.", tex: String.raw`\tfrac{1}{16} = 0.125 \div 2 = 0.0625` }
      ] },
      { q: String.raw`\tfrac{3}{8}`, steps: [
        { say: "Three eighths is three lots of one eighth.", tex: String.raw`\tfrac{3}{8} = 3 \times 0.125 = 0.375` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`\tfrac{1}{8} = 0.8`, say: String.raw`\(\tfrac{1}{8}\) is small: less than \(\tfrac{1}{4} = 0.25\). It's \(0.125\).` },
      { tex: String.raw`\tfrac{1}{9} = 0.9`, say: String.raw`Same slip: \(\tfrac{1}{9} = 0.111\ldots\)` }
    ]
  },

  "Estimate first": {
    why: {
      say: String.raw`Rounding makes the sum easy and gets you close. If you rounded the number you divide by UP, the real answer is a bit BIGGER than the estimate (and the other way round). One multiplication confirms it.`,
      visual: [
        { tex: String.raw`391 \div 17 \approx 400 \div 20 = 20` },
        { tex: String.raw`17 \times 23 = 391` }
      ]
    },
    examples: [
      { q: String.raw`391 \div 17`, steps: [
        { say: "Round both numbers.", tex: String.raw`400 \div 20 = 20` },
        { say: "17 was rounded up, so the answer is a bit more. Try 23.", tex: String.raw`17 \times 23 = 391` },
        { say: "It fits.", tex: String.raw`391 \div 17 = 23` }
      ] },
      { q: String.raw`728 \div 28`, steps: [
        { say: "Round both numbers.", tex: String.raw`720 \div 30 = 24` },
        { say: "28 was rounded up, so try a bit more: 26.", tex: String.raw`28 \times 26 = 728` },
        { say: "It fits.", tex: String.raw`728 \div 28 = 26` }
      ] },
      { q: String.raw`1452 \div 44`, steps: [
        { say: "Round both numbers.", tex: String.raw`1440 \div 40 = 36` },
        { say: "44 was rounded DOWN, so the answer is a bit less. Try 33.", tex: String.raw`44 \times 33 = 1452` },
        { say: "It fits.", tex: String.raw`1452 \div 44 = 33` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`391 \div 17 = 20`, say: String.raw`Stopped at the estimate. Always check: \(17 \times 20 = 340\) is too small, so go up.` }
    ]
  },

  "2-digit × 2-digit": {
    why: {
      say: String.raw`\(34 \times 27\) is a rectangle with four pieces: tens by tens, tens by ones, ones by tens, ones by ones. Adding a row at a time is the same as \(34 \times 20 + 34 \times 7\).`,
      visual: [
        { area: { cols: ["30", "4"], rows: ["20", "7"], cells: [["600", "80"], ["210", "28"]] } },
        { tex: String.raw`34 \times 27 = 680 + 238 = 918` }
      ]
    },
    examples: [
      { q: String.raw`23 \times 14`, steps: [
        { say: "Split 14 into 10 and 4.", tex: String.raw`23 \times 14 = 23 \times 10 + 23 \times 4` },
        { say: "Add the two rows.", tex: String.raw`23 \times 14 = 230 + 92 = 322` }
      ] },
      { q: String.raw`34 \times 27`, steps: [
        { say: "Split 27 into 20 and 7.", tex: String.raw`34 \times 27 = 34 \times 20 + 34 \times 7` },
        { say: "Add the two rows.", tex: String.raw`34 \times 27 = 680 + 238 = 918` }
      ] },
      { q: String.raw`76 \times 58`, steps: [
        { say: "Split 58 into 50 and 8.", tex: String.raw`76 \times 58 = 76 \times 50 + 76 \times 8` },
        { say: "Add the two rows.", tex: String.raw`76 \times 58 = 3800 + 608 = 4408` }
      ] }
    ],
    mistakes: [
      { tex: String.raw`34 \times 27 = 30 \times 20 + 4 \times 7 = 628`, say: String.raw`Missed two of the four pieces: \(600 + 80 + 210 + 28 = 918\).` }
    ]
  }
};

// ----- Unlocking: Medium and Hard tricks join Timed tests and Mixed after the mastery check -----
function trickByName(name) {
  return TRICKS.find(function (trick) { return trick.name === name; });
}

// Unlocked = an Easy trick, or a passed mastery check (only the check unlocks, not practice).
function isUnlocked(name) {
  const trick = trickByName(name);
  if (!trick || trick.level === "easy") return true;
  return Boolean(progress.unlocked && progress.unlocked[name]);
}

// Once, for progress saved before mastery checks existed: tricks you had already
// mastered (3 right in a row, at any difficulty) count as unlocked, so nothing is lost.
function unlockAlreadyMastered() {
  if (progress.unlockedChecked) return;
  progress.unlocked = progress.unlocked || {};
  TRICKS.forEach(function (trick) {
    const mastered = ["easy", "medium", "hard"].some(function (level) { return itemState("trick", trick.name, level) === "mastered"; });
    if (mastered && trick.level !== "easy") progress.unlocked[trick.name] = today();
  });
  progress.unlockedChecked = true;
  saveProgress();
}
unlockAlreadyMastered();

function unlockTrick(name) {
  progress.unlocked = progress.unlocked || {};
  progress.unlocked[name] = today();
  saveProgress();
}

// ----- Review: which tricks come up in mixed quizzes and timed tests -----
// Mixes lean towards tricks you learned recently and ones you get wrong, and bring back
// older tricks you haven't practised for a while, so earlier skills stay sharp.
const RECENT_DAYS = 7;        // first practised within this many days = "learned recently"
const REVIEW_AFTER_DAYS = 7;  // not practised for this many days = due for a review

// How often a trick should come up in a mixed quiz: 1 = normal, more = more often.
function reviewWeight(name) {
  const record = itemRecord("trick", name);
  if (!record) return 0.5;                                            // not started yet: now and then
  const accuracy = record.right / Math.max(1, record.right + record.wrong);
  let weight = record.inRow >= MASTERED_IN_A_ROW ? 0.5                 // mastered: a little less often
    : 1 + 3 * (1 - accuracy) + (record.inRow === 0 && record.wrong > 0 ? 2 : 0); // just missed: much sooner
  if (record.first && daysSince(record.first) < RECENT_DAYS) weight = weight + 1.5;     // learned recently
  if (!record.last || daysSince(record.last) >= REVIEW_AFTER_DAYS) weight = weight + 1; // due for review
  return weight;
}

// Picks a trick from a list, struggling ones more often.
function pickForReview(names) {
  const weights = names.map(reviewWeight);
  let roll = randomSource() * weights.reduce(function (a, b) { return a + b; }, 0);
  for (let i = 0; i < names.length; i++) {
    roll = roll - weights[i];
    if (roll < 0) return names[i];
  }
  return names[names.length - 1];
}

// The tricks you find hardest at this difficulty: seen, not mastered, lowest accuracy first (up to 6).
function reviewPool() {
  return TRICKS.map(function (trick) { return trick.name; })
    .filter(function (name) {
      const record = itemRecord("trick", name);
      return record && record.wrong > 0 && record.inRow < MASTERED_IN_A_ROW;
    })
    .sort(function (a, b) { return reviewWeight(b) - reviewWeight(a); })
    .slice(0, 6);
}

// ----- Drawing a lesson's pictures -----
function drawVisual(visual) {
  const box = document.createElement("div");
  box.className = "visual";
  if (visual.tex) {
    drawMaths(visual.tex, box);
  } else if (visual.area) {
    box.appendChild(drawArea(visual.area));
  } else if (visual.bar) {
    box.appendChild(drawBar(visual.bar, visual.caption));
  }
  return box;
}

// How wide a piece should be: its number, but never thinner than a quarter of the widest.
function pieceSizes(labels, given) {
  const sizes = given || labels.map(function (label) {
    const value = Math.abs(Number(label));
    return isFinite(value) && value > 0 ? value : 1;
  });
  const biggest = Math.max.apply(null, sizes);
  return sizes.map(function (size) { return Math.max(size, biggest * 0.25); });
}

// An area model: a grid with the parts of one number across the top, the other down the side.
function drawArea(area) {
  const grid = document.createElement("div");
  grid.className = "area";
  const widths = pieceSizes(area.cols, area.sizes);
  const heights = pieceSizes(area.rows, area.sizes);
  grid.style.gridTemplateColumns = "auto " + widths.map(function (w) { return w + "fr"; }).join(" ");
  grid.style.gridTemplateRows = "auto " + heights.map(function (h) { return "minmax(" + Math.round(44 + 50 * h / Math.max.apply(null, heights)) + "px, auto)"; }).join(" ");
  const add = function (tex, className) {
    const cell = document.createElement("div");
    cell.className = className;
    if (tex !== "") katex.render(tex, cell, { throwOnError: false });
    grid.appendChild(cell);
  };
  add("", "area-corner");
  area.cols.forEach(function (label) { add(label, "area-head"); });
  area.rows.forEach(function (rowLabel, r) {
    add(rowLabel, "area-head area-side");
    area.cells[r].forEach(function (cell) {
      add(cell, "area-cell" + (cell.startsWith("-") ? " negative" : ""));
    });
  });
  return grid;
}

// A bar cut into pieces: [[tex, size], ...], with a caption underneath.
function drawBar(pieces, caption) {
  const wrap = document.createElement("div");
  const bar = document.createElement("div");
  bar.className = "bar-model";
  const sizes = pieceSizes(pieces.map(function (piece) { return piece[1]; }));
  pieces.forEach(function (piece, i) {
    const part = document.createElement("div");
    part.className = "bar-part";
    part.style.flex = sizes[i] + " 1 0";
    katex.render(piece[0], part, { throwOnError: false });
    bar.appendChild(part);
  });
  wrap.appendChild(bar);
  if (caption) {
    const below = document.createElement("div");
    below.className = "bar-caption";
    katex.render(caption, below, { throwOnError: false });
    wrap.appendChild(below);
  }
  return wrap;
}

// Typesets the \( … \) maths inside a piece of text.
function renderSay(element, text) {
  element.innerHTML = text;
  renderMathInElement(element, { delimiters: [{ left: "\\(", right: "\\)", display: false }] });
}

// ----- Worked examples, one step at a time -----
function drawExamples(lesson, box) {
  let exampleIndex = 0;
  let shown = 0;
  function draw() {
    const example = lesson.examples[exampleIndex];
    box.innerHTML = '<p class="example-count"></p><div class="example-q"></div><ol class="example-steps"></ol>' +
      '<div class="example-buttons"><button type="button" class="btn example-next"></button></div>';
    box.querySelector(".example-count").textContent = "Example " + (exampleIndex + 1) + " of " + lesson.examples.length;
    drawMaths(example.q, box.querySelector(".example-q"));
    example.steps.slice(0, shown).forEach(function (step, i) {
      const item = document.createElement("li");
      item.className = "example-step" + (i === shown - 1 ? " just-shown" : "");
      item.innerHTML = '<p class="step-say"></p><div class="step-tex"></div>';
      renderSay(item.querySelector(".step-say"), step.say);
      drawMaths(step.tex, item.querySelector(".step-tex"));
      box.querySelector(".example-steps").appendChild(item);
    });
    const next = box.querySelector(".example-next");
    if (shown < example.steps.length) {
      next.textContent = shown === 0 ? "Show the first step" : "Next step ↓";
      next.onclick = function () { shown = shown + 1; draw(); };
    } else if (exampleIndex < lesson.examples.length - 1) {
      next.textContent = "Next example →";
      next.onclick = function () { exampleIndex = exampleIndex + 1; shown = 0; draw(); };
    } else {
      next.textContent = "Start the examples again";
      next.onclick = function () { exampleIndex = 0; shown = 0; draw(); };
    }
  }
  draw();
}

// ----- The full lesson page (called by openLesson in learn.js) -----
function drawFullLesson(trick, body) {
  const lesson = LESSONS[trick.name];
  const unlocked = isUnlocked(trick.name);
  body.innerHTML =
    '<p class="lesson-badges"><span class="badge"></span><span class="badge lock"></span></p>' +
    '<h2>How it works</h2><p class="lesson-how"></p><div class="lesson-example"></div>' +
    '<h2>Why it works</h2><p class="lesson-why"></p><div class="lesson-visuals"></div>' +
    '<h2>Worked examples</h2><div class="example-box"></div>' +
    '<h2>Common mistakes</h2><div class="mistakes"></div>' +
    '<h2>Your turn</h2><p class="howto lesson-turn"></p>' +
    '<div class="lesson-actions">' +
    '<button type="button" class="btn btn-wide" id="lesson-guided">Guided practice (' + GUIDED_QUESTIONS + ' questions)</button>' +
    '<button type="button" class="btn btn-wide btn-soft" id="lesson-mastery">Mastery check (' + MASTERY_QUESTIONS + ' questions)</button>' +
    '</div>';
  body.querySelector(".badge").textContent = trick.level === "hard" ? "Hard trick" : "Medium trick";
  const lock = body.querySelector(".lock");
  lock.textContent = unlocked ? "🔓 Unlocked for Timed & Mixed" : "🔒 Locked in Timed & Mixed";
  lock.classList.toggle("open", unlocked);
  renderSay(body.querySelector(".lesson-how"), trick.how);
  drawMaths(trick.example, body.querySelector(".lesson-example"));
  renderSay(body.querySelector(".lesson-why"), lesson.why.say);
  lesson.why.visual.forEach(function (visual) { body.querySelector(".lesson-visuals").appendChild(drawVisual(visual)); });
  drawExamples(lesson, body.querySelector(".example-box"));
  lesson.mistakes.forEach(function (mistake) {
    const card = document.createElement("div");
    card.className = "mistake";
    card.innerHTML = '<div class="mistake-wrong"><span class="mistake-mark">✗ Wrong</span><div class="mistake-tex"></div></div><p class="mistake-say"></p>';
    drawMaths(mistake.tex, card.querySelector(".mistake-tex"));
    renderSay(card.querySelector(".mistake-say"), mistake.say);
    body.querySelector(".mistakes").appendChild(card);
  });
  body.querySelector(".lesson-turn").textContent = unlocked
    ? "Guided practice gives help that fades away. The mastery check is " + MASTERY_QUESTIONS + " questions on your own."
    : "Guided practice gives help that fades away. Then get " + MASTERY_PASS + " of " + MASTERY_QUESTIONS +
      " right in the mastery check to unlock this trick in Timed tests and Mixed.";
  body.querySelector("#lesson-guided").addEventListener("click", function () { startLessonQuiz("guided", trick.name); });
  body.querySelector("#lesson-mastery").addEventListener("click", function () { startLessonQuiz("mastery", trick.name); });
}
