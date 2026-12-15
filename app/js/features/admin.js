// Static Netlify City Admin demo. The PIN is intentionally hardcoded for demos.
const DEMO_ADMIN_PIN = '9999';
const ADMIN_SESSION_KEY = 'wl_admin_logged';
const root = document.getElementById('admin-app');

let loggedIn = sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
let tab = 'overview';

const tabs = [
  ['overview', 'Overview'],
  ['suppliers', 'Suppliers'],
  ['crates', 'Crates'],
  ['staff', 'Staff'],
  ['stations', 'Stations'],
  ['payouts', 'Payouts'],
  ['rates', 'Rates'],
  ['carbon', 'Carbon Credits'],
  ['logs', 'System Log'],
  ['settings', 'Settings'],
];

function table(headers, rows) {
  return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function adminFmtDateTime(value) {
  return value ? new Date(String(value).replace(' ', 'T')).toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
}

function loginHtml() {
  return `<section class="card admin-login">
    <img src="${APP_ROOT}assets/images/logo.png" alt="WasteLedger PH" width="84" height="84" class="logo">
    <h1 class="center">City Admin</h1>
    <p class="sub center">Sign in to manage the static demo.</p>
    <div id="admin-error"></div>
    <form id="admin-login-form">
      <label class="field">Admin PIN<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required autofocus></label>
      <button class="btn compact" type="submit">Sign in</button>
    </form>
    <p class="sub small center">Demo PIN: ${DEMO_ADMIN_PIN}</p>
    <p class="center"><a href="${APP_ROOT}index.html">Back to launcher</a></p>
  </section>`;
}

function overviewHtml(db) {
  const activeSuppliers = db.suppliers.filter((s) => s.status === 'active').length;
  const pendingSuppliers = db.suppliers.filter((s) => s.status === 'pending').length;
  const activeCrates = db.crates.filter((c) => c.status === 'active').length;
  const activeStaff = db.staff.length;
  const activeStations = db.stations.length;
  const pendingPayouts = db.payouts.filter((p) => p.status === 'pending').length;
  const issued = db.carbon_credits.filter((c) => c.status === 'issued');
  const retired = db.carbon_credits.filter((c) => c.status === 'retired');
  const issuedTonnes = issued.reduce((sum, c) => sum + Number(c.tonnes_co2e), 0);
  const retiredTonnes = retired.reduce((sum, c) => sum + Number(c.tonnes_co2e), 0);
  const stat = (label, value) => `<div class="admin-stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  const recent = [...db.audit_log].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 6);
  const credits = [...db.carbon_credits].sort((a, b) => b.id - a.id);

  return `<section class="admin-grid">
    ${stat('Active suppliers', activeSuppliers)}
    ${stat('Pending applications', pendingSuppliers)}
    ${stat('Active crates', activeCrates)}
    ${stat('Active staff', activeStaff)}
    ${stat('Active stations', activeStations)}
    ${stat('Pending payouts', pendingPayouts)}
    ${stat('Carbon credits issued (t CO2e)', issuedTonnes.toFixed(4))}
    ${stat('Carbon credits retired (t CO2e)', retiredTonnes.toFixed(4))}
  </section>
  <section class="card">
    <h2>Recent system activity</h2>
    <p class="sub small">Every sign-in and demo change is recorded in this browser copy.</p>
    ${recent.length ? table(['Time', 'Actor', 'Action', 'Detail'], recent.map((r) => [esc(adminFmtDateTime(r.created_at)), esc(r.actor), esc(r.action), esc(r.detail || '—')])) : '<p class="admin-empty">No activity yet.</p>'}
  </section>
  <section class="card">
    <h2>Carbon credit batches</h2>
    <p class="sub small">Only accepted, facility-confirmed loads from additional suppliers are counted.</p>
    ${credits.length ? table(['Credit', 'Period', 'Basis', 't CO2e', 'Status'], credits.map((c) => [esc(c.credit_no), `${esc(c.period_start)} to ${esc(c.period_end)}`, `${Number(c.basis_kg).toFixed(1)} kg`, Number(c.tonnes_co2e).toFixed(4), esc(c.status)])) : '<p class="admin-empty">No carbon credit batches yet.</p>'}
  </section>`;
}

function listHtml(db, name) {
  if (name === 'suppliers') return table(['ID', 'Name', 'Type', 'Status', 'Mobile'], db.suppliers.map((s) => [esc(s.id), esc(s.name), esc(s.type), esc(s.status), esc(s.mobile)]));
  if (name === 'crates') return table(['Code', 'Supplier', 'Tare', 'Capacity', 'Status'], db.crates.map((c) => [esc(c.code), esc(c.supplier_id || 'Unassigned'), `${c.tare_kg} kg`, `${c.capacity_kg} kg`, esc(c.status)]));
  if (name === 'staff') return table(['Name', 'Station', 'Status'], db.staff.map((s) => [esc(s.name), esc(db.stations.find((st) => st.id === s.station_id)?.name || '—'), 'active']));
  if (name === 'stations') return table(['Station', 'Status'], db.stations.map((s) => [esc(s.name), 'active']));
  if (name === 'payouts') return table(['Reference', 'Supplier', 'Amount', 'Status'], db.payouts.map((p) => [esc(p.ref), esc(p.supplier_id), `P${Number(p.amount).toFixed(2)}`, esc(p.status)]));
  if (name === 'rates') return table(['Effective from', 'Clean / kg', 'Minor / kg', 'Changed by'], db.rates.map((r) => [esc(r.effective_at), `P${Number(r.clean).toFixed(2)}`, r.minor === null ? '[TBD]' : `P${Number(r.minor).toFixed(2)}`, esc(r.changed_by)]));
  if (name === 'carbon') return table(['Credit', 'Period', 'Basis', 't CO2e', 'Status'], db.carbon_credits.map((c) => [esc(c.credit_no), `${esc(c.period_start)} to ${esc(c.period_end)}`, `${Number(c.basis_kg).toFixed(1)} kg`, Number(c.tonnes_co2e).toFixed(4), esc(c.status)]));
  if (name === 'logs') return table(['Time', 'Actor', 'Action', 'Detail'], [...db.audit_log].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map((r) => [esc(adminFmtDateTime(r.created_at)), esc(r.actor), esc(r.action), esc(r.detail || '—')]));
  if (name === 'settings') return table(['Key', 'Value'], Object.entries(db.settings).map(([key, value]) => [esc(key), esc(value)]));
  return '';
}

function render() {
  if (!loggedIn) {
    root.innerHTML = loginHtml();
    return;
  }
  const db = loadDb();
  const title = tabs.find((t) => t[0] === tab)?.[1] || 'Overview';
  root.innerHTML = `<div class="admin-shell">
    <header class="admin-toolbar"><div class="row"><img src="${APP_ROOT}assets/images/logo.png" alt=""><div><h1>WasteLedger City Admin</h1><p class="sub">City Admin · static demo</p></div></div><div class="admin-actions"><a class="chip" href="${APP_ROOT}index.html">Launcher</a><button class="chip" id="admin-signout">Sign out</button></div></header>
    <nav class="admin-tabs" aria-label="Admin sections">${tabs.map(([key, label]) => `<button class="admin-tab" data-tab="${key}" ${tab === key ? 'aria-current="page"' : ''}>${esc(label)}</button>`).join('')}</nav>
    ${tab === 'overview' ? overviewHtml(db) : `<section class="card"><h2>${esc(title)}</h2>${listHtml(db, tab)}</section>`}
  </div>`;
}

root.addEventListener('submit', (event) => {
  if (event.target.id !== 'admin-login-form') return;
  event.preventDefault();
  const pin = new FormData(event.target).get('pin');
  if (String(pin) !== DEMO_ADMIN_PIN) {
    document.getElementById('admin-error').innerHTML = '<p class="error">Wrong PIN.</p>';
    return;
  }
  sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  loggedIn = true;
  render();
});

root.addEventListener('click', (event) => {
  const tabButton = event.target.closest('[data-tab]');
  if (tabButton) {
    tab = tabButton.dataset.tab;
    render();
  }
  if (event.target.closest('#admin-signout')) {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    loggedIn = false;
    render();
  }
});

render();
