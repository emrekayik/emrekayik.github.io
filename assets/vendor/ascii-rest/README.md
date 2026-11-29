# Local ascii.rest assets

Upstream: https://github.com/bas3line/ascii by bas3line, MIT licensed.
The served modules, all seven pieces used by this site, four animated SVG banners,
and the glyph fallback font were retrieved from https://ascii.rest on 2026-11-29.
`upstream.json` records each original URL and SHA-256 before local changes. The
repository HEAD recorded there is provenance; it does not establish the deployed
CDN revision. Keep `LICENSE` with this code. The JetBrains Mono subset retains its
SIL Open Font License in `fonts/OFL.txt` (upstream license source:
https://github.com/JetBrains/JetBrainsMono/blob/master/OFL.txt).

Local changes:

- `library.js` exposes every existing site scene and the footer cat through local
  imports. `ascii.js` resolves its fallback font relative to the module URL.
- `mount.js` paints the full background once on startup/resize, skipping redundant
  per-cell clears on those full paints; dirty-frame erasing is unchanged. This
  removes 20,000 extra canvas clear/fill calls for a 200x100 scene's first paint.
  A fixed scene ground color is parsed once instead of on every frame.
- `pieces/night-coast.js` caches terrain/tree profiles, fixed moon/lamp distances,
  fixed light falloff and reflection profiles in Float64 arrays. Sky noise is
  computed only for sky rows. Dynamic clouds, waves, stars and the lighthouse
  remain animated. Resolution, palettes, default 15fps, visibility pausing,
  reduced-motion support and responsive sizing are retained. Additional lighting
  arrays consume about 1.28MB for the active night-coast scene.
- `banners/` contains the original animated SVG bytes, including both color schemes
  and both responsive sizes; it does not turn the animations into still images.

## Validation

Run `node --test test/ascii_test.mjs test/site_ui_test.mjs` from the project root.
`test/fixtures/ascii_frames.json` contains character-string + color-index SHA-256
hashes captured from the unmodified upstream factories, in timestamp order.
The test compares all seven local pieces at 0, 1/15, 1, 4, 8 and 12 seconds.
Renderer tests check the first paint and dirty-cell updates, and that hidden tabs
and off-screen elements still pause/resume.

For a repeatable CPU comparison, download the original URL recorded in
`upstream.json` to a temporary file, then run:

```
node scripts/benchmark-ascii.mjs /path/to/original/night-coast.js
```

The script verifies the original's SHA-256 and alternates five samples, each with
100 warmup and 240 measured frames at 15fps timestamps. Short local timing runs varied with JIT warmup and machine load, so they are
not used as a browser speedup claim. A deterministic call-count comparison at
1 second with the original piece reduced square-root calls from 39,870 to zero
and exponential calls from 99,835 to 39,045 per frame, while character and color
hashes remained identical. The canvas first-paint test verifies that redundant
per-cell background clears are removed. Node factory/frame timings do not measure
canvas rasterization, TBT, LCP or a Lighthouse score; validate browser performance
separately with a fixed scene.
