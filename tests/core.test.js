const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const core = require('../lib/core.js');

describe('lib/core.js', () => {
  describe('buildApiUrl', () => {
    it('appends /chat/completions for standard /v1 base URLs', () => {
      assert.equal(
        core.buildApiUrl('https://api.deepseek.com/v1'),
        'https://api.deepseek.com/v1/chat/completions'
      );
      assert.equal(
        core.buildApiUrl('https://api.openai.com/v1/'),
        'https://api.openai.com/v1/chat/completions'
      );
    });

    it('auto-completes Gemini native base URL to OpenAI compatible path', () => {
      assert.equal(
        core.buildApiUrl('https://generativelanguage.googleapis.com'),
        'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
      );
      assert.equal(
        core.buildApiUrl('https://generativelanguage.googleapis.com/v1beta'),
        'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
      );
    });

    it('appends /v1/chat/completions when only domain is provided', () => {
      assert.equal(
        core.buildApiUrl('https://my-proxy.example.com'),
        'https://my-proxy.example.com/v1/chat/completions'
      );
    });

    it('keeps URL unchanged if already ending with /chat/completions', () => {
      const full = 'https://api.example.com/custom/chat/completions';
      assert.equal(core.buildApiUrl(full), full);
    });

    it('throws when baseUrl is empty', () => {
      assert.throws(() => core.buildApiUrl('   '), /API Base URL/);
    });
  });

  describe('parseJsonSafely', () => {
    it('parses fenced markdown JSON and embedded JSON objects', () => {
      assert.deepEqual(core.parseJsonSafely('```json\n{"a": 1}\n```'), { a: 1 });
      assert.deepEqual(core.parseJsonSafely('Here you go:\n{"ok": true}\nDone!'), { ok: true });
    });

    it('throws on unparseable content', () => {
      assert.throws(() => core.parseJsonSafely('not json at all'), /解析失败/);
    });
  });

  describe('multimodal content & vision fallback helpers', () => {
    it('returns plain string when no images are provided', () => {
      const content = core.buildMultimodalUserContent('Hello tweet', []);
      assert.equal(typeof content, 'string');
      assert.equal(content, 'Hello tweet');
    });

    it('builds OpenAI vision array capped at 4 images with alt hints', () => {
      const imgs = [1, 2, 3, 4, 5].map((n) => ({
        url: `https://pbs.twimg.com/media/img${n}.jpg`,
        alt: n === 1 ? 'Chart showing revenue drop' : ''
      }));
      const content = core.buildMultimodalUserContent('Look at this', imgs);
      assert.ok(Array.isArray(content));
      assert.equal(content.length, 5); // 1 text + 4 images
      assert.match(content[0].text, /Chart showing revenue drop/);
      assert.equal(content[1].type, 'image_url');
      assert.equal(content[1].image_url.url, 'https://pbs.twimg.com/media/img1.jpg');
    });

    it('detects image content and strips images cleanly for fallback', () => {
      const messages = [
        { role: 'system', content: 'sys' },
        {
          role: 'user',
          content: core.buildMultimodalUserContent('Analyze post', [
            { url: 'data:image/png;base64,abc', alt: 'Meme caption' }
          ])
        }
      ];
      assert.equal(core.hasImageContent(messages), true);

      const stripped = core.stripImagesFromMessages(messages);
      assert.equal(core.hasImageContent(stripped), false);
      assert.equal(typeof stripped[1].content, 'string');
      assert.match(stripped[1].content, /Meme caption/);
      assert.match(stripped[1].content, /不支持直接识图/);
    });
  });

  describe('prompt builders', () => {
    it('includes takeaway instruction and image context in tweet translation prompt', () => {
      const msgs = core.buildTweetTranslationMessages({
        text: 'We are so cooked lmao',
        author: '@dev',
        context: '[引用的推文]: Server is down',
        images: [{ url: 'data:image/jpeg;base64,xyz', alt: '500 error screenshot' }],
        showSlangNotes: true,
        glossary: 'cooked=凉透了'
      });
      assert.equal(msgs.length, 2);
      assert.match(msgs[0].content, /takeaway/);
      assert.match(msgs[0].content, /cooked=凉透了/);
      assert.ok(Array.isArray(msgs[1].content));
      assert.match(msgs[1].content[0].text, /500 error screenshot/);
    });

    it('includes contrarian stance, medium length, anti-AI rules, and continuation in reply candidates prompt', () => {
      const msgs = core.buildReplyCandidatesMessages({
        context: '@founder: AI will replace all junior devs by next year.',
        stance: 'contrarian',
        length: 'medium',
        continuation: {
          en: 'Everyone says this until prod breaks at 3am.',
          zh_back: '大家都这么说，直到凌晨三点线上崩了。',
          style: '犀利反驳'
        }
      });
      assert.match(msgs[0].content, /devil's advocate|blind spot/i);
      assert.match(msgs[0].content, /2–3 brief sentences/);
      assert.match(msgs[0].content, /Anti-AI & Anti-Over-Polished Rules/);
      assert.match(msgs[0].content, /post_takeaway/);
      assert.match(msgs[1].content, /Previous Reply \/ Selected Candidate to Continue From/);
      assert.match(msgs[1].content, /Everyone says this until prod breaks at 3am/);
    });

    it('normalizes legacy and unknown stance/length values safely', () => {
      assert.equal(core.normalizeStance('friendly'), 'friendly');
      assert.equal(core.normalizeStance('unknown_tone'), 'mix');
      assert.equal(core.normalizeLength('short'), 'short');
      assert.equal(core.normalizeLength('huge'), 'auto');
    });
  });

  describe('language detection', () => {
    it('correctly identifies mostly Chinese vs English tweets', () => {
      assert.equal(core.isMostlyChinese('今天天气真不错啊'), true);
      assert.equal(core.isMostlyChinese('This product launch is actually wild ngl'), false);
      assert.equal(core.hasChinese('Hello 世界'), true);
      assert.equal(core.hasChinese('Hello world'), false);
    });
  });

  describe('editorial post & article writer helpers', () => {
    it('sanitizes middle dots and bullet dots into spaces while preserving paragraph breaks', () => {
      const input = 'OpenAI·Google  ·  Anthropic\n\n• First point\nLine·two';
      assert.equal(
        core.sanitizeMiddleDots(input),
        'OpenAI Google Anthropic\n\n First point\nLine two'.trim()
      );
      assert.equal(core.sanitizeMiddleDots(input).includes('·'), false);
      assert.equal(core.sanitizeMiddleDots(input).includes('•'), false);
    });

    it('formats short multi-sentence posts into airy blank-line paragraphs without breaking decimals or versions', () => {
      const enDense = 'I built a local agent in 3 hours. Token usage dropped 40.5% on v1.2! What are you building right now?';
      assert.equal(
        core.formatPostLineBreaks(enDense),
        'I built a local agent in 3 hours.\n\nToken usage dropped 40.5% on v1.2!\n\nWhat are you building right now?'
      );
      const zhDense = '刚来推不久。想多认识点同频朋友！平时主要折腾独立开发和咖啡。';
      assert.equal(
        core.formatPostLineBreaks(zhDense),
        '刚来推不久。\n\n想多认识点同频朋友！\n\n平时主要折腾独立开发和咖啡。'
      );
      const listInput = '🛠️ Coding Skills\n1. Claude Code 👉 Automates PR reviews\n2. Cursor Rules 👉 Enforces project style';
      assert.equal(
        core.formatPostLineBreaks(listInput),
        '🛠️ Coding Skills\n\n1. Claude Code 👉 Automates PR reviews\n\n2. Cursor Rules 👉 Enforces project style'
      );
    });

    it('extracts unique URLs from source notes', () => {
      const urls = core.extractUrls('See https://openai.com/blog/test and https://openai.com/blog/test plus http://example.com/a');
      assert.deepEqual(urls, ['https://openai.com/blog/test', 'http://example.com/a']);
    });

    it('builds news_post prompt enforcing editorial constitution and first-reply link split', () => {
      const msgs = core.buildPostDraftMessages({
        source: 'OpenAI just cut API pricing by 50% https://openai.com/pricing',
        postMode: 'news_post'
      });
      assert.match(msgs[0].content, /Strict Factual Grounding/);
      assert.match(msgs[0].content, /First-Person Perspective/);
      assert.match(msgs[0].content, /No Middle Dots/);
      assert.match(msgs[0].content, /No Throat-Clearing Openers/);
      assert.match(msgs[0].content, /first_reply/);
      assert.match(msgs[0].content, /NEVER write "I plan to\.\.\."/);
      assert.match(msgs[0].content, /Line 1 Hook/);
      assert.match(msgs[0].content, /Reply-Trigger Ending/);
      assert.match(msgs[1].content, /https:\/\/openai\.com\/pricing/);
    });

    it('builds long_article and method_guide prompts with mode-specific directives', () => {
      const articleMsgs = core.buildPostDraftMessages({
        source: 'Why Apple Intelligence is lagging behind cloud models.',
        postMode: 'long_article'
      });
      assert.match(articleMsgs[0].content, /LONG-FORM X POST \/ ARTICLE/);
      assert.match(articleMsgs[0].content, /concrete, specific real-world scenarios/);

      const methodMsgs = core.buildPostDraftMessages({
        source: 'My exact prompt review loop for shipping Chrome extensions.',
        postMode: 'method_guide'
      });
      assert.match(methodMsgs[0].content, /PRACTICAL METHOD \/ WORKFLOW GUIDE/);
      assert.match(methodMsgs[0].content, /COMPLETELY/);
    });

    it('builds Chinese-region reply and post prompts following the editorial constitution', () => {
      const zhReplyMsgs = core.buildReplyCandidatesMessages({
        context: '@tech_cn: 大模型价格战已经彻底把创业公司卷死了',
        stance: 'contrarian',
        length: 'medium',
        region: 'zh'
      });
      assert.match(zhReplyMsgs[0].content, /简体中文/);
      assert.match(zhReplyMsgs[0].content, /严禁使用间隔号/);

      const zhPostMsgs = core.buildPostDraftMessages({
        source: 'Anthropic 发布新版本 Claude，上下文定价不变',
        postMode: 'news_post',
        sourceLink: 'https://www.anthropic.com/news/test',
        region: 'zh'
      });
      assert.match(zhPostMsgs[0].content, /只写真实核实过的内容/);
      assert.match(zhPostMsgs[0].content, /强制第一人称视角/);
      assert.match(zhPostMsgs[0].content, /严禁使用间隔号/);
      assert.match(zhPostMsgs[0].content, /不要整齐分点和并列排比/);
      assert.match(zhPostMsgs[1].content, /https:\/\/www\.anthropic\.com\/news\/test/);
    });

    it('composes structured persona profile (role + style + topics + custom) and injects into prompts', () => {
      const text = core.composePersonaText({
        personaRole: 'ai_builder',
        personaStyle: 'sharp',
        personaTopics: ['AI 大模型', '独立开发'],
        persona: '讨厌纯套壳吹牛'
      });
      assert.match(text, /AI 独立开发者/);
      assert.match(text, /犀利毒舌/);
      assert.match(text, /AI 大模型 \/ 独立开发/);
      assert.match(text, /讨厌纯套壳吹牛/);

      const enBlock = core.formatPersonaBlock(text, 'en');
      assert.match(enBlock, /Personal IP \/ Persona Profile/);
      assert.match(enBlock, /NEVER awkwardly self-introduce/);

      const zhBlock = core.formatPersonaBlock(text, 'zh');
      assert.match(zhBlock, /账号个人 IP/);
      assert.match(zhBlock, /严禁生硬自我介绍/);

      const replyMsgs = core.buildReplyCandidatesMessages({
        context: '@founder: Launching another AI wrapper',
        persona: text,
        region: 'en'
      });
      assert.match(replyMsgs[0].content, /讨厌纯套壳吹牛/);
    });

    it('supports micro (<10 chars) length, reply-to-comment targeting, anti-over-polished rules, and humanQuirks toggle', () => {
      assert.equal(core.normalizeLength('micro'), 'micro');
      assert.equal(core.normalizeStance('agree'), 'agree');
      assert.equal(core.normalizeStance('neutral'), 'neutral');

      const zhCommentContext =
        '[原主贴背景（仅作参考，不要跑去回复主贴）]\n@me: 我今天做了一个新插件\n---\n[正在直接回复的对方评论（请直接针对这条留言接话）]\n@friend: 这玩意儿看着挺实用啊';

      const zhMsgs = core.buildReplyCandidatesMessages({
        context: zhCommentContext,
        stance: 'mix',
        length: 'micro',
        region: 'zh',
        humanQuirks: true
      });
      assert.match(zhMsgs[0].content, /10 个字以内/);
      assert.match(zhMsgs[0].content, /直接对着评论者的这句话来回复/);
      assert.match(zhMsgs[0].content, /认同接话/);
      assert.match(zhMsgs[0].content, /中立随和/);
      assert.match(zhMsgs[0].content, /开玩笑/);
      assert.match(zhMsgs[0].content, /严禁把话说得太饱满/);
      assert.match(zhMsgs[0].content, /自然表情/);
      assert.match(zhMsgs[0].content, /真人手滑感（已开启）/);

      const enCleanMsgs = core.buildReplyCandidatesMessages({
        context: zhCommentContext,
        stance: 'mix',
        length: 'micro',
        region: 'en',
        humanQuirks: false
      });
      assert.match(enCleanMsgs[0].content, /ULTRA-SHORT ONLY/);
      assert.match(enCleanMsgs[0].content, /CRITICAL REPLY TARGET RULE/);
      assert.match(enCleanMsgs[0].content, /NEVER over-explain/);
      assert.match(enCleanMsgs[0].content, /Natural X emoji use/);
      assert.doesNotMatch(enCleanMsgs[0].content, /Human Mobile-Typing Quirks/);
    });

    it('builds expand and rewrite prompts via buildRefinePostDraftMessages for both zh and en', () => {
      const sampleDraft = {
        title: '',
        mainPost: 'AI 降价太狠了，小公司很难活。',
        firstReply: 'https://example.com/news',
        postMode: 'news_post'
      };

      const zhExpand = core.buildRefinePostDraftMessages({
        draft: sampleDraft,
        action: 'expand',
        source: 'API price dropped 80% overnight.',
        region: 'zh'
      });
      assert.match(zhExpand[0].content, /深度扩写/);
      assert.match(zhExpand[0].content, /1\.8~2\.5 倍/);
      assert.match(zhExpand[1].content, /AI 降价太狠了/);

      const zhRewrite = core.buildRefinePostDraftMessages({
        draft: sampleDraft,
        action: 'rewrite',
        region: 'zh'
      });
      assert.match(zhRewrite[0].content, /彻底重写/);
      assert.match(zhRewrite[0].content, /全新的开头钩子/);

      const enExpand = core.buildRefinePostDraftMessages({
        draft: { mainPost: 'API pricing just cratered.', postMode: 'news_post' },
        action: 'expand',
        region: 'en'
      });
      assert.match(enExpand[0].content, /EXPAND & DEEPEN/);

      const enRewrite = core.buildRefinePostDraftMessages({
        draft: { mainPost: 'API pricing just cratered.', postMode: 'news_post' },
        action: 'rewrite',
        region: 'en'
      });
      assert.match(enRewrite[0].content, /FRESH REWRITE/);
    });

    it('supports free_topic custom post mode (e.g. making friends) without forcing tech-news framing', () => {
      assert.equal(core.normalizePostMode('free_topic'), 'free_topic');

      const zhFree = core.buildPostDraftMessages({
        source: '交朋友',
        postMode: 'free_topic',
        region: 'zh'
      });
      assert.match(zhFree[0].content, /交朋友/);
      assert.match(zhFree[0].content, /绝不强行扯到科技/);
      assert.match(zhFree[1].content, /交朋友/);

      const enFree = core.buildPostDraftMessages({
        source: 'Looking to make genuine friends on X',
        postMode: 'free_topic',
        region: 'en'
      });
      assert.match(enFree[0].content, /Do NOT force Big Tech\/AI news framing/);
      assert.match(enFree[1].content, /Looking to make genuine friends on X/);

      assert.equal(core.normalizePostMode('curated_list'), 'curated_list');
      const enCurated = core.buildPostDraftMessages({
        source: '1. repo-a 2. repo-b',
        postMode: 'curated_list',
        region: 'en'
      });
      assert.match(enCurated[0].content, /⬇️/);
      assert.match(enCurated[0].content, /👉/);
      const zhCurated = core.buildPostDraftMessages({
        source: '整理几个好用的 agent skills',
        postMode: 'curated_list',
        region: 'zh'
      });
      assert.match(zhCurated[0].content, /1\. 名称 👉/);
    });

    it('builds multi-turn free chat messages with zero news framing, persona, stance, length, and slang via buildFreeChatMessages', () => {
      const msgs = core.buildFreeChatMessages({
        prompt: '再短一点，加点幽默感',
        history: [
          { role: 'user', content: '我要交朋友' },
          { role: 'assistant', content: '给你 3 句交友帖' }
        ],
        region: 'zh',
        stance: 'casual',
        length: 'micro',
        persona: '喜欢咖啡和独立开发的随和博主',
        humanQuirks: true
      });
      assert.equal(msgs.length, 4);
      assert.match(msgs[0].content, /严禁强行扯到任何新闻/);
      assert.match(msgs[0].content, /日常友好/);
      assert.match(msgs[0].content, /10 个字以内/);
      assert.match(msgs[0].content, /地道中文口语\/网感俚语/);
      assert.match(msgs[0].content, /喜欢咖啡和独立开发的随和博主/);
      assert.match(msgs[0].content, /真人手滑感/);
      assert.equal(core.normalizeStance('social_connect'), 'social_connect');
      const socialReply = core.buildReplyCandidatesMessages({
        context: '@builder: 今天写代码写到凌晨两点终于上线了',
        stance: 'social_connect',
        length: 'short',
        region: 'zh'
      });
      assert.match(socialReply[0].content, /真诚破冰/);
      assert.match(socialReply[0].content, /新人/);
      assert.match(socialReply[0].content, /绝不用生硬的“互关必回/);
      assert.equal(msgs[1].role, 'user');
      assert.equal(msgs[1].content, '我要交朋友');
      assert.equal(msgs[2].role, 'assistant');
      assert.equal(msgs[3].content, '再短一点，加点幽默感');
    });
  });
});
