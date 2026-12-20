# Adding a new project to Gold View

1. **Logo** – put `public/project-logos/<project id>.png` (transparent background). The light gold/ivory version for the dark look is made automatically in the browser. To override it with a hand-made one, add `<project id>-light.png` next to it.
2. **Home page** – every project with a hero image gets the building + floor picker. Until its render is calibrated the picker works from the slider and the floor panel only.
3. **Floor-by-floor highlight** – copy the render to `public/facades/`, write a spec (see the top of `tools/calibrate_facade.py`), run `python3 tools/calibrate_facade.py spec.json`, open `tools/out/<id>-preview.png`, nudge the numbers until each band sits on its floor. The result lands in `src/data/facades/<project id>.json` and is picked up automatically.
