#!/usr/bin/env python3
"""Calibrate the floor-by-floor picker for a new project's building render.

Usage: python3 tools/calibrate_facade.py spec.json

spec.json (all coordinates are pixels of the render image):
{
  "project_id": "<project uuid>",
  "image": "public/facades/<name>.jpg",          # copy the render there first
  "floors": ["ground", "1", "2", "3"],           # from the bottom up; use the same keys as the apartments screen
  "slabs": [[yL, yR], [yL, yR], ...],             # floors+1 slab lines from the ground up: y at the building's left and right edge
  "x_left": 370, "x_right": 915,                  # left and right edge of the building on the render
  # OR, for a building seen in perspective (two faces), instead of slabs/x_left/x_right:
  "lines": [[[x, y], [x, y], ...], ...]           # floors+1 polylines from the ground up, each left to right through the corner
  "rail_x": 1040                                  # optional: x of the floor-number rail (default 200px from the right edge)
}

Writes src/data/facades/<project id>.json (picked up automatically, no code change) and a preview PNG
(tools/out/<project id>-preview.png) with every floor band drawn. Open the preview and nudge the numbers until each band sits on its floor.
"""
import json, os, sys
from PIL import Image, ImageDraw

spec = json.load(open(sys.argv[1]))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img = Image.open(os.path.join(root, spec["image"]))
W, H = img.size
floors = spec["floors"]
bands = {}
if "lines" in spec:
    # Perspective buildings: every slab line is a polyline [[x, y], ...] left to right that follows the building's faces
    # (e.g. left face, corner, right face). A band is the area between two neighbouring lines.
    lines = spec["lines"]
    assert len(lines) == len(floors) + 1, "need floors+1 lines"
    xs = [x for line in lines for x, _ in line]
    xl, xr = min(xs), max(xs)
    for i, key in enumerate(floors):
        pts = list(lines[i + 1]) + list(reversed(lines[i]))
        bands[key] = " ".join(f"{round(x)},{round(y)}" for x, y in pts)
else:
    xl, xr = spec["x_left"], spec["x_right"]
    slabs = spec["slabs"]
    assert len(slabs) == len(floors) + 1, "need floors+1 slab lines"
    for i, key in enumerate(floors):
        (bl, br), (tl, tr) = slabs[i], slabs[i + 1]  # bottom slab, top slab
        pts = [(xl, tl), (xr, tr), (xr, br), (xl, bl)]  # top edge first, then bottom edge (right to left)
        bands[key] = " ".join(f"{round(x)},{round(y)}" for x, y in pts)

count = lambda n: [round(xl + (xr - xl) * (j + 1) / (n + 1)) for j in range(n)]
config = {
    "image": "/" + spec["image"].replace("public/", "", 1),
    "width": W,
    "height": H,
    "bands": bands,
    "pins": {str(n): count(n) for n in (1, 2, 3, 4)},
}
if "rail_x" in spec:
    config["railX"] = spec["rail_x"]

out = os.path.join(root, "src/data/facades", spec["project_id"] + ".json")
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump(config, open(out, "w"), indent=1)

prev = img.convert("RGBA")
for i, (key, poly) in enumerate(bands.items()):
    layer = Image.new("RGBA", prev.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    pts = [tuple(map(int, p.split(","))) for p in poly.split(" ")]
    draw.polygon(pts, fill=(224, 194, 122, 60 + 40 * (i % 2)))
    draw.line(pts + [pts[0]], fill=(255, 220, 120, 255), width=max(2, W // 600))
    draw.text((pts[0][0] + 8, pts[0][1] + 6), key, fill=(255, 255, 255, 255))
    prev = Image.alpha_composite(prev, layer)
os.makedirs(os.path.join(root, "tools/out"), exist_ok=True)
prev_path = os.path.join(root, "tools/out", spec["project_id"] + "-preview.png")
prev.convert("RGB").save(prev_path)
print("wrote", out, "and", prev_path)
