"use strict";

(() => {
  const games = globalThis.arcadeGames;
  const slides = globalThis.arcadeSlides;
  const $ = (selector, root = document) => root.querySelector(selector);
  const panel = $("#filter-panel");
  const genres = [...new Set(games.flatMap(game => (game.slides ?? [game]).map(g => g.genre)))].sort();
  const filters = [
    createGameFilter("genre", "Genre", [
      ["", "All genres"], ...genres.map(genre => [genre, genre])
    ], render),
    createGameFilter("collection", "Collection", [
      ["", "All collections"], ["android", "Android"], ["vr", "VR / XR"], ["blood", "Blood lang"], ["pages", "GitHub Pages"],
      ["blanket-fort", "Blanket Fort Arcade"], ["blood-web-games", "Blood Web Games"],
      ["blood-xr", "Blood XR"], ["toybox", "Toybox Games"],
      ["ferravex", "Ferravex"], ["slick", "Slick"], ["other", "Other sites"]
    ], render),
    createGameFilter("media", "Video", [
      ["", "Any game"], ["trailer", "With trailers"], ["preview", "With previews"], ["video", "With any video"]
    ], render),
    createGameFilter("sort", "Sort by", [
      ["", "Featured"], ["newest", "Newest repos"], ["title", "Title A–Z"], ["reverse", "Title Z–A"]
    ], render)
  ];
  $("#reset-filters").before(...filters.map(filter => filter.element));
  const search = $("#search");
  const library = $("#library");
  const grid = $("#games");
  const viewer = $("#viewer");
  const template = $("#game-template");
  const sortTitle = new Intl.Collator("en", { numeric: true });
  const savedKey = "nearby-arcade.favorites";
  const audioKey = "nearby-arcade.sounds";
  const art = game => "assets/covers/" + game.id + ".webp";
  const fullTitle = game => game.subtitle ? game.title + ": " + game.subtitle : game.title;
  const videoLabel = game => game.trailer ? "Trailer" : "Preview";

  // Browsers can block storage. The current visit still works in memory.
  function stored(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Persistence is optional.
    }
  }

  function readFavorites() {
    const list = stored(savedKey, []);
    if (!Array.isArray(list)) return new Set();
    const ids = new Set(games.map(game => game.id));
    // Several old hearts can now belong to the same card.
    const current = list.map(id => id === "meeting-dodger" ? "josh-cartoons" : slides.parents.get(id)?.id ?? id);
    return new Set(current.filter(id => ids.has(id)));
  }

  let favorites = readFavorites();
  let onlyFavorites = false;
  let matching = [];
  let sounds = stored(audioKey, false) === true;
  let context;
  const soundButton = $(".audio-toggle");
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) soundButton.hidden = true;

  function updateSound() {
    soundButton.setAttribute("aria-pressed", sounds);
    $("use", soundButton).setAttribute("href", sounds ? "#i-sound" : "#i-muted");
    $("span", soundButton).textContent = sounds ? "Sound on" : "Sound off";
    soundButton.title = sounds ? "Turn off sound effects" : "Turn on sound effects";
  }

  function chime(notes) {
    if (!Audio || !sounds) return;
    try {
      context ??= new Audio();
      if (context.state === "suspended") context.resume().catch(() => {});
      notes.forEach((hz, i) => {
        const start = context.currentTime + .055 * i;
        const wave = context.createOscillator();
        const gain = context.createGain();
        wave.type = "square";
        wave.frequency.value = hz;
        gain.gain.setValueAtTime(.026, start);
        gain.gain.exponentialRampToValueAtTime(.0001, start + .1);
        wave.connect(gain).connect(context.destination);
        wave.start(start);
        wave.stop(start + .11);
      });
    } catch {
      sounds = false;
      updateSound();
    }
  }

  soundButton.addEventListener("click", () => {
    sounds = !sounds;
    chime([523, 659, 784, 1047]);
    save(audioKey, sounds);
    updateSound();
  });

  function label(element, text) {
    element.setAttribute("aria-label", text);
    element.title = text;
  }

  function updateHeart(heart, game) {
    const pressed = favorites.has(game.id);
    heart.setAttribute("aria-pressed", pressed);
    label(heart, pressed ? "Remove " + game.title + " from favorites" : "Add " + game.title + " to favorites");
    $("use", heart).setAttribute("href", pressed ? "#i-loved" : "#i-heart");
  }

  function updateCount() {
    $("#fav-count").textContent = favorites.size;
    $("#fav-count").hidden = favorites.size === 0;
    $("#favorites use").setAttribute("href", onlyFavorites ? "#i-loved" : "#i-heart");
  }

  function toggleFavorite(game, heart) {
    const remove = favorites.has(game.id);
    if (remove) favorites.delete(game.id);
    else favorites.add(game.id);
    save(savedKey, [...favorites]);
    chime(remove ? [523, 392] : [659, 988, 1319]);
    updateHeart(heart, game);
    updateCount();
    if (onlyFavorites) {
      const position = matching.indexOf(game);
      render();
      const next = grid.children[Math.min(position, matching.length - 1)];
      (next ? $(".heart", next) : $("#favorites")).focus({ preventScroll: Boolean(next) });
    }
    $("#status").textContent = game.title + (remove ? " removed from favorites." : " saved to favorites.");
  }

  function setPlayLink(link, game) {
    link.href = game.play;
    $("span", link).textContent = game.demo ? "Play demo" : "Play";
    link.setAttribute("aria-label", (game.demo ? "Play demo of " : "Play ") + game.title);
  }

  function apkLink(game) {
    const link = $("#apk-template").content.firstElementChild.cloneNode(true);
    link.href = game.apk;
    label(link, "Download " + game.title + " for Android");
    return link;
  }

  function buildCard(game, index) {
    const entry = slides.parent(game);
    const card = template.content.firstElementChild.cloneNode(true);
    card.dataset.genre = entry.genre;
    card.id = "game-" + entry.id;
    const image = $("img", card);
    if (index < 3) image.loading = "eager";
    image.src = art(game);
    $("h2 a", card).textContent = entry.title;
    $("h2 a", card).href = game.play;
    $(".box-art", card).href = game.play;
    const collection = entry.slides || entry.directory;
    $(".genre", card).textContent = collection ? collection.length + " games" : game.genre;
    $(".synopsis", card).textContent = game.description;
    if (game !== entry) {
      const name = document.createElement("strong");
      name.textContent = game.title + " · ";
      $(".synopsis", card).prepend(name);
    }

    setPlayLink($(".play", card), game);
    const watch = $(".watch", card);
    if (game.trailer || game.preview) {
      $("span", watch).textContent = videoLabel(game);
      watch.setAttribute("aria-label", "Watch " + (entry.directory ? entry.title : game.title) + " " + videoLabel(game).toLowerCase());
      watch.addEventListener("click", () => openViewer(game, true));
    } else {
      watch.remove();
    }
    const info = $(".info", card);
    if (entry.directory || game.slides) {
      info.textContent = "Games";
      info.classList.add("browse-games");
      label(info, "Browse " + collection.length + " games in " + entry.title);
    } else label(info, "About " + game.title);
    info.addEventListener("click", () => openViewer(game, false));
    const heart = $(".heart", card);
    if (game.apk) heart.before(apkLink(game));
    if (game.vr) heart.before($("#vr-template").content.firstElementChild.cloneNode(true));
    updateHeart(heart, entry);
    heart.addEventListener("click", () => toggleFavorite(entry, heart));
    return card;
  }

  const { normalize } = slides;
  const searchText = new Map(games.map(game => [game, normalize([
    fullTitle(game), game.genre, game.tags, game.description, game.repo, game.id,
    game.apk ? "Android APKs" : "", game.vr ? "VR XR WebXR virtual reality headset Meta Quest" : "",
    game.blood ? "Blood lang language" : ""
  ].join(" "))]));
  const cards = new Map(games.map((game, index) => [game, buildCard(game, index)]));
  const cardTargets = new Map();
  // Blanket Fort and Blood XR use custom domains for their GitHub Pages builds.
  const pages = game => game.play.startsWith("https://nearbycoder.github.io/") ||
    game.play.startsWith("https://blanketfort.online/") || game.play.startsWith("https://bloodxr.com/");
  const collections = {
    android: game => Boolean(game.apk),
    vr: game => Boolean(game.vr),
    blood: game => Boolean(game.blood),
    pages,
    "blanket-fort": game => game.repo === "blanket-fort",
    "blood-web-games": game => game.repo === "blood-web-games",
    "blood-xr": game => game.repo === "blood-xr",
    toybox: game => game.repo === "toybox-games",
    ferravex: game => game.repo === "ferravex",
    slick: game => game.repo === "slick",
    other: game => !pages(game) && game.repo !== "ferravex"
  };

  // Each game in a series starts its tags with the series name.
  const seriesPages = [
    { tag: "Numbers Go Up incremental ", href: "https://nearbycoder.github.io/numbers-go-up/", text: "Numbers Go Up. Explore all eight games and their downloads →" },
    { tag: "Blood Web Games ", href: "https://www.nearbycoder.com/games/blood-web-games/#project-demos-heading", text: "Blood Web Games. Watch 18 games in 35 seconds (cartoon blood) →" },
    { tag: "I Had It rage ", href: "i-had-it/", text: "I Had It. Challenges, trailers and stream kit →" },
    { tag: "One More Upgrade incremental ", href: "one-more-upgrade/", text: "One More Upgrade. Trailer playlist, 726 upgrades and printable cards →" },
    { tag: "Eight Ways Home ", href: "eight-ways-home/", text: "Eight Ways Home. Explore the map, collect stamps and watch the films →" }
  ];

  function matches(game, words, genre, collection, media) {
    if (onlyFavorites && !favorites.has(game.id)) return false;
    if (collection && !collections[collection](game)) return false;
    if (media === "video" && !(game.trailer || game.preview)) return false;
    if (media === "trailer" && !game.trailer) return false;
    if (media === "preview" && !game.preview) return false;
    const target = slides.match(game, words, searchText.get(game), genre);
    if (target && target !== (cardTargets.get(game) ?? game)) {
      cardTargets.set(game, target);
      cards.set(game, buildCard(target, 0));
    }
    return Boolean(target);
  }

  // WebKit limits rapid history changes. Filter each keystroke immediately,
  // but coalesce bursts of typing into one update to the shareable URL.
  let urlTimer, lastChange = -Infinity;
  function syncLocation() {
    clearTimeout(urlTimer);
    const wait = lastChange + 140 - performance.now();
    if (wait > 0) {
      urlTimer = setTimeout(syncLocation, wait);
      return;
    }
    const url = new URL(location.href);
    if (url.protocol === "file:") return;
    for (const [key, value] of [
      ["q", search.value.trim()], ["favorites", onlyFavorites ? "1" : ""],
      ...filters.map(filter => [filter.id, filter.value])
    ]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) {
      history.replaceState(null, "", url);
      lastChange = performance.now();
    }
  }

  function refinements(countText) {
    const selected = filters.filter(filter => filter.value);
    const count = $("#filter-count");
    count.textContent = selected.length;
    count.hidden = !selected.length;
    $("#filters").classList.toggle("active", selected.length > 0);
    const row = $("#refinements");
    row.hidden = !(selected.length || search.value.trim());
    const caption = document.createElement("span");
    caption.textContent = countText;
    row.replaceChildren(caption);
    for (const filter of selected) {
      const clear = document.createElement("button");
      const choice = filter.text;
      clear.type = "button";
      clear.append(choice, $(".close .icon", viewer).cloneNode(true));
      clear.setAttribute("aria-label", "Remove " + choice);
      clear.addEventListener("click", () => {
        filter.value = "";
        render();
        $("#filters").focus({ preventScroll: true });
      });
      row.append(clear);
    }
    // Point to a series page when its complete set, and nothing else, is showing.
    for (const { tag, href, text } of seriesPages) {
      const inSeries = game => game.tags?.startsWith(tag);
      if (!matching.length || !matching.every(inSeries) || matching.length !== games.filter(inSeries).length) continue;
      const series = document.createElement("a");
      series.className = "series-link";
      series.href = href;
      series.textContent = text;
      row.append(series);
    }
  }

  function render() {
    const words = normalize(search.value).split(" ");
    const [genre, collection, media, sort] = filters.map(filter => filter.value);
    matching = games.filter(game => matches(game, words, genre, collection, media));
    switch (sort) {
      case "newest": matching.sort((a, b) => b.created.localeCompare(a.created)); break;
      case "title": matching.sort((a, b) => sortTitle.compare(a.title, b.title)); break;
      case "reverse": matching.sort((a, b) => sortTitle.compare(b.title, a.title)); break;
    }
    grid.replaceChildren(...matching.map(game => cards.get(game)));
    const sets = matching.filter(g => slides.members(g) && (cardTargets.get(g) ?? g) === g).length;
    const singles = matching.length - sets;
    const countText = [
      singles || !sets ? singles + (singles === 1 ? " game" : " games") : "",
      sets ? sets + (sets === 1 ? " collection" : " collections") : ""
    ].filter(Boolean).join(" and ");
    $("#status").textContent = countText;
    $("#random").disabled = !matching.length;
    $("#all").setAttribute("aria-pressed", !onlyFavorites);
    $("#favorites").setAttribute("aria-pressed", onlyFavorites);
    $("#empty").hidden = matching.length > 0;
    if (!matching.length) {
      const noFavorites = onlyFavorites && !favorites.size;
      $("#empty h2").textContent = noFavorites ? "No favorites yet" : "No games found";
      $("#empty p").textContent = noFavorites
        ? "Use the heart on a game to save it on this device."
        : "Try another name or clear the filters.";
    }
    updateCount();
    refinements(countText);
    syncLocation();
  }

  function bringLibraryIntoView() {
    if (library.getBoundingClientRect().top < 0) {
      window.scrollTo({ top: window.scrollY + library.getBoundingClientRect().top, behavior: "instant" });
    }
  }

  function showPanel(open) {
    if (!open) filters.forEach(filter => filter.close());
    panel.hidden = !open;
    $("#filters").setAttribute("aria-expanded", open);
    bringLibraryIntoView();
  }

  function resetFilters() {
    for (const filter of filters) filter.value = "";
    render();
  }

  function switchShelf(favoritesOnly) {
    onlyFavorites = favoritesOnly;
    bringLibraryIntoView();
    render();
    chime([523, 784]);
  }

  $("#filters").addEventListener("click", () => {
    showPanel(panel.hidden);
    chime([660]);
  });
  $("#all").addEventListener("click", () => switchShelf(false));
  $("#favorites").addEventListener("click", () => switchShelf(true));
  $("#reset-filters").addEventListener("click", resetFilters);
  $(".vr-key").addEventListener("click", event => {
    // Leave modified clicks to the browser, so the shelf can open in a new tab.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    search.value = "";
    onlyFavorites = false;
    for (const filter of filters) filter.value = filter.id === "collection" ? "vr" : "";
    render();
    library.focus({ preventScroll: true });
    library.scrollIntoView();
    chime([523, 784]);
  });
  $("#reset").addEventListener("click", () => {
    search.value = "";
    onlyFavorites = false;
    resetFilters();
    $("#all").focus();
  });
  $("#random").addEventListener("click", () => {
    if (!matching.length) return;
    const choices = matching.flatMap(entry => {
      const game = cardTargets.get(entry) ?? entry;
      if (game !== entry || !slides.members(game)) return [game];
      const query = slides.directoryQuery(entry, normalize(search.value).split(" "), searchText.get(entry));
      return slides.directoryResults(entry, query, entry.slides && filters[0].value).hits;
    });
    location.assign(choices[Math.floor(Math.random() * choices.length)].play);
  });
  search.addEventListener("input", () => {
    bringLibraryIntoView();
    render();
  });
  document.addEventListener("keydown", event => {
    if (viewer.open || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "/" && document.activeElement !== search) {
      event.preventDefault();
      search.focus();
      search.select();
    }
    if (event.key === "Escape" && !panel.hidden && document.activeElement !== search) {
      showPanel(false);
      $("#filters").focus();
    }
  });
  const topLink = $(".back-top");
  function toggleTopLink() {
    topLink.hidden = window.scrollY < 950;
  }
  window.addEventListener("scroll", toggleTopLink, { passive: true });

  // Use one native dialog so the browser handles keyboard focus and Escape.
  const video = $("video", viewer);
  const error = $("#video-error");
  const poster = $(".still", viewer);
  const watchButton = $(".watch", viewer);
  const listen = $(".listen", viewer);
  const audio = $("audio", listen);
  const pick = slides.picker(viewer, $(".viewer-body", viewer), $(".viewer-screen", viewer), game => openViewer(game, false));
  const directory = slides.directory($(".viewer-screen", viewer), game => {
    openViewer(game, false);
    pick.select.focus();
  });
  let current;

  // Only one of the video and the sound preview plays at a time.
  audio.addEventListener("play", () => video.pause());
  video.addEventListener("play", () => audio.pause());

  function playVideo() {
    const game = current;
    const source = game.trailer || game.preview;
    const heading = game.title + " · " + videoLabel(game);
    $("#viewer-title").textContent = heading;
    video.setAttribute("aria-label", heading);
    directory.hide();
    watchButton.hidden = !slides.members(game);
    if (slides.members(game)) {
      $("span", watchButton).textContent = "Games";
      $("use", watchButton).setAttribute("href", "#i-search");
    }
    poster.hidden = true;
    video.hidden = false;
    video.poster = art(game);
    $("a", error).href = source;
    if (game.captions) {
      // Only remote tracks need CORS. A local track can caption a CDN video without it.
      if (Object.values(game.captions).some(src => src.startsWith("https://"))) video.crossOrigin = "anonymous";
      for (const [language, src] of Object.entries(game.captions)) {
        const track = document.createElement("track");
        track.kind = "captions";
        track.srclang = language;
        track.label = language === "pt-BR" ? "Português (Brasil)" : "English";
        track.src = src;
        video.append(track);
        if (language === game.defaultCaptions) {
          // WebKit can show an empty "forced" track while captions are still off.
          // Respect an actual language choice and leave later changes to the viewer.
          video.onplaying = () => {
            video.onplaying = null;
            const selected = [...video.textTracks].some(t =>
              (t.kind === "captions" || t.kind === "subtitles") && t.mode === "showing"
            );
            if (!selected) track.track.mode = "showing";
          };
        }
      }
    }
    video.src = source;
    video.play().catch(() => {
      // Native controls remain available when the browser requires a manual start.
    });
  }

  function openViewer(game, startVideo) {
    if (game.directory) game = slides.parent(game);
    // The previous dialog's close event may still be queued on a quick switch.
    const returning = current === game && viewer.open;
    if (current) stopVideo();
    current = game;
    pick.show(game);
    if (slides.members(game)) {
      const terms = slides.directoryQuery(game, normalize(search.value).split(" "), searchText.get(game));
      const query = returning ? directory.input.value : [terms, game.slides && filters[0].value].filter(Boolean).join(" ");
      directory.show(game, query, target => setPlayLink($(".play", viewer), target));
    } else {
      directory.hide();
      setPlayLink($(".play", viewer), game);
    }
    $("#viewer-title").textContent = fullTitle(slides.parent(game));
    $(".summary", viewer).textContent = game.description;
    $(".vr-note", viewer).hidden = !game.vr;
    listen.hidden = !game.sound;
    if (game.sound) {
      audio.src = game.sound.src;
      $("#listen-words").textContent = "“" + game.sound.text + "”";
    }
    $(".apk", viewer)?.remove();
    if (game.apk) watchButton.after(apkLink(game));
    const repo = $(".repo", viewer);
    repo.href = slides.source(game);
    const article = $(".blog-post", viewer);
    article.hidden = !game.article;
    if (game.article) article.href = "https://www.nearbycoder.com" + game.article + "/";
    watchButton.hidden = !(game.trailer || game.preview);
    $("use", watchButton).setAttribute("href", "#i-film");
    $("span", watchButton).textContent = videoLabel(game);
    poster.hidden = startVideo || Boolean(slides.members(game));
    if (!poster.hidden) poster.src = art(game);
    if (!viewer.open) {
      viewer.showModal();
      viewer.scrollTop = 0;
    }
    if (startVideo) playVideo();
    else if (slides.members(game) && matchMedia("(pointer: fine)").matches) directory.input.focus({ preventScroll: true });
  }

  video.addEventListener("error", () => {
    if (!current || !video.hasAttribute("src")) return;
    video.hidden = true;
    error.hidden = false;
  });
  watchButton.addEventListener("click", () => {
    if (slides.members(current) && video.hasAttribute("src")) {
      openViewer(current, false);
      return;
    }
    playVideo();
    video.focus({ preventScroll: true });
  });
  $(".close", viewer).addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });

  function stopVideo() {
    current = null;
    video.onplaying = null;
    video.pause();
    video.removeAttribute("src");
    video.removeAttribute("poster");
    video.removeAttribute("crossorigin");
    video.replaceChildren();
    video.load();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    video.hidden = true;
    error.hidden = true;
    poster.removeAttribute("src");
  }

  viewer.addEventListener("close", () => {
    if (!viewer.open && current) stopVideo();
  });
  window.addEventListener("pagehide", () => {
    if (viewer.open) {
      viewer.close();
      stopVideo();
    }
  });

  function refreshSavedGames() {
    favorites = readFavorites();
    for (const [game, card] of cards) updateHeart($(".heart", card), game);
    if (onlyFavorites) render();
    else updateCount();
  }
  window.addEventListener("storage", event => {
    if (event.key === savedKey || !event.key) refreshSavedGames();
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) refreshSavedGames();
  });

  const params = new URLSearchParams(location.search);
  for (const filter of filters) filter.value = params.get(filter.id) || "";
  search.value = (params.get("q") || "").slice(0, search.maxLength);
  onlyFavorites = params.get("favorites") === "1";
  $("#total").textContent = slides.total;
  $("#all-count").textContent = slides.total;
  updateSound();
  toggleTopLink();
  render();

  // A bookmark from before the shared card still opens the exact game.
  function followSlide() {
    const id = location.hash.match(/^#game-(.+)$/)?.[1];
    const entry = slides.parents.get(id);
    if (!entry) return;
    cards.get(entry).scrollIntoView({ block: "center" });
    openViewer(entry.slides.find(g => g.id === id), false);
  }
  window.addEventListener("hashchange", followSlide);
  followSlide();
})();
