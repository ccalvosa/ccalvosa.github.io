# ccalvosa.github.io

Source of [ccalvosa.github.io](https://ccalvosa.github.io), built with
[Quarto](https://quarto.org). GitHub Pages serves the rendered `docs/` folder.

## Layout

| Path | What it is |
| --- | --- |
| `*.qmd` | English pages: home, research, publications, talks & media, about |
| `es/*.qmd` | Spanish pages, same file names |
| `data/publications.yml` | Every paper and chapter. The publication lists, counts and topic filters are generated from it |
| `_templates/` | Listing templates for the publication list and the home page highlights |
| `_partials/header-*.html` | Site header and menu for each language |
| `theme.scss` | Base layout and components |
| `skewt.scss`, `skewt-dark.scss` | Skew-T look: colours and type, light and dark |
| `js/site.js` | Current-page marker, language switch, dark-mode button, publication filter |
| `js/skewt.js` | Draws the home-page Skew-T and hodograph from `js/sounding.js` |
| `tools/extract_sounding.py` | Builds `js/sounding.js` from ERA5 model-level NetCDF files |

## Common edits

- **New paper**: add an entry at the top of `data/publications.yml`. Set
  `featured: true` (and remove it from an older one) to show it on the home page.
- **Text changes**: edit the page in both `*.qmd` and `es/*.qmd`.
- **New CV**: replace `files/CarlosCalvoSancho_CV.pdf`.
- **Another sounding on the home page**:
  `python3 tools/extract_sounding.py "<data_dir>/{}_<event>_<YYYYMMDDHH00>.nc" js/sounding.js`,
  then update the caption in `index.qmd` and `es/index.qmd`.

The previous design (supercell photo and radar reflectivity scale) is kept on
the `radar` branch.

## Build

```bash
quarto render     # writes docs/
quarto preview    # live preview while editing
```

Commit `docs/` together with the sources; that is what GitHub Pages publishes.
