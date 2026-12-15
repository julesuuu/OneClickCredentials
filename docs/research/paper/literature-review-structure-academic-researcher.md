# Literature Review Structure — Online Credential Request Systems

- **Skill used:** `academic-researcher` (installed globally at `~/.agents/skills/academic-researcher/SKILL.md`)
- **Date:** 2026-12-15
- **Status:** Planning/synthesis outline only. This thematic organization does **not** replace the school-required Chapter II format (Foreign Literature, Local Literature, Foreign Studies, Local Studies, Relevance, Research Gap). Use it to check synthesis coverage across themes.
- **Sources:** Limited to references already in `manuscript.md` Chapter II and Bibliography. No new sources were added. Full reference entries remain in the manuscript Bibliography.

## Introduction

- **Topic/research question:** How do web-based systems handle student credential requesting — appointment, payment, tracking, and notification — and what remains underexamined in a Philippine college registrar setting?
- **Significance and scope:** Manual processes cause long waits, repeated trips, and slow retrieval (Duran et al., 2025; Bacud & Siddayao, 2024; Abang et al., 2022). The scope of the review covers credential/request systems and adjacent registrar, payment, tracking, and records-digitization studies, foreign and local.
- **Organization:** Theoretical lenses are presented first, followed by thematic syntheses and the research gaps.

## Theoretical Framework

- **Technology Acceptance Model (TAM)** — Davis (1989): perceived usefulness and perceived ease of use drive acceptance.
- **Unified Theory of Acceptance and Use of Technology (UTAUT)** — Venkatesh et al. (2003): performance expectancy, effort expectancy, social influence, and facilitating conditions shape intention. The framework was applied to students by VanDerSchaaf, Daim, and Başoğlu (2021) and its factors were confirmed for higher-education adoption by Feng et al. (2025).
- **Information Systems Success Model** — DeLone and McLean (2003), expanded by Petter, DeLone, and McLean (2008): system quality, information quality, and service quality relate to use, user satisfaction, and net benefits. Email status updates and appointment flow map to the Service Quality dimension.
- **Status in the present study:** TAM, UTAUT, and the Information Systems Success Model are supporting design perspectives. They complement, but do not replace, the Input–Process–Output (IPO) framework in Chapter I, because the present study assesses the current process, perceived necessity, satisfaction, and proposed features rather than evaluating a deployed system against acceptance or success constructs.

## Theme 1: Integrated Credential Request and Records Systems

- **Pattern:** Anasan et al. (2025), Duran et al. (2025), Bacud and Siddayao (2024), and Abang et al. (2022) replaced manual registrar workflows with web-based request systems. Reported gains cluster on accessibility for distant students, faster retrieval and issuance, and streamlined staff workflow. Foreign designs report a similar direction (Abdul Rahman et al., 2022, e-CRS; Uka & Nwabueze, 2019; Eludire, 2011; Miah & Samsudin, 2016).
- **Agreements:** Centralized, web-based submission and records reduce travel burden, processing time, and retrieval difficulty.
- **Disagreements and limits:** Local evaluations are single-site and small (Abang et al., 2022: 10 participants; Sacristia et al., n.d.: 27 respondents). Several foreign sources are design or proposal studies, so reported benefits should be read as expected or context-specific outcomes rather than uniformly measured effects.

## Theme 2: Appointment Scheduling, Tracking, and Notifications

- Online appointment scheduling for a registrar setting is demonstrated by Sacristia et al. (n.d.), with implementation challenges involving cost, integration, data security and privacy, staff training, and varying digital access.
- Request tracking and readiness notification appear in Abang et al. (2022) and Adra et al. (2024), which used email notification when documents were ready for pick-up.
- Pagay-Cierva et al. (2025) combined e-payment with SMS notification. OneClick Credentials implements status notifications through **email rather than SMS**. That difference is a design/channel choice, not a reported finding of the present study.
- Transferable tracking and archiving features — document upload, version control, access control, audit trails, automatic notifications, and workflow automation — are documented outside registrar settings by Raralio, Manzano, and Lomibao (2025).

## Theme 3: Payment Integration and User Trust

- TAM and UTAUT are the most frequently applied frameworks for e-payment adoption. Perceived usefulness, perceived ease of use, trust, and security recur as drivers of acceptance (Kabir, Saidin, & Ahmi, 2015). Consumer trust and its facilitators are central to mobile-payment adoption (Chandra, Srivastava, & Theng, 2010).
- Web-based student payment with a payment gateway is feasible in school settings (Munawarah & Handy, 2024; Mwale & Phiri, 2024) and was reported as convenient when integrated with a records system (Pagay-Cierva et al., 2025).
- **Design implication:** Hybrid payment (online payment through PayMongo and over-the-counter payment) should be presented as a trust and security feature, not only as a convenience feature.

## Theme 4: Adoption and Implementation Conditions in Higher Education Institutions

- Foreign evidence: Effort expectancy and social influence significantly influenced students' behavioral intention to use a web-based digital services platform (VanDerSchaaf, Daim, & Başoğlu, 2021, n = 1,841), and basic technological skills shaped effort expectancy. Adoption barriers include budget limitations, resistance to organizational change, personnel skill gaps, and inadequate technological infrastructure (Fachlevi, Wardhana, & Solekhin, 2025).
- Local evidence qualifies a purely technical reading: Wagan et al. (2025) found efficiency and accuracy rated "Strongly Agree" while implementation problems were still rated "Agree." Digitization can therefore be perceived as effective while implementation problems persist.
- Digitized backend academic records are a prerequisite for front-end automated services (Purcia & Velarde, 2022).

## Theme 5: Philippine Regulatory Context for Digital Registrar Services

- **Republic Act No. 10173 (Data Privacy Act of 2012):** Appropriate organizational, physical, and technical security measures for personal information, including contact details used for email notifications.
- **Republic Act No. 11032 (Ease of Doing Business and Efficient Government Service Delivery Act of 2018):** Streamlined procedures, reduced processing times, and the Citizen's Charter.
- **Republic Act No. 8792 (Electronic Commerce Act of 2000):** Legal validity and functional equivalence of electronic documents, data messages, and signatures, including electronic receipts and confirmations.
- **Republic Act No. 12254 (E-Governance Act, 2025):** Citizen-centered online services, interoperability, privacy-by-design, and digitization of paper-based documents and workflows in state universities and colleges.
- Local digitization practice emphasizes encryption, authorized access, backup, and data-privacy compliance (Pardiñan, Bondad, & Mangubat, 2025).

## Research Gaps

1. Within the reviewed Philippine registrar literature, the combined workflow — appointment scheduling for pick-up, credential requesting, **hybrid** payment, real-time tracking, and automated **email** notifications for college students — remains underexamined as a single system in the study setting.
2. Adoption factors are extensively studied abroad (Feng et al., 2025), and local skills-linked evidence exists (Bringula et al., 2017), but registrar-specific empirical work connecting adoption factors to an appointment-and-payment credential system in a Philippine college setting remains limited in the reviewed literature.
3. Automation remains partial: registrar verification, printing, signing, dry-sealing, and physical pick-up remain manual responsibilities. Aligning email status updates, appointment slots, and payment records with staff verification and pick-up workflows is the open design problem (Wagan et al., 2025).
4. Laws are often cited in general terms. How RA 10173, RA 11032, RA 8792, and RA 12254 shape specific features — consent and access to records, electronic receipts, and email notifications — is rarely made explicit in the reviewed designs.

## Conclusion

The reviewed literature supports the feasibility of integrated credential requesting, scheduling, payment, tracking, and notification (Themes 1–3), warns that adoption and implementation conditions determine success (Theme 4), and provides a legal mandate for compliant digital services (Theme 5). OneClick Credentials is positioned at the intersection of these findings: the combined, compliance-conscious workflow identified in Research Gap 1.

## References

Full entries are in the manuscript Bibliography (`manuscript.md`, 41 entries). Selected sources used in this outline, in author–date form: Abdul Rahman et al. (2022); Abang et al. (2022); Adra et al. (2024); Anasan et al. (2025); Bacud & Siddayao (2024); Bringula et al. (2017); Chandra, Srivastava, & Theng (2010); Davis (1989); DeLone & McLean (2003); Duran et al. (2025); Eludire (2011); Fachlevi, Wardhana, & Solekhin (2025); Feng et al. (2025); Kabir, Saidin, & Ahmi (2015); Miah & Samsudin (2016); Munawarah & Handy (2024); Mwale & Phiri (2024); Pagay-Cierva et al. (2025); Pardiñan, Bondad, & Mangubat (2025); Petter, DeLone, & McLean (2008); Purcia & Velarde (2022); Raralio, Manzano, & Lomibao (2025); Sacristia et al. (n.d.); Uka & Nwabueze (2019); VanDerSchaaf, Daim, & Başoğlu (2021); Venkatesh et al. (2003); Wagan et al. (2025); Republic Act No. 8792 (2000); Republic Act No. 10173 (2012); Republic Act No. 11032 (2018); Republic Act No. 12254 (2025).
