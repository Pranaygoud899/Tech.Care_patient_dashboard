// ---- Config ----
const API_URL = 'https://fedskillstest.coalitiontechnologies.workers.dev';
const USERNAME = 'coalition';
const PASSWORD = 'skills-test';

// Map "status" to badge class
const statusClass = (status) => {
  const s = (status || '').toLowerCase();
  if (s.includes('under') || s.includes('stable')) return 'badge badge--warn';
  if (s.includes('recovered') || s.includes('resolved')) return 'badge badge--ok';
  return 'badge badge--alert';
};

// Month name → index for sorting
const monthIndex = (m) => {
  const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  return months.indexOf(String(m).toLowerCase());
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

async function fetchPatients(){
  const auth = btoa(`${USERNAME}:${PASSWORD}`);
  const res = await fetch(API_URL, {
    method: 'GET',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Accept': 'application/json'
    }
  });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

function fillIdentity(p){
  // image (both sidebar + header)
  $$('img[data-bind="profile_picture"]').forEach(img => img.src = p.profile_picture);
  $('[data-bind="name"]').textContent = p.name;
  $('[data-bind="age"]').textContent = p.age;
  $('[data-bind="gender"]').textContent = p.gender;
  $('[data-bind="date_of_birth"]').textContent = p.date_of_birth;
  $('[data-bind="phone_number"]').textContent = p.phone_number;
  $('[data-bind="emergency_contact"]').textContent = p.emergency_contact;
  $('[data-bind="insurance_type"]').textContent = p.insurance_type;
}

function latestHistory(p){
  const hist = [...(p.diagnosis_history || [])]
    .sort((a,b) => (a.year - b.year) || (monthIndex(a.month) - monthIndex(b.month)));
  return hist.at(-1);
}

function fillVitals(h){
  if(!h) return;
  $('[data-bind="bp_systolic"]').textContent = h.blood_pressure?.systolic?.value ?? '—';
  $('[data-bind="bp_diastolic"]').textContent = h.blood_pressure?.diastolic?.value ?? '—';
  const sysL = h.blood_pressure?.systolic?.levels ?? '';
  const diaL = h.blood_pressure?.diastolic?.levels ?? '';
  $('[data-bind="bp_levels"]').textContent = `${sysL} / ${diaL}`.trim();

  $('[data-bind="heart_rate"]').textContent = h.heart_rate?.value ?? '—';
  $('[data-bind="hr_levels"]').textContent = h.heart_rate?.levels ?? '—';

  $('[data-bind="respiratory_rate"]').textContent = h.respiratory_rate?.value ?? '—';
  $('[data-bind="rr_levels"]').textContent = h.respiratory_rate?.levels ?? '—';

  $('[data-bind="temperature"]').textContent = h.temperature?.value ?? '—';
  $('[data-bind="temp_levels"]').textContent = h.temperature?.levels ?? '—';
}

function fillDiagnostics(list){
  const root = $('[data-bind="diagnostic_list"]');
  root.innerHTML = '';
  (list || []).forEach(item => {
    const row = document.createElement('div');
    row.className = 'table__row';
    row.role = 'row';
    row.innerHTML = `
      <div class="table__cell">${item.name ?? ''}</div>
      <div class="table__cell">${item.description ?? ''}</div>
      <div class="table__cell"><span class="${statusClass(item.status)}">${item.status ?? ''}</span></div>
    `;
    root.appendChild(row);
  });
}

function fillLabResults(list){
  const root = $('[data-bind="lab_results"]');
  root.innerHTML = '';
  (list || []).forEach(name => {
    const li = document.createElement('li');
    li.className = 'lab-list-item';
    const span = document.createElement('span');
    span.textContent = name;
    const icon = document.createElement('img');
    icon.src = 'images/download.png';
    icon.alt = 'Download';
    icon.className = 'lab-download-icon';
    li.appendChild(span);
    li.appendChild(icon);
    root.appendChild(li);
  });
}

function drawBPChart(p){
  const ctx = document.getElementById('bpChart');
  const series = [...(p.diagnosis_history || [])]
    .sort((a,b) => (a.year - b.year) || (monthIndex(a.month) - monthIndex(b.month)));

  const labels = series.map(d => `${d.month} ${d.year}`);
  const systolic = series.map(d => d?.blood_pressure?.systolic?.value ?? null);
  const diastolic = series.map(d => d?.blood_pressure?.diastolic?.value ?? null);

  // Chart.js line chart with fixed size and no auto-resize
  new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Systolic', data: systolic, tension: 0.35, borderWidth: 2, pointRadius: 2 },
        { label: 'Diastolic', data: diastolic, tension: 0.35, borderWidth: 2, pointRadius: 2 }
      ]
    },
    options: {
      responsive: false,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: false, grid: { color: 'rgba(255,255,255,.08)' }, ticks: { color: '#e7ecf7' } },
        x: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#9aa2b2' } }
      },
      plugins: {
        legend: { labels: { color: '#e7ecf7' } },
        tooltip: { intersect: false, mode: 'index' }
      }
    }
  });
}

function fillPatientsList(patients) {
  const list = document.querySelector('.patients-list ul');
  list.innerHTML = '';
  (patients || []).forEach((p, idx) => {
    const li = document.createElement('li');
    li.className = idx === 0 ? 'selected' : '';
    li.innerHTML = `
      <img class="avatar" src="${p.profile_picture}" alt="${p.name}">
      <div class="patient-info">
        <span class="name">${p.name}</span>
        <span class="meta">${p.gender}, ${p.age}</span>
      </div>
      <img src="images/horizontal_lines.png" alt="More" class="patient-lines" style="width:18px;height:4px;margin-left:auto;opacity:0.7;">
    `;
    li.addEventListener('click', () => {
      // Remove selected from all
      list.querySelectorAll('li').forEach(el => el.classList.remove('selected'));
      li.classList.add('selected');
      // Update main content with selected patient
      fillIdentity(p);
      fillVitals(latestHistory(p));
      fillDiagnostics(p.diagnostic_list);
      fillLabResults(p.lab_results);
      drawBPChart(p);
    });
    list.appendChild(li);
  });
}

(async function init(){
  try{
    const patients = await fetchPatients();
    fillPatientsList(patients);
    const jessica = (patients || []).find(p => p.name === 'Jessica Taylor');
    if(!jessica) throw new Error('Jessica Taylor not found');
    fillIdentity(jessica);
    fillVitals(latestHistory(jessica));
    fillDiagnostics(jessica.diagnostic_list);
    fillLabResults(jessica.lab_results);
    drawBPChart(jessica);
  }catch(err){
    console.error(err);
    alert('Failed to load patient data. See console for details.');
  }
})();
