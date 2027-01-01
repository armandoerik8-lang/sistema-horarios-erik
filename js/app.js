const DAYS_ES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const AREA_ORDER = ['Cocina China', 'Sushi', 'Lavado', 'Servicio', 'General'];

const state = {
  session: null,
  weeks: [],
  employees: [],
  shifts: [],
  currentWeekId: null,
  viewMode: window.innerWidth >= 768 ? 'table' : 'cards',
  selectedArea: 'Todas',
  shiftCodes: { A: '8:30 AM a 3:50 PM', C: '3:10 PM a 10:30 PM', L: 'Libre', I: 'Incapacidad', P: 'Permiso' },
  editingEmpWeekId: null,
  editingShift: null
};

const el = {
  weekRangeLabel: document.getElementById('weekRangeLabel'),
  printBtn: document.getElementById('printBtn'),
  authBtn: document.getElementById('authBtn'),
  lockIcon: document.getElementById('lockIcon'),
  weekSelect: document.getElementById('weekSelect'),
  toggleViewBtn: document.getElementById('toggleViewBtn'),
  adminToolbar: document.getElementById('adminToolbar'),
  newWeekBtn: document.getElementById('newWeekBtn'),
  manageEmployeesBtn: document.getElementById('manageEmployeesBtn'),
  editNotesBtn: document.getElementById('editNotesBtn'),
  logoutBtn: document.getElementById('logoutBtn'),
  weekNotesBox: document.getElementById('weekNotesBox'),
  weekNotesText: document.getElementById('weekNotesText'),
  loadingState: document.getElementById('loadingState'),
  emptyState: document.getElementById('emptyState'),
  scheduleCards: document.getElementById('scheduleCards'),
  scheduleTableWrap: document.getElementById('scheduleTableWrap'),
  tableHead: document.getElementById('tableHead'),
  tableBody: document.getElementById('tableBody'),
  loginModal: document.getElementById('loginModal'),
  loginForm: document.getElementById('loginForm'),
  loginEmail: document.getElementById('loginEmail'),
  loginPassword: document.getElementById('loginPassword'),
  loginError: document.getElementById('loginError'),
  shiftModal: document.getElementById('shiftModal'),
  shiftTargetInfo: document.getElementById('shiftTargetInfo'),
  shiftForm: document.getElementById('shiftForm'),
  shiftLabelInput: document.getElementById('shiftLabelInput'),
  shiftTypeSelect: document.getElementById('shiftTypeSelect'),
  clearShiftBtn: document.getElementById('clearShiftBtn'),
  newWeekModal: document.getElementById('newWeekModal'),
  newWeekForm: document.getElementById('newWeekForm'),
  newWeekDate: document.getElementById('newWeekDate'),
  newWeekNotes: document.getElementById('newWeekNotes'),
  copyPrevWeek: document.getElementById('copyPrevWeek'),
  deleteWeekBtn: document.getElementById('deleteWeekBtn'),
  employeesModal: document.getElementById('employeesModal'),
  addEmployeeForm: document.getElementById('addEmployeeForm'),
  empNameInput: document.getElementById('empNameInput'),
  empPosInput: document.getElementById('empPosInput'),
  areaFilterBar: document.getElementById('areaFilterBar'),
  empAreaInput: document.getElementById('empAreaInput'),
  paramsBtn: document.getElementById('paramsBtn'),
  auditBanner: document.getElementById('auditBanner'),
  empWeekModal: document.getElementById('empWeekModal'),
  empWeekTitle: document.getElementById('empWeekTitle'),
  empWeekSub: document.getElementById('empWeekSub'),
  empWeekDays: document.getElementById('empWeekDays'),
  paramsModal: document.getElementById('paramsModal'),
  paramsForm: document.getElementById('paramsForm'),
  paramA: document.getElementById('paramA'),
  paramC: document.getElementById('paramC'),
  paramL: document.getElementById('paramL'),
  paramI: document.getElementById('paramI'),
  paramP: document.getElementById('paramP'),
  employeesList: document.getElementById('employeesList'),
  notesModal: document.getElementById('notesModal'),
  notesForm: document.getElementById('notesForm'),
  notesTextarea: document.getElementById('notesTextarea'),
  toast: document.getElementById('toast')
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => el.toast.classList.add('hidden'), 2600);
}

function parseLocalDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(isoDate, days) {
  const dt = parseLocalDate(isoDate);
  dt.setDate(dt.getDate() + days);
  return dt;
}

function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat('es', { day: '2-digit', month: 'short' }).format(date);
}

function formatWeekLabel(startDate) {
  const start = parseLocalDate(startDate);
  const end = addDays(startDate, 6);
  return `${formatShortDate(start)} - ${formatShortDate(end)} ${end.getFullYear()}`;
}

function getMondayISO() {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  now.setDate(now.getDate() + diff);
  return toISODate(now);
}

function isAdmin() {
  return Boolean(state.session);
}

function openModal(modal) {
  modal.classList.remove('hidden');
}

function closeModal(modal) {
  modal.classList.add('hidden');
}

function updateAuthUI() {
  const admin = isAdmin();
  el.adminToolbar.classList.toggle('hidden', !admin);
  el.authBtn.classList.toggle('is-admin', admin);
  el.authBtn.title = admin ? 'Sesión de administrador activa' : 'Acceso Administrador';
  el.lockIcon.innerHTML = admin
    ? '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'
    : '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';
  renderSchedule();
}

function updateViewToggleUI() {
  el.toggleViewBtn.textContent = state.viewMode === 'cards' ? 'Vista tabla' : 'Vista tarjetas';
  const hasWeek = Boolean(state.currentWeekId);
  el.scheduleCards.classList.toggle('hidden', !hasWeek || state.viewMode !== 'cards');
  el.scheduleTableWrap.classList.toggle('hidden', !hasWeek || state.viewMode !== 'table');
}

async function fetchWeeksAndEmployees() {
  const [weeksRes, empRes, setRes] = await Promise.all([
    sb.from('weeks').select('*').order('start_date', { ascending: false }),
    sb.from('employees').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
    sb.from('app_settings').select('value').eq('key', 'shift_codes').maybeSingle()
  ]);

  if (weeksRes.error) throw weeksRes.error;
  if (empRes.error) throw empRes.error;

  state.weeks = weeksRes.data || [];
  state.employees = empRes.data || [];
  if (setRes && setRes.data && setRes.data.value) {
    state.shiftCodes = { ...state.shiftCodes, ...setRes.data.value };
  }
}

function renderWeekSelector() {
  el.weekSelect.innerHTML = '';
  if (!state.weeks.length) {
    const opt = document.createElement('option');
    opt.textContent = 'Sin semanas creadas';
    el.weekSelect.appendChild(opt);
    el.weekSelect.disabled = true;
    el.weekRangeLabel.textContent = 'Sin horario publicado';
    return;
  }

  el.weekSelect.disabled = false;
  const todayISO = toISODate(new Date());
  if (!state.currentWeekId || !state.weeks.some((w) => w.id === state.currentWeekId)) {
    const current = state.weeks.find((w) => w.start_date <= todayISO) || state.weeks[0];
    state.currentWeekId = current.id;
  }

  state.weeks.forEach((w) => {
    const opt = document.createElement('option');
    opt.value = w.id;
    opt.textContent = `Semana: ${formatWeekLabel(w.start_date)}`;
    if (w.id === state.currentWeekId) opt.selected = true;
    el.weekSelect.appendChild(opt);
  });

  const activeWeek = state.weeks.find((w) => w.id === state.currentWeekId);
  el.weekRangeLabel.textContent = activeWeek ? formatWeekLabel(activeWeek.start_date) : '';
}

async function loadWeekShifts(weekId) {
  state.currentWeekId = weekId;
  if (!weekId) {
    state.shifts = [];
    renderSchedule();
    return;
  }

  const { data, error } = await sb.from('shifts').select('*').eq('week_id', weekId);
  if (error) {
    showToast('Error al cargar turnos');
    return;
  }
  state.shifts = data || [];
  renderSchedule();
}

function getVisibleEmployees() {
  const empWithShifts = new Set(state.shifts.map((s) => s.employee_id));
  return state.employees.filter((e) => e.active || empWithShifts.has(e.id));
}

function getGroupedEmployees(visibleEmps) {
  const groups = new Map();
  AREA_ORDER.forEach((a) => groups.set(a, []));
  visibleEmps.forEach((emp) => {
    const area = (emp.area && emp.area.trim()) || 'General';
    if (!groups.has(area)) groups.set(area, []);
    groups.get(area).push(emp);
  });
  return Array.from(groups.entries())
    .filter(([, list]) => list.length > 0)
    .map(([area, list]) => ({ area, list }));
}

function renderAreaFilters(visibleEmps) {
  const groups = getGroupedEmployees(visibleEmps);
  if (groups.length <= 1) {
    el.areaFilterBar.classList.add('hidden');
    state.selectedArea = 'Todas';
    return;
  }
  const areas = ['Todas', ...groups.map((g) => g.area)];
  if (!areas.includes(state.selectedArea)) state.selectedArea = 'Todas';
  el.areaFilterBar.innerHTML = areas
    .map((a) => `<button type="button" class="filter-pill ${state.selectedArea === a ? 'active' : ''}" data-area="${esc(a)}">${esc(a)}</button>`)
    .join('');
  el.areaFilterBar.classList.remove('hidden');
}

function getShiftMap() {
  const map = new Map();
  state.shifts.forEach((s) => map.set(`${s.employee_id}_${s.day_index}`, s));
  return map;
}

    updateViewToggleUI();
    return;
  }

  renderAreaFilters(visibleEmps);
  el.scheduleCards.classList.remove('cards-grid');
  const allGroups = getGroupedEmployees(visibleEmps);
  const groupsToShow = state.selectedArea === 'Todas'
    ? allGroups
    : allGroups.filter((g) => g.area === state.selectedArea);

  el.scheduleCards.innerHTML = groupsToShow
    .map(({ area, list }) => {
      const cards = list.map((emp) => {
        const rows = DAYS_ES.map((dayName, idx) => {
          const dt = formatShortDate(addDays(activeWeek.start_date, idx));
          const shift = shiftMap.get(`${emp.id}_${idx}`);
          return `<li class="day-row ${admin ? 'editable' : ''}" data-emp="${emp.id}" data-day="${idx}"><span class="day-label">${dayName} <small>${dt}</small></span>${pillHtml(shift)}</li>`;
        }).join('');
        return `<article class="emp-card"><div class="emp-card-header"><span class="emp-name">${esc(emp.name)}</span>${emp.position ? `<span class="emp-pos">${esc(emp.position)}</span>` : ''}</div><ul class="day-list">${rows}</ul></article>`;
      }).join('');
      return `<section class="area-section"><h3 class="area-section-title">${esc(area)}</h3><div class="cards-grid">${cards}</div></section>`;
    })
    .join('');

  const headCells = DAYS_ES.map((d, idx) => {
    const dt = formatShortDate(addDays(activeWeek.start_date, idx));
    return `<th>${d}<br><small style="font-weight:400;color:#64748b">${dt}</small></th>`;
  }).join('');
  el.tableHead.innerHTML = `<tr><th>Empleado</th>${headCells}</tr>`;

  el.tableBody.innerHTML = groupsToShow
    .map(({ area, list }) => {
      const divider = `<tr class="area-divider-row"><td colspan="8">${esc(area)}</td></tr>`;
      const rows = list.map((emp) => {
        const cells = DAYS_ES.map((_, idx) => {
          const shift = shiftMap.get(`${emp.id}_${idx}`);
          return `<td class="${admin ? 'editable-cell' : ''}" data-emp="${emp.id}" data-day="${idx}">${pillHtml(shift)}</td>`;
        }).join('');
        const posHtml = emp.position ? `<br><small style="color:#64748b">${esc(emp.position)}</small>` : '';
        return `<tr><td><strong>${esc(emp.name)}</strong>${posHtml}</td>${cells}</tr>`;
      }).join('');
      return divider + rows;
    })
    .join('');
  updateViewToggleUI();
}

function renderQuickWeekDays() {
  const empId = state.editingEmpWeekId;
  const week = state.weeks.find((w) => w.id === state.currentWeekId);
  if (!empId || !week) return;
  const shiftMap = getShiftMap();
  const codes = ['A', 'C', 'L', 'I', 'P'];

  el.empWeekDays.innerHTML = DAYS_ES.map((dayName, idx) => {
    const dt = formatShortDate(addDays(week.start_date, idx));
    const shift = shiftMap.get(`${empId}_${idx}`);
    const curCode = shift ? (shift.shift_code || '').toUpperCase() : '';
    const hrs = shift && shift.shift_label ? calcShiftHours(shift.shift_label) : 0;
    const preview = shift && shift.shift_label ? `${esc(shift.shift_label)} (${hrs}h)` : 'Sin asignar';
    const manualVal = shift && !curCode ? esc(shift.shift_label) : '';
    const btns = codes.map((c) => `<button type="button" class="qcode-btn ${curCode === c ? 'active-' + c : ''}" data-qday="${idx}" data-qcode="${c}">${c}</button>`).join('');
    return `
      <div class="quick-day-item">
        <div class="quick-day-top">
          <span class="quick-day-title">${dayName} ${dt}</span>
          <span class="quick-day-preview">${preview}</span>
        </div>
        <div class="code-btns-row">
          ${btns}
          <input type="text" class="qmanual-input" data-qmanual="${idx}" value="${manualVal}" placeholder="Manual...">
        </div>
      </div>
    `;
  }).join('');
}

function openEmpWeekModal(empId) {
  if (!isAdmin() || !state.currentWeekId) return;
  const emp = state.employees.find((e) => e.id === empId);
  const week = state.weeks.find((w) => w.id === state.currentWeekId);
  if (!emp || !week) return;
  state.editingEmpWeekId = empId;
  el.empWeekTitle.textContent = emp.name;
  el.empWeekSub.textContent = `${emp.area || 'General'} • ${formatWeekLabel(week.start_date)}`;
  renderQuickWeekDays();
  openModal(el.empWeekModal);
}

async function saveQuickShift(dayIndex, code, manualText) {
  const empId = state.editingEmpWeekId;
  if (!empId || !state.currentWeekId) return;

  let shift_code = code || '';
  let shift_label = code ? (state.shiftCodes[code] || '') : (manualText || '').trim();
  let shift_type = 'normal';
  if (code === 'L' || /libre/i.test(shift_label)) shift_type = 'off';
  else if (code === 'I' || code === 'P' || /incapacidad|permiso|vacaciones/i.test(shift_label)) shift_type = 'special';

  if (!shift_label) {
    await sb.from('shifts').delete().match({ week_id: state.currentWeekId, employee_id: empId, day_index: dayIndex });
  } else {
    const { error } = await sb.from('shifts').upsert({
      week_id: state.currentWeekId,
      employee_id: empId,
      day_index: dayIndex,
      shift_code,
      shift_label,
      shift_type,
      updated_at: new Date().toISOString()
    }, { onConflict: 'week_id,employee_id,day_index' });
    if (error) { showToast(error.message); return; }
  }

  await loadWeekShifts(state.currentWeekId);
  renderQuickWeekDays();
}

async function syncShiftCodes() {
  const updated = {
    A: el.paramA.value.trim(),
    C: el.paramC.value.trim(),
    L: el.paramL.value.trim(),
    I: el.paramI.value.trim(),
    P: el.paramP.value.trim()
  };

  const { error } = await sb.from('app_settings').upsert({
    key: 'shift_codes',
    value: updated,
    updated_at: new Date().toISOString()
  });

  if (error) { showToast(error.message); return; }
  state.shiftCodes = updated;

  if (state.currentWeekId) {
    await Promise.all(
      Object.entries(updated).map(([code, lbl]) =>
        sb.from('shifts').update({ shift_label: lbl, updated_at: new Date().toISOString() })
          .eq('week_id', state.currentWeekId)
          .eq('shift_code', code)
      )
    );
    await loadWeekShifts(state.currentWeekId);
  }

  closeModal(el.paramsModal);
  showToast('Códigos sincronizados');
}

function openShiftEditor(employeeId, dayIndex) {
  if (!isAdmin() || !state.currentWeekId) return;
  const emp = state.employees.find((e) => e.id === employeeId);
  const week = state.weeks.find((w) => w.id === state.currentWeekId);
  if (!emp || !week) return;

  const shift = state.shifts.find((s) => s.employee_id === employeeId && s.day_index === dayIndex);
  const dateLabel = formatShortDate(addDays(week.start_date, dayIndex));

  state.editingShift = { employeeId, dayIndex };
  el.shiftTargetInfo.textContent = `${emp.name} — ${DAYS_ES[dayIndex]} ${dateLabel}`;
  el.shiftLabelInput.value = shift ? shift.shift_label : '';
  el.shiftTypeSelect.value = shift ? shift.shift_type : 'normal';
  openModal(el.shiftModal);
  el.shiftLabelInput.focus();
}

async function saveShift(label, type) {
  const { employeeId, dayIndex } = state.editingShift || {};
  if (!employeeId && employeeId !== 0) return;

  const cleanLabel = label.trim();
  if (!cleanLabel) {
    await deleteCurrentShift();
    return;
  }

  const { error } = await sb.from('shifts').upsert(
    {
      week_id: state.currentWeekId,
      employee_id: employeeId,
      day_index: dayIndex,
      shift_code: '',
      shift_label: cleanLabel,
      shift_type: type,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'week_id,employee_id,day_index' }
  );

  if (error) {
    showToast('Error al guardar turno');
    return;
  }
  closeModal(el.shiftModal);
  await loadWeekShifts(state.currentWeekId);
  showToast('Turno guardado');
}

async function deleteCurrentShift() {
  const { employeeId, dayIndex } = state.editingShift || {};
  if (!employeeId) return;

  const { error } = await sb
    .from('shifts')
    .delete()
    .match({ week_id: state.currentWeekId, employee_id: employeeId, day_index: dayIndex });

  if (error) {
    showToast('Error al limpiar turno');
    return;
  }
  closeModal(el.shiftModal);
  await loadWeekShifts(state.currentWeekId);
  showToast('Turno limpiado');
}

function renderEmployeesModalList() {
  if (!state.employees.length) {
    el.employeesList.innerHTML = '<li style="justify-content:center;color:#64748b">Sin empleados registrados</li>';
    return;
  }
  el.employeesList.innerHTML = state.employees.map((emp) => {
    const empArea = emp.area || 'General';
    const opts = AREA_ORDER.map((a) => `<option value="${a}" ${empArea === a ? 'selected' : ''}>${a}</option>`).join('');
    return `<li class="${emp.active ? '' : 'inactive'}"><div><strong>${esc(emp.name)}</strong>${emp.position ? `<div style="font-size:0.78rem;color:#64748b">${esc(emp.position)}</div>` : ''}<select data-emp-area="${emp.id}" style="margin-top:4px;padding:3px 6px;border-radius:6px;border:1px solid #cbd5e1;font-size:0.78rem">${opts}</select></div><div class="emp-item-actions"><button type="button" class="btn-sm btn-secondary" data-emp-toggle="${emp.id}">${emp.active ? 'Ocultar' : 'Activar'}</button><button type="button" class="btn-sm btn-danger" data-emp-del="${emp.id}">✕</button></div></li>`;
  }).join('');
}

function setupRealtime() {
  sb.channel('horarios-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, async (payload) => {
      const changedWeek = payload.new?.week_id || payload.old?.week_id;
      if (changedWeek === state.currentWeekId) {
        await loadWeekShifts(state.currentWeekId);
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'weeks' }, async () => {
      await fetchWeeksAndEmployees();
      renderWeekSelector();
      await loadWeekShifts(state.currentWeekId);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, async () => {
      await fetchWeeksAndEmployees();
      renderSchedule();
      if (!el.employeesModal.classList.contains('hidden')) {
        renderEmployeesModalList();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, async () => {
      await fetchWeeksAndEmployees();
      renderSchedule();
    })
    .subscribe();
}

function bindEvents() {
  document.querySelectorAll('.close-modal').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(document.getElementById(btn.dataset.close)));
  });

  document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  el.printBtn.addEventListener('click', () => window.print());

  el.toggleViewBtn.addEventListener('click', () => {
    state.viewMode = state.viewMode === 'cards' ? 'table' : 'cards';
    updateViewToggleUI();
  });

  el.weekSelect.addEventListener('change', (e) => loadWeekShifts(e.target.value));
  el.areaFilterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    state.selectedArea = btn.dataset.area;
    renderSchedule();
  });

  el.authBtn.addEventListener('click', () => {
    if (isAdmin()) {
      el.adminToolbar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      showToast('Modo Administrador activo');
    } else {
      el.loginError.classList.add('hidden');
      openModal(el.loginModal);
      el.loginEmail.focus();
    }
  });

  el.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.loginError.classList.add('hidden');
    const { error } = await sb.auth.signInWithPassword({
      email: el.loginEmail.value.trim(),
      password: el.loginPassword.value
    });
    if (error) {
      el.loginError.textContent = 'Correo o contraseña incorrectos.';
      el.loginError.classList.remove('hidden');
      return;
    }
    el.loginForm.reset();
    closeModal(el.loginModal);
    showToast('Sesión iniciada');
  });

  el.logoutBtn.addEventListener('click', async () => {
    await sb.auth.signOut();
    showToast('Sesión cerrada');
  });

  const handleScheduleClick = (e) => {
    const empTrigger = e.target.closest('[data-emp-week]');
    if (empTrigger) { openEmpWeekModal(empTrigger.dataset.empWeek); return; }
    const target = e.target.closest('[data-emp][data-day]');
    if (target) openShiftEditor(target.dataset.emp, Number(target.dataset.day));
  };

  el.scheduleCards.addEventListener('click', handleScheduleClick);
  el.tableBody.addEventListener('click', handleScheduleClick);

  el.empWeekDays.addEventListener('click', (e) => {
    const btn = e.target.closest('.qcode-btn');
    if (btn) saveQuickShift(Number(btn.dataset.qday), btn.dataset.qcode, '');
  });

  el.empWeekDays.addEventListener('change', (e) => {
    const inp = e.target.closest('.qmanual-input');
    if (inp) saveQuickShift(Number(inp.dataset.qmanual), '', inp.value);
  });

  el.paramsBtn.addEventListener('click', () => {
    el.paramA.value = state.shiftCodes.A;
    el.paramC.value = state.shiftCodes.C;
    el.paramL.value = state.shiftCodes.L;
    el.paramI.value = state.shiftCodes.I;
    el.paramP.value = state.shiftCodes.P;
    openModal(el.paramsModal);
  });

  el.paramsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    syncShiftCodes();
  });

  document.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      el.shiftLabelInput.value = chip.dataset.label;
      el.shiftTypeSelect.value = chip.dataset.type;
    });
  });

  el.shiftForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveShift(el.shiftLabelInput.value, el.shiftTypeSelect.value);
  });

  el.clearShiftBtn.addEventListener('click', deleteCurrentShift);

  el.newWeekBtn.addEventListener('click', () => {
    el.newWeekDate.value = getMondayISO();
    el.newWeekNotes.value = '';
    el.copyPrevWeek.checked = Boolean(state.currentWeekId);
    el.copyPrevWeek.disabled = !state.currentWeekId;
    el.deleteWeekBtn.classList.toggle('hidden', !state.currentWeekId);
    openModal(el.newWeekModal);
  });

  el.newWeekForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const startDate = el.newWeekDate.value;
    const notes = el.newWeekNotes.value.trim();

    const { data: created, error } = await sb
      .from('weeks')
      .insert({ start_date: startDate, notes })
      .select()
      .single();

    if (error) {
      showToast(error.code === '23505' ? 'Esa fecha ya existe' : error.message);
      return;
    }

    if (el.copyPrevWeek.checked && state.shifts.length) {
      const cloned = state.shifts.map((s) => ({
        week_id: created.id,
        employee_id: s.employee_id,
        day_index: s.day_index,
        shift_code: s.shift_code || '',
        shift_label: s.shift_label,
        shift_type: s.shift_type
      }));
      await sb.from('shifts').insert(cloned);
    }

    closeModal(el.newWeekModal);
    await fetchWeeksAndEmployees();
    state.currentWeekId = created.id;
    renderWeekSelector();
    await loadWeekShifts(created.id);
    showToast('Semana creada');
  });

  el.deleteWeekBtn.addEventListener('click', async () => {
    if (!state.currentWeekId) return;
    if (!confirm('¿Eliminar la semana seleccionada y todos sus turnos?')) return;

    const { error } = await sb.from('weeks').delete().eq('id', state.currentWeekId);
    if (error) {
      showToast('Error al eliminar semana');
      return;
    }

    closeModal(el.newWeekModal);
    state.currentWeekId = null;
    await fetchWeeksAndEmployees();
    renderWeekSelector();
    await loadWeekShifts(state.currentWeekId);
    showToast('Semana eliminada');
  });

  el.manageEmployeesBtn.addEventListener('click', () => {
    renderEmployeesModalList();
    openModal(el.employeesModal);
  });

  el.addEmployeeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.empNameInput.value.trim();
    const position = el.empPosInput.value.trim();
    const area = el.empAreaInput.value;
    if (!name) return;

    const { error } = await sb.from('employees').insert({
      area,
      name,
      position,
      sort_order: state.employees.length
    });

    if (error) {
      showToast(error.message);
      return;
    }

    el.addEmployeeForm.reset();
    await fetchWeeksAndEmployees();
    renderEmployeesModalList();
    renderSchedule();
    showToast('Empleado agregado');
  });

  el.employeesList.addEventListener('change', async (e) => {
    const areaId = e.target.dataset.empArea;
    if (!areaId) return;
    await sb.from('employees').update({ area: e.target.value }).eq('id', areaId);
    await fetchWeeksAndEmployees();
    renderSchedule();
    showToast('Área actualizada');
  });
  el.employeesList.addEventListener('click', async (e) => {
    const toggleId = e.target.dataset.empToggle;
    const delId = e.target.dataset.empDel;

    if (toggleId) {
      const emp = state.employees.find((x) => x.id === toggleId);
      if (!emp) return;
      await sb.from('employees').update({ active: !emp.active }).eq('id', toggleId);
      await fetchWeeksAndEmployees();
      renderEmployeesModalList();
      renderSchedule();
    } else if (delId) {
      if (!confirm('¿Eliminar este empleado y todos sus turnos?')) return;
      await sb.from('employees').delete().eq('id', delId);
      await fetchWeeksAndEmployees();
      await loadWeekShifts(state.currentWeekId);
      renderEmployeesModalList();
      showToast('Empleado eliminado');
    }
  });

  el.editNotesBtn.addEventListener('click', () => {
    const activeWeek = state.weeks.find((w) => w.id === state.currentWeekId);
    if (!activeWeek) {
      showToast('Crea una semana primero');
      return;
    }
    el.notesTextarea.value = activeWeek.notes || '';
    openModal(el.notesModal);
  });

  el.notesForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.currentWeekId) return;
    const notes = el.notesTextarea.value.trim();
    const { error } = await sb.from('weeks').update({ notes }).eq('id', state.currentWeekId);
    if (error) {
      showToast('Error al guardar nota');
      return;
    }
    closeModal(el.notesModal);
    await fetchWeeksAndEmployees();
    renderSchedule();
    showToast('Nota actualizada');
  });
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  bindEvents();

  const { data } = await sb.auth.getSession();
  state.session = data.session;
  sb.auth.onAuthStateChange((_event, session) => {
    state.session = session;
    updateAuthUI();
  });

  try {
    await fetchWeeksAndEmployees();
    renderWeekSelector();
    await loadWeekShifts(state.currentWeekId);
    updateAuthUI();
    setupRealtime();
  } catch (err) {
    el.loadingState.textContent = 'Error BD: ' + (err.message || err);
  }
}

document.addEventListener('DOMContentLoaded', init);
