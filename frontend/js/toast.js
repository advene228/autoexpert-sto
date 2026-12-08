const supportsPopover =
  typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

function getOrCreateToastContainer() {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', 'Уведомления');
    container.setAttribute('aria-live', 'polite');
    if (supportsPopover) {
      container.setAttribute('popover', 'manual');
    }
    document.body.appendChild(container);
  }
  return container;
}

function dismissToast(toastEl, container) {
  if (!toastEl || !toastEl.parentNode) return;
  const activeElement = document.activeElement;
  const wasFocusedInside = activeElement && toastEl.contains(activeElement);
  const nextToast = toastEl.nextElementSibling || toastEl.previousElementSibling;

  toastEl.classList.remove('toast-visible');
  toastEl.classList.add('toast-leaving');

  setTimeout(() => {
    if (toastEl.parentNode) {
      toastEl.remove();
    }
    if (container && container.children.length === 0) {
      if (supportsPopover && typeof container.hidePopover === 'function') {
        try {
          if (container.matches(':popover-open')) {
            container.hidePopover();
          }
        } catch (e) {
        }
      }
      container.classList.remove(':popover-open');
    }
    if (wasFocusedInside && nextToast) {
      const nextBtn = nextToast.querySelector('.toast-close');
      if (nextBtn) nextBtn.focus();
    }
  }, 200);
}

function showToast(message, type = 'info', durationMs = 5000) {
  const container = getOrCreateToastContainer();

  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const iconSpan = document.createElement('span');
  iconSpan.className = 'toast-icon';
  iconSpan.setAttribute('aria-hidden', 'true');
  iconSpan.textContent = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';

  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-text';
  msgSpan.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Закрыть уведомление');
  closeBtn.textContent = '×';

  toast.append(iconSpan, msgSpan, closeBtn);
  container.appendChild(toast);

  if (supportsPopover && typeof container.showPopover === 'function') {
    try {
      if (!container.matches(':popover-open')) {
        container.showPopover();
      }
    } catch (e) {
    }
  } else {
    container.classList.add(':popover-open');
  }

  requestAnimationFrame(() => {
    toast.classList.add('toast-visible');
  });

  if (typeof navigator !== 'undefined' && typeof document.ariaNotify === 'function') {
    document.ariaNotify(String(message));
  }

  let hideTimer = null;

  const startTimer = () => {
    if (durationMs > 0) {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => dismissToast(toast, container), durationMs);
    }
  };

  const pauseTimer = () => {
    clearTimeout(hideTimer);
  };

  closeBtn.addEventListener('click', () => {
    clearTimeout(hideTimer);
    dismissToast(toast, container);
  });

  toast.addEventListener('mouseenter', pauseTimer);
  toast.addEventListener('mouseleave', startTimer);
  toast.addEventListener('focusin', pauseTimer);
  toast.addEventListener('focusout', startTimer);

  startTimer();
  return toast;
}
