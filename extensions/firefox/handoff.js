function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = check();
    if (result) return result;
    await delay(80);
  }
  return null;
}

function makeFile(draft) {
  const binary = atob(draft.png);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const name = draft.name.replace(/\.[^.]+$/, '') + '.png';
  return new File([bytes], name, { type: 'image/png' });
}

async function applyDraft(draft) {
  const fieldId = draft.mode === 'text' ? 'svg-prompt' : 'svg-image';
  let edited = false;
  const observe = (event) => {
    if (event.isTrusted && event.target?.id === fieldId) edited = true;
  };
  document.addEventListener('input', observe, true);
  document.addEventListener('change', observe, true);
  try {
    const field = await waitFor(() => {
      // Wait for the site's interactive header instead of the server HTML.
      if (document.querySelector('.svgai-account-placeholder')) return null;
      const control = document.getElementById(fieldId);
      return control && !control.disabled ? control : null;
    });
    if (edited) return true;
    if (!field) return false;

    if (draft.mode === 'text') {
      // Use the browser's native setter so React detects the input change.
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value'
      ).set;
      setValue.call(field, draft.prompt);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return Boolean(
        await waitFor(
          () =>
            field.value === draft.prompt &&
            document
              .querySelector('.svg-character-count')
              ?.textContent.trim() ===
              draft.prompt.length + '/' + VectorMint.promptLimit,
          1800
        )
      );
    }

    const file = makeFile(draft);
    const transfer = new DataTransfer();
    transfer.items.add(file);
    field.files = transfer.files;
    field.dispatchEvent(new Event('change', { bubbles: true }));
    return Boolean(
      await waitFor(
        () =>
          document.querySelector('.svg-file-name')?.textContent === file.name,
        3000
      )
    );
  } finally {
    document.removeEventListener('input', observe, true);
    document.removeEventListener('change', observe, true);
  }
}

async function transferDraft() {
  const raw = await browser.runtime.sendMessage({ type: 'get-draft' });
  const draft = cleanDraft(raw);
  if (!draft || !matchesStudio(location.href, draft.mode)) return;
  let transferred = false;
  try {
    transferred = await applyDraft(draft);
  } finally {
    if (transferred) await browser.runtime.sendMessage({ type: 'drop-draft' });
    else {
      const form = document.querySelector('.svg-input-panel');
      if (!form) return;
      const notice = document.createElement('p');
      notice.className = 'svg-generator-error';
      notice.setAttribute('role', 'status');
      notice.textContent =
        'VectorMint could not fill the draft. Refresh this tab to retry or enter it here.';
      form.append(notice);
    }
  }
}

void transferDraft().catch(() => {});
