"use strict"

;(() => {
  const $ = (selector, parent = document) => parent.querySelector(selector)
  const all = (selector, parent = document) => Array.from(parent.querySelectorAll(selector))
  const diagram = $(".world")
  const panel = $("#panel")
  const content = $(".content", panel)
  const notice = $(".notice")
  const library = new Map((globalThis.arcadeGames || []).map(game => [game.id, game]))
  const atlas = globalThis.homeAtlas.map((entry, i) => {
    const site = "https://nearbycoder.github.io/" + entry.id + "/"
    const record = library.get(entry.id)
    return {
      ...entry, n: i + 1, number: String(i + 1).padStart(2, "0"), site,
      play: record?.play || site + "play/",
      video: record?.trailer || site + "media/trailer-720.mp4",
      // Reuse the trailer's connection. The blog hosts an independent copy.
      captions: site + "media/trailer.vtt", alternateCaptions: record?.captions?.en,
      cover: "../assets/covers/" + entry.id + ".webp",
      article: "https://www.nearbycoder.com" + (record?.article || "/games/" + entry.id) + "/",
      source: "https://github.com/nearbycoder/" + entry.id
    }
  })
  const lookup = new Map(atlas.map(g => [g.id, g]))
  const icon = id => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`
  const byId = id => lookup.get(id)
  const savedKey = "nearby-arcade.8ways.v1"
  const themeKey = savedKey + ".map"
  let infoTimer, mounted, mountedFragment, returnFocus, currentStyle = "All", nightVersion = 0
  let canRemember = true
  const getSaved = (key, initial) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial }
    catch { canRemember = false; return initial }
  }
  const save = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)) }
    catch { canRemember = false }
  }
  const marked = new Set()
  function readStamps() {
    const list = getSaved(savedKey, [])
    marked.clear()
    if (Array.isArray(list)) list.filter(id => lookup.has(id)).forEach(id => marked.add(id))
  }
  readStamps()

  // Each challenge has an illustrated rubber stamp. Labels are live type.
  const stamps = {
    mail: '<path d="M21 43h50v32H21Zm2 2 23 16 23-16M22 74l18-17m12 0 18 17M29 33h45M46 24h25M77 43h11M77 51h6"/>',
    bell: '<path d="M27 64q8-6 8-20a15 15 0 1 1 30 0q0 14 8 20l3 4H24ZM43 68a7 7 0 0 0 14 0M48 27v-5h4v5M24 31q-7 9-5 20M76 31q7 9 5 20M43 48q0-9 5-11"/>',
    sub: '<path d="M32 42h28a18 17 0 1 1 0 34H32Q21 59 32 42ZM29 50l-10-6v29l10-6m13-25V31h12v11m-6-11v-7h11M36 59h4"/><circle cx="59" cy="59" r="10"/><circle cx="76" cy="33" r="4"/><circle cx="65" cy="24" r="2"/>',
    book: '<path d="M18 29q18-4 32 6 14-10 32-6v40q-17-3-32 6-14-9-32-6Zm32 6v40m-23-34 15 3m-15 8 9 2m21-12 16-4m-16 13 14-3m-14 13 9-2"/>',
    mask: '<path d="M17 32q16-5 33 5 17-10 33-5-1 29-17 35l-16-5-16 5Q18 61 17 32Zm10 11q14 0 17 11-10 4-17-11Zm46 0q-14 0-17 11 10 4 17-11ZM50 62v12"/>',
    fruit: '<path d="M50 43c-26-16-34 13-18 31 8 9 11 3 18 3s10 6 18-3C84 56 76 27 50 43ZM50 42q-5-10-11-16m11 15q2-17 20-17-2 16-20 17Zm-11 9q-7 4-4 12M15 43h6m-8 9h6m-3 9h4"/>',
    star: '<path d="m50 21 6 22 22 7-22 7-6 22-7-22-21-7 21-7Zm22 12 3-12 3 12m-9-6h12M26 68v11m-6-5h12"/><path d="M27 29q-9 8-8 18m55 22 7-9"/>',
    orbit: '<circle cx="50" cy="50" r="22"/><path d="M27 50c-16 14-18 30 19 13s55-47 22-34M50 34q-10 2-14 13M69 65l4 10 9 3-9 2-4 9-2-9-9-2 9-3Z"/>'
  }
  function stamp(g) {
    const tilt = [7, -8, 10, -4, -9, 6, -5, 8][g.n - 1]
    return `<svg class="seal ${marked.has(g.id) ? "earned" : ""}" aria-hidden="true" viewBox="0 0 100 100" style="--tilt:${tilt}deg;--dye:${g.dye}" stroke="currentColor" fill="none"><circle r="46" cx="50" cy="50" stroke-width="2.8"/><circle r="41" cx="50" cy="50" stroke-width="2.5" stroke-dasharray="1.4 3.2"/><g stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${stamps[g.sign]}</g></svg>`
  }
  function renderMap() {
    $(".pins").innerHTML = atlas.map(g =>
      `<button class="pin" data-info="${g.id}" aria-label="${g.number} ${g.title}, view game" aria-haspopup="dialog"
        style="--x:${g.point[0]}%;--y:${g.point[1]}%"><span><b>${g.number}</b> <strong>${g.title}</strong></span></button>`
    ).join("")
  }
  const playButton = g => `<a class="primary play" target="_blank" rel="noopener" aria-label="Play game, ${g.title}, in a new tab" href="${g.play}">Play game ${icon("pop")}</a>`
  function renderCards() {
    const styles = ["All", "Speed", "Exploration", "Puzzles", "Combat", "Timing"]
    $(".filters").innerHTML = styles.map(s =>
      `<button aria-pressed="${s === currentStyle}" data-filter="${s}">${s === "All" ? "All eight" : s}</button>`
    ).join("")
    $(".shelf").innerHTML = atlas.map(g => `
      <article class="card" style="--dye:${g.dye}" data-card="${g.id}">
        <button class="picture" aria-label="${g.number} Explore ${g.title}" data-info="${g.id}" aria-haspopup="dialog">
          <img src="${g.cover}" width="800" height="450" alt="${g.alt}" loading="lazy" decoding="async">
          <span class="card-no">${g.number}</span>
        </button>
        <div class="category">${g.kind}</div>
        <h3><button data-info="${g.id}" aria-haspopup="dialog">${g.title}</button></h3>
        <p>${g.hook}</p>
        <div class="card-links">
          <a target="_blank" rel="noopener" href="${g.play}" aria-label="Play now, ${g.title}, in a new tab">Play now ${icon("pop")}</a>
          <button data-watch="${g.id}" aria-label="Watch ${g.title} trailer">${icon("play")}Trailer</button>
        </div>
      </article>`).join("")
    filter(currentStyle)
  }
  function filter(style) {
    currentStyle = style
    all("[data-filter]").forEach(b => b.setAttribute("aria-pressed", b.dataset.filter === style))
    all("[data-card]").forEach(el => el.hidden = style !== "All" && !byId(el.dataset.card).styles.includes(style))
  }
  function notify(message) {
    const slot = panel.open ? $(".panel-notice") : notice
    if (!slot) return
    clearTimeout(infoTimer)
    slot.textContent = message
    slot.classList.add("seen")
    infoTimer = setTimeout(() => slot.classList.remove("seen"), 2700)
  }
  function updateProgress() {
    all("[data-count]").forEach(node => node.textContent = marked.size + "/8")
    $("#stamp-preview").innerHTML = atlas.map(stamp).join("")
    all(".pin").forEach(pin => {
      const g = byId(pin.dataset.info)
      const done = marked.has(g.id)
      pin.classList.toggle("marked", done)
      $("b",pin).innerHTML = done ? icon("tick") : g.number
      pin.setAttribute("aria-label", g.number + " " + g.title + (done ? ", stamped" : "") + ", view game")
    })
    all(".card").forEach(card => {
      const g = byId(card.dataset.card)
      $(".category", card).innerHTML = (marked.has(g.id) ? icon("tick") : "") + g.kind
    })
    all("[data-ink]").forEach(el => {
      const g = byId(el.dataset.ink), done = marked.has(g.id)
      el.setAttribute("aria-pressed", done)
      $(".seal",el)?.classList.toggle("earned", done)
      $(".ink-copy",el).innerHTML = done ? icon("tick") + " Stamped" : "Add stamp"
      el.setAttribute("aria-label", (done ? "Stamped, remove stamp for " : "Add stamp for ") + g.title)
    })
    const prize = $("#reward")
    if (prize) prize.hidden = marked.size !== atlas.length
    const note = $("#saved-notice")
    if (note) note.textContent = canRemember ? "Saved in this browser. Mark the challenges yourself, in any order." : "Storage is off. These stamps last until you close or reload this page."
  }

  async function changeMap(night) {
    const request = ++nightVersion
    const hero = $(".hero"), cycle = $(".cycle")
    if (night) {
      let art = $(".night-art")
      if (!art) {
        art = new Image()
        art.className = "night-art"
        art.alt = ""
        art.src = "art/night.webp"
        diagram.insertBefore(art, $(".pins"))
      }
      cycle.disabled = true
      try { await art.decode() }
      catch {
        art.remove()
        notify("The night sky could not load. Try again when you’re online.")
        return
      } finally { cycle.disabled = false }
    }
    if (request !== nightVersion) return
    hero.classList.toggle("night", night)
    cycle.innerHTML = icon(night ? "sun" : "moon")
    cycle.title = night ? "Show the day map" : "Show the night map"
    cycle.setAttribute("aria-label", cycle.title)
    save(themeKey, night)
  }
  renderMap()
  renderCards()
  updateProgress()
  if (getSaved(themeKey, false) === true) changeMap(true)
  $(".cycle").addEventListener("click", () => changeMap(!$(".hero").classList.contains("night")))

  const sharing = () => `<button class="share-btn" data-share aria-label="Copy link" title="Copy link">${icon("share")}</button>`
  const ink = g => `<button class="ink" data-ink="${g.id}">${stamp(g)}<span class="ink-copy">Add stamp</span></button>`
  function playcard(g) {
    return `<div class="postcard">
      <div class="still"><img src="${g.cover}" alt="${g.alt}">
        <button class="film-open" data-watch="${g.id}" aria-label="Watch trailer for ${g.title}">${icon("play")}Watch trailer</button>
      </div>
      <div class="detail">
        <div class="kicker"><i></i>${g.number} / ${g.kind}</div>
        <h2 id="panel-title">${g.title}</h2>
        <p class="lead">${g.hook}</p>
        <div class="action-row">${playButton(g)}<a class="secondary" href="${g.site}">Game site ${icon("arrow")}</a>${sharing()}</div>
        <div class="hint"><p><b>First move</b> ${g.clue}</p></div>
        <div class="challenge">
          <div><span class="eyebrow">Passport challenge</span><h3>${g.reward}</h3><p>${g.mark}</p></div>
          ${ink(g)}
        </div>
        <div class="links inside">
          <a href="${g.article}">Game notes ${icon("arrow")}</a><a href="${g.source}">Source code ${icon("pop")}</a>
          <button class="next" data-info="${atlas[g.n % atlas.length].id}">Next game ${icon("arrow")}</button>
        </div>
      </div>
    </div>`
  }
  function passport() {
    return `<div class="book">
      <div class="kicker"><i></i>Eight Ways Home</div>
      <h2 id="panel-title">Your passport <span data-count></span></h2>
      <div class="paper-row"><p id="saved-notice"></p>
        <a class="paper-pass" href="eight-ways-home-passport.pdf" download>${icon("download")}Printable PDF</a>
      </div>
      <div id="reward" hidden><div><h3>All the way home.</h3><p>Take a souvenir of the journey. Your stamps are printed on the back.</p></div>
        <button class="secondary" data-passcard>${icon("passport-icon")} Get postcard</button>
      </div>
      <div class="book-pages">${atlas.map(g => `
        <div class="leaf">
          ${ink(g)}
          <div><h3><button data-info="${g.id}">${g.title} ${icon("arrow")}</button></h3><p>${g.mark}</p>
          <a href="${g.play}" target="_blank" rel="noopener" aria-label="Play ${g.title} in a new tab">Play ${icon("pop")}</a></div>
        </div>`).join("")}
      </div>
    </div>`
  }

  // Only attach a film URL in response to an explicit trailer action.
  const overview = {
    id: "tour", title: "Eight Ways Home", video: "film/eight-ways-home-720.mp4",
    cover: "art/trailer.webp", captions: "film/eight-ways-home.vtt", site: "#games",
    start: 6, span: 8, length: "1:24"
  }
  const castFilm = {
    id: "cast", title: "Meet the cast", video: "film/meet-the-cast.mp4",
    cover: "art/cast.webp", captions: "film/meet-the-cast.vtt", site: "#games",
    start: 2, span: 6, length: "0:56"
  }
  function filmURL(entry) {
    if (entry !== overview) return entry.video
    const link = navigator.connection
    const compact = matchMedia("(prefers-reduced-data: reduce)").matches ||
      link?.saveData || ["slow-2g", "2g", "3g"].includes(link?.effectiveType) ||
      (link?.downlink > 0 && link.downlink < 5)
    return compact ? "film/eight-ways-home-540.mp4" : entry.video
  }
  const currentFilm = () => mounted === "cast" ? castFilm : overview
  const chapterTime = i => currentFilm().start + i * currentFilm().span
  function readFilm(film) {
    return `<div class="film-text"><a href="transcripts.html#${film.id}">Read transcript &amp; scene description ${icon("arrow")}</a></div>`
  }
  function tourScreen() {
    const film = currentFilm()
    const vertical = film === castFilm
    return `<div class="cinema tour${vertical ? " cast" : ""}">
      <div class="cinema-head"><div class="kicker"><i></i>${vertical ? "Phone film" : "Game tour"} · <span>${film.length}</span></div>
        <h2 id="panel-title">${film.title}</h2>
        ${vertical ? '<p class="role"></p><p class="film-hook"></p>' :
          '<button class="link-btn cast-switch" data-cast>Meet the cast</button>'}
      </div>
      <div class="screen">
        <video controls playsinline crossorigin="anonymous" poster="${film.cover}"></video>
      </div>
      <p class="movie-error" role="status" hidden></p>
      <div class="section-controls">
        <div class="previous-next">
          <button class="circle prev" data-chapter-step="-1" aria-label="Previous chapter">${icon("arrow")}</button>
          <button class="circle" data-chapter-step="1" aria-label="Next chapter">${icon("arrow")}</button>
        </div>
        <button class="link-btn" data-cinema>All trailers</button>
        ${vertical ? '<button class="link-btn" data-tour>Game tour</button>' : ""}
        <div class="film-actions">
          <button class="link-btn" data-pass>Passport</button>
          <button class="primary" data-random>Surprise me ${icon("shuffle")}</button>
          <button class="link-btn" data-info="" hidden>Game details</button>
          <a class="primary play" href="#games" target="_blank" rel="noopener" hidden>Play game ${icon("pop")}</a>
        </div>
      </div>
      <div class="filmstrip" aria-label="Jump to a game in the film" role="group">
        ${atlas.map((entry,i) => `<button data-chapter="${i}" title="${entry.title}" aria-label="Jump to ${entry.number} ${entry.title}" aria-pressed="false">
          <img src="${entry.cover}" alt=""> <span>${entry.number}</span>
        </button>`).join("")}
      </div>
      ${readFilm(film)}
    </div>`
  }
  function tourChapter(t) {
    return Math.floor((t - chapterTime(0)) / currentFilm().span)
  }
  function jumpToChapter(index) {
    const film = $(".tour video")
    if (!film) return
    const pos = index < 0 ? 0 : chapterTime(Math.min(atlas.length, index))
    const seek = () => {
      film.currentTime = pos
      if (film.paused) film.play().catch(() => {})
    }
    if (film.readyState >= 1) seek()
    else film.addEventListener("loadedmetadata", seek, {once:true})
  }
  function followTour(film) {
    const text = $(".tour .kicker span")
    const title = $(".tour #panel-title")
    const actions = $(".tour .film-actions")
    const play = $(".play", actions), info = $("[data-info]", actions)
    let current
    function follow() {
      const index = tourChapter(film.currentTime)
      if (current === index || !film.isConnected) return
      current = index
      const entry = atlas[index]
      title.textContent = entry?.title || currentFilm().title
      text.textContent = entry ? entry.number + " / 08" : currentFilm().length
      if (currentFilm() === castFilm) {
        $(".cast .role").textContent = entry ? "Featuring " + entry.voice : "Eight voices from eight games"
        $(".cast .film-hook").textContent = entry?.hook || "From the mountain post to the last lifeboat, pick a scene to hear its cast and play the game."
      }
      const restoreFocus = actions.contains(document.activeElement)
      $("[data-pass]",actions).hidden = $("[data-random]",actions).hidden = !!entry
      play.hidden = info.hidden = !entry
      if (entry) {
        info.dataset.info = entry.id
        play.href = entry.play
        play.setAttribute("aria-label", "Play game, " + entry.title + ", in a new tab")
      }
      all("[data-chapter]").forEach((el,n) => el.setAttribute("aria-pressed", n === index))
      if (restoreFocus && !actions.contains(document.activeElement)) {
        (entry ? info : $("[data-pass]", actions)).focus({preventScroll:true})
      }
    }
    film.addEventListener("timeupdate", follow)
    film.addEventListener("seeked", follow)
    film.addEventListener("ended", follow)
    follow()
  }


  function cinema(g, full) {
    return `<div class="cinema">
      <div class="cinema-head"><div class="kicker"><i></i>${full ? "Trailer reel" : "Gameplay trailer"} · <span>${g.number} / 08</span></div>
        <h2 id="panel-title">${g.title}</h2>
      </div>
      <div class="screen">
        <video controls playsinline crossorigin="anonymous" poster="${g.cover}" aria-label="${g.title} gameplay trailer"></video>
      </div>
      <p class="movie-error" role="status" hidden></p>
      <div class="section-controls">
        <div class="previous-next">
          <button class="circle prev" data-jump="-1" aria-label="Previous trailer">${icon("arrow")}</button>
          <button class="circle" data-jump="1" aria-label="Next trailer">${icon("arrow")}</button>
        </div>
        <label class="automatic"><input type="checkbox" ${full ? "checked" : ""}>Play next</label>
        <div class="film-actions"><button class="link-btn" data-info="${g.id}">Game details</button>${playButton(g)}</div>
      </div>
      <div class="filmstrip" aria-label="Choose a trailer" role="group">
        ${atlas.map(entry => `<button data-jump-to="${entry.id}" title="${entry.title}" aria-label="${entry.number} ${entry.title}" aria-pressed="${entry.id === g.id}">
          <img src="${entry.cover}" alt=""> <span>${entry.number}</span>
        </button>`).join("")}
      </div>
      ${readFilm(g)}
    </div>`
  }

  function loadFilm(g, autoplay = true, cue = 0) {
    const film = $("video", panel)
    const auto = $(".automatic input",panel)
    if (!film) return
    const error = $(".movie-error", panel)
    const prior = $("track",film)
    // The portrait film prints the spoken line under the controls.
    // Optional captions also identify sounds and the closing narration.
    const captioned = g !== castFilm && (!prior || prior.track.mode === "showing")
    film.pause()
    error.hidden = true
    error.textContent = ""
    film.setAttribute("aria-label", g.title + " gameplay trailer")
    film.poster = g.cover
    const transcript = $(".film-text a", panel)
    transcript.href = "transcripts.html#" + g.id
    transcript.setAttribute("aria-label", "Read transcript & scene description for " + g.title)
    const track = document.createElement("track")
    track.kind = "captions"
    track.label = "English"
    track.srclang = "en"
    track.default = captioned
    track.src = g.captions
    track.addEventListener("error", () => {
      if (!track.isConnected || error.textContent) return
      if (g.alternateCaptions && track.src !== g.alternateCaptions) {
        track.src = g.alternateCaptions
        return
      }
      error.innerHTML = `Captions unavailable in the player. <a href="transcripts.html#${g.id}">Read the transcript</a>.`
      error.hidden = false
    })
    film.replaceChildren(track)
    // Allow a moment of lead-in so an initial consonant isn't cut off.
    film.preload = "metadata"
    film.onloadedmetadata = cue > 0 ? () => {
      if (cue < film.duration) film.currentTime = Math.max(0,cue - .09)
    } : null
    film.src = filmURL(g)
    // Firefox only applies the default attribute on the first attached track.
    track.track.mode = captioned ? "showing" : "disabled"
    film.onerror = () => {
      error.innerHTML = `The trailer couldn’t play here. <a href="${g.video}">Open the MP4</a> or <a href="${g.site}">visit the game site</a>.`
      error.hidden = false
    }
    if (g === overview || g === castFilm) {
      followTour(film)
      if (autoplay) film.play().catch(() => {})
      return
    }
    film.onended = () => {
      if (auto.checked && g.n < atlas.length) selectFilm(atlas[g.n])
    }
    $("#panel-title").textContent = g.title
    $(".cinema .kicker span").textContent = g.number + " / 08"
    $(".film-actions .link-btn").dataset.info = g.id
    const play = $(".film-actions .play")
    play.href = g.play
    play.setAttribute("aria-label", "Play game, " + g.title + ", in a new tab")
    all("[data-jump-to]").forEach(b => b.setAttribute("aria-pressed", b.dataset.jumpTo === g.id))
    if (autoplay) film.play().catch(() => { /* Native controls remain available. */ })
  }
  function selectFilm(g) {
    const reel = $(".automatic input", panel).checked
    const target = (reel ? "reel/" : "watch/") + g.id
    history.replaceState(history.state, "", "#" + target)
    mounted = mountedFragment = target
    loadFilm(g)
  }
  function stopMedia() {
    const film = $("video", panel)
    if (!film) return
    film.onended = film.onerror = film.onloadedmetadata = null
    film.pause()
    film.replaceChildren()
    film.removeAttribute("src")
    film.load()
  }
  function openRoute(route, button) {
    if (!panel.open) {
      returnFocus = button || document.activeElement
      history.pushState({atlasLayer: true}, "", "#" + route)
    } else history.replaceState(history.state, "", "#" + route)
    showRoute()
  }
  function dismiss() {
    if (!panel.open) return
    if (history.state?.atlasLayer) history.back()
    else {
      history.replaceState(null, "", location.pathname + location.search)
      showRoute()
    }
  }
  function showRoute() {
    const fragment = location.hash.slice(1)
    const [route, search] = fragment.split("?")
    const at = Number(new URLSearchParams(search).get("t"))
    const [which,id] = route.split("/")
    const g = byId(id || which)
    const tour = route === "tour" || route === "cast"
    const watching = tour || (g && (which === "watch" || which === "reel"))
    const type = which === "passport" ? "passport" : watching ? "film" : !id && g ? "game" : ""
    if (mountedFragment === fragment && panel.open) return
    stopMedia()
    mountedFragment = fragment
    mounted = route
    if (!type) {
      if (panel.open) {
        panel.close()
        document.body.classList.remove("dialog-open")
        content.replaceChildren()
        if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true})
        else $(".intro button").focus({preventScroll:true})
        returnFocus = null
      }
      return
    }
    panel.dataset.mode = route === "cast" ? "cast" : type
    content.innerHTML = (type === "passport" ? passport() : tour ? tourScreen() : watching ? cinema(g, which === "reel") : playcard(g))
      + '<div class="notice panel-notice" role="status" aria-live="polite"></div>'
    document.body.classList.add("dialog-open")
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
    $(".exit").focus({preventScroll:true})
    updateProgress()
    if (type === "game" && document.body.classList.contains("pad-active")) padFocus($(".postcard .play", panel))
    if (watching) loadFilm(tour ? currentFilm() : g, true, at)
  }
  window.addEventListener("popstate", showRoute)
  window.addEventListener("hashchange", showRoute)
  window.addEventListener("storage", e => {
    if (e.key === savedKey || e.key === null) { readStamps(); updateProgress() }
  })
  panel.addEventListener("cancel", e => { e.preventDefault(); dismiss() })
  let outside = false
  panel.addEventListener("pointerdown",e => { outside = e.target === panel })
  panel.addEventListener("click",e => {
    if (!outside || e.target !== panel) return
    const b = panel.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dismiss()
  })
  async function share() {
    try { await navigator.clipboard.writeText(location.href); notify("Link copied") }
    catch { window.prompt("Copy this game link", location.href) }
  }
  function toggleInk(id) {
    if (!byId(id)) return
    if (canRemember) readStamps()
    const adding = !marked.has(id)
    if (adding) marked.add(id)
    else marked.delete(id)
    save(savedKey, [...marked])
    updateProgress()
    if (adding && marked.size === atlas.length) {
      if (mounted !== "passport") openRoute("passport")
      panel.scrollTo(0,0)
      $("#reward button").focus({preventScroll:true})
    } else notify((adding ? "Stamp added" : "Stamp removed") + " · " + marked.size + " of 8")
  }
  let lastPick = ""
  document.addEventListener("click", e => {
    const b = e.target.closest("button")
    if (!b || b.disabled) return
    const d = b.dataset
    if (b.matches(".exit")) return dismiss()
    if ("filter" in d) return filter(d.filter)
    if ("info" in d) return openRoute(d.info, b)
    if ("pass" in d) return openRoute("passport", b)
    if ("tour" in d) return openRoute("tour", b)
    if ("cast" in d) return openRoute("cast", b)
    if ("chapter" in d) return jumpToChapter(Number(d.chapter))
    if ("chapterStep" in d) {
      const index = Math.min(atlas.length, tourChapter($(".tour video").currentTime))
      return jumpToChapter(index + Number(d.chapterStep))
    }
    if ("cinema" in d) return openRoute("reel/" + atlas[0].id, b)
    if ("watch" in d) return openRoute("watch/" + d.watch, b)
    if ("ink" in d) return toggleInk(d.ink)
    if ("passcard" in d) return postcard(b)
    if ("share" in d) return share()
    if ("jumpTo" in d) return selectFilm(byId(d.jumpTo))
    if ("jump" in d) {
      const i = byId(mounted.split("/")[1]).n - 1
      return selectFilm(atlas[(i + Number(d.jump) + atlas.length) % atlas.length])
    }
    if ("random" in d) {
      const fresh = atlas.filter(g => !marked.has(g.id) && g.id !== lastPick)
      const pool = fresh.length ? fresh : atlas.filter(g => g.id !== lastPick)
      lastPick = pool[Math.floor(Math.random() * pool.length)].id
      openRoute(lastPick, b)
    }
  })
  showRoute()

  // Compose a printable front and back in the browser. No save data leaves the page.
  async function postcard(trigger) {
    if (marked.size !== atlas.length) return
    trigger.disabled = true
    try {
      const scene = new Image()
      scene.src = "art/night.webp"
      await Promise.all([scene.decode(), document.fonts.load("750 96px Atlas"), document.fonts.load("700 26px Label")])
      const canvas = document.createElement("canvas")
      canvas.width = 1800
      canvas.height = 2160
      const ctx = canvas.getContext("2d")
      ctx.fillStyle = "#fff3d8"
      ctx.fillRect(0, 0, 1800, 2160)
      ctx.drawImage(scene,64,64,1672,941)
      ctx.fillStyle = "#fff3d8"
      ctx.font = "750 103px Atlas"
      ;["Eight", "Ways", "Home"].forEach((line,i) => ctx.fillText(line, 135, 425 + i * 98))
      ctx.fillStyle = "#ffc875"
      ctx.font = "700 28px Label"
      ctx.fillText("NEARBY ARCADE", 140, 298)
      ctx.fillText("EIGHT STAMPS   /   COMPLETE", 140, 710)
      ctx.strokeStyle = "#9b8971"
      ctx.setLineDash([10,9])
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(10,1080)
      ctx.lineTo(1790,1080)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = "#132f39"
      ctx.font = "750 63px Atlas"
      ctx.fillText("Places I’ve been", 96, 1220)
      ctx.textAlign = "center"
      const art = await Promise.all(atlas.map(async g => {
        const source = stamp(g).replaceAll("currentColor",g.dye)
          .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" ')
        const im = new Image()
        im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(source)
        await im.decode()
        return im
      }))
      atlas.forEach((g,i) => {
        const x = 291 + i % 4 * 406
        const y = 1292 + Math.floor(i / 4) * 362
        ctx.save()
        ctx.translate(x,y+111)
        ctx.rotate((i%2 ? -1 : 1) * (0.04 + i * 0.016))
        ctx.drawImage(art[i],-110,-110,220,220)
        ctx.restore()
        ctx.fillStyle = "#132f39"
        ctx.font = "750 29px Atlas"
        ctx.fillText(g.title,x,y+266,378)
        ctx.font = "700 23px Label"
        ctx.fillStyle = g.dye
        ctx.fillText(g.reward.toUpperCase(),x,y+307)
      })
      ctx.fillStyle = "#132f39"
      ctx.font = "700 26px Label"
      ctx.fillText("GAMES.NEARBYCODER.COM / EIGHT-WAYS-HOME     •     BY NEARBYCODER     •     CC BY 4.0",900,2080)
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"))
      if (!blob) throw new Error("PNG encoding failed")
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = "Eight-Ways-Home-postcard.png"
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      notify("Your postcard is ready")
    } catch {
      notify("Couldn’t print the card. Check your connection and try again.")
    } finally { trigger.disabled = false }
  }

  // Standard pads navigate by position. Native controls, including video, stay in charge
  // until a player actually uses the controller.
  let previous = [], lastMove = 0, holding = 0, padHint = false
  const leavePad = () => document.body.classList.remove("pad-active")
  document.addEventListener("pointerdown", leavePad)
  document.addEventListener("keydown", leavePad)
  function padFocus(el) {
    el.focus({preventScroll:true})
    el.scrollIntoView({block:"nearest", inline:"nearest", behavior:"instant"})
  }
  function stepDestination(step) {
    const openCard = panel.open && panel.dataset.mode === "game"
    if (panel.open && !openCard) return
    const here = openCard ? mounted : document.activeElement.closest("[data-info],[data-card]")
    const id = openCard ? here : here?.dataset.info || here?.dataset.card
    const index = atlas.findIndex(g => g.id === id)
    const next = atlas[((index < 0 ? (step === 1 ? -1 : 0) : index) + step + atlas.length) % atlas.length]
    const pin = $('.pin[data-info="' + next.id + '"]')
    if (openCard) {
      if (returnFocus?.matches(".pin")) returnFocus = pin
      openRoute(next.id)
    } else padFocus(pin)
  }
  function moveCursor(dx,dy) {
    const scope = panel.open ? panel : document
    const choices = all("a[href],button,input,video",scope).filter(el =>
      !el.disabled && !el.matches(".skip") && el.getClientRects().length)
    const active = document.activeElement
    const box = el => {
      const r = el.getBoundingClientRect()
      return [r.x + r.width / 2,r.y + r.height / 2]
    }
    let selected
    if (choices.includes(active)) {
      const [x,y] = box(active)
      let best = Infinity
      for (const el of choices) {
        const [a,b] = box(el), straight = (a-x)*dx + (b-y)*dy
        if (straight < 5) continue
        const sideways = Math.abs((a-x)*dy - (b-y)*dx)
        const score = straight + sideways*2.3 + sideways*sideways/Math.max(60, straight)
        if (score < best) { best = score; selected = el }
      }
    } else selected = panel.open ? $(".exit") : $(".pin")
    if (selected) padFocus(selected)
  }
  function frame(t) {
    if (document.visibilityState !== "visible") return
    let pad
    try { pad = [...(navigator.getGamepads?.() || [])].find(p => p?.connected && p.mapping === "standard") }
    catch { return }
    if (pad) {
      const pressed = pad.buttons.map(b => b.pressed)
      const tap = n => pressed[n] && !previous[n]
      const dx = Number(pressed[15] || pad.axes[0] > .6) - Number(pressed[14] || pad.axes[0] < -.6)
      const dy = Number(pressed[13] || pad.axes[1] > .6) - Number(pressed[12] || pad.axes[1] < -.6)
      const direction = dx || dy * 2
      if (direction || tap(0) || tap(1) || tap(4) || tap(5)) {
        document.body.classList.add("pad-active")
        if (!padHint && !panel.open) {
          padHint = true
          notify("A select · B back · LB / RB change games")
        }
      }
      if (direction && (holding !== direction || t - lastMove > 245)) {
        moveCursor(dx,dx ? 0 : dy)
        lastMove = t
      }
      holding = direction
      if (tap(1) && panel.open) dismiss()
      else if (tap(0)) {
        const el = document.activeElement
        if (el?.tagName === "VIDEO") {
          if (el.paused) el.play().catch(() => {})
          else el.pause()
        } else if (el?.matches('a[target="_blank"]')) {
          // Gamepad polling does not grant permission to open a pop-up.
          location.assign(el.href)
        } else if (el?.matches("button,a,input")) el.click()
        else moveCursor(0,1)
      }
      if (panel.open && $("video",panel)) {
        if (tap(4)) $(".prev").click()
        if (tap(5)) $('[data-jump="1"], [data-chapter-step="1"]').click()
      } else if (tap(4) || tap(5)) stepDestination(tap(5) ? 1 : -1)
      previous = pressed
    } else {
      previous = []
      holding = 0
      leavePad()
    }
    if (pad) padFrame = requestAnimationFrame(frame)
    else padFrame = 0
  }
  let padFrame = 0
  function checkPad() {
    cancelAnimationFrame(padFrame)
    if (!document.hidden) padFrame = requestAnimationFrame(frame)
  }
  window.addEventListener("gamepadconnected",checkPad)
  document.addEventListener("visibilitychange",checkPad)
  checkPad()
})()
