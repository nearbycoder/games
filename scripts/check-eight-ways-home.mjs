import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import "../games.js";
import "../eight-ways-home/guide.js";

const base = new URL("../eight-ways-home/", import.meta.url);
const read = (name) => readFile(new URL(name, base), "utf8");
const bytes = async (name) => (await stat(new URL(name, base))).size;
const html = await read("index.html");
const atlas = globalThis.homeAtlas;
const ids = atlas.map((game) => game.id);
const stops = globalThis.arcadeGames.filter((game) => game.tags?.startsWith("Eight Ways Home "));
const playLinks = [...html.matchAll(/href="https:\/\/nearbycoder\.github\.io\/([a-z0-9-]+)\/play\/"/g)];
assert.equal(atlas.length, 8);
assert.equal(new Set(ids).size, 8);
assert.equal(new Set(atlas.map((g) => g.sign)).size, 8);
assert.deepEqual(playLinks.map((match) => match[1]), ids, "Check the fallback list");
assert.deepEqual(stops.map((g) => g.id).sort(), [...ids].sort(), "Check the series tags");
assert.match(html, /href="https:\/\/buymeacoffee\.com\/nearbycoder"/);
assert.ok(html.includes('href="eight-ways-home-passport.pdf" download'));
assert.ok(html.includes('href="https://games.nearbycoder.com/eight-ways-home/"'));
for (const game of atlas) {
  const record = stops.find((item) => item.id === game.id);
  const home = "https://nearbycoder.github.io/" + game.id + "/";
  assert.equal(record.title.normalize("NFC"), game.title.normalize("NFC"));
  assert.equal(record.repo, game.id);
  assert.equal(record.play, home + "play/");
  assert.equal(record.article, "/games/" + game.id);
  assert.equal(record.blood, true);
  assert.equal(record.demo, false);
  assert.equal(record.defaultCaptions, "en");
  assert.ok(record.sound.text.trim().length > 5);
  for (const url of [record.trailer, record.captions.en, record.sound.src]) {
    assert.equal(new URL(url).protocol, "https:");
  }
  for (const field of ["alt", "mark", "reward", "hook", "clue", "kind", "voice"]) {
    assert.ok(game[field].trim().length > 3, game.id + " needs " + field);
  }
  assert.match(game.dye, /^#[0-9a-f]{6}$/i);
  assert.ok(game.point.length === 2 && game.point.every((p) => p > 0 && p < 100));
  assert.ok(game.styles.length && game.styles.every((s) => typeof s === "string" && s.trim()));
  assert.ok(await bytes("../assets/covers/" + game.id + ".webp") > 2000);
}

const full = await bytes("film/eight-ways-home-720.mp4");
const compact = await bytes("film/eight-ways-home-540.mp4");
assert.ok(compact > 500000 && compact < full && full < 50000000);
const time = (s) => s.split(":").reduce((sum, v) => 60 * sum + Number(v), 0);
const vtt = (await read("film/eight-ways-home.vtt")).trim().replaceAll("\r\n", "\n").split(/\n\n+/);
assert.equal(vtt.shift(), "WEBVTT");
let last = 0;
const cues = vtt.map((block) => {
  const [timing, ...text] = block.split("\n");
  const [start, end] = timing.split(" --> ").map(time);
  assert.ok(start >= last && end > start && end <= 84 && text.join("").trim());
  last = end;
  return [start, end];
});
for (let i = 0; i < atlas.length; i++) {
  const boundary = 6 + i * 8;
  assert.ok(cues.some(([s, e]) => s >= boundary && e <= boundary + 8), atlas[i].id);
}
const cast = await read("film/meet-the-cast.vtt");
const vertical = await bytes("film/meet-the-cast.mp4");
assert.match(cast, /^WEBVTT/);
assert.equal((cast.match(/-->/g) || []).length, 19);
assert.ok(vertical > 1000000 && vertical < 50000000);
assert.ok(await bytes("art/cast.webp") > 2000);
for (const game of atlas) assert.ok(cast.includes(game.voice + ":"), game.id + " voice");
assert.ok(html.includes("data-cast"));
const passport = await readFile(new URL("eight-ways-home-passport.pdf", base));
assert.equal(passport.subarray(0, 5).toString("ascii"), "%PDF-");
for (const g of atlas) assert.ok(passport.includes("visited-" + g.id), "Check passport field " + g.id);
const press = await readFile(new URL("eight-ways-home-press.zip", base));
assert.equal(press.readUInt32LE(0), 0x04034b50);
assert.ok(press.length < 25000000 && press.length > 3000000);
assert.ok(html.includes('href="eight-ways-home-press.zip" download'));
for (const game of atlas) {
  for (const part of ["cover.webp", "desktop.jpg", "touch.jpg", "voice.mp3", "trailer.vtt"]) {
    assert.ok(press.includes("/" + game.id + "-" + part), "Missing " + game.id + " " + part);
  }
}
for (const path of ["index.html", "credits.txt", "SHA256SUMS.txt", "atlas/passport.pdf"]) {
  assert.ok(press.includes("eight-ways-home/" + path));
}
for (const path of ["art/atlas.webp", "art/night.webp", "art/trailer.webp", "art/share.png",
                    "fonts/display.woff2", "fonts/italic.woff2", "fonts/body.woff2", "fonts/labels.woff2",
                    "fonts/barlow-condensed-OFL.txt", "fonts/fraunces-OFL.txt", "fonts/dm-sans-OFL.txt",
                    "LICENSE.txt", "README.md", "ART.md"]) {
  assert.ok(await bytes(path) > 950, path);
}


const sceneBuilder = await read("studio/build.py");
for (const plate of ["chart", "dial", "paper", "poster"]) {
  assert.ok(sceneBuilder.includes("art/" + plate + ".png"));
  assert.ok(await bytes("studio/art/" + plate + ".png") > 100000);
}
assert.ok(sceneBuilder.includes("bpy.ops.file.pack_all()"));
const edit = await read("studio/edit.py");
assert.ok(edit.includes("scene.sequence_editor_create()"));
for (const game of atlas) assert.ok(edit.includes(game.title), game.id + " chapter marker");
assert.ok(await bytes("studio/README.md") > 1500);
assert.ok(html.includes('href="transcripts.html"'));
const book = await read("transcripts.html");
assert.ok(await bytes("transcripts.css") > 500);
assert.ok(!/<(?:script|video|audio)\b/i.test(book), "Reading a transcript should never start a player");
const timedLines = [...book.matchAll(/<a href="\.\/#(tour|cast|watch\/[a-z0-9-]+)\?t=(\d+(?:\.\d+)?)"><time datetime="PT([\d.]+)S">/g)];
assert.equal(timedLines.length, 191);
for (const id of ["tour", "cast", ...ids]) {
  assert.ok(book.includes('<article id="' + id + '"'));
  const route = ids.includes(id) ? "watch/" + id : id;
  const lines = timedLines.filter(line => line[1] === route);
  assert.ok(lines.length > 10, "Missing transcript for " + id);
  assert.ok(lines.every((line, n) => line[2] === line[3] && Number(line[2]) >= 0 &&
    (!n || Number(line[2]) > Number(lines[n-1][2]))));
}
console.log("Eight Ways Home verified", stops.length, "games,", timedLines.length, "timed lines, both collection films, the Blender sources and the passport.");
