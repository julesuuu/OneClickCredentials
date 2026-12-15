# Literature findings summary — references audit & second search pass

Date: 2026-12-14 · Companion to `citation-audit-2026-12-14.md`
Scope: every reference in `paper/manuscript.md` Bibliography (42 entries
after this pass) and `paper/references.bib` (46 entries after this pass).

Method: (1) the December audit (Crossref/DataCite/OpenAlex/arXiv via
`verify_citations.py` + claim checks against local PDFs); (2) a second
pass on 2026-12-14 using working web search (Tavily, connected via
`/connect` after the earlier HTTP 402 failures) plus publisher-page
fetches and Crossref/OpenAlex record checks. **Rule applied throughout:
an entry is only called "verified" when title + author + year match an
index record, a publisher page, or a PDF on disk. Nothing was added
from memory.**

## Bottom line

Your suspicion was partly right. Most references are real, but the
manuscript contained four kinds of problems, now documented/fixed:

1. **Wrong-paper DOIs** — e.g. the Mata et al. DOI pointed to an
   unrelated ferrofluid paper (fixed to `10.1016/j.ssaho.2024.100967`).
2. **Invented/unverifiable attributions** — "Isah & Adeshina (2015)"
   had the same title as Alanazi et al. (2010) but no such paper on
   disk (replaced); Stover & Brown (2021), Nagrama et al. (2023) and
   BMI Imaging Systems (2025) had no retrievable record (deleted);
   "Marbibi" as a co-author of Purcia & Velarde does not exist.
3. **Real papers, wrong claims** — e.g. Uka & Nwabueze (2019) is a
   design paper that *expects* to reduce paperwork (no measured time
   saving); Munawarah & Handy (2024) never claim "real-time
   verification". These were rewritten to match the sources.
4. **Real but weak sources carrying key claims** — vendor blogs
   (QLess, Signpost) for appointment benefits, and a conference review
   (Kabir et al.) where primary theory sources (Davis; Venkatesh et
   al.; Chandra et al.) belong. Section 4 gives replacements.

Missing-from-bibliography repairs in this pass: Wagan et al. (2025)
and Adra et al. (2024) were cited in Local Literature but absent from
the manuscript Bibliography — added. Anasan et al. (2025), Kabir et
al. (2015) and Eludire (2011) were cited but absent from
`references.bib` — added. Broken/wrong links fixed: Eludire
ResearchGate link (spaces injected) → publisher PDF at Maxwell
Scientific; Kabir ResearchGate → ICoEC proceedings PDF (pp. 112–120);
VanDerSchaaf "IEEE Journals & Magazine" → *IEEE Transactions on
Engineering Management*, DOI `10.1109/TEM.2021.3053966`; Anasan URL
domain `sajst.org` → the journal's actual OJS site
`sajournal.pti.edu.ph`.

## 1. What each cited reference actually found (keep list)

Foreign literature & theory:

| Reference | Actual finding / content | Verdict |
|---|---|---|
| Petter, DeLone & McLean (2008) | Review of the D&M IS-success model; six dimensions: System, Information & Service Quality, Use, User Satisfaction, Net Benefits | Keep — core theory |
| Kabir, Saidin & Ahmi (2015) | ICoEC 2015 proceedings review (pp. 112–120) of e-payment adoption studies 2010–2015, cataloguing models used (TAM/UTAUT frequent). Not in Crossref; author PDF confirmed, ~161 Google Scholar citations | Keep, but support with primary sources below |
| Salloum et al. (2019) | Comprehensive TAM for student e-learning acceptance (*IEEE Access*) | Keep |
| Kayanja et al. (2025) | Shift to fully automated/paperless HE systems (*Cogent Education*) | Keep — Ch. I motivation |
| Eludire (2011) | Student record problems: improper registration, late results, manual-calculation inaccuracy, retrieval difficulty; Access-based design (*RJASET* 3(8):707–712, Maxwell Scientific) | Real; manuscript's "security" wording overstates — soften, or pair with Miah (2016) |
| Signpost / Andersen (2024) | Marketing blog; its "majority prefer online booking" traces to healthcare patients (67%) | Weak — label scope or replace (§4) |
| QLess (n.d.) | Vendor blog: 24/7 access, reminders vs no-shows | Weak vendor claim — label as such (§4) |

Foreign studies:

| Reference | Actual finding / content | Verdict |
|---|---|---|
| VanDerSchaaf, Daim & Başoğlu (2021) | n=1,841 undergrads; effort expectancy + social influence drive intention; basic tech skills shape effort expectancy (UTAUT) | Keep — verified |
| Fachlevi et al. (2025) | Barriers: budget, resistance, skill gaps, infrastructure; information professionals as change agents | Keep |
| Abdul Rahman et al. (2022) | e-CRS web tool (Malaysia); eliminates redundant paperwork in registration requests | Keep |
| Falebita (2022) | arXiv:2211.00072 secure web-based SIMS (encryption/authentication mechanisms). *Distinct* from the 2018 B.Sc. thesis PDF in the wiki | Keep — cite arXiv version only |
| Munawarah & Handy (2024) | Stages of website payment system + gateway (Islamic boarding school); easier bill-checking, fewer recording errors | Keep — claim already rewritten |
| Mwale & Phiri (2024) | Secure mobile payment gateway chapter for HEIs (Springer, ICICT 2024) | Keep — abstract supports efficiency/security aims; "collection rates" wording not in abstract, soften |
| Uka & Nwabueze (2019) | Web portal design (OOADM): registration, clearance, payment, transcripts; *expected* to reduce paperwork — no measured effect | Keep as design study only |
| Feng et al. (2025) | Systematic review: key ed-tech adoption factors in HE (*PLOS Digital Health*) | In `references.bib` but uncited in text — recommend citing in gap/relevance |
| Sacristia et al. (n.d.) | Web-based school appointment system chapter in Flores (ed.) 2025 book | In `references.bib` but uncited — recommend citing for appointment feature |
| Bringula et al. (2017) | Univ. of the East (PH): computer self-efficacy vs web-portal usage | In `references.bib` but uncited — recommend citing as local TAM evidence |

Local literature & studies:

| Reference | Actual finding / content | Verdict |
|---|---|---|
| RA 10173 (2012), RA 11032 (2018), RA 8792 (2000) | Data Privacy Act; Ease of Doing Business Act; E-Commerce Act (Official Gazette) | Keep — legal basis verified |
| Wagan et al. (2025) | Private PH HEI (~7,000 students), 56 employees: efficiency & accuracy "Strongly Agree" yet problems still "Agree"; no significant dimension–problem link; roadmap incl. encryption, training, backups, MFA, audits | Keep — bib entry added this pass (3(1):18–33) |
| Adra et al. (2024) | Veritas College of Irosin registrar portal (TOR, diplomas, certificates…), Agile + ISO/IEC 25010, overall 4.0, ready for implementation | Keep — bib entry added; affiliation inconsistency flagged on wiki page |
| Anasan et al. (2025) | King's College of the Philippines e-Credentials: RAD, PHP/MySQL, **PayMongo** online payment, real-time tracking, role-based dashboard; PSSUQ overall 4.52 "Strongly Agree" | Keep — publisher page verified (not in Crossref); note: published 15 Dec 2025, after the Nov 2025 draft |
| Bacud & Siddayao (2024) | Maila Rosario College online request/archival system; faster retrieval & issuance for a small private HEI | Keep |
| Abang et al. (2022) | CCT Tagaytay credential-request system; ISO ratings 4.26–4.48 (n=10 incl. registrar staff), ready at case site, needs customization elsewhere | Keep — authors completed to 6 |
| Pagay-Cierva et al. (2025) | Mobile records + e-payment + SMS evaluation; ~90% affirmed faults eliminated | Keep — "significantly improved transparency" wording softened in audit |
| Purcia & Velarde (2022) | Three PH private universities; digitized records as basis for automation | Keep |
| Falolo et al. (2022) | Registration/records implementation "towards digitization"; moderate problems (admission requirements, enrolment schedule) | Keep — claim rewritten to abstract wording |
| Raralio et al. (2025) | Apayao State College document tracking/archiving (procurement): upload, version/access control, audit trails, notifications | Keep — indirect relevance (non-registrar) |

## 2. Listed in the Bibliography but never cited in Ch. I–II

**Resolution (2026-12-14, confirmed):** each entry below is now cited
briefly in the manuscript text with its scope stated — Mata et al.
(2024) as a non-education Philippine TAM application, Dey et al.
(2017) as an arXiv concept preprint, Mackay et al. (2026) named in
Local Literature, Flores (ed.) (2025) cited via the Sacristia in-text
mention, Almaiah & Alismaiel (2019) in the acceptance paragraph, and
Alanazi et al. (2010) + Salisu (2019) in an e-registration sentence in
Foreign Studies. Same pass: the Signpost sentence was rescoped to
healthcare patients (industry analogy, not education evidence),
QLess was attributed explicitly as a vendor claim, and the Eludire
sentence was rewritten to his abstract-supported problems (improper
registration, late results, manual-calculation inaccuracy, retrieval
difficulties) with "security" removed. The pre-tweak audit list
follows for the record.

A panel will likely ask about these. Either cite each in one sentence
or drop it from the final Bibliography:

- **Mata et al. (2024)** — TAM + system characteristics for **BIM adoption in Philippine AEC**. Real and DOI now correct, but construction-industry topic is only tangentially related to a registrar system. Weakest fit in the list.
- **Almaiah & Alismaiel (2019)** — mobile-learning acceptance factors. Real; uncited.
- **Salisu (2019)** — e-registration challenges, Ahmadu Bello Univ., Nigeria. Real; uncited. Could support an e-registration sentence alongside Alanazi.
- **Alanazi et al. (2010)** — e-registration via email + knowledge management (FSKTM, Univ. of Malaya). Real (the actual PDF behind the old "Isah" entry); currently listed but uncited.
- **Dey et al. (2017)** — generic arXiv appointment-scheduling concept. Real; uncited, and weaker than Sacristia/Abu for your context.
- **Mackay et al. (2026)** — Springer ICTIS chapter on PH digital-transformation enterprise architecture. Discussed generically in Local Literature without naming it; dated 2026 (proceedings of ICTIS 2025).
- **Flores (ed.) (2025)** — whole edited book listed; its Sacristia appointment chapter is the citable unit (see §1).

## 3. New literature found, verified, and added to `references.bib`

Checker result (10 keys incl. repairs): **8 verified**, Kabir
uncertain (proceedings, not indexed — verified via author PDF),
Anasan not-found (verified via publisher page).

| New entry | What it actually found | Gap it fills |
|---|---|---|
| **Davis (1989)** TAM, *MIS Quarterly* 13(3):319–340, DOI 10.2307/249008 ✓ | Developed/validated perceived-usefulness & perceived-ease-of-use scales (152 users, 4 applications) as fundamental determinants of acceptance | The manuscript invokes "TAM" everywhere but never cites its origin |
| **Venkatesh et al. (2003)** UTAUT, *MIS Quarterly* 27(3):425–478 ✓ | Reviewed 8 acceptance models, empirically compared them, formulated & validated the unified model | Primary source behind VanDerSchaaf/Kabir UTAUT claims |
| **DeLone & McLean (2003)** update, *JMIS* 19(4):9–30 ✓ | Ten-year update/refinement of the IS-success model; utility for e-commerce success | Original model behind Petter et al.'s (2008) review — cite both |
| **Chandra, Srivastava & Theng (2010)** trust in mobile payment, *CAIS* 27 ✓ (614 citations) | Trust-theoretic model tested empirically: consumer trust + facilitators drive m-payment adoption vs traditional payment | Replaces Kabir-review-only support for "trust & security drive e-payment acceptance" in your PayMongo/GCash feature |
| **Miah & Samsudin (2016)** EDRMS design study, *Educ. Inf. Technol.* 22(4):1895–1910 (Springer) ✓ | Universities struggle with academic-record management; describes a locally innovated EDRMS design in a Malaysian university, lessons transferable to similar institutions | Stronger, peer-reviewed backing for the records-system design claims than Eludire (Maxwell Scientific) alone |
| **Duran et al. (2025)** Online Credential Request System, *The Light Explorer* 10(1) (St. Paul Univ. Philippines), DOI 10.57180/efyt7657 ✓ | SPUP system replacing a manual process described as time-consuming, error-prone, hard to access for far-away students/alumni; Laravel, online submission, automated verification, real-time tracking, digital payment, streamlined approval | Closest Philippine analogue to OneClick Credentials (request + verify + pay + track) — ideal Local Studies addition |

## 4. Replacement map for weak claims

| Manuscript claim currently rests on… | Stronger source to cite instead/alongside |
|---|---|
| "TAM/UTAUT are the models" (Kabir review only) | **Davis (1989)** + **Venkatesh et al. (2003)** as primary citations |
| "Trust & security significantly influence e-payment acceptance" (Kabir only) | **Chandra et al. (2010)** (empirical, m-payment-specific) + Kabir as review |
| Appointment benefits (QLess vendor blog; Signpost healthcare stats) | **Sacristia et al. (n.d.)** local appointment-system chapter; keep blogs only if explicitly labelled industry/vendor sources with healthcare scope stated |
| Records-system design necessitating integrity/retrieval (Eludire, Maxwell) | **Miah & Samsudin (2016)** Springer design study alongside Eludire |
| IS-success dimensions (Petter review only) | Petter et al. (2008) **+ DeLone & McLean (2003)** original update |
| Local credential-request precedent (Anasan alone, Dec 2025) | Add **Duran et al. (2025)** SPUP — March 2025, predates your draft cleanly |

## 5. Found but deliberately NOT added (caution)

- **Lacorte (2026)** registrar online document request, Emilio Aguinaldo College Cavite (SERVQUAL/lean/e-service-quality, n=108) — real DOI, but 2026-dated and an obscure journal; would need the same date caveat as Mendoza (2026).
- **Violata et al. (2026)** web-based document request, St. Clare College of **Caloocan** — geographically the nearest analogue found, but 2026-dated, obscure journal (IJRIAS), zero citations. Mention to adviser before using.
- **Abu et al. (2022)** online students' appointment system, UiTM Melaka (*JISED*) — directly on-topic (96.49% of surveyed students wanted online appointment with admin units per OpenAlex abstract), but the journal shows quality flags (gmail contact, no DOI located) — Sacristia is the safer local cite.
- **Yidana & Akuna (2025)** academic records management review (15 African HEIs) — real DOI; Africa-scoped, secondary value given your PH sources.
- **Almaiah et al. (2022)** digital-IT adoption in HE (*Electronics*, MDPI) — real and well-cited, but overlaps Almaiah (2019) already listed; add only if you cite the 2019 one too.
- **Qureshi et al. (2014)** queuing dissatisfaction in university student affairs (>70% unhappy) — usable queue-evidence, but 2014 and tangential journal; optional.

## 6. Draft paragraphs (inserted into `manuscript.md` 2026-12-14 after confirmation)

D1 and D2 were inserted as drafted. D3 was finalised after verifying
the Sacristia wiki page (ISO/IEC 25010 evaluation, 27 respondents,
compatibility AWM 3.90) and inserted into the appointment paragraph;
the existing Signpost sentence was retained unchanged. A Miah &
Samsudin (2016) sentence was also inserted after the Eludire sentence
in Foreign Literature.

**D1 — Foreign Literature, after the Petter paragraph (theory primaries):**
> The theoretical roots of these dimensions predate the present study. Davis (1989) proposed the Technology Acceptance Model, validating perceived usefulness and perceived ease of use as fundamental determinants of user acceptance of information technology. Venkatesh et al. (2003) later unified eight acceptance models into UTAUT, which VanDerSchaaf, Daim, and Başoğlu (2021) applied to students' adoption of a web-based digital services platform. Complementing acceptance models, DeLone and McLean (2003) updated their information systems success model, refining the interplay of system, information, and service quality with use, satisfaction, and net benefits — the framework Petter, DeLone, and McLean (2008) subsequently reviewed. For the payment component, Chandra, Srivastava, and Theng (2010) empirically showed that consumer trust and its facilitators are central to mobile-payment adoption, supporting the manuscript's emphasis on secure, trusted payment integration.

**D2 — Local Studies, after Anasan paragraph (Duran et al.):**
> Similarly, Duran et al. (2025) developed an Online Credential Request System for St. Paul University Philippines to replace a manual process described as time-consuming, error-prone, and difficult to access for students and alumni residing far from campus. Built with the Laravel framework, the system supports online submission of requests, automated verification, real-time status tracking, digital payment processing, and a streamlined approval workflow — a feature set closely paralleling the request, payment, and tracking modules proposed in the present study.

**D3 — Foreign Literature appointment paragraph (replace blog-only support):**
> Locally, Sacristia et al. (n.d.), in Flores (ed.) (2025), presented a web-based school appointment system, showing the approach applied to a school setting. [Verify the chapter's specific findings on its wiki page before finalising wording; retain QLess/Signpost only as labelled industry sources.]

## 7. Unresolved flags carried forward

- Beam (2025) AACRAO Connect: **resolved** — AACRAO's own page
  (retrieved via web search) bylines "Joseph Beam, Director of
  Marketing and Communications, AACRAO" (11 Nov 2025), so the
  manuscript attribution is correct; `references.bib` was corrected
  Jennifer → Joseph. AACRAO's 2022 "modern registrar" survey
  (922 respondents, 731 institutions; 79% student-engagement, 88%
  strategic enrollment) remains an alternative corporate citation.
- Anasan (2025) publisher date 15 Dec 2025 postdates the Nov 2025
  manuscript draft — fine for a Dec 2026 submission, note if examined
  on timeline.
- Mendoza et al. (2026) Pangasinan and the §5 2026 finds: future-work
  use only unless your adviser accepts 2026 literature.
- Lokesh et al. (2020) added to Chapter I Background and both
  bibliographies as the sole environmental-motivation source (LGA /
  CREDS evidence-based briefing); no emissions reduction is asserted
  as a measured result of this project. Heller et al. (2022) not added
  because its overseas-study travel case is less directly applicable.
- `references.bib` now 48 entries; the manuscript Bibliography (41)
  intentionally does not list every bib entry (e.g. Mendoza 2026,
  Mahmood, Taherdoost, and the trimmed weak sources remain only in
  the bib research library). Feng/Bringula are now cited in Ch. II
  and listed. Keep the two in sync at submission: everything cited
  must be listed, and ideally everything listed must be cited (§2).
