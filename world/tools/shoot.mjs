#!/usr/bin/env node
// Plays a few seconds of a game and photographs it, for games whose article has
// too few pictures. Needs Playwright (NODE_PATH) and Google Chrome.
//
//   node world/tools/shoot.mjs DIR some-game another-game
//   node world/tools/media.mjs --extra DIR some-game another-game
//
// Look through DIR and delete dull pictures before running the second command.
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
const { chromium } = createRequire(process.env.NODE_PATH + "/")("playwright");
const [dir, ...ids] = process.argv.slice(2);
const box = { globalThis: {} };
vm.runInNewContext(await readFile(path.join(import.meta.dirname, "../../games.js"), "utf8"), box);
const games = (box.arcadeGames ?? box.globalThis.arcadeGames).filter(g => ids.includes(g.id));
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const START = /^(play|start|begin|new (game|run|day)|enter|continue|let.s go|deal|go|launch|open|ride|race|drive|wake|skip|ok|got it|close|next)\b/i;
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let g; (g = games.shift());) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    let n = 0;
    const shoot = () => page.screenshot({ path: path.join(dir, `${g.id}-${n++}.png`), timeout: 8000 });
    try {
      await page.goto(g.play, { waitUntil: "load", timeout: 20000 });
      await page.waitForTimeout(3000);
      await shoot();
      for (let i = 0; i < 6; i++) {
        const buttons = page.getByRole("button", { name: START });
        if (await buttons.first().isVisible().catch(() => false)) await buttons.first().click({ timeout: 900 }).catch(() => {});
        else if (i < 2) { await page.keyboard.press(i ? "Space" : "Enter"); await page.mouse.click(640, 400); }
        for (const [key, ms] of [["KeyW", 500], ["ArrowRight", 260], ["Space", 60], ["KeyD", 260], ["ArrowUp", 300]]) {
          await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key);
        }
        await page.mouse.move(520 + i * 60, 330 + (i % 3) * 50);
        await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.move(600 + i * 40, 380); await page.mouse.up();
        await page.waitForTimeout(400);
        await shoot();
      }
    } catch (e) { console.log(g.id, e.message.split("\n")[0]); }
    await page.close();
  }
}));
await browser.close();
