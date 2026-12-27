# I Had It.

[Play the series](https://games.nearbycoder.com/i-had-it/) · [Stream kit](https://games.nearbycoder.com/i-had-it/stream-kit.zip) · [Host sheet](https://games.nearbycoder.com/i-had-it/host-sheet.pdf) · [Nearby Arcade](https://games.nearbycoder.com/?collection=blood&q=I+Had+It+rage)

Eight single-player games for a crowd. Each is free to play in a browser. Pick a cover, read the challenge aloud and give the audience one thing to watch. The first dad can clear the finish line while the last one is still mid-jump.

The player opens each game in its own tab. Modern browsers need WebAssembly, plus WebGL 2 for **We’re Not Live Yet**. Each game accepts keyboard, mouse, touch and standard gamepads. The sites include their own control guides.

## Run a game night

- **Watch all trailers** plays the eight narrated films in order. Use the native CC control to switch captions off or on. **Full MP4** opens the original movie. The English captions are also available separately.
- Share the address after selecting a game to send someone straight to its challenge. Use the arrow keys on a cover to change your pick. **Surprise me** draws without repeating a game until the bag runs out.
- Each **Mark clear** is on the honor system. Tap again to undo it. The page stores the IDs of cleared games in local storage when available. It never reads individual save files.
- The ticket beside the title has a hint about each game’s website. See what happens if you follow the clues in order.

## Pick a challenge

| Game | Challenge | Source and media |
| --- | --- | --- |
| [Six Dads in a Caterpillar](https://games.nearbycoder.com/i-had-it/#six-dads-in-a-caterpillar) | Light all six finish bulbs without a single fall. | [Source](https://github.com/nearbycoder/six-dads-in-a-caterpillar) · [Credits](https://github.com/nearbycoder/six-dads-in-a-caterpillar/blob/main/NOTICE.md) |
| [Five More Meters](https://games.nearbycoder.com/i-had-it/#five-more-meters) | Hit snooze without tapping the mug. | [Source](https://github.com/nearbycoder/five-more-meters) · [Credits](https://github.com/nearbycoder/five-more-meters/blob/main/MEDIA-LICENSE.md) |
| [A Little Wider](https://games.nearbycoder.com/i-had-it/#a-little-wider) | Bring the kernel home without lifting both props together. | [Source](https://github.com/nearbycoder/a-little-wider) · [Credits](https://github.com/nearbycoder/a-little-wider/blob/main/ASSETS.md) |
| [One Last Scuff](https://games.nearbycoder.com/i-had-it/#one-last-scuff) | Finish the floor and park without planting either heel. | [Source](https://github.com/nearbycoder/one-last-scuff) · [Credits](https://github.com/nearbycoder/one-last-scuff/blob/main/ASSETS.md) |
| [Both Ears Visible](https://games.nearbycoder.com/i-had-it/#both-ears-visible) | Get all four poses approved on your first strip. | [Source](https://github.com/nearbycoder/both-ears-visible) · [Credits](https://github.com/nearbycoder/both-ears-visible/blob/main/LICENSE-ASSETS.md) |
| [Dawn Pending](https://games.nearbycoder.com/i-had-it/#dawn-pending) | Reach the observatory without putting the bakery back to sleep after it opens. | [Source](https://github.com/nearbycoder/dawn-pending) · [Credits](https://github.com/nearbycoder/dawn-pending/blob/main/ASSETS.md) |
| [Just a Dog](https://games.nearbycoder.com/i-had-it/#just-a-dog) | Keep all six ears standing for three beats without touching the pump. | [Source](https://github.com/nearbycoder/just-a-dog) · [Credits](https://github.com/nearbycoder/just-a-dog/blob/main/site/licenses/media.txt) |
| [We’re Not Live Yet](https://games.nearbycoder.com/i-had-it/#were-not-live-yet) | Clear all eighteen gates without having to block a runaway wave. | [Source](https://github.com/nearbycoder/were-not-live-yet) · [Credits](https://github.com/nearbycoder/were-not-live-yet/blob/main/CREDITS.md) |

## Stream kit

Download and extract [stream-kit.zip](stream-kit.zip). The folder includes a browser guide, eight 1920 × 1080 intro cards, eight transparent overlays and the self-contained **Counter.html**. Each QR code opens the game shown on that card. The guide needs internet access for the games, illustrations and trailers. The counter and graphics work offline.

In OBS, add **Counter.html** as a local browser source at 1120 × 188. Choose **Interact** in the source menu. Press **1** through **8** for a game, **+** to count a mishap, **−** to undo one and **W** to mark a win. The counter is manual and independent of the page checklist. The included README covers mouse controls, placement and resets.

## Host sheet

The [two-page PDF](host-sheet.pdf) is a separate download. Open a cover to play, click the time below it to watch the trailer or scan the QR code on paper. Each row has a challenge, a line to read to the audience and a keyboard guide. Fill in the count and check the box when you win. Save a copy to keep the scores. The form works offline and keeps its own counts.

To rebuild the sheet, use Python with ReportLab, Pillow and pypdf. You also need Node.js, the `qrencode` command and the five TrueType faces listed in [the generator](../scripts/host-sheet.py). From the repository root, run the following command with the folder containing your fonts.

```sh
python3 scripts/host-sheet.py --fonts /path/to/fonts --output host-sheet.pdf
```

This reads the eight bundled WebP covers. For the print edition, use `--covers /path/to/originals` with each game's original `media/cover.jpg` saved as `<game-id>.jpg`. Titles, colors, challenge text, destinations, timings and order come from [lineup.js](lineup.js). The prompt and keyboard copy live in the generator. It checks the form and links before writing the PDF. When replacing the published file, update its size in [index.html](index.html) and run the check below.

## Source and credits

This folder runs as a static page inside Nearby Arcade. Open [index.html](index.html) from a checkout that includes the arcade’s fonts and covers. The lineup, deep links, media URLs, challenges and hints live in [lineup.js](lineup.js). The page requests videos only after a visitor starts playback. If the web edition fails before the first frame or the server returns no movie metadata within 8.5 seconds, the player tries the original once. All eight original games were built with [Blood](https://blood-lang.org/) and WebAssembly. Each repository includes its own build and test instructions.

From the repository root, run `node scripts/check-i-had-it.mjs` to check the order, play links, trailer sources, running time and kit metadata against the catalog. Run `node scripts/check.mjs --live` to verify the catalog’s public links.

The page and stream kit code are available under the [MIT License](LICENSE.txt). Original media and writing by nearbycoder are offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent of the rights held. The game illustrations include work made with OpenAI ImageGen. Music, effects and performances include original recordings generated with OpenAI Sound. The share card combines resized covers. The stream cards reframe the artwork with new layouts, challenges and QR codes. Credit each game by name and nearbycoder, include its source and license, and identify your changes. Individual credits above document third-party components and exceptions.

[Barlow Condensed Bold](barlow-OFL.txt) and [Space Grotesk](../assets/fonts/space-grotesk-OFL.txt) are used under the SIL Open Font License. The host sheet includes subsets of [Fira Sans and Fira Sans Condensed](fira-OFL.txt) and [DejaVu Sans Mono](dejavu-LICENSE.txt).
