let allOrders = [];
let allServices = [];
let currentFilter = 'all';
let alertTimerId = null;

function notifyAdmin(message, type) {
  if (typeof showToast === 'function') {
    showToast(message, type);
  }
}

function showAlert(message, isError = false) {
  const box = document.getElementById('alertBox');
  if (!box) return;
  clearTimeout(alertTimerId);
  box.textContent = message;
  box.className = 'alert ' + (isError ? 'alert-danger' : 'alert-success');
  box.style.display = 'block';
  alertTimerId = setTimeout(() => {
    box.style.display = 'none';
  }, 4500);
}

function toggleForm(forceState) {
  const panel = document.getElementById('createFormPanel');
  if (!panel) return;
  if (typeof forceState === 'boolean') {
    panel.style.display = forceState ? 'block' : 'none';
    return;
  }
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function renderTableLoading() {
  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 9;
  td.className = 'table-state-cell';

  const wrap = document.createElement('div');
  wrap.className = 'table-loader-wrap';

  const spinner = document.createElement('progress');
  spinner.className = 'loading-spinner loading-spinner-dark';
  spinner.setAttribute('aria-label', 'Загрузка заявок');

  const label = document.createElement('span');
  label.textContent = 'Загрузка данных с сервера...';

  wrap.append(spinner, label);
  td.appendChild(wrap);
  tr.appendChild(td);
  tbody.replaceChildren(tr);
}

function renderTableError(message) {
  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 9;
  td.className = 'table-state-cell';
  td.style.color = '#fca5a5';

  const text = document.createElement('p');
  text.style.marginBottom = '12px';
  text.textContent = `Ошибка загрузки: ${message}`;

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'btn btn-primary';
  retryBtn.textContent = 'Повторить попытку';
  retryBtn.addEventListener('click', loadData);

  td.append(text, retryBtn);
  tr.appendChild(td);
  tbody.replaceChildren(tr);
}

async function loadData() {
  renderTableLoading();
  try {
    const [orders, services] = await Promise.all([
      fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/orders`),
      fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/services`)
    ]);

    allOrders = Array.isArray(orders) ? orders : [];
    allServices = Array.isArray(services) ? services : [];

    updateServicesDropdown();
    updateStats();
    renderTable();
  } catch (err) {
    renderTableError(err.message);
    showAlert(`Не удалось загрузить данные с сервера: ${err.message}`, true);
    notifyAdmin(`Ошибка загрузки данных: ${err.message}`, 'error');
  }
}

function updateServicesDropdown() {
  const select = document.getElementById('newService');
  if (!select) return;
  const previousValue = select.value;

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Выберите услугу';

  const options = allServices.map((s) => {
    const opt = document.createElement('option');
    opt.value = String(Number(s.id));
    const priceStr = Number(s.price || 0).toLocaleString('ru-RU');
    opt.textContent = `${s.name} (${priceStr} ₸)`;
    return opt;
  });

  select.replaceChildren(placeholder, ...options);
  if (previousValue) {
    select.value = previousValue;
  }
}

function updateStats() {
  document.getElementById('statTotal').textContent = allOrders.length;
  document.getElementById('statNew').textContent = allOrders.filter((o) => o.status === 'новая').length;
  document.getElementById('statInWork').textContent = allOrders.filter((o) => o.status === 'в работе').length;
  document.getElementById('statDone').textContent = allOrders.filter((o) => o.status === 'завершена').length;
}

function setFilter(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderTable();
}

function renderTable() {
  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;

  const filtered = currentFilter === 'all'
    ? allOrders
    : allOrders.filter((o) => o.status === currentFilter);

  if (filtered.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 9;
    td.className = 'table-state-cell';
    td.textContent = 'Заявок с выбранным статусом не найдено.';
    tr.appendChild(td);
    tbody.replaceChildren(tr);
    return;
  }

  const statuses = ['новая', 'в работе', 'завершена', 'отменена'];
  const rows = filtered.map((order) => {
    const orderId = Number(order.id);
    const tr = document.createElement('tr');

    const tdId = document.createElement('td');
    const strongId = document.createElement('strong');
    strongId.textContent = `#${orderId}`;
    tdId.appendChild(strongId);

    const tdDate = document.createElement('td');
    tdDate.style.color = 'var(--text-muted)';
    tdDate.style.fontSize = '13px';
    tdDate.textContent = escapeHtml(order.created_at);

    const tdClient = document.createElement('td');
    const strongClient = document.createElement('strong');
    strongClient.textContent = escapeHtml(order.client_name);
    tdClient.appendChild(strongClient);

    const tdPhone = document.createElement('td');
    tdPhone.textContent = escapeHtml(order.phone);

    const tdCar = document.createElement('td');
    tdCar.textContent = escapeHtml(order.car_model);

    const tdService = document.createElement('td');
    tdService.textContent = escapeHtml(order.service_name);

    const tdPrice = document.createElement('td');
    const strongPrice = document.createElement('strong');
    strongPrice.textContent = `${Number(order.service_price || 0).toLocaleString('ru-RU')} ₸`;
    tdPrice.appendChild(strongPrice);

    const tdStatus = document.createElement('td');
    const select = document.createElement('select');
    select.className = 'status-select';
    select.setAttribute('aria-label', `Статус заявки #${orderId}`);
    for (const s of statuses) {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      if (order.status === s) opt.selected = true;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => changeStatus(orderId, select.value));
    tdStatus.appendChild(select);

    const tdAction = document.createElement('td');
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.style.padding = '6px 10px';
    delBtn.style.fontSize = '12px';
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', () => removeOrder(orderId));
    tdAction.appendChild(delBtn);

    tr.append(tdId, tdDate, tdClient, tdPhone, tdCar, tdService, tdPrice, tdStatus, tdAction);
    return tr;
  });

  tbody.replaceChildren(...rows);
}

async function handleCreateOrder(e) {
  e.preventDefault();
  const clientNameEl = document.getElementById('newClientName');
  const phoneEl = document.getElementById('newPhone');
  const carEl = document.getElementById('newCar');
  const serviceEl = document.getElementById('newService');
  const submitBtn = document.getElementById('createSubmitBtn');

  const client_name = clientNameEl ? clientNameEl.value.trim() : '';
  const phone = phoneEl ? phoneEl.value.trim() : '';
  const car_model = carEl ? carEl.value.trim() : '';
  const service_id = serviceEl ? serviceEl.value : '';

  if (client_name.length < 2) {
    showAlert('Укажите корректное ФИО клиента (не менее 2 символов)', true);
    if (clientNameEl) clientNameEl.focus();
    return;
  }

  if (phone.replace(/\D/g, '').length !== 11) {
    showAlert('Введите полный номер телефона (+7 XXX XXX-XX-XX)', true);
    if (phoneEl) phoneEl.focus();
    return;
  }

  if (car_model.length < 2) {
    showAlert('Укажите марку и модель автомобиля', true);
    if (carEl) carEl.focus();
    return;
  }

  if (!service_id) {
    showAlert('Выберите услугу из списка', true);
    if (serviceEl) serviceEl.focus();
    return;
  }

  const originalNodes = submitBtn ? Array.from(submitBtn.childNodes) : [];
  if (submitBtn) {
    submitBtn.disabled = true;
    const spinner = document.createElement('progress');
    spinner.className = 'loading-spinner loading-spinner-sm';
    spinner.setAttribute('aria-label', 'Сохранение заявки');
    submitBtn.replaceChildren(spinner, document.createTextNode('Сохранение...'));
  }

  try {
    const created = await fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name, phone, car_model, service_id })
    });

    const msg = `Заявка #${created.id} успешно добавлена в базу данных!`;
    showAlert(msg);
    notifyAdmin(msg, 'success');
    const form = document.getElementById('newOrderForm');
    if (form) form.reset();
    toggleForm(false);
    await loadData();
  } catch (err) {
    showAlert(err.message, true);
    notifyAdmin(err.message, 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.replaceChildren(...originalNodes);
    }
  }
}

async function changeStatus(id, newStatus) {
  try {
    await fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/orders/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });

    const msg = `Статус заявки #${id} успешно изменен на «${newStatus}»`;
    showAlert(msg);
    notifyAdmin(msg, 'success');
    await loadData();
  } catch (err) {
    showAlert(err.message, true);
    notifyAdmin(`Ошибка обновления статуса: ${err.message}`, 'error');
    await loadData();
  }
}

async function removeOrder(id) {
  if (!confirm(`Вы действительно хотите удалить заявку #${id}?`)) {
    return;
  }

  try {
    await fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/orders/${id}`, {
      method: 'DELETE'
    });

    const msg = `Заявка #${id} успешно удалена из базы данных`;
    showAlert(msg);
    notifyAdmin(msg, 'success');
    await loadData();
  } catch (err) {
    showAlert(err.message, true);
    notifyAdmin(`Ошибка удаления: ${err.message}`, 'error');
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str);
}

document.addEventListener('DOMContentLoaded', () => {
  const newPhoneInput = document.getElementById('newPhone');
  if (typeof attachPhoneMask === 'function') {
    attachPhoneMask(newPhoneInput);
  }

  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', loadData);
  }

  const toggleCreateBtn = document.getElementById('toggleCreateBtn');
  if (toggleCreateBtn) {
    toggleCreateBtn.addEventListener('click', () => toggleForm());
  }

  const cancelCreateBtn = document.getElementById('cancelCreateBtn');
  if (cancelCreateBtn) {
    cancelCreateBtn.addEventListener('click', () => toggleForm(false));
  }

  const newOrderForm = document.getElementById('newOrderForm');
  if (newOrderForm) {
    newOrderForm.addEventListener('submit', handleCreateOrder);
  }

  const filtersContainer = document.getElementById('statusFilters');
  if (filtersContainer) {
    filtersContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      setFilter(btn.getAttribute('data-filter'), btn);
    });
  }

  loadData();
});
