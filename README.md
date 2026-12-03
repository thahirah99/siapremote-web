# SiapRemote.my.id

**Cek Kesiapan CV Global & Direktori Peluang Freelance Remote**

SiapRemote.my.id is a zero-backend, privacy-first web application designed to help Indonesian professionals evaluate their CVs against international remote hiring standards and discover curated freelance/AI-training opportunities on global platforms (such as Mercor, micro1, Outlier, and Ethos).

---

## Key Features

- **100% Client-Side Processing (UU PDP Aligned):** All PDF text extraction (via PDF.js) and CV evaluation run locally in the user's browser memory. No files, resumes, or personal data are uploaded to or stored on any server.
- **Global Remote CV Diagnostics:**
  - **Indonesian CV Anti-Pattern Detection:** Flags local PII/bias triggers (NIK/KTP, religion, marital status, height/weight, place/date of birth) that should be removed for US/European applications.
  - **Language & Readiness Check:** Detects whether the CV is primarily in English or Indonesian.
  - **Quantified Impact Analysis:** Scans for measurable metrics (`%`, `$`, user counts, time savings).
  - **Structure & Portfolio Verification:** Checks for standard resume sections and external links (GitHub, LinkedIn, Behance, portfolio URLs).
- **Skill-Based Opportunity Matching:** Matches keywords from the user's CV against active listings in `data/jobs.json` and ranks roles by skill overlap.
- **Static JSON Curation Admin (`admin.html`):** Includes a browser-based management UI to add, edit, pause, or delete job listings and export an updated `jobs.json` file for Git commits.

---

## Project Structure

```text
├── index.html          # Main application UI & privacy/terms modals
├── admin.html          # Local curation dashboard for managing jobs.json
├── css/
│   └── styles.css      # Responsive styling & design tokens
├── js/
│   ├── app.js          # PDF.js extraction, CV analyzer, skill matcher, filters
│   └── admin.js        # CRUD interface & JSON exporter for jobs.json
└── data/
    └── jobs.json       # Curated remote freelance & AI evaluation listings