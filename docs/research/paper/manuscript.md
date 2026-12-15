<!-- Converted to Markdown from the last manuscript version found:
     ~/Downloads/Chapter1-5-1.docx (modified 2026-11-21 09:39 PST;
     PDF export Chapter1-5-1.pdf, 2026-11-21 09:40, 63 pp.).
     Canonical Word source remains that .docx (outside this repo).
     Tables converted to Markdown; Figure 1 paradigm diagram text
     (text-box shapes) transcribed as blockquote — redraw for final.
     Page-header letterhead not included. -->

# ONECLICK CREDENTIALS: A WEB-BASED APPOINTMENT AND PAYMENT SYSTEM FOR STUDENT DOCUMENTS IN A SELECTED SCHOOL IN NORTH CALOOCAN

Valentine M. Chicano Julius R. De Perio Francine Joy P. Dimayuga James Russell G. Gipit

Herminigildo S. Offemaria Jr.

Mark Jaybe H. Reyes Sheena Andrea A. Siervo

Bachelor of Science in Information Technology

## CHAPTER I — THE PROBLEM AND ITS BACKGROUND

This chapter presents the Background of the Study, Statement of the Problem, Assumptions of the Study, Conceptual Framework, Significance of the Study, Scope and Delimitation, and Definition of Terms for the study titled "OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents in a Selected School in North Caloocan".

### Background of the Study

Student expectations for accessible digital services have increased alongside the expansion of online transactions in other sectors. However, many colleges and universities continue to handle academic documents through manual procedures (Beam, 2025). Students therefore remain required to visit offices in person to submit requests and verify request status, although recent sector research characterizes digital-first service delivery as the expected baseline for contemporary students (RNL, 2025).

The principal consequence of manual processing is the time and travel burden imposed on students. Students who live far from campus incur travel costs and delays associated with traffic when submitting requests in person (Duran et al., 2025). Upon arrival, students may wait in line only to learn that requested documents are not yet ready, while manual filing prolongs retrieval (Bacud & Siddayao, 2024). The absence of remote status checking leaves students uninformed about document progress (Abang et al., 2022).

Uncertainty regarding request status consequently generates repeated campus visits. Students return to the institution to request updates (Abang et al., 2022), which increases the volume of inquiries handled by office personnel. Without a tracking mechanism, request processing remains difficult to monitor and coordinate.

Accordingly, an integrated web-based system is proposed to connect request submission, payment, appointment scheduling, tracking, and notification within a single platform. Kayanja et al. (2025) argue that movement toward automated, paperless systems supports institutional performance. OneClick Credentials operationalizes that direction through a platform that allows students to submit requests, complete payments, and monitor progress through personal devices. Appointment scheduling is designed to limit visits before pick-up to a single scheduled appointment for completed documents, thereby supporting a faster and more organized process.

### Statement of the Problem

Many schools still use manual processes when students request academic documents such as transcripts, certificates, and diplomas. Students are required to go to the school personally to submit requests, pay fees, and follow up on the status of their documents. This process often takes a lot of time and effort.

Because there is no online system, students experience long lines, repeated school visits, and delays in receiving their documents. They also do not have a way to check the status of their requests, which causes confusion and frustration. At the same time, school staff face a heavy workload because they must handle requests manually and answer the same questions from students every day.

This study aims to develop OneClick Credentials, a web-based appointment and payment system for student documents, to help solve these problems.

Specifically, this study seeks to answer the following questions:

1. What is the demographic profile of the respondents in terms of:
   - Age
   - Gender
   - Grade/Year Level
   - Primary Device used for internet access
   - Type of Transportation used
2. What are the common problems encountered by the students in the current manual document request process?
3. What is the level of user perception regarding the necessity to upgrade the manual request process into a web-based system?
4. What is the current level of student satisfaction with the existing document request procedures?
5. Based on the findings, what improvements or implementation strategies can be proposed to enhance the document request services of the institution?

### Assumptions of the Study

This study is based on the following assumptions:

1. That the survey questionnaire and interview guide prepared by the researchers are valid and reliable instruments for gathering the data required by this study.
2. That the majority of students and alumni have access to the internet and a compatible device (smartphone or computer) to access the web-based platform.
3. That the school staff and administrators are willing to transition from manual procedures to an online system for document processing.
4. That users will provide accurate, complete, and truthful information when filling out digital request forms.
5. That the institution maintains a stable internet connection and the necessary hardware to support the back-end operations of the system.

### Conceptual Framework

This study is anchored on the Input–Process–Output (IPO) Model, which attempts to view the study as a unified and purposeful system composed of interrelated parts or sub-systems. The model illustrates how the inputs are transformed through specific processes to produce the desired outputs of the study.

Based on the foregoing discussion of concepts, the researcher adopted the Input–Process–Output (IPO) approach as shown in Figure 1.

**Block 1 is the INPUT**, which contains the variables of the study that relate to the student information, request details, payment preferences, technical requirements, and existing problems encountered in the manual credential-request process. These include the student’s personal and academic information, the type and purpose of the requested document, the selected payment method, the system resources required, and the issues such as long queues and delayed processing.

**Block 2 is the PROCESS**, which involves the system operations and development procedures. This includes secure user authentication, handling and routing of credential requests, integration of online payment through PayMongo, database management for request tracking, automated email notifications for request-status updates, and system testing to ensure functionality, security, and usability.

**Block 3 is the OUTPUT**, which is the outcome of the input and process. It is expected that the implementation of the OneClick Credentials web application will result in a faster and more efficient credential-request system, availability of digital receipts and payment confirmations, an administrative dashboard for accurate request monitoring, reduced processing time, and improved student satisfaction.

**Figure 1. Paradigm of the Study**

> Output
> Well Guided• Student Awareness• Guided System Navigation

> ProcessConduct a Seminar• System Presentation• User Training• Provide Technical Support• Feedback and Evaluation
> InputPeople
> Student
> Admin
> Faculty

### Significance of the Study

This study examines the digitization of school services to improve the efficiency, accessibility, and reliability of academic document transactions. The benefits below are expected benefits of the proposed system rather than measured outcomes, because the study evaluates the current process, the perceived necessity of automation, and the proposed features in the study setting.

The findings of this study are beneficial to the following:

**Students.** The proposed system is expected to reduce waiting time and in-person travel associated with credential requests. It is designed to allow students to submit and track requests through personal devices, subject to connectivity and device access.

**Alumni.** The proposed system is expected to assist alumni who reside far from campus or who require credentials urgently for employment. It is designed to allow alumni to submit and track requests without repeated visits to the campus before pick-up.

**School Administrators.** The proposed system is expected to support monitoring and management of document requests through a centralized dashboard. The dashboard is designed to provide access to transaction records in support of organized and secure processing.

**Staff.** The proposed system is expected to simplify daily request-processing tasks and reduce physical paperwork. It is designed to allow staff to manage requests and access transaction records through a centralized dashboard, with expected effects contingent on training and consistent use.

**Educational Institutions.** The results of this study may serve as a context-specific reference for institutions considering similar digital solutions. The reference value is limited to settings with comparable registrar workflows, payment requirements, and digitized record infrastructures.

**Future Researchers.** The instruments, feature set, and validation approach of this study may provide a reference for subsequent research on online credential systems and educational technology. Subsequent studies should address the contextual limits of the present setting, including respondent profile and single-institution scope.

### Scope and Delimitation

The study focuses on the design, development, and implementation of "OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents."

Scope of the Study The system is designed to automate the document lifecycle from request to pickup. Its specific features include:

1. Online Request Module: A digital portal where students and alumni can fill out forms for Transcripts of Records (TOR), Diplomas, and various Certifications.
2. Appointment Scheduling: A feature that allows users to select a specific date and time for document pickup to avoid office congestion.
3. Hybrid Payment Integration: A secure gateway using the PayMongo API for online transactions (e.g., GCash, Maya, Credit Cards), as well as an option for Over-the-Counter cash payments.
4. Real-time Tracking: A dashboard where students can monitor the status of their requests (e.g., Pending, Processing, Ready for Pickup).
5. Email Notification: Automated email updates informing users of payment confirmation, request-status changes, and document readiness for pickup.
6. Admin Dashboard: A centralized interface for the Registrar’s staff to manage incoming requests, update statuses, and generate transaction reports.

### Delimitation of the Study

To maintain the focus of the research, the following areas are outside the boundaries of the study:

1. Digital Document Issuance: The system does not provide "Soft Copies" or downloadable versions of the credentials. It only manages the request and payment; the physical document must still be picked up at the office.
2. On-site Verification: The actual printing, signing, and dry-sealing of documents remain the manual responsibility of the Registrar’s Office.
3. Full Enrollment Integration: The system is a standalone tool for document requests and is not a replacement for the school’s main enrollment or grading system.
4. Pilot Implementation: The testing phase will be limited to a specific department or a selected group of students before any full-scale implementation.

### Definition of Terms

For a better understanding of this study, the following terms are defined operationally or based on how they are used in the system:

**Admin Dashboard.** A centralized web interface designed for the Registrar’s staff to manage, approve, and track student document requests.

**API (Application Programming Interface).** A set of rules and protocols that allows two different software applications to communicate with each other. In this study, it specifically refers to the connection between the system and PayMongo to process payments.

**Appointment System.** A feature that allows students to choose a specific date and time for picking up their documents to prevent overcrowding in school offices.

**Backend.** The "behind-the-scenes" part of the web application that handles data storage, server logic, and communication with the database. In this study, it refers to the server-side operations managed by Node.js and Express.js.

**Credential.** An official academic document issued by the school certifying a student's academic record or status, such as a transcript of records, diploma, or certification. In this study, credential requests refer to student requests for such documents through the OneClick Credentials system.

**Email Notification.** An automatic email update sent by the system informing the user of the status of a document request, such as payment verification or readiness for pickup. In this study, email notifications support real-time tracking by informing students of request progress without requiring them to visit the registrar's office (Adra et al., 2024).

**Hybrid Payment.** A system that offers multiple ways to pay, specifically combining online digital payments and traditional over-the-counter cash payments.

**MERN Stack.** The collection of technologies used to build the system, consisting of MongoDB (Database), Express.js (Backend Framework), React (Frontend Library), and Node.js (Runtime Environment).

**One-Stop System.** A centralized digital platform that integrates all necessary steps—requesting, paying, and tracking—into a single interface, eliminating the need for students to visit multiple offices or websites.

**OneClick Credentials.** The name of the proposed web-based system that integrates requesting, payment, and tracking into a single platform.

**PayMongo.** A payment gateway API used in the system to securely process digital transactions through GCash, Maya, and credit cards.

**Real-time Tracking.** A feature that allows students to see the live status of their request (e.g., "Processing" or "Ready for Pickup") through their user account.

## CHAPTER II — REVIEW OF RELATED LITERATURE AND STUDIES

This chapter deals with the review of literature and studies both by foreign and local writers that have relevance to the study. These were used by the researchers to support the background of the study, inform the conceptual framework, and identify the research gap.

### Foreign Literature

The success of an information system is widely regarded as a multidimensional construct that requires a balance between technical performance and user experience. **Petter, DeLone, and McLean (2008)** expanded the Information Systems Success Model and identified six interrelated dimensions: System Quality, Information Quality, Service Quality, Use, User Satisfaction, and Net Benefits. In the context of OneClick Credentials, these dimensions imply that accurate record tracking, integrated payment verification, and automated email notifications are important design considerations for system effectiveness. By providing real-time updates and a seamless appointment flow, the system can support the 'Service Quality' dimension, including intended benefits such as reduced manual labor and improved document security.

The theoretical roots of these acceptance and success dimensions precede the present study. **Davis (1989)** proposed the Technology Acceptance Model and validated perceived usefulness and perceived ease of use as fundamental determinants of user acceptance of information technology. **Venkatesh et al. (2003)** subsequently unified eight acceptance models, including TAM, into the Unified Theory of Acceptance and Use of Technology (UTAUT) — the framework later applied by VanDerSchaaf, Daim, and Başoğlu (2021) to students' adoption of web-based digital services. Complementing acceptance models, **DeLone and McLean (2003)** updated their information systems success model by refining the interplay of system, information, and service quality with use, user satisfaction, and net benefits, a framework later reviewed by **Petter, DeLone, and McLean (2008)**. For the payment component, **Chandra, Srivastava, and Theng (2010)** empirically demonstrated that consumer trust and its facilitators are central to mobile-payment adoption, supporting the present study's emphasis on secure and trusted payment integration.

The adoption of electronic payment systems has also been extensively examined in information systems research due to the growing reliance on digital financial transactions. **Kabir, Saidin, and Ahmi (2015)**, in their review of literature on e-payment system adoption, analyzed studies conducted between 2010 and 2015 to identify commonly used theoretical models and emerging trends. Their findings indicate that the Technology Acceptance Model (TAM) and the Unified Theory of Acceptance and Use of Technology (UTAUT) are the most frequently applied frameworks in explaining users’ behavioral intention to adopt e-payment systems. The authors emphasize that perceived usefulness, perceived ease of use, trust, and security significantly influence user acceptance. In relation to the present study, which incorporates an online payment feature within a credential request system, these theoretical foundations provide guidance for designing a payment feature that users can trust and rely on.

The global shift toward Education 4.0 further supports the automation of student services to enhance institutional sustainability. **Salloum et al. (2019)** explain that successful technology adoption in educational institutions is largely influenced by the Technology Acceptance Model, where perceived ease of use and perceived usefulness drive user intention. A systematic review by **Feng et al. (2025)** likewise found that performance expectancy, effort expectancy, social influence, and facilitating conditions shape educational technology adoption in higher education.

From a system design perspective, **Eludire (2011)** identified problems in student academic record management including improper course registration, late release of students' results, inaccuracy due to manual and tedious calculation, and retrieval difficulties, and presented a database application designed to address manual record-keeping problems. Similarly, **Miah and Samsudin (2016)**, in a design study of an electronic document and records management system for academic records in a Malaysian university, described a locally innovated EDRMS whose lessons they argued are applicable to similar institutions. Integrating these theoretical perspectives demonstrates that a credential request and payment system must not only be technically efficient but also strategically aligned with user expectations and institutional goals.

### Local Literature

The digital transformation of Philippine educational institutions is guided by a regulatory framework designed to ensure data protection, service efficiency, and digital competitiveness. Central to this framework is **Republic Act No. 10173**, otherwise known as the **Data Privacy Act of 2012**. This law mandates that organizations handling personal information such as student academic records and contact details used for email notifications must implement appropriate organizational, physical, and technical security measures to safeguard individual privacy. It emphasizes the principles of transparency, legitimate purpose, and proportionality in data processing. For the proposed system, OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents, compliance with this Act is essential to ensure that all personal and financial information is processed securely and confidentially.

Furthermore, **Republic Act No. 11032**, or the **Ease of Doing Business and Efficient Government Service Delivery Act of 2018**, provides a strong legal foundation for the automation of institutional services. The law requires government agencies and state-run institutions to streamline administrative procedures, reduce processing times, and eliminate unnecessary bureaucratic barriers. By replacing manual credential requests with an automated platform that includes online appointments, real-time tracking, and email notifications, the system directly aligns with the national objective of reducing “red tape” and improving public service efficiency through the institutionalization of the Citizen’s Charter.

The legal recognition of digital transactions within the system is further supported by **Republic Act No. 8792,** also known as the **Electronic Commerce Act of 2000**. This legislation grants electronic data messages, electronic documents, and digital signatures the same legal validity as paper-based records. It establishes the principle of functional equivalence, enabling government agencies and academic institutions to transact and accept payments electronically. In the context of the present study, this Act provides the legal basis for electronic receipts, digital credential confirmations, and the integration of online payment gateways, ensuring that all system-generated records are legally enforceable and admissible as evidence.

More recently, **Republic Act No. 12254 (2025)**, or the **E-Governance Act**, institutionalizes the transition of the Philippine government to e-governance, including state universities and colleges. It promotes citizen-centered online services, interoperability, data security, and privacy-by-design, and directs the development of a records and knowledge management information system covering the digitization of paper-based documents and workflows. For OneClick Credentials, the Act provides a current national policy basis for delivering frontline academic services through secure, integrated digital platforms.

Local empirical work likewise shows that digital record management can be perceived as effective while still facing implementation problems. **Wagan et al. (2025)** assessed digital record management implementation in a private Philippine HEI with approximately 7,000 students, surveying 56 randomly sampled employees. Respondents rated efficiency gains and accuracy strengthening as “Strongly Agree,” including quicker access to records and reduced manual errors, while problems related to efficiency, accuracy, and best practices were still rated “Agree.” No statistically significant relationship was found between implementation in the three dimensions and the problems encountered. The authors proposed a strategy roadmap — including encryption, cloud-based or open-source services, staff training, version control and regular backups, multi-factor authentication, and regular security audits — reinforcing the need to pair system development with sustained implementation support in Philippine HEIs.

Records digitization in Philippine state universities and colleges has likewise been examined by **Pardiñan, Bondad, and Mangubat (2025)**, who noted that segmented, paper-based records management for accreditation suffers from misplacement and damage or loss risks. Their web-based technology platform for digitized accreditation data, evaluated using ISO/IEC 25010, emphasized encryption and password protection for authorized access, remote backup of stored data, and data-privacy compliance. This supports the present study’s premise that digitizing student records can improve secure access and backup, provided authorization and privacy safeguards are built into the system.

**Adra et al. (2024)** developed an online Student Services Digital Records Management System for the Registrar's Office of Veritas College of Irosin, covering transcripts of records, diplomas, good moral certificates, honorable dismissals, and certificates of grades, with email notification that documents are ready for pick-up. Developed through Agile methodology and evaluated using ISO/IEC 25010:2011 by IT professionals, administrators, and students, the system received an overall weighted average rating of 4.0, interpreted by the authors as “far more than what is expected,” and was concluded ready for use or implementation for the office's regular workload. Its recommendations to link with grading and finance portals and to maintain training, security, and regular audits likewise reflect local registrar systems evolving through incremental, supported implementation.

Recent discussions on digital transformation within Philippine higher education institutions likewise emphasize the need for strategic alignment, enterprise architecture planning, and effective risk management in implementing digital systems (Mackay et al., 2026).

This national direction reinforces the relevance of developing an integrated credential request and payment system that enhances service accessibility, improves operational efficiency, and supports the broader goal of institutional digital modernization.

### Foreign Studies

**VanDerSchaaf, Daim, and Basoglu (2021)** conducted an empirical investigation into factors influencing student adoption of information technology in a higher education environment. Using the Unified Theory of Acceptance and Use of Technology (UTAUT) as the theoretical framework, the study analyzed survey responses from 1,841 undergraduate students regarding their use of a web-based digital services platform. The findings revealed that effort expectancy and social influence significantly influenced students’ behavioral intention to use the system, while basic technological skills shaped effort expectancy and subsequent adoption behavior. These results emphasize that successful implementation of digital platforms in academic settings depends not only on technical functionality but also on students’ perceptions and competencies.

Similarly, **Fachlevi, Wardhana, and Solekhin (2025)** examined the strategic role of information professionals in advancing digital transformation within educational institutions. Through a qualitative approach supported by literature analysis, the study identified barriers to digital adoption, including budget limitations, resistance to organizational change, skill gaps among personnel, and inadequate technological infrastructure. The authors highlighted that information professionals act as key change agents in ensuring successful digital initiatives. Their findings underscore the importance of institutional readiness and coordinated digital transformation efforts—factors that are essential in implementing a web-based credential request and payment system.

The development of integrated student service platforms has also been explored in various international contexts. **Abdul Rahman et al. (2022)** designed and implemented “e-CRS,” a web-based e-College application tool in Malaysia aimed at transforming manual registration and request procedures into a centralized digital system. Their study demonstrated that migrating administrative processes to a web-based platform reduces data redundancy and provides a more structured and efficient environment for managing academic requirements.

Earlier e-registration research likewise informed the shift from manual registration to online systems. **Alanazi et al. (2010)** investigated an e-registration system using email technology and knowledge management at the University of Malaya, while **Salisu (2019)** examined the challenges and prospects of e-registration at Ahmadu Bello University in Nigeria.

Security considerations in web-based academic systems were examined by **Falebita (2022),** who emphasized the necessity of implementing robust security mechanisms, such as data encryption and secure authentication protocols, to safeguard sensitive student information. The study highlighted that as institutions transition to digital platforms, ensuring the confidentiality and integrity of academic records becomes a critical requirement, particularly for systems that handle credential requests and personal data.

The integration of financial modules within student information systems has likewise been validated in foreign research. **Munawarah and Handy (2024)** presented the stages of developing a website-based student payment system with a payment gateway for Hasbullah Bahrul Ulum Islamic Boarding School, intended to facilitate the payment process, make it easier for students or guardians to check their bills, and minimize recording errors in financial records. In a similar vein, Mwale and Phiri (2024) presented secure mobile payment gateways for higher education institutions, aiming to improve transaction efficiency through security and user-friendly payment options.

Furthermore, **Uka and Nwabueze (2019)** presented a web-based students' record management portal for tertiary institutions — incorporating online registration, profile creation, final clearance and payment, transcript processing, admission-status checking, certificate verification, and result checking — developed through Object Oriented Analysis and Design Methodology. The portal was intended to address manual and tedious calculation and record-retrieval difficulties, and was expected to reduce paperwork and automate the record generation process.

Collectively, these foreign studies suggest the feasibility of integrating automated document requests, centralized record databases, and secure online payment gateways within academic institutions and identify design, security, and user-adoption considerations for OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents. Because several are design or proposal studies, their reported benefits should be interpreted as expected or context-specific outcomes rather than uniform measured effects.

### Local Studies

The development of automated systems for managing student credentials and institutional records has become a priority for Philippine Higher Education Institutions (HEIs) in response to the limitations of manual processing. **Anasan et al. (2025)** developed “E-Credentials,” an online credential request system for King’s College of the Philippines. The study addressed the common challenge of students traveling long distances to request academic documents. By transitioning the request process to an online platform, the institution improved service accessibility, reduced processing time, minimized student expenses, and streamlined the registrar’s internal workflow.

Similarly, **Duran et al. (2025)** developed an Online Credential Request System for St. Paul University Philippines to replace a manual process described as time-consuming, error-prone, and difficult to access for students and alumni residing far from campus. Built with the Laravel framework, the system supports online submission of requests, automated verification, real-time status tracking, digital payment processing, and a streamlined approval workflow, paralleling the request, payment, and tracking modules proposed in the present study.

Similarly, **Bacud and Siddayao (2024)** implemented an online request system for Maila Rosario College to address inefficiencies associated with manual record management, where records housed in manual systems lead to complications in retrieving essential information and prolonged access times. The introduction of a web-based archival and request system enhanced record organization and expedited the issuance of academic documents. The study demonstrates that digital transformation initiatives are beneficial even for small private HEIs, particularly when user-friendly platforms are adopted.

Similarly, **Abang et al. (2022)** developed the CCT Online Request of Students Credentials system at City College of Tagaytay using Agile methodology, addressing difficulty accommodating large numbers of requestors, misplaced request forms and claim stubs, difficulty checking whether documents were in process or ready for release, and difficulty travelling to school to request and claim documents. Accessed through the registrar's page on the CCT website, the system aimed to enable tracking of requested documents, hassle-free clearance, choice of delivery or pickup, paperless transactions, and elimination of physical appearance for requesting. Evaluated by 10 participants including registrar's office personnel using ISO standards, the system obtained satisfactory ratings from 4.26 to 4.48 on a 1–5 scale and was found ready for implementation at the case site, with customization needed for other institutions.

Appointment scheduling was likewise addressed by **Sacristia et al. (n.d.)**, in Flores (ed.) (2025), who developed a web-based appointment system for a private school's registrar office using PHP, MySQL, and JavaScript under Agile methodology, with student and administrator dashboards for booking and for accepting, denying, or waitlisting appointment requests. Evaluated using ISO/IEC 25010 standards by 27 respondents, all dimensions were interpreted as "Strongly Agree," with compatibility highest (weighted mean 3.90), while the authors noted challenges including implementation costs, integration with existing school databases, data security and privacy concerns, staff training, and varying levels of student digital literacy and device access. This study provides education-specific support for adopting online appointment scheduling in a registrar setting, while its reported challenges also show that implementation requires attention to cost, integration, security, training, and varying digital access.

The integration of multi-channel functionalities in record management systems was further examined by **Pagay-Cierva et al. (2025)**, who evaluated an enhanced mobile-based records management system incorporating e-payment and SMS notification features. They reported that automated SMS notifications informed students of payment verification and document availability in real time. The performance evaluation indicated high levels of user satisfaction, particularly regarding the convenience of the integrated payment gateway and notification mechanisms. Its notification mechanism aligns with the proposed system, which implements status notifications through email rather than SMS.

The systemic necessity of digitization was also emphasized by **Purcia and Velarde (2022),** who examined student registration and records management services in three private universities in the Philippines. They argued that digitized academic records form the foundational infrastructure for implementing other automated services. Without a properly digitized backend database, front-end request systems cannot operate efficiently. **Falolo et al. (2022)** examined the extent of implementation of student registration and records management services as fundamental elements of planned academic record digitization, finding that respondents moderately felt problems specifically on lack of admission requirements and non-observance of enrolment schedule, and recommending a more accessible and convenient enrolment scheme and the institution of digitization of students' registration and records.

Beyond registrar operations, document tracking systems have also been applied to other administrative functions. **Raralio, Manzano, and Lomibao (2025)** developed and implemented a Document Tracking and Archiving System for the Procurement Office of Apayao State College to address manual document handling inefficiencies, lack of centralized control, and security concerns, with features including document upload, version control, access control, robust search, automatic notifications, audit trails, and workflow automation. Although the focus was on purchase requests, its tracking and archiving features are relevant to monitoring student credential requests in Philippine HEIs.

Collectively, these local studies show a growing movement among Philippine educational institutions toward automated credential processing, centralized record management, integrated payment systems, and real-time tracking mechanisms. They support the feasibility and relevance of implementing OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents within the local context.

### Relevance of the Reviewed Literature and Studies to the Present Study

The reviewed foreign and local literature and studies provide theoretical, empirical, and legal support for the development of the proposed OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents.

Foreign literature, particularly the Information Systems Success Model and the Technology Acceptance Model (TAM/UTAUT), provides supporting theoretical perspectives for the design of the proposed system. These perspectives emphasize perceived usefulness and ease of use, performance and effort expectancy, trust, and system, information, and service quality. They complement—but do not replace—the Input–Process–Output (IPO) framework in Chapter I, because the present study assesses the current process, perceived necessity, satisfaction, and proposed features rather than evaluating a deployed system against acceptance or information-systems-success constructs.

Foreign studies suggest that digital platforms in higher education can support efficiency, reduce processing burdens, strengthen data security, and increase user satisfaction when implementation and adoption conditions are addressed. Findings on integrated payment gateways, centralized record management, and automated email notifications support the technical feasibility of the proposed system’s core features, although several cited studies are design or proposal papers whose benefits are expected or context-specific rather than uniformly measured.

Local literature establishes the legal basis for implementation through the Data Privacy Act of 2012, the Ease of Doing Business Act of 2018, and the Electronic Commerce Act of 2000, all of which support digital transactions and secure data processing. Meanwhile, local studies suggest that Philippine higher education institutions can benefit from automated credential and records management systems, reinforcing the system’s relevance within the local context.

Overall, the reviewed literature and studies justify the need, feasibility, and institutional relevance of the proposed system.

### Research Gap

The reviewed literature and studies show the growing adoption of digital systems in higher education institutions, particularly in record management, online payments, and automated notifications. Foreign studies extensively discuss information systems success models, user acceptance theories, centralized databases, and secure payment integration. Similarly, local studies highlight the transition from manual to web-based credential request systems and document tracking platforms within Philippine Higher Education Institutions (HEIs). However, when read together, they leave a narrower set of gaps for the present study.

First, several reviewed systems already integrate parts of the proposed workflow. Locally, Anasan et al. (2025) and Duran et al. (2025) describe online credential-request systems with payment and tracking features, Pagay-Cierva et al. (2025) link records management with e-payment and notifications, and Sacristia et al. (n.d.) demonstrate online appointment scheduling for a registrar setting. What remains underexamined in the reviewed Philippine registrar literature is a single workflow that combines appointment scheduling for pickup with credential requesting, hybrid payment, real-time tracking, and automated email notifications for college students in the study’s institutional setting.

Second, acceptance and adoption research is extensive abroad, and a systematic review of higher-education educational technology adoption identifies performance expectancy, effort expectancy, social influence, and facilitating conditions as key factors (Feng et al., 2025). Locally, Bringula et al. (2017) linked faculty computer and internet skills to web-portal e-learning use at the University of the East. Registrar-specific empirical work that connects these adoption factors to an appointment-and-payment credential system in a Philippine college setting remains limited in the reviewed literature.

Third, automation in the reviewed systems is often partial at the level of the full document lifecycle. Even when submission, payment, or tracking is online, registrar verification, printing, signing, dry-sealing, and physical pickup remain manual responsibilities (see Scope and Delimitation in Chapter I). The design challenge is therefore not only to digitize the front-end request, but also to align email status updates, appointment slots, and payment records with staff verification and pickup workflows (Wagan et al., 2025).

Lastly, the reviewed designs do not always make explicit how the Data Privacy Act of 2012, the Ease of Doing Business Act of 2018, and the Electronic Commerce Act of 2000 shape specific features such as identity verification, consent and access to records, electronic receipts, and email notifications. This study therefore treats these laws as design requirements for a compliance-conscious credential platform rather than as a separate empirical gap.

Therefore, within these narrower gaps, the present study develops OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents, an integrated platform that centralizes credential requests, supports online and over-the-counter payment, enables appointment scheduling, real-time tracking and email notifications, and is designed to align with Philippine regulatory standards.

## BIBLIOGRAPHY

Abdul Rahman, Khadijah, Nur Ainatul Mardiah Mat Nawi, Nik Sarina Nik Md Salleh, Nur Fatin Syawani Azeman, and Roseliza Hamid. "Designing & Developing E-College (E-CRS) as a Web Based Application Tool." *International Journal of e-Learning and Higher Education (IJELHE)* 17, no. 2 (June 2022): 43–58. [https://ir.uitm.edu.my/id/eprint/80989](https://ir.uitm.edu.my/id/eprint/80989).

Alanazi, H. O., Alnaqeib, R., Zaidan, M. A., Zaidan, A. A., Zaidan, B. B., & Noori, O. (2010). Towards improving e-registration system using email technology and knowledge management. *International Journal of Computational Intelligence and Information Security*, *1*(5).

Beam, Joseph. 2025. "Redefining the Registrar: From Record Keeper to Architect of Learning Pathways." AACRAO Connect. American Association of Collegiate Registrars and Admissions Officers. November 11, 2025. [https://www.aacrao.org/resources/newsletters-blogs/aacrao-connect/article/redefining-the-registrar--from-record-keeper-to-architect-of-learning-pathways.](https://www.aacrao.org/resources/newsletters-blogs/aacrao-connect/article/redefining-the-registrar--from-record-keeper-to-architect-of-learning-pathways)

Chandra, Shalini, Shirish C. Srivastava, and Yin-Leng Theng. (2010). Evaluating the role of trust in consumer adoption of mobile payment systems: An empirical analysis. *Communications of the Association for Information Systems*, *27*. [https://doi.org/10.17705/1cais.02729](https://doi.org/10.17705/1cais.02729)

Davis, Fred D. (1989). Perceived usefulness, perceived ease of use, and user acceptance of information technology. *MIS Quarterly*, *13*(3), 319–340. [https://doi.org/10.2307/249008](https://doi.org/10.2307/249008)

DeLone, William H., and Ephraim R. McLean. (2003). The DeLone and McLean model of information systems success: A ten-year update. *Journal of Management Information Systems*, *19*(4), 9–30. [https://doi.org/10.1080/07421222.2003.11045748](https://doi.org/10.1080/07421222.2003.11045748)

Eludire, Adekunle A. "The Design and Implementation of Student Academic Record Management System." *Research Journal of Applied Sciences, Engineering and Technology* 3, no. 8 (2011): 707–712. [https://maxwellsci.com/print/rjaset/v3-707-712.pdf](https://maxwellsci.com/print/rjaset/v3-707-712.pdf)

Fachlevi, Akhmed Reza, Kautsar Eka Wardhana, and Muhammad Solekhin. 2025. "The Strategic Role of Information Professionals in Advancing Digital Transformation in Educational Institutions." Journal of Educational Management Research 4 (6): 3302–3313. [https://doi.org/10.61987/jemr.v4i6.1574.](https://doi.org/10.61987/jemr.v4i6.1574)

Falebita, Oluwatosin Samuel. "Secure Web-Based Student Information Management System." arXiv:2211.00072 [cs.CY], October 25, 2022. [https://doi.org/10.48550/arXiv.2211.00072](https://doi.org/10.48550/arXiv.2211.00072).

Falolo, Vilma M., Kenneth T. Capillas, Nerissa A. Vergarra, and Adonis F. Cerbito. "Student Registration and Records Management Services towards Digitization." *International Journal of Educational Management and Development Studies* 3, no. 1 (March 2022): 149–65. [https://iiari.org/wp-content/uploads/2022/03/ijemds.v3.1.200.pdf](https://iiari.org/wp-content/uploads/2022/03/ijemds.v3.1.200.pdf).

Feng, Jiyuan, Bin Yu, Wee Hoe Tan, Zetian Dai, and Zengkun Li. (2025). Key factors influencing educational technology adoption in higher education: A systematic review. *PLOS Digital Health*, *4*(4), e0000764. [https://doi.org/10.1371/journal.pdig.0000764](https://doi.org/10.1371/journal.pdig.0000764).

Kabir, Muhammad Auwal, Siti Zabedah Saidin, and Aidi Ahmi. 2015. "Adoption of e-Payment Systems: A Review of Literature." *Proceedings of the International Conference on E-Commerce (ICoEC) 2015*, Kuching, Sarawak, Malaysia, 112–120. [https://aidi-ahmi.com/download/publication/2015_ICoEC_kabir_saidin_ahmi.pdf](https://aidi-ahmi.com/download/publication/2015_ICoEC_kabir_saidin_ahmi.pdf)

Kayanja, Willy, Mahadih Kyambade, and Tonny Kiggundu. 2025. “Exploring Digital Transformation in Higher Education Setting: The Shift to Fully Automated and Paperless Systems.” Cogent Education 12 (1). [https://doi.org/10.1080/2331186X.2025.2489800](https://www.tandfonline.com/doi/full/10.1080/2331186X.2025.2489800).

Miah, Shah Jahan, and Ahmad Zam Hariro Samsudin. (2016). EDRMS for academic records management: A design study in a Malaysian university. *Education and Information Technologies*, *22*(4), 1895–1910. [https://doi.org/10.1007/s10639-016-9525-6](https://doi.org/10.1007/s10639-016-9525-6)

Munawarah, and Arya Dhiva Handy. "Website-Based Student Payment System with Payment Gateway at Hasbullah Bahrul Ulum Islamic Boarding School." *NEWTON: Networking and Information Technology* 4, no. 1 (June 2024): 1–6. [https://doi.org/10.32764/newton.v4i1.4575](https://doi.org/10.32764/newton.v4i1.4575).

Mwale, Makonde, and Jackson Phiri. "Secure Mobile Payment Gateway for Higher Institutions of Learning." In Proceedings of Ninth International Congress on Information and Communication Technology, 367–81. Springer Nature Singapore, 2024. [https://doi.org/10.1007/978-981-97-3302-6_30.](https://doi.org/10.1007/978-981-97-3302-6_30)

Petter, Stacie, William DeLone, and Ephraim McLean. 2008. "Measuring Information Systems Success: Models, Dimensions, Measures, and Interrelationships." European Journal of Information Systems 17 (2): 236–263. [https://doi.org/10.1057/ejis.2008.15.](https://doi.org/10.1057/ejis.2008.15)

RNL, Halda, and Modern Campus. 2025. 2025 E-Expectations Trend Report: Examining the Online Experiences, Expectations, and Behaviors of College-Bound High School Students. Ruffalo Noel Levitz. [https://files.eric.ed.gov/fulltext/ED675519.pdf.](https://files.eric.ed.gov/fulltext/ED675519.pdf)

Salisu, Shehu Jafaru. "Challenges and Prospect of E-Registration in Ahmadu Bello University, Zaria, Nigeria." NIU Journal of Social Sciences 5, no. 4 (2019): 289–293. [https://www.kampalajournals.ac.ug/ojs/index.php/niujoss/article/view/712](https://www.kampalajournals.ac.ug/ojs/index.php/niujoss/article/view/712).

Salloum, Said A., AlHamad, A., Al-Emran, M., Abdel Monem, A., & Shaalan, K. (2019). Exploring students' acceptance of e-learning through the development of a comprehensive technology acceptance model. *IEEE Access*, *7*, 128445–128462. [https://doi.org/10.1109/ACCESS.2019.2939467](https://doi.org/10.1109/ACCESS.2019.2939467).

Uka, Kanayo Kizito, and Emmanuel Nwabueze Ekwonwune. "Web Based Students' Record Management System for Tertiary Institutions." *International Journal of Advanced Research in Science, Engineering and Technology* 6, no. 6 (June 2019): 9624–31. [https://www.ijarset.com/upload/2019/june/20-IJARSET-Kizzyict-14.pdf](https://www.ijarset.com/upload/2019/june/20-IJARSET-Kizzyict-14.pdf).

VanDerSchaaf, H. P., Daim, T. U., & Başoğlu, N. (2021). Factors influencing student information technology adoption. *IEEE Transactions on Engineering Management*. [https://doi.org/10.1109/TEM.2021.3053966](https://doi.org/10.1109/TEM.2021.3053966)

Venkatesh, Viswanath, Michael G. Morris, Gordon B. Davis, and Fred D. Davis. (2003). User acceptance of information technology: Toward a unified view. *MIS Quarterly*, *27*(3), 425–478. [https://doi.org/10.2307/30036540](https://doi.org/10.2307/30036540)

### Local Literature and Studies

Abang, Kylie Ivy R., Diana Lenore V. Gatmaitan, Florence R. Manalo, Michelle R. Torcelino, Ramon L. Rodriguez, and Elcid A. Serrano. "CCT Online Request of Students Credentials: A Document Management System for Private HIEs in the Philippines." In *2022 2nd International Conference in Information and Computing Research (iCORE)*. IEEE, 2022. [https://doi.org/10.1109/iCORE58172.2022.00024](https://doi.org/10.1109/iCORE58172.2022.00024).

Adra, Jennylyn B., Josefina R. Sarmiento, and Milan E. Bausa. "Student Services Digital Records Management System for the Registrar's Office." *GSJ* (2024). [https://www.globalscientificjournal.com](https://www.globalscientificjournal.com)

Anasan, Genaro, Kenneth Basquial, Mel Cadley, Mecie Camacho, Chysis Pascual, and Myriel Nginsayan. "E-Credentials, Online Credential Request for King's College of the Philippine." *Southeast Asian Journal of Science and Technology* 10, no. 1 (2025): 16–22. [https://sajournal.pti.edu.ph/index.php/sajst/article/view/353](https://sajournal.pti.edu.ph/index.php/sajst/article/view/353).

Bacud, Arlene S., and Generino P. Siddayao. "Online Request System for the Issuance of School Academic Records of Maila Rosario College." *AIDE Interdisciplinary Research Journal* 8, no. 1 (2024): 60–66. [https://doi.org/10.56648/aide-irj.v8i1.110](https://doi.org/10.56648/aide-irj.v8i1.110).

Bringula, Rex P., Julius Jan M. Sarmiento, and Roselle S. Basa. (2017). Computer self-efficacy and its relationship with web portal usage: Evidence from the University of the East. *International Journal of Computing Sciences Research*, *1*(1), 24–29. [https://doi.org/10.25147/ijcsr.2017.001.1.02](https://doi.org/10.25147/ijcsr.2017.001.1.02).

Duran, Micaela, Cristina Tuazon, Sheena Gumarang, and Zenaida Estil. (2025). Online credential request system. *The Light Explorer*, *10*(1). St. Paul University Philippines. [https://doi.org/10.57180/efyt7657](https://doi.org/10.57180/efyt7657)

Flores, Myra G., ed. *Information Technology: Cross-Platform Application and Development*. Quezon: Institute of Industry and Academic Research Incorporated, 2025. [https://doi.org/10.53378/10.25.009](https://doi.org/10.53378/10.25.009).

Mackay, Redone Marie, Peter Laurence Valencia, and Marivic Tangkeko. "Digital Transformation in Philippine Educational Institutions: A Risk and Change-Based Enterprise Architecture Approach." In International Conference on Information and Communication Technology for Intelligent Systems, 277–89. Singapore: Springer, 2026. [https://link.springer.com/chapter/10.1007/978-981-96-8750-3_23](https://link.springer.com/chapter/10.1007/978-981-96-8750-3_23)

Pagay-Cierva, Mary Jane, Anthony Gerant P. Garciaco, Joselito Q. Borong, and Richard Flores. "Enhanced Mobile-Based Records Management and E-Payment with SMS Notification: A Performance Evaluation." *International Journal of Research and Innovation in Social Science* 9, no. 5 (June 6, 2025): 2747–59. [https://doi.org/10.47772/IJRISS.2025.905000212](https://doi.org/10.47772/IJRISS.2025.905000212).

Pardiñan, Eric G., Ricson M. Bondad, and Jivulter C. Mangubat. (2025). Key informants’ perception on records digitization and a web-based technology platform for accreditation of Philippine State Universities and Colleges. *Education and Information Technologies*, *30*, 11127–11150. [https://doi.org/10.1007/s10639-024-13256-z](https://doi.org/10.1007/s10639-024-13256-z).

Purcia, Erwin, and Angelo Velarde. "Student Registration and Records Management Services of the Three Private Universities in the Philippines: Basis for Academic Records Digitization." *American Journal of Multidisciplinary Research and Innovation* 1, no. 4 (2022): 1–10. [https://doi.org/10.54536/ajmri.v1i4.447](https://doi.org/10.54536/ajmri.v1i4.447).

Raralio, Darwin G., Manzano, Wreloyd Q., & Lomibao, Angelo Nathaniel L. (2025). Development of document tracking and archiving system for procurement management office's purchase request in Apayao State College. *International Journal of Research and Scientific Innovation*, *XII*(VII), 1290–1308. [https://doi.org/10.51244/ijrsi.2025.120700132](https://doi.org/10.51244/ijrsi.2025.120700132).

Sacristia, Madel J., Ryan Kerth B. Quelazon, Jaypee H. Briñas, and Johncarlo M. Deloso. (n.d.). Web-based school appointment system. In *Information Technology: Cross-Platform Application and Development*, edited by Myra G. Flores. (Year not stated in source.)

Wagan, Maria Andrea A., Jesus P. Briones, Flormando P. Baldovino, and Rey Fernan G. Refozar. "Digital Transformation in the Records Management of a Private Higher Education Institution in the Philippines." *International Journal of Marketing and Digital Creative* 3, no. 1 (2025): 18–33. [https://doi.org/10.31098/ijmadic.v3i1.2878](https://doi.org/10.31098/ijmadic.v3i1.2878)

Republic Act No. 8792. (2000). *Electronic Commerce Act of 2000*. Official Gazette of the Republic of the Philippines. [https://www.officialgazette.gov.ph/2000/06/14/republic-act-no-8792/](https://www.officialgazette.gov.ph/2000/06/14/republic-act-no-8792/).

Republic Act No. 10173. (2012). *Data Privacy Act of 2012*. Official Gazette of the Republic of the Philippines. [https://www.officialgazette.gov.ph/2012/08/15/republic-act-no-10173/](https://www.officialgazette.gov.ph/2012/08/15/republic-act-no-10173/).

Republic Act No. 11032. (2018). *Promoting Ease of Doing Business and Efficient Delivery of Government Services*. Official Gazette of the Republic of the Philippines. [https://www.officialgazette.gov.ph/2018/05/28/republic-act-no-11032/](https://www.officialgazette.gov.ph/2018/05/28/republic-act-no-11032/).

Republic Act No. 12254. (2025). *E-Governance Act*. Supreme Court E-Library. [https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/99787](https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/99787).

## CHAPTER III RESEARCH METHODOLOGY

This chapter comprised the Research Design, Respondent, Sampling Technique, Instrument Used, and Statistical Statement Data of our study. “ **OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents in Selected School in North Caloocan”.**

### Research Design

The researchers will utilize the Applied Research design, specifically adopting a Descriptive-Developmental approach.

Applied Research is employed as the study focuses on finding a practical solution to a specific problem—the manual and inefficient process of requesting student credentials. Rather than just expanding theoretical knowledge, this research aims to develop a functional tool, OneClick Credentials, to improve institutional services.

The Descriptive component of the design involves gathering and analyzing data regarding the current manual system's "as-is" condition. It seeks to describe the existing bottlenecks, processing times, and user pain points to establish the requirements for the new system.

The Developmental component refers to the actual "to-be" process of designing, coding, and testing the software. This involves the systematic process of building the web-based platform, integrating the payment gateway, and setting up the automated email notification system based on the gathered requirements.

By combining these approaches, the researchers ensure that the developed system is not only technically sound but also strategically designed to meet the actual needs of the students and the administrative staff of the institution.

### Respondent of the Study

The respondents of the study will consist of currently enrolled college students at University of Caloocan City in North Caloocan. These students are selected because they are potential users of the proposed web-based appointment and payment system for requesting student documents.

A total of 50 students will be selected as respondents of the study. They will be asked to answer a survey questionnaire prepared by the researchers to gather information about their experiences in requesting academic documents and their perception of the proposed system.

Participation in the study will be voluntary, and the information collected from the respondents will be treated with confidentiality and will be used strictly for academic purposes.

### Sampling Techniques

The study will use random sampling, a probability sampling technique in which every member of the population has an equal chance of being selected as a respondent. This method helps reduce bias and ensures fairness in selecting participants for the study.

In this research, the respondents will be randomly selected from the list of currently enrolled students at University of Caloocan City located in North Caloocan. The researchers will randomly choose students who will participate in the survey questionnaire.

Through random sampling, the researchers aim to gather reliable and unbiased data regarding the current process of requesting student documents and the potential effectiveness of the proposed system titled **“OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents.”**

### Instruments Used

The researchers used three instruments to gather the necessary data for the study titled **“OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents.”**

**Questionnaire** was used to collect quantitative data from students regarding their experiences in requesting school documents and their perception of the proposed system. The questionnaire contained structured questions using a Likert scale to measure convenience, efficiency, and usability.

**Interview** guide was prepared to gather qualitative data from selected school staff responsible for processing student credentials. This helped the researchers understand the current procedures, challenges, and possible improvements in the document request process.

**Observation** checklist was used to observe the existing process of requesting documents in the registrar’s office, including the steps involved, waiting time, and common issues encountered.

### Construction of the Instrument

The research instruments were constructed by the researchers based on the objectives of the study and related literature on online appointment and payment systems.

The survey questionnaire was designed to gather relevant data about the current document request process and the potential benefits of implementing the OneClick Credentials system.

Before distribution, the instruments were reviewed and validated by research advisers and subject experts to ensure clarity, relevance, and reliability of the questions.

### Validation of the Instrument

The research instrument used in this study was validated to ensure its reliability and relevance to the objectives of the research. The questionnaire was reviewed by research advisers and selected faculty members from University of Caloocan City located in North Caloocan.

They evaluated the clarity, structure, and appropriateness of the questions related to the proposed system titled **“OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents in Selected School in North Caloocan .”**

Their suggestions and recommendations were carefully considered by the researchers. Necessary revisions were made to improve the questionnaire before it was finalized and distributed to the respondents for data collection.

### Distribution and Retrieval of the Instrument

The researchers distributed the validated questionnaires to selected student respondents from University of Caloocan City in North Caloocan. The distribution was conducted through printed copies and online forms to make it accessible and convenient for the participants. Before answering the questionnaire, the purpose of the study was clearly explained to the respondents.

After completing the questionnaire, the researchers immediately retrieved the responses. All collected data were carefully organized, recorded, and prepared for analysis to support the findings and objectives of the study.

### Statistical Treatment of Data

To accurately interpret the data gathered from the respondents, the researchers will utilize the following statistical tools. These formulas will ensure that the findings of the study are objective and mathematically sound.

### Frequency and Percentage

This will be used to describe the profile of the respondents (e.g., year level, department). The formula is:

Where:

· P = Percentage

𝑃 = 𝑓 𝑛 𝑥 100

1. *f* = Frequency (number of responses)
2. *n* = Total number of respondents

### Weighted Mean

This is the primary tool for analyzing the responses from the Likert Scale survey. It will determine the average rating for the system's usability, efficiency, and security. The formula is:

Where:

𝑊 𝑀 =

∑ (𝑓 ∙ 𝑤) 𝑛

1. *W M* = Weighted Mean
2. Σ (f · w) = Sum of the product of frequency and weight
3. *n =* Total number of respondents

### Verbal Interpretation

To give meaning to the calculated weighted mean, the following scale will be used to interpret the level of satisfaction and performance of OneClick Credentials:

### Mean

1.0 - 1.80

1.81 - 2.60

2.61 - 3.40

3.41 - 4.20

4.21 - 5.0

**Verbal Interpretation** Most Problematic Manual Process More Problematic Manual Process Problematic Manual Process

Less Problematic Manual Process Least Problematic Manual Process

### Mean

1.0 - 1.80

1.81 - 2.60

2.61 - 3.40

3.41 - 4.20

4.21 - 5.0

### Verbal Interpretation

Most Preferred Manual Process Upgrade More Preferred Manual Process Upgrade Preferred Manual Process Upgrade Less Preferred Manual Process Upgrade Least Preferred Manual Process Upgrade

### Mean

1.0 - 1.80

1.81 - 2.60

2.61 - 3.40

3.41 - 4.20

4.21 - 5.0

### Verbal Interpretation

Most Satisfied with Current Process More Satisfied with Current Process Satisfied with Current Process

Less Satisfied with Current Process Least Satisfied with Current Process

### Mean

1.0 - 1.80

1.81 - 2.60

2.61 - 3.40

3.41 - 4.20

4.21 - 5.0

### Verbal Interpretation

Most Proposed Process Enhancement More Proposed Process Enhancement Proposed Process Enhancement

Less Proposed Process Enhancement Least Proposed Process Enhancement

## CHAPTER IV — PRESENTATION, ANALYSIS AND INTERPRETATION OF DATA

This chapter consists of presentation, analysis and interpretation of data for our study, **“OneClick Credentials: A Web-Based Appointment and Payment System for Student Documents.”**

**Table 1.1 Respondent’s Age**

| **Age of the Respondents** | **Frequency** | **Percentage** | **Rank** |
| --- | --- | --- | --- |
| **16 - 18 years old** | 42 | 84% | 1 |
| **19 - 21 years old** | 8 | 16% | 2 |
| **Total** | 50 | 100% |  |

The data in Table 1.1 shows that most respondents are aged 16–18 years old, with a frequency of 42 or 84%, making it the highest among the age groups. On the other hand, only 8 respondents or 16% fall under the 19–21 years old category. This clearly indicates that the majority of the participants belong to the younger age group, while the older group represents a smaller portion of the sample. The results highlight a significant difference in the distribution of respondents based on age.

Participants in the younger age bracket predominated mainly because they represented the larger and more accessible group of students during the data collection. In many students or schools, age 16–18 are more numerous (e.g., senior high or early college), making them more likely to be selected as respondents.

**Table 1.2 Respondent’s Gender**

| **Gender of the Respondents** | **Frequency** | **Percentage** | **Rank** |
| --- | --- | --- | --- |
| **Male** | 28 | 56% | 1 |
| **Female** | 22 | 44% | 2 |
| **Total** | 50 | 100% |  |

The results presented in Table 1.2 indicate that the majority of respondents are male, with 28 respondents or 56%, while 22 respondents or 44% are female. This shows that male respondents slightly outnumber female respondents in the study. Although the difference is not very large, males still present the higher percentage of the sample. The data reveals a fairly balanced distribution of respondents in terms of gender, but with a noticeable dominance of male participants.

This results suggests that male respondents may be more represented because the selected class or section has a higher number of male students. It is also possible that male students were more available or more willing to participate during the data collection. Additionally, male students may show greater interest in the topic of the study, which could influence their participation rate. However, since the difference between male and female respondents is not too wide, the results can still reflect the perspectives of both genders, making the finding more balanced and reliable.

**Table 1.3**

**Respondent’s Highest Educational Attainment**

| **Educational Attainment** | **Frequency** | **Percentage** | **Rank** |
| --- | --- | --- | --- |
| **Grade 9** | 36 | 72% | 1 |
| **Grade 12** | 14 | 28% | 2 |
| **Total** | 50 | 100% |  |

The information in Table 1.3 shows that the majority of respondents are in Grade 9, with 36 respondents or 72%, while 14 respondents or 28% are in Grade 12. This indicates that Grade 9 students dominate the sample and represent a larger portion compared to Grade 12 students. The data also shows clearly a noticeable difference in the number of respondents between the two grade levels, with Grade 9 having the highest frequency.

This result suggests that Grade 9 students are more willing and cooperative in answering the questionnaire, which contributed to their higher participation. The higher number of Grade 9 respondents may influence the overall results of the study, as it mainly reflects the responses and perspective of students from this grade level.

**Table 1.4**

**Respondent’s Primary Device used for Internet Access**

| **Primary Device** | **Frequency** | **Percentage** | **Rank** |
| --- | --- | --- | --- |
| **Smartphone** | 45 | 90% | 1 |
| **Tablet** | 3 | 6% | 2 |
| **Computer** | 2 | 4% | 3 |
| **Total** | 50 | 100% |  |

The table shows that most of the respondents use smartphones as their main device for internet access, with 45 out of 50, or 90%. Tablets come next with 3 respondents or 6%, while computers are the least used, with only 2 respondents or 4%.

This means that smartphones are the most commonly used device among the three options. This means that smartphones are the top choice because they are easy to use, easy to carry, and always available. Many students already have smartphones, so they can access the internet anytime and anywhere. This also shows that it is important to create a system that works well on mobile phones, especially for requesting school credentials, so users can use it more easily and conveniently.

**Table 1.5**

**Respondent’s Type of Transportation usually used to go to School**

| **Type of Transportation** | **Frequency** | **Percentage** | **Rank** |
| --- | --- | --- | --- |
| **Walking** | 25 | 50% | 1 |
| **Jeep** | 1 | 2% | 4 |
| **Tricycle** | 18 | 36% | 2 |
| **Private** | 6 | 12% | 3 |
| **Total** | 50 | 100% |  |

According to the results, walking is the most common way of going to school, with 25 respondents or 50%. Tricycle comes next with 18 respondents or 36%, followed by private vehicles with 6 respondents or 12%. Jeep is the least used, with only 1 respondent or 2%. This clearly reveals that most students prefer walking compared to other transportation options.

This explains that many students live near the school, so walking is the easiest and most convenient way for them. It also shows that distance and accessibility affect their choice of transportation. Since fewer students use jeep or private vehicles, it may be because of cost, availability, or short travel distances. This suggests that location plays an important role in how students travel to school.

**Table 2**

**The common problems encountered by students in the current manual process**

| **Common Problems Encountered** | **Average** | **Verbal Interpretation** | **Rank** |
| --- | --- | --- | --- |
| Long lines at the registrar and long waiting lines | 2.90 | Problematic Manual Process | 2 |
| No updates or notifications, hard to check status | 2.78 | Problematic Manual Process | 1 |
| Travel expenses and traffic, inconvenient on-site payment | 2.98 | Problematic Manual Process | 3 |
| No dashboard to track request in real time | 3.24 | Problematic Manual Process | 5 |
| Delays due to manual research processing and retrieval | 3.1 | Problematic Manual Process | 4 |

The findings show that all indicators are considered problematic manual processes, with average scores ranging from 2.78 to 3.24. The highest-ranked problem is having no updates or notifications and difficulty checking the status of a request (2.78, Rank 1), followed by long lines at the registrar and long waiting lines (2.90, Rank 2) and travel expenses and traffic together with inconvenient on-site payment (2.98, Rank 3). Delays due to manual research, processing, and retrieval (3.10, Rank 4) and having no dashboard to track requests in real time (3.24, Rank 5) complete the list of commonly encountered problems.

This means that respondents favor having an online system because it makes the process faster, easier, and more convenient. It shows that students want a system that allows them to request, track, and pay for documents online, reducing the need to go to school and making the whole process more efficient.

**Table 2.1**

**Students’ perceived necessity for an automated document management system**

| **Indicators of Necessity** | **Average** | **Verbal Interpretation** | **Rank** |
| --- | --- | --- | --- |
| Converting the current manual paper filing steps into an online system | 3.12 | Preferred Manual Process Upgrade | 3 |
| The importance of adding a digital dashboard to help staff find record faster and reduce workload | 2.82 | Preferred Manual Process Upgrade | 2 |
| A single platform to request and track documents from home | 2.74 | Preferred Manual Process Upgrade | 1 |
| Ensuring student visit only at scheduled time for document pickup | 3.18 | Preferred Manual Process Upgrade | 5 |
| Adding secure online payments to reduce onsite cash handling | 3.14 | Preferred Manual Process Upgrade | 4 |

The findings show that all indicators are considered preferred by the respondents, with average scores ranging from 2.74 to 3.18. Higher ratings are given to features like online payment and changing the manual process into an online system, followed by reducing in-person visits and adding a digital dashboard. The use of one platform for requesting and tracking documents is also viewed positively.

This means that respondents favor having an online system because it makes the process faster, easier, and more convenient. It shows that students want a system that allows them to request, track, and pay for documents online, reducing the need to go to school and making the whole process more efficient.

**Table 2.2**

**Students’ level of satisfaction with the current manual system**

| **Satisfaction Indicators** | **Average** | **Verbal Interpretation** | **Rank** |
| --- | --- | --- | --- |
| Your satisfaction with visiting the school for requests and follow-ups | 3.2 | Satisfied with Current Process | 4 |
| Your satisfaction with waiting time in long lines | 3.62 | Less Satisfied with Current Process | 5 |
| Your satisfaction with the updates on your document’s status | 2.26 | More Satisfied with Current Process | 1 |
| Your satisfaction with the on-site cash only payment requirements | 3.04 | Satisfied with Current Process | 3 |
| Your general satisfaction with the current manual system | 2.84 | Satisfied with Current Process | 2 |

The table shows that students are generally satisfied with the current process, with an overall average of 2.84. Higher satisfaction is seen in receiving updates on document status, while lower satisfaction is observed in long waiting time and the need to visit the school.

This means that although the system is acceptable, it still causes inconvenience. Improving the process, especially by reducing waiting time and adding online options, can make it more efficient and convenient for students.

**Table 2.3**

**Students’ suggested features for an automated document management system**

| **Suggestions** | **Average** | **Verbal Interpretation** | **Rank** |
| --- | --- | --- | --- |
| Online Requesting: Online system for document forms | 2.64 | Proposed Process Enhancement | 2 |
| Appointment Scheduling: Set a pickup schedule to avoid crowding | 2.78 | Proposed Process Enhancement | 3 |
| Online Payment Integration: Secure online payments | 2.3 | More Proposed Process Enhancement | 1 |
| Real-time Status Tracking: Track requests progress | 3.16 | Proposed Process Enhancement | 4 |
| Automated Notifications: Instant sms/email updates | 3.86 | Less Proposed Process Enhancement | 5 |

The data shows that respondents mostly suggested improving the document request service through online payment integration, which received the highest average score (2.30) and ranked 1st. This was followed by online requesting (2.64, 2nd) and appointment scheduling (2.78, 3rd). Real-time status tracking (3.16, 4th) and automatic notifications (3.86, 5th) were suggested less often.

The results show that respondents want a document request service that is faster and easier to use. They preferred online payment, online requesting, and appointment scheduling because these features can save time and make the process more convenient. The other suggestions are still useful but were considered less important.

## CHAPTER V — SUMMARY OF FINDINGS, CONCLUSION AND RECOMMENDATION

This chapter presents the summary of the findings, conclusions and recommendations based on the data in the previous chapter. For thesis **OneClick Credentials: A web-based Appointment and Online Payment for school Documents in North Caloocan.**

### Summary of Findings

Based on the presented, analyzed and interpreted data in preceding chapter the researchers came up with the following findings:

### On the profile of the respondents

   - 42 or 84 percent of the respondent belonged to the age bracket of 16 18 years old
   - 28 or 56 percent of the respondents are male
   - 36 or 72 percent of the respondents are in Grade 9
   - 45 or 90 percent of the respondents use smartphones for internet access
   - 25 or 50 percent of the respondents walk to school

### Common problems encountered in the current manual process

The first three ranks are:

1. “No updates or notifications, hard to check status” with a 2.78 average.
2. “Long lines at the registrar and long waiting lines” with a 2.90 average.
3. “Travel expenses and traffic, inconvenient on-site payment” with a 2.98 average.

### Perceived necessity of an automated document management system

The first three ranks are:

1. “A single platform to request and track documents from home” with a 2.74 average.
2. “Adding a digital dashboard to help staff find records faster and reduce workload” with a 2.82 average.
3. “Converting the current manual paper filing steps into an online system” with a 3.12 average.

### Level of satisfaction with the current manual system

The first three ranks are:

1. “Satisfaction with the updates on your document’s status” with a 2.26 average.
2. “General satisfaction with the current manual system” with a 2.84 average.
3. “Satisfaction with the on-site cash-only payment requirements” with a
3.04 average.

### Suggested features for an automated document management system

The first three ranks are:

1. “Online Payment Integration: Secure online payments” with a 2.30 average.
2. “Online Requesting: Online system for document forms” with a 2.64 average.
3. “Appointment Scheduling: Set a pickup schedule to avoid crowding” with a 2.78 average.

### Conclusion

Based on the summary of findings, researchers therefore conclude the following

1. That the respondents are mostly 16–18 years old, male, and currently enrolled in Grade 9.
2. That students experience problems with the manual process, such as checking document status, long lines, and travel expenses.
3. That online document requests and tracking can make the process easier and more convenient for students.
4. That students have different levels of satisfaction with the current manual system, especially regarding waiting time and document status updates.
5. That online payments, online document requests, and appointment scheduling are the most preferred features of the proposed system.

### Recommendation

Based on findings and conclusions arrived at, researchers recommend the following:

1. School administrators should maintain accurate and updated records of student document requests.
2. System should provide a feature that allows students to view available appointment schedules.
3. System should send notifications to inform students about their appointment schedules and request updates.
4. School staff should regularly check and update request statuses to provide accurate information to students.
5. Future researchers should improve the system by adding more features to make document requesting faster and more convenient.
