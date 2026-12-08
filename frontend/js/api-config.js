const AUTOEXPERT_API_BASE =
  window.AUTOEXPERT_API_URL ||
  (window.location.protocol.startsWith('http') ? '' : 'http://localhost:3000');

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : controller
        ? controller.signal
        : undefined;

  let timerId = null;
  if (controller && signal === controller.signal) {
    timerId = setTimeout(() => controller.abort(), timeoutMs);
  }

  try {
    const response = await fetch(url, signal ? { ...options, signal } : options);
    const contentType = response.headers.get('content-type') || '';
    let data = null;

    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch (parseErr) {
        data = null;
      }
    } else {
      const text = (await response.text()).trim();
      const isHtml = contentType.includes('text/html') || text.startsWith('<');
      if (isHtml) {
        if (response.ok) {
          throw new Error('Сервер API недоступен или вернул HTML вместо JSON');
        }
        data = null;
      } else {
        data = text ? { message: text.slice(0, 200) } : null;
      }
    }

    if (!response.ok) {
      const message =
        (data && (data.error || data.message)) ||
        `Ошибка сервера (HTTP ${response.status})`;
      throw new Error(message);
    }

    return data;
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error('Превышено время ожидания ответа от сервера');
    }
    if (err instanceof TypeError) {
      throw new Error('Нет соединения с сервером. Проверьте сеть или доступность API.');
    }
    throw err;
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}
