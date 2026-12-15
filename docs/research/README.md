# Research — OneClickCredentials thesis/paper

The paper lives in this repo. The sources do **not** — their canonical
home is the sibling wiki next to this repo:

```
OneClickCredentials/                 <- this repo (public, git)
oneClick-wiki/                       <- sibling folder, NOT a git repo
  raw/sources/                       27 source files (20 PDF + 7 MD)
  wiki/sources/                      33 curated source pages (the notes)
  wiki/concepts/                     9 concept pages
  schema.md                          wiki page conventions
```

Reference it from the repo root as `../oneClick-wiki/`. Local working
copies of the 27 raw sources were added 2026-12-14 under
`sources/papers/` (gitignored, hash-verified) — the wiki originals
remain canonical; no second notes system.

## Layout in this repo

```
docs/research/
  paper/         The thesis/paper — the only place prose is edited here.
    manuscript.md
    references.bib
    figures/
    exports/     Compiled manuscript.pdf (generated, gitignored)
  sources/       Index into the external wiki + local working copies.
    README.md
    inventory.md   Every raw file in ../oneClick-wiki/raw/sources/ mapped
                   to its wiki source page, or flagged unprocessed.
    papers/        Local-only copies of the 27 raw sources (gitignored).
```

## Workflow

1. **Add a source** to `../oneClick-wiki/raw/sources/`, then process it
   into `../oneClick-wiki/wiki/sources/` following that wiki's
   `schema.md` (`author-year-slug.md`, frontmatter, listed in
   `wiki/index.md`).
2. **Index it here**: add/update its row in `sources/inventory.md` and
   a BibTeX entry in `paper/references.bib`.
3. **Write**: cite it in `paper/manuscript.md` by BibTeX key
   (e.g. `[@petter2008]`). Claims should trace back to a wiki source page.
4. **Remove**: drop the inventory row + BibTeX entry here, remove its
   citations/claims from the manuscript, and delete/archive the raw
   file and wiki page in `oneClick-wiki/` if the source is truly out.

## Git policy

- **This repo commits**: `manuscript.md`, `references.bib`, `figures/`,
  and the maps in `sources/` — all text, diffable, tiny.
- **Never commit here**: source PDFs/MDs. Canonical originals stay in
  `oneClick-wiki/raw/` (outside this public repo, avoiding publisher-
  copyright redistribution and repo bloat). The local copies in
  `sources/papers/` (added 2026-12-14, SHA-256-verified) are gitignored
  — as is the generated `paper/exports/*.pdf`.
- `oneClick-wiki/` itself is not under git; back it up separately.
