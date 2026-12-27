# One More Upgrade

[Open the music box](https://games.nearbycoder.com/one-more-upgrade/) · [Upgrade guide](https://games.nearbycoder.com/one-more-upgrade/guide/) · [Captioned film and transcript](https://games.nearbycoder.com/one-more-upgrade/transcript.html)

The train has no business running over a coral reef. Turn the brass key anyway.

This shelf at Nearby Arcade holds eight free browser games. Each has a workshop, a story you can finish, an original score and a cast of voices. Pick a miniature to get a closer look, or press Play beside a game to open it directly. Every row below leads to a separate open-source Blood project.

![A brass music box with eight miniature worlds](assets/share.jpg)

| Game | What to try | Build it |
| --- | --- | --- |
| [Starbell Foundry](https://nearbycoder.github.io/starbell-foundry/play/) | Bank your metal while it’s hot enough to pour. | [Source](https://github.com/nearbycoder/starbell-foundry) |
| [Thunder on a String](https://nearbycoder.github.io/thunder-on-a-string/play/) | Fly a homemade kite into a storm. | [Source](https://github.com/nearbycoder/thunder-on-a-string) |
| [Sapline Express](https://nearbycoder.github.io/sapline-express/play/) | See how many trips you can squeeze out of a short branch. | [Source](https://github.com/nearbycoder/sapline-express) |
| [Whalelight Chorus](https://nearbycoder.github.io/whalelight-chorus/play/) | Time two ripples to meet. | [Source](https://github.com/nearbycoder/whalelight-chorus) |
| [Crumb Brigade](https://nearbycoder.github.io/crumb-brigade/play/) | Send the pea right back, then put butter in its path. | [Source](https://github.com/nearbycoder/crumb-brigade) |
| [Carapace Keep](https://nearbycoder.github.io/carapace-keep/play/) | Turn a fortress on the back of a beetle. | [Source](https://github.com/nearbycoder/carapace-keep) |
| [Encore for One](https://nearbycoder.github.io/encore-for-one/play/) | Record a part and perform a duet with your understudy. | [Source](https://github.com/nearbycoder/encore-for-one) |
| [Museum of Small Apocalypses](https://nearbycoder.github.io/museum-of-small-apocalypses/play/) | Find a new use for a disaster in a neighboring world. | [Source](https://github.com/nearbycoder/museum-of-small-apocalypses) |

## A pocket full of tricks

[Print the workshop cards](guide/pocket-cards.pdf) and take a sheet apiece. The two sheets include 24 pairs of upgrades to try. Each card has a code that opens its game. You can also tick the boxes in a PDF reader and tap the name of a pair for a closer look.

The [interactive guide](https://games.nearbycoder.com/one-more-upgrade/guide/) lists 726 distinct upgrades across 67 branches. There are another 1,779 ranks to earn through training, mastery and repeat purchases. The guide tracks those separately. Search for an effect, filter by workshop or branch, and pin any combination. A shared list stays separate until you choose to save it. Pins, toy discoveries and sound preferences live in your browser. The games keep their own saves. Export one from its game before moving devices.

Choose **Check a save** in the guide to compare a JSON export with its workshop. If you already have one half of a featured pair, the guide shows that combination first. The marks reflect what was in the file when you exported it. A refund or reset may change them. Choose a new export to refresh the comparison.

The comparison runs on your device. It reads the inventory of a version 1 game export and holds only the results in memory. It never uploads the file or imports progress into a game. Close the preview to forget the comparison. Use the game’s own import command to restore a save or verify that it is intact.

## Controls

- Tap or click a miniature, swipe a gallery, or use the previous and next arrows. The winding key chooses from the visible games and favors ones you haven’t found.
- Use Tab and Enter with a keyboard. Left and right move between games or screenshots. Escape closes a preview. In the guide, press `/` to search.
- On a standard controller, navigate with the D-pad or left stick and select with the bottom face button. The right button goes back. Shoulders step through games or guide pages. In previews the left button controls playback and the top button picks a surprise. In the guide those buttons open pins and cycle workshops.
- Soundtrack playback is optional. About has a separate switch for the toys. Each game includes its own controls. The playlist starts when you select **Watch all eight trailers** and loads a single video at a time.

## Run locally

This folder is a static site. From the repository root run `python3 -m http.server 8000 --bind 127.0.0.1` and visit `http://127.0.0.1:8000/one-more-upgrade/`. Keep the trailing slash. The music box, galleries, guide, film and cards ship here. Individual games, their full trailers and their voice previews are served from the game projects.

### Tests and content

From `one-more-upgrade/src`, use Node.js 24 or later. You can run the tests against the checked-in files without installing any JavaScript dependencies.

```sh
npm test
sh build.sh
npm run site
```

[Blood](https://blood-lang.org/) 0.0.24 compiles [the music box](src/lib.blood) into a freestanding WebAssembly module. Point `BLOOD` to the compiler if it is outside its usual installation folder. The script runs the Blood tests and builds with a fresh temporary cache. The site also has a JavaScript fallback for the selector. The games require WebAssembly.

The [lineup](src/lineup.json) sets the order, artwork, links and positions of the toys. [Each combo](src/pairings.json) refers to two stable upgrade IDs. `npm run guide` updates the book from the published games. For a local copy, use `node catalog.mjs /path/to/workshops` with a `<slug>/upgrades.json` below it per game. The compiler checks the names, IDs, pair membership and counts before writing the book. Rebuild the cards with `npm run cards` using [uv](https://docs.astral.sh/uv/) and FFmpeg. The script checks all PDF links and form fields.

### Rebuild the media

The film and image tasks need FFmpeg and ffprobe with libx264, AAC and WebP support. The animation pass uses Playwright Chromium. From `one-more-upgrade/src` run the following commands.

```sh
npm ci
npx playwright install chromium
npm run art
npm run cards
npm run film
npm run site
npm test
```

The artwork and film builders read [picture sources](src/pictures.json), [gameplay clips](src/film/footage.json) and [sound cues](src/film/cues.json). All three pin the original game revisions and check each download. The first build needs network access. Later builds reuse `.film/` or the directory set in `FILM_WORK`. Set `CHROME_PATH` to use a local Chromium executable.

Edit the [timing sheet](src/film/timeline.json) to change shots, speech timing, captions, chapter marks and descriptive text. The music, effects and recorded narration are separate until the mix. The film uses real game captures and bookends animated in Chromium. [Media notes](MEDIA.md) include the prompts, attribution and edit decisions.

## Licensing

The collection code and documentation are available under the [MIT license](LICENSE.txt). See the [art, audio and font credits](MEDIA.md) for the media terms. Each game has its own license and build instructions in the linked source repository.

[Buy me a coffee](https://buymeacoffee.com/nearbycoder) · [Nearby Arcade](https://games.nearbycoder.com/)
