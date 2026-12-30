#!/usr/bin/env node
// Makes the pictures the 3D arcade hangs on its walls, from the catalog.
//
//   node world/tools/media.mjs            only what is missing
//   node world/tools/media.mjs --force    everything again
//   node world/tools/media.mjs some-game  one or more games again
//   node world/tools/media.mjs --extra DIR some-game  adding DIR/some-game-*.png
//
// Per game: a sheet of six screenshots (from its article on nearbycoder.com,
// topped up with frames of its own video) and a six-second silent montage of
// its trailer. A shared door has one named slide per game. Keep individual
// screenshot sheets in the theatre when a game moves behind a shared door.
// For everybody: one atlas of all the covers. A game without any
// of these still gets a door; the world falls back to its cover.
// Needs ffmpeg with libx264, cwebp, and Node 22 or later.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, "world/media");
const previous = existsSync(path.join(out, "media.json")) ? JSON.parse(await readFile(path.join(out, "media.json"), "utf8")) : {};
const blog = "https://www.nearbycoder.com";
const args = process.argv.slice(2);
const force = args.includes("--force");
const extra = args.includes("--extra") ? path.resolve(args[args.indexOf("--extra") + 1]) : null;
const only = new Set(args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--extra"));
const more = extra ? await readdir(extra) : [];
const box = { globalThis: {} };
vm.runInNewContext(await readFile(path.join(root, "games.js"), "utf8"), box);
const games = box.arcadeGames ?? box.globalThis.arcadeGames;
// Former standalone games keep their theatre screenshots and use their short
// loops as silent thumbnail previews. Only the collection gets a door.
const galleries = games.filter(g => g.galleries).flatMap(g => g.slides.map(s => ({ ...s, article: g.article, repo: g.repo })));
const titles = [...games, ...galleries];
const ffmpeg = (...a) => run("ffmpeg", ["-v", "error", "-y", ...a], { timeout: 240000, maxBuffer: 1 << 26 });
const webp = (from, to, q) => run("cwebp", ["-quiet", "-q", String(q), "-m", "6", from, "-o", to], { timeout: 120000 });
const SHOTS = 6, W = 512, H = 288;
const fit = `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},setsar=1`;
const wants = (id, file) => force || only.has(id) || (!only.size && !existsSync(file));
const film = g => g.trailer ?? (g.preview?.startsWith("assets/") ? path.join(root, g.preview) : g.preview);

async function pool(list, n, job) {
  const left = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (left.length) await job(left.shift()); }));
}

const shares = new Map();
for (const g of titles) if (g.article) shares.set(g.article, (shares.get(g.article) ?? 0) + 1);

// Pictures of the game itself: no code listings, charts, menus or logos.
const dull = /-code|code-dark|settings|graphics|diagram|chart|logo|icon|avatar|og-|share/i;
const dullAlt = /source, lines|\bcode\b|\bchart\b|\bdiagram\b|settings|options panel|fidelity|\bmenu\b|terminal|spreadsheet/i;
async function pictures(g) {
  if (!g.article) return [];
  const page = await fetch(blog + g.article + "/");
  if (!page.ok) return [];
  const html = await page.text();
  const body = html.match(/<(article|main)[\s\S]*<\/\1>/)?.[0] ?? html;
  const seen = new Set(), found = [], posters = [];
  for (const [tag] of body.matchAll(/<img[^>]*>/g)) {
    const at = name => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? "";
    const src = at("src").replaceAll("&amp;", "&"), w = +at("width"), h = +at("height");
    const name = path.basename(src).replace(/\.\w+$/, "");
    if (!/\.(webp|png|jpe?g)$/.test(src) || seen.has(src) || dull.test(name) || dullAlt.test(at("alt"))) continue;
    if (w && h && (w / h < 1.15 || w / h > 2.6 || w < 480)) continue;
    // Several games can share one article. Then only pictures named after this one count.
    if (shares.get(g.article) > 1 && !name.includes(g.id) && !name.includes(g.repo)) continue;
    if (shares.get(g.article) > 1 && g.id !== g.repo && !name.includes(g.id)) continue;
    seen.add(src);
    (name === g.id || /poster|trailer|cover/.test(name) ? posters : found).push(new URL(src, blog).href);
  }
  return [...found, ...posters];
}

async function length(video) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { timeout: 60000 });
  return parseFloat(stdout);
}

const work = await mkdtemp(path.join(tmpdir(), "arcade-media-"));
const failed = [];
await mkdir(path.join(out, "sheets"), { recursive: true });
await mkdir(path.join(out, "loops"), { recursive: true });

// Keep a single pixel format throughout or ffmpeg starts a new sheet on a change.
async function coverGrid(list, name, cols, width, height, file) {
  const strip = path.join(work, name);
  await mkdir(strip, { recursive: true });
  await pool(list.map((g, i) => [g, i]), 8, ([g, i]) => ffmpeg("-i", path.join(root, "assets/covers", g.id + ".webp"), "-vf",
    `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height},setsar=1,format=rgb24`, path.join(strip, String(i).padStart(4, "0") + ".png")));
  const grid = path.join(strip, "grid.png");
  await ffmpeg("-framerate", "1", "-i", path.join(strip, "%04d.png"), "-vf", `tile=${cols}x${Math.ceil(list.length / cols)}`, "-frames:v", "1", grid);
  await webp(grid, file, 74);
}

const slides = Object.fromEntries(games.filter(g => g.slides).map(g => [g.id, g.slides.map(s => s.id)]));
async function sheet(g) {
  const file = path.join(out, "sheets", g.id + ".webp");
  if (!wants(g.id, file) && (!g.slides || JSON.stringify(previous.slides?.[g.id]) === JSON.stringify(slides[g.id]))) return;
  // Five columns, in the same order as the picker. See slide_rect in draw.blood.
  if (g.slides) return coverGrid(g.slides, g.id, 5, 384, 216, file);
  const dir = path.join(work, g.id), tiles = [];
  await mkdir(dir, { recursive: true });
  const add = async (input, before = []) => {
    if (tiles.length >= SHOTS) return;
    const tile = path.join(dir, tiles.length + ".png");
    await ffmpeg(...before, "-i", input, "-frames:v", "1", "-vf", fit, tile);
    if (existsSync(tile)) tiles.push(tile);
  };
  for (const url of await pictures(g)) {
    if (tiles.length >= SHOTS) break;
    try {
      const r = await fetch(url);
      if (!r.ok) continue;
      const copy = path.join(dir, "in" + path.extname(new URL(url).pathname));
      await writeFile(copy, Buffer.from(await r.arrayBuffer()));
      await add(copy);
    } catch (e) { failed.push(`${g.id} picture ${url}: ${e.message.split("\n")[0]}`); }
  }
  for (const name of more.filter(f => f.startsWith(g.id + "-") && /^-\d+\.png$/.test(f.slice(g.id.length))).sort()) await add(path.join(extra, name));
  const video = film(g);
  if (tiles.length < SHOTS && video) {
    const d = await length(video), need = SHOTS - tiles.length;
    for (let i = 0; i < need; i++) await add(video, ["-ss", (d * (0.15 + 0.6 * (i + 0.5) / need)).toFixed(2)]).catch(() => {});
  }
  if (!tiles.length) await add(path.join(root, "assets/covers", g.id + ".webp"));
  const real = tiles.length;
  const list = Array.from({ length: SHOTS }, (_, i) => tiles[real === 2 ? [0, 1, 1, 0, 0, 1][i] : i % real]);
  await ffmpeg(...list.flatMap(t => ["-i", t]), "-filter_complex",
    `xstack=inputs=6:layout=0_0|w0_0|0_h0|w0_h0|0_h0+h2|w0_h0+h2`, "-frames:v", "1", path.join(dir, "sheet.png"));
  await webp(path.join(dir, "sheet.png"), file, 66);
  await rm(dir, { recursive: true, force: true });
}

async function loop(g) {
  if (g.slides) return;
  const video = film(g), file = path.join(out, "loops", g.id + ".mp4");
  if (!video || !wants(g.id, file)) return;
  const d = await length(video);
  // The standard cuts land on two intertitles in Last Warning.
  const starts = g.id === "last-warning" ? [3.9, 9.75, 16.6] : [0.2, 0.41, 0.6].map(f => d * f);
  const cuts = d > 14 ? starts.map(t => [t, 2]) : [[0, Math.min(d, 6)]];
  const chain = cuts.map((_, i) => `[${i}:v]${fit},fps=24,setpts=PTS-STARTPTS[v${i}]`).join(";");
  await ffmpeg(...cuts.flatMap(([s, t]) => ["-ss", s.toFixed(2), "-t", t.toFixed(2), "-i", video]), "-filter_complex",
    `${chain};${cuts.map((_, i) => `[v${i}]`).join("")}concat=n=${cuts.length}:v=1[v]`, "-map", "[v]", "-an",
    "-c:v", "libx264", "-preset", "slow", "-crf", "34", "-pix_fmt", "yuv420p", "-g", "48", "-movflags", "+faststart", file);
}

await Promise.all([
  pool(titles, 6, g => sheet(g).catch(e => failed.push(`${g.id} sheet: ${e.message.split("\n").slice(0, 3).join(" ")}`))),
  pool(titles, 4, g => loop(g).catch(e => failed.push(`${g.id} loop: ${e.message.split("\n").slice(0, 3).join(" ")}`)))
]);

// The atlas: 16 covers a row, 256 by 144 each, in catalog order.
const COLS = 16, rows = Math.ceil(games.length / COLS);
await coverGrid(games, "covers", COLS, 256, 144, path.join(out, "atlas.webp"));
await writeFile(path.join(out, "media.json"), JSON.stringify({
  cols: COLS, rows, atlas: games.map(g => g.id), slides, galleries: galleries.map(g => g.id),
  sheets: games.filter(g => existsSync(path.join(out, "sheets", g.id + ".webp"))).map(g => g.id),
  loops: games.filter(g => !g.slides && existsSync(path.join(out, "loops", g.id + ".mp4"))).map(g => g.id)
}) + "\n");
await rm(work, { recursive: true, force: true });
console.log(`${games.length} covers in the atlas. ${failed.length} problems.`);
for (const f of failed) console.log("  " + f);
