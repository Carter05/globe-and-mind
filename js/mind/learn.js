// ===== The "Learn" screen =====
// Builds one tap-to-open box per trick, using the TRICKS list from tricks.js.

function buildTrickList() {
  const list = document.getElementById("trick-list");

  TRICKS.forEach(function (trick, index) {
    const item = document.createElement("li");
    item.innerHTML = `
      <details class="trick">
        <summary><span class="trick-num">${index + 1}</span>${trick.name}</summary>
        <p class="trick-how">${trick.how}</p>
        <div class="trick-example"></div>
      </details>`;

    // Draw the worked example as big, centred maths.
    katex.render(trick.example, item.querySelector(".trick-example"), {
      displayMode: true,
      throwOnError: false // show a red error instead of crashing on a TeX typo
    });

    // Draw any \( ... \) maths inside the explanation text.
    renderMathInElement(item.querySelector(".trick-how"), {
      delimiters: [{ left: "\\(", right: "\\)", display: false }]
    });

    list.appendChild(item);
  });
}

buildTrickList();
