// Pure helper module for Semi-Auto Keyboard Cruise & image search (shared by content.js and tests)

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.XTR_CRUISE = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function isEditableEventTarget(target) {
    if (!target) return false;
    const tag = String(target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    if (typeof target.closest === 'function' && target.closest('[contenteditable="true"], input, textarea, select')) {
      return true;
    }
    return false;
  }

  function parseCruiseShortcut(e, { hasVisibleCandidates = false, isActiveBoxEmpty = false } = {}) {
    if (!e || e.repeat) return null;
    const code = e.code || '';
    const noMods = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

    // Single Space when NOT typing in an editable field -> next tweet
    if (code === 'Space' && noMods) {
      if (!isEditableEventTarget(e.target)) return 'next';
      return null;
    }

    // Single 1/2/3/4 when candidates are visible AND the reply box is still empty -> instant pick or follow!
    if (noMods && hasVisibleCandidates && isActiveBoxEmpty) {
      if (code === 'Digit1') return 'pick_0';
      if (code === 'Digit2') return 'pick_1';
      if (code === 'Digit3') return 'pick_2';
      if (code === 'Digit4') return 'follow';
    }

    // Zero-conflict macOS Control bindings: Ctrl+J/K/L (pick 1/2/3), Ctrl+4 (follow), Ctrl+R (regen)
    if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      if (code === 'KeyJ') return 'pick_0';
      if (code === 'KeyK') return 'pick_1';
      if (code === 'KeyL') return 'pick_2';
      if (code === 'Digit4') return 'follow';
      if (code === 'KeyR') return 'regen';
    }
    return null;
  }

  function getTweetCruiseKey(article, { getTweetAuthor, extractTextWithEmojis } = {}) {
    if (!article || typeof article.querySelector !== 'function') return '';
    const timeLink = article.querySelector('time')?.closest?.('a[href*="/status/"]');
    const statusLink = timeLink || article.querySelector('a[href*="/status/"]');
    const href = statusLink?.getAttribute?.('href') || '';
    const match = href.match(/\/status\/(\d+)/);
    if (match) return `id:${match[1]}`;
    const author = typeof getTweetAuthor === 'function' ? getTweetAuthor(article) : '';
    const textEl = article.querySelector('[data-testid="tweetText"]');
    const text = textEl && typeof extractTextWithEmojis === 'function' ? extractTextWithEmojis(textEl).slice(0, 80) : '';
    return author || text ? `txt:${author}|${text}` : '';
  }

  function pickNextCruiseTweet(articles, visitedSet, helpers = {}) {
    if (!Array.isArray(articles)) return null;
    for (const article of articles) {
      if (!article) continue;
      if (typeof article.closest === 'function' && article.closest('div[role="dialog"]')) continue;
      const replyBtn = typeof article.querySelector === 'function' ? article.querySelector('[data-testid="reply"]') : null;
      if (!replyBtn) continue;
      const key = getTweetCruiseKey(article, helpers);
      if (visitedSet) {
        if (visitedSet.has(article)) continue;
        if (key && visitedSet.has(key)) continue;
      }
      if (typeof article.getBoundingClientRect === 'function') {
        const rect = article.getBoundingClientRect();
        if (rect && rect.height > 0 && rect.bottom < 0) continue;
      }
      return article;
    }
    return null;
  }

  function buildImageSearchUrl(text) {
    const firstLine =
      String(text || '')
        .split(/\n+/)
        .map((s) => s.trim())
        .find(Boolean) || 'AI coding agent';
    const cleanQuery = firstLine
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[^\w\s\u4e00-\u9fa5-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 64);
    return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(cleanQuery || 'AI tool screenshot')}`;
  }

  return {
    isEditableEventTarget,
    parseCruiseShortcut,
    getTweetCruiseKey,
    pickNextCruiseTweet,
    buildImageSearchUrl
  };
});
