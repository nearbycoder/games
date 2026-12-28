import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import "../games.js";
import "../slides.js";

const entries = globalThis.arcadeGames;
const groups = entries.filter(g => g.slides);
const games = entries.flatMap(g => [g, ...(g.slides || []).map(s => ({ ...s, created: g.created }))]);
const { match, normalize, parents } = globalThis.arcadeSlides;
for (const entry of groups) {
  const text = normalize([entry.title, entry.description, entry.tags].join(" "));
  assert.ok(entry.slides.length > 1);
  assert.equal(match(entry, normalize(entry.title).split(" "), text), entry);
  for (const slide of entry.slides) {
    assert.equal(parents.get(slide.id), entry);
    assert.equal(match(entry, normalize(slide.title).split(" "), text), slide);
    assert.equal(match(entry, normalize(entry.title + " " + slide.title).split(" "), text), slide);
    assert.ok(slide.play.startsWith(entry.play) && slide.preview && slide.source, "Incomplete slide for " + slide.id);
  }
}
const blood = entries.filter(g => g.repo === "blood-web-games");
assert.equal(blood.length, 1, "Blood Web Games should have one card and door");
assert.equal(blood[0].slides.length, 40, "One slide per Blood Web Game");
const apks = games.filter(game => game.apk !== undefined);
const covers = new Set(await readdir(new URL("../assets/covers/", import.meta.url)));
const previews = new Set(await readdir(new URL("../assets/previews/", import.meta.url)));
const unique = key => assert.equal(new Set(games.map(g => g[key])).size, games.length, "Duplicate " + key);
unique("id");
unique("play");
assert.equal(new Set(apks.map(game => game.apk)).size, apks.length, "Duplicate APK URL");

const targets = new Map();
function checkURL(url, kind, id) {
  const parsed = new URL(url);
  assert.equal(parsed.protocol, "https:", id + " needs an HTTPS URL");
  assert.equal(parsed.username + parsed.password, "");
  targets.set(url, { kind, id });
}

for (const game of games) {
  assert.match(game.id, /^[a-z0-9-]+$/);
  for (const field of ["title", "description", "genre", "repo", "created"]) {
    assert.ok(game[field]?.trim(), game.id + " is missing " + field);
  }
  assert.match(game.created, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(game.repo, /^[\w.-]+$/);
  if (game.demo !== undefined) assert.equal(typeof game.demo, "boolean", game.id + " has an invalid demo flag");
  for (const flag of ["vr", "blood"]) {
    if (game[flag] !== undefined) assert.equal(typeof game[flag], "boolean", game.id + " has an invalid " + flag + " flag");
  }
  if (game.source !== undefined) {
    assert.match(game.source, /^[\w./-]+$/, game.id + " has an invalid source path");
    checkURL("https://github.com/nearbycoder/" + game.repo + "/tree/main/" + game.source, "source", game.id);
  }
  assert.ok(covers.delete(game.id + ".webp"), "Missing cover for " + game.id);
  if (game.doorFocus !== undefined) {
    assert.ok(Number.isFinite(game.doorFocus) && game.doorFocus >= 0 && game.doorFocus <= 1, game.id + " has an invalid door focus");
  }
  assert.ok(!(game.trailer && game.preview), game.id + " needs one video at most");
  assert.ok(!game.captions || game.trailer || game.preview, game.id + " has captions without video");
  if (game.defaultCaptions !== undefined) {
    assert.ok(game.captions?.[game.defaultCaptions], game.id + " needs a track for its default captions");
  }
  checkURL(game.play, "game", game.id);
  if (game.apk !== undefined) {
    assert.match(game.apk, /\.apk$/i, game.id + " needs a direct APK URL");
    checkURL(game.apk, "apk", game.id);
  }
  if (game.preview?.startsWith("assets/")) {
    assert.equal(game.preview, `assets/previews/${game.id}.mp4`);
    assert.ok(previews.delete(game.id + ".mp4"), "Missing preview for " + game.id);
    checkURL("https://games.nearbycoder.com/" + game.preview, "video", game.id);
  } else if (game.trailer || game.preview) {
    checkURL(game.trailer || game.preview, "video", game.id);
  }
  for (const [language, url] of Object.entries(game.captions || {})) {
    if (url.startsWith("assets/")) {
      assert.equal(url, `assets/captions/${game.id}.${language}.vtt`);
      const track = await readFile(new URL("../" + url, import.meta.url), "utf8");
      assert.match(track, /^WEBVTT\b[\s\S]*-->/, game.id + " needs WebVTT captions with cues");
      checkURL("https://games.nearbycoder.com/" + url, "captions", game.id);
    } else {
      checkURL(url, "captions", game.id);
    }
  }
  if (game.sound) {
    assert.ok(game.sound.text?.trim(), game.id + " needs a transcript for its sound");
    checkURL(game.sound.src, "sound", game.id);
  }
  if (game.article) {
    assert.match(game.article, /^\/(?:games|projects)\/[a-z0-9-]+$/);
    checkURL("https://www.nearbycoder.com" + game.article + "/", "notes", game.id);
  }
}
assert.equal(covers.size, 0, "Unused covers: " + [...covers].join(", "));
assert.equal(previews.size, 0, "Unused previews: " + [...previews].join(", "));
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
for (const [, file] of html.matchAll(/(?:src|href)="((?:assets\/|[a-z-]+\.(?:js|css))[^"]*)"/g)) {
  await readFile(new URL("../" + file, import.meta.url));
}

// The 3D arcade makes a door for each entry. Pictures are extra, so
// a game without them is worth a word but is not an error.
const world = new URL("../world/", import.meta.url);
const page = await readFile(new URL("index.html", world), "utf8");
for (const [, file] of page.matchAll(/(?:src|href)="((?!https?:|#)[^"]+\.[a-z0-9]+)"/g)) await readFile(new URL(file, world));
const media = JSON.parse(await readFile(new URL("media/media.json", world), "utf8"));
if (!(await readFile(new URL("world.wasm", world))).subarray(0, 4).equals(Buffer.from("\0asm"))) throw new Error("world/world.wasm is not WebAssembly");
for (const id of media.sheets) await readFile(new URL(`media/sheets/${id}.webp`, world));
for (const id of media.loops) await readFile(new URL(`media/loops/${id}.mp4`, world));
for (const entry of groups) {
  assert.deepEqual(media.slides[entry.id], entry.slides.map(g => g.id), "Refresh the 3D slideshow for " + entry.id);
  assert.ok(media.atlas.includes(entry.id) && media.sheets.includes(entry.id));
  assert.ok(!media.loops.includes(entry.id), "A video loop would obscure the slides");
  assert.ok(entry.slides.every(g => !media.atlas.includes(g.id) && !media.sheets.includes(g.id) && !media.loops.includes(g.id)));
}
const bare = entries.filter(g => !media.atlas.includes(g.id) || !media.sheets.includes(g.id) || (!g.slides && (g.trailer || g.preview) && !media.loops.includes(g.id))).map(g => g.id);
if (bare.length) console.warn("The 3D arcade has no pictures yet for " + bare.join(", ") + ". Run node world/tools/media.mjs.");

console.log(entries.length, "cards and doors,", games.length - entries.length, "games inside collections,", apks.length, "Android APKs,", entries.filter(g => g.vr).length, "VR games,", entries.filter(g => g.blood).length, "entries in Blood,", games.filter(g => g.trailer).length, "trailers,",
  games.filter(g => g.preview).length, "previews,", games.filter(g => g.captions).length, "captioned videos.");

if (process.argv.includes("--live")) {
  const queue = [...targets.entries()];
  const types = {
    game: /text\/html/, notes: /text\/html/, source: /text\/html/, video: /video\//, sound: /audio\//, captions: /text\/vtt/,
    apk: /^application\/(?:vnd\.android\.package-archive|octet-stream)\b/i
  };
  async function worker() {
    while (queue.length) {
      const [url, { kind, id }] = queue.shift();
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20000) });
          const type = response.headers.get("content-type") || "";
          if (!response.ok || !types[kind].test(type)) throw new Error(response.status + " " + type);
          if (kind === "apk" && !/^attachment\b/i.test(response.headers.get("content-disposition") || "")) {
            throw new Error("Expected a downloadable APK attachment");
          }
          break;
        } catch (error) {
          if (attempt < 3) {
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
          } else {
            process.exitCode = 1;
            console.error(id, kind, url, error.message);
          }
        }
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  console.log("Checked", targets.size, "distinct links.");
}
