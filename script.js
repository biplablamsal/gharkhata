/* =====================================================
   GharKhata — script.js
   All app logic: data, CRUD, rendering, charts, CSV
   ===================================================== */

// ============================================================
//  DATA STORE — All data lives in LocalStorage as JSON arrays
// ============================================================

const KEYS = {
  household:   'ghk_household',
  agriculture: 'ghk_agriculture',
  livestock:   'ghk_livestock',
  labour:      'ghk_labour',
  vehicle:     'ghk_vehicle',
  medical:     'ghk_medical',
};

/** Load data array from LocalStorage (returns [] if empty) */
function loadData(module) {
  try {
    return JSON.parse(localStorage.getItem(KEYS[module])) || [];
  } catch { return []; }
}

/** Save data array to LocalStorage */
function saveData(module, data) {
  localStorage.setItem(KEYS[module], JSON.stringify(data));
}

/** Generate a simple unique ID */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ============================================================
//  NAVIGATION — switch between sidebar pages
// ============================================================

let currentPage = 'dashboard';
let editingId   = null;  // track which record we're editing
let editingMod  = null;

function navigate(page) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');

  // Highlight sidebar item
  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.page === page);
  });

  // Update topbar title
  const titles = {
    dashboard:   'Dashboard',
    household:   'Household Expenses',
    agriculture: 'Agriculture Records',
    livestock:   'Livestock Records',
    labour:      'Labour Records',
    vehicle:     'Vehicle Expenses',
    medical:     'Medical Records',
  };
  document.getElementById('topbarTitle').textContent = titles[page] || page;

  currentPage = page;

  // Render the appropriate data
  if (page === 'dashboard') renderDashboard();
  else renderTable(page);

  // Close sidebar on mobile
  closeSidebarMobile();
}

// Sidebar nav click
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => navigate(item.dataset.page));
});

// Hamburger & mobile sidebar
document.getElementById('hamburgerBtn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarBackdrop').classList.add('open');
});
document.getElementById('sidebarClose').addEventListener('click', closeSidebarMobile);

function closeSidebarMobile() {
  document.getElementById('sidebar').classList.remove('open');
  const bd = document.getElementById('sidebarBackdrop');
  if (bd) bd.classList.remove('open');
}

// Export all CSVs
document.getElementById('exportAllBtn').addEventListener('click', () => {
  Object.keys(KEYS).forEach(m => exportCSV(m));
  showToast('All modules exported as CSV!', 'success');
});

// ============================================================
//  MODAL — open/close, fill with module-specific form
// ============================================================

/** Open modal. Pass module name. Pass record for editing (optional). */
function openModal(module, record = null) {
  editingId  = record ? record.id : null;
  editingMod = module;

  document.getElementById('modalTitle').textContent = (record ? 'Edit' : 'Add') + ' — ' + moduleName(module);
  document.getElementById('modalBody').innerHTML = buildForm(module, record);
  document.getElementById('modalOverlay').classList.add('open');
  document.getElementById('modal').classList.add('open');

  // Focus first input
  setTimeout(() => {
    const first = document.querySelector('#modalBody input, #modalBody select');
    if (first) first.focus();
  }, 80);
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.getElementById('modal').classList.remove('open');
  editingId = editingMod = null;
}

function moduleName(m) {
  return { household:'Household', agriculture:'Agriculture', livestock:'Livestock',
           labour:'Labour', vehicle:'Vehicle', medical:'Medical' }[m] || m;
}

// ============================================================
//  FORM BUILDER — returns HTML for each module's form
// ============================================================

function v(record, field, def = '') {
  return record && record[field] !== undefined ? record[field] : def;
}

function buildForm(module, r) {
  const date = v(r, 'date', today());

  if (module === 'household') return `
    <div class="form-row">
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="f_date" value="${date}" required />
      </div>
      <div class="form-group">
        <label>Type</label>
        <select id="f_type">
          <option ${v(r,'type')==='Income'?'selected':''}>Income</option>
          <option ${v(r,'type','Expense')==='Expense'?'selected':''}>Expense</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Category</label>
        <select id="f_category">
          ${['Groceries','Utilities','Rent','Education','Entertainment','Clothing','Other']
            .map(c=>`<option ${v(r,'category')===c?'selected':''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Amount (₹)</label>
        <input type="number" id="f_amount" value="${v(r,'amount',0)}" min="0" step="0.01" required />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Notes</label>
        <textarea id="f_notes">${v(r,'notes')}</textarea>
      </div>
    </div>`;

  if (module === 'agriculture') return `
    <div class="form-row">
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="f_date" value="${date}" required />
      </div>
      <div class="form-group">
        <label>Type</label>
        <select id="f_type">
          <option ${v(r,'type')==='Income'?'selected':''}>Income</option>
          <option ${v(r,'type','Expense')==='Expense'?'selected':''}>Expense</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Crop</label>
        <select id="f_crop">
          ${['Rice','Jaighas','Wheat','Maize','Vegetables','Other']
            .map(c=>`<option ${v(r,'crop')===c?'selected':''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Season</label>
        <select id="f_season">
          ${['Kharif (Monsoon)','Rabi (Winter)','Zaid (Summer)','Year-round']
            .map(s=>`<option ${v(r,'season')===s?'selected':''}>${s}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Quantity (kg)</label>
        <input type="number" id="f_quantity" value="${v(r,'quantity',0)}" min="0" step="0.1" />
      </div>
      <div class="form-group">
        <label>Amount (₹)</label>
        <input type="number" id="f_amount" value="${v(r,'amount',0)}" min="0" step="0.01" />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Notes</label>
        <textarea id="f_notes">${v(r,'notes')}</textarea>
      </div>
    </div>`;

  if (module === 'livestock') return `
    <div class="form-row">
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="f_date" value="${date}" required />
      </div>
      <div class="form-group">
        <label>Animal</label>
        <select id="f_animal">
          ${['Cow','Buffalo','Goat','Hen','Other']
            .map(a=>`<option ${v(r,'animal')===a?'selected':''}>${a}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Record Type</label>
        <select id="f_type">
          ${['Milk Production','Milk Sale','Feed Expense','Vet Expense','Medicine','Other']
            .map(t=>`<option ${v(r,'type')===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Quantity / Liters</label>
        <input type="number" id="f_quantity" value="${v(r,'quantity',0)}" min="0" step="0.1" />
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Amount (₹) <small>(0 for production-only)</small></label>
        <input type="number" id="f_amount" value="${v(r,'amount',0)}" min="0" step="0.01" />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Notes</label>
        <textarea id="f_notes">${v(r,'notes')}</textarea>
      </div>
    </div>`;

  if (module === 'labour') return `
    <div class="form-row">
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="f_date" value="${date}" required />
      </div>
      <div class="form-group">
        <label>Worker Name</label>
        <input type="text" id="f_name" value="${v(r,'name')}" placeholder="e.g. Ram Bahadur" />
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Gender</label>
        <select id="f_gender">
          <option ${v(r,'gender')==='Male'?'selected':''}>Male</option>
          <option ${v(r,'gender')==='Female'?'selected':''}>Female</option>
        </select>
      </div>
      <div class="form-group">
        <label>Task</label>
        <select id="f_task">
          ${['Grass Cutting','Ploughing','Harvesting','Planting','Weeding','Other']
            .map(t=>`<option ${v(r,'task')===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Days Worked</label>
        <input type="number" id="f_days" value="${v(r,'days',1)}" min="0.5" step="0.5" oninput="calcLabourTotal()" />
      </div>
      <div class="form-group">
        <label>Wage per Day (₹)</label>
        <input type="number" id="f_wage" value="${v(r,'wage',0)}" min="0" step="1" oninput="calcLabourTotal()" />
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Total Amount (₹) <small>(auto-calculated)</small></label>
        <input type="number" id="f_amount" value="${v(r,'amount', (v(r,'days',1)*v(r,'wage',0)))}" min="0" step="0.01" readonly style="background:var(--bg-2);" />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Notes</label>
        <textarea id="f_notes">${v(r,'notes')}</textarea>
      </div>
    </div>`;

  if (module === 'vehicle') return `
    <div class="form-row">
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="f_date" value="${date}" required />
      </div>
      <div class="form-group">
        <label>Vehicle</label>
        <select id="f_vehicle">
          ${['Tractor','Bike','Scooter','Other']
            .map(v2=>`<option ${v(r,'vehicle')===v2?'selected':''}>${v2}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Category</label>
        <select id="f_category">
          ${['Fuel','Maintenance','Repair','Insurance','Other']
            .map(c=>`<option ${v(r,'category')===c?'selected':''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Amount (₹)</label>
        <input type="number" id="f_amount" value="${v(r,'amount',0)}" min="0" step="0.01" required />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Notes</label>
        <textarea id="f_notes">${v(r,'notes')}</textarea>
      </div>
    </div>`;

  if (module === 'medical') return `
    <div class="form-row">
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="f_date" value="${date}" required />
      </div>
      <div class="form-group">
        <label>Family Member</label>
        <input type="text" id="f_member" value="${v(r,'member')}" placeholder="e.g. Father, Mother, Ram" />
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Type</label>
        <select id="f_type">
          ${['Doctor Visit','Medicine','Lab Test','Hospital','Surgery','Other']
            .map(t=>`<option ${v(r,'type')===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Amount (₹)</label>
        <input type="number" id="f_amount" value="${v(r,'amount',0)}" min="0" step="0.01" required />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Doctor / Hospital</label>
        <input type="text" id="f_doctor" value="${v(r,'doctor')}" placeholder="e.g. Dr. Sharma, City Hospital" />
      </div>
    </div>
    <div class="form-row full">
      <div class="form-group">
        <label>Notes / Diagnosis</label>
        <textarea id="f_notes">${v(r,'notes')}</textarea>
      </div>
    </div>`;

  return '<p>Unknown module</p>';
}

/** Auto-calculate labour total when days or wage changes */
function calcLabourTotal() {
  const days = parseFloat(document.getElementById('f_days')?.value) || 0;
  const wage = parseFloat(document.getElementById('f_wage')?.value) || 0;
  const totalEl = document.getElementById('f_amount');
  if (totalEl) totalEl.value = (days * wage).toFixed(2);
}

// ============================================================
//  SAVE RECORD — collect form values, validate, save to LS
// ============================================================

function saveRecord() {
  const module = editingMod;
  if (!module) return;

  // Helper to get field value safely
  const fv = id => document.getElementById(id)?.value?.trim() || '';
  const fn = id => parseFloat(document.getElementById(id)?.value) || 0;

  let record = { id: editingId || uid() };

  // Collect fields based on module
  if (module === 'household') {
    if (!fv('f_date') || fn('f_amount') <= 0) { showToast('Fill date and a valid amount.', 'error'); return; }
    Object.assign(record, {
      date: fv('f_date'), type: fv('f_type'),
      category: fv('f_category'), amount: fn('f_amount'), notes: fv('f_notes')
    });
  } else if (module === 'agriculture') {
    if (!fv('f_date')) { showToast('Date is required.', 'error'); return; }
    Object.assign(record, {
      date: fv('f_date'), type: fv('f_type'), crop: fv('f_crop'),
      season: fv('f_season'), quantity: fn('f_quantity'), amount: fn('f_amount'), notes: fv('f_notes')
    });
  } else if (module === 'livestock') {
    if (!fv('f_date')) { showToast('Date is required.', 'error'); return; }
    Object.assign(record, {
      date: fv('f_date'), animal: fv('f_animal'), type: fv('f_type'),
      quantity: fn('f_quantity'), amount: fn('f_amount'), notes: fv('f_notes')
    });
  } else if (module === 'labour') {
    if (!fv('f_date')) { showToast('Date is required.', 'error'); return; }
    const days = fn('f_days'), wage = fn('f_wage');
    Object.assign(record, {
      date: fv('f_date'), name: fv('f_name'), gender: fv('f_gender'),
      task: fv('f_task'), days, wage, amount: parseFloat((days * wage).toFixed(2)), notes: fv('f_notes')
    });
  } else if (module === 'vehicle') {
    if (!fv('f_date') || fn('f_amount') <= 0) { showToast('Fill date and amount.', 'error'); return; }
    Object.assign(record, {
      date: fv('f_date'), vehicle: fv('f_vehicle'), category: fv('f_category'),
      amount: fn('f_amount'), notes: fv('f_notes')
    });
  } else if (module === 'medical') {
    if (!fv('f_date') || fn('f_amount') <= 0) { showToast('Fill date and amount.', 'error'); return; }
    Object.assign(record, {
      date: fv('f_date'), member: fv('f_member'), type: fv('f_type'),
      amount: fn('f_amount'), doctor: fv('f_doctor'), notes: fv('f_notes')
    });
  }

  // Insert or update
  const data = loadData(module);
  if (editingId) {
    const idx = data.findIndex(d => d.id === editingId);
    if (idx >= 0) data[idx] = record; else data.push(record);
  } else {
    data.push(record);
  }
  saveData(module, data);

  closeModal();
  renderTable(module);
  if (module === currentPage || currentPage === 'dashboard') renderDashboard();
  showToast(editingId ? 'Record updated!' : 'Record added!', 'success');
}

// ============================================================
//  DELETE RECORD
// ============================================================

function deleteRecord(module, id) {
  if (!confirm('Delete this record? This cannot be undone.')) return;
  const data = loadData(module).filter(d => d.id !== id);
  saveData(module, data);
  renderTable(module);
  if (currentPage === 'dashboard') renderDashboard();
  showToast('Record deleted.', 'success');
}

// ============================================================
//  TABLE RENDERERS — one for each module with filtering
// ============================================================

/** Get the month filter value for a module */
function getMonthFilter(prefix) {
  return document.getElementById(prefix + 'Month')?.value || '';
}

/** Filter records by month string "YYYY-MM" */
function filterByMonth(records, month) {
  if (!month) return records;
  return records.filter(r => r.date && r.date.startsWith(month));
}

function renderTable(module) {
  const renders = {
    household:   renderHousehold,
    agriculture: renderAgriculture,
    livestock:   renderLivestock,
    labour:      renderLabour,
    vehicle:     renderVehicle,
    medical:     renderMedical,
  };
  if (renders[module]) renders[module]();
}

/* ---------- Household ---------- */
function renderHousehold() {
  let data = loadData('household');
  const month = getMonthFilter('hh');
  const cat   = document.getElementById('hhCatFilter')?.value || '';
  const srch  = (document.getElementById('hhSearch')?.value || '').toLowerCase();

  data = filterByMonth(data, month);
  if (cat)  data = data.filter(r => r.category === cat);
  if (srch) data = data.filter(r => (r.notes || '').toLowerCase().includes(srch));
  data.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('householdBody');
  tbody.innerHTML = data.length ? data.map(r => `
    <tr>
      <td class="mono">${fmtDate(r.date)}</td>
      <td>${r.category}</td>
      <td class="mono">₹${fmt(r.amount)}</td>
      <td><span class="badge ${r.type==='Income'?'badge-income':'badge-expense'}">${r.type}</span></td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;">${r.notes||'—'}</td>
      <td>
        <button class="btn-action edit" onclick="openModal('household', ${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️ Edit</button>
        <button class="btn-action del" onclick="deleteRecord('household','${r.id}')">🗑 Del</button>
      </td>
    </tr>`).join('') : emptyRow(6);

  // Summary
  const inc = data.filter(r=>r.type==='Income').reduce((s,r)=>s+r.amount,0);
  const exp = data.filter(r=>r.type==='Expense').reduce((s,r)=>s+r.amount,0);
  document.getElementById('householdSummary').innerHTML = `
    <span class="sum-item">Income: <strong>₹${fmt(inc)}</strong></span>
    <span class="sum-item">Expenses: <strong>₹${fmt(exp)}</strong></span>
    <span class="sum-item">Net: <strong style="color:${inc-exp>=0?'var(--green)':'var(--red)'}">₹${fmt(inc-exp)}</strong></span>
    <span class="sum-item">Records: <strong>${data.length}</strong></span>`;
}

/* ---------- Agriculture ---------- */
function renderAgriculture() {
  let data = loadData('agriculture');
  const month = getMonthFilter('agri');
  const type  = document.getElementById('agriTypeFilter')?.value || '';
  const crop  = document.getElementById('agriCropFilter')?.value || '';

  data = filterByMonth(data, month);
  if (type) data = data.filter(r => r.type === type);
  if (crop) data = data.filter(r => r.crop === crop);
  data.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('agricultureBody');
  tbody.innerHTML = data.length ? data.map(r => `
    <tr>
      <td class="mono">${fmtDate(r.date)}</td>
      <td>${r.crop}</td>
      <td><span style="font-size:0.75rem;color:var(--text-3)">${r.season||'—'}</span></td>
      <td class="mono">${r.quantity||0} kg</td>
      <td class="mono">₹${fmt(r.amount)}</td>
      <td><span class="badge ${r.type==='Income'?'badge-income':'badge-expense'}">${r.type}</span></td>
      <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;">${r.notes||'—'}</td>
      <td>
        <button class="btn-action edit" onclick="openModal('agriculture', ${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
        <button class="btn-action del"  onclick="deleteRecord('agriculture','${r.id}')">🗑</button>
      </td>
    </tr>`).join('') : emptyRow(8);

  const inc = data.filter(r=>r.type==='Income').reduce((s,r)=>s+r.amount,0);
  const exp = data.filter(r=>r.type==='Expense').reduce((s,r)=>s+r.amount,0);
  const qty = data.reduce((s,r)=>s+(r.quantity||0),0);
  document.getElementById('agricultureSummary').innerHTML = `
    <span class="sum-item">Income: <strong>₹${fmt(inc)}</strong></span>
    <span class="sum-item">Expenses: <strong>₹${fmt(exp)}</strong></span>
    <span class="sum-item">Total Yield: <strong>${fmt(qty)} kg</strong></span>
    <span class="sum-item">Records: <strong>${data.length}</strong></span>`;
}

/* ---------- Livestock ---------- */
function renderLivestock() {
  let data = loadData('livestock');
  const month = getMonthFilter('ls');
  const type  = document.getElementById('lsTypeFilter')?.value || '';

  data = filterByMonth(data, month);
  if (type) data = data.filter(r => r.type === type);
  data.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('livestockBody');
  tbody.innerHTML = data.length ? data.map(r => `
    <tr>
      <td class="mono">${fmtDate(r.date)}</td>
      <td>${r.animal}</td>
      <td><span class="badge ${badgeLivestock(r.type)}">${r.type}</span></td>
      <td class="mono">${r.quantity||0} ${r.type.includes('Milk')?'L':'unit'}</td>
      <td class="mono">₹${fmt(r.amount)}</td>
      <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;">${r.notes||'—'}</td>
      <td>
        <button class="btn-action edit" onclick="openModal('livestock', ${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
        <button class="btn-action del"  onclick="deleteRecord('livestock','${r.id}')">🗑</button>
      </td>
    </tr>`).join('') : emptyRow(7);

  const milkL  = data.filter(r=>r.type==='Milk Production').reduce((s,r)=>s+(r.quantity||0),0);
  const milkS  = data.filter(r=>r.type==='Milk Sale').reduce((s,r)=>s+r.amount,0);
  const feed   = data.filter(r=>['Feed Expense','Vet Expense','Medicine'].includes(r.type)).reduce((s,r)=>s+r.amount,0);
  document.getElementById('livestockSummary').innerHTML = `
    <span class="sum-item">Milk Produced: <strong>${fmt(milkL)} L</strong></span>
    <span class="sum-item">Milk Sale Revenue: <strong>₹${fmt(milkS)}</strong></span>
    <span class="sum-item">Feed/Vet Expenses: <strong>₹${fmt(feed)}</strong></span>
    <span class="sum-item">Records: <strong>${data.length}</strong></span>`;
}

function badgeLivestock(type) {
  if (type==='Milk Production') return 'badge-info';
  if (type==='Milk Sale')       return 'badge-income';
  return 'badge-expense';
}

/* ---------- Labour ---------- */
function renderLabour() {
  let data = loadData('labour');
  const month  = getMonthFilter('lab');
  const gender = document.getElementById('labGenderFilter')?.value || '';
  const task   = document.getElementById('labTaskFilter')?.value   || '';

  data = filterByMonth(data, month);
  if (gender) data = data.filter(r => r.gender === gender);
  if (task)   data = data.filter(r => r.task   === task);
  data.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('labourBody');
  tbody.innerHTML = data.length ? data.map(r => `
    <tr>
      <td class="mono">${fmtDate(r.date)}</td>
      <td>${r.name||'Unknown'}</td>
      <td><span class="badge ${r.gender==='Female'?'badge-purple':'badge-info'}">${r.gender}</span></td>
      <td>${r.task}</td>
      <td class="mono">${r.days}</td>
      <td class="mono">₹${fmt(r.wage)}</td>
      <td class="mono" style="color:var(--red);font-weight:600">₹${fmt(r.amount)}</td>
      <td>${r.notes||'—'}</td>
      <td>
        <button class="btn-action edit" onclick="openModal('labour', ${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
        <button class="btn-action del"  onclick="deleteRecord('labour','${r.id}')">🗑</button>
      </td>
    </tr>`).join('') : emptyRow(9);

  const total  = data.reduce((s,r)=>s+r.amount,0);
  const male   = data.filter(r=>r.gender==='Male').reduce((s,r)=>s+r.amount,0);
  const female = data.filter(r=>r.gender==='Female').reduce((s,r)=>s+r.amount,0);
  const days   = data.reduce((s,r)=>s+(r.days||0),0);
  document.getElementById('labourSummary').innerHTML = `
    <span class="sum-item">Total Wages: <strong>₹${fmt(total)}</strong></span>
    <span class="sum-item">Male Workers: <strong>₹${fmt(male)}</strong></span>
    <span class="sum-item">Female Workers: <strong>₹${fmt(female)}</strong></span>
    <span class="sum-item">Total Days: <strong>${fmt(days)}</strong></span>
    <span class="sum-item">Records: <strong>${data.length}</strong></span>`;
}

/* ---------- Vehicle ---------- */
function renderVehicle() {
  let data = loadData('vehicle');
  const month = getMonthFilter('veh');
  const veh   = document.getElementById('vehTypeFilter')?.value || '';
  const cat   = document.getElementById('vehCatFilter')?.value  || '';

  data = filterByMonth(data, month);
  if (veh) data = data.filter(r => r.vehicle  === veh);
  if (cat) data = data.filter(r => r.category === cat);
  data.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('vehicleBody');
  tbody.innerHTML = data.length ? data.map(r => `
    <tr>
      <td class="mono">${fmtDate(r.date)}</td>
      <td>${vehicleIcon(r.vehicle)} ${r.vehicle}</td>
      <td><span class="badge ${catBadge(r.category)}">${r.category}</span></td>
      <td class="mono">₹${fmt(r.amount)}</td>
      <td>${r.notes||'—'}</td>
      <td>
        <button class="btn-action edit" onclick="openModal('vehicle', ${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
        <button class="btn-action del"  onclick="deleteRecord('vehicle','${r.id}')">🗑</button>
      </td>
    </tr>`).join('') : emptyRow(6);

  const total   = data.reduce((s,r)=>s+r.amount,0);
  const tractor = data.filter(r=>r.vehicle==='Tractor').reduce((s,r)=>s+r.amount,0);
  const bike    = data.filter(r=>r.vehicle==='Bike').reduce((s,r)=>s+r.amount,0);
  document.getElementById('vehicleSummary').innerHTML = `
    <span class="sum-item">Total: <strong>₹${fmt(total)}</strong></span>
    <span class="sum-item">Tractor: <strong>₹${fmt(tractor)}</strong></span>
    <span class="sum-item">Bike: <strong>₹${fmt(bike)}</strong></span>
    <span class="sum-item">Records: <strong>${data.length}</strong></span>`;
}

function vehicleIcon(v) { return {Tractor:'🚜',Bike:'🏍️',Scooter:'🛵'}[v]||'🚗'; }
function catBadge(c)    { return {Fuel:'badge-warning',Maintenance:'badge-info',Repair:'badge-expense',Insurance:'badge-purple'}[c]||'badge-info'; }

/* ---------- Medical ---------- */
function renderMedical() {
  let data = loadData('medical');
  const month  = getMonthFilter('med');
  const member = (document.getElementById('medMemberFilter')?.value||'').toLowerCase();
  const type   = document.getElementById('medTypeFilter')?.value || '';

  data = filterByMonth(data, month);
  if (member) data = data.filter(r => (r.member||'').toLowerCase().includes(member));
  if (type)   data = data.filter(r => r.type === type);
  data.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('medicalBody');
  tbody.innerHTML = data.length ? data.map(r => `
    <tr>
      <td class="mono">${fmtDate(r.date)}</td>
      <td>${r.member||'—'}</td>
      <td><span class="badge badge-expense">${r.type}</span></td>
      <td class="mono">₹${fmt(r.amount)}</td>
      <td>${r.doctor||'—'}</td>
      <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;">${r.notes||'—'}</td>
      <td>
        <button class="btn-action edit" onclick="openModal('medical', ${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
        <button class="btn-action del"  onclick="deleteRecord('medical','${r.id}')">🗑</button>
      </td>
    </tr>`).join('') : emptyRow(7);

  const total = data.reduce((s,r)=>s+r.amount,0);
  document.getElementById('medicalSummary').innerHTML = `
    <span class="sum-item">Total Medical Expenses: <strong>₹${fmt(total)}</strong></span>
    <span class="sum-item">Records: <strong>${data.length}</strong></span>`;
}

// ============================================================
//  DASHBOARD
// ============================================================

let charts = {}; // keep chart references to destroy before re-creating

function renderDashboard() {
  const month = document.getElementById('dashMonth')?.value || '';

  // Load all data
  const hh    = filterByMonth(loadData('household'),   month);
  const agri  = filterByMonth(loadData('agriculture'), month);
  const ls    = filterByMonth(loadData('livestock'),   month);
  const lab   = filterByMonth(loadData('labour'),      month);
  const veh   = filterByMonth(loadData('vehicle'),     month);
  const med   = filterByMonth(loadData('medical'),     month);

  // Compute totals
  const hhIncome    = hh.filter(r=>r.type==='Income').reduce((s,r)=>s+r.amount,0);
  const agriIncome  = agri.filter(r=>r.type==='Income').reduce((s,r)=>s+r.amount,0);
  const milkSaleInc = ls.filter(r=>r.type==='Milk Sale').reduce((s,r)=>s+r.amount,0);
  const totalIncome = hhIncome + agriIncome + milkSaleInc;

  const hhExp    = hh.filter(r=>r.type==='Expense').reduce((s,r)=>s+r.amount,0);
  const agriExp  = agri.filter(r=>r.type==='Expense').reduce((s,r)=>s+r.amount,0);
  const lsExp    = ls.filter(r=>!['Milk Production','Milk Sale'].includes(r.type)).reduce((s,r)=>s+r.amount,0);
  const labExp   = lab.reduce((s,r)=>s+r.amount,0);
  const vehExp   = veh.reduce((s,r)=>s+r.amount,0);
  const medExp   = med.reduce((s,r)=>s+r.amount,0);
  const totalExp = hhExp + agriExp + lsExp + labExp + vehExp + medExp;

  const milkL   = ls.filter(r=>r.type==='Milk Production').reduce((s,r)=>s+(r.quantity||0),0);
  const cropKg  = agri.reduce((s,r)=>s+(r.quantity||0),0);

  // Update cards
  document.getElementById('totalIncome').textContent = '₹' + fmt(totalIncome);
  document.getElementById('totalExpense').textContent = '₹' + fmt(totalExp);
  const bal = totalIncome - totalExp;
  const balEl = document.getElementById('netBalance');
  balEl.textContent = '₹' + fmt(Math.abs(bal));
  balEl.style.color = bal >= 0 ? 'var(--blue)' : 'var(--red)';
  document.getElementById('milkTotal').textContent  = fmt(milkL) + ' L';
  document.getElementById('labourTotal').textContent = '₹' + fmt(labExp);
  document.getElementById('cropYield').textContent  = fmt(cropKg) + ' kg';

  // --- Pie Chart: Expense Distribution ---
  destroyChart('expensePie');
  const pieData = [hhExp, agriExp, lsExp, labExp, vehExp, medExp];
  const pieLabels = ['Household','Agriculture','Livestock','Labour','Vehicle','Medical'];
  charts['expensePie'] = new Chart(document.getElementById('expensePieChart'), {
    type: 'doughnut',
    data: {
      labels: pieLabels,
      datasets: [{
        data: pieData,
        backgroundColor: ['#3a7d44','#d97706','#7c3aed','#1a6fa8','#c0392b','#0f766e'],
        borderWidth: 2, borderColor: '#faf7f2',
      }]
    },
    options: { plugins: { legend: { position: 'bottom', labels: { font: { family: 'Sora', size: 11 } } } }, cutout: '65%' }
  });

  // --- Bar Chart: Income vs Expense Monthly ---
  const months6 = getLast6Months();
  const incArr = [], expArr = [];
  months6.forEach(m => {
    const mHH   = filterByMonth(loadData('household'),   m);
    const mAgri = filterByMonth(loadData('agriculture'), m);
    const mLs   = filterByMonth(loadData('livestock'),   m);
    const mLab  = filterByMonth(loadData('labour'),      m);
    const mVeh  = filterByMonth(loadData('vehicle'),     m);
    const mMed  = filterByMonth(loadData('medical'),     m);
    incArr.push(
      mHH.filter(r=>r.type==='Income').reduce((s,r)=>s+r.amount,0) +
      mAgri.filter(r=>r.type==='Income').reduce((s,r)=>s+r.amount,0) +
      mLs.filter(r=>r.type==='Milk Sale').reduce((s,r)=>s+r.amount,0)
    );
    expArr.push(
      mHH.filter(r=>r.type==='Expense').reduce((s,r)=>s+r.amount,0) +
      mAgri.filter(r=>r.type==='Expense').reduce((s,r)=>s+r.amount,0) +
      mLs.filter(r=>!['Milk Production','Milk Sale'].includes(r.type)).reduce((s,r)=>s+r.amount,0) +
      mLab.reduce((s,r)=>s+r.amount,0) + mVeh.reduce((s,r)=>s+r.amount,0) + mMed.reduce((s,r)=>s+r.amount,0)
    );
  });

  destroyChart('incExpBar');
  charts['incExpBar'] = new Chart(document.getElementById('incomeExpenseBar'), {
    type: 'bar',
    data: {
      labels: months6.map(m => shortMonth(m)),
      datasets: [
        { label: 'Income',  data: incArr, backgroundColor: 'rgba(58,125,68,0.75)',  borderRadius: 6 },
        { label: 'Expense', data: expArr, backgroundColor: 'rgba(192,57,43,0.75)',  borderRadius: 6 }
      ]
    },
    options: {
      plugins: { legend: { labels: { font: { family: 'Sora', size: 11 } } } },
      scales: {
        y: { ticks: { font: { family: 'JetBrains Mono', size: 10 }, callback: v => '₹'+fmt(v) } },
        x: { ticks: { font: { family: 'Sora', size: 10 } } }
      }
    }
  });

  // --- Line Chart: Milk Production (last 30 days) ---
  const milkByDay = getMilkLast30();
  destroyChart('milkLine');
  charts['milkLine'] = new Chart(document.getElementById('milkLineChart'), {
    type: 'line',
    data: {
      labels: milkByDay.labels,
      datasets: [{
        label: 'Liters', data: milkByDay.values,
        borderColor: '#d97706', backgroundColor: 'rgba(217,119,6,0.1)',
        fill: true, tension: 0.4, pointRadius: 3,
      }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        y: { ticks: { font: { family: 'JetBrains Mono', size: 10 } } },
        x: { ticks: { font: { family: 'Sora', size: 9 }, maxRotation: 45 } }
      }
    }
  });

  // --- Doughnut: Labour Male vs Female ---
  const maleWage   = lab.filter(r=>r.gender==='Male').reduce((s,r)=>s+r.amount,0);
  const femaleWage = lab.filter(r=>r.gender==='Female').reduce((s,r)=>s+r.amount,0);
  destroyChart('labourD');
  charts['labourD'] = new Chart(document.getElementById('labourDoughnut'), {
    type: 'doughnut',
    data: {
      labels: ['Male Workers','Female Workers'],
      datasets: [{
        data: [maleWage, femaleWage],
        backgroundColor: ['#1a6fa8','#7c3aed'],
        borderWidth: 2, borderColor: '#faf7f2',
      }]
    },
    options: { plugins: { legend: { position: 'bottom', labels: { font: { family: 'Sora', size: 11 } } } }, cutout: '60%' }
  });

  // Recent activity
  renderRecentActivity(hh, agri, ls, lab, veh, med);
}

function destroyChart(key) {
  if (charts[key]) { charts[key].destroy(); delete charts[key]; }
}

function renderRecentActivity(hh, agri, ls, lab, veh, med) {
  const all = [
    ...hh.map(r=>({...r, mod:'Household', icon:'🏠', isExp: r.type==='Expense'})),
    ...agri.map(r=>({...r, mod:'Agriculture', icon:'🌾', isExp: r.type==='Expense'})),
    ...ls.map(r=>({...r, mod:'Livestock', icon:'🐄', isExp: !['Milk Sale'].includes(r.type)})),
    ...lab.map(r=>({...r, mod:'Labour', icon:'👷', isExp: true})),
    ...veh.map(r=>({...r, mod:'Vehicle', icon:'🚜', isExp: true})),
    ...med.map(r=>({...r, mod:'Medical', icon:'🏥', isExp: true})),
  ].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 10);

  const container = document.getElementById('recentActivity');
  container.innerHTML = all.length ? all.map(r => `
    <div class="recent-item">
      <span class="ri-icon">${r.icon}</span>
      <span class="ri-text"><strong>${r.mod}</strong> — ${r.category||r.type||r.task||r.vehicle||''}</span>
      <span class="ri-amount ${r.isExp?'expense':'income'}">${r.isExp?'−':'+'} ₹${fmt(r.amount)}</span>
      <span class="ri-date">${fmtDate(r.date)}</span>
    </div>`) .join('') :
    `<div class="empty-state"><div class="empty-icon">📭</div><p>No recent transactions. Add records to see activity.</p></div>`;
}

// ============================================================
//  HELPERS
// ============================================================

/** Format number with commas (Indian style) */
function fmt(n) {
  n = parseFloat(n) || 0;
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

/** "YYYY-MM-DD" → "15 Jan 2025" */
function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
}

/** Today as "YYYY-MM-DD" */
function today() {
  return new Date().toISOString().split('T')[0];
}

/** Empty table row */
function emptyRow(cols) {
  return `<tr><td colspan="${cols}" style="text-align:center;padding:40px;color:var(--text-3)">
    <div style="font-size:2rem;margin-bottom:8px">📭</div>
    <div>No records found. Add one using the button above.</div>
  </td></tr>`;
}

/** Last 6 months as "YYYY-MM" strings */
function getLast6Months() {
  const months = [];
  const d = new Date();
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(d.getFullYear(), d.getMonth() - i, 1);
    months.push(dt.getFullYear() + '-' + String(dt.getMonth()+1).padStart(2,'0'));
  }
  return months;
}

/** "YYYY-MM" → "Jan '25" */
function shortMonth(m) {
  const [y, mo] = m.split('-');
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return names[parseInt(mo)-1] + " '" + y.slice(2);
}

/** Milk production last 30 days by date */
function getMilkLast30() {
  const all = loadData('livestock').filter(r => r.type === 'Milk Production');
  const labels = [], values = [];
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    const ds = dt.toISOString().split('T')[0];
    labels.push(dt.getDate() + '/' + (dt.getMonth()+1));
    values.push(all.filter(r=>r.date===ds).reduce((s,r)=>s+(r.quantity||0),0));
  }
  return { labels, values };
}

// ============================================================
//  CSV EXPORT
// ============================================================

function exportCSV(module) {
  const data = loadData(module);
  if (!data.length) { showToast('No data to export for ' + module, 'error'); return; }

  const headers = {
    household:   ['Date','Type','Category','Amount','Notes'],
    agriculture: ['Date','Type','Crop','Season','Quantity_kg','Amount','Notes'],
    livestock:   ['Date','Animal','Type','Quantity_Liters','Amount','Notes'],
    labour:      ['Date','Name','Gender','Task','Days','Wage_per_Day','Total_Amount','Notes'],
    vehicle:     ['Date','Vehicle','Category','Amount','Notes'],
    medical:     ['Date','Member','Type','Amount','Doctor_Hospital','Notes'],
  };

  const fields = {
    household:   r => [r.date,r.type,r.category,r.amount,r.notes||''],
    agriculture: r => [r.date,r.type,r.crop,r.season,r.quantity,r.amount,r.notes||''],
    livestock:   r => [r.date,r.animal,r.type,r.quantity,r.amount,r.notes||''],
    labour:      r => [r.date,r.name,r.gender,r.task,r.days,r.wage,r.amount,r.notes||''],
    vehicle:     r => [r.date,r.vehicle,r.category,r.amount,r.notes||''],
    medical:     r => [r.date,r.member,r.type,r.amount,r.doctor||'',r.notes||''],
  };

  const rows = [headers[module], ...data.map(r => fields[module](r))];
  const csv  = rows.map(row => row.map(cell => `"${String(cell).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `GharKhata_${module}_${today()}.csv`;
  a.click(); URL.revokeObjectURL(url);
  showToast(module + ' data exported!', 'success');
}

// ============================================================
//  TOAST NOTIFICATION
// ============================================================

let toastTimer;
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + type + ' show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

// ============================================================
//  SEED DEMO DATA — only if completely empty (first load)
// ============================================================

function seedDemoIfEmpty() {
  const hasAny = Object.keys(KEYS).some(m => loadData(m).length > 0);
  if (hasAny) return;

  // Household demo
  const hh = [
    { id: uid(), date: '2025-04-05', type: 'Expense', category: 'Groceries', amount: 2800, notes: 'Monthly grocery run' },
    { id: uid(), date: '2025-04-10', type: 'Expense', category: 'Utilities', amount: 1200, notes: 'Electricity bill' },
    { id: uid(), date: '2025-04-15', type: 'Income',  category: 'Other',     amount: 5000, notes: 'Wage received' },
    { id: uid(), date: '2025-03-12', type: 'Expense', category: 'Education', amount: 3500, notes: 'School fees' },
    { id: uid(), date: '2025-03-20', type: 'Expense', category: 'Clothing',  amount: 1800, notes: 'Summer clothes' },
  ];
  saveData('household', hh);

  // Agriculture demo
  const agri = [
    { id: uid(), date: '2025-04-01', type: 'Income',  crop: 'Rice',    season: 'Kharif (Monsoon)', quantity: 850, amount: 17000, notes: 'Rice sale to market' },
    { id: uid(), date: '2025-04-08', type: 'Expense', crop: 'Jaighas', season: 'Rabi (Winter)',    quantity: 0,   amount: 2400,  notes: 'Fertilizer for jaighas' },
    { id: uid(), date: '2025-03-15', type: 'Income',  crop: 'Wheat',   season: 'Rabi (Winter)',    quantity: 600, amount: 13200, notes: 'Wheat sold' },
    { id: uid(), date: '2025-03-05', type: 'Expense', crop: 'Rice',    season: 'Kharif (Monsoon)', quantity: 0,   amount: 1800,  notes: 'Seeds purchased' },
  ];
  saveData('agriculture', agri);

  // Livestock demo
  const ls = [
    { id: uid(), date: '2025-04-05', animal: 'Cow', type: 'Milk Production', quantity: 12, amount: 0,    notes: 'Morning + evening' },
    { id: uid(), date: '2025-04-06', animal: 'Cow', type: 'Milk Production', quantity: 11, amount: 0,    notes: 'Morning + evening' },
    { id: uid(), date: '2025-04-07', animal: 'Cow', type: 'Milk Sale',       quantity: 20, amount: 1000, notes: 'Sold to neighbor' },
    { id: uid(), date: '2025-04-10', animal: 'Cow', type: 'Feed Expense',    quantity: 0,  amount: 800,  notes: 'Hay and feed' },
    { id: uid(), date: '2025-03-25', animal: 'Cow', type: 'Vet Expense',     quantity: 0,  amount: 600,  notes: 'Routine checkup' },
  ];
  saveData('livestock', ls);

  // Labour demo
  const lab = [
    { id: uid(), date: '2025-04-03', name: 'Ram Bahadur', gender: 'Male',   task: 'Grass Cutting', days: 3,   wage: 500, amount: 1500, notes: '' },
    { id: uid(), date: '2025-04-08', name: 'Sita Devi',   gender: 'Female', task: 'Weeding',       days: 2,   wage: 400, amount: 800,  notes: 'Upper field' },
    { id: uid(), date: '2025-03-20', name: 'Hari Prasad', gender: 'Male',   task: 'Ploughing',     days: 2.5, wage: 600, amount: 1500, notes: 'With tractor' },
  ];
  saveData('labour', lab);

  // Vehicle demo
  const veh = [
    { id: uid(), date: '2025-04-02', vehicle: 'Tractor', category: 'Fuel',        amount: 1200, notes: 'Diesel 20L' },
    { id: uid(), date: '2025-04-09', vehicle: 'Bike',    category: 'Maintenance',  amount: 450,  notes: 'Oil change' },
    { id: uid(), date: '2025-03-18', vehicle: 'Scooter', category: 'Fuel',        amount: 300,  notes: 'Petrol' },
    { id: uid(), date: '2025-03-25', vehicle: 'Tractor', category: 'Repair',      amount: 3500, notes: 'Hydraulic repair' },
  ];
  saveData('vehicle', veh);

  // Medical demo
  const med = [
    { id: uid(), date: '2025-04-06', member: 'Father', type: 'Doctor Visit', amount: 500,  doctor: 'Dr. Sharma', notes: 'BP checkup' },
    { id: uid(), date: '2025-04-11', member: 'Mother', type: 'Medicine',     amount: 820,  doctor: 'City Pharmacy', notes: 'Thyroid medicine' },
    { id: uid(), date: '2025-03-28', member: 'Ram',    type: 'Lab Test',     amount: 1200, doctor: 'Pathology Lab', notes: 'Blood test' },
  ];
  saveData('medical', med);
}

// ============================================================
//  INIT
// ============================================================

function init() {
  // Set topbar date
  document.getElementById('topbarDate').textContent =
    new Date().toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'long', year:'numeric' });

  // Add mobile sidebar backdrop to DOM
  const backdrop = document.createElement('div');
  backdrop.className = 'sidebar-backdrop';
  backdrop.id = 'sidebarBackdrop';
  backdrop.addEventListener('click', closeSidebarMobile);
  document.body.appendChild(backdrop);

  // Default dashboard month to current month
  const now = new Date();
  const curMonth = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
  document.getElementById('dashMonth').value = curMonth;

  // Seed demo data on first run
  seedDemoIfEmpty();

  // Start on dashboard
  renderDashboard();
}

// Start the app
init();
