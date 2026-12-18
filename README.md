# Mochi: jelly AI agent concept site

**Live:** https://mochi-agent-theta.vercel.app

A playful one-page site. A soft jelly character, drawn live in WebGL 2, squishes into different shapes (writer, designer, lawyer…), lets you pull pieces off it, and splits into a crew as you scroll.

## Run it

It uses plain HTML, CSS and JS, with no build step. Serve the folder over HTTP:

```bash
python -m http.server 5181
# then open http://localhost:5181
```

## Files

| File | What it does |
|---|---|
| `index.html` | Page structure: hero, shapes reel, day story, crew split, safety, FAQ, final ask |
| `css/style.css` | Theme colours (one flavour per section, tweened with `@property`), jelly letters, layout |
| `js/data.js` | **All text**: the 16 roles, keywords, day story, safety prompts and FAQ. Edit here to rename or re-skin |
| `js/jelly.js` | WebGL 2 engine: a ray-marched shader with 16 SDF shapes, smooth-min goo, bead eyes and spring physics |
| `js/gel.js` | The wobbly SVG outline on buttons, bubbles and input bars (a ring of springs) |
| `js/main.js` | Wires the sections together: morphing, pulling pieces, reel drag, scroll-driven crew split, theme switching |

## Things to try

- Type a job in the hero box (`lawyer`, `coffee`, `teacher`…). It morphs, and the page colour changes with it.
- Click the blob to poke it. Drag it to pull a piece off (up to 4). Tap a piece to change it, or drag it back to merge.
- Drag the shapes row, or use the arrows.
- Scroll slowly through the "crew" section to see it split into four and merge back.
- Hover over the big headings: each letter wobbles.

## Owner

Designed and built by **Rohit Kumar**: [GitHub](https://github.com/Rohitjangra786) · [LinkedIn](https://www.linkedin.com/in/rohitjangra786)
