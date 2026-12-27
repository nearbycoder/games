# Eight Ways Home

[Explore the illustrated map](https://games.nearbycoder.com/eight-ways-home/) · [Watch the 84-second film](https://games.nearbycoder.com/eight-ways-home/#tour) · [Print a passport](https://games.nearbycoder.com/eight-ways-home/eight-ways-home-passport.pdf)

Take a day trip through eight free action adventures by [Josh Hamilton](https://www.nearbycoder.com/games/). Each game runs in the browser. [Blood](https://blood-lang.org/) compiles the game rules and persistent progression to WebAssembly.

## Choose your first stop

| Adventure | What you can do | Links |
| --- | --- | --- |
| [Highwire Post](https://nearbycoder.github.io/highwire-post/play/) | A line you swing becomes a fare-paying mail route. | [Site](https://nearbycoder.github.io/highwire-post/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/highwire-post) · [Source](https://github.com/nearbycoder/highwire-post) |
| [The Bellfounder’s Debt](https://nearbycoder.github.io/the-bellfounders-debt/play/) | Parry a bronze giant and cast a bell that remembers the beat. | [Site](https://nearbycoder.github.io/the-bellfounders-debt/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/the-bellfounders-debt) · [Source](https://github.com/nearbycoder/the-bellfounders-debt) |
| [Lungsea](https://nearbycoder.github.io/lungsea/play/) | Plant a reef and come back for another tank of air. | [Site](https://nearbycoder.github.io/lungsea/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/lungsea) · [Source](https://github.com/nearbycoder/lungsea) |
| [Errata House](https://nearbycoder.github.io/errata-house/play/) | Ride a crease across a gap and bring lost type back to the press. | [Site](https://nearbycoder.github.io/errata-house/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/errata-house) · [Source](https://github.com/nearbycoder/errata-house) |
| [The Last Understudy](https://nearbycoder.github.io/the-last-understudy/play/) | Leave a shadow on a switch so you can steal a contract upstairs. | [Site](https://nearbycoder.github.io/the-last-understudy/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/the-last-understudy) · [Source](https://github.com/nearbycoder/the-last-understudy) |
| [Orchard Overdrive](https://nearbycoder.github.io/orchard-overdrive/play/) | Catch rain from a moving train and take the orchard back across the salt. | [Site](https://nearbycoder.github.io/orchard-overdrive/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/orchard-overdrive) · [Source](https://github.com/nearbycoder/orchard-overdrive) |
| [Gloam Wrangler](https://nearbycoder.github.io/gloam-wrangler/play/) | Ride a loop around the shadows and bring them to a walking town. | [Site](https://nearbycoder.github.io/gloam-wrangler/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/gloam-wrangler) · [Source](https://github.com/nearbycoder/gloam-wrangler) |
| [Nightjar Salvage](https://nearbycoder.github.io/nightjar-salvage/play/) | Hook a wreck and throw it through a cutter. Put the pieces back to work. | [Site](https://nearbycoder.github.io/nightjar-salvage/) · [Trailer](https://games.nearbycoder.com/eight-ways-home/#watch/nightjar-salvage) · [Source](https://github.com/nearbycoder/nightjar-salvage) |

Select a pin to open the field guide, watch a trailer, read the story behind the game or start playing. Try the moon above the map. On a standard controller, use the left stick or D-pad to move, A to select, B to go back and the shoulder buttons to browse games, films or chapters. Open a card and press A again to play in the same tab. Each game has its own instructions for touch, mouse, keyboard and gamepad.

The [passport](https://games.nearbycoder.com/eight-ways-home/#passport) has one challenge per stop. Mark each one yourself. The atlas remembers your stamps and map lighting in this browser. If storage is blocked, the stamps last for this visit. The individual games keep their own saves. After eight stamps, you can print a souvenir. The [paper edition](eight-ways-home-passport.pdf) includes form fields, clickable titles and QR codes.

[Explore the art and rendering code](ART.md) for all eight games, including the foundry’s metal shader, the letterpress folds and the light on the reef.

## Press kit

[Download the press kit](https://games.nearbycoder.com/eight-ways-home/eight-ways-home-press.zip) and open `index.html` in the unzipped folder. Browse eight original covers, play the cast recordings and compare desktop and touchscreen shots offline. Each game has a short description, a credit line, a link to its full trailer and a copy of the captions. The atlas folder includes a share image, two maps and the printable passport. The full videos stream separately.

For a text-only overview, open `credits.txt`. To verify the files on Linux, run `sha256sum -c SHA256SUMS.txt` from the same folder.

## How it works

Serve the Arcade repository root over HTTP and open `/eight-ways-home/`. There is no build step. [The field guide](guide.js) holds the coordinates, tips, stamp designs and challenges. [The player](atlas.js) looks up the video, captions, notes and play links by game ID in [the Arcade catalog](../games.js). Eight links in [the HTML](index.html) also work without the map script.

The collection film starts on a 3D compass and ends on a stamped postcard. Both shots were modeled, lit and rendered in Blender. [Build the editable scenes](studio/README.md) to move the camera, change the stamps or put your own art on the postcard. The eight scenes between them are recorded from the playable games. The nameplates are drawn over the recording. Each game gets eight seconds after the six-second opening. The player links to the game on screen. English captions follow the mapmaker’s narration and the action. A 540p version serves browsers that report a slow connection or a preference for less data. No film loads before a viewer requests it.

[Recut either film in Blender](studio/README.md#recut-a-film) with the included picture, stereo sound, markers and timed caption layers.

[Read the transcripts](https://games.nearbycoder.com/eight-ways-home/transcripts.html) for all ten films. Each one includes a short description of the action. Choose any spoken line or sound to open the film a fraction of a second before the cue. The reading page works with JavaScript off and never loads video. You can print the selected transcript from the browser.

The player loads each game's English captions alongside its trailer. If that track fails, it tries the copy on the blog. If both fail, the transcript remains available. To check the text against the two local and eight published WebVTT files, run `node scripts/build-transcripts.mjs --check` from the Arcade repository root. Omit `--check` to regenerate the page after a caption change.

[Meet the cast](https://games.nearbycoder.com/eight-ways-home/#cast) is a companion film for phones. Each of its eight scenes is a fresh recording of the touchscreen version. Pale circles show where the player tapped, swiped or held a button. The character names and lines are printed on the cards, with optional English captions for dialogue and sounds. Choose a chapter to jump to a game, then use Play to try it.

Run `node scripts/check.mjs` and `node scripts/check-eight-ways-home.mjs` from the repository root with Node 22 or newer. The second command checks the game records, direct links, local media, captions, passport and licensing files. After changing the map, try keyboard, touch and controller navigation, seeking a chapter, switching trailers, changing the light and printing the fully stamped passport.

## Credits and reuse

The map, postcards and game illustrations were directed for this collection with OpenAI ImageGen. The original music, sound effects and fictional voices were made with OpenAI Sound. Each game's source repository lists its own tools and credits.

The atlas code uses the [MIT license](LICENSE.txt). Original atlas illustrations, film, caption text and passport are available under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent rights apply. Credit “Eight Ways Home by nearbycoder” with a link to the map. The games, their artwork and their recordings retain their individual licenses. The bundled typefaces include the SIL Open Font Licenses for [Fraunces](fonts/fraunces-OFL.txt), [DM Sans](fonts/dm-sans-OFL.txt) and [Barlow Condensed](fonts/barlow-condensed-OFL.txt).

[Buy the developer a coffee](https://buymeacoffee.com/nearbycoder)
