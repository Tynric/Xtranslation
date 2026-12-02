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

    // Single Space or 4 when NOT typing in an editable field -> next tweet / follow last replied author
    if (noMods && !isEditableEventTarget(e.target)) {
      if (code === 'Space') return 'next';
      if (code === 'Digit4') return 'follow';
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

  function parseVipHandles(raw) {
    const set = new Set();
    if (!raw) return set;
    String(raw)
      .split(/[\s,，;；\n]+/)
      .map((s) => s.trim().replace(/^@+/, '').toLowerCase())
      .filter(Boolean)
      .forEach((h) => set.add(h));
    return set;
  }

  function parseCompactCount(text) {
    const str = String(text || '').trim().replace(/,/g, '');
    if (!str) return 0;
    const match = str.match(/(\d+(?:\.\d+)?)\s*([KkMm万])?/);
    if (!match) return 0;
    const num = Number(match[1]);
    if (!Number.isFinite(num)) return 0;
    const unit = (match[2] || '').toUpperCase();
    if (unit === 'K') return Math.round(num * 1000);
    if (unit === 'M') return Math.round(num * 1000000);
    if (unit === '万') return Math.round(num * 10000);
    return Math.round(num);
  }

  function evaluateGoldenTweet(
    article,
    { nowMs = Date.now(), vipSet = null, maxAgeMin = 240, maxReplies = 50, getTweetAuthor } = {}
  ) {
    const empty = { isGolden: false, isVip: false, isVerified: false, ageMin: null, replyCount: 0, label: '' };
    if (!article || typeof article.querySelector !== 'function') return empty;

    const timeEl = article.querySelector('time');
    const dt = timeEl?.getAttribute?.('datetime') || '';
    let ageMin = null;
    if (dt) {
      const parsed = Date.parse(dt);
      if (Number.isFinite(parsed)) {
        ageMin = Math.max(0, Math.round((nowMs - parsed) / 60000));
      }
    }

    const authorRaw = typeof getTweetAuthor === 'function' ? getTweetAuthor(article) : '';
    const handle = String(authorRaw || '').replace(/^@+/, '').toLowerCase();
    const isVip = Boolean(handle && vipSet && vipSet.has(handle));

    const isVerified = Boolean(
      article.querySelector('svg[data-testid="icon-verified"]') ||
        article.querySelector('[aria-label="Verified account"]') ||
        article.querySelector('[aria-label="已认证账号"]')
    );

    const replyBtn = article.querySelector('[data-testid="reply"]');
    const replyRaw = replyBtn?.getAttribute?.('aria-label') || replyBtn?.innerText || replyBtn?.textContent || '';
    const replyCount = parseCompactCount(replyRaw);

    const ageTag =
      ageMin !== null
        ? ageMin < 1
          ? '刚刚'
          : ageMin >= 60
            ? `${Math.round(ageMin / 60)}h`
            : `${ageMin}m`
        : '';
    const ageLimit = Math.max(5, Number(maxAgeMin) || 240);
    const replyLimit = Math.max(1, Number(maxReplies) || 50);

    if (isVip && (ageMin === null || ageMin <= ageLimit * 2)) {
      return {
        isGolden: true,
        isVip: true,
        isVerified,
        ageMin,
        replyCount,
        label: ageTag ? `🎯 重点大V · ${ageTag}` : '🎯 重点大V'
      };
    }

    if (isVerified && ageMin !== null && ageMin <= ageLimit && replyCount <= replyLimit) {
      return {
        isGolden: true,
        isVip: false,
        isVerified: true,
        ageMin,
        replyCount,
        label: `🔥 黄金抢评 · ${ageTag}`
      };
    }

    return { isGolden: false, isVip, isVerified, ageMin, replyCount, label: '' };
  }

  function pickNextCruiseTweet(articles, visitedSet, helpers = {}) {
    if (!Array.isArray(articles)) return null;
    const { goldenOnly = false, goldenOpts = null, selfHandle = '' } = helpers;
    const cleanSelf = String(selfHandle || '').trim().replace(/^@+/, '').toLowerCase();
    for (const article of articles) {
      if (!article) continue;
      if (typeof article.closest === 'function' && article.closest('div[role="dialog"]')) continue;
      const replyBtn = typeof article.querySelector === 'function' ? article.querySelector('[data-testid="reply"]') : null;
      if (!replyBtn) continue;
      if (cleanSelf && typeof helpers.getTweetAuthor === 'function') {
        const author = String(helpers.getTweetAuthor(article) || '').trim().replace(/^@+/, '').toLowerCase();
        if (author && author === cleanSelf) continue;
      }
      const key = getTweetCruiseKey(article, helpers);
      if (visitedSet) {
        if (visitedSet.has(article)) continue;
        if (key && visitedSet.has(key)) continue;
      }
      if (typeof article.getBoundingClientRect === 'function') {
        const rect = article.getBoundingClientRect();
        if (rect && rect.height > 0 && rect.bottom < 0) continue;
      }
      if (goldenOnly) {
        const evalRes = evaluateGoldenTweet(article, {
          ...(goldenOpts || {}),
          getTweetAuthor: helpers.getTweetAuthor
        });
        if (!evalRes.isGolden) continue;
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

  function findExactFollowButton(root, targetAuthor) {
    const cleanHandle = String(targetAuthor || '').trim().replace(/^@+/, '').toLowerCase();
    if (!root || !cleanHandle || typeof root.querySelectorAll !== 'function') {
      return { status: 'none', button: null };
    }
    const handleRe = new RegExp(`@${cleanHandle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_])`, 'i');
    const buttons = Array.from(root.querySelectorAll('button'));

    for (const btn of buttons) {
      if (!btn) continue;
      const tid = btn.getAttribute?.('data-testid') || '';
      const aria = (btn.getAttribute?.('aria-label') || '').trim();
      if (!handleRe.test(aria)) continue;
      if (tid.endsWith('-unfollow') || /^(?:Following|Unfollow|正在关注|取消关注)\b/i.test(aria)) {
        return { status: 'already_following', button: btn };
      }
      if ((tid.endsWith('-follow') && !tid.endsWith('-unfollow')) || /^(?:Follow|关注)\s*@/i.test(aria)) {
        return { status: 'follow', button: btn };
      }
    }
    return { status: 'none', button: null };
  }

  function extractHoverCardFollowStats(hoverCard) {
    if (!hoverCard || typeof hoverCard.querySelector !== 'function') return null;
    const followingEl = hoverCard.querySelector('a[href$="/following"]');
    const followersEl =
      hoverCard.querySelector('a[href$="/verified_followers"]') || hoverCard.querySelector('a[href$="/followers"]');
    if (!followingEl || !followersEl) return null;
    const followingText = followingEl.innerText || followingEl.textContent || '';
    const followersText = followersEl.innerText || followersEl.textContent || '';
    return {
      following: parseCompactCount(followingText),
      followers: parseCompactCount(followersText)
    };
  }

  function isBalancedFollowRatio(following, followers, maxDiffRatio = 0.5) {
    const a = Number(following) || 0;
    const b = Number(followers) || 0;
    const maxVal = Math.max(a, b);
    if (maxVal <= 0) return false;
    const diffRatio = Math.abs(a - b) / maxVal;
    return diffRatio <= maxDiffRatio;
  }

  return {
    isEditableEventTarget,
    parseCruiseShortcut,
    getTweetCruiseKey,
    parseVipHandles,
    parseCompactCount,
    evaluateGoldenTweet,
    pickNextCruiseTweet,
    findExactFollowButton,
    extractHoverCardFollowStats,
    isBalancedFollowRatio,
    buildImageSearchUrl
  };
});
