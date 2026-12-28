"use strict";

// Shared doors are one entry on both the shelf and the map. A named game still
// has its own URL, preview and source, and can be found by its old ID.
globalThis.arcadeSlides = (() => {
  const parents = new Map();
  for (const entry of globalThis.arcadeGames) {
    for (const game of entry.slides || []) {
      parents.set(game.id, entry);
      game.repo = entry.repo;
      game.article = entry.article;
    }
  }
  const parent = game => parents.get(game.id) ?? game;
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

  // Never require two different games to satisfy one search. Terms shared by
  // the whole collection (e.g. "Blood Web Games") can be combined with a title.
  function match(entry, words, text) {
    if (!entry.slides) return words.every(word => text.includes(word)) ? entry : null;
    const query = words.join(" "), prefix = normalize(entry.title) + " ";
    const name = query.startsWith(prefix) ? query.slice(prefix.length) : query;
    const named = g => normalize(g.title) === name || normalize(g.id) === name;
    const exact = entry.slides.find(named);
    if (exact) return exact;
    const rest = words.filter(word => !text.includes(word));
    if (!rest.length) return entry;
    const hits = entry.slides.filter(g => {
      const detail = normalize([g.id, g.title, g.genre, g.description, g.tags].join(" "));
      return rest.every(word => detail.includes(word));
    });
    if (!hits.length) return null;
    const remaining = rest.join(" ");
    return hits.find(g => normalize(g.title) === remaining || normalize(g.id) === remaining) ??
      (hits.length === 1 ? hits[0] : entry);
  }

  // The same compact selector in the catalog viewer and the 3D theatre.
  // Its arrows wrap through just the games. The first option returns to the set.
  function picker(dialog, body, screen, onPick) {
    const row = document.createElement("div");
    row.className = "slide-picker";
    row.hidden = true;
    row.innerHTML = `
      <button type="button" aria-label="Previous game" title="Previous game (←)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 2h3v3h-3v2H8v2h2v2h3v3h-3v-2H8v-2H6V9H4V7h2V6h2V4h2z"/></svg></button>
      <select aria-label="Choose a game"></select>
      <span aria-live="polite"></span>
      <button type="button" aria-label="Next game" title="Next game (→)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 2h3v3h-3v2H8v2h2v2h3v3h-3v-2H8v-2H6V9H4V7h2V6h2V4h2z"/></svg></button>`;
    body.prepend(row);
    const [prev, next] = row.querySelectorAll("button");
    const select = row.querySelector("select"), count = row.querySelector("span");
    let entry;
    function step(direction) {
      const list = entry.slides;
      let i = select.selectedIndex - 1;
      if (i < 0 && direction < 0) i = 0;
      onPick(list[(i + direction + list.length) % list.length]);
    }
    prev.onclick = () => step(-1);
    next.onclick = () => step(1);
    select.onchange = () => onPick(entry.slides[select.selectedIndex - 1] ?? entry);
    dialog.addEventListener("keydown", event => {
      if (row.hidden || event.target === select || event.target.tagName === "VIDEO" || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    });
    let touch;
    screen.addEventListener("touchstart", event => {
      touch = !row.hidden && event.target.tagName !== "VIDEO" && event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    screen.addEventListener("touchend", event => {
      if (!touch) return;
      const dx = event.changedTouches[0].clientX - touch.clientX, dy = event.changedTouches[0].clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
    });
    function show(game) {
      const collection = parent(game);
      row.hidden = !collection.slides;
      dialog.classList.toggle("with-slides", !row.hidden);
      if (row.hidden) return;
      if (entry !== collection) {
        entry = collection;
        select.replaceChildren(new Option("All " + entry.slides.length + " games", entry.id),
          ...entry.slides.map(g => new Option(g.title, g.id)));
      }
      select.value = game.id;
      const total = entry.slides.length;
      count.textContent = select.selectedIndex ? select.selectedIndex + " / " + total : "Collection";
    }
    return { show, step };
  }
  return { parents, parent, normalize, match, picker };
})();
