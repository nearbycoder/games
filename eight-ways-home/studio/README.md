# On the mapmaker’s desk

These are the two 3D shots that open and close the [Eight Ways Home film](https://games.nearbycoder.com/eight-ways-home/#tour). The brass compass has a moving needle, a ridged crown and a printed dial. Follow the silk across the chart, from pin to pin. The closing shot follows a wooden stamp down to the page, leaves the postmark on the card and flips it over to reveal the night map.

## Open the scenes

Use Blender 4.5 LTS. From this folder, run each command in a terminal. Blender builds the scene in its own background process and saves a portable file with packed textures. It takes a few seconds. There are no add-ons or external Python dependencies.

```sh
blender -b --python-exit-code 1 -P build.py -- opening
blender -b --python-exit-code 1 -P build.py -- closing
```

Open either `.blend` file under `build/` and scrub the timeline in camera view. Choose Rendered shading to see the lighting, brass, walnut, ink and paper. The builder leaves an existing scene untouched. Add `--out takes/second` after the shot name to make another version.

| Shot | Frames at 30 fps | Places to look |
| --- | --- | --- |
| `opening` | 0–179 | Frame 0 shows the compass up close. At 105 the lens follows the thread. At 162 it finds the first pin. |
| `closing` | 0–201 | The stamp lands at 128. The postcard turns at 139 and the night cover fills the frame at 191. |

The camera, optics, needle, stamp, postmark and card have ordinary keyframes. The stamp and ink are parented to the card. The script bakes 30 samples per second so no script needs to run during playback. Timeline markers identify beats. To change the rhythm of the shot, edit `animate` in the corresponding function and build a fresh file.

## Render a frame

```sh
blender -b build/eight-ways-home-closing.blend -o //proofs/card-#### -f 128
```

Use `-a` in place of `-f 128` to render every frame in order. The defaults match the film's 1280 × 720 Cycles render with seven samples, OpenImageDenoise and AgX. Supply `--samples 32` when building the scene to trade more time for less noise. The color grade, titles, music and gameplay cuts belong to the finished edit.

All four textures live in [art](art/). Replace the chart, dial, postcard back or poster there before building a scene to print your own design on the props. Keep their aspect ratios. The [builder](build.py) is MIT licensed. For the prints, see [Credits and reuse](../README.md#credits-and-reuse).

## Recut a film

The [timeline builder](edit.py) uses the [published films and their captions](../film/) in this checkout. Run these commands here with Blender 4.5 LTS.

```sh
blender -b --python-exit-code 1 -P edit.py -- tour
blender -b --python-exit-code 1 -P edit.py -- cast
```

Open the resulting files in `build/` and press Home over the timeline. The landscape film has 11 picture cuts and 31 caption cues. The portrait film has 10 cuts and 19 cues. Each game has its own marker. The strips refer to the MP4 by relative path, so keep the film folder with the project. The titles and touch indicators are part of the picture. To make a short feature, choose the frame range around a favourite game and render that section.

The stereo mix runs continuously. Split the sound at the markers if you change the order of the chapters. For a new mix, supply `--stems path/to/wavs` with full-length 48 kHz stereo recordings starting at time zero. For the landscape cut, name the files `music.wav`, `game-effects.wav`, `foley.wav` and `narrator.wav`. For the portrait cut use `portrait-music.wav`, `portrait-foley.wav` and `portrait-dialogue.wav`.

The English CC channel starts muted. Turn it on to include captions in the picture. For an accessible web version, leave it off and update the matching WebVTT timestamps for any cuts you make. The original cue text is also available in Blender’s Text Editor.

Rendering an animation writes a new H.264/AAC movie in the project’s `renders/` subfolder. The supplied films stay in place. Please credit the game creators and note any changes when you publish a cut.
