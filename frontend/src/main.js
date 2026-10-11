import './styles.css';

const API_BASE = 'http://localhost:5000';

// ── State ───────────────────────────────────────────────────────────────────
let state = {
  operators: [], lines: [], rides: [], passengers: [],
  fleet: [], sales: [], myTickets: [], ticketTypes: [],
  myProfile: null,
  passengersMeta: { total: 0, page: 1, totalPages: 1 },
  summary: { operatorCount: 0, lineCount: 0, rideCount: 0, passengerCount: 0, pendingCount: 0, activeTicketTypes: 0 },
  dashPending: [],
  dashPendingMeta: { total: 0, page: 1, totalPages: 1 },
  ticketsPassenger: null,
  ticketsSearch: '',
  ticketsResults: [],
  selected: 'dashboard', passengerTab: 'tickets', loginView: 'admin',
  adminSelectedPassengerId: null,
  editModal: null,   // { mode, resource?, item?, operatorId? }
  passengerSearch: '', operatorSearch: '', lineSearch: '', dashPendingSearch: '',
  lineFilterOperatorId: '',
  rideFilterOperatorId: '', rideFilterLineId: '', rideDateFrom: '', rideDateTo: '',
  pages: { operators: 1, lines: 1, rides: 1, passengers: 1, ticketTypes: 1, dashPending: 1, todayRides: 1 },
  token: sessionStorage.getItem('token') || null,
  role: sessionStorage.getItem('role') || null,
  passengerId: sessionStorage.getItem('passengerId') || null
};

const app = document.querySelector('#app');

// ── HTTP ────────────────────────────────────────────────────────────────────
async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (state.token) headers['Authorization'] = `Bearer ${state.token}`;

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (response.status === 401) {
    let message = 'Session expired — log in again';
    try { const b = await response.json(); message = b.message || message; } catch {}
    if (state.token) { state.token = null; state.role = null; state.passengerId = null; sessionStorage.clear(); render(); }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// ── Data loading ─────────────────────────────────────────────────────────────
async function loadPassengers() {
  const qs = new URLSearchParams({ page: state.pages.passengers, limit: PAGE_SIZE });
  if (state.passengerSearch) qs.set('search', state.passengerSearch);
  const res = await request(`/api/passengers?${qs}`);
  state.passengers = res.data;
  state.passengersMeta = { total: res.total, page: res.page, totalPages: res.totalPages };
}

async function loadDashPending() {
  const qs = new URLSearchParams({ status: 'pending', page: state.pages.dashPending, limit: PAGE_SIZE });
  if (state.dashPendingSearch) qs.set('search', state.dashPendingSearch);
  const res = await request(`/api/passengers?${qs}`);
  state.dashPending = res.data;
  state.dashPendingMeta = { total: res.total, page: res.page, totalPages: res.totalPages };
}

async function loadAdminData() {
  state.pages.passengers = 1;
  state.pages.dashPending = 1;
  const [operators, lines, rides, fleet, sales, ticketTypes, summary] = await Promise.all([
    request('/api/operators'), request('/api/lines'), request('/api/rides'),
    request('/api/stats/fleet'), request('/api/stats/sales'), request('/api/ticket-types'),
    request('/api/stats/summary'),
  ]);
  state = { ...state, operators, lines, rides, fleet, sales, ticketTypes, summary };
  await Promise.all([loadPassengers(), loadDashPending()]);
}

async function loadPassengerData() {
  const [myTickets, lines, rides, ticketTypes, myProfile] = await Promise.all([
    request('/api/tickets'), request('/api/lines?active=true'), request('/api/rides'),
    request('/api/ticket-types?active=true'), request('/api/auth/me')
  ]);
  state = { ...state, myTickets, lines, rides, ticketTypes, myProfile };
}

async function loadData() {
  if (state.role === 'admin') return loadAdminData();
  if (state.role === 'passenger') return loadPassengerData();
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function shortId(id) { return id ? id.slice(-6) : ''; }

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>\"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '\"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function toDateTimeLocal(iso) {
  if (!iso) return '';
  try { return new Date(iso).toISOString().slice(0, 16); } catch { return ''; }
}

function getCollection(resource) { return state[resource] || []; }

const PAGE_SIZE = 20;

function paginate(items, resource) {
  const page = state.pages[resource] || 1;
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const sliced = items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  return { items: sliced, page: safePage, totalPages, total: items.length };
}

function renderPagination(resource, page, totalPages, total) {
  if (totalPages <= 1) return '';
  return `
    <div class="pagination">
      <button data-page-prev="${resource}" ${page <= 1 ? 'disabled' : ''}>← Prev</button>
      <span>Page ${page} of ${totalPages} <span class="panel-count">(${total} total)</span></span>
      <button data-page-next="${resource}" ${page >= totalPages ? 'disabled' : ''}>Next →</button>
    </div>`;
}

// ── CSV utilities ─────────────────────────────────────────────────────────────
function exportCSV(filename, columns, data) {
  const header = columns.map(c => `"${c.label}"`).join(',');
  const rows = data.map(item =>
    columns.map(c => `"${String(c.value(item) ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map(line => {
    const values = [];
    let cur = '', inQ = false;
    for (const ch of line) {
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { values.push(cur.trim()); cur = ''; }
      else { cur += ch; }
    }
    values.push(cur.trim());
    return Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? '').replace(/^"|"$/g, '')]));
  });
}

function handleExport(resource) {
  const configs = {
    operators: {
      filename: 'operators.csv',
      columns: [
        { label: 'name', value: o => o.name },
        { label: 'taxId', value: o => o.taxId },
        { label: 'city', value: o => o.headquarters?.cityName },
        { label: 'county', value: o => o.headquarters?.countyName },
        { label: 'drivers', value: o => o.drivers?.length ?? 0 },
        { label: 'vehicles', value: o => o.vehicles?.length ?? 0 }
      ],
      data: state.operators
    },
    lines: {
      filename: 'lines.csv',
      columns: [
        { label: 'name', value: l => l.name },
        { label: 'transportType', value: l => l.transportType },
        { label: 'direction', value: l => l.direction },
        { label: 'active', value: l => l.active },
        { label: 'operatorId', value: l => l.operatorId }
      ],
      data: state.lines
    },
    rides: {
      filename: 'rides.csv',
      columns: [
        { label: 'lineId', value: r => r.lineId },
        { label: 'operatorId', value: r => r.operatorId },
        { label: 'departureTime', value: r => r.departureTime },
        { label: 'arrivalTime', value: r => r.arrivalTime },
        { label: 'assignedDriverId', value: r => r.assignedDriverId },
        { label: 'assignedVehicleId', value: r => r.assignedVehicleId }
      ],
      data: state.rides
    },
    passengers: {
      filename: 'passengers.csv',
      columns: [
        { label: 'firstName', value: p => p.firstName },
        { label: 'lastName', value: p => p.lastName },
        { label: 'email', value: p => p.email },
        { label: 'status', value: p => p.status },
        { label: 'tickets', value: p => p.tickets?.length ?? 0 }
      ],
      data: state.passengers
    },
    ticketTypes: {
      filename: 'ticket-types.csv',
      columns: [
        { label: 'name', value: t => t.name },
        { label: 'currentPrice', value: t => t.currentPrice },
        { label: 'validZone', value: t => t.validZone ?? '' },
        { label: 'durationMinutes', value: t => t.durationMinutes ?? '' },
        { label: 'active', value: t => t.active }
      ],
      data: state.ticketTypes
    }
  };
  const cfg = configs[resource];
  if (!cfg) return;
  exportCSV(cfg.filename, cfg.columns, cfg.data);
}

function isToday(iso) {
  return iso && new Date(iso).toDateString() === new Date().toDateString();
}

function isUpcoming(iso) {
  return iso && new Date(iso) > new Date();
}

function stripMongoMeta(record) {
  const copy = structuredClone(record);
  delete copy._id; delete copy.__v; delete copy.createdAt; delete copy.updatedAt;
  return copy;
}

function renderTable(items, columns, resource) {
  if (!items.length) return '<p class="empty" style="padding:12px 16px">No records.</p>';
  const readOnly = ['myTicket', 'embeddedTicket'].includes(resource);
  const head = columns.map(c => `<th>${c.label}</th>`).join('') + (readOnly ? '' : '<th>Actions</th>');
  const rows = items.map(item => {
    const cells = columns.map(c => `<td>${escapeHtml(c.value(item))}</td>`).join('');
    let actions = '';
    if (!readOnly) {
      if (resource === 'operators') {
        actions = `<td class="actions">
          <button data-view-operator="${item._id}">View</button>
          <button data-edit-operator="${item._id}">Edit</button>
          <button data-add-driver="${item._id}">+Driver</button>
          <button data-add-vehicle="${item._id}">+Vehicle</button>
          <button data-delete="operators" data-id="${item._id}">Delete</button>
        </td>`;
      } else {
        actions = `<td class="actions">
          <button data-edit="${resource}" data-id="${item._id}">Edit</button>
          <button data-delete="${resource}" data-id="${item._id}">Delete</button>
        </td>`;
      }
    }
    return `<tr>${cells}${actions}</tr>`;
  }).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

// ── Form parts ───────────────────────────────────────────────────────────────
function renderPassengerForm(item = null) {
  return `
    <div class="form-grid">
      <label>First name</label>
      <input type="text" name="firstName" value="${escapeHtml(item?.firstName)}" required />
      <label>Last name</label>
      <input type="text" name="lastName" value="${escapeHtml(item?.lastName)}" required />
      <label>Email</label>
      <input type="email" name="email" value="${escapeHtml(item?.email)}" />
    </div>`;
}

function renderDriverRow(d = {}) {
  const hiredAt = d.hiredAt ? new Date(d.hiredAt).toISOString().slice(0, 10) : '';
  return `
    <div class="sublist-row driver-row">
      ${d._id ? `<input type="hidden" name="driver-_id" value="${d._id}" />` : ''}
      <input type="text" name="driver-firstName" placeholder="First name" value="${d.firstName || ''}" />
      <input type="text" name="driver-lastName" placeholder="Last name" value="${d.lastName || ''}" />
      <input type="text" name="driver-licenseNumber" placeholder="License no." value="${d.licenseNumber || ''}" />
      <input type="date" name="driver-hiredAt" value="${hiredAt}" style="max-width:140px" />
      <button type="button" data-remove-row class="btn-remove">✕</button>
    </div>`;
}

function renderVehicleRow(v = {}) {
  const types = ['bus', 'tram', 'train', 'ferry', 'minibus', 'other'];
  const typeOpts = types.map(t => `<option value="${t}" ${v.vehicleType === t ? 'selected' : ''}>${t}</option>`).join('');
  return `
    <div class="sublist-row vehicle-row">
      ${v._id ? `<input type="hidden" name="vehicle-_id" value="${v._id}" />` : ''}
      <input type="text" name="vehicle-registrationNumber" placeholder="Plate (e.g. ZG-1234-AB)" value="${v.registrationNumber || ''}" style="text-transform:uppercase" />
      <input type="number" name="vehicle-capacity" placeholder="Capacity" value="${v.capacity || ''}" min="0" style="max-width:90px" />
      <select name="vehicle-vehicleType" style="max-width:110px"><option value="">Type</option>${typeOpts}</select>
      <input type="number" name="vehicle-productionYear" placeholder="Year" value="${v.productionYear || ''}" min="1900" max="2030" style="max-width:90px" />
      <button type="button" data-remove-row class="btn-remove">✕</button>
    </div>`;
}

// Operator create: full form (basic info + initial drivers/vehicles)
function renderOperatorCreateForm() {
  return `
    <div class="form-grid">
      <label>Name</label>
      <input type="text" name="name" value="" required />
      <label>Tax ID (11 digits)</label>
      <input type="text" name="taxId" value="" pattern="[0-9]{11}" title="Exactly 11 digits" required />
      <label>HQ City</label>
      <input type="text" name="hq-cityName" value="" required />
      <label>HQ County</label>
      <input type="text" name="hq-countyName" value="" required />
    </div>
    <div class="sublist">
      <div class="sublist-head">
        <span class="sublist-title">Drivers (optional)</span>
        <button type="button" data-add-row="driver">+ Add Driver</button>
      </div>
      <div class="sublist-rows" id="driversRows"></div>
    </div>
    <div class="sublist">
      <div class="sublist-head">
        <span class="sublist-title">Vehicles (optional)</span>
        <button type="button" data-add-row="vehicle">+ Add Vehicle</button>
      </div>
      <div class="sublist-rows" id="vehiclesRows"></div>
    </div>`;
}

// Operator edit: basic info only
function renderOperatorInfoForm(item) {
  return `
    <div class="form-grid">
      <label>Name</label>
      <input type="text" name="name" value="${item.name || ''}" required />
      <label>Tax ID (11 digits)</label>
      <input type="text" name="taxId" value="${item.taxId || ''}" pattern="[0-9]{11}" title="Exactly 11 digits" required />
      <label>HQ City</label>
      <input type="text" name="hq-cityName" value="${item.headquarters?.cityName || ''}" required />
      <label>HQ County</label>
      <input type="text" name="hq-countyName" value="${item.headquarters?.countyName || ''}" required />
    </div>`;
}

// Single driver add form
function renderAddDriverForm() {
  return `
    <div class="form-grid">
      <label>First name</label>
      <input type="text" name="driver-firstName" required />
      <label>Last name</label>
      <input type="text" name="driver-lastName" required />
      <label>License no.</label>
      <input type="text" name="driver-licenseNumber" required />
      <label>Hired at</label>
      <input type="date" name="driver-hiredAt" />
    </div>`;
}

function renderEditDriverForm(driver = {}) {
  const hiredAt = driver.hiredAt ? new Date(driver.hiredAt).toISOString().slice(0, 10) : '';
  return `
    <div class="form-grid">
      <input type="hidden" name="driver-_id" value="${driver._id || ''}" />
      <label>First name</label>
      <input type="text" name="driver-firstName" value="${escapeHtml(driver.firstName || '')}" required />
      <label>Last name</label>
      <input type="text" name="driver-lastName" value="${escapeHtml(driver.lastName || '')}" required />
      <label>License no.</label>
      <input type="text" name="driver-licenseNumber" value="${escapeHtml(driver.licenseNumber || '')}" required />
      <label>Hired at</label>
      <input type="date" name="driver-hiredAt" value="${hiredAt}" />
    </div>`;
}

// Single vehicle add form
function renderAddVehicleForm() {
  const types = ['bus', 'tram', 'train', 'ferry', 'minibus', 'other'];
  return `
    <div class="form-grid">
      <label>Plate</label>
      <input type="text" name="vehicle-registrationNumber" placeholder="ZG-1234-AB" style="text-transform:uppercase" required />
      <label>Capacity</label>
      <input type="number" name="vehicle-capacity" min="0" required />
      <label>Type</label>
      <select name="vehicle-vehicleType">
        <option value="">Select type</option>
        ${types.map(t => `<option value="${t}">${t}</option>`).join('')}
      </select>
      <label>Year</label>
      <input type="number" name="vehicle-productionYear" placeholder="2020" min="1900" max="2030" />
    </div>`;
}

function renderEditVehicleForm(vehicle = {}) {
  const types = ['bus', 'tram', 'train', 'ferry', 'minibus', 'other'];
  return `
    <div class="form-grid">
      <input type="hidden" name="vehicle-_id" value="${vehicle._id || ''}" />
      <label>Plate</label>
      <input type="text" name="vehicle-registrationNumber" value="${escapeHtml(vehicle.registrationNumber || '')}" placeholder="ZG-1234-AB" style="text-transform:uppercase" required />
      <label>Capacity</label>
      <input type="number" name="vehicle-capacity" value="${vehicle.capacity ?? ''}" min="0" required />
      <label>Type</label>
      <select name="vehicle-vehicleType">
        <option value="">Select type</option>
        ${types.map(t => `<option value="${t}" ${vehicle.vehicleType === t ? 'selected' : ''}>${t}</option>`).join('')}
      </select>
      <label>Year</label>
      <input type="number" name="vehicle-productionYear" value="${vehicle.productionYear ?? ''}" placeholder="2020" min="1900" max="2030" />
    </div>`;
}

function renderStationRow(s = {}) {
  return `
    <div class="sublist-row station-row">
      <input type="number" name="station-order" placeholder="#" value="${s.order || ''}" min="1" style="max-width:60px" />
      <input type="text" name="station-name" placeholder="Station name" value="${s.name || ''}" />
      <input type="text" name="station-cityName" placeholder="City" value="${s.cityName || ''}" />
      <input type="text" name="station-countyName" placeholder="County" value="${s.countyName || ''}" />
      <input type="number" name="station-zone" placeholder="Zone" value="${s.zone || ''}" min="1" style="max-width:65px" />
      <input type="text" name="station-arrivalTime" placeholder="HH:MM" value="${s.arrivalTime || ''}" style="max-width:75px" />
      <button type="button" data-remove-row class="btn-remove">✕</button>
    </div>`;
}

function renderLineForm(item = null) {
  const operatorOptions = state.operators.map(o =>
    `<option value="${o._id}" ${item?.operatorId === o._id ? 'selected' : ''}>${o.name}</option>`
  ).join('');
  const stationRows = [...(item?.stations || [])].sort((a, b) => a.order - b.order).map(s => renderStationRow(s)).join('');
  return `
    <div class="form-grid">
      <label>Name</label>
      <input type="text" name="name" value="${item?.name || ''}" required />
      <label>Transport type</label>
      <select name="transportType" required>
        ${['bus', 'tram', 'train', 'ferry', 'other'].map(t =>
          `<option value="${t}" ${item?.transportType === t ? 'selected' : ''}>${t}</option>`
        ).join('')}
      </select>
      <label>Direction</label>
      <input type="text" name="direction" value="${item?.direction || ''}" />
      <label>Operator</label>
      <select name="operatorId" required>
        <option value="">Select operator</option>${operatorOptions}
      </select>
      <label>Active</label>
      <input type="checkbox" name="active" ${item?.active !== false ? 'checked' : ''} />
    </div>
    <div class="sublist">
      <div class="sublist-head">
        <span class="sublist-title">Stations</span>
        <button type="button" data-add-row="station">+ Add Station</button>
      </div>
      <div class="sublist-rows" id="stationsRows">${stationRows}</div>
    </div>`;
}

function renderRideForm(item = null) {
  const lineOptions = state.lines.map(l =>
    `<option value="${l._id}" ${item?.lineId === l._id ? 'selected' : ''}>${l.name}${l.direction ? ' — ' + l.direction : ''}</option>`
  ).join('');
  const selectedLine = item ? state.lines.find(l => l._id === item.lineId) : null;
  const op = selectedLine ? state.operators.find(o => o._id === selectedLine.operatorId) : null;
  const driverOptions = (op?.drivers || []).map(d =>
    `<option value="${d._id}" ${item?.assignedDriverId === d._id ? 'selected' : ''}>${d.firstName} ${d.lastName} (${d.licenseNumber})</option>`
  ).join('');
  const vehicleOptions = (op?.vehicles || []).map(v =>
    `<option value="${v._id}" ${item?.assignedVehicleId === v._id ? 'selected' : ''}>${v.registrationNumber} · ${v.vehicleType || '—'} · cap ${v.capacity}</option>`
  ).join('');
  return `
    <div class="form-grid">
      <label>Line</label>
      <select id="rideLineSelect" name="lineId" required>
        <option value="">Select line</option>${lineOptions}
      </select>
      <input type="hidden" id="rideOperatorId" name="operatorId" value="${op?._id || ''}" />
      <label>Driver</label>
      <select id="rideDriverSelect" name="assignedDriverId" required>
        <option value="">${op ? 'Select driver' : 'Select line first'}</option>${driverOptions}
      </select>
      <label>Vehicle</label>
      <select id="rideVehicleSelect" name="assignedVehicleId" required>
        <option value="">${op ? 'Select vehicle' : 'Select line first'}</option>${vehicleOptions}
      </select>
      <label>Departure</label>
      <input type="datetime-local" name="departureTime" value="${toDateTimeLocal(item?.departureTime)}" required />
      <label>Arrival</label>
      <input type="datetime-local" name="arrivalTime" value="${toDateTimeLocal(item?.arrivalTime)}" />
    </div>`;
}

function collectTicketTypeForm(form) {
  const val = name => form.querySelector(`[name="${name}"]`)?.value?.trim() || '';
  return {
    name: val('tt-name'),
    currentPrice: Number(val('tt-currentPrice')),
    validZone: val('tt-validZone') ? Number(val('tt-validZone')) : null,
    durationMinutes: val('tt-durationMinutes') ? Number(val('tt-durationMinutes')) : null,
    active: form.querySelector('[name="tt-active"]')?.checked ?? true
  };
}

// collectFormData for non-operator resources
function collectFormData(resource, form) {
  const val = name => form.querySelector(`[name="${name}"]`)?.value?.trim() || '';
  const checked = name => form.querySelector(`[name="${name}"]`)?.checked ?? true;

  if (resource === 'passengers') {
    return { firstName: val('firstName'), lastName: val('lastName'), email: val('email') || undefined };
  }

  if (resource === 'lines') {
    const stations = [...form.querySelectorAll('.station-row')].map(row => {
      const v = n => row.querySelector(`[name="${n}"]`)?.value?.trim() || '';
      return { order: Number(v('station-order')) || 1, name: v('station-name'), cityName: v('station-cityName'), countyName: v('station-countyName'), zone: Number(v('station-zone')) || null, arrivalTime: v('station-arrivalTime') || null };
    }).filter(s => s.name && s.cityName);
    return { name: val('name'), transportType: val('transportType'), direction: val('direction') || null, operatorId: val('operatorId'), active: checked('active'), stations };
  }

  if (resource === 'rides') {
    return { lineId: val('lineId'), operatorId: val('operatorId'), assignedDriverId: val('assignedDriverId'), assignedVehicleId: val('assignedVehicleId'), departureTime: val('departureTime'), arrivalTime: val('arrivalTime') || null };
  }

  return {};
}

function collectOperatorCreate(form) {
  const val = name => form.querySelector(`[name="${name}"]`)?.value?.trim() || '';
  const drivers = [...form.querySelectorAll('.driver-row')].map(row => {
    const v = n => row.querySelector(`[name="${n}"]`)?.value?.trim() || '';
    return { firstName: v('driver-firstName'), lastName: v('driver-lastName'), licenseNumber: v('driver-licenseNumber'), hiredAt: v('driver-hiredAt') || null };
  }).filter(d => d.firstName && d.lastName && d.licenseNumber);

  const vehicles = [...form.querySelectorAll('.vehicle-row')].map(row => {
    const v = n => row.querySelector(`[name="${n}"]`)?.value?.trim() || '';
    return { registrationNumber: v('vehicle-registrationNumber'), capacity: Number(v('vehicle-capacity')) || 0, vehicleType: v('vehicle-vehicleType') || null, productionYear: Number(v('vehicle-productionYear')) || null };
  }).filter(v => v.registrationNumber);

  return { name: val('name'), taxId: val('taxId'), headquarters: { cityName: val('hq-cityName'), countyName: val('hq-countyName') }, drivers, vehicles };
}

function collectOperatorInfo(form) {
  const val = name => form.querySelector(`[name="${name}"]`)?.value?.trim() || '';
  return { name: val('name'), taxId: val('taxId'), headquarters: { cityName: val('hq-cityName'), countyName: val('hq-countyName') } };
}

function collectDriver(form) {
  const val = name => form.querySelector(`[name="${name}"]`)?.value?.trim() || '';
  return { firstName: val('driver-firstName'), lastName: val('driver-lastName'), licenseNumber: val('driver-licenseNumber'), hiredAt: val('driver-hiredAt') || null };
}

function collectVehicle(form) {
  const val = name => form.querySelector(`[name="${name}"]`)?.value?.trim() || '';
  return { registrationNumber: val('vehicle-registrationNumber'), capacity: Number(val('vehicle-capacity')) || 0, vehicleType: val('vehicle-vehicleType') || null, productionYear: Number(val('vehicle-productionYear')) || null };
}

// Build full operator PUT body, preserving subdocument _ids
function buildOperatorBody(op, overrides = {}) {
  return {
    name: op.name,
    taxId: op.taxId,
    headquarters: op.headquarters,
    drivers: op.drivers.map(d => ({ _id: d._id, firstName: d.firstName, lastName: d.lastName, licenseNumber: d.licenseNumber, hiredAt: d.hiredAt })),
    vehicles: op.vehicles.map(v => ({ _id: v._id, registrationNumber: v.registrationNumber, capacity: v.capacity, vehicleType: v.vehicleType, productionYear: v.productionYear })),
    ...overrides
  };
}

// ── Modal ────────────────────────────────────────────────────────────────────
function renderModal() {
  if (!state.editModal) return '';
  const { mode, item, operatorId } = state.editModal;

  // Operator detail view (read-only)
  if (mode === 'view') {
    const op = item;
    const driverRows = op.drivers.map(d => `
      <tr>
        <td>${d.firstName} ${d.lastName}</td>
        <td>${d.licenseNumber}</td>
        <td>${d.hiredAt ? new Date(d.hiredAt).toLocaleDateString() : '—'}</td>
        <td class="actions compact-actions">
          <button type="button" data-edit-driver="${d._id}" data-operator-id="${op._id}">Edit</button>
          <button type="button" data-delete-driver="${d._id}" data-operator-id="${op._id}">Remove</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="4" class="empty">No drivers.</td></tr>';
    const vehicleRows = op.vehicles.map(v => `
      <tr>
        <td>${v.registrationNumber}</td>
        <td>${v.vehicleType || '—'}</td>
        <td>${v.capacity}</td>
        <td>${v.productionYear || '—'}</td>
        <td class="actions compact-actions">
          <button type="button" data-edit-vehicle="${v._id}" data-operator-id="${op._id}">Edit</button>
          <button type="button" data-delete-vehicle="${v._id}" data-operator-id="${op._id}">Remove</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="5" class="empty">No vehicles.</td></tr>';
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal modal--wide">
          <div class="modal-head">
            <h2>${op.name}</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <div class="modal-body">
            <div class="view-info">
              <span><strong>City:</strong> ${op.headquarters.cityName}</span>
              <span><strong>County:</strong> ${op.headquarters.countyName}</span>
              <span><strong>Tax ID:</strong> ${op.taxId}</span>
            </div>
            <div class="view-section-head">Drivers (${op.drivers.length})</div>
            <table><thead><tr><th>Name</th><th>License</th><th>Hired</th><th>Actions</th></tr></thead><tbody>${driverRows}</tbody></table>
            <div class="view-section-head" style="margin-top:14px">Vehicles (${op.vehicles.length})</div>
            <table><thead><tr><th>Plate</th><th>Type</th><th>Capacity</th><th>Year</th><th>Actions</th></tr></thead><tbody>${vehicleRows}</tbody></table>
          </div>
        </div>
      </div>`;
  }

  // Add driver to existing operator
  if (mode === 'addDriver') {
    const op = state.operators.find(o => o._id === operatorId);
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Add Driver — ${op?.name || ''}</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            ${renderAddDriverForm()}
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Add Driver</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Add vehicle to existing operator
  if (mode === 'addVehicle') {
    const op = state.operators.find(o => o._id === operatorId);
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Add Vehicle — ${op?.name || ''}</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            ${renderAddVehicleForm()}
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Add Vehicle</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Edit driver on existing operator
  if (mode === 'editDriver') {
    const op = state.operators.find(o => o._id === operatorId);
    const driver = op?.drivers.find(d => d._id === item?._id) || item || {};
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Edit Driver — ${op?.name || ''}</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            ${renderEditDriverForm(driver)}
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Save Driver</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Edit vehicle on existing operator
  if (mode === 'editVehicle') {
    const op = state.operators.find(o => o._id === operatorId);
    const vehicle = op?.vehicles.find(v => v._id === item?._id) || item || {};
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Edit Vehicle — ${op?.name || ''}</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            ${renderEditVehicleForm(vehicle)}
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Save Vehicle</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Edit operator basic info
  if (mode === 'editInfo') {
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Edit Operator</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            ${renderOperatorInfoForm(item)}
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Save changes</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Reset passenger password
  if (mode === 'resetPassword') {
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Set Password — ${escapeHtml(item.firstName)} ${escapeHtml(item.lastName)}</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            <div class="form-grid">
              <label>New password</label>
              <input type="password" name="newPassword" minlength="6" required />
              <label>Confirm</label>
              <input type="password" name="confirmPassword" minlength="6" required />
            </div>
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Set Password</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Edit ticket type
  if (mode === 'editTT') {
    return `
      <div class="modal-overlay" id="modalOverlay">
        <div class="modal">
          <div class="modal-head">
            <h2>Edit Ticket Type</h2>
            <button type="button" id="modalClose">✕</button>
          </div>
          <form id="editForm" class="modal-body">
            ${renderTicketTypeForm(item)}
            <p class="modal-error"></p>
            <div class="modal-actions">
              <button type="submit">Save changes</button>
              <button type="button" id="modalCancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // Create or edit for operators/lines/rides/passengers
  const { resource } = state.editModal;
  const isCreate = !item;
  const labels = { operators: 'Operator', lines: 'Line', rides: 'Ride', passengers: 'Passenger' };
  const singular = labels[resource] || resource;
  const title = isCreate ? `New ${singular}` : `Edit ${singular}`;

  let formContent;
  if (resource === 'operators') {
    formContent = renderOperatorCreateForm();
  } else if (resource === 'lines') {
    formContent = renderLineForm(item);
  } else if (resource === 'rides') {
    formContent = renderRideForm(item);
  } else if (resource === 'passengers') {
    formContent = renderPassengerForm(item);
  } else {
    formContent = '';
  }

  return `
    <div class="modal-overlay" id="modalOverlay">
      <div class="modal${resource === 'operators' ? ' modal--wide' : ''}">
        <div class="modal-head">
          <h2>${title}</h2>
          <button type="button" id="modalClose">✕</button>
        </div>
        <form id="editForm" class="modal-body">
          ${formContent}
          <p class="modal-error"></p>
          <div class="modal-actions">
            <button type="submit">${isCreate ? `Create ${singular}` : 'Save changes'}</button>
            <button type="button" id="modalCancel">Cancel</button>
          </div>
        </form>
      </div>
    </div>`;
}

// ── Login / Register ─────────────────────────────────────────────────────────
function renderLogin() {
  if (state.loginView === 'admin') return `
    <div class="login-wrap">
      <form id="adminLoginForm" class="login-form">
        <h1>Promet Admin</h1>
        <input type="text" name="username" placeholder="Username" autocomplete="username" />
        <input type="password" name="password" placeholder="Password" autocomplete="current-password" />
        <button type="submit">Login</button>
        <p class="login-error"></p>
        <a class="login-switch" data-switch-login="passenger">Passenger portal →</a>
      </form>
    </div>`;

  if (state.loginView === 'passenger') return `
    <div class="login-wrap">
      <form id="passengerLoginForm" class="login-form">
        <h1>Passenger Login</h1>
        <input type="email" name="email" placeholder="Email" autocomplete="email" />
        <input type="password" name="password" placeholder="Password" autocomplete="current-password" />
        <button type="submit">Login</button>
        <p class="login-error"></p>
        <a class="login-switch" data-switch-login="register">No account? Register</a>
        <a class="login-switch" data-switch-login="admin">Admin login →</a>
      </form>
    </div>`;

  return `
    <div class="login-wrap">
      <form id="registerForm" class="login-form">
        <h1>Create Account</h1>
        <input type="text" name="firstName" placeholder="First name" />
        <input type="text" name="lastName" placeholder="Last name" />
        <input type="email" name="email" placeholder="Email" autocomplete="email" />
        <input type="password" name="password" placeholder="Password (min 6 chars)" />
        <button type="submit">Register</button>
        <p class="login-error"></p>
        <p class="login-note">After registration, admin must approve your account before you can log in.</p>
        <a class="login-switch" data-switch-login="passenger">Already have account? Login</a>
      </form>
    </div>`;
}

// ── Admin panels ──────────────────────────────────────────────────────────────
function renderPanel(resource, title, tableHtml, extraHead = '') {
  const labels = { operators: 'Operator', lines: 'Line', rides: 'Ride', passengers: 'Passenger' };
  const singular = labels[resource] || title.replace(/s$/, '');
  return `
    <section class="panel">
      <div class="panel-head">
        <h2>${title}</h2>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="panel-count">${getCollection(resource).length} records</span>
          <button data-create-modal="${resource}">+ New ${singular}</button>
        </div>
      </div>
      ${extraHead}
      ${tableHtml}
    </section>`;
}

function renderAdminOperators() {
  const filtered = state.operatorSearch
    ? state.operators.filter(o =>
        o.name.toLowerCase().includes(state.operatorSearch) ||
        o.headquarters.cityName.toLowerCase().includes(state.operatorSearch)
      )
    : state.operators;

  const { items, page, totalPages, total } = paginate(filtered, 'operators');

  const searchBar = `
    <div class="search-bar">
      <input type="search" id="operatorSearchInput" placeholder="Search by name or city..." value="${state.operatorSearch}" />
    </div>`;

  const table = renderTable(items, [
    { label: 'Name', value: i => i.name },
    { label: 'City', value: i => i.headquarters.cityName },
    { label: 'Tax ID', value: i => i.taxId },
    { label: 'Drivers', value: i => i.drivers.length },
    { label: 'Vehicles', value: i => i.vehicles.length }
  ], 'operators') + renderPagination('operators', page, totalPages, total);

  return renderPanel('operators', 'Operators', table, searchBar);
}

function renderAdminLines() {
  let filtered = state.lines;
  if (state.lineFilterOperatorId) filtered = filtered.filter(l => l.operatorId === state.lineFilterOperatorId);
  if (state.lineSearch) filtered = filtered.filter(l =>
    l.name.toLowerCase().includes(state.lineSearch) ||
    (l.direction || '').toLowerCase().includes(state.lineSearch)
  );

  const { items, page, totalPages, total } = paginate(filtered, 'lines');

  const operatorOptions = state.operators.map(o =>
    `<option value="${o._id}" ${o._id === state.lineFilterOperatorId ? 'selected' : ''}>${o.name}</option>`
  ).join('');

  const hasFilter = state.lineFilterOperatorId || state.lineSearch;

  const filterBar = `
    <div class="filter-bar">
      <label for="lineOperatorFilter">Operator</label>
      <select id="lineOperatorFilter">
        <option value="">All operators</option>
        ${operatorOptions}
      </select>
      <input type="search" id="lineSearchInput" placeholder="Search name / direction..." value="${state.lineSearch}" style="max-width:220px" />
      ${hasFilter ? `<button id="lineFilterClear" class="btn-clear">✕ Clear</button>` : ''}
    </div>`;

  return renderPanel('lines', 'Lines',
    renderTable(items, [
      { label: 'Name', value: i => i.name },
      { label: 'Type', value: i => i.transportType },
      { label: 'Direction', value: i => i.direction || '—' },
      { label: 'Operator', value: i => state.operators.find(o => o._id === i.operatorId)?.name || shortId(i.operatorId) },
      { label: 'Stations', value: i => i.stations.length },
      { label: 'Active', value: i => i.active ? '<span class="status-badge status-active">Yes</span>' : '<span class="status-badge status-pending">No</span>' }
    ], 'lines') + renderPagination('lines', page, totalPages, total),
    filterBar
  );
}

function renderAdminRides() {
  let filtered = state.rides;
  if (state.rideFilterOperatorId) filtered = filtered.filter(r => r.operatorId === state.rideFilterOperatorId);
  if (state.rideFilterLineId) filtered = filtered.filter(r => r.lineId === state.rideFilterLineId);
  if (state.rideDateFrom) filtered = filtered.filter(r => new Date(r.departureTime) >= new Date(state.rideDateFrom));
  if (state.rideDateTo) filtered = filtered.filter(r => new Date(r.departureTime) <= new Date(state.rideDateTo + 'T23:59:59'));

  const operatorOptions = state.operators.map(o =>
    `<option value="${o._id}" ${o._id === state.rideFilterOperatorId ? 'selected' : ''}>${o.name}</option>`
  ).join('');

  const availableLines = state.rideFilterOperatorId
    ? state.lines.filter(l => l.operatorId === state.rideFilterOperatorId)
    : state.lines;
  const lineOptions = availableLines.map(l =>
    `<option value="${l._id}" ${l._id === state.rideFilterLineId ? 'selected' : ''}>${l.name}${l.direction ? ' — ' + l.direction : ''}</option>`
  ).join('');

  const hasFilter = state.rideFilterOperatorId || state.rideFilterLineId || state.rideDateFrom || state.rideDateTo;

  const filterBar = `
    <div class="filter-bar" style="flex-wrap:wrap;gap:8px">
      <label>Operator</label>
      <select id="rideFilterOperator">
        <option value="">All operators</option>${operatorOptions}
      </select>
      <label>Line</label>
      <select id="rideFilterLine">
        <option value="">All lines</option>${lineOptions}
      </select>
      <label>From</label>
      <input type="date" id="rideDateFrom" value="${state.rideDateFrom}" style="max-width:150px" />
      <label>To</label>
      <input type="date" id="rideDateTo" value="${state.rideDateTo}" style="max-width:150px" />
      <button id="rideUpcoming" class="btn-clear" style="${state.rideDateFrom || state.rideDateTo ? '' : 'border-color:#0f766e;color:#0f766e'}">Upcoming only</button>
      ${hasFilter ? `<button id="rideFilterClear" class="btn-clear">✕ Clear</button>` : ''}
    </div>`;

  const { items, page, totalPages, total } = paginate(filtered, 'rides');

  return renderPanel('rides', 'Rides',
    renderTable(items, [
      { label: 'Line', value: i => state.lines.find(l => l._id === i.lineId)?.name || shortId(i.lineId) },
      { label: 'Operator', value: i => state.operators.find(o => o._id === i.operatorId)?.name || shortId(i.operatorId) },
      { label: 'Departure', value: i => new Date(i.departureTime).toLocaleString() },
      { label: 'Arrival', value: i => i.arrivalTime ? new Date(i.arrivalTime).toLocaleString() : '—' }
    ], 'rides') + renderPagination('rides', page, totalPages, total),
    filterBar
  );
}

function renderAdminPassengers() {
  const { total: pTotal, page: pPage, totalPages: pTotalPages } = state.passengersMeta;

  const pagedRows = state.passengers.map(item => {
    const isPending = item.status === 'pending';
    return `
      <tr>
        <td>${escapeHtml(item.firstName)} ${escapeHtml(item.lastName)}</td>
        <td>${escapeHtml(item.email)}</td>
        <td><span class="status-badge ${isPending ? 'status-pending' : 'status-active'}">${item.status || 'active'}</span></td>
        <td>${item.tickets.length}</td>
        <td class="actions">
          ${isPending ? `<button data-activate-passenger="${item._id}">Approve</button>` : ''}
          <button data-edit="passengers" data-id="${item._id}">Edit</button>
          <button data-reset-password="${item._id}">Set Password</button>
          <button data-delete="passengers" data-id="${item._id}">Delete</button>
        </td>
      </tr>`;
  }).join('');

  const table = state.passengers.length
    ? `<table><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Tickets</th><th>Actions</th></tr></thead><tbody>${pagedRows}</tbody></table>` + renderPagination('passengers', pPage, pTotalPages, pTotal)
    : '<p class="empty" style="padding:12px 16px">No records match.</p>';

  const searchBar = `
    <div class="search-bar">
      <input type="search" id="passengerSearchInput" placeholder="Search by name or email..." value="${state.passengerSearch}" />
    </div>`;

  return `
    <section class="panel">
      <div class="panel-head">
        <h2>Passengers</h2>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="panel-count">${pTotal} records${state.summary.pendingCount ? ` · ${state.summary.pendingCount} pending` : ''}</span>
          <button data-create-modal="passengers">+ New Passenger</button>
        </div>
      </div>
      ${searchBar}
      ${table}
    </section>`;
}

function renderTicketTypeForm(item = null) {
  return `
    <div class="form-grid">
      <label>Name</label>
      <input type="text" name="tt-name" value="${item?.name || ''}" required />
      <label>Price (€)</label>
      <input type="number" name="tt-currentPrice" value="${item?.currentPrice ?? ''}" min="0" step="0.01" required />
      <label>Zone</label>
      <input type="number" name="tt-validZone" value="${item?.validZone ?? ''}" min="1" placeholder="Leave blank = all zones" />
      <label>Duration (min)</label>
      <input type="number" name="tt-durationMinutes" value="${item?.durationMinutes ?? ''}" min="1" placeholder="Leave blank = one-time use" />
      <label>Active</label>
      <input type="checkbox" name="tt-active" ${item?.active !== false ? 'checked' : ''} />
    </div>`;
}

function renderAdminTickets() {
  const tp = state.ticketsPassenger;
  const tickets = tp?.tickets || [];

  const { items: pagedTT, page: ttPage, totalPages: ttTotalPages, total: ttTotal } = paginate(state.ticketTypes, 'ticketTypes');
  const ttRows = pagedTT.map(tt => `
    <tr>
      <td><strong>${tt.name}</strong></td>
      <td>€${tt.currentPrice.toFixed(2)}</td>
      <td>${tt.validZone ?? 'All'}</td>
      <td>${tt.durationMinutes ? tt.durationMinutes + ' min' : 'One-time'}</td>
      <td><span class="status-badge ${tt.active ? 'status-active' : 'status-pending'}">${tt.active ? 'Active' : 'Inactive'}</span></td>
      <td class="actions">
        <button data-edit-tt="${tt._id}">Edit</button>
        <button data-delete-tt="${tt._id}" data-tt-name="${tt.name}">Delete</button>
      </td>
    </tr>`).join('');

  const ttTable = state.ticketTypes.length
    ? `<table><thead><tr><th>Name</th><th>Price</th><th>Zone</th><th>Duration</th><th>Status</th><th>Actions</th></tr></thead><tbody>${ttRows}</tbody></table>` + renderPagination('ticketTypes', ttPage, ttTotalPages, ttTotal)
    : '<p class="empty" style="padding:12px 16px">No ticket types yet.</p>';

  return `
    <section class="panel">
      <div class="panel-head">
        <h2>Ticket Types</h2>
        <span class="panel-count">${state.ticketTypes.length} types</span>
      </div>
      ${ttTable}
      <div class="panel-form-header"><h3>New Ticket Type</h3></div>
      <form id="ticketTypeForm" class="resource-form">
        ${renderTicketTypeForm()}
        <div class="form-submit"><button type="submit">Create Ticket Type</button></div>
      </form>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Passenger Tickets</h2><span class="panel-count">${tickets.length} tickets</span></div>
      <div style="padding:10px 16px;border-bottom:1px solid #d9e0e7;position:relative">
        <input type="search" id="ticketsPassengerSearch" placeholder="Search passenger by name or email..." value="${state.ticketsSearch}" autocomplete="off" style="width:100%;box-sizing:border-box" />
        ${state.ticketsResults.length ? `
          <div style="position:absolute;top:calc(100% + 2px);left:16px;right:16px;background:#fff;border:1px solid #d9e0e7;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.12);z-index:10;max-height:200px;overflow-y:auto">
            ${state.ticketsResults.map(p => `
              <div data-select-tickets-passenger="${p._id}" style="padding:8px 12px;cursor:pointer;border-bottom:1px solid #f0f4f8">
                ${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)}${p.email ? ' — ' + escapeHtml(p.email) : ''}
              </div>`).join('')}
          </div>` : ''}
        ${tp ? `<p style="margin:6px 0 0;font-size:13px;color:#64748b">Viewing: <strong>${escapeHtml(tp.firstName)} ${escapeHtml(tp.lastName)}</strong>${tp.email ? ' — ' + escapeHtml(tp.email) : ''}</p>` : ''}
      </div>
      ${tp
        ? renderTable(tickets, [
            { label: 'Type', value: t => t.ticketType.name },
            { label: 'Paid', value: t => `€${t.paidPrice}` },
            { label: 'Method', value: t => t.paymentMethod || '—' },
            { label: 'Activated', value: t => t.firstActivatedAt ? new Date(t.firstActivatedAt).toLocaleString() : 'No' },
            { label: 'Uses', value: t => t.activations.length }
          ], 'embeddedTicket')
        : '<p class="empty" style="padding:14px 16px">Search and select a passenger to view their tickets.</p>'
      }
    </section>`;
}

// ── Stats ─────────────────────────────────────────────────────────────────────
function renderStats() {
  const totalVehicles = state.fleet.reduce((s, r) => s + r.vehicleCount, 0);
  const totalDrivers = state.fleet.reduce((s, r) => s + r.driverCount, 0);
  const totalRevenue = state.sales.reduce((s, r) => s + r.totalRevenue, 0);
  const totalSold = state.sales.reduce((s, r) => s + r.soldTickets, 0);

  const summaryCards = `
    <div class="stat-cards">
      <div class="stat-card"><div class="stat-value">${state.fleet.length}</div><div class="stat-label">Operators</div></div>
      <div class="stat-card"><div class="stat-value">${totalVehicles}</div><div class="stat-label">Vehicles</div></div>
      <div class="stat-card"><div class="stat-value">${totalDrivers}</div><div class="stat-label">Drivers</div></div>
      <div class="stat-card"><div class="stat-value">${totalSold}</div><div class="stat-label">Tickets sold</div></div>
      <div class="stat-card stat-card--accent"><div class="stat-value">€${totalRevenue.toFixed(2)}</div><div class="stat-label">Total revenue</div></div>
    </div>`;

  const fleetRows = state.fleet.map(r => {
    const typeBreakdown = (r.vehiclesByType || []).map(v => `${v.count} ${v.vehicleType}`).join(', ');
    return `<tr>
      <td><strong>${r.name}</strong></td>
      <td>${r.cityName || '—'}</td>
      <td>${r.vehicleCount}</td>
      <td>${typeBreakdown || '—'}</td>
      <td>${r.driverCount}</td>
      <td>${r.driversPerVehicle ?? '—'}</td>
    </tr>`;
  }).join('');

  const fleetTable = state.fleet.length
    ? `<table><thead><tr><th>Operator</th><th>City</th><th>Vehicles</th><th>By type</th><th>Drivers</th><th>D/V ratio</th></tr></thead><tbody>${fleetRows}</tbody></table>`
    : '<p class="empty" style="padding:12px 16px">No data.</p>';

  const salesRows = state.sales.map(r => `
    <tr>
      <td><strong>${r.ticketType}</strong></td>
      <td>${r.soldTickets}</td>
      <td>€${r.totalRevenue.toFixed(2)}</td>
      <td>€${r.averagePaidPrice.toFixed(2)}</td>
      <td>€${r.currentListPrice.toFixed(2)}</td>
      <td>${r.firstSale ? new Date(r.firstSale).toLocaleDateString() : '—'}</td>
      <td>${r.lastSale ? new Date(r.lastSale).toLocaleDateString() : '—'}</td>
    </tr>`).join('');

  const salesTable = state.sales.length
    ? `<table><thead><tr><th>Ticket type</th><th>Sold</th><th>Revenue</th><th>Avg paid</th><th>List price</th><th>First sale</th><th>Last sale</th></tr></thead><tbody>${salesRows}</tbody></table>`
    : '<p class="empty" style="padding:12px 16px">No sales data.</p>';

  return `
    ${summaryCards}
    <section class="panel">
      <div class="panel-head"><h2>Fleet by Operator</h2><span class="panel-count">${state.fleet.length} operators</span></div>
      ${fleetTable}
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Ticket Sales</h2><span class="panel-count">${totalSold} tickets · €${totalRevenue.toFixed(2)}</span></div>
      ${salesTable}
    </section>`;
}

function renderDashboard() {
  const { operatorCount = 0, lineCount = 0, rideCount = 0, passengerCount = 0, pendingCount = 0, activeTicketTypes = 0 } = state.summary;
  const todayRides = state.rides.filter(r => isToday(r.departureTime));
  const upcomingRides = state.rides.filter(r => isUpcoming(r.departureTime)).slice(0, 5);
  const totalRevenue = state.sales.reduce((s, r) => s + r.totalRevenue, 0);

  const cards = `
    <div class="stat-cards">
      <div class="stat-card" style="cursor:pointer" data-tab="operators"><div class="stat-value">${operatorCount}</div><div class="stat-label">Operators</div></div>
      <div class="stat-card" style="cursor:pointer" data-tab="lines"><div class="stat-value">${lineCount}</div><div class="stat-label">Lines</div></div>
      <div class="stat-card" style="cursor:pointer" data-tab="rides"><div class="stat-value">${rideCount}</div><div class="stat-label">Rides</div></div>
      <div class="stat-card" style="cursor:pointer" data-tab="passengers"><div class="stat-value">${passengerCount}</div><div class="stat-label">Passengers${pendingCount ? ` <span class="status-badge status-pending">${pendingCount}</span>` : ''}</div></div>
      <div class="stat-card" style="cursor:pointer" data-tab="tickets"><div class="stat-value">${activeTicketTypes}</div><div class="stat-label">Ticket types</div></div>
      <div class="stat-card stat-card--accent" style="cursor:pointer" data-tab="stats"><div class="stat-value">€${totalRevenue.toFixed(2)}</div><div class="stat-label">Total revenue</div></div>
    </div>`;

  const dashPendingSearch = state.dashPendingSearch || '';
  const { total: dpTotal, page: dpPage, totalPages: dpTotalPages } = state.dashPendingMeta;

  const pendingSection = pendingCount ? `
    <section class="panel">
      <div class="panel-head"><h2>Pending Approvals</h2><span class="panel-count">${pendingCount} waiting</span></div>
      <div class="search-bar">
        <input type="search" id="dashPendingSearchInput" placeholder="Search by name or email..." value="${dashPendingSearch}" />
      </div>
      <table><thead><tr><th>Name</th><th>Email</th><th>Actions</th></tr></thead><tbody>
        ${state.dashPending.map(p => `
          <tr>
            <td>${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)}</td>
            <td>${escapeHtml(p.email || '—')}</td>
            <td class="actions"><button data-activate-passenger="${p._id}">Approve</button></td>
          </tr>`).join('')}
      </tbody></table>
      ${renderPagination('dashPending', dpPage, dpTotalPages, dpTotal)}
    </section>` : '';

  const { items: pagedTodayRides, page: trPage, totalPages: trTotalPages } = paginate(todayRides, 'todayRides');
  const todaySection = `
    <section class="panel">
      <div class="panel-head"><h2>Today's Rides</h2><span class="panel-count">${todayRides.length} scheduled</span></div>
      ${todayRides.length ? `<table><thead><tr><th>Line</th><th>Operator</th><th>Departure</th><th>Arrival</th></tr></thead><tbody>
        ${pagedTodayRides.map(r => `
          <tr>
            <td>${state.lines.find(l => l._id === r.lineId)?.name || shortId(r.lineId)}</td>
            <td>${state.operators.find(o => o._id === r.operatorId)?.name || shortId(r.operatorId)}</td>
            <td>${new Date(r.departureTime).toLocaleTimeString()}</td>
            <td>${r.arrivalTime ? new Date(r.arrivalTime).toLocaleTimeString() : '—'}</td>
          </tr>`).join('')}
      </tbody></table>${renderPagination('todayRides', trPage, trTotalPages, todayRides.length)}` : '<p class="empty" style="padding:12px 16px">No rides scheduled for today.</p>'}
    </section>`;

  const upcomingSection = upcomingRides.length ? `
    <section class="panel">
      <div class="panel-head"><h2>Upcoming Rides</h2><span class="panel-count">Next ${upcomingRides.length}</span></div>
      <table><thead><tr><th>Line</th><th>Operator</th><th>Departure</th></tr></thead><tbody>
        ${upcomingRides.map(r => `
          <tr>
            <td>${state.lines.find(l => l._id === r.lineId)?.name || shortId(r.lineId)}</td>
            <td>${state.operators.find(o => o._id === r.operatorId)?.name || shortId(r.operatorId)}</td>
            <td>${new Date(r.departureTime).toLocaleString()}</td>
          </tr>`).join('')}
      </tbody></table>
    </section>` : '';

  const importSection = `
    <section class="panel">
      <div class="panel-head"><h2>Import CSV</h2><span class="panel-count">Bulk data entry</span></div>
      <div class="import-grid">
        ${[
          { key: 'operators', label: 'Operators', cols: 'name, taxId, cityName, countyName' },
          { key: 'passengers', label: 'Passengers', cols: 'firstName, lastName, email, password (optional)' },
          { key: 'ticketTypes', label: 'Ticket Types', cols: 'name, currentPrice, validZone, durationMinutes, active' },
          { key: 'lines', label: 'Lines', cols: 'name, transportType, direction, operatorName, active' },
          { key: 'rides', label: 'Rides', cols: 'lineName, departureTime, arrivalTime (ISO)' }
        ].map(r => `
          <div class="import-card">
            <div class="import-card-title">${r.label}</div>
            <div class="import-card-cols">${r.cols}</div>
            <form data-import="${r.key}" class="import-form">
              <input type="file" name="csvFile" accept=".csv" required />
              <button type="submit">Import</button>
            </form>
            <p class="import-msg"></p>
          </div>`).join('')}
      </div>
    </section>`;

  const exportSection = `
    <section class="panel">
      <div class="panel-head"><h2>Export CSV</h2><span class="panel-count">Download data</span></div>
      <div class="export-btns">
        <button data-export="operators">Operators</button>
        <button data-export="lines">Lines</button>
        <button data-export="rides">Rides</button>
        <button data-export="passengers">Passengers</button>
        <button data-export="ticketTypes">Ticket Types</button>
      </div>
    </section>`;

  return cards + pendingSection + todaySection + upcomingSection + exportSection + importSection;
}

function renderMain() {
  const sections = {
    dashboard: renderDashboard(),
    operators: renderAdminOperators(),
    lines: renderAdminLines(),
    rides: renderAdminRides(),
    passengers: renderAdminPassengers(),
    tickets: renderAdminTickets(),
    stats: renderStats()
  };
  return sections[state.selected] || '';
}

// ── Passenger portal ──────────────────────────────────────────────────────────
function ticketStatus(ticket) {
  if (!ticket.firstActivatedAt) return 'Not activated';
  if (!ticket.ticketType.durationMinutes) return 'Used';
  const expiresAt = new Date(new Date(ticket.firstActivatedAt).getTime() + ticket.ticketType.durationMinutes * 60000);
  return expiresAt > new Date() ? 'Active' : 'Expired';
}

function renderPassengerProfile() {
  const p = state.myProfile;
  if (!p) return '<p class="empty" style="padding:16px">Loading profile...</p>';
  return `
    <section class="panel">
      <div class="panel-head"><h2>My Profile</h2></div>
      <form id="profileForm" class="resource-form">
        <div class="form-grid">
          <label>First name</label>
          <input type="text" name="firstName" value="${escapeHtml(p.firstName)}" required />
          <label>Last name</label>
          <input type="text" name="lastName" value="${escapeHtml(p.lastName)}" required />
          <label>Email</label>
          <input type="email" name="email" value="${escapeHtml(p.email)}" />
        </div>
        <p class="form-msg"></p>
        <div class="form-submit"><button type="submit">Save profile</button></div>
      </form>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Change Password</h2></div>
      <form id="passwordForm" class="resource-form">
        <div class="form-grid">
          <label>Current password</label>
          <input type="password" name="currentPassword" required />
          <label>New password</label>
          <input type="password" name="newPassword" minlength="6" required />
          <label>Confirm new</label>
          <input type="password" name="confirmPassword" minlength="6" required />
        </div>
        <p class="form-msg"></p>
        <div class="form-submit"><button type="submit">Change password</button></div>
      </form>
    </section>`;
}

function renderPassengerTickets() {
  const rideOptions = state.rides.map(r =>
    `<option value="${r._id}">${shortId(r._id)} — ${new Date(r.departureTime).toLocaleString()}</option>`
  ).join('');
  const ticketOptions = state.myTickets.map(t =>
    `<option value="${t._id}">${t.ticketType.name} (${shortId(t._id)})</option>`
  ).join('');
  return `
    <section class="panel">
      <div class="panel-head"><h2>My Tickets</h2><span class="panel-count">${state.myTickets.length} tickets</span></div>
      ${renderTable(state.myTickets, [
        { label: 'Type', value: t => t.ticketType.name },
        { label: 'Paid', value: t => `€${t.paidPrice}` },
        { label: 'Method', value: t => t.paymentMethod || '—' },
        { label: 'Status', value: t => ticketStatus(t) },
        { label: 'Activations', value: t => t.activations.length }
      ], 'myTicket')}
      <div class="panel-form-header"><h3>Purchase ticket</h3></div>
      ${state.ticketTypes.length ? `
      <form data-purchase class="resource-form">
        <div class="form-grid">
          <label>Ticket type</label>
          <select name="ticketTypeId" required>
            <option value="">Select type</option>
            ${state.ticketTypes.map(tt => `
              <option value="${tt._id}">
                ${tt.name} — €${tt.currentPrice.toFixed(2)}${tt.validZone ? ' · Zone ' + tt.validZone : ''}${tt.durationMinutes ? ' · ' + tt.durationMinutes + 'min' : ' · One-time'}
              </option>`).join('')}
          </select>
          <label>Payment</label>
          <select name="paymentMethod">
            <option value="card">Card</option>
            <option value="cash">Cash</option>
          </select>
        </div>
        <div class="form-submit"><button type="submit">Buy Ticket</button></div>
      </form>` : '<p class="empty" style="padding:12px 16px">No ticket types available.</p>'}
      ${state.myTickets.length && rideOptions ? `
        <div class="panel-form-header"><h3>Activate ticket</h3></div>
        <form data-activate class="resource-form" style="border-top:none;padding-top:0">
          <div class="form-grid">
            <label>Ticket</label>
            <select name="ticketId">${ticketOptions}</select>
            <label>Ride</label>
            <select name="rideId">${rideOptions}</select>
          </div>
          <div class="form-submit"><button type="submit">Activate</button></div>
        </form>` : ''}
    </section>`;
}

function renderTimetables() {
  if (!state.lines.length) return '<p class="empty" style="padding:16px">No active lines.</p>';
  return state.lines.map(line => {
    const lineRides = state.rides
      .filter(r => r.lineId === line._id)
      .sort((a, b) => new Date(a.departureTime) - new Date(b.departureTime))
      .slice(0, 5);
    const stationsHtml = [...line.stations]
      .sort((a, b) => a.order - b.order)
      .map(s => `<span class="station-tag">${s.name}</span>`)
      .join('<span class="station-arrow">→</span>');
    const ridesHtml = lineRides.length
      ? lineRides.map(r => `
          <div class="timetable-ride">
            <span>${new Date(r.departureTime).toLocaleString()}</span>
            ${r.arrivalTime ? `<span class="timetable-arrival">→ ${new Date(r.arrivalTime).toLocaleString()}</span>` : ''}
          </div>`).join('')
      : '<p class="empty" style="padding:10px 16px">No upcoming rides.</p>';
    return `
      <section class="panel">
        <div class="panel-head">
          <h2>${line.name}</h2>
          <span>${line.transportType}${line.direction ? ' · ' + line.direction : ''}</span>
        </div>
        <div class="timetable-stations">${stationsHtml}</div>
        <div class="timetable-rides">${ridesHtml}</div>
      </section>`;
  }).join('');
}

// ── Render ────────────────────────────────────────────────────────────────────
function render() {
  if (!state.token) { app.innerHTML = renderLogin(); return; }

  if (state.role === 'passenger') {
    const tabs = ['tickets', 'timetables', 'profile'];
    const content = state.passengerTab === 'tickets' ? renderPassengerTickets()
      : state.passengerTab === 'timetables' ? renderTimetables()
      : renderPassengerProfile();
    app.innerHTML = `
      <header>
        <div><h1>Promet</h1><p>Passenger Portal</p></div>
        <div style="display:flex;gap:8px"><button id="refresh">Refresh</button><button id="logout">Logout</button></div>
      </header>
      <nav>${tabs.map(t => `<button class="${state.passengerTab === t ? 'active' : ''}" data-passenger-tab="${t}">${t}</button>`).join('')}</nav>
      <main>${content}</main>
      <div id="toast"></div>${renderModal()}`;
    return;
  }

  const tabs = ['dashboard', 'operators', 'lines', 'rides', 'passengers', 'tickets', 'stats'];
  app.innerHTML = `
    <header>
      <div><h1>Promet Admin</h1><p>${API_BASE}</p></div>
      <div style="display:flex;gap:8px"><button id="refresh">Refresh</button><button id="logout">Logout</button></div>
    </header>
    <nav>${tabs.map(tab => `<button class="${state.selected === tab ? 'active' : ''}" data-tab="${tab}">${tab}</button>`).join('')}</nav>
    <main>${renderMain()}</main>
    <div id="toast"></div>${renderModal()}`;
}

// ── Toast + Refresh ───────────────────────────────────────────────────────────
function toast(message, type = 'ok') {
  const node = document.querySelector('#toast');
  if (node) { node.textContent = message; node.className = type; }
}

async function refresh() {
  try { await loadData(); render(); toast('Loaded'); }
  catch (error) { render(); toast(error.message, 'error'); }
}

// ── Events ────────────────────────────────────────────────────────────────────
app.addEventListener('click', async (event) => {
  const { target } = event;

  if (target.id === 'refresh') { await refresh(); return; }
  if (target.id === 'logout') { state.token = null; state.role = null; state.passengerId = null; sessionStorage.clear(); render(); return; }
  if (target.id === 'modalClose' || target.id === 'modalCancel') { state.editModal = null; render(); return; }
  if (target.id === 'modalOverlay') { state.editModal = null; render(); return; }

  if (target.dataset.switchLogin) { state.loginView = target.dataset.switchLogin; render(); return; }
  if (target.dataset.tab) { state.selected = target.dataset.tab; render(); return; }
  if (target.dataset.passengerTab) { state.passengerTab = target.dataset.passengerTab; render(); return; }

  // Create modal (generic)
  if (target.dataset.createModal) {
    state.editModal = { mode: 'create', resource: target.dataset.createModal, item: null };
    render(); return;
  }

  // Operator-specific buttons
  if (target.dataset.viewOperator) {
    const op = state.operators.find(o => o._id === target.dataset.viewOperator);
    if (op) { state.editModal = { mode: 'view', item: op }; render(); }
    return;
  }

  if (target.dataset.editOperator) {
    const op = state.operators.find(o => o._id === target.dataset.editOperator);
    if (op) { state.editModal = { mode: 'editInfo', item: op }; render(); }
    return;
  }

  if (target.dataset.addDriver) {
    state.editModal = { mode: 'addDriver', operatorId: target.dataset.addDriver }; render(); return;
  }

  if (target.dataset.addVehicle) {
    state.editModal = { mode: 'addVehicle', operatorId: target.dataset.addVehicle }; render(); return;
  }

  if (target.dataset.editDriver) {
    const op = state.operators.find(o => o._id === target.dataset.operatorId);
    const driver = op?.drivers.find(d => d._id === target.dataset.editDriver);
    if (driver) { state.editModal = { mode: 'editDriver', operatorId: op._id, item: driver }; render(); }
    return;
  }

  if (target.dataset.editVehicle) {
    const op = state.operators.find(o => o._id === target.dataset.operatorId);
    const vehicle = op?.vehicles.find(v => v._id === target.dataset.editVehicle);
    if (vehicle) { state.editModal = { mode: 'editVehicle', operatorId: op._id, item: vehicle }; render(); }
    return;
  }

  if (target.dataset.deleteDriver) {
    const op = state.operators.find(o => o._id === target.dataset.operatorId);
    const driver = op?.drivers.find(d => d._id === target.dataset.deleteDriver);
    if (!driver || !op) return;
    if (!window.confirm(`Remove driver "${driver.firstName} ${driver.lastName}"?`)) return;
    const body = buildOperatorBody(op, { drivers: op.drivers.filter(d => d._id !== driver._id) });
    try { await request(`/api/operators/${op._id}`, { method: 'PUT', body: JSON.stringify(body) }); await refresh(); }
    catch (error) { toast(error.message, 'error'); }
    return;
  }

  if (target.dataset.deleteVehicle) {
    const op = state.operators.find(o => o._id === target.dataset.operatorId);
    const vehicle = op?.vehicles.find(v => v._id === target.dataset.deleteVehicle);
    if (!vehicle || !op) return;
    if (!window.confirm(`Remove vehicle "${vehicle.registrationNumber}"?`)) return;
    const body = buildOperatorBody(op, { vehicles: op.vehicles.filter(v => v._id !== vehicle._id) });
    try { await request(`/api/operators/${op._id}`, { method: 'PUT', body: JSON.stringify(body) }); await refresh(); }
    catch (error) { toast(error.message, 'error'); }
    return;
  }

  if (target.id === 'lineFilterClear') { state.lineFilterOperatorId = ''; state.lineSearch = ''; state.pages.lines = 1; render(); return; }
  if (target.id === 'rideFilterClear') { state.rideFilterOperatorId = ''; state.rideFilterLineId = ''; state.rideDateFrom = ''; state.rideDateTo = ''; state.pages.rides = 1; render(); return; }
  if (target.id === 'rideUpcoming') { const now = new Date().toISOString().slice(0, 10); state.rideDateFrom = now; state.rideDateTo = ''; state.pages.rides = 1; render(); return; }

  if (target.dataset.export) { handleExport(target.dataset.export); return; }

  if (target.dataset.resetPassword) {
    const p = state.passengers.find(x => x._id === target.dataset.resetPassword);
    if (p) { state.editModal = { mode: 'resetPassword', item: p }; render(); }
    return;
  }

  if (target.dataset.pagePrev) {
    const r = target.dataset.pagePrev; state.pages[r] = Math.max(1, (state.pages[r] || 1) - 1);
    if (r === 'passengers') { loadPassengers().then(render); return; }
    if (r === 'dashPending') { loadDashPending().then(render); return; }
    render(); return;
  }
  if (target.dataset.pageNext) {
    const r = target.dataset.pageNext; state.pages[r] = (state.pages[r] || 1) + 1;
    if (r === 'passengers') { loadPassengers().then(render); return; }
    if (r === 'dashPending') { loadDashPending().then(render); return; }
    render(); return;
  }

  if (target.dataset.selectTicketsPassenger) {
    const id = target.dataset.selectTicketsPassenger;
    request(`/api/passengers/${id}`).then(passenger => {
      state.ticketsPassenger = passenger;
      state.ticketsResults = [];
      state.ticketsSearch = `${passenger.firstName} ${passenger.lastName}`;
      render();
    });
    return;
  }

  if (target.dataset.editTt) {
    const tt = state.ticketTypes.find(t => t._id === target.dataset.editTt);
    if (tt) { state.editModal = { mode: 'editTT', item: tt }; render(); }
    return;
  }

  if (target.dataset.deleteTt) {
    if (!window.confirm(`Delete ticket type "${target.dataset.ttName}"? This cannot be undone.`)) return;
    try { await request(`/api/ticket-types/${target.dataset.deleteTt}`, { method: 'DELETE' }); await refresh(); }
    catch (error) { toast(error.message, 'error'); }
    return;
  }

  if (target.dataset.activatePassenger) {
    try { await request(`/api/passengers/${target.dataset.activatePassenger}/activate`, { method: 'PATCH' }); await refresh(); toast('Passenger approved'); }
    catch (error) { toast(error.message, 'error'); }
    return;
  }

  // Dynamic row add/remove inside modal forms
  if (target.dataset.addRow === 'driver') { document.querySelector('#driversRows')?.insertAdjacentHTML('beforeend', renderDriverRow()); return; }
  if (target.dataset.addRow === 'vehicle') { document.querySelector('#vehiclesRows')?.insertAdjacentHTML('beforeend', renderVehicleRow()); return; }
  if (target.dataset.addRow === 'station') { document.querySelector('#stationsRows')?.insertAdjacentHTML('beforeend', renderStationRow()); return; }
  if ('removeRow' in target.dataset) { target.closest('.sublist-row')?.remove(); return; }

  // Generic edit (lines / rides / passengers)
  if (target.dataset.edit && !['embeddedTicket', 'myTicket'].includes(target.dataset.edit)) {
    const item = getCollection(target.dataset.edit).find(r => r._id === target.dataset.id);
    state.editModal = { mode: 'edit', resource: target.dataset.edit, item };
    render(); return;
  }

  // Delete with confirmation
  if (target.dataset.delete && !['embeddedTicket', 'myTicket'].includes(target.dataset.delete)) {
    const resource = target.dataset.delete;
    const id = target.dataset.id;
    const item = getCollection(resource).find(r => r._id === id);
    const label = item?.name || (item ? `${item.firstName} ${item.lastName}` : shortId(id));
    if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
    try { await request(`/api/${resource}/${id}`, { method: 'DELETE' }); await refresh(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

app.addEventListener('change', (event) => {
  if (event.target.id === 'lineOperatorFilter') {
    state.lineFilterOperatorId = event.target.value; state.pages.lines = 1; render(); return;
  }

  if (event.target.id === 'rideFilterOperator') {
    state.rideFilterOperatorId = event.target.value; state.pages.rides = 1;
    if (state.rideFilterLineId) {
      const line = state.lines.find(l => l._id === state.rideFilterLineId);
      if (!line || (state.rideFilterOperatorId && line.operatorId !== state.rideFilterOperatorId)) {
        state.rideFilterLineId = '';
      }
    }
    render(); return;
  }

  if (event.target.id === 'rideFilterLine') {
    state.rideFilterLineId = event.target.value; state.pages.rides = 1; render(); return;
  }

  if (event.target.id === 'rideDateFrom') { state.rideDateFrom = event.target.value; state.pages.rides = 1; render(); return; }
  if (event.target.id === 'rideDateTo') { state.rideDateTo = event.target.value; state.pages.rides = 1; render(); return; }

  if (event.target.id === 'rideLineSelect') {
    const line = state.lines.find(l => l._id === event.target.value);
    const op = line ? state.operators.find(o => o._id === line.operatorId) : null;

    const opInput = document.querySelector('#rideOperatorId');
    if (opInput) opInput.value = op?._id || '';

    const driverSel = document.querySelector('#rideDriverSelect');
    if (driverSel) driverSel.innerHTML = op?.drivers.map(d =>
      `<option value="${d._id}">${d.firstName} ${d.lastName} (${d.licenseNumber})</option>`
    ).join('') || '<option value="">No drivers</option>';

    const vehicleSel = document.querySelector('#rideVehicleSelect');
    if (vehicleSel) vehicleSel.innerHTML = op?.vehicles.map(v =>
      `<option value="${v._id}">${v.registrationNumber} · ${v.vehicleType || '—'} · cap ${v.capacity}</option>`
    ).join('') || '<option value="">No vehicles</option>';
  }
});

app.addEventListener('input', (event) => {
  if (event.target.id === 'dashPendingSearchInput') {
    state.dashPendingSearch = event.target.value.toLowerCase(); state.pages.dashPending = 1;
    loadDashPending().then(() => {
      render();
      const input = document.querySelector('#dashPendingSearchInput');
      if (input) { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); }
    });
    return;
  }
  if (event.target.id === 'passengerSearchInput') {
    state.passengerSearch = event.target.value.toLowerCase(); state.pages.passengers = 1;
    loadPassengers().then(() => {
      render();
      const input = document.querySelector('#passengerSearchInput');
      if (input) { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); }
    });
    return;
  }
  if (event.target.id === 'ticketsPassengerSearch') {
    const val = event.target.value;
    state.ticketsSearch = val;
    if (val.length >= 2) {
      request(`/api/passengers?search=${encodeURIComponent(val)}&limit=8`).then(res => {
        state.ticketsResults = res.data;
        render();
        const input = document.querySelector('#ticketsPassengerSearch');
        if (input) { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); }
      });
    } else {
      state.ticketsResults = [];
      render();
      const input = document.querySelector('#ticketsPassengerSearch');
      if (input) { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); }
    }
    return;
  }
  if (event.target.id === 'operatorSearchInput') {
    state.operatorSearch = event.target.value.toLowerCase(); state.pages.operators = 1;
    render();
    const input = document.querySelector('#operatorSearchInput');
    if (input) { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); }
  }

  if (event.target.id === 'lineSearchInput') {
    state.lineSearch = event.target.value.toLowerCase(); state.pages.lines = 1;
    render();
    const input = document.querySelector('#lineSearchInput');
    if (input) { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); }
  }
});

app.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (event.target.id === 'adminLoginForm') {
    const username = event.target.username.value.trim();
    const password = event.target.password.value;
    try {
      const data = await request('/api/auth/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      state.token = data.token; state.role = data.role;
      sessionStorage.setItem('token', data.token); sessionStorage.setItem('role', data.role);
      await refresh();
    } catch (err) { event.target.querySelector('.login-error').textContent = err.message; }
    return;
  }

  if (event.target.id === 'passengerLoginForm') {
    const email = event.target.email.value.trim();
    const password = event.target.password.value;
    try {
      const data = await request('/api/auth/passenger/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      state.token = data.token; state.role = data.role; state.passengerId = String(data.passengerId);
      sessionStorage.setItem('token', data.token); sessionStorage.setItem('role', data.role);
      sessionStorage.setItem('passengerId', String(data.passengerId));
      await refresh();
    } catch (err) { event.target.querySelector('.login-error').textContent = err.message; }
    return;
  }

  if (event.target.id === 'registerForm') {
    const { firstName, lastName, email, password } = Object.fromEntries(
      ['firstName', 'lastName', 'email', 'password'].map(n => [n, event.target[n].value.trim()])
    );
    try {
      await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ firstName, lastName, email, password }) });
      event.target.querySelector('.login-error').textContent = '';
      event.target.querySelector('.login-note').textContent = 'Registration successful! Wait for admin approval, then log in.';
      event.target.reset();
    } catch (err) { event.target.querySelector('.login-error').textContent = err.message; }
    return;
  }

  if (event.target.id === 'profileForm') {
    const msgEl = event.target.querySelector('.form-msg');
    try {
      const firstName = event.target.firstName.value.trim();
      const lastName = event.target.lastName.value.trim();
      const email = event.target.email.value.trim();
      state.myProfile = await request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify({ firstName, lastName, email }) });
      msgEl.textContent = 'Profile saved.'; msgEl.style.color = '#065f46';
    } catch (err) { msgEl.textContent = err.message; msgEl.style.color = '#b91c1c'; }
    return;
  }

  if (event.target.id === 'passwordForm') {
    const msgEl = event.target.querySelector('.form-msg');
    const currentPassword = event.target.currentPassword.value;
    const newPassword = event.target.newPassword.value;
    const confirmPassword = event.target.confirmPassword.value;
    if (newPassword !== confirmPassword) { msgEl.textContent = 'New passwords do not match.'; msgEl.style.color = '#b91c1c'; return; }
    try {
      await request('/api/auth/password', { method: 'PATCH', body: JSON.stringify({ currentPassword, newPassword }) });
      event.target.reset();
      msgEl.textContent = 'Password changed.'; msgEl.style.color = '#065f46';
    } catch (err) { msgEl.textContent = err.message; msgEl.style.color = '#b91c1c'; }
    return;
  }

  if (event.target.id === 'ticketTypeForm') {
    try {
      await request('/api/ticket-types', { method: 'POST', body: JSON.stringify(collectTicketTypeForm(event.target)) });
      event.target.reset();
      await refresh();
    } catch (error) { toast(error.message, 'error'); }
    return;
  }

  if (event.target.id === 'editForm') {
    const errEl = event.target.querySelector('.modal-error');
    const { mode, resource, item, operatorId } = state.editModal;
    try {
      // Reset passenger password
      if (mode === 'resetPassword') {
        const newPassword = event.target.querySelector('[name="newPassword"]').value;
        const confirm = event.target.querySelector('[name="confirmPassword"]').value;
        if (newPassword !== confirm) throw new Error('Passwords do not match.');
        await request(`/api/passengers/${item._id}/set-password`, { method: 'PATCH', body: JSON.stringify({ newPassword }) });
        state.editModal = null; toast('Password set'); render();
        return;
      }

      // Edit ticket type
      if (mode === 'editTT') {
        await request(`/api/ticket-types/${item._id}`, { method: 'PUT', body: JSON.stringify(collectTicketTypeForm(event.target)) });
        state.editModal = null; await refresh();
        return;
      }

      // Add driver to existing operator
      if (mode === 'addDriver') {
        const op = state.operators.find(o => o._id === operatorId);
        const newDriver = collectDriver(event.target);
        if (!newDriver.firstName || !newDriver.lastName || !newDriver.licenseNumber) throw new Error('First name, last name and license are required.');
        const body = buildOperatorBody(op, { drivers: [...op.drivers, newDriver] });
        await request(`/api/operators/${operatorId}`, { method: 'PUT', body: JSON.stringify(body) });
        state.editModal = null; await refresh(); toast('Driver added');
        return;
      }

      // Edit driver on existing operator
      if (mode === 'editDriver') {
        const op = state.operators.find(o => o._id === operatorId);
        const updatedDriver = collectDriver(event.target);
        if (!updatedDriver.firstName || !updatedDriver.lastName || !updatedDriver.licenseNumber) throw new Error('First name, last name and license are required.');
        const body = buildOperatorBody(op, { drivers: op.drivers.map(d => d._id === item._id ? { ...d, ...updatedDriver, _id: d._id } : d) });
        await request(`/api/operators/${operatorId}`, { method: 'PUT', body: JSON.stringify(body) });
        state.editModal = null; await refresh(); toast('Driver updated');
        return;
      }

      // Add vehicle to existing operator
      if (mode === 'addVehicle') {
        const op = state.operators.find(o => o._id === operatorId);
        const newVehicle = collectVehicle(event.target);
        if (!newVehicle.registrationNumber) throw new Error('Registration number is required.');
        const body = buildOperatorBody(op, { vehicles: [...op.vehicles, newVehicle] });
        await request(`/api/operators/${operatorId}`, { method: 'PUT', body: JSON.stringify(body) });
        state.editModal = null; await refresh(); toast('Vehicle added');
        return;
      }

      // Edit vehicle on existing operator
      if (mode === 'editVehicle') {
        const op = state.operators.find(o => o._id === operatorId);
        const updatedVehicle = collectVehicle(event.target);
        if (!updatedVehicle.registrationNumber) throw new Error('Registration number is required.');
        const body = buildOperatorBody(op, { vehicles: op.vehicles.map(v => v._id === item._id ? { ...v, ...updatedVehicle, _id: v._id } : v) });
        await request(`/api/operators/${operatorId}`, { method: 'PUT', body: JSON.stringify(body) });
        state.editModal = null; await refresh(); toast('Vehicle updated');
        return;
      }

      // Edit operator basic info
      if (mode === 'editInfo') {
        const info = collectOperatorInfo(event.target);
        const body = buildOperatorBody(item, { name: info.name, taxId: info.taxId, headquarters: info.headquarters });
        await request(`/api/operators/${item._id}`, { method: 'PUT', body: JSON.stringify(body) });
        state.editModal = null; await refresh();
        return;
      }

      // Create operator (full form)
      if (mode === 'create' && resource === 'operators') {
        const data = collectOperatorCreate(event.target);
        await request('/api/operators', { method: 'POST', body: JSON.stringify(data) });
        state.editModal = null; await refresh();
        return;
      }

      // Create / edit for lines, rides, passengers
      const data = collectFormData(resource, event.target);
      if (mode === 'create') {
        await request(`/api/${resource}`, { method: 'POST', body: JSON.stringify(data) });
      } else {
        await request(`/api/${resource}/${item._id}`, { method: 'PUT', body: JSON.stringify(stripMongoMeta(data)) });
      }
      state.editModal = null; await refresh();

    } catch (error) { if (errEl) errEl.textContent = error.message; }
    return;
  }

  // CSV import
  if (event.target.dataset.import) {
    const resource = event.target.dataset.import;
    const file = event.target.querySelector('[name="csvFile"]').files[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSV(text);
    if (!rows.length) { toast('No data rows in CSV', 'error'); return; }
    let ok = 0, fail = 0;
    const importMap = {
      operators: row => ({
        name: row.name, taxId: row.taxId,
        headquarters: { cityName: row.city || '', countyName: row.county || '' },
        drivers: [], vehicles: []
      }),
      lines: row => ({
        name: row.name, transportType: row.transportType, direction: row.direction,
        active: row.active !== 'false', operatorId: row.operatorId, stations: []
      }),
      rides: row => ({
        lineId: row.lineId, operatorId: row.operatorId,
        departureTime: row.departureTime, arrivalTime: row.arrivalTime,
        assignedDriverId: row.assignedDriverId, assignedVehicleId: row.assignedVehicleId
      }),
      passengers: row => ({
        firstName: row.firstName, lastName: row.lastName,
        email: row.email, status: row.status || 'pending'
      }),
      ticketTypes: row => ({
        name: row.name, currentPrice: Number(row.currentPrice),
        validZone: row.validZone ? Number(row.validZone) : null,
        durationMinutes: row.durationMinutes ? Number(row.durationMinutes) : null,
        active: row.active !== 'false'
      })
    };
    const mapper = importMap[resource];
    if (!mapper) { toast('Unknown resource', 'error'); return; }
    const apiKey = resource === 'ticketTypes' ? 'ticket-types' : resource;
    for (const row of rows) {
      try {
        await request(`/api/${apiKey}`, { method: 'POST', body: JSON.stringify(mapper(row)) });
        ok++;
      } catch { fail++; }
    }
    event.target.reset();
    await refresh();
    toast(`Imported ${ok}${fail ? `, ${fail} failed` : ''}`);
    return;
  }

  // Passenger portal forms
  try {
    if (event.target.dataset.purchase !== undefined) {
      const f = event.target;
      const g = name => f.querySelector(`[name="${name}"]`)?.value?.trim();
      await request('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({
          ticketTypeId: g('ticketTypeId'),
          paymentMethod: g('paymentMethod') || null
        })
      });
      event.target.reset();
    }

    if (event.target.dataset.activate !== undefined) {
      await request(`/api/tickets/${event.target.ticketId.value}/activate`, {
        method: 'POST',
        body: JSON.stringify({ rideId: event.target.rideId.value })
      });
    }

    await refresh();
  } catch (error) { toast(error.message, 'error'); }
});

// ── Init ──────────────────────────────────────────────────────────────────────
if (state.token) { refresh(); } else { render(); }
