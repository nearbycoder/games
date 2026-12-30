"use strict";

// Shared doors are one entry on both the shelf and the map. A named game still
// has its own URL, preview and source, and can be found by its old ID.
globalThis.arcadeSlides = (() => {
  const parents = new Map();
  // A directory game shares its collection's film, artwork and source.
  // Keep a stable target so typing in the search field doesn't rebuild its card.
  const destinations = new Map();
  for (const entry of globalThis.arcadeGames) {
    for (const item of entry.directory || []) {
      destinations.set(item, { ...entry, ...item, collection: entry });
    }
    for (const game of entry.slides || []) {
      parents.set(game.id, entry);
      game.repo = entry.repo;
      game.article = entry.article;
    }
  }
  const parent = game => game.collection ?? parents.get(game.id) ?? game;
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

  function contains(game, words) {
    const name = normalize(game.title + " " + game.room);
    return words.every(word => name.includes(word));
  }

  function directoryResults(entry, query) {
    const terms = query.split(" ");
    const hits = entry.directory.filter(g => contains(g, terms));
    // Prefer Cloud Hop to Cloud Hopper Jet. Two rooms have a Pearl Diver.
    const exact = hits.filter(g => normalize(g.title) === query);
    const choice = exact.length === 1 ? exact[0] : hits.length === 1 ? hits[0] : null;
    return { hits, choice };
  }

  // Keep the query when opening the directory from a shelf or map search.
  // Words such as the collection name should not narrow the list inside.
  function directoryQuery(entry, words, text) {
    if (words.every(word => text.includes(word))) return "";
    const title = normalize(entry.title).split(" ");
    const terms = words.filter(word => !title.includes(word));
    if (entry.directory.some(g => contains(g, terms))) return terms.join(" ");
    const rest = words.filter(word => !text.includes(word));
    return entry.directory.some(g => contains(g, rest)) ? rest.join(" ") : null;
  }

  // Never require two different games to satisfy one search. Terms shared by
  // the whole collection (e.g. "Blood Web Games") can be combined with a title.
  function match(entry, words, text) {
    if (entry.directory) {
      const query = directoryQuery(entry, words, text);
      if (!query) return query === null ? null : entry;
      const { choice } = directoryResults(entry, query);
      return destinations.get(choice) ?? entry;
    }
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

  // One thumbnail sheet, in directory order, shared by the shelf and theatre.
  function directory(screen, onPlay) {
    const panel = document.createElement("div");
    panel.className = "game-directory";
    panel.hidden = true;
    panel.innerHTML = `
      <div class="directory-search">
        <input type="search" aria-label="Find a game or room" placeholder="Find a game or room" autocomplete="off">
        <span role="status"></span>
      </div>
      <ul aria-label="Games"></ul>
      <p hidden>No games found. Try another name or room.</p>`;
    screen.append(panel);
    const input = panel.querySelector("input"), count = panel.querySelector("span");
    const list = panel.querySelector("ul"), empty = panel.querySelector("p");
    let current, items, select, first, single;
    function filter() {
      const { hits, choice } = directoryResults(current, normalize(input.value));
      const visible = new Set(hits), total = hits.length;
      for (const [game, item] of items) item.hidden = !visible.has(game);
      first = items.get(choice ?? hits[0])?.firstElementChild;
      single = Boolean(choice);
      count.textContent = total + (total === 1 ? " game" : " games");
      empty.hidden = total > 0;
      list.hidden = !total;
      list.scrollTop = 0;
      select(choice ?? current);
    }
    input.addEventListener("input", filter);
    input.addEventListener("keydown", event => {
      if (event.isComposing || !first || (event.key !== "Enter" && event.key !== "ArrowDown")) return;
      event.preventDefault();
      if (event.key === "Enter" && single) first.click();
      else first.focus();
    });
    function show(entry, query, onSelect) {
      panel.hidden = false;
      select = onSelect;
      if (current !== entry) {
        current = entry;
        const rows = Math.ceil(entry.directory.length / 10);
        items = new Map(entry.directory.map((game, i) => {
          const item = document.createElement("li"), link = document.createElement("a");
          const image = document.createElement("i"), label = document.createElement("span");
          const room = document.createElement("small");
          image.style.backgroundSize = "1000% " + rows * 100 + "%";
          image.style.backgroundPosition = (i % 10) * 100 / 9 + "% " + Math.floor(i / 10) * 100 / Math.max(1, rows - 1) + "%";
          label.textContent = game.title;
          room.textContent = game.room;
          link.href = game.play;
          if (onPlay) link.onclick = event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onPlay(entry, game);
          };
          label.append(room);
          link.append(image, label);
          item.append(link);
          return [game, item];
        }));
        list.replaceChildren(...items.values());
      }
      input.value = query ?? "";
      filter();
    }
    return { show, hide: () => { panel.hidden = true; }, input };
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
      dialog.classList.toggle("with-directory", Boolean(collection.directory));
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
  return { parents, parent, normalize, match, picker, directoryQuery, directory };
})();
