// Makes the app icons and iPhone splash screens from icons/icon.svg.
// You only need to run this again if you change the icon.
//
// How to run it (from the project folder; needs Node.js and Playwright):
//   node tools/make-icons.js
//
// It opens the SVG in a hidden browser (Playwright) and takes screenshots at each size.

const { chromium } = require("playwright");
const fs = require("fs");

const svg = fs.readFileSync("icons/icon.svg", "utf8");
// "Full bleed" = no rounded corners. Phones cut their own shape (circle, squircle…) from it.
const fullBleed = svg.replace('rx="112"', 'rx="0"');

const ICONS = [
  { file: "icons/icon-192.png", size: 192, svg: svg },
  { file: "icons/icon-512.png", size: 512, svg: svg },
  { file: "icons/icon-maskable-512.png", size: 512, svg: fullBleed, scale: 0.8 }, // Android: keep the globe in the safe middle
  { file: "icons/apple-touch-icon.png", size: 180, svg: fullBleed },              // iPhone rounds the corners itself
  { file: "icons/favicon-32.png", size: 32, svg: svg }
];

// iPhone splash screens: [width, height, pixel ratio] in CSS pixels (portrait).
const SPLASHES = [
  [440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3],
  [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2]
];

(async () => {
  const browser = await chromium.launch();

  for (const icon of ICONS) {
    const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size } });
    // The maskable icon's globe is shrunk to 80% on a full-size background.
    const inner = icon.scale
      ? icon.svg.replace('<g fill="none"', '<g transform="translate(256 256) scale(' + icon.scale + ') translate(-256 -256)" fill="none"')
      : icon.svg;
    await page.setContent('<body style="margin:0">' + inner.replace("<svg ", '<svg width="' + icon.size + '" height="' + icon.size + '" ') + "</body>");
    await page.screenshot({ path: icon.file, omitBackground: true });
    await page.close();
    console.log("Made", icon.file);
  }

  for (const [width, height, ratio] of SPLASHES) {
    const page = await browser.newPage({ viewport: { width: width, height: height }, deviceScaleFactor: ratio });
    await page.setContent(
      '<body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'background:#f4f6fa;font-family:system-ui,-apple-system,sans-serif;color:#1d2433">' +
      svg.replace("<svg ", '<svg width="' + Math.round(width * 0.32) + '" ') +
      '<p style="font-size:28px;font-weight:700;margin-top:20px">Globe &amp; Mind</p></body>');
    const file = "icons/splash-" + width * ratio + "x" + height * ratio + ".png";
    await page.screenshot({ path: file });
    await page.close();
    console.log("Made", file);
  }

  await browser.close();
})();
