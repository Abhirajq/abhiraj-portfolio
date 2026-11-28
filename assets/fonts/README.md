# Fonts for generated images

Static TTF subsets used only by `src/app/opengraph-image.tsx` and `src/app/apple-icon.tsx`. The OG image renderer (Satori) can't read the variable WOFF2 files that `next/font` serves to browsers.

| File | Family | Instance |
| --- | --- | --- |
| `Archivo-Condensed-ExtraBold.ttf` | Archivo | `wdth` 68, `wght` 800 |
| `Archivo-Regular.ttf` | Archivo | `wdth` 100, `wght` 400 |
| `JetBrainsMono-Medium.ttf` | JetBrains Mono | `wght` 500 |

Each file was downloaded from the Google Fonts CSS2 API with a `text=` subset covering printable ASCII plus `· – — § é ’ “ ” ↗ → × ✓`. If the image text gains characters outside that set, download the fonts again with those characters added.

Licensing: both families are under the SIL Open Font License 1.1. The licenses are in `OFL-Archivo.txt` and `OFL-JetBrainsMono.txt`.
