// Check the published game sites in Chrome. Run with Playwright on NODE_PATH.
// Pass repository names to check a subset, e.g. node scripts/check-support.mjs sky-relay
import { createRequire } from "node:module";
import "../games.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const support = "https://buymeacoffee.com/nearbycoder";
const sites = new Map();
for (const game of globalThis.arcadeGames) {
  const url = new URL(game.play);
  const root = url.hostname === "nearbycoder.github.io" ? "/" + game.repo + "/" : "/";
  sites.set(game.repo, new URL(root, url).href);
}
// Check the shared game directories as well as their projects' homepages.
sites.set("blood-xr/demos", "https://bloodxr.com/demos/");
sites.set("ferravex/play", "https://ferravex.com/play/");
sites.set("numbers-go-up", "https://nearbycoder.github.io/numbers-go-up/");
for (const path of ["", "i-had-it/", "one-more-upgrade/", "eight-ways-home/"]) {
  sites.set("games/" + path, "https://games.nearbycoder.com/" + path);
}
const requested = process.argv.slice(2);
for (const name of requested) {
  if (![...sites.keys()].some(key => key.split("/")[0] === name)) throw new Error("Unknown repository " + name);
}
const queue = [...sites].filter(([name]) => !requested.length || requested.includes(name.split("/")[0]));
const count = queue.length;
const failures = [];

async function check(browser, name, url) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 840 }, reducedMotion: "reduce" });
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!response.ok()) throw new Error("HTTP " + response.status());
    // Keep external links in Blanket Fort's adult area. MathQuest needs a
    // browser-local profile before it shows the dashboard.
    if (name === "blanket-fort") await page.getByRole("link", { name: "Grown-ups" }).click();
    if (name === "math-game") {
      await page.locator("input").first().fill("Scout");
      await page.getByRole("button", { name: "🐱" }).click();
      await page.getByRole("button", { name: /Start Learning/ }).click();
    }
    // A few games launch directly and show their links during loading.
    // Others insert the link after startup. Check the actual click target.
    await page.waitForFunction(href => {
      for (const link of document.links) {
        if (link.href !== href || !link.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        link.scrollIntoView({ block: "center", behavior: "instant" });
        for (const r of link.getClientRects()) {
          if (r.width && r.height && link.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return true;
        }
      }
      return false;
    }, support, { timeout: 45000, polling: 100 });
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
try {
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const [name, url] = queue.shift();
      try {
        await check(browser, name, url);
      } catch (error) {
        failures.push(name);
        console.error(name, url, error.message.split("\n")[0]);
      }
    }
  }));
} finally {
  await browser.close();
}
console.log(count - failures.length, "of", count, "main pages and directories have a clickable Buy Me a Coffee link.");
if (failures.length) process.exitCode = 1;
