import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import "../games.js";
import "../i-had-it/lineup.js";

const dir = new URL("../i-had-it/", import.meta.url);
const read = (file) => readFile(new URL(file, dir), "utf8");
const html = await read("index.html");
const lineup = globalThis.gameNightLineup;
const ids = [...html.matchAll(/data-id="([^"]+)"/g)].map((match) => match[1]);
const entries = globalThis.arcadeGames.filter((game) => game.tags?.startsWith("I Had It rage "));
assert.equal(lineup.length, 8);
assert.deepEqual(
  lineup.map((game) => game.id),
  ids,
);
assert.deepEqual(
  entries.map((game) => game.id),
  ids,
);
assert.equal(new Set(ids).size, 8);
let seconds = 0;
for (const [i, game] of lineup.entries()) {
  const entry = entries[i];
  assert.equal(game.title, entry.title);
  assert.equal(game.play, entry.play);
  assert.equal(game.video, entry.trailer);
  assert.equal(game.source, "https://github.com/nearbycoder/" + entry.repo);
  assert.equal(game.notes, "https://www.nearbycoder.com" + entry.article + "/");
  assert.equal(game.play, game.site + "play/");
  assert.match(game.ink, /^#[0-9a-f]{6}$/i);
  assert.ok(html.includes('href="' + game.play + '"'), "Missing fallback " + game.id);
  assert.ok(html.includes("../assets/covers/" + game.id + ".webp"));
  for (const key of ["play", "site", "video", "cc", "master", "poster", "credits"]) {
    const link = game[key];
    assert.equal(new URL(link).protocol, "https:");
  }
  for (const key of ["challenge", "tip", "secret", "alt", "hook"]) {
    assert.ok(game[key].length > 16, game.id + " needs " + key);
  }
  assert.ok(Number.isInteger(game.seconds) && game.seconds > 0);
  seconds += game.seconds;
}
const runtime = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
assert.ok(html.includes(">" + runtime + "<"));
for (const file of [
  "stream-kit.zip",
  "host-sheet.pdf",
  "fira-OFL.txt",
  "dejavu-LICENSE.txt",
  "ticket.svg",
  "barlow.woff2",
  "barlow-OFL.txt",
  "show.js",
  "show.css",
  "share.png",
  "LICENSE.txt",
]) {
  const bytes = await readFile(new URL(file, dir));
  assert.ok(bytes.length > 100);
  if (file.endsWith(".zip") || file.endsWith(".pdf")) {
    const magic = file.endsWith(".pdf") ? "%PDF-" : "PK";
    assert.equal(bytes.subarray(0, magic.length).toString(), magic);
    assert.ok(html.includes('href="' + file + '" download="i-had-it-' + file + '"'));
    assert.ok(html.includes((bytes.length / 1e6).toFixed(1) + " MB"));
  }
  if (file === "share.png") {
    assert.equal(bytes.readUInt32BE(16), 1200);
    assert.equal(bytes.readUInt32BE(20), 630);
  }
}
console.log("Checked " + lineup.length + " games, " + runtime + " of film, the stream kit and host sheet.");
