function formatPhoneDigits(bodyDigits) {
  const digits = bodyDigits.slice(0, 10);
  let formatted = '+7 (';
  if (digits.length > 0) {
    formatted += digits.substring(0, 3);
  }
  if (digits.length >= 4) {
    formatted += ') ' + digits.substring(3, 6);
  }
  if (digits.length >= 7) {
    formatted += '-' + digits.substring(6, 8);
  }
  if (digits.length >= 9) {
    formatted += '-' + digits.substring(8, 10);
  }
  return formatted;
}

function attachPhoneMask(inputElement, onInput) {
  if (!inputElement) return;

  inputElement.addEventListener('focus', () => {
    if (!inputElement.value.trim()) {
      inputElement.value = '+7 (';
    }
  });

  inputElement.addEventListener('blur', () => {
    const digits = inputElement.value.replace(/\D/g, '');
    if (digits.length <= 1) {
      inputElement.value = '';
    }
  });

  inputElement.addEventListener('input', (e) => {
    if (typeof onInput === 'function') {
      onInput();
    }
    const raw = inputElement.value;
    const digits = raw.replace(/\D/g, '');

    if (digits.length === 0) {
      inputElement.value = '';
      return;
    }

    let bodyDigits = '';
    if (e.inputType === 'insertFromPaste' || !raw.startsWith('+7')) {
      if (digits.length === 11 && (digits[0] === '7' || digits[0] === '8')) {
        bodyDigits = digits.slice(1);
      } else if (digits.length >= 12 && digits[0] === '7' && (digits[1] === '7' || digits[1] === '8')) {
        bodyDigits = digits.slice(2, 12);
      } else if (digits.length === 1 && digits[0] === '8') {
        bodyDigits = '';
      } else if (raw.startsWith('+7') && digits.startsWith('7')) {
        bodyDigits = digits.slice(1, 11);
      } else {
        bodyDigits = digits.slice(0, 10);
      }
    } else {
      bodyDigits = digits.slice(1, 11);
    }

    inputElement.value = formatPhoneDigits(bodyDigits);
  });

  inputElement.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && inputElement.value.replace(/\D/g, '').length <= 1) {
      e.preventDefault();
      inputElement.value = '';
    }
  });
}
