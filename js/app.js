(() => {
  'use strict';

  // Configure pdf.js worker if loaded
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  const state = {
    jobs: [],
    activeTab: 'pdf',
    selectedFile: null,
    cvText: '',
    matchedJobs: [],
    hasAnalyzedCV: false,
    platformFilter: 'ALL',
    categoryFilter: 'ALL',
  };

  // DOM Elements
  const consentCheckbox = document.getElementById('uupdp-consent');
  const inputGate = document.getElementById('input-gate');
  const tabPdf = document.getElementById('tab-pdf');
  const tabText = document.getElementById('tab-text');
  const panelPdf = document.getElementById('panel-pdf');
  const panelText = document.getElementById('panel-text');
  const pdfDropzone = document.getElementById('pdf-dropzone');
  const pdfInput = document.getElementById('pdf-file-input');
  const fileSelectedName = document.getElementById('file-selected-name');
  const cvTextarea = document.getElementById('cv-textarea');
  const analyzeBtn = document.getElementById('analyze-btn');
  const browseAllBtn = document.getElementById('browse-all-btn');
  const inputError = document.getElementById('input-error');

  const resultsSection = document.getElementById('results-section');
  const cvFeedbackBlock = document.getElementById('cv-feedback-block');
  const scoreValueEl = document.getElementById('score-value');
  const diagnosticGrid = document.getElementById('diagnostic-grid');
  const jobsHeading = document.getElementById('jobs-heading');
  const emptyMatchBanner = document.getElementById('empty-match-banner');
  const jobsGrid = document.getElementById('jobs-grid');
  const platformFilters = document.getElementById('platform-filters');
  const categoryFilter = document.getElementById('category-filter');

  // Load curated jobs.json
  async function loadJobs() {
    try {
      const res = await fetch('data/jobs.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal memuat data peluang.');
      const data = await res.json();
      state.jobs = Array.isArray(data.jobs) ? data.jobs.filter((j) => j.is_active) : [];
    } catch (err) {
      console.error(err);
      state.jobs = [];
    }
  }

  // UU PDP Consent Gate
  function syncConsentGate() {
    const consented = consentCheckbox.checked;
    inputGate.classList.toggle('is-locked', !consented);
    inputGate.setAttribute('aria-disabled', String(!consented));
    pdfInput.disabled = !consented;
    cvTextarea.disabled = !consented;
    analyzeBtn.disabled = !consented;
    if (consented) hideError();
  }

  consentCheckbox.addEventListener('change', syncConsentGate);

  // Tabs
  function switchTab(tab) {
    state.activeTab = tab;
    const isPdf = tab === 'pdf';
    tabPdf.classList.toggle('is-active', isPdf);
    tabPdf.setAttribute('aria-selected', String(isPdf));
    tabText.classList.toggle('is-active', !isPdf);
    tabText.setAttribute('aria-selected', String(!isPdf));
    panelPdf.hidden = !isPdf;
    panelText.hidden = isPdf;
    hideError();
  }

  tabPdf.addEventListener('click', () => switchTab('pdf'));
  tabText.addEventListener('click', () => switchTab('text'));

  // File Selection & Drag/Drop
  function handleFile(file) {
    hideError();
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      showError('Format file harus PDF (.pdf).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showError('Ukuran file PDF maksimal 5 MB.');
      return;
    }
    state.selectedFile = file;
    fileSelectedName.textContent = `Terpilih: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    fileSelectedName.hidden = false;
  }

  pdfInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

  pdfDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (consentCheckbox.checked) pdfDropzone.classList.add('is-dragover');
  });

  pdfDropzone.addEventListener('dragleave', () => {
    pdfDropzone.classList.remove('is-dragover');
  });

  pdfDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    pdfDropzone.classList.remove('is-dragover');
    if (!consentCheckbox.checked) {
      showError('Centang persetujuan privasi di atas terlebih dahulu untuk memproses CV Anda.');
      return;
    }
    handleFile(e.dataTransfer.files[0]);
  });

  // Extract text from PDF locally using pdf.js
  async function extractPdfText(file) {
    if (!window.pdfjsLib) {
      throw new Error('Library PDF belum termuat. Gunakan tab "Tempel Teks CV".');
    }
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map((item) => item.str);
      fullText += `${strings.join(' ')}\n`;
    }
    return fullText.trim();
  }

  // Client-Side Global-Readiness CV Analyzer
  function analyzeCV(rawText) {
    const text = rawText.trim();
    const lower = text.toLowerCase();
    const diagnostics = [];
    let score = 100;

    // 1. Indonesian CV Anti-Patterns (PII / Bias triggers on global platforms)
    const antiPatterns = [
      { regex: /\b(nik|no\.?\s*ktp|ktp)\b/i, label: 'NIK/KTP' },
      { regex: /\b(agama|islam|kristen|katolik|hindu|buddha|konghucu)\b/i, label: 'Agama' },
      { regex: /\b(status pernikahan|belum menikah|sudah menikah|lajang|menikah)\b/i, label: 'Status Pernikahan' },
      { regex: /\b(tinggi badan|berat badan|tb\/bb)\b/i, label: 'Tinggi/Berat Badan' },
      { regex: /\b(tempat,?\s*tanggal lahir|ttl)\b/i, label: 'Tempat/Tanggal Lahir' },
    ];
    const foundAnti = antiPatterns.filter((p) => p.regex.test(text)).map((p) => p.label);

    if (foundAnti.length === 0) {
      diagnostics.push({
        title: '1. Etika CV Global (Anti-Pattern ID)',
        pass: true,
        status: 'Bersih',
        body: 'Tidak ditemukan data sensitif lokal (NIK, agama, status nikah, atau data fisik). Sudah sesuai standar privasi rekrutmen global.',
      });
    } else {
      score -= Math.min(25, foundAnti.length * 10);
      diagnostics.push({
        title: '1. Etika CV Global (Anti-Pattern ID)',
        pass: false,
        status: 'Perlu Dihapus',
        body: `Ditemukan indikasi ${foundAnti.join(', ')}. Platform global (AS/Eropa) melarang atau menghindari data ini demi mencegah bias. Hapus sebelum melamar.`,
      });
    }

    // 2. Language & Remote Readiness (EN vs ID)
    const enMarkers = ['experience', 'education', 'skills', 'summary', 'developed', 'managed', 'led', 'built', 'responsible', 'project'];
    const idMarkers = ['pengalaman', 'pendidikan', 'keahlian', 'ringkasan', 'mengembangkan', 'mengelola', 'tanggung jawab', 'proyek', 'bekerja'];
    const enHits = enMarkers.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower)).length;
    const idHits = idMarkers.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower)).length;

    if (enHits >= idHits && enHits >= 2) {
      diagnostics.push({
        title: '2. Bahasa & Kesiapan Remote',
        pass: true,
        status: 'Bahasa Inggris',
        body: 'CV Bahasa Inggris terdeteksi. Format bahasa sudah siap untuk screening platform freelance global.',
      });
    } else {
      score -= 20;
      diagnostics.push({
        title: '2. Bahasa & Kesiapan Remote',
        pass: false,
        status: 'Perlu Inggris',
        body: 'CV terdeteksi dominan Bahasa Indonesia. Mayoritas platform global (Mercor, micro1, Ethos) mewajibkan CV Bahasa Inggris. Terjemahkan ringkasan & pengalaman kerja Anda.',
      });
    }

    // 3. Quantified Impact Check
    const metricMatches = text.match(/(\d+%|\$\s?\d+|rp\s?\d+|\d+x|\d+\+|\b\d{2,}\s*(users|klien|clients|projects|hours|jam|ms|sec))/gi) || [];
    if (metricMatches.length >= 3) {
      diagnostics.push({
        title: '3. Dampak Terukur (Quantified Impact)',
        pass: true,
        status: `${metricMatches.length} Metrik`,
        body: `Bagus: Ditemukan ${metricMatches.length} angka/persentase terukur yang memperkuat bukti pencapaian Anda.`,
      });
    } else {
      score -= 20;
      diagnostics.push({
        title: '3. Dampak Terukur (Quantified Impact)',
        pass: false,
        status: 'Kurang Angka',
        body: 'Masih dominan deskriptif. Tambahkan angka terukur (contoh: %, $, jumlah user, pengurangan waktu) pada poin pengalaman kerja Anda.',
      });
    }

    // 4. Structure & Portfolio Links
    const hasLink = /(github\.com|linkedin\.com|behance\.net|dribbble\.com|portfolio|https?:\/\/)/i.test(text);
    const hasSections = /(experience|pengalaman|skills|keahlian|education|pendidikan)/i.test(text);
    if (hasLink && hasSections) {
      diagnostics.push({
        title: '4. Struktur & Tautan Portofolio',
        pass: true,
        status: 'Lengkap',
        body: 'Struktur utama dan tautan portofolio/profil profesional (GitHub/LinkedIn/Website) terdeteksi.',
      });
    } else {
      score -= 15;
      const missing = [];
      if (!hasSections) missing.push('bagian Experience/Skills/Education');
      if (!hasLink) missing.push('tautan GitHub / LinkedIn / Portofolio');
      diagnostics.push({
        title: '4. Struktur & Tautan Portofolio',
        pass: false,
        status: 'Belum Lengkap',
        body: `Pertimbangkan menambahkan ${missing.join(' dan ')} agar reviewer global dapat memverifikasi karya Anda.`,
      });
    }

    return {
      score: Math.max(20, Math.min(100, score)),
      diagnostics,
    };
  }

  // Match CV text against jobs.json tags
  function matchJobs(cvText) {
    const lower = cvText.toLowerCase();
    return state.jobs
      .map((job) => {
        const matchedTags = (job.tags || []).filter((tag) => {
          const escaped = tag.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(lower);
        });
        return { ...job, matchedTags, matchScore: matchedTags.length };
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }

  // Render Diagnostics
  function renderFeedback(result) {
    scoreValueEl.textContent = result.score;
    diagnosticGrid.innerHTML = result.diagnostics
      .map(
        (d) => `
      <article class="diag-card ${d.pass ? 'is-pass' : 'is-warn'}">
        <div class="diag-title">
          <span>${escapeHtml(d.title)}</span>
          <span class="diag-status">${escapeHtml(d.status)}</span>
        </div>
        <p class="diag-body">${escapeHtml(d.body)}</p>
      </article>`
      )
      .join('');
    cvFeedbackBlock.hidden = false;
  }

  // Render Jobs Grid
  function renderJobs() {
    const sourceList = state.hasAnalyzedCV ? state.matchedJobs : state.jobs.map((j) => ({ ...j, matchedTags: [], matchScore: 0 }));
    const filtered = sourceList.filter((job) => {
      const okPlatform = state.platformFilter === 'ALL' || job.platform === state.platformFilter;
      const okCategory = state.categoryFilter === 'ALL' || job.category === state.categoryFilter;
      return okPlatform && okCategory;
    });

    const anyMatches = state.hasAnalyzedCV && state.matchedJobs.some((j) => j.matchScore > 0);
    emptyMatchBanner.hidden = !(state.hasAnalyzedCV && !anyMatches);

    if (filtered.length === 0) {
      jobsGrid.innerHTML = '<p class="section-sub">Tidak ada peluang aktif untuk filter yang dipilih.</p>';
      return;
    }

    jobsGrid.innerHTML = filtered
      .map((job) => {
        const matchBadge =
          job.matchScore > 0
            ? `<span class="job-match">Cocok: ${job.matchScore} skill</span>`
            : '';
        const tagsHtml = (job.tags || [])
          .slice(0, 7)
          .map((tag) => {
            const isMatched = job.matchedTags && job.matchedTags.includes(tag);
            return `<span class="tag-chip ${isMatched ? 'is-matched' : ''}">${escapeHtml(tag)}</span>`;
          })
          .join('');

        return `
        <article class="job-card">
          <div>
            <div class="job-top">
              <span class="job-platform">${escapeHtml(job.platform)} · ${escapeHtml(job.category)}</span>
              ${matchBadge}
            </div>
            <h3 class="job-title">${escapeHtml(job.title)}</h3>
            <div class="job-rate">Estimasi Rate: ${escapeHtml(job.rate_display || 'Kompetitif')} · ${escapeHtml(job.language_req || 'English')}</div>
            <p class="job-desc">${escapeHtml(job.description)}</p>
          </div>
          <div class="job-tags">${tagsHtml}</div>
          <div class="job-cta-wrap">
            <a href="${escapeHtml(job.referral_url)}" target="_blank" rel="noopener noreferrer nofollow" class="btn-primary">
              Lamar di ${escapeHtml(job.platform)} ↗
            </a>
            <span class="job-cta-note">Membuka situs eksternal &bull; Tautan referral</span>
          </div>
        </article>`;
      })
      .join('');
  }

  // Analyze Button Handler
  analyzeBtn.addEventListener('click', async () => {
    hideError();
    if (!consentCheckbox.checked) {
      showError('Centang persetujuan privasi di atas terlebih dahulu untuk memproses CV Anda.');
      return;
    }

    let text = '';
    try {
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = 'Menganalisis di Browser...';

      if (state.activeTab === 'pdf') {
        if (!state.selectedFile) {
          showError('Pilih file PDF CV Anda terlebih dahulu, atau gunakan tab "Tempel Teks CV".');
          return;
        }
        text = await extractPdfText(state.selectedFile);
        if (text.split(/\s+/).filter(Boolean).length < 50) {
          showError(
            'Teks tidak terbaca dari PDF ini (kemungkinan hasil scan gambar). Silakan salin teks CV Anda dan gunakan tab "Tempel Teks CV".'
          );
          return;
        }
      } else {
        text = cvTextarea.value.trim();
        if (text.split(/\s+/).filter(Boolean).length < 50) {
          showError('Teks CV terlalu singkat (minimal 50 kata) agar sistem dapat mendeteksi skill dan memberi masukan yang akurat.');
          return;
        }
      }

      state.cvText = text;
      state.hasAnalyzedCV = true;
      const feedback = analyzeCV(text);
      state.matchedJobs = matchJobs(text);

      renderFeedback(feedback);
      jobsHeading.textContent = 'Peluang Freelance Global yang Cocok dengan Profil Anda';
      renderJobs();
      resultsSection.hidden = false;
      resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showError(err.message || 'Terjadi kesalahan saat membaca CV di browser.');
    } finally {
      analyzeBtn.disabled = !consentCheckbox.checked;
      analyzeBtn.textContent = 'Analisis CV & Cari Peluang Cocok';
    }
  });

  // Browse All without CV
  browseAllBtn.addEventListener('click', () => {
    state.hasAnalyzedCV = false;
    cvFeedbackBlock.hidden = true;
    jobsHeading.textContent = 'Semua Peluang Freelance Global Aktif';
    renderJobs();
    resultsSection.hidden = false;
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Filters
  platformFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-platform]');
    if (!btn) return;
    state.platformFilter = btn.dataset.platform;
    platformFilters.querySelectorAll('.filter-pill').forEach((el) => el.classList.remove('is-active'));
    btn.classList.add('is-active');
    renderJobs();
  });

  categoryFilter.addEventListener('change', (e) => {
    state.categoryFilter = e.target.value;
    renderJobs();
  });

  // Modals
  let lastFocused = null;
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open-modal]');
    if (opener) {
      lastFocused = opener;
      const modal = document.getElementById(opener.dataset.openModal);
      if (modal) {
        modal.hidden = false;
        modal.querySelector('[data-close-modal]')?.focus();
      }
    }
    if (e.target.closest('[data-close-modal]') || e.target.classList.contains('modal-backdrop')) {
      closeAllModals();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => {
      m.hidden = true;
    });
    if (lastFocused) lastFocused.focus();
  }

  function showError(msg) {
    inputError.textContent = msg;
    inputError.hidden = false;
  }

  function hideError() {
    inputError.hidden = true;
    inputError.textContent = '';
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  loadJobs();
})();
