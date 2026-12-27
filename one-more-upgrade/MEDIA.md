# One More Upgrade | Art and sound

**Suggested credit**

One More Upgrade, nearbycoder / Nearby Arcade, 2026. [Collection](https://games.nearbycoder.com/one-more-upgrade/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The original illustrations, wallpapers, music, narration, mechanical sounds and edit for this collection are available under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/), to the extent nearbycoder holds rights. When sharing an adaptation, credit nearbycoder, link the license and indicate changes. The Nearby Arcade mark identifies the host. The fonts and the individual games’ assets retain their own terms.

## The music box

| Production asset | Direction and source |
| --- | --- |
| [Music box](assets/engine.webp) | [Main illustration prompt](src/prompts/engine-prompt.txt). An actual winding key and eight miniature hotspots sit over the original ImageGen painting. |
| [Desktop art](assets/keepsake.jpg) | [Widescreen prompt](src/prompts/keepsake-prompt.txt). A second scene with the music box as a reference. |
| [Lock screen](assets/phone.jpg) | [Portrait prompt](src/prompts/phone-prompt.txt). A separate vertical illustration with room for the clock. |
| [Title art](assets/share.jpg) and [poster](assets/trailer-poster.webp) | [Chromium animation source](src/film/cards.mjs). The lettering, stars and lights are separate from the illustration. |
| [The Eighth Turn](assets/eighth-turn.mp3) | [Music direction](src/prompts/sound-prompts.json). An original 54-second instrumental for the collection. |
| [Turn](assets/key.mp3), [tick](assets/tick.mp3), [select](assets/pick.mp3) and [bell](assets/bell.mp3) | Four cuts of [Clockwork](src/prompts/sound-prompts.json), a separate eight-second foley recording. |
| [Narrator stem](src/film/narrator.flac) | [Spoken lines and voice direction](src/prompts/speech.json) and [take choices](src/prompts/editing.json). The stem includes the pauses between scenes. |

The artwork was made for this project with ImageGen. OpenAI Sound generated the original score, synthetic narrator and mechanical effects. The editable media files are included so builds need no model account. The spoken takes were cut and levelled individually. Music dips under each line. Game effects enter at the actions marked in the [mix sheet](src/film/cues.json).

## The games

All eight games are by **nearbycoder**. The film uses moving footage from each game. Each game supplies its own screenshots, cover art, original sounds and voice sample. Images were converted to WebP for the gallery, cropped for the printed cards and reduced in size for the web. Silent gameplay clips were excerpted, scaled to 1280 × 720 and given titles, narration, sound and music. Saved game descriptions in the guide come from each release’s public upgrade list. The collection links to the original game trailers and audio samples.

- [Starbell Foundry](https://github.com/nearbycoder/starbell-foundry)
- [Thunder on a String](https://github.com/nearbycoder/thunder-on-a-string)
- [Sapline Express](https://github.com/nearbycoder/sapline-express)
- [Whalelight Chorus](https://github.com/nearbycoder/whalelight-chorus)
- [Crumb Brigade](https://github.com/nearbycoder/crumb-brigade)
- [Carapace Keep](https://github.com/nearbycoder/carapace-keep)
- [Encore for One](https://github.com/nearbycoder/encore-for-one)
- [Museum of Small Apocalypses](https://github.com/nearbycoder/museum-of-small-apocalypses)

For the exact source files and revisions, see the [art manifest](src/pictures.json), [game footage](src/film/footage.json) and [effects](src/film/cues.json). The games’ repositories credit their artists, type designers, libraries and other contributors separately.

## Type and code

- [Fraunces](https://github.com/undercasetype/Fraunces) by the Fraunces Project Authors, 2018. [SIL Open Font License 1.1](assets/fonts/fraunces-OFL.txt).
- [Space Grotesk](https://github.com/floriankarsten/space-grotesk) by the Space Grotesk Project Authors, 2020. [SIL Open Font License 1.1](assets/fonts/space-grotesk-OFL.txt).
- The PDF embeds subsets of the two typefaces. The QR codes encode each game’s direct Play URL.
- [Source license](LICENSE.txt) for the music box, guide, tools and site.

- [Blood](https://blood-lang.org/) 0.0.24 by Anomaly. See its [MIT license](src/blood-notices/LICENSE), [third-party notices](src/blood-notices/THIRD-PARTY-NOTICES.md) and [Unicode terms](src/blood-notices/UNICODE-LICENSE.txt).
