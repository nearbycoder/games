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

  const members = entry => entry.slides ?? entry.directory;
  const total = globalThis.arcadeGames.reduce((n, g) => n + (members(g)?.length ?? 1), 0);
  const source = g => "https://github.com/nearbycoder/" + g.repo + (g.source ? "/tree/main/" + g.source : "");
  const details = new Map();
  function contains(game, words) {
    if (!details.has(game)) {
      details.set(game, normalize([game.id, game.title, game.room, game.genre, game.description, game.tags].join(" ")));
    }
    return words.every(word => details.get(game).includes(word));
  }

  function directoryResults(entry, query, genre) {
    const terms = query.split(" ");
    const hits = members(entry).filter(g => (!genre || g.genre === genre) && contains(g, terms));
    // Prefer Cloud Hop to Cloud Hopper Jet. Two rooms have a Pearl Diver.
    const exact = hits.filter(g => normalize(g.title) === query || (g.id && normalize(g.id) === query));
    const choice = exact.length === 1 ? exact[0] : hits.length === 1 ? hits[0] : null;
    return { hits, choice };
  }

  // Keep the query when opening the directory from a shelf or map search.
  // Words such as the collection name should not narrow the list inside.
  function directoryQuery(entry, words, text) {
    if (entry.slides) {
      const query = words.join(" ");
      const prefix = normalize(entry.title) + " ";
      // A member can itself be called "Blood XR Playground".
      for (const name of [query, query.startsWith(prefix) ? query.slice(prefix.length) : ""]) {
        if (name && entry.slides.some(g => normalize(g.title) === name || normalize(g.id) === name)) return name;
      }
      if (query === normalize(entry.title) || query === normalize(entry.id)) return "";
      const shared = normalize([entry.title, entry.id, entry.tags, entry.repo].join(" "));
      // The synopsis often mentions more than one title. Do not use a word
      // from one game's name to qualify a different game in the same set.
      const terms = words.filter(word => !shared.includes(word) &&
        (!text.includes(word) || entry.slides.some(g => contains(g, [word]))));
      return entry.slides.some(g => contains(g, terms)) ? terms.join(" ") : null;
    }
    if (words.every(word => text.includes(word))) return "";
    const title = normalize(entry.title).split(" ");
    const terms = words.filter(word => !title.includes(word));
    if (members(entry).some(g => contains(g, terms))) return terms.join(" ");
    const rest = words.filter(word => !text.includes(word));
    return members(entry).some(g => contains(g, rest)) ? rest.join(" ") : null;
  }

  // Never require two different games to satisfy one search. Terms shared by
  // the whole collection (e.g. "Blood Web Games") can be combined with a title.
  function match(entry, words, text, genre) {
    if (genre && !entry.slides && genre !== entry.genre) return null;
    if (!members(entry)) return words.every(word => text.includes(word)) ? entry : null;
    const query = directoryQuery(entry, words, text);
    if (query === null) return null;
    if (!query && !(entry.slides && genre)) return entry;
    const { hits, choice } = directoryResults(entry, query, entry.slides && genre);
    if (!hits.length) return null;
    return destinations.get(choice) ?? choice ?? entry;
  }

  // Blanket Fort shares a thumbnail sheet. Games with individual previews
  // have a details button beside their direct Play link.
  function directory(screen, onPick, onPlay) {
    const panel = document.createElement("div");
    panel.className = "game-directory";
    panel.hidden = true;
    panel.innerHTML = `
      <div class="directory-search">
        <input type="search" aria-label="Find a game or room" placeholder="Find a game or room" autocomplete="off">
        <span role="status"></span>
      </div>
      <ul aria-label="Games"></ul>
      <p hidden>No games found. Try another search.</p>`;
    screen.append(panel);
    const input = panel.querySelector("input"), count = panel.querySelector("span");
    const list = panel.querySelector("ul"), empty = panel.querySelector("p");
    const root = onPlay ? "../" : "";
    // Only fetch a clip after someone rests on a thumbnail. Keep one player
    // for the whole list and leave the image in place if autoplay is blocked.
    const clip = document.createElement("video");
    clip.muted = clip.playsInline = true;
    clip.setAttribute("aria-hidden", "true");
    let timer;
    function cancelClip() {
      clearTimeout(timer);
      if (!clip.isConnected) return;
      clip.remove();
      clip.removeAttribute("src");
      clip.load();
    }
    function peek(button, url) {
      cancelClip();
      if (navigator.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      timer = setTimeout(() => {
        if (panel.hidden || !button.offsetWidth) return;
        clip.src = root + url;
        button.append(clip);
        clip.play().catch(() => {});
      }, 350);
    }
    screen.closest("dialog").addEventListener("close", cancelClip);
    let current, items, select, first, single;
    function filter() {
      cancelClip();
      const { hits, choice } = directoryResults(current, normalize(input.value));
      const visible = new Set(hits), total = hits.length;
      for (const [game, item] of items) item.hidden = !visible.has(game);
      first = items.get(choice ?? hits[0]);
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
      if (event.key === "Enter" && single) first.querySelector("a").click();
      else first.firstElementChild.focus();
    });
    function show(entry, query, onSelect) {
      panel.hidden = false;
      select = onSelect;
      if (current !== entry) {
        current = entry;
        const games = members(entry), rows = Math.ceil(games.length / 10);
        const hint = entry.slides ? "Find a game or genre" : "Find a game or room";
        input.placeholder = hint;
        input.setAttribute("aria-label", hint);
        items = new Map(games.map((game, i) => {
          const item = document.createElement("li"), link = document.createElement("a");
          const label = document.createElement("span");
          const room = document.createElement("small");
          label.textContent = game.title;
          room.textContent = game.room ?? game.genre;
          label.append(room);
          if (entry.slides) {
            const image = new Image(), info = document.createElement("button");
            image.alt = "";
            image.loading = "lazy";
            image.src = root + "assets/covers/" + game.id + ".webp";
            info.type = "button";
            info.append(image, label);
            info.title = "See " + game.title;
            info.onclick = () => onPick(game);
            const url = entry.galleries ? "world/media/loops/" + game.id + ".mp4" : game.preview;
            info.onpointerenter = event => { if (event.pointerType === "mouse") peek(info, url); };
            info.onfocus = () => { if (info.matches(":focus-visible")) peek(info, url); };
            info.onpointerleave = info.onblur = cancelClip;
            item.className = "directory-slide";
            item.append(info);
            link.title = "Play " + game.title;
            link.setAttribute("aria-label", link.title);
          } else {
            const image = document.createElement("i");
            image.style.backgroundSize = "1000% " + rows * 100 + "%";
            image.style.backgroundPosition = (i % 10) * 100 / 9 + "% " + Math.floor(i / 10) * 100 / Math.max(1, rows - 1) + "%";
            link.append(image, label);
          }
          link.href = game.play;
          if (onPlay) link.onclick = event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onPlay(entry, game);
          };
          item.append(link);
          return [game, item];
        }));
        list.replaceChildren(...items.values());
      }
      input.value = query ?? "";
      filter();
    }
    return { show, hide: () => { cancelClip(); panel.hidden = true; }, input };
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
      if (row.hidden || event.target.matches("select, input, video, audio") || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    });
    let touch;
    screen.addEventListener("touchstart", event => {
      touch = !row.hidden && !event.target.closest("video, .game-directory") && event.touches.length === 1 ? event.touches[0] : null;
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
      dialog.classList.toggle("with-directory", Boolean(members(game)));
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
    return { show, step, select };
  }
  return { parents, parent, members, total, source, normalize, match, picker, directoryQuery, directoryResults, directory };
})();
