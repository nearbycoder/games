import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import "../games.js";
import "../slides.js";

const entries = globalThis.arcadeGames;
const groups = entries.filter(g => g.slides);
const games = entries.flatMap(g => [g, ...(g.slides || []).map(s => ({ ...s, created: g.created }))]);
const { match, normalize, parents, members, total, source } = globalThis.arcadeSlides;
const playable = entries.flatMap(g => members(g) ?? [g]);
assert.equal(new Set(playable.map(g => g.play)).size, total, "Count each playable URL once");
assert.equal(new Set(entries.map(g => g.repo)).size, entries.length, "Group games from one repo on one card and door");
for (const [repo, count] of Object.entries({ "blood-web-games": 40, "blood-xr": 13, "toybox-games": 11, slick: 3, ferravex: 39 })) {
  const entry = entries.find(g => g.repo === repo);
  assert.equal(entry?.slides?.length, count, "Check all games in " + repo);
  assert.equal(source(entry), "https://github.com/nearbycoder/" + repo);
}
for (const entry of groups) {
  const text = normalize([entry.title, entry.genre, entry.description, entry.repo, entry.id, entry.tags].join(" "));
  assert.ok(entry.slides.length > 1);
  assert.equal(match(entry, normalize(entry.title).split(" "), text), entry);
  for (const slide of entry.slides) {
    assert.equal(parents.get(slide.id), entry);
    assert.equal(match(entry, normalize(slide.title).split(" "), text), slide);
    assert.equal(match(entry, normalize(entry.title + " " + slide.title).split(" "), text), slide);
    assert.equal(match(entry, normalize(slide.id).split(" "), text), slide, "Find " + slide.id + " by ID");
    assert.equal(match(entry, normalize(slide.title).split(" "), text, slide.genre), slide);
    const hub = new URL(entry.play);
    hub.hash = "";
    assert.ok(slide.play.startsWith(hub.href) && slide.preview && slide.source, "Incomplete slide for " + slide.id);
    assert.equal(source(slide), source(entry) + "/tree/main/" + slide.source);
  }
}
const slick = entries.find(g => g.repo === "slick");
assert.equal(match(slick, ["windmill", "heights"], "slick").play, "https://nearbycoder.github.io/slick/play/#3d");
assert.equal(match(slick, ["windmill", "comet"], normalize(slick.description)), null, "Do not match across two games");
assert.equal(match(slick, ["windmill", "heights"], "slick", "Arcade"), null, "Respect a member's genre");
assert.equal(match(slick, [], "slick", "Arcade").id, "comet-courier");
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

const forts = entries.filter(g => g.repo === "blanket-fort");
assert.equal(forts.length, 1, "Blanket Fort should have one card and door");
const [fort] = forts;
const cabinets = fort.directory.filter(g => g.play.startsWith(fort.play + "#"));
assert.equal(cabinets.length, 90);
assert.equal(new Set(cabinets.map(g => g.room)).size, 15);
assert.equal(fort.directory.length, 150);
assert.equal(new Set(fort.directory.map(g => g.play)).size, fort.directory.length);
assert.equal(new Set(fort.directory.map(g => g.room + "/" + g.title)).size, fort.directory.length);
const fortText = normalize([fort.title, fort.description, fort.tags].join(" "));
for (const g of fort.directory) {
  assert.ok(g.title && g.room);
  assert.match(g.play, /^https:\/\/blanketfort\.online\/sites\/(?:arcade\/#)?[a-z0-9-]+\/?$/);
  const byTitle = match(fort, normalize(g.title).split(" "), fortText);
  assert.equal(globalThis.arcadeSlides.parent(byTitle), fort, g.title);
  assert.equal(byTitle.play, g.title === "Pearl Diver" ? fort.play : g.play);
  assert.equal(match(fort, normalize("Blanket Fort " + g.room + " " + g.title).split(" "), fortText).play, g.play);
  checkURL(g.play.split("#")[0], "game", g.title);
}
assert.equal(match(fort, ["pinball", "crumbs"], fortText), null, "Match one game at a time");
await readFile(new URL("../assets/blanket-fort.webp", import.meta.url));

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
  assert.notEqual(Boolean(game.trailer), Boolean(game.preview), game.id + " needs exactly one trailer or gameplay preview");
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

// Every door should display a sheet and either a slideshow or a film.
const world = new URL("../world/", import.meta.url);
const page = await readFile(new URL("index.html", world), "utf8");
for (const [, file] of page.matchAll(/(?:src|href)="((?!https?:|#)[^"]+\.[a-z0-9]+)"/g)) await readFile(new URL(file, world));
const media = JSON.parse(await readFile(new URL("media/media.json", world), "utf8"));
await readFile(new URL("media/atlas.webp", world));
assert.deepEqual(media.atlas, entries.map(g => g.id), "Rebuild the 3D cover atlas in catalog order");
if (!(await readFile(new URL("world.wasm", world))).subarray(0, 4).equals(Buffer.from("\0asm"))) throw new Error("world/world.wasm is not WebAssembly");
for (const id of [...media.sheets, ...media.galleries]) await readFile(new URL(`media/sheets/${id}.webp`, world));
assert.ok(media.galleries.every(id => parents.has(id)), "Every theatre gallery belongs to a game behind a shared door");
for (const id of [...media.loops, ...media.galleries]) await readFile(new URL(`media/loops/${id}.mp4`, world));
for (const entry of groups) {
  assert.deepEqual(media.slides[entry.id], entry.slides.map(g => g.id), "Refresh the 3D slideshow for " + entry.id);
  assert.ok(media.atlas.includes(entry.id) && media.sheets.includes(entry.id));
  assert.ok(!media.loops.includes(entry.id), "A video loop would obscure the slides");
  if (entry.galleries) assert.ok(entry.slides.every(g => media.galleries.includes(g.id)), "Keep existing screenshot galleries");
  assert.ok(entry.slides.every(g => !media.atlas.includes(g.id) && !media.sheets.includes(g.id) && !media.loops.includes(g.id)));
}
const bare = entries.filter(g => !media.sheets.includes(g.id) || (!g.slides && !media.loops.includes(g.id))).map(g => g.id);
assert.equal(bare.length, 0, "Missing 3D arcade media for " + bare.join(", ") + ". Run node world/tools/media.mjs.");

console.log(entries.length, "cards and doors,", total, "games,", games.length - entries.length, "slides,", fort.directory.length, "searchable Blanket Fort games,",
  apks.length, "Android APKs,", playable.filter(g => g.vr).length, "VR games,", entries.filter(g => g.blood).length, "entries in Blood,", games.filter(g => g.trailer).length, "trailers,",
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
          // GitHub Pages serves APKs with their Android MIME type and no disposition.
          if (kind === "apk" && !/^application\/vnd\.android\.package-archive\b/i.test(type) &&
              !/^attachment\b/i.test(response.headers.get("content-disposition") || "")) {
            throw new Error("Expected the Android package type or a downloadable attachment");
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
