function createServiceIcon(code) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '24');
  svg.setAttribute('height', '24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');

  if (code === 'diagnostics') {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', '2');
    rect.setAttribute('y', '3');
    rect.setAttribute('width', '20');
    rect.setAttribute('height', '14');
    rect.setAttribute('rx', '2');
    rect.setAttribute('ry', '2');
    const l1 = document.createElementNS(ns, 'line');
    l1.setAttribute('x1', '8');
    l1.setAttribute('y1', '21');
    l1.setAttribute('x2', '16');
    l1.setAttribute('y2', '21');
    const l2 = document.createElementNS(ns, 'line');
    l2.setAttribute('x1', '12');
    l2.setAttribute('y1', '17');
    l2.setAttribute('x2', '12');
    l2.setAttribute('y2', '21');
    const poly = document.createElementNS(ns, 'polyline');
    poly.setAttribute('points', '7 10 10 13 17 8');
    svg.append(rect, l1, l2, poly);
    return svg;
  }

  if (code === 'chassis') {
    const c1 = document.createElementNS(ns, 'circle');
    c1.setAttribute('cx', '7');
    c1.setAttribute('cy', '17');
    c1.setAttribute('r', '3');
    const c2 = document.createElementNS(ns, 'circle');
    c2.setAttribute('cx', '17');
    c2.setAttribute('cy', '17');
    c2.setAttribute('r', '3');
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M5 17h4m6 0h4');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M7 14l3-6h4l3 6');
    const p3 = document.createElementNS(ns, 'path');
    p3.setAttribute('d', 'M9 8h6');
    svg.append(c1, c2, p1, p2, p3);
    return svg;
  }

  const p1 = document.createElementNS(ns, 'path');
  p1.setAttribute('d', 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z');
  const p2 = document.createElementNS(ns, 'path');
  p2.setAttribute('d', 'M12 5v14');
  svg.append(p1, p2);
  return svg;
}

function buildServiceCard(service, index) {
  const article = document.createElement('article');
  article.className = 'service-card';

  const header = document.createElement('div');
  header.className = 'card-header';

  const iconBox = document.createElement('div');
  iconBox.className = 'card-icon';
  iconBox.appendChild(createServiceIcon(service.code));

  const numberSpan = document.createElement('span');
  numberSpan.className = 'card-number';
  numberSpan.textContent = String(index + 1).padStart(2, '0');

  header.append(iconBox, numberSpan);

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = service.name || '';

  const desc = document.createElement('p');
  desc.className = 'card-desc';
  desc.textContent =
    service.description ||
    `Категория: ${service.category || 'Сервис'} • Ориентировочное время: ${service.duration_min || 30} мин.`;

  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const priceTag = document.createElement('span');
  priceTag.className = 'price-tag';
  const numericPrice = Number(service.price || 0);
  priceTag.textContent = `от ${numericPrice.toLocaleString('ru-RU')} ₸`;

  const actionLink = document.createElement('a');
  actionLink.href = '#order';
  actionLink.className = 'card-action';
  actionLink.setAttribute('data-service-select', service.code || '');
  actionLink.textContent = 'Выбрать →';

  footer.append(priceTag, actionLink);
  article.append(header, title, desc, footer);
  return article;
}

function createServicesLoader() {
  const box = document.createElement('div');
  box.className = 'loader-box';

  const spinner = document.createElement('progress');
  spinner.className = 'loading-spinner';
  spinner.setAttribute('aria-label', 'Загрузка каталога услуг');

  const text = document.createElement('p');
  text.className = 'loader-text';
  text.textContent = 'Загрузка каталога услуг с сервера...';

  box.append(spinner, text);
  return box;
}

document.addEventListener('DOMContentLoaded', () => {
  const burgerBtn = document.getElementById('burgerBtn');
  const closeBtn = document.getElementById('closeBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const menuOverlay = document.getElementById('menuOverlay');
  const mobileNavLinks = document.querySelectorAll('.mobile-nav-link, .mobile-order-btn');

  function openMobileMenu() {
    if (!mobileMenu || !menuOverlay) return;
    mobileMenu.classList.add('active');
    menuOverlay.classList.add('active');
    if (burgerBtn) burgerBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileMenu() {
    if (!mobileMenu || !menuOverlay) return;
    mobileMenu.classList.remove('active');
    menuOverlay.classList.remove('active');
    if (burgerBtn) burgerBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  if (burgerBtn) {
    burgerBtn.addEventListener('click', openMobileMenu);
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', closeMobileMenu);
  }

  if (menuOverlay) {
    menuOverlay.addEventListener('click', closeMobileMenu);
  }

  mobileNavLinks.forEach((link) => {
    link.addEventListener('click', closeMobileMenu);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu && mobileMenu.classList.contains('active')) {
      closeMobileMenu();
    }
  });

  const servicesGrid = document.getElementById('servicesGrid');
  const orderForm = document.getElementById('orderForm');
  const userNameInput = document.getElementById('userName');
  const userPhoneInput = document.getElementById('userPhone');
  const userCarInput = document.getElementById('userCar');
  const userServiceSelect = document.getElementById('userService');

  const nameError = document.getElementById('nameError');
  const phoneError = document.getElementById('phoneError');
  const carError = document.getElementById('carError');
  const serviceError = document.getElementById('serviceError');
  const formAlert = document.getElementById('formAlert');

  function showFieldError(inputElement, errorElement, message) {
    if (inputElement) {
      inputElement.classList.add('input-error');
      inputElement.setAttribute('aria-invalid', 'true');
    }
    if (errorElement) {
      errorElement.textContent = message;
      errorElement.classList.add('visible');
    }
  }

  function clearFieldError(inputElement, errorElement) {
    if (inputElement) {
      inputElement.classList.remove('input-error');
      inputElement.removeAttribute('aria-invalid');
    }
    if (errorElement) {
      errorElement.textContent = '';
      errorElement.classList.remove('visible');
    }
  }

  function notify(message, type) {
    if (typeof showToast === 'function') {
      showToast(message, type);
    }
  }

  async function loadServices() {
    if (servicesGrid) {
      servicesGrid.replaceChildren(createServicesLoader());
    }
    if (userServiceSelect) {
      const loadingOpt = document.createElement('option');
      loadingOpt.value = '';
      loadingOpt.textContent = 'Загрузка услуг...';
      userServiceSelect.replaceChildren(loadingOpt);
      userServiceSelect.disabled = true;
    }

    try {
      const services = await fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/services`);

      if (servicesGrid) {
        if (Array.isArray(services) && services.length > 0) {
          const cards = services.map((service, idx) => buildServiceCard(service, idx));
          servicesGrid.replaceChildren(...cards);
        } else {
          const emptyBox = document.createElement('div');
          emptyBox.className = 'loader-box';
          const emptyText = document.createElement('p');
          emptyText.className = 'loader-text';
          emptyText.textContent = 'Каталог услуг временно пуст.';
          emptyBox.appendChild(emptyText);
          servicesGrid.replaceChildren(emptyBox);
        }
      }

      if (userServiceSelect) {
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Выберите услугу';
        const options = (Array.isArray(services) ? services : []).map((service) => {
          const opt = document.createElement('option');
          opt.value = service.code || '';
          opt.textContent = `${service.name} (${Number(service.price || 0).toLocaleString('ru-RU')} ₸)`;
          return opt;
        });
        userServiceSelect.replaceChildren(placeholder, ...options);
        userServiceSelect.disabled = false;
      }
    } catch (err) {
      if (servicesGrid) {
        const errBox = document.createElement('div');
        errBox.className = 'services-error-box';

        const errTitle = document.createElement('p');
        errTitle.textContent = `Не удалось загрузить услуги: ${err.message}`;

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'btn btn-primary';
        retryBtn.textContent = 'Повторить попытку';
        retryBtn.addEventListener('click', loadServices);

        errBox.append(errTitle, retryBtn);
        servicesGrid.replaceChildren(errBox);
      }

      if (userServiceSelect) {
        const errOpt = document.createElement('option');
        errOpt.value = '';
        errOpt.textContent = 'Ошибка загрузки услуг';
        userServiceSelect.replaceChildren(errOpt);
        userServiceSelect.disabled = true;
      }

      notify(`Ошибка загрузки каталога: ${err.message}`, 'error');
    }
  }

  if (servicesGrid) {
    servicesGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-service-select]');
      if (!btn || !userServiceSelect) return;
      const serviceVal = btn.getAttribute('data-service-select');
      if (serviceVal && !userServiceSelect.disabled) {
        userServiceSelect.value = serviceVal;
        clearFieldError(userServiceSelect, serviceError);
      }
    });
  }

  if (userNameInput) {
    userNameInput.addEventListener('input', () => {
      clearFieldError(userNameInput, nameError);
    });
  }

  if (userPhoneInput && typeof attachPhoneMask === 'function') {
    attachPhoneMask(userPhoneInput, () => {
      clearFieldError(userPhoneInput, phoneError);
    });
  }

  if (userCarInput) {
    userCarInput.addEventListener('input', () => {
      clearFieldError(userCarInput, carError);
    });
  }

  if (userServiceSelect) {
    userServiceSelect.addEventListener('change', () => {
      clearFieldError(userServiceSelect, serviceError);
    });
  }

  if (orderForm) {
    orderForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      if (formAlert) {
        formAlert.style.display = 'none';
        formAlert.className = 'form-alert';
        formAlert.textContent = '';
      }

      let firstInvalid = null;

      const nameVal = userNameInput ? userNameInput.value.trim() : '';
      if (nameVal.length < 2) {
        showFieldError(
          userNameInput,
          nameError,
          'Пожалуйста, введите корректное имя (не менее 2 символов)'
        );
        firstInvalid = firstInvalid || userNameInput;
      } else {
        clearFieldError(userNameInput, nameError);
      }

      const phoneDigits = userPhoneInput ? userPhoneInput.value.replace(/\D/g, '') : '';
      if (phoneDigits.length !== 11) {
        showFieldError(
          userPhoneInput,
          phoneError,
          'Введите полный номер телефона (+7 XXX XXX-XX-XX)'
        );
        firstInvalid = firstInvalid || userPhoneInput;
      } else {
        clearFieldError(userPhoneInput, phoneError);
      }

      const carVal = userCarInput ? userCarInput.value.trim() : '';
      if (carVal.length < 2) {
        showFieldError(
          userCarInput,
          carError,
          'Укажите марку и модель вашего автомобиля'
        );
        firstInvalid = firstInvalid || userCarInput;
      } else {
        clearFieldError(userCarInput, carError);
      }

      const serviceCodeVal = userServiceSelect ? userServiceSelect.value : '';
      if (!serviceCodeVal) {
        showFieldError(
          userServiceSelect,
          serviceError,
          'Пожалуйста, выберите услугу из списка'
        );
        firstInvalid = firstInvalid || userServiceSelect;
      } else {
        clearFieldError(userServiceSelect, serviceError);
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const submitBtn = orderForm.querySelector('.btn-submit');
      const originalNodes = submitBtn ? Array.from(submitBtn.childNodes) : [];
      if (submitBtn) {
        submitBtn.disabled = true;
        const btnSpinner = document.createElement('progress');
        btnSpinner.className = 'loading-spinner loading-spinner-sm';
        btnSpinner.setAttribute('aria-label', 'Отправка заявки');
        submitBtn.replaceChildren(btnSpinner, document.createTextNode('Отправка на сервер...'));
      }

      const payload = {
        client_name: nameVal,
        phone: userPhoneInput.value.trim(),
        car_model: carVal,
        service_code: serviceCodeVal
      };

      try {
        const createdOrder = await fetchJsonWithTimeout(`${AUTOEXPERT_API_BASE}/api/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        const successMessage = `Спасибо, ${createdOrder.client_name}! Ваша заявка №${createdOrder.id} успешно зарегистрирована в базе данных автосервиса.`;
        if (formAlert) {
          formAlert.className = 'form-alert success';
          formAlert.textContent = successMessage;
          formAlert.style.display = 'block';
          formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        notify(`Заявка №${createdOrder.id} успешно отправлена!`, 'success');
        orderForm.reset();
      } catch (err) {
        if (formAlert) {
          formAlert.className = 'form-alert error';
          formAlert.textContent = `Сбой отправки заявки: ${err.message}`;
          formAlert.style.display = 'block';
          formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        notify(`Ошибка сети или сервера: ${err.message}`, 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.replaceChildren(...originalNodes);
        }
      }
    });
  }

  loadServices();
});
