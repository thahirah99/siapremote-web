(() => {
  'use strict';

  let jobs = [];
  const today = new Date().toISOString().slice(0, 10);

  const form = document.getElementById('job-form');
  const formHeading = document.getElementById('form-heading');
  const idInput = document.getElementById('job-id');
  const platformInput = document.getElementById('job-platform');
  const titleInput = document.getElementById('job-title');
  const categoryInput = document.getElementById('job-category');
  const tagsInput = document.getElementById('job-tags');
  const langInput = document.getElementById('job-lang');
  const rateInput = document.getElementById('job-rate');
  const descInput = document.getElementById('job-desc');
  const urlInput = document.getElementById('job-url');
  const activeInput = document.getElementById('job-active');
  const resetBtn = document.getElementById('reset-form-btn');
  const downloadBtn = document.getElementById('download-json-btn');
  const tableBody = document.getElementById('jobs-table-body');
  const jobCount = document.getElementById('job-count');

  async function init() {
    try {
      const res = await fetch('data/jobs.json', { cache: 'no-store' });
      const data = await res.json();
      jobs = Array.isArray(data.jobs) ? data.jobs : [];
    } catch (err) {
      console.error(err);
      jobs = [];
    }
    renderTable();
  }

  function slugify(str) {
    return str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 32);
  }

  function renderTable() {
    jobCount.textContent = jobs.length;
    tableBody.innerHTML = jobs
      .map(
        (job, idx) => `
      <tr>
        <td>
          <strong>${escapeHtml(job.platform)}</strong> · ${escapeHtml(job.title)}<br />
          <small style="color:#475569;">${escapeHtml((job.tags || []).join(', '))}</small>
        </td>
        <td>
          <span class="pill ${job.is_active ? 'pill-success' : 'pill-subtle'}">
            ${job.is_active ? 'Aktif' : 'Nonaktif'}
          </span>
        </td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn-sm" data-edit="${idx}">Edit</button>
          <button type="button" class="btn-sm" data-toggle="${idx}">${job.is_active ? 'Pause' : 'Aktifkan'}</button>
          <button type="button" class="btn-sm btn-sm-danger" data-delete="${idx}">Hapus</button>
        </td>
      </tr>`
      )
      .join('');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const tags = tagsInput.value
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const existingId = idInput.value.trim();
    const existingIndex = existingId ? jobs.findIndex((j) => j.id === existingId) : -1;

    const record = {
      id: existingId || `${slugify(platformInput.value)}-${slugify(titleInput.value)}-${Date.now().toString().slice(-4)}`,
      platform: platformInput.value.trim(),
      title: titleInput.value.trim(),
      category: categoryInput.value,
      tags,
      language_req: langInput.value.trim(),
      rate_display: rateInput.value.trim(),
      description: descInput.value.trim(),
      referral_url: urlInput.value.trim(),
      is_active: activeInput.checked,
      added_at: existingIndex >= 0 ? jobs[existingIndex].added_at : today,
      updated_at: today,
    };

    if (existingIndex >= 0) {
      jobs[existingIndex] = record;
    } else {
      jobs.unshift(record);
    }

    resetForm();
    renderTable();
  });

  tableBody.addEventListener('click', (e) => {
    const editIdx = e.target.dataset.edit;
    const toggleIdx = e.target.dataset.toggle;
    const deleteIdx = e.target.dataset.delete;

    if (editIdx !== undefined) {
      const job = jobs[Number(editIdx)];
      formHeading.textContent = 'Edit Peluang';
      idInput.value = job.id;
      platformInput.value = job.platform;
      titleInput.value = job.title;
      categoryInput.value = job.category;
      tagsInput.value = (job.tags || []).join(', ');
      langInput.value = job.language_req || 'English';
      rateInput.value = job.rate_display || '';
      descInput.value = job.description || '';
      urlInput.value = job.referral_url || '';
      activeInput.checked = Boolean(job.is_active);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (toggleIdx !== undefined) {
      const idx = Number(toggleIdx);
      jobs[idx].is_active = !jobs[idx].is_active;
      jobs[idx].updated_at = today;
      renderTable();
    } else if (deleteIdx !== undefined) {
      jobs.splice(Number(deleteIdx), 1);
      renderTable();
    }
  });

  function resetForm() {
    form.reset();
    idInput.value = '';
    formHeading.textContent = 'Tambah Peluang Baru';
    activeInput.checked = true;
  }

  resetBtn.addEventListener('click', resetForm);

  downloadBtn.addEventListener('click', () => {
    const payload = {
      version: '1.0',
      last_updated: today,
      jobs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jobs.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  init();
})();
