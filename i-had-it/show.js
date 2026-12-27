// The covers are ordinary Play links until the interactive programme is ready.
(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const all = (sel) => [...document.querySelectorAll(sel)];
  const picks = all(".pick");
  const lineup = globalThis.gameNightLineup;
  if (!Array.isArray(lineup)) return;
  if (picks.length !== lineup.length || !picks.every((el, i) => el.dataset.id === lineup[i].id)) return;

  const two = (n) => String(n).padStart(2, "0");
  const duration = (n) => Math.floor(n / 60) + ":" + two(n % 60);
  const currentHash = () => lineup.findIndex((game) => game.id === location.hash.slice(1));
  const key = "nearbyArcade.ihadit.wins.v1";
  const win = get("won");
  const stampRow = document.querySelector(".stamps");
  const dlg = get("theater");
  const movie = dlg.querySelector("video");
  const name = get("name");
  const still = get("still");
  const stamps = lineup.map(() => stampRow.appendChild(document.createElement("i")));
  const byId = new Set(lineup.map((g) => g.id));
  let wins = new Set();
  let index = 0;
  let bag = [];
  let queued = false;
  let generation = 0;
  let captionsOn = true;
  let previousTrack = null;
  let stillTimer;
  let requestTimer;

  function privateSession() {
    get("save-state").textContent = "Kept until you leave this page.";
  }

  function parseWins(value) {
    const items = JSON.parse(value || "[]");
    return new Set(Array.isArray(items) ? items.filter((id) => byId.has(id)) : []);
  }

  try {
    wins = parseWins(localStorage.getItem(key));
  } catch {
    privateSession();
  }

  function score() {
    const current = lineup[index];
    const won = wins.has(current.id);
    get("win-label").textContent = won ? "Cleared" : "Mark clear";
    win.setAttribute("aria-pressed", String(won));
    win.setAttribute(
      "aria-label",
      (won ? "Cleared, reopen the challenge for " : "Mark clear for ") + current.title,
    );
    get("count").textContent =
      wins.size === lineup.length ? "All eight cleared!" : wins.size + " / 8 cleared";
    for (const [i, g] of lineup.entries()) {
      const cleared = wins.has(g.id);
      stamps[i].classList.toggle("cleared", cleared);
      picks[i].classList.toggle("cleared", cleared);
      picks[i].setAttribute("aria-label", g.title + (cleared ? ", challenge cleared" : ""));
    }
  }

  win.addEventListener("click", () => {
    const id = lineup[index].id;
    if (wins.has(id)) wins.delete(id);
    else wins.add(id);
    score();
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(wins)));
    } catch {
      privateSession();
    }
  });
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) {
      try {
        wins = parseWins(e.newValue);
        score();
      } catch {}
    }
  });

  function togglePanel(id, btn, visible, label) {
    get(id).hidden = !visible;
    get(btn).setAttribute("aria-expanded", String(visible));
    if (label) get(btn).textContent = label;
  }

  get("ticket").addEventListener("click", () => togglePanel("clue", "ticket", get("clue").hidden));
  get("hint").addEventListener("click", () => {
    const visible = get("tip").hidden;
    togglePanel("tip", "hint", visible, visible ? "Hide tip" : "Get a tip");
  });

  function artwork(detail) {
    clearTimeout(stillTimer);
    const cover = picks[index].querySelector("img").src;
    const game = lineup[index];
    if (still.src !== game.poster) still.src = cover;
    // Reuse the shelf image for immediate selections. Keep the full-size
    // illustrations off the network during the playlist.
    if (!detail || dlg.open || navigator.connection?.saveData || still.src === game.poster) return;
    stillTimer = setTimeout(() => {
      if (game === lineup[index] && !dlg.open) still.src = game.poster;
    }, 650);
  }

  function choose(n, { reveal = false, bookmark = true, detail = true } = {}) {
    index = (n + lineup.length) % lineup.length;
    const game = lineup[index];
    if (bookmark) {
      try {
        history.replaceState(null, "", "#" + game.id);
      } catch {}
    }
    document.documentElement.style.setProperty("--ink", game.ink);
    for (const [i, button] of picks.entries()) {
      if (i === index) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
    still.alt = game.alt;
    artwork(detail);
    name.textContent = game.title;
    get("hook").textContent = game.hook;
    get("rule").textContent = game.challenge;
    get("tip").textContent = game.tip;
    get("clue").querySelector("span").textContent = game.secret;
    get("duration").textContent = duration(game.seconds);
    for (const [id, url] of Object.entries({
      play: game.play,
      home: game.site,
      hunt: game.site,
      post: game.notes,
      repo: game.source,
    }))
      get(id).href = url;
    get("play").setAttribute("aria-label", "Play game — " + game.title + " (new tab)");
    get("watch").setAttribute(
      "aria-label",
      "Watch trailer for " + game.title + ", " + game.seconds + " seconds",
    );
    togglePanel("tip", "hint", false, "Get a tip");
    score();
    if (
      reveal &&
      (matchMedia("(max-width: 860px)").matches || get("feature").getBoundingClientRect().top < 0)
    ) {
      get("feature").focus({ preventScroll: true });
      get("feature").scrollIntoView({ block: "start" });
    }
  }

  still.addEventListener("error", () => {
    const cover = picks[index].querySelector("img").src;
    if (still.src !== cover) still.src = cover;
  });

  for (const [i, a] of picks.entries()) {
    a.href = "#" + lineup[i].id;
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.shiftKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      choose(i, { reveal: true });
    });
    a.addEventListener("keydown", (e) => {
      if (e.metaKey || e.shiftKey || e.ctrlKey || e.altKey) return;
      const cols = Math.max(1, Math.round(a.closest("ol").offsetWidth / a.offsetWidth));
      const move = {
        ArrowRight: i + 1,
        ArrowLeft: i - 1,
        ArrowDown: i + cols,
        ArrowUp: i - cols,
        Home: 0,
        End: picks.length - 1,
      };
      if (!Object.hasOwn(move, e.key)) return;
      e.preventDefault();
      choose(move[e.key]);
      picks[index].focus();
    });
  }
  get("draw").addEventListener("click", () => {
    // Draw without replacement. A manual selection also leaves the current game out.
    bag = bag.filter((i) => i !== index);
    if (!bag.length) bag = picks.map((_, i) => i).filter((i) => i !== index);
    choose(bag.splice(Math.floor(Math.random() * bag.length), 1)[0], { reveal: true });
  });
  window.addEventListener("hashchange", () => {
    if (location.hash && currentHash() < 0) return;
    if (dlg.open) dlg.close();
    choose(Math.max(0, currentHash()), { bookmark: false });
  });

  function unload() {
    generation++;
    clearTimeout(requestTimer);
    if (previousTrack?.readyState === 2 && !movie.onplaying) {
      captionsOn = [...movie.textTracks].some((t) => t.mode === "showing");
    }
    movie.onplaying = movie.onended = movie.onerror = movie.onloadedmetadata = null;
    previousTrack = null;
    movie.pause();
    movie.removeAttribute("src");
    movie.removeAttribute("poster");
    movie.replaceChildren();
    movie.load();
  }

  function show(n, playlist, original = false) {
    unload();
    const token = generation;
    queued = playlist;
    choose(n, { detail: false });
    const game = lineup[index];
    const before = get("next-label");
    before.textContent = index === lineup.length - 1 ? "First" : "Next";
    get("message").hidden = true;
    get("position").textContent = two(index + 1) + " / " + two(lineup.length);
    get("now").textContent = game.title;
    get("movie-play").href = game.play;
    get("movie-play").setAttribute("aria-label", "Play " + game.title + " (new tab)");
    get("original").href = game.master;
    get("captions").href = game.cc;
    get("next").setAttribute(
      "aria-label",
      "Next trailer — " + lineup[(index + 1) % lineup.length].title,
    );
    movie.setAttribute("aria-label", game.title + " gameplay trailer");
    if (!dlg.open) dlg.showModal();
    const track = document.createElement("track");
    Object.assign(track, {
      src: game.cc,
      label: "English",
      srclang: "en",
      kind: "captions",
      default: captionsOn,
    });
    previousTrack = track;
    movie.append(track);
    movie.poster = still.src;
    movie.src = original ? game.master : game.video;
    track.track.mode = captionsOn ? "showing" : "hidden";
    movie.onplaying = () => {
      // WebKit may inject a forced track on metadata. Set this once, then
      // leave CC changes to the viewer, including across pauses and seeks.
      movie.onplaying = null;
      if (token !== generation || !track.isConnected) return;
      for (const t of movie.textTracks) {
        if (t !== track.track && t.mode === "showing") t.mode = "disabled";
      }
      track.track.mode = captionsOn ? "showing" : "disabled";
      get("message").hidden = true;
    };
    const explain = (text) => {
      if (token !== generation || !dlg.open) return;
      get("message").textContent = text;
      get("message").hidden = false;
    };
    // A cold edge can accept the stream request and return no metadata. Try
    // the independent original file once. Never interrupt a playing movie.
    function retry() {
      if (token !== generation || !dlg.open) return;
      if (original || game.video === game.master) {
        explain("The trailer is taking too long. Try Full MP4 or skip to the next game.");
        return;
      }
      show(index, queued, true);
    }
    if (original) explain("Trying the original film…");
    movie.onloadedmetadata = () => clearTimeout(requestTimer);
    requestTimer = setTimeout(() => {
      if (movie.readyState === 0 && !movie.paused) retry();
    }, 8500);
    movie.onerror = () => {
      if (!movie.error) return;
      if (movie.currentTime > 0 || original) {
        clearTimeout(requestTimer);
        explain("The stream stopped. Try Full MP4 or skip to the next game.");
      } else retry();
    };
    movie.onended = () => {
      if (token !== generation || !dlg.open || !queued) return;
      if (index < lineup.length - 1) show(index + 1, true);
      else {
        queued = false;
        explain("That’s all eight. Pick your first challenge.");
      }
    };
    movie.play().catch((error) => {
      if (error.name === "NotAllowedError") explain("Press play on the video to start this trailer.");
    });
  }

  get("watch").addEventListener("click", () => show(index, false));
  get("all").addEventListener("click", () => show(0, true));
  get("next").addEventListener("click", () => show(index + 1, queued));
  get("previous").addEventListener("click", () => show(index - 1, queued));
  get("close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => {
    if (e.target !== dlg) return;
    const b = dlg.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dlg.close();
  });
  dlg.addEventListener("close", () => {
    if (dlg.open) return;
    unload();
    artwork(true);
  });
  window.addEventListener("pagehide", () => {
    if (dlg.open) {
      dlg.close();
      unload();
    }
  });

  choose(Math.max(0, currentHash()), { bookmark: false });
  document.documentElement.classList.add("ready");
})();
