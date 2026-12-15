# Sources index — external, in oneClick-wiki

The sources themselves live **outside this repo**, in the sibling folder
`../oneClick-wiki/` (from the repo root):

- `../oneClick-wiki/raw/sources/` — 27 raw files (20 PDF + 7 MD): papers, reports, articles
- `../oneClick-wiki/wiki/sources/` — 15 curated source pages built from the raw files above
- `../oneClick-wiki/schema.md` — how wiki source pages are written

**Local copies:** all 27 raw files were copied here on 2026-12-14 into
[`papers/`](papers/) (gitignored, hash-verified against the originals,
filenames preserved). The wiki originals remain canonical — if a copy
and its original ever differ, re-copy from the wiki.

This folder otherwise **points at** them. Start with
[`inventory.md`](inventory.md): every raw file mapped to its wiki page
(or flagged unprocessed), with counts and known problems (one duplicate
raw file, 7 filenames containing a literal newline).

Then: BibTeX for the processed/cited sources is in
[`../paper/references.bib`](../paper/references.bib); cite those keys in
`../paper/manuscript.md`.

Current state (2026-12-14): **all 27 raw files processed** (backlog
cleared) — 33 wiki source pages total (26 from these raws, Petter
shared by the duplicate pair; +7 from `Research/RRL/`). `references.bib`
holds 46 entries (incl. F8 records Salloum/Raralio + RA statutes, which
have no wiki page/local PDF; plus the 2026-12-14 second-pass additions
— see [`literature-findings-summary-2026-12-14.md`](literature-findings-summary-2026-12-14.md)).
The anonymous Tulunan manuscript has a
wiki page but deliberately **no BibTeX entry** (no authors/year/venue
in source — uncitable). Discrepancies found during processing are in
[`citation-audit-2026-12-14.md`](citation-audit-2026-12-14.md) §G.
