// Rebuild the accessible reading edition from the ten published English tracks.
// No build is required when serving the committed HTML. Use --check for a read-only comparison.
import assert from "node:assert/strict"
import { readFile, writeFile } from "node:fs/promises"
import "../eight-ways-home/guide.js"

const base = new URL("../eight-ways-home/", import.meta.url)
const args = process.argv.slice(2)
const printTime = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0")
const angle = text => text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
const columns = [
  ["tour", "Eight Ways Home", 84, "A red needle swings over a brass compass. A line of silk leads across a paper chart to a pin in the mountains. The pin becomes the first game. Eight journeys later, a stamp lands on a postcard. The card flips over to reveal the same islands after dark."],
  ["cast", "Meet the cast", 56, "Eight tall play windows fill a page in turn. Pale rings follow the player’s fingertips. Each speaker’s name and words appear below the game. The eight stamps line up on a night map."],
  ["highwire-post", "Highwire Post", 45, "A courier trails a long red scarf over the roofs of a mountain town. A line catches on a gold wheel, drawing the courier into a swing. More lines join the villages on a chart. By sunset the wires stretch out to a town floating above the sea."],
  ["the-bellfounders-debt", "The Bellfounder’s Debt", 48, "A worker bends over a glowing ledger. In the foundry, a tiny fighter faces a bronze giant on rings of light. The giant swings. A burst of sparks sends the blow back. A row of bells grows, and the fight moves outside beneath a scarlet sky."],
  ["lungsea", "Lungsea", 60, "A yellow sub slips below a floating town. It threads a forest of swaying plants and draws a valve into a pink hollow. A huge flower unfurls, releasing a bubble of air. Far above, thin lines now stretch from the town into the deep."],
  ["errata-house", "Errata House", 56, "Red pencil strikes through a family name. A black footnote in a floppy hat races across the page. A paper bridge flips, carrying the footnote over a gap. The pencil follows it deeper into a maze of folding rooms."],
  ["the-last-understudy", "The Last Understudy", 44.4, "Velvet curtains frame several floors of an opera house. A thief in a red cape climbs past cones of light. A blue copy of her retraces the route. The copy stays on a floor switch as the thief slips through an open door."],
  ["orchard-overdrive", "Orchard Overdrive", 50, "A red engine hauls a glasshouse over white salt flats. A stream of water arcs up to a blue balloon. Dust rolls over the tracks. The train reappears with a string of green cars and crests a hill just ahead of the storm."],
  ["gloam-wrangler", "Gloam Wrangler", 50, "A rider leaves a ribbon of turquoise light across the prairie at dusk. The ribbon loops around a calf. When the rider crosses the trail, the shadow follows the horse. Red shapes close in as a black sun rises above the mesas."],
  ["nightjar-salvage", "Nightjar Salvage", 42, "A tug fires a cable into the wreckage above a rust-coloured planet. A dotted arc curves past a hostile cutter. The tug lets go. Bright fragments scatter. A green radio trace appears, and a flotilla gathers around an airlock."]
]

async function getTrack(id) {
  if (id === "tour" || id === "cast") {
    return readFile(new URL("film/" + (id === "tour" ? "eight-ways-home" : "meet-the-cast") + ".vtt", base), "utf8")
  }
  const response = await fetch("https://nearbycoder.github.io/" + id + "/media/trailer.vtt", { signal: AbortSignal.timeout(20000) })
  assert.ok(response.ok, id + " " + response.status)
  return response.text()
}

function parse(track, length) {
  const [head, ...blocks] = track.trim().replaceAll("\r","").split(/\n\s*\n/)
  assert.equal(head, "WEBVTT")
  const clock = t => t.split(":").reduce((acc,n) => acc * 60 + Number(n),0)
  const rows = blocks.map(block => {
    const lines = block.split("\n")
    const timing = lines.shift().match(/^([\d:.]+) --> ([\d:.]+)/)
    assert.ok(timing, "Unexpected cue " + block)
    const start = clock(timing[1])
    const end = clock(timing[2])
    assert.ok(start >= 0 && start < end && end <= length + 0.05)
    const copy = lines.join(" ").replace(/<v ([^>]+)>/g,"[$1] ").replaceAll("</v>","").replace(/\s+/g," ").trim()
    assert.ok(copy.length && !/[<>]/.test(copy), copy)
    return {start,copy}
  })
  assert.ok(rows.length > 5 && rows.every((v,i) => !i || rows[i-1].start < v.start))
  return rows
}

const films = await Promise.all(columns.map(async ([id,title,duration,description], i) => {
  if (i >= 2) assert.deepEqual([id,title],[globalThis.homeAtlas[i-2].id,globalThis.homeAtlas[i-2].title])
  const route = "./#" + (i < 2 ? "" : "watch/") + id
  const number = String(i+1).padStart(2,"0")
  const image = i < 2 ? "art/" + (i ? "cast" : "trailer") + ".webp" : "../assets/covers/" + id + ".webp"
  const rows = parse(await getTrack(id), duration)
  return {id,title,duration,description,route,number,image,rows}
}))
const count = films.reduce((n, film) => n + film.rows.length, 0)
const nav = films.map(f => `<a href="#${f.id}"><b>${f.number}</b><span>${angle(f.title)}</span><small>${printTime(f.duration)}</small></a>`).join("\n")
const selected = films.map(f => `body:has(#${f.id}:target) .contents [href="#${f.id}"]`)
selected.push('body:not(:has(article:target)) .contents [href="#tour"]')

function line(f, cue) {
  const at = String(+cue.start.toFixed(3))
  const content = angle(cue.copy).replace(/\[[^\]]+\]/g, mark => `<em>${mark}</em>`)
  return `<p><a href="${f.route}?t=${at}"><time datetime="PT${at}S">${printTime(cue.start)}</time><span>${content}</span></a></p>`
}

const pages = films.map((f,i) => {
  const next = films[(i+1) % films.length]
  const action = i < 2 ? '<a href="./#games">All games</a>' : `<a href="https://nearbycoder.github.io/${f.id}/play/">Play game</a>`
  return `<article id="${f.id}" tabindex="-1" aria-labelledby="title-${f.id}">
  <header>
    <div><div class="num">${i < 2 ? "Collection film" : "Gameplay trailer"} · ${printTime(f.duration)}</div>
    <h2 id="title-${f.id}">${angle(f.title)}</h2>
    <div class="actions"><a class="watch" href="${f.route}">Watch film</a>${action}</div></div>
    <img src="${f.image}" loading="lazy" width="800" height="450" alt="">
  </header>
  <section aria-label="Visual description"><h3>On screen</h3><p>${angle(f.description)}</p></section>
  <h3>Voices &amp; sound</h3>
  <p class="guide">Choose a line to open the film at that moment. Press play if the film pauses.</p>
  <div class="lines">
${f.rows.map(c => line(f,c)).join("\n")}
  </div>
  <footer><a href="#index">Film index ↑</a><a href="#${next.id}">Next · ${angle(next.title)} →</a></footer>
</article>`
}).join("\n")

const output = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Film transcripts · Eight Ways Home</title>
<meta name="description" content="Read the dialogue, sound cues and visual descriptions for all ten Eight Ways Home films. Follow any line to its moment in the trailer.">
<meta name="theme-color" content="#fbf3df">
<link rel="canonical" href="https://games.nearbycoder.com/eight-ways-home/transcripts.html">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="transcripts.css">
<style>${selected.join(",\n")}{background:#143945;color:#fff8eb;--list-ink:#ffdb98;border-color:transparent}</style>
</head>
<body>
<a class="skip" href="#tour">Skip to first transcript</a>
<header class="bar"><a href="./"><img src="icon.svg" width="32" height="32" alt=""> Eight Ways Home</a><a href="./">Back to map ↗</a></header>
<main>
<aside id="index">
  <h1>Film <i>transcripts</i></h1>
  <nav class="contents" aria-label="Film index">
${nav}
  </nav>
</aside>
<div id="reading">
${pages}
</div>
</main>
<footer class="credits"><a href="https://games.nearbycoder.com/">Nearby Arcade</a><a href="https://github.com/nearbycoder/games/tree/main/eight-ways-home">Source and credits</a><a href="https://buymeacoffee.com/nearbycoder">Buy me a coffee</a></footer>
</body>
</html>
`
const file = new URL("transcripts.html",base)
if (args.includes("--check")) assert.ok(await readFile(file,"utf8") === output, "Refresh the transcript page with node scripts/build-transcripts.mjs")
else await writeFile(file, output)
console.log(args.includes("--check") ? "Verified" : "Wrote", films.length, "transcripts with", count, "timed lines.")
