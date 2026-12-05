const VectorMint = Object.freeze({
  origin: 'https://aisvg-generator.com',
  routes: Object.freeze({ text: '/text-to-svg', image: '/image-to-svg' }),
  promptLimit: 1600,
  imageLimit: 10 * 1024 * 1024,
  pngLimit: 1_500_000,
  imageEdge: 512,
});

function cleanDraft(value) {
  if (value?.mode === 'text') {
    if (typeof value.prompt !== 'string') return null;
    return {
      mode: 'text',
      prompt: Array.from(value.prompt.trim()).reduce((chunks, char) => {
        if (chunks.length + char.length <= VectorMint.promptLimit)
          return chunks + char;
        return chunks;
      }, ''),
    };
  }
  if (
    value?.mode === 'image' &&
    typeof value.png === 'string' &&
    value.png.length <= VectorMint.pngLimit &&
    /^iVBORw0KGgo[A-Za-z\d+/]+={0,2}$/.test(value.png) &&
    typeof value.name === 'string'
  ) {
    return {
      mode: 'image',
      png: value.png,
      name:
        value.name.replace(/[\u0000-\u001f\u007f/\\]/g, '').slice(0, 128) ||
        'Image',
    };
  }
  return null;
}

function matchesStudio(url, mode) {
  try {
    const location = new URL(url);
    return (
      location.origin === VectorMint.origin &&
      location.pathname.replace(/\/$/, '') === VectorMint.routes[mode]
    );
  } catch {
    return false;
  }
}
