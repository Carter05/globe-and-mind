// ===== The 15 mental math tricks, in teaching order =====
// This file is the single source of truth: Learn, Practice and Drills all read it.
//
// Each trick has:
//   name    – the title shown in the list
//   group   – which family it belongs to (the headings in Learn and in Custom mix)
//   how     – the explanation. Maths goes between \( and \) so KaTeX draws it.
//   example – one worked example, written in TeX (shown big, on its own line)
//
// String.raw`...` lets us write TeX backslashes (like \times) exactly once,
// instead of having to double them up as \\times.

const TRICKS = [
  {
    name: "Multiply by 11",
    group: "Multiplying",
    how: String.raw`Two digits: add them and put the sum in the middle. If the sum is \(10\) or more, carry the \(1\) to the left digit: \(87 \times 11 = 957\). Three digits \(a\,b\,c\): the answer is \(a \,|\, a{+}b \,|\, b{+}c \,|\, c\), carrying \(1\) to the left when a middle sum is \(10\) or more: \(352 \times 11 = 3 \,|\, 8 \,|\, 7 \,|\, 2 = 3872\), and \(789 \times 11 = 7 \,|\, 15 \,|\, 17 \,|\, 9 \rightarrow 8679\).`,
    example: String.raw`43 \times 11 = 4\,\underline{7}\,3 = 473`
  },
  {
    name: "Square a number ending in 5",
    group: "Squaring",
    how: String.raw`Let \(n\) be the digits before the \(5\). Work out \(n \times (n+1)\), then write \(25\) after it.`,
    example: String.raw`35^2:\ 3 \times 4 = 12 \Rightarrow 1225`
  },
  {
    name: "Multiply by 5",
    group: "Multiplying",
    how: String.raw`Halve the number, then multiply by \(10\).`,
    example: String.raw`48 \times 5 = 24 \times 10 = 240`
  },
  {
    name: "Multiply by 25",
    group: "Multiplying",
    how: String.raw`Divide by \(4\), then multiply by \(100\).`,
    example: String.raw`36 \times 25 = 9 \times 100 = 900`
  },
  {
    name: "Multiply by 9",
    group: "Multiplying",
    how: String.raw`Multiply by \(10\), then subtract the number.`,
    example: String.raw`27 \times 9 = 270 - 27 = 243`
  },
  {
    name: "Percent swap",
    group: "Money & percentages",
    how: String.raw`\(x\%\) of \(y\) equals \(y\%\) of \(x\). Swap them when the other way round is easier.`,
    example: String.raw`8\%\text{ of }50 = 50\%\text{ of }8 = 4`
  },
  {
    name: "Difference of squares",
    group: "Multiplying",
    how: String.raw`\((a-b)(a+b) = a^2 - b^2\). Use it when both numbers are the same distance from an easy middle number.`,
    example: String.raw`47 \times 53 = 50^2 - 3^2 = 2491`
  },
  {
    name: "Near 100",
    group: "Multiplying",
    how: String.raw`Find how far each number is below \(100\). Left part: one number minus the other's distance. Right part: the two distances multiplied, always written as two digits. For \(98 \times 97\): \(95 \,\vert\, 06 = 9506\).`,
    example: String.raw`97 \times 96:\ 93 \,\vert\, 12 = 9312`
  },
  {
    name: "Square near 50",
    group: "Squaring",
    how: String.raw`\((50+d)^2 = (25+d) \times 100 + d^2\). Works below \(50\) too, with \(d\) negative: \(47^2 = 2200 + 9 = 2209\).`,
    example: String.raw`53^2 = 2800 + 9 = 2809`
  },
  {
    name: "Round and fix",
    group: "Multiplying",
    how: String.raw`Round to an easy number, do the sum, then correct for the bit you added or removed.`,
    example: String.raw`298 \times 4 = 1200 - 8 = 1192`
  },
  {
    name: "Left-to-right adding",
    group: "Adding",
    how: String.raw`Add the biggest place values first (hundreds, then tens, then ones), then combine.`,
    example: String.raw`476 + 358 = 700 + 120 + 14 = 834`
  },
  {
    name: "Divisibility rules",
    group: "Dividing",
    how: String.raw`For example, a number divides by \(3\) when its digits add up to a multiple of \(3\).`,
    example: String.raw`741:\ 7+4+1 = 12\ \checkmark`
  },
  {
    name: "Rule of 72",
    group: "Money & percentages",
    how: String.raw`Money growing at a yearly rate doubles in roughly \(\dfrac{72}{\text{rate}}\) years.`,
    example: String.raw`\text{at }8\%:\ \dfrac{72}{8} \approx 9\text{ years}`
  },
  {
    name: "Fraction to decimal",
    group: "Fractions & decimals",
    how: String.raw`Memorize the decimals for \(\tfrac{1}{7}\) to \(\tfrac{1}{16}\).`,
    example: String.raw`\tfrac{1}{8} = 0.125`
  },
  {
    name: "Split and multiply",
    group: "Multiplying",
    how: String.raw`Break one number into easy parts, multiply each part, then add.`,
    example: String.raw`34 \times 7 = 210 + 28 = 238`
  }
];

// The order the groups are listed in (Learn, Custom mix, the trick drop-downs).
const TRICK_GROUPS = ["Multiplying", "Squaring", "Dividing", "Adding", "Money & percentages", "Fractions & decimals"];

// The tricks in one group, in teaching order.
function tricksInGroup(group) {
  return TRICKS.filter(function (trick) { return trick.group === group; });
}
