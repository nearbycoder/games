"""Turn the published Eight Ways Home films and WebVTT into editable Blender 4.5 timelines.

Run in the background with either 'tour' or 'cast'. See the studio README.
"""

import argparse
import os
from pathlib import Path
import re
import sys
import textwrap
import bpy

if not bpy.app.background:
    raise RuntimeError("Run in a separate background Blender process.")

here = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("film", choices=["tour", "cast"])
parser.add_argument("--out", type=Path, default=here / "build")
parser.add_argument("--media", type=Path, default=here.parent / "film")
parser.add_argument(
    "--stems", type=Path, help="Optional folder of full-length WAV stems"
)
args = parser.parse_args(
    sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
)
destination = args.out.resolve()
destination.mkdir(parents=True, exist_ok=True)
tag = "eight-ways-home-" + args.film
save = destination / (tag + ".blend")
if save.exists():
    raise FileExistsError(f"{save} exists. Use a new --out directory.")
cast = args.film == "cast"
stem = "meet-the-cast" if cast else "eight-ways-home"
vtt = args.media / (stem + ".vtt")
video = args.media / (stem + ("" if cast else "-720") + ".mp4")
title = "Meet the cast" if cast else "Eight Ways Home"
games = [
    "Highwire Post",
    "The Bellfounder’s Debt",
    "Lungsea",
    "Errata House",
    "The Last Understudy",
    "Orchard Overdrive",
    "Gloam Wrangler",
    "Nightjar Salvage",
]
if cast:
    times = [0, 2, 8, 14, 20, 26, 32, 38, 44, 50, 56]
    names = [title, *games, "Nearby Arcade"]
    lanes = [
        ("Score", "portrait-music"),
        ("Effects", "portrait-foley"),
        ("Voices", "portrait-dialogue"),
    ]
else:
    times = [0, 6, 14, 22, 30, 38, 46, 54, 62, 70, 76.25, 84]
    names = ["The mapmaker", *games, "One more stamp", "Nearby Arcade"]
    lanes = [
        ("Score", "music"),
        ("Game effects", "game-effects"),
        ("Desk sounds", "foley"),
        ("Narrator", "narrator"),
    ]
if args.stems:
    sound = [(name, args.stems / (k + ".wav")) for name, k in lanes]
else:
    sound = [("Stereo mix", video)]
for file in [vtt, video, *[path for _, path in sound]]:
    if not file.is_file():
        raise FileNotFoundError(file)


def reference(path):
    return "//" + Path(os.path.relpath(path.resolve(), destination)).as_posix()


def frame(sec):
    return 1 + int(sec * 30 + 0.5)


def seconds(code):
    h, m, s = code.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = title
scene.render.fps = 30
scene.render.fps_base = 1
scene.frame_start = 1
scene.frame_end = frame(times[-1]) - 1
scene.render.resolution_x, scene.render.resolution_y = (
    (720, 1280) if cast else (1280, 720)
)
scene.render.resolution_percentage = 100
scene.render.use_sequencer = True
scene.render.use_file_extension = True
scene.render.image_settings.file_format = "FFMPEG"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "HIGH"
scene.render.ffmpeg.audio_codec = "AAC"
scene.render.ffmpeg.audio_bitrate = 192
scene.render.ffmpeg.audio_mixrate = 48000
scene.render.ffmpeg.audio_channels = "STEREO"
scene.render.filepath = "//renders/" + tag + "-cut"
scene.view_settings.view_transform = "Standard"
scene.sequencer_colorspace_settings.name = "sRGB"
scene.sync_mode = "AUDIO_SYNC"
seq = scene.sequence_editor_create()
rows = seq.strips
picture = len(sound) + 1
caption = picture + 1
channel_names = [n for n, _ in sound] + ["Picture", "English CC"]
for n, value in enumerate(channel_names, 1):
    seq.channels[n].name = value


# The chapter boundaries all refer to the same edit master, in frames.
# Each strip keeps the full available handles on either side for a new cut.
def trim(strip, start, end, lane, color):
    if strip.frame_final_end < end:
        raise ValueError(
            f"Short track for {strip.name}: {strip.frame_final_end} / {end}"
        )
    strip.frame_final_start = start
    strip.frame_final_end = end
    strip.channel = lane
    strip.color_tag = color
    strip.select = False
    assert (strip.frame_final_start, strip.frame_final_end, strip.channel) == (
        start,
        end,
        lane,
    )


for i, name in enumerate(names):
    begin, end = map(frame, times[i : i + 2])
    label = f"{i + 1:02}  {name}"
    scene.timeline_markers.new(label, frame=begin)
    tone = f"COLOR_{[4, 1, 3, 5, 7, 2, 3, 6, 8, 4, 1][i]:02}"
    movie = rows.new_movie(label, str(video.resolve()), caption + 1, 1)
    if abs(movie.fps - 30) > 0.001:
        raise ValueError("Use the 30 fps release master.")
    trim(movie, begin, end, picture, tone)

    movie.filepath = reference(video)

# A continuous strip per bus avoids short overlaps when the mixer's audio
# buffer spans a chapter boundary. Picture edits can slip over the same bed.
for n, (kind, path) in enumerate(sound, 1):
    strip = rows.new_sound(kind, str(path.resolve()), n, 1)
    strip.show_waveform = True
    strip.volume = 1
    strip.sound.name = kind
    color = f"COLOR_{[4, 3, 5, 6][n - 1]:02}"
    trim(strip, 1, scene.frame_end + 1, n, color)
    strip.sound.filepath = reference(path)

# Convert the external captions to an optional, independently editable text layer.
raw = vtt.read_text(encoding="utf-8-sig")
blocks = re.split(r"\n\s*\n", raw.strip())
if blocks[0] != "WEBVTT":
    raise ValueError(vtt)
for i, block in enumerate(blocks[1:]):
    timing, *lines = block.splitlines()
    ink = "\n".join(lines)
    start, end = [frame(seconds(code)) for code in timing.split(" --> ")]
    text = rows.new_effect(
        f"CC {i + 1:02} · {lines[0][:41]}", "TEXT", caption, start, frame_end=end
    )
    text.font_size = 26 if cast else 33
    text.text = "\n".join(
        textwrap.fill(line, width=37 if cast else 57, break_long_words=False)
        for line in lines
    )
    text.alignment_x = "CENTER"
    text.anchor_x = "CENTER"
    text.anchor_y = "BOTTOM"
    text.location = (0.5, 0.158 if cast else 0.079)
    text.use_box = True
    text.box_margin = 0.013
    text.box_color = (0.012, 0.019, 0.028, 0.91)
    text.use_shadow = False
    text.color_tag = "COLOR_08"
    text.select = False
    assert text.channel == caption and text.frame_final_end <= scene.frame_end + 1
seq.channels[caption].mute = True
assert len(blocks) == (20 if cast else 32)
copy = bpy.data.texts.new(vtt.name)
copy.write(raw)
notes = bpy.data.texts.new("Edit notes")
notes.write(f"""{title} · Nearby Arcade

{scene.frame_end} frames at 30 fps. The picture is cut at chapter markers. The soundtrack runs continuously to preserve musical transitions. To rearrange dialogue, split your audio tracks at the matching markers and audition the joins. The titles, overlays and touch indicators are part of the recorded picture.

English CC starts muted. Unmute that channel for open captions or edit the individual text strips. The WebVTT source is also in the Text Editor. If you change timing, update the external file for web playback.

Media paths are relative to this file. Render to the renders subfolder. Press Home in the timeline to frame the edit.
Eight Ways Home by nearbycoder · https://games.nearbycoder.com/eight-ways-home/
Original media, to the extent rights apply, CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/
""")
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.type = "SEQUENCE_EDITOR"
        editor = area.spaces.active
        editor.view_type = "SEQUENCER_PREVIEW"
        editor.show_region_channels = True
        editor.show_seconds = True
        editor.show_region_ui = False
        editor.show_markers = True
    elif area.type == "PROPERTIES":
        area.spaces.active.context = "OUTPUT"
bpy.context.workspace.name = "Edit"
seq.active_strip = next(
    s for s in rows if s.type == "MOVIE" and s.frame_final_start == 1
)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(
    filepath=str(save), relative_remap=False, check_existing=False, compress=True
)
print(
    "Timeline ready",
    save.name,
    len(names),
    "chapters",
    len(rows),
    "strips",
    scene.frame_end,
    "frames",
)
