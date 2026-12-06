const form = document.querySelector('form');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const promptField = document.getElementById('prompt');
const count = document.getElementById('count');
const error = document.getElementById('error');
const action = document.getElementById('continue');
const imageField = document.getElementById('image');
const thumbnail = document.getElementById('thumbnail');
const dropIcon = document.getElementById('drop-icon');
const drop = document.getElementById('drop');
const remove = document.getElementById('remove');
const fileLabel = document.getElementById('file-label');
const fileHint = document.getElementById('file-hint');
let mode = 'text';
let image;
let thumbnailUrl;

function displayError(message = '') {
  error.textContent = message;
  error.hidden = !message;
}

function selectTab(tab) {
  mode = tab.id === 'image-tab' ? 'image' : 'text';
  for (const item of tabs) {
    item.setAttribute('aria-selected', String(item === tab));
    item.tabIndex = item === tab ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden =
      item !== tab;
  }
  displayError();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? tabs[0]
        : event.key === 'End'
          ? tabs[1]
          : tabs.find((item) => item !== tab);
    selectTab(next);
    next.focus();
  });
}

function updateCount() {
  count.textContent = promptField.value.length + ' / ' + VectorMint.promptLimit;
}
promptField.addEventListener('input', updateCount);
document.getElementById('example').addEventListener('click', () => {
  promptField.value =
    'A cobalt compass icon with a tiny pale yellow star, crisp lines, a transparent background, and no lettering.';
  updateCount();
  promptField.focus();
});

function setImage(file) {
  if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
  image = file;
  thumbnailUrl = file ? URL.createObjectURL(file) : undefined;
  if (thumbnailUrl) thumbnail.src = thumbnailUrl;
  else thumbnail.removeAttribute('src');
  thumbnail.hidden = !file;
  dropIcon.hidden = Boolean(file);
  remove.hidden = !file;
  fileLabel.textContent = file ? file.name : 'Choose, drop, or paste an image';
  fileHint.textContent = file
    ? 'Choose another image'
    : 'PNG, JPG or WebP · up to 10 MB';
}

function acceptImage(file) {
  if (!file || action.disabled) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    displayError('Choose a PNG, JPG or WebP image.');
    return;
  }
  if (!file.size || file.size > VectorMint.imageLimit) {
    displayError('Choose a non-empty image no larger than 10 MB.');
    return;
  }
  setImage(file);
  displayError();
}

imageField.addEventListener('change', () => {
  acceptImage(imageField.files[0]);
  imageField.value = '';
});
remove.addEventListener('click', () => {
  setImage();
  displayError();
  imageField.focus();
});
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
  drop.classList.add('active');
});
drop.addEventListener('dragleave', () => drop.classList.remove('active'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('active');
  acceptImage(event.dataTransfer.files[0]);
});
document.addEventListener('paste', (event) => {
  if (action.disabled) return;
  const file = [...event.clipboardData.files].find((item) =>
    item.type.startsWith('image/')
  );
  if (!file) return;
  event.preventDefault();
  selectTab(tabs[1]);
  acceptImage(file);
});

async function prepareImage(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(
      1,
      VectorMint.imageEdge / Math.max(bitmap.width, bitmap.height)
    );
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw Error('Firefox could not open an image canvas.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  } finally {
    bitmap.close();
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (action.disabled) return;
  if (mode === 'image' && !image) {
    displayError('Choose an image first.');
    imageField.focus();
    return;
  }
  displayError();
  action.disabled = true;
  action.firstElementChild.textContent = 'Opening VectorMint…';
  try {
    const draft =
      mode === 'text'
        ? { mode, prompt: promptField.value }
        : { mode, png: await prepareImage(image), name: image.name };
    const reply = await browser.runtime.sendMessage({
      type: 'open-studio',
      draft,
    });
    if (!reply?.ok) throw Error();
    if (window.innerWidth <= 400) window.close();
  } catch {
    displayError(
      'The draft could not be opened. Try another image or open the website.'
    );
  } finally {
    action.disabled = false;
    action.firstElementChild.textContent = 'Continue to generator';
  }
});
