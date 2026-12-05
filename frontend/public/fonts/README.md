# Font assets — v0.19.5

The running CRM uses **Port Sans Regular (400)**, loaded from a local WOFF2 asset via `@font-face` in `src/index.css`. The source archive does **not** include the font binary.

**Before running the app**, copy the original font file you provided, `PortSans-Regular.woff2`, into:

```
public/fonts/PortSans-Regular.woff2
```

The resulting asset URL is `/fonts/PortSans-Regular.woff2`. The CRM no longer requests Inter from Google Fonts. If the local file is missing, the browser falls back to Helvetica Neue / Arial / sans-serif. Existing `font-synthesis:none` remains active; no bold or italic faces are synthesized.

**Numeral note (v0.19.5):** Use Port Sans proportional numerals. The font’s tabular alternate for `1` has a bottom foot, whereas the default proportional `1` does not.
