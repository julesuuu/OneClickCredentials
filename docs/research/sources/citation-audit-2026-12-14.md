# Citation audit — 2026-12-14

Scope: `paper/references.bib` (15 entries), the manuscript Bibliography
in `paper/manuscript.md` (## BIBLIOGRAPHY … ## CHAPTER III, ~29 entries),
in-text citations in Chapters I–II, and claim support (Rule 4) against
the local PDFs/MDs now in `sources/papers/`.

Method: `citation-verification` skill
(`verify_citations.py` → Crossref / DataCite / OpenAlex / arXiv), plus
manual OpenAlex record checks where a DOI resolved to the wrong work,
plus `pdftotext` claim checks against local sources. A reference is
verified only when title + first author + year agree with the record.

## A. references.bib (script audit)

Result: 9 verified, 3 found-add-DOI, 1 mismatch, 1 not-found, 4 uncertain
(arXiv rate-limited; all grey literature, existence confirmed locally).

| Key | Status | Problem / evidence | Action |
|---|---|---|---|
| mata2024 | **mismatch** | Title in .bib abbreviates “…sustainable BIM adoption in the {AEC} Industry”; Crossref record for 10.1016/j.ssaho.2024.100967 reads “…sustainable building information modeling adoption in the architecture, engineering, and construction industry…” (similarity 0.89). Authors/year agree; local PDF p.1 title matches the record verbatim. | Proposed fix F1 (awaiting confirmation) |
| salisu2019 | verified | — | None. Note manuscript Bibliography says 2020 — see §B |
| bringula2017 | found-add-doi | Unambiguous Crossref match | **Applied:** doi 10.25147/ijcsr.2017.001.1.02 |
| mackay2026 | verified | — | None |
| rnl2025 | uncertain | No index match; arXiv rate-limited. Grey report — local copy `ED675519.pdf` in papers/ | Keep as ERIC report; no DOI expected |
| petter2008 | verified | — | None (manuscript bib volume wrong — §B) |
| kayanja2025 | verified | — | None |
| almaiah2019 | verified | — | None |
| vanderschaaf2021 | found-add-doi | Unambiguous match. OpenAlex record for 10.1109/tem.2021.3053966 lists **3 authors**: Hans VanDerSchaaf, Tugrul Unsal Daim, Nuri Başoğlu — .bib (and manuscript bib) list only VanDerSchaaf; in-text trio is correct. **Recheck caveat:** with the DOI added, Crossref flags year mismatch (bib/in-text 2021 = online-first year, DOI suffix 2021; Crossref record year 2023 = issue year; OpenAlex says 2021). Keep 2021 + DOI consistently — a known online-vs-issue discrepancy, not a wrong paper | **Applied:** doi 10.1109/tem.2021.3053966. Proposed fix F3 (authors) |
| andersen2024 | uncertain | Signpost blog; local MD in papers/ | Keep as blog/website citation |
| beam2025 | not-found (indexes) | No Crossref/OpenAlex/arXiv record. Local AACRAO clipping exists (papers/, URL + published 2025-11-11 in frontmatter; author field blank in clipping, site returns 403 to fetchers) | Grey literature; “Jennifer Beam” attribution **unverified** — confirm from the page itself |
| mwale2024 | verified | — | None |
| purcia2022 | found-add-doi | Crossref match; DOI matches manuscript bib | **Applied:** doi 10.54536/ajmri.v1i4.447 |
| qless2025 | uncertain | QLess blog; local MD in papers/. Year inconsistent across manuscript (in-text 2021, bib “n.d.”, here 2025) | Proposed fix F6 (unify as n.d. + URL) |
| sacristia_nd | uncertain | No index match; local PDF in papers/; year not stated in source | Keep “n.d.” flagged |

## B. Manuscript Bibliography DOIs

All 9 manuscript-only DOIs resolve (script `--doi`): Fachlevi et al. →
10.61987/jemr.v4i6.1574 ✓, Falebita → 10.48550/arXiv.2211.00072 ✓,
Munawarah & Handy → 10.32764/newton.v4i1.4575 ✓, Abang et al. →
10.1109/iCORE58172.2022.00024 ✓, Bacud & Siddayao →
10.56648/aide-irj.v8i1.110 ✓, Dey et al. → 10.48550/arXiv.1707.02435 ✓,
Flores (book) → 10.53378/10.25.009 ✓, Pagay-Cierva et al. →
10.47772/IJRISS.2025.905000212 ✓, and Mata → 10.1016/j.rineng.2024.102315
**resolves to the WRONG paper** (see below).

- **Mata et al. — wrong DOI (critical).** Manuscript bib cites
  10.1016/j.rineng.2024.102315, which resolves (OpenAlex/Crossref) to
  “Numerical simulation and stability analysis of radiative magnetized
  hybridized ferrofluid flow…” (Results in Engineering; Deebani et al.).
  Correct DOI for the cited BIM paper: **10.1016/j.ssaho.2024.100967**
  (Social Sciences & Humanities Open; Mata, Ancheta, Batucan,
  Gonzales, 2024 — matches local PDF p.1). Proposed fix F2.
- **Petter et al. volume:** manuscript bib “17 (3)” vs verified record
  17(2), 236–263. Proposed fix F4.
- **Salisu year:** manuscript bib 2020 (5(4): 289–293) vs verified
  record year 2019. Proposed fix F5.
- **Flores book listed twice** (once without DOI under “BOOK”, once in
  Local Literature with DOI). Keep the DOI entry. Proposed fix F6 (dup).
- **Eludire URL is broken** (spaces injected: “Design_an d_Implementation…”).
- QLess entry lacks a year (“n.d.”) while in-text cites “QLess (2021)”.

## C. In-text ↔ Bibliography consistency (Chapters I–II)

Missing Bibliography entries (cited in text, absent from bib, no local PDF):
**Salloum et al. (2019)**, **Stover and Brown (2021)**,
**Nagrama, Cabatuan, and Sereño (2023)**, **RSIS International (2022)**.
Also Ch. I: “BMI Imaging Systems (2025)” has no bib entry.

Author-form errors:
- “(Sydney, 2024)” — Sydney is the author’s *given* name (Sydney Andersen,
  Signpost). Cite as Andersen (2024) / Signpost (2024).
- “Kizito and Nwabueze (2019)” — first author’s surname is **Uka**
  (Uka, Kanayo Kizito). Cite as Uka & Nwabueze.
- “Purcia, Velarde, and Marbibi (2022)” — source PDF + bib have only
  Purcia & Velarde. “Marbibi” appears nowhere; remove.
- VanDerSchaaf solo in both bibliographies vs trio in text/record (F3).
- Ch. I “Taylor & Francis (2025)” cites a *publisher*, not authors
  (the sentence paraphrases Kayanja et al.’s Cogent Education paper).

Listed in Bibliography with no in-text citation found in Ch. I–II:
Almaiah & Alismaiel (2019), Beam/AACRAO (cited corporately as “AACRAO,
2025” in Ch. I), Dey et al. (2017), Abang et al. (2022), Mata et al.
(2024), Salisu (2019). Mackay et al. (2026) is discussed in Local
Literature’s closing paragraph without a citation.

## D. Claim support (Rule 4) vs local sources

Supported:
- Petter et al. (2008) six D&M dimensions — matches paper/review.
- Sydney/Signpost “majority prefer online booking” — local MD: 67% of
  *healthcare patients* prefer online booking (Zippia/Solutionreach).
  Manuscript generalizes to institutional users; add the healthcare scope.
- QLess 24/7 access + reminders reduce no-shows — present in local MD
  (vendor blog: treat as vendor claim, not independent evidence).
- VanDerSchaaf et al. (2021) 1,841 responses; effort expectancy +
  social influence critical; basic tech skills → effort expectancy —
  verbatim in local MD abstract/findings.
- Fachlevi et al. (2025) barriers (budgets, resistance, skill gaps,
  infrastructure) + information professionals as change agents —
  verbatim in local PDF abstract.
- Abdul Rahman et al. (2022) e-CRS reduces redundant paperwork —
  present in local PDF (“eliminate redundant paperwork”). “Malaysia” /
  “centralized” wording not located in extracted text (affiliations only).
- Falebita (2022) encryption/authentication mechanisms — Laravel
  security list present in local PDF.
- Purcia & Velarde (2022) three PH private universities, digitization
  basis — matches local PDF title/abstract (authors: 2, not 3).

Partial / overstated:
- Mwale & Phiri (2024) “collection rates” + “user-friendly” — not
  located in local clipping (abstract-level only; efficiency aim is).
- Bacud & Siddayao (2024) “vulnerable to data loss” — not located;
  retrieval complications/prolonged access *are* stated. “Maila” vs
  manuscript “Manila Rosario College” also inconsistent.
- Pagay-Cierva et al. (2025) high satisfaction — supported (90% affirm
  faults eliminated); “SMS significantly improved transparency” wording
  not directly located in findings text searched.
- Local Literature legal claims (RA 10173/2012, RA 11032/2018,
  RA 8792/2000) — numbers/years/titles correct in text; no bib entries
  for the statutes. Add Official Gazette citations from retrieved records.

Unsupported as written (local source contradicts or is silent):
- Munawarah & Handy (2024) “real-time transaction verification
  significantly reduces administrative burden” — “real-time”,
  “verification”, “manual”, “burden” all absent from the 6-page PDF text.
- Uka & Nwabueze (2019) “substantial reduction in processing time” —
  paper *expects* to “reduce paperwork” (design/objective paper, OOADM);
  no measured reduction reported.
- Falolo et al. (2022) “institutional readiness / organizational
  willingness are primary determinants” — not located in Falolo PDF
  (the word “readiness” occurs only inside its cited Asogwa 2013
  reference). Likely misattributed.

Unverifiable from local holdings (no PDF/MD + mostly no bib entry):
Kabir et al. (2015) TAM/UTAUT-frequency claims; Salloum et al. (2019);
Stover & Brown (2021); Anasan et al. (2025) King's College outcomes;
Nagrama et al. (2023); RSIS International (2022) Apayao procurement.

## E. Fixes applied during this audit (mechanical only)

- `references.bib`: added DOIs for bringula2017, vanderschaaf2021,
  purcia2022 (script `found-add-doi` suggestions). Recheck after
  editing: bringula2017 ✓ verified, purcia2022 ✓ verified,
  vanderschaaf2021 DOI resolves with a 2021-vs-2023 year flag (see §A),
  mata2024 still mismatch pending F1.
- Nothing else edited. No `% UNVERIFIED` annotations added — the four
  “uncertain” + beam2025 entries had their existence manually confirmed
  (or not) above; annotating them UNVERIFIED would now be inaccurate.

## F. Proposed fixes (F1–F8 applied 2026-12-14 after confirmation)

F1. references.bib `mata2024` title → record/PDF wording:
    “Exploring Technology Acceptance Model with System Characteristics
    to Investigate Sustainable Building Information Modeling Adoption in
    the Architecture, Engineering, and Construction Industry: The Case
    of the Philippines” (drop “{AEC} Industry” abbreviation).
F2. manuscript.md Bibliography: Mata DOI
    10.1016/j.rineng.2024.102315 → 10.1016/j.ssaho.2024.100967.
F3. VanDerSchaaf authors → VanDerSchaaf, Daim & Başoğlu (both bibs).
F4. Manuscript Petter entry: volume 17(3) → 17(2).
F5. Manuscript Salisu entry: 2020 → 2019.
F6. Remove duplicate Flores entry (keep DOI version); unify QLess as
    n.d. + URL (remove in-text “2021” unless a dated source is found).
F7. In-text author forms: Uka & Nwabueze (not Kizito); delete “Marbibi”;
    “Sydney, 2024” → Andersen/Signpost (2024); replace “Taylor &
    Francis (2025)” with the actual authors (verify intended source).
F8. Retrieve records (next search pass — not from memory) and add bib
    entries for: Salloum et al. 2019, Stover & Brown 2021, Nagrama et al.
    2023, RSIS International 2022, BMI Imaging Systems 2025, and the
    three RA statutes. Then soften/rewrite the unsupported claims in §D
    (Munawarah, Uka processing-time, Falolo readiness) to match sources.

**Status update (2026-12-14, after user confirmation):** F1–F7 applied
to `references.bib` + `manuscript.md`. Recheck: `mata2024` now
**verified**; `vanderschaaf2021` DOI resolves with only the
2021-online vs 2023-issue year flag (§A); `qless_nd` now reports
not-found in scholarly indexes (grey blog — existence confirmed by the
local QLess clipping in `sources/papers/`). Wrong strings confirmed
absent (`rineng`, `Marbibi`, “Kizito and Nwabueze”, “(Sydney, 2024)”,
“Taylor & Francis (2025)”, “17 (3)”, duplicate Flores).

**F8 completed (same day):** records retrieved via OpenAlex/Crossref and
added — Salloum et al. (2019, IEEE Access, 10.1109/ACCESS.2019.2939467,
verified) and Raralio et al. (2025, IJRSI, 10.51244/ijrsi.2025.120700132,
verified). No retrievable record found in Crossref/OpenAlex author +
title searches for “Stover and Brown (2021)”, the Nagrama/Cabatuan/
Sereño iCORE (2023) paper, or BMI Imaging Systems (2025) — those
attributions were **deleted** (Stover sentence, whole Nagrama
paragraph, BMI clause) rather than kept unverifiable. “RSIS
International (2022)” likewise has no matching record; the matching
Apayao procurement paper is Raralio et al. (2025), substituted with
author/year corrected. RA 8792 (2000), RA 10173 (2012), RA 11032 (2018)
added from Official Gazette pages fetched directly (script reports
not-found — statutes are not in scholarly indexes; Gazette is the
publisher record). Claim rewrites applied: Munawarah & Handy,
Uka & Nwabueze, Falolo et al. (to abstract-supported wording), plus
Bacud institution name (Maila, not Manila, Rosario College) and its
retrieval clause. `references.bib` then had 20 entries.

## G. Backlog-processing addendum (2026-12-14, later same day)

18 new wiki source pages created (11 wiki raws + 7 unique RRL PDFs;
RRL BIM PDF confirmed identical-text duplicate of the existing ssaho
article — no page). `wiki/index.md`/`wiki/log.md` updated; inventory
flipped to 27/27 matched; `references.bib` now 37 entries. Checker
run on the 17 new keys: wagan2025, pagaycierva2025, flores2025,
bacud2024, falebita2022, abang2022, taherdoost2018, feng2025 verified;
falolo2022 found-add-doi 10.53378/352867 (title-confirmed via
OpenAlex + Crossref, then applied); abdulrahman2022 uncertain
(record family token “Rahman” vs byline “Abdul Rahman” — same person,
title matches); fachlevi2025/mendoza2026/munawarah2024/mahmood2017
mismatch = author-family parsing variants only (DOI titles verified
via OpenAlex); alanazi2010, uka2019, adra2024 not-found in indexes
(local journals — PDFs on disk are the evidence, not fabrication).

Discrepancies for author decision (not auto-fixed in manuscript):
1. **Falebita:** wiki raw is the 2018 B.Sc. thesis (77 pp., Nigeria
   Police Academy); manuscript cites arXiv:2211.00072 (2022), verified
   separately via arXiv API. Distinct documents, similar title.
2. **Towards Improving E-Registration:** raw PDF is Alanazi et al.
   (2010, IJCIIS); manuscript Bibliography lists the same title under
   Isah & Adeshina (2015, IJCSMC) — no such paper on disk. Wiki page +
   references.bib use the Alanazi record; manuscript entry needs
   replacement or the Isah paper produced.
3. **Abang et al.:** PDF lists 6 authors; manuscript bib lists 4
   (missing Rodriguez & Serrano).
4. **Anonymous Tulunan manuscript** (“Factors Influencing Tech
   Adoption”): no authors/year/venue/abstract/findings in source —
   wiki page only, deliberately no BibTeX entry; uncitable.
5. **Pangasinan paper is dated 2026** (IJLTEMAS) — postdates this
   manuscript draft; future-work use only, not prior literature.
6. Source-internal inconsistencies noted on wiki pages: Wagan Table 5
   overall average mismatch; e-CRS conflicting received/published
   dates; Adra et al. affiliation (Aemilianum College) vs institution
   served (Veritas College of Irosin).

**Post-addendum correction (same day, confirmed):** manuscript
Bibliography Isah & Adeshina entry replaced with the Alanazi et al.
(2010) record and Abang et al. completed to all 6 authors; Wagan et
al. (2025) and Adra et al. (2024) paragraphs added to Local Literature
and Abang et al. (2022) paragraph to Local Studies, drafting only
claims documented on their new wiki pages.

## H. Second literature pass (2026-12-14, Tavily web search restored)

Websearch provider connected (Tavily via `/connect`; earlier HTTP 402
resolved). Targeted searches + publisher fetches verified: Kabir et
al. (2015) is a real ICoEC 2015 proceedings paper (pp. 112–120;
author PDF at aidi-ahmi.com; checker "uncertain" only because
proceedings are unindexed); Eludire (2011) real (*RJASET* 3(8):707–
712, Maxwell Scientific PDF) and checker-verified; Anasan et al.
(2025) real per publisher OJS page (abstract/PDF fetched; published
15 Dec 2025; not in Crossref/OpenAlex). Added to `references.bib`
(37 → 46): Davis (1989), Venkatesh et al. (2003), DeLone & McLean
(2003), Chandra et al. (2010), Miah & Samsudin (2016), Duran et al.
(2025) — all checker-verified — plus repaired kabir2015/eludire2011/
anasan2025. Manuscript Bibliography repairs: Wagan (2025) and Adra
(2024) entries added (were cited but unlisted); Eludire/Kabir links →
publisher PDFs; VanDerSchaaf completed to *IEEE Trans. Eng. Mgmt.*
with DOI; Anasan URL domain corrected. Full per-reference findings,
replacement map, caution list (Lacorte/Violata/Abu 2026-era finds not
added), and draft paragraphs (inserted into manuscript.md the same
day after confirmation, with matching Bibliography entries) are in
`literature-findings-summary-2026-12-14.md`.

## I. Tweaks applied (2026-12-14, confirmed "yeah lets tweak it")

- Signpost (2024): claim rescoped from "majority of users" to
  healthcare patients, explicitly an industry analogy; QLess (n.d.)
  attributed as scheduling-software vendor claims (24/7, queues,
  reminders/no-shows) rather than independent evidence.
- Eludire (2011): sentence rewritten to abstract-supported problems
  (improper registration, late results, manual-calculation
  inaccuracy, retrieval difficulties); unsupported "security"
  prioritisation removed.
- Previously listed-but-uncited entries now cited briefly with scope:
  Mata et al. (2024) (Philippine TAM application outside education),
  Almaiah & Alismaiel (2019) (mobile-learning use factors), Alanazi
  et al. (2010) + Salisu (2019) (e-registration studies), Dey et al.
  (2017) (arXiv smart appointment concept), Mackay et al. (2026)
  (named in Local Literature), Flores (ed.) (2025) (cited via
  Sacristia et al. in-text "in Flores (ed.) (2025)").
- Safe manuscript polish (2026-12-14, confirmed): typos
  (Reaserch→Research), hyphen-breaks (doc-ument, institu-tion),
  OneClick capitalisation, 3 Google-search DOI hrefs repaired,
  duplicated Table 2 interpretation rewritten to match Table 2
  (table numbers/ranks unchanged), obvious Ch. IV/V grammar, and
  prose typo 2.44→2.64 aligned to Table 2.3/Ch. V (both already
  2.64). Names verified against sources: Garciano→Garciaco per the
  Pagay-Cierva PDF/wiki page; Beam confirmed Joseph via AACRAO's
  page and `references.bib` corrected accordingly.
- Environmental motivation restored cautiously in Chapter I using
  Lokesh et al. (2020), an LGA evidence-based briefing prepared by
  CREDS/DecarboN8: online services may reduce travel when they replace
  trips, but no project-specific emissions outcome is claimed or
  measured. Added full record to manuscript Bibliography and
  `references.bib`; Heller et al. (2022) intentionally not used.
  **Later removed (confirmed):** the Chapter I environmental
  paragraph and both bibliography records were deleted — the study
  does not measure emissions/trips, so the point was unnecessary
  motivation; it was a UK (foreign) briefing, not local literature.
- Chapter II decisions applied (confirmed): TAM/UTAUT/IS-success
  downgraded to supporting design perspectives (IPO remains the
  framework); Research Gap narrowed to the appointment + hybrid
  payment + tracking + email workflow for the college setting, with
  Feng et al. (2025) and Bringula et al. (2017) now cited and listed;
  collective effectiveness claims hedged to feasibility/design
  patterns; weak/tangential Mata, Almaiah, Signpost, QLess, and Dey
  trimmed from manuscript text + Bibliography (retained only in the
  `references.bib` research library); uncited Digital Transformation
  Strategy sentence removed (Mackay retained); "BOOK" heading removed,
  split bibliography links repaired, Ch. I citation aligned
  AACRAO → Beam (2025); manuscript Bibliography now 40 entries,
  then +2 local-literature additions (RA 12254 E-Governance Act
  2025 via Supreme Court E-Library; Pardiñan et al. 2025, Springer
  records-digitization in Philippine SUCs) = 42 entries, then
  −1 after the Lokesh removal above = 41 entries.
  Population decision: target respondents changed to college students
  with questionnaires to be redistributed (Ch. III already states
  college/UCC; Ch. IV/V Grade 9/12 data to be replaced, not edited).
