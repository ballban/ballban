# AGENTS.md

Guidelines for working in this multilingual resume repository.

## Architecture

- **Single source of truth**: `data/en.yaml`, `data/ja.yaml`, `data/kr.yaml`, and `data/cn.yaml` (strictly validated against `schema/resume.schema.json`).
- **Template & styles**: `templates/resume.hbs` (Handlebars) and `templates/style.css` (dark-mode responsive screen styles + A4 white-background `@media print` PDF styles).
- **Build pipeline** (`scripts/`, ESM Node.js >= 20):
  - `validate.mjs` — Validates all `data/*.yaml` files with Ajv (JSON Schema Draft 2020-12).
  - `build.mjs` — Renders static HTML into `dist/` and copies `templates/style.css` to `dist/style.css`:
    - `en.yaml` → `dist/index.html` (`./style.css`, `./pdf/Dabin_Jung_Resume_EN.pdf`)
    - `ja.yaml` → `dist/ja/index.html` (`../style.css`, `../pdf/Dabin_Jung_Resume_JA.pdf`)
    - `kr.yaml` → `dist/kr/index.html` (`../style.css`, `../pdf/Dabin_Jung_Resume_KR.pdf`)
    - `cn.yaml` → `dist/cn/index.html` (`../style.css`, `../pdf/Dabin_Jung_Resume_CN.pdf`)
  - `generate-pdf.mjs` — Serves `dist/` on an ephemeral local port (`127.0.0.1:0`) and uses Playwright Chromium (`media: 'print'`, `format: 'A4'`, `preferCSSPageSize: true`) to export PDFs into `dist/pdf/`.
- **GitHub Profile README**: Keep root `README.md` intact; it powers the GitHub Profile page.
- **Deployment**: `.github/workflows/deploy.yml` builds and deploys `dist/` to GitHub Pages (`https://ballban.github.io/ballban/`) on push to `main` or manual `workflow_dispatch`.

## Commands

```bash
npm run validate    # Validate data/*.yaml against schema/resume.schema.json
npm run build       # Render HTML and copy CSS into dist/
npm run pdf         # Export EN/JA/KR/CN A4 PDFs into dist/pdf/
npm run build:all   # Run validate, build, and pdf in sequence
```

## Conventions

- **Relative paths only**: Keep all stylesheet, language switcher, and PDF download links relative so the site works both locally and under the `/ballban/` GitHub Pages subpath.
- **Schema parity**: Update all four locale files together whenever modifying structure or `schema/resume.schema.json`. Keep localized UI labels inside each YAML file under `ui`.
- **Print & PDF layout**:
  - Do not commit `dist/` or `node_modules/`.
  - Keep `.no-print` elements hidden in print/PDF mode.
  - Preserve `break-inside: avoid` on `.experience-entry`, `.entry-header`, `.project`, and compact non-experience items, and `break-after: avoid` on headings so headers are never orphaned across page breaks.
  - Maintain CJK-compatible font fallbacks and install `fonts-noto-cjk` in Linux CI.
- **Verification**: After changing YAML, templates, or CSS, run `npm run build:all` and visually inspect the generated PDFs in `dist/pdf/`.
- **Package note**: `js-yaml` v5 is ESM-only and uses named exports (`import * as yaml from 'js-yaml'`).
