const selectionMenu = 'vectormint-text-selection';
const draftPrefix = 'vectormint-draft:';
const draftLifetime = 120_000;
const storage = browser.storage.session;

browser.runtime.onInstalled.addListener(() => {
  browser.menus.create({
    id: selectionMenu,
    title: 'Use selected text in VectorMint',
    contexts: ['selection'],
  });
});

browser.menus.onClicked.addListener((info) => {
  if (info.menuItemId !== selectionMenu || !info.selectionText?.trim()) return;
  void openStudio({ mode: 'text', prompt: info.selectionText }).catch(() => {
    // Keep the studio available even if Firefox could not save the draft.
    return browser.tabs.create({
      url: VectorMint.origin + VectorMint.routes.text + '#generator',
    });
  });
});

browser.tabs.onRemoved.addListener((id) => {
  void storage.remove(draftPrefix + id).catch(() => {});
});

async function openStudio(input) {
  const draft = cleanDraft(input);
  if (!draft) throw new Error('Invalid draft');
  const url = VectorMint.origin + VectorMint.routes[draft.mode] + '#generator';
  if (draft.mode === 'text' && !draft.prompt) {
    await browser.tabs.create({ url });
    return { ok: true };
  }

  const records = await storage.get(null);
  const expired = Object.keys(records).filter(
    (key) => key.startsWith(draftPrefix) && records[key].expiresAt <= Date.now()
  );
  if (expired.length) await storage.remove(expired);

  // Open the blank tab first so only that tab receives this draft.
  const tab = await browser.tabs.create({ url: 'about:blank' });
  const key = draftPrefix + tab.id;
  try {
    await storage.set({
      [key]: { draft, expiresAt: Date.now() + draftLifetime },
    });
    await browser.tabs.update(tab.id, { url });
    return { ok: true };
  } catch (error) {
    await storage.remove(key).catch(() => {});
    await browser.tabs.remove(tab.id).catch(() => {});
    throw error;
  }
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (sender.id !== browser.runtime.id) return;
  if (
    message?.type === 'open-studio' &&
    sender.url === browser.runtime.getURL('panel.html')
  ) {
    return openStudio(message.draft);
  }
  if (sender.tab?.id == null || sender.frameId !== 0) return;
  if (!['get-draft', 'drop-draft'].includes(message?.type)) return;

  const key = draftPrefix + sender.tab.id;
  return storage.get(key).then(async (records) => {
    const record = records[key];
    if (!record || !matchesStudio(sender.url, record.draft.mode)) return null;
    if (record.expiresAt <= Date.now() || message.type === 'drop-draft') {
      await storage.remove(key);
      return null;
    }
    return record.draft;
  });
});
