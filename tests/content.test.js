const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

describe('content.js helpers & continuation state', () => {
  let content;
  let originalEnvFlag;
  let originalChrome;
  let originalDocument;

  beforeEach(() => {
    originalEnvFlag = globalThis.__XTR_TEST_ENV__;
    originalChrome = globalThis.chrome;
    originalDocument = globalThis.document;
    globalThis.__XTR_TEST_ENV__ = true;
    globalThis.chrome = {
      storage: {
        local: {
          set: () => {}
        }
      }
    };
    delete require.cache[require.resolve('../content.js')];
    content = require('../content.js');
    content.clearLastSelection();
  });

  afterEach(() => {
    globalThis.__XTR_TEST_ENV__ = originalEnvFlag;
    globalThis.chrome = originalChrome;
    globalThis.document = originalDocument;
  });

  describe('image URL filtering & extraction', () => {
    it('accepts tweet media/card/video thumbnails and rejects avatars/emojis', () => {
      assert.equal(content.isTweetContentImageUrl('https://pbs.twimg.com/media/Abc123?format=jpg'), true);
      assert.equal(content.isTweetContentImageUrl('https://pbs.twimg.com/card_img/12345/img'), true);
      assert.equal(content.isTweetContentImageUrl('https://pbs.twimg.com/ext_tw_video_thumb/123/pu/img.jpg'), true);
      assert.equal(content.isTweetContentImageUrl('https://pbs.twimg.com/profile_images/999/avatar.jpg'), false);
      assert.equal(content.isTweetContentImageUrl('https://abs-0.twimg.com/emoji/v2/svg/1f480.svg'), false);
    });

    it('deduplicates images, strips generic "Image" alt, and caps at 4', () => {
      const mockImgs = [
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/1.jpg' : 'Image') },
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/1.jpg' : 'Duplicate') },
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/2.jpg' : 'Benchmark chart') },
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/profile_images/a.jpg' : 'Avatar') },
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/3.jpg' : '') },
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/4.jpg' : '') },
        { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/5.jpg' : '') }
      ];
      const fakeEl = { querySelectorAll: () => mockImgs };
      const imgs = content.extractImagesFromElement(fakeEl);
      assert.equal(imgs.length, 4);
      assert.deepEqual(imgs[0], { url: 'https://pbs.twimg.com/media/1.jpg', alt: '' });
      assert.deepEqual(imgs[1], { url: 'https://pbs.twimg.com/media/2.jpg', alt: 'Benchmark chart' });
    });
  });

  describe('tweet & reply context extraction', () => {
    it('extracts quoted tweet, link card, and images from an article', () => {
      const mainTweetTextEl = {
        childNodes: [{ nodeType: 3, textContent: 'This chart says everything.' }]
      };
      const quotedTweetTextEl = {
        childNodes: [{ nodeType: 3, textContent: 'Original claim about AI' }]
      };
      const fakeArticle = {
        querySelector: (sel) => {
          if (sel === '[data-testid="card.wrapper"]') {
            return { innerText: 'TechBlog — Why benchmarks lie' };
          }
          return null;
        },
        querySelectorAll: (sel) => {
          if (sel === '[data-testid="tweetText"]') return [mainTweetTextEl, quotedTweetTextEl];
          if (sel === 'img') {
            return [
              { getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/chart1.png' : 'Cost comparison') }
            ];
          }
          return [];
        }
      };

      const payload = content.extractTweetContextPayload(mainTweetTextEl, fakeArticle, '/home');
      assert.match(payload.context, /TechBlog — Why benchmarks lie/);
      assert.match(payload.context, /\[引用的推文\]: Original claim about AI/);
      assert.equal(payload.images.length, 1);
      assert.equal(payload.images[0].alt, 'Cost comparison');
    });

    it('extracts reply dialog context including author, text, and images', () => {
      const tweetTextEl = {
        childNodes: [{ nodeType: 3, textContent: 'Hot take: TypeScript is overrated.' }]
      };
      const fakeArticle = {
        querySelector: (sel) => (sel === '[data-testid="tweetText"]' ? tweetTextEl : null),
        querySelectorAll: (sel) => {
          if (sel === 'div[data-testid="User-Name"] a[href^="/"]') {
            return [{ getAttribute: () => '/dev_hot_take' }];
          }
          if (sel === 'img') {
            return [{ getAttribute: (k) => (k === 'src' ? 'https://pbs.twimg.com/media/ts.png' : 'Error stack') }];
          }
          return [];
        }
      };
      const fakeDialog = {
        querySelectorAll: (sel) => {
          if (sel === 'article[data-testid="tweet"]') return [fakeArticle];
          return [];
        }
      };
      const fakeTextbox = {
        closest: (sel) => (sel === 'div[role="dialog"]' ? fakeDialog : null),
        contains: () => false
      };

      const payload = content.extractReplyContextPayload(fakeTextbox, '/home');
      assert.match(payload.context, /@dev_hot_take: Hot take: TypeScript is overrated\./);
      assert.equal(payload.images.length, 1);
      assert.equal(payload.images[0].url, 'https://pbs.twimg.com/media/ts.png');
      assert.equal(payload.isReplyToComment, false);
    });

    it('separates OP background from target comment when replying to a comment modal on /status/ page', () => {
      const makeTweetArticle = (handle, text) => ({
        innerText: `${handle} ${text}`,
        querySelector: (sel) => {
          if (sel === '[data-testid="tweetText"]') return { childNodes: [{ nodeType: 3, textContent: text }] };
          return null;
        },
        querySelectorAll: (sel) => {
          if (sel === 'div[data-testid="User-Name"] a[href^="/"]') {
            return [{ getAttribute: () => `/${handle.replace(/^@/, '')}` }];
          }
          return [];
        }
      });

      const opArticle = makeTweetArticle('@me', 'Just shipped v1.2 of my X extension!');
      const commenterArticle = makeTweetArticle('@alice', 'Congrats! Does it work for Chinese tweets too?');

      globalThis.document = {
        querySelector: (sel) => (sel === 'main article[data-testid="tweet"]' ? opArticle : null),
        querySelectorAll: () => [opArticle]
      };

      const fakeDialog = {
        contains: (node) => node === commenterArticle,
        querySelectorAll: (sel) => (sel === 'article[data-testid="tweet"]' ? [commenterArticle] : [])
      };
      const fakeTextbox = {
        closest: (sel) => (sel === 'div[role="dialog"]' ? fakeDialog : null),
        contains: () => false
      };

      const payload = content.extractReplyContextPayload(fakeTextbox, '/me/status/123456');
      assert.equal(payload.isReplyToComment, true);
      assert.match(payload.replyTarget, /@alice: Congrats! Does it work for Chinese tweets too\?/);
      assert.match(payload.context, /\[原主贴背景（仅作参考，不要跑去回复主贴）\]/);
      assert.match(payload.context, /@me: Just shipped v1\.2 of my X extension!/);
      assert.match(payload.context, /\[正在直接回复的对方评论（请直接针对这条留言接话）\]/);
      assert.match(payload.context, /@alice: Congrats! Does it work for Chinese tweets too\?/);
    });
  });

  describe('XSS-safe error rendering', () => {
    it('renders error text via textContent without interpreting HTML', () => {
      const appended = [];
      globalThis.document = {
        createElement: (tag) => ({ tagName: tag.toUpperCase(), className: '', textContent: '' })
      };
      const container = {
        innerHTML: 'old',
        appendChild: (node) => appended.push(node)
      };

      content.renderErrorMessage(container, '生成失败', new Error('<img src=x onerror=alert(1)>'));
      assert.equal(container.innerHTML, '');
      assert.equal(appended.length, 1);
      assert.equal(appended[0].className, 'xtr-error-text');
      assert.equal(appended[0].textContent, '生成失败: <img src=x onerror=alert(1)>');
    });
  });

  describe('continuation state', () => {
    it('records selected candidate, enables continuation, and clears cleanly', () => {
      assert.equal(content.getActiveContinuation(), null);

      content.recordSelectedCandidate({
        en: 'Honestly feels like a solution looking for a problem.',
        zh_back: '老实说像是在找问题来套方案。',
        style: '挑刺/引战'
      });

      const active = content.getActiveContinuation();
      assert.ok(active);
      assert.equal(active.en, 'Honestly feels like a solution looking for a problem.');
      assert.equal(active.style, '挑刺/引战');

      content.SESSION_STATE.continueEnabled = false;
      assert.equal(content.getActiveContinuation(), null);

      content.clearLastSelection();
      assert.equal(content.SESSION_STATE.lastSelection, null);
    });
  });

  describe('Draft.js paste comparison (prevents double-insert backspace bug)', () => {
    it('does NOT trigger fallback when Draft.js renders different blank-line newlines', () => {
      const expected = 'Line one.\n\nLine two.\n\nLine three.';
      const draftJsInnerText = 'Line one.\n\n\nLine two.\nLine three.\n';
      assert.equal(content.shouldFallbackAfterPaste(draftJsInnerText, expected), false);
    });

    it('triggers fallback only when paste actually failed to insert text', () => {
      assert.equal(content.shouldFallbackAfterPaste('', 'Line one.\n\nLine two.'), true);
      assert.equal(content.shouldFallbackAfterPaste('Old draft', 'New English post'), true);
    });

    it('never uses destructive execCommand insertText in content.js', () => {
      const fs = require('node:fs');
      const path = require('node:path');
      const src = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
      const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
      assert.equal(src.includes("execCommand('insertText'"), false);
      assert.equal(src.includes('function appendEditorText('), true);
      assert.equal(src.includes('function selectAllInEditor('), true);
      assert.equal(src.includes('Strictly wait for the reply modal'), true);
      assert.equal(src.includes('xtr-ops-mini-banner'), true);
      assert.equal(src.includes('controls.appendChild(btn);\n    controls.appendChild(draftIdeaBtn);'), true);
      assert.equal(src.includes('📌 原帖大意：'), true);
      assert.equal(src.includes('function buildDraftTranslateControl('), true);
      assert.equal(src.includes('quoteRemixBox.appendChild(buildGistAndAnglesBox('), true);
      assert.equal(src.includes('draftIdeaBox.appendChild(buildGistAndAnglesBox('), true);
      assert.equal(src.includes('xtr-writer-split'), true);
      assert.match(css, /\.xtr-candidates-row\s*\{[^}]*flex-direction:\s*column;/);
      assert.equal(
        content.formatOpsBannerText({
          repliesToday: 1,
          quotesToday: 2,
          postsToday: 3,
          totalTokensToday: 3000,
          apiCallsToday: 5,
          pace: { level: 'safe' }
        }),
        '评：1｜引：2｜创：3｜Token：3k；5次｜🟢 状态良好'
      );
    });
  });

  describe('semi-auto keyboard cruise helpers', () => {
    it('parses single Space, bare 1/2/3 when candidates visible & box empty, and Ctrl+J/K/L/R while ignoring key repeat', () => {
      assert.equal(content.parseCruiseShortcut({ altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Space', target: { tagName: 'BODY' } }), 'next');
      assert.equal(content.parseCruiseShortcut({ repeat: true, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Space', target: { tagName: 'BODY' } }), null);
      assert.equal(content.parseCruiseShortcut({ altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Space', target: { tagName: 'DIV', isContentEditable: true } }), null);
      assert.equal(
        content.parseCruiseShortcut(
          { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Digit1' },
          { hasVisibleCandidates: true, isActiveBoxEmpty: true }
        ),
        'pick_0'
      );
      assert.equal(
        content.parseCruiseShortcut(
          { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Digit2' },
          { hasVisibleCandidates: true, isActiveBoxEmpty: false }
        ),
        null
      );
      assert.equal(
        content.parseCruiseShortcut(
          { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Digit4', target: { tagName: 'BODY' } }
        ),
        'follow'
      );
      assert.equal(
        content.parseCruiseShortcut(
          { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: 'Digit4' },
          { hasVisibleCandidates: true, isActiveBoxEmpty: true }
        ),
        'follow'
      );
      assert.equal(content.parseCruiseShortcut({ ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, code: 'Digit4' }), 'follow');
      assert.equal(content.parseCruiseShortcut({ ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, code: 'KeyJ' }), 'pick_0');
      assert.equal(content.parseCruiseShortcut({ ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, code: 'KeyK' }), 'pick_1');
      assert.equal(content.parseCruiseShortcut({ ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, code: 'KeyL' }), 'pick_2');
      assert.equal(content.parseCruiseShortcut({ ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, code: 'KeyR' }), 'regen');
    });

    it('picks next unvisited timeline tweet by stable status ID (survives React DOM recycling) and skips above-viewport tweets', () => {
      const makeArticle = ({ inDialog = false, hasReply = true, statusId = '', bottom = 300, height = 200 } = {}) => ({
        closest: (sel) => (sel === 'div[role="dialog"]' && inDialog ? {} : null),
        querySelector: (sel) => {
          if (sel === '[data-testid="reply"]' && hasReply) return {};
          if (sel === 'a[href*="/status/"]' && statusId) {
            return { getAttribute: () => `/user/status/${statusId}` };
          }
          return null;
        },
        querySelectorAll: () => [],
        getBoundingClientRect: () => ({ bottom, height })
      });

      const aDialog = makeArticle({ inDialog: true, hasReply: true, statusId: '100' });
      const aNoReply = makeArticle({ inDialog: false, hasReply: false, statusId: '101' });
      const aAboveViewport = makeArticle({ statusId: '102', bottom: -50, height: 200 });
      const a1Recycled = makeArticle({ statusId: '103' }); // new DOM object, same statusId!
      const a2 = makeArticle({ statusId: '104' });
      const visited = new Set(['id:103']);

      assert.equal(content.getTweetCruiseKey(a1Recycled), 'id:103');
      assert.equal(content.pickNextCruiseTweet([aDialog, aNoReply, aAboveViewport, a1Recycled, a2], visited), a2);
      visited.add(content.getTweetCruiseKey(a2));
      assert.equal(content.pickNextCruiseTweet([aDialog, aNoReply, aAboveViewport, a1Recycled, a2], visited), null);
    });

    it('builds clean Google Images search URL from post headline', () => {
      const url = content.buildImageSearchUrl('This simple change doubled my agent reliability\n\nSecond line');
      assert.match(url, /^https:\/\/www\.google\.com\/search\?tbm=isch&q=/);
      assert.match(url, /This%20simple%20change%20doubled%20my%20agent%20reliability/);
    });

    it('evaluates golden reply window and VIP handles and filters pickNextCruiseTweet when goldenOnly is enabled', () => {
      const nowMs = Date.parse('2026-12-02T12:00:00Z');
      const vipSet = content.parseVipHandles('@karpathy, levelsio');
      assert.equal(vipSet.has('karpathy'), true);
      assert.equal(vipSet.has('levelsio'), true);
      assert.equal(content.parseCompactCount('1.2K'), 1200);
      assert.equal(content.parseCompactCount('18 Replies'), 18);

      const makeTimedTweet = ({ handle, minutesAgo, verified, replies, statusId }) => ({
        closest: () => null,
        querySelector: (sel) => {
          if (sel === 'time') return { getAttribute: () => new Date(nowMs - minutesAgo * 60000).toISOString() };
          if (sel === 'svg[data-testid="icon-verified"]') return verified ? {} : null;
          if (sel === '[data-testid="reply"]') return { getAttribute: () => `${replies} Replies` };
          if (sel === 'a[href*="/status/"]') return { getAttribute: () => `/${handle}/status/${statusId}` };
          return null;
        },
        querySelectorAll: (sel) => {
          if (sel === 'div[data-testid="User-Name"] a[href^="/"]') {
            return [{ getAttribute: () => `/${handle}` }];
          }
          return [];
        },
        getBoundingClientRect: () => ({ bottom: 300, height: 150 })
      });

      const oldTweet = makeTimedTweet({ handle: 'random_blue', minutesAgo: 180, verified: true, replies: 5, statusId: '1' });
      const crowdedTweet = makeTimedTweet({ handle: 'big_blue', minutesAgo: 10, verified: true, replies: 240, statusId: '2' });
      const goldenTweet = makeTimedTweet({ handle: 'fresh_builder', minutesAgo: 8, verified: true, replies: 12, statusId: '3' });
      const vipTweet = makeTimedTweet({ handle: 'karpathy', minutesAgo: 40, verified: false, replies: 90, statusId: '4' });

      const opts = { nowMs, vipSet, maxAgeMin: 30, maxReplies: 50 };
      assert.equal(content.evaluateGoldenTweet(oldTweet, opts).isGolden, false);
      assert.equal(content.evaluateGoldenTweet(crowdedTweet, opts).isGolden, false);

      const gRes = content.evaluateGoldenTweet(goldenTweet, opts);
      assert.equal(gRes.isGolden, true);
      assert.match(gRes.label, /🔥 黄金抢评 · 8m/);

      const vRes = content.evaluateGoldenTweet(vipTweet, opts);
      assert.equal(vRes.isGolden, true);
      assert.equal(vRes.isVip, true);
      assert.match(vRes.label, /🎯 重点大V · 40m/);

      const picked = content.pickNextCruiseTweet(
        [oldTweet, crowdedTweet, goldenTweet, vipTweet],
        new Set(),
        { goldenOnly: true, goldenOpts: opts }
      );
      assert.equal(picked, goldenTweet);

      const selfTweet = makeTimedTweet({ handle: 'TynricCarter', minutesAgo: 2, verified: true, replies: 0, statusId: '5' });
      const skippedSelf = content.pickNextCruiseTweet(
        [selfTweet, goldenTweet],
        new Set(),
        { selfHandle: '@TynricCarter' }
      );
      assert.equal(skippedSelf, goldenTweet);
    });

    it('strictly matches only the target author Follow button and never clicks another user or unfollows', () => {
      const makeBtn = (tid, aria) => ({
        getAttribute: (k) => (k === 'data-testid' ? tid : k === 'aria-label' ? aria : '')
      });
      const otherBtn = makeBtn('111-follow', 'Follow @someone_else');
      const prefixCollisionBtn = makeBtn('222-follow', 'Follow @alice_dev');
      const exactAliceBtn = makeBtn('333-follow', 'Follow @alice');
      const unfollowBobBtn = makeBtn('444-unfollow', 'Following @bob');

      const root = { querySelectorAll: () => [otherBtn, prefixCollisionBtn, exactAliceBtn, unfollowBobBtn] };

      assert.equal(content.findExactFollowButton(root, '').status, 'none');
      assert.equal(content.findExactFollowButton(root, '@charlie').status, 'none');

      const aliceRes = content.findExactFollowButton(root, '@alice');
      assert.equal(aliceRes.status, 'follow');
      assert.equal(aliceRes.button, exactAliceBtn);

      const bobRes = content.findExactFollowButton(root, '@bob');
      assert.equal(bobRes.status, 'already_following');
      assert.equal(bobRes.button, unfollowBobBtn);

      assert.equal(content.isBalancedFollowRatio(6020, 4905, 0.5), true);
      assert.equal(content.isBalancedFollowRatio(100, 200, 0.5), true);
      assert.equal(content.isBalancedFollowRatio(50, 5000, 0.5), false);
      assert.equal(content.isBalancedFollowRatio(5000, 50, 0.5), false);
      assert.equal(content.isBalancedFollowRatio(0, 100, 0.5), false);

      const fakeCard = {
        querySelector: (sel) => {
          if (sel === 'a[href$="/following"]') return { textContent: '6,020 Following' };
          if (sel === 'a[href$="/verified_followers"]') return { textContent: '4,905 Followers' };
          return null;
        }
      };
      assert.deepEqual(content.extractHoverCardFollowStats(fakeCard), { following: 6020, followers: 4905 });
    });
  });
});
