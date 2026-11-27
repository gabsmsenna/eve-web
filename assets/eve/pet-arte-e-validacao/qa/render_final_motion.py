from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
atlas = Image.open(root / "final/spritesheet-extended.png").convert("RGBA")
frames_root = root / "final/frames"
previews = root / "final/previews"
previews.mkdir(parents=True, exist_ok=True)
states = (
    ("idle", 6), ("running-right", 8), ("running-left", 8),
    ("waving", 4), ("jumping", 5), ("failed", 8),
    ("waiting", 6), ("running", 6), ("review", 6),
)

def cell(row, index):
    x, y = 192 * index, 208 * row
    return atlas.crop((x, y, x + 192, y + 208))

def on_dark(sprite, label=None):
    panel = Image.new("RGBA", (192, 230 if label else 208), "#22202a")
    panel.alpha_composite(sprite)
    if label:
        ImageDraw.Draw(panel).text((9, 214), label, fill="white")
    return panel.convert("RGB")

def write_gif(name, frames, durations):
    frames[0].save(previews / name, save_all=True, append_images=frames[1:],
                   duration=durations, loop=0, disposal=2, optimize=False)

showcase = []
for row, (state, count) in enumerate(states):
    directory = frames_root / state
    directory.mkdir(parents=True, exist_ok=True)
    for index in range(count):
        frame = cell(row, index)
        frame.save(directory / f"{index:02d}.png")
        showcase.append(on_dark(frame, state))
write_gif("Eve-todos-os-estados.gif", showcase, 150)
jump = [cell(0, 0), cell(0, 1), *(cell(4, i) for i in range(5)), cell(0, 0)]
write_gif("Eve-salto.gif", [on_dark(frame) for frame in jump], [230, 180, 110, 110, 140, 110, 140, 250])
look = [on_dark(cell(row, index)) for row in (9, 10) for index in range(8)]
write_gif("Eve-direcoes.gif", look, 130)
selected = [(0, 3, "Repouso"), (3, 1, "Aceno"), (4, 2, "Salto"), (7, 3, "Trabalho")]
stills = Image.new("RGB", (192 * len(selected), 230))
for slot, (row, index, label) in enumerate(selected):
    stills.paste(on_dark(cell(row, index), label), (slot * 192, 0))
stills.save(previews / "Eve-quatro-poses.png")
