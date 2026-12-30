// The page around the 3D arcade: loading, hands, signs and dialogs. The place
// itself, its rules and its drawing are in src/*.blood.
import { Host } from "./host.js";

const $ = (s, root = document) => root.querySelector(s);
const games = globalThis.arcadeGames;
const slides = globalThis.arcadeSlides;
const index = new Map(games.map((g, i) => [g.id, i]));
// Only a deliberate pick, search or bookmark can retarget the portal.
// Letting the wall slideshow run never changes where Play takes you.
const selected = new Map();
const target = i => selected.get(i) ?? games[i];
function visit(id, choice) {
  const entry = slides.parents.get(id);
  const i = index.get(entry?.id ?? id);
  if (i === undefined) return false;
  if (entry) selected.set(i, entry.slides.find(g => g.id === id));
  else if (choice?.collection === games[i]) selected.set(i, choice);
  else selected.delete(i);
  if (games[i].slides) setSlides(i);
  wasm.world_visit(at, i);
  return true;
}
function setSlides(i) {
  const g = games[i];
  const ids = media.slides?.[g.id];
  if (ids?.length === g.slides.length && ids.every((id, n) => id === g.slides[n].id)) {
    wasm.world_slides?.(at, i, ids.length, Math.max(0, g.slides.indexOf(target(i))));
  }
}
function onScreen(i) {
  return games[i].slides?.[wasm.world_slide?.(at, i)] ?? target(i);
}
const NOBODY = 65535;
const HUES = { Incremental: "#5bf4cf", Puzzle: "#b98aff", Simulation: "#5fd8ff", Arcade: "#ff6fba", Action: "#ff8060", Platformer: "#7df07a", Adventure: "#ffc05e", Racing: "#ff6b76", Sports: "#8dffa6", Strategy: "#86a8ff", Horror: "#ff5a70", Mystery: "#ffcf87", Comedy: "#ffe55e" };
const hue = genre => HUES[genre] ?? "#ff6296";
const fullTitle = g => g.subtitle ? g.title + ": " + g.subtitle : g.title;
// Local clips and captions in the catalog are relative to the arcade homepage.
const asset = src => src?.startsWith("assets/") ? "../" + src : src;
const film = g => g.trailer || asset(g.preview);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const coarse = matchMedia("(pointer: coarse)").matches;
const canvas = $("#view"), hud = $("#hud"), gate = $("#gate"), map = $("#map"), theatre = $("#theatre"), card = $("#card");
document.documentElement.classList.toggle("touch", coarse);

let wasm, host, at, media, genres, tv = NOBODY, walking = false, leaving = false;

// ---- Pictures and film for the walls ----
const screen = document.createElement("video");
screen.muted = screen.loop = screen.playsInline = true;
screen.preload = "auto";
const load = {
  async picture(kind, game, slot) {
    const g = games[game];
    let good = 0;
    try {
      const url = kind ? "../assets/covers/" + g.id + ".webp" : "media/sheets/" + g.id + ".webp";
      const reply = await fetch(url);
      if (!reply.ok) throw 0;
      const picture = await createImageBitmap(await reply.blob());
      host.texture((kind ? 40 : 10) + slot, 0, 0, picture);
      picture.close();
      good = 1;
    } catch { /* its cover from the atlas stays up instead */ }
    wasm.world_arrived(at, kind, game, slot, good);
  },
  tv(game) {
    tv = game;
    screen.pause();
    if (game === NOBODY) return;
    screen.src = "media/loops/" + games[game].id + ".mp4";
    screen.play().catch(() => {});
  }
};

// The average colour of each cover: that is the light its screen throws.
function glows(atlas) {
  const c = new OffscreenCanvas(media.cols, media.rows), x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high";
  // Halve it down so that every pixel is counted.
  let from = atlas, w = atlas.width, h = atlas.height;
  while (w > media.cols * 2) {
    w = Math.max(media.cols, w >> 1); h = Math.max(media.rows, h >> 1);
    const s = new OffscreenCanvas(w, h);
    s.getContext("2d").drawImage(from, 0, 0, w, h);
    from = s;
  }
  x.drawImage(from, 0, 0, media.cols, media.rows);
  const d = x.getImageData(0, 0, media.cols, media.rows).data;
  return i => [0, 1, 2].map(k => (d[i * 4 + k] / 255) ** 2.2);
}

// Every sign in the building, lettered once into a single texture.
function letter() {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  const small = 58, big = 118, W = 2048;
  const lines = [...games.map((g, i) => [i, fullTitle(g), small]), ...genres.map((g, k) => [650 + k, g.toUpperCase(), big]),
    [700, "NEARBY ARCADE", big], [701, "PLAY", big], [702, coarse ? "TAP TO WATCH" : "CLICK TO WATCH", small], [703, "BACK TO THE WEBSITE", small], [704, "SCREENSHOTS", small]];
  const place = [];
  let left = 0, top = 0, row = 0;
  for (const [id, words, size] of lines) {
    x.font = size + "px Jersey";
    const pad = size * .3, w = Math.ceil(x.measureText(words).width + pad * 2), h = Math.ceil(size * 1.15);
    if (left + w > W || (row && h !== row)) { left = 0; top += row; row = 0; }
    place.push([id, words, size, left, top, Math.min(w, W), h, pad]);
    left += w; row = h;
  }
  c.width = W; c.height = Math.min(4096, top + row);
  x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff"; x.textBaseline = "middle";
  for (const [id, words, size, l, t, w, h, pad] of place) {
    x.font = size + "px Jersey";
    x.fillText(words, l + pad, t + h * .5, w - pad * 2);
    wasm.world_line(at, id, l / c.width, t / c.height, w / c.width, h / c.height, w / h);
  }
  host.texture(2, 0, 0, c);
}

async function open() {
  const box = { memory: null };
  host = new Host(canvas, load);
  const [module, info, atlas] = await Promise.all([
    WebAssembly.instantiateStreaming(fetch("world.wasm"), host.imports).catch(async () => WebAssembly.instantiate(await (await fetch("world.wasm")).arrayBuffer(), host.imports)),
    fetch("media/media.json").then(r => r.json()),
    fetch("media/atlas.webp").then(r => r.blob()).then(createImageBitmap),
    document.fonts.load("58px Jersey")
  ]);
  wasm = module.instance.exports;
  host.memory = wasm.memory;
  media = info;
  wasm.__wasm_call_ctors?.();
  at = wasm.blood_alloc(wasm.world_size(), 16) >>> 0;
  genres = [...new Set(games.map(g => g.genre))];
  wasm.world_new(at, games.length, genres.length, media.cols, media.rows);
  const say = new TextEncoder();
  genres.forEach((g, k) => {
    const b = say.encode(g), p = wasm.blood_alloc(b.length, 16) >>> 0;
    new Uint8Array(wasm.memory.buffer, p, b.length).set(b);
    wasm.world_genre(at, k, p, b.length);
    wasm.blood_free(p, b.length);
  });
  const tile = new Map(media.atlas.map((id, i) => [id, i])), glow = glows(atlas);
  const sheets = new Set(media.sheets), loops = new Set(media.loops);
  games.forEach((g, i) => {
    const t = tile.get(g.id) ?? -1;
    const flags = (sheets.has(g.id) ? 1 : 0) | (loops.has(g.id) ? 2 : 0) | (film(g) ? 4 : 0);
    wasm.world_game(at, i, genres.indexOf(g.genre), t, flags, ...(t < 0 ? [.4, .3, .6] : glow(t)), g.doorFocus ?? .5);
    if (g.slides) setSlides(i);
  });
  host.texture(1, 0, 0, atlas);
  atlas.close();
  letter();
  wasm.world_build(at);
}

// ---- What the world tells us ----
const read = () => {
  const f = new Float32Array(wasm.memory.buffer, at, 16), u = new Uint32Array(wasm.memory.buffer, at, 16);
  return { x: f[0], z: f[1], yaw: f[2], pitch: f[3], hall: u[4], room: u[5], near: u[6], aim: u[7], aimed: u[8], enter: u[9], steps: u[10], doors: u[11], halls: u[12], speed: f[14], radius: f[15] };
};
const hallGenre = k => k === NOBODY ? null : genres[wasm.world_hall(at, k, 4)];

const place = "nearby-arcade.world";
function remember(s) {
  try { sessionStorage.setItem(place, JSON.stringify([s.x, s.z, s.yaw, s.hall])); } catch { /* only a convenience */ }
}
function recall() {
  try {
    const p = JSON.parse(sessionStorage.getItem(place));
    return Array.isArray(p) && p.length === 4 && p.every(Number.isFinite) && wasm.world_restore(at, ...p) === 1;
  } catch { return false; }
}

// ---- Hands ----
const keys = new Set(), look = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, touch = { x: 0, y: 0, run: 0 };
const locked = () => document.pointerLockElement === canvas;
const dialogOpen = () => map.open || theatre.open;
const moves = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "KeyQ", "KeyZ"]);
addEventListener("keydown", e => {
  if (!walking || dialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (moves.has(e.code) && !(e.target instanceof HTMLInputElement)) { keys.add(e.code); if (e.code.startsWith("Arrow")) e.preventDefault(); return; }
  if (e.repeat) return;
  const key = e.key.toLowerCase(), s = read();
  if (key === "m") { e.preventDefault(); showMap(); }
  else if (key === "n") toggleSound();
  else if (key === "e" || ((key === "enter" || key === " ") && e.target === canvas)) { e.preventDefault(); act(s, true); }
  else if (key === "f" && s.near !== NOBODY) leave(s.near);
  else if (key === "g" && s.near !== NOBODY) { e.preventDefault(); browse(s.near); }
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

const fingers = new Map();
const stick = $("#stick");
canvas.addEventListener("pointerdown", e => {
  if (!walking) return;
  canvas.focus({ preventScroll: true });
  if (locked()) { if (e.button === 0) act(read(), false); return; }
  canvas.setPointerCapture(e.pointerId);
  const walk = e.pointerType !== "mouse" && e.clientX < innerWidth * .45 && ![...fingers.values()].some(f => f.walk);
  fingers.set(e.pointerId, { walk, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: 0, t: performance.now(), mouse: e.pointerType === "mouse" });
  if (walk) { stick.style.left = e.clientX + "px"; stick.style.top = e.clientY + "px"; stick.classList.add("held"); }
});
canvas.addEventListener("pointermove", e => {
  if (locked()) { look.x += e.movementX * .0021; look.y -= e.movementY * .0021; return; }
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  f.x = e.clientX; f.y = e.clientY; f.far += Math.hypot(dx, dy);
  if (f.walk) {
    let x = (f.x - f.x0) / 52, y = (f.y0 - f.y) / 52;
    const n = Math.hypot(x, y);
    touch.run = Math.max(0, Math.min(1, (n - 1.15) * 2));
    if (n > 1) { x /= n; y /= n; }
    touch.x = Math.abs(x) < .12 ? 0 : x; touch.y = Math.abs(y) < .12 ? 0 : y;
    stick.firstElementChild.style.transform = `translate(${x * 40}px, ${-y * 40}px)`;
  } else { const k = f.mouse ? .0032 : .0052; look.x -= dx * k * (f.mouse ? -1 : 1); look.y += dy * k * (f.mouse ? -1 : 1); }
});
function lift(e) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (f.walk) { touch.x = touch.y = touch.run = 0; stick.classList.remove("held"); stick.firstElementChild.style.transform = ""; }
  if (e.type === "pointerup" && f.far < 9 && performance.now() - f.t < 450) {
    if (f.mouse && !coarse) capture();
    // A tap points at what it touched. Look there for one frame, then act.
    aim.x = f.x / innerWidth * 2 - 1; aim.y = 1 - f.y / innerHeight * 2;
    tap = true;
  }
}
let tap = false;
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("pointerlockchange", () => {
  // A request started while closing the theatre can finish after Map opens.
  if (locked() && dialogOpen()) document.exitPointerLock();
  hud.classList.toggle("free", !locked());
  if (locked()) aim.x = aim.y = 0;
});
function capture() {
  if (coarse || locked() || dialogOpen()) return;
  try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still looks around */ }
}
const freeMouse = () => { keys.clear(); if (locked()) document.exitPointerLock(); };

const pad = { a: false, b: false, y: false };
function gamepad() {
  const p = navigator.getGamepads?.().find?.(p => p?.connected && p.mapping === "standard");
  if (!p) return [0, 0, 0, 0, 0];
  const dead = v => Math.abs(v) < .16 ? 0 : v, [x, y, u, v] = p.axes.map(dead);
  const edge = (name, down) => { const hit = down && !pad[name]; pad[name] = down; return hit; };
  const a = edge("a", p.buttons[0]?.pressed), b = edge("b", p.buttons[1]?.pressed), m = edge("y", p.buttons[3]?.pressed);
  const prev = edge("left", p.buttons[14]?.pressed), next = edge("right", p.buttons[15]?.pressed);
  if (!walking) { if (a && !$("#enter").disabled) enter(); }
  else if (dialogOpen()) {
    if (b) (map.open ? map : theatre).close();
    else if (theatre.open && theatre.classList.contains("with-slides")) {
      if (prev || next) pick.step(next ? 1 : -1);
      else if (a) $("#theatre-play").click();
    }
  }
  else { if (a) act(read(), true); if (m) showMap(); }
  return [x, -y, u, v, Math.max(p.buttons[7]?.value ?? 0, p.buttons[10]?.pressed ? 1 : 0)];
}

// ---- Doing things ----
function act(s, keyed) {
  if (s.aim === 1 || s.aim === 2) showGame(s.aimed, s.aim === 1, onScreen(s.aimed));
  else if (s.aim === 3) leave(s.aimed);
  else if (s.aim === 4) location.href = "../";
  else if (keyed && s.near !== NOBODY) showGame(s.near, Boolean(film(games[s.near])));
}
function leave(i, g = target(i)) {
  if (leaving) return;
  leaving = true;
  freeMouse();
  // Come back to the door, not into the portal.
  wasm.world_visit(at, i);
  remember(read());
  blip("warp");
  $("#veil p").textContent = "Entering " + g.title;
  $("#veil").classList.add("on");
  setTimeout(() => { location.href = g.play; }, calm.matches ? 60 : 420);
}
addEventListener("pageshow", e => {
  if (!e.persisted) return;
  leaving = false;
  $("#veil").classList.remove("on");
  wasm?.world_back(at);
  last = 0;
});
addEventListener("pagehide", () => { if (wasm && walking && !leaving) remember(read()); });

// ---- Trailer and details ----
const video = $("video", theatre), gallery = $(".gallery", theatre), sorry = $(".sorry", theatre);
const pick = slides.picker(theatre, $(".notes", theatre), $(".screen", theatre), g => showGame(index.get(slides.parent(g).id), false, g));
const directory = slides.directory($(".screen", theatre), game => {
  showGame(index.get(slides.parent(game).id), false, game);
  pick.select.focus();
}, (entry, game) => {
  theatre.close();
  leave(index.get(entry.id), game);
});
function browse(i) {
  showGame(i, false, target(i));
}
function showGame(i, playing, g = target(i), query) {
  if (theatre.open) stop();
  if (g.directory) g = games[i];
  if (games[i].slides && g !== target(i)) {
    if (g === games[i]) selected.delete(i);
    else selected.set(i, g);
    setSlides(i);
  }
  pick.show(g);
  const name = g.trailer ? "Trailer" : "Preview";
  freeMouse();
  quiet(true);
  theatre.style.setProperty("--hue", hue(g.genre));
  $(".notes p", theatre).textContent = g.description;
  const go = $("#theatre-play");
  function setPlayLink(game) {
    go.href = game.play;
    go.setAttribute("aria-label", "Play " + game.title);
    go.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); theatre.close(); leave(i, game); };
  }
  if (slides.members(g)) {
    directory.show(g, query ?? slides.directoryQuery(g, plainText($("#find").value).split(" "), haystack[i]), setPlayLink);
  } else {
    directory.hide();
    setPlayLink(g);
  }
  const notes = $("#theatre-notes");
  notes.hidden = !g.article;
  if (g.article) notes.href = "https://www.nearbycoder.com" + g.article + "/";
  const source = $("#theatre-source");
  source.href = slides.source(g);
  const again = $("#theatre-watch");
  again.firstElementChild.textContent = name;
  again.onclick = () => { stop(); start(); };
  const start = () => {
    $("#theatre-title").textContent = g.title + " · " + name;
    directory.hide();
    again.hidden = !slides.members(g);
    if (slides.members(g)) {
      again.firstElementChild.textContent = "Games";
      again.onclick = () => showGame(i, false, g, directory.input.value);
    }
    gallery.hidden = true; video.hidden = false;
    video.setAttribute("aria-label", g.title + " " + name.toLowerCase());
    video.poster = "../assets/covers/" + g.id + ".webp";
    $("a", sorry).href = film(g);
    if (g.captions) {
      if (Object.values(g.captions).some(src => src.startsWith("https://"))) video.crossOrigin = "anonymous";
      for (const [language, src] of Object.entries(g.captions)) {
        const track = document.createElement("track");
        Object.assign(track, { kind: "captions", srclang: language, label: language === "pt-BR" ? "Português (Brasil)" : "English", src: asset(src) });
        video.append(track);
        if (language === g.defaultCaptions) video.onplaying = () => {
          video.onplaying = null;
          if (![...video.textTracks].some(t => /captions|subtitles/.test(t.kind) && t.mode === "showing")) track.track.mode = "showing";
        };
      }
    }
    video.src = film(g);
    video.play().catch(() => {});
  };
  if (playing && film(g)) start();
  else {
    $("#theatre-title").textContent = fullTitle(games[i]);
    again.hidden = !film(g);
    gallery.hidden = Boolean(slides.members(g));
    const have = games[i].slides ? media.galleries?.includes(g.id) : media.sheets.includes(g.id);
    gallery.replaceChildren(...Array.from({ length: have ? 6 : 1 }, (_, n) => {
      const tile = document.createElement("i");
      tile.style.backgroundImage = `url("${have ? "media/sheets/" + g.id : "../assets/covers/" + g.id}.webp")`;
      if (have) tile.style.backgroundPosition = `${n % 2 * 100}% ${Math.floor(n / 2) * 50}%`;
      else { tile.style.backgroundSize = "cover"; tile.style.gridColumn = "1 / -1"; }
      return tile;
    }));
    gallery.setAttribute("role", "img");
    gallery.setAttribute("aria-label", have ? "Six screenshots of " + g.title : g.title);
  }
  if (!theatre.open) theatre.showModal();
  if (!playing && slides.members(g) && !coarse) directory.input.focus({ preventScroll: true });
}
function stop() {
  video.onplaying = null;
  video.pause();
  for (const a of ["src", "poster", "crossorigin"]) video.removeAttribute(a);
  video.replaceChildren();
  video.load();
  video.hidden = sorry.hidden = true;
}
video.addEventListener("error", () => { if (video.hasAttribute("src")) { video.hidden = true; sorry.hidden = false; } });
theatre.addEventListener("close", () => { stop(); quiet(false); back(); });
map.addEventListener("close", () => back());
function back() { if (walking && !leaving) { canvas.focus({ preventScroll: true }); capture(); } }
for (const d of [map, theatre]) {
  $(".close", d).addEventListener("click", () => d.close());
  d.addEventListener("click", e => {
    const b = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close();
  });
}

// ---- The map ----
let picked = null;
function showMap() {
  freeMouse();
  drawMap();
  find();
  if (!map.open) map.showModal();
  if (!coarse) $("#find").focus();
}
function drawMap() {
  const s = read(), svg = $("#plan");
  const halls = Array.from({ length: s.halls }, (_, k) => {
    const [x, z, yaw, length, genre, count] = [0, 1, 2, 3, 4, 5].map(w => wasm.world_hall(at, k, w));
    return { k, x, z, yaw, length, genre: genres[genre], count };
  });
  const ends = halls.map(h => [h.x + Math.sin(h.yaw) * h.length, h.z - Math.cos(h.yaw) * h.length]), xs = ends.map(e => e[0]), zs = ends.map(e => e[1]);
  const l = Math.min(-s.radius, ...xs) - 10, r = Math.max(s.radius, ...xs) + 10, t = Math.min(-s.radius, ...zs) - 8, b = Math.max(s.radius, ...zs) + 8;
  svg.setAttribute("viewBox", `${l} ${t} ${r - l} ${b - t}`);
  const n = (v) => v.toFixed(1), parts = [];
  for (const h of halls) {
    const d = [Math.sin(h.yaw), -Math.cos(h.yaw)], r = [Math.cos(h.yaw), Math.sin(h.yaw)], w = 6.5;
    const p = (a, l) => n(h.x + r[0] * a + d[0] * l) + " " + n(h.z + r[1] * a + d[1] * l);
    const mid = [h.x + d[0] * h.length / 2, h.z + d[1] * h.length / 2];
    let turn = h.yaw * 180 / Math.PI - 90; turn = ((turn + 90) % 360 + 360) % 360 - 90; if (turn > 90) turn -= 180;
    const size = Math.min(13, h.length / (h.genre.length * .42));
    parts.push(`<g class="hall${h.genre === picked ? " on" : ""}" data-genre="${h.genre}" style="color:${hue(h.genre)}"><path d="M${p(-w, 0)}L${p(w, 0)}L${p(w, h.length)}L${p(-w, h.length)}Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="1.2"/><text transform="translate(${n(mid[0])} ${n(mid[1])}) rotate(${n(turn)})" text-anchor="middle" dominant-baseline="central" font-size="${n(size)}">${h.genre}</text></g>`);
  }
  parts.push(`<circle r="${n(s.radius)}" fill="#1b1545" stroke="#ff62d0" stroke-width="1.2"/><circle r="5" fill="#b06bff"/>`);
  parts.push(`<path transform="translate(${n(s.x)} ${n(s.z)}) rotate(${n(s.yaw * 180 / Math.PI)})" d="M0 -7L5 6L0 3L-5 6Z" fill="#ffda53" stroke="#060517" stroke-width="1"/>`);
  svg.innerHTML = parts.join("");
}
const plainText = slides.normalize;
const haystack = games.map(g => plainText([g.title, g.subtitle, g.genre, g.tags, g.description, g.id, g.repo].join(" ")));
function find() {
  const words = plainText($("#find").value).split(" ").filter(Boolean), list = $("#found");
  $("#halls").replaceChildren(...genres.slice().sort().map(g => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = g; b.style.setProperty("--hue", hue(g));
    b.setAttribute("aria-pressed", g === picked);
    b.onclick = () => { picked = picked === g ? null : g; find(); drawMap(); $(`#halls button:nth-child(${genres.slice().sort().indexOf(g) + 1})`).focus(); };
    return b;
  }));
  const hits = games.map((g, i) => (!picked || g.genre === picked) && slides.match(g, words, haystack[i])).filter(Boolean);
  list.replaceChildren(...hits.map(g => {
    const li = document.createElement("li"), b = document.createElement("button"), img = new Image(), name = document.createElement("span"), kind = document.createElement("small");
    b.type = "button"; img.loading = "lazy"; img.alt = ""; img.src = "../assets/covers/" + g.id + ".webp";
    const entry = slides.parent(g);
    name.textContent = g === entry ? fullTitle(g) : entry.title + " · " + g.title;
    const collection = entry.slides || entry.directory;
    kind.textContent = collection ? collection.length + " games" : g.genre;
    b.append(img, name, kind); li.append(b);
    b.onclick = () => go(() => visit(g.id, g));
    return li;
  }));
  if (!hits.length) { const li = document.createElement("li"); li.textContent = "No game by that name."; list.append(li); }
}
$("#find").addEventListener("input", find);
$("#plan").addEventListener("click", e => {
  const genre = e.target.closest(".hall")?.dataset.genre;
  if (genre) go(() => wasm.world_visit_hall(at, genres.indexOf(genre)));
});
function go(move) { move(); blip("door"); map.close(); }
$("#map-key").addEventListener("click", showMap);
$("#watch").addEventListener("click", () => { const n = read().near; if (n !== NOBODY) showGame(n, true); });
$("#more").addEventListener("click", () => { const n = read().near; if (n !== NOBODY) browse(n); });
$("#play").addEventListener("click", e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const n = read().near;
  if (n !== NOBODY) leave(n);
});

// ---- Sound: every sample is made in Blood when it is first wanted ----
const KINDS = { music: 0, step: 1, door: 2, warp: 3, tick: 4 }, RATE = 24000, sounds = new Map();
let ear = null, band = null, loud = false;
function sample(name) {
  if (!sounds.has(name)) {
    const n = wasm.world_sound_length(KINDS[name]), p = wasm.blood_alloc(n * 4, 16) >>> 0;
    wasm.world_sound(KINDS[name], p, n);
    const buffer = ear.createBuffer(1, n, RATE);
    buffer.copyToChannel(host.floats(p, n), 0);
    wasm.blood_free(p, n * 4);
    sounds.set(name, buffer);
  }
  return sounds.get(name);
}
function blip(name, volume = .5) {
  if (!loud || !ear) return;
  const source = ear.createBufferSource(), gain = ear.createGain();
  source.buffer = sample(name);
  source.playbackRate.value = name === "step" ? .9 + Math.random() * .2 : 1;
  gain.gain.value = name === "step" ? volume * .4 : volume;
  source.connect(gain).connect(ear.destination);
  source.start();
}
// The music steps back while a trailer talks.
function quiet(hush) { if (band) band.gain.setTargetAtTime(loud && !hush ? .5 : 0, ear.currentTime, .15); }
function sounding(on) {
  loud = on;
  $("#sound-key").setAttribute("aria-pressed", on);
  if (on && !ear) {
    try { ear = new AudioContext(); } catch { loud = false; return; }
    band = ear.createGain();
    band.gain.value = 0;
    band.connect(ear.destination);
    const music = ear.createBufferSource();
    music.buffer = sample("music");
    music.loop = true;
    music.connect(band);
    music.start();
  }
  if (on) ear.resume();
  quiet(theatre.open);
}
function toggleSound() {
  sounding(!loud);
  try { localStorage.setItem("nearby-arcade.sounds", JSON.stringify(loud)); } catch { /* it will be asked again */ }
  blip("tick");
}
document.addEventListener("visibilitychange", () => { if (ear) document.hidden ? ear.suspend() : loud && ear.resume(); });
$("#sound-key").addEventListener("click", () => { toggleSound(); canvas.focus({ preventScroll: true }); });

// ---- Each frame ----
let last = 0, quality = 1, scale = 1, slow = 0, frames = 0, seen = {};
function size() {
  const ratio = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75);
  const w = Math.max(16, Math.round(innerWidth * ratio)), h = Math.max(16, Math.round(innerHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || leaving && $("#veil").classList.contains("on") && now - last < 60) return;
  const dt = last ? Math.min(.1, (now - last) / 1000) : .016;
  // Too slow for a while? Draw fewer pixels, then give up the mirror.
  if (last && !dialogOpen()) {
    slow += (Math.min(60, now - last) - slow) * .05;
    if (++frames > 90) {
      if (slow > 26 && scale > .55) { scale = Math.max(.55, scale * .85); frames = 30; }
      else if (slow > 34 && quality > .25) { quality = quality > .5 ? .4 : .2; frames = 0; }
      else if (slow < 13.5 && scale < 1 && frames > 400) { scale = Math.min(1, scale * 1.1); frames = 100; }
    }
  }
  last = now;
  size();
  const k = c => keys.has(c) ? 1 : 0, p = gamepad();
  const turn = (k("ArrowRight") - k("ArrowLeft")) * 1.9 * dt + p[2] * 2.6 * dt;
  const gx = k("KeyD") - k("KeyA") + touch.x + p[0], gy = Math.max(k("KeyW"), k("ArrowUp")) - Math.max(k("KeyS"), k("ArrowDown")) + touch.y + p[1];
  if (!walking) look.x = look.y = 0;
  wasm.world_view(at, canvas.width, canvas.height, scale, quality, calm.matches ? 1 : 0, walking && !dialogOpen() ? 0 : 1);
  wasm.world_input(at, gy, gx, Math.max(k("ShiftLeft"), k("ShiftRight"), touch.run, p[4]), look.x + turn, look.y - p[3] * 1.8 * dt, aim.x, aim.y);
  look.x = look.y = 0;
  if (tv !== NOBODY && screen.readyState >= 2 && !screen.seeking) {
    if (screen.currentTime !== seen.film) { host.film(3, screen); seen.film = screen.currentTime; }
    wasm.world_tv_ready(at, tv);
  }
  wasm.world_frame(at, dt);
  tell(read());
}

function tell(s) {
  if (!walking) return;
  if (tap) { tap = false; act(s, false); aim.x = aim.y = 0; return; }
  if (s.enter !== NOBODY && !leaving && s.enter !== seen.enter) {
    seen.enter = s.enter;
    blip("warp");
    setTimeout(() => { seen.enter = undefined; leave(s.enter); }, calm.matches ? 0 : 480);
  }
  if (s.steps !== seen.steps) { if (seen.steps !== undefined) blip("step"); seen.steps = s.steps; }
  if (s.doors !== seen.doors) { if (seen.doors !== undefined) blip("door"); seen.doors = s.doors; }
  hud.classList.toggle("aim", s.aim > 0);
  if (s.hall !== seen.hall) {
    seen.hall = s.hall;
    const genre = hallGenre(s.hall);
    $("#where").textContent = genre ?? "The Atrium";
    hud.style.setProperty("--hue", genre ? hue(genre) : "#ff8fd8");
  }
  const key = s.near + "/" + s.room + "/" + s.aim + "/" + selected.get(s.near)?.play;
  if (key === seen.key) return;
  seen.key = key;
  card.hidden = s.near === NOBODY && s.aim !== 4;
  if (card.hidden) return;
  const g = target(s.near), out = s.near === NOBODY;
  $(".acts", card).hidden = $(".genre", card).hidden = out;
  if (out) {
    $("h2", card).textContent = "Back to the website";
    $(".about p", card).textContent = "The game list is right through here.";
    $(".tip", card).textContent = coarse ? "Tap the door to leave." : "Press E or click to leave.";
    return;
  }
  const entry = games[s.near];
  $("h2", card).textContent = g === entry ? fullTitle(g) : entry.title + " · " + g.title;
  const collection = entry.slides || entry.directory;
  $(".genre", card).textContent = collection ? collection.length + " games" : g.genre;
  $("#more span").textContent = entry.directory || g.slides ? "Games" : entry.slides ? "Slides" : "About";
  $(".about p", card).textContent = g.description;
  $("#play").href = g.play;
  $("#watch").hidden = !film(g);
  $("#watch span").textContent = g.trailer ? "Trailer" : "Preview";
  $(".tip", card).textContent = s.room === NOBODY ? "Step up to the door to go inside." : "Walk into the portal to play.";
  if (entry.slides) $(".tip", card).textContent = coarse ? "Tap a slide to pick a game." : "Click a slide or press G to browse.";
  if (entry.directory) $(".tip", card).textContent = coarse ? "Tap Games to search the list." : "Press G to search the games.";
  if (!coarse) $(".tip", card).textContent += " Esc frees the mouse.";
}

function enter() {
  try { if (localStorage.getItem("nearby-arcade.sounds") === "true") sounding(true); } catch { /* quiet, then */ }
  walking = true;
  gate.classList.add("gone");
  gate.inert = true;
  hud.hidden = false;
  hud.classList.toggle("free", true);
  canvas.focus({ preventScroll: true });
  capture();
  setTimeout(() => { gate.hidden = true; }, 600);
}

function sorryPage(why) {
  console.error(why);
  $("#pitch").textContent = "The 3D arcade couldn’t open in this browser. It needs WebGL 2 with graphics acceleration turned on. Every game is still on the list.";
  $("#enter").hidden = true;
  $("#how").hidden = true;
}

const how = coarse ? [["", "Left thumb walks"], ["", "Right thumb looks"], ["", "Tap a screen to watch"]]
  : [["W A S D", "walk"], ["Mouse", "look"], ["Shift", "run"], ["Click", "watch a trailer"], ["M", "map"]];
$("#how").replaceChildren(...how.map(([key, what]) => {
  const li = document.createElement("li");
  if (key) { const k = document.createElement("kbd"); k.textContent = key; li.append(k); }
  li.append(what);
  return li;
}));
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); location.reload(); });

try {
  await open();
  const want = new URLSearchParams(location.search), hall = genres.findIndex(g => g.toLowerCase() === want.get("hall")?.toLowerCase());
  if (!visit(want.get("game"))) {
    if (hall >= 0) wasm.world_visit_hall(at, hall);
    else recall();
  }
  if (coarse) quality = .45;
  $("#pitch").textContent = `${genres.length} halls. ${games.length} doors. ${slides.total} games.`;
  const b = $("#enter");
  b.disabled = false;
  b.textContent = "Step inside";
  b.addEventListener("click", enter);
  b.focus({ preventScroll: true });
  globalThis.arcadeWorld = { read, visit, stand: (x, z, yaw, hall = NOBODY) => wasm.world_restore(at, x, z, yaw, hall), pace: () => ({ slow, scale, quality }), hall: (k, what) => wasm.world_hall(at, k, what), games: games.length };
  requestAnimationFrame(frame);
} catch (why) { sorryPage(why); }
