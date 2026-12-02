// Shared pure core logic for X 地道双语助手 (used by background.js, content.js, and tests)

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.XTR_CORE = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEFAULT_SETTINGS = {
    targetRegion: 'en',
    provider: 'deepseek',
    apiBaseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    apiKey2: '',
    activeApiKeySlot: '1',
    autoSwitchApiKey: true,
    model: 'deepseek-chat',
    searchProvider: 'none',
    searchApiKey: '',
    searchModel: '',
    grokApiKey: '',
    grokModel: 'grok-3-mini',
    imageGenEnabled: false,
    imageGenProvider: 'openai',
    imageGenBaseUrl: 'https://api.openai.com/v1/images/generations',
    imageGenApiKey: '',
    imageGenModel: 'gpt-image-1',
    videoGenEnabled: false,
    videoGenBaseUrl: '',
    videoGenApiKey: '',
    videoGenModel: '',
    autoTranslate: false,
    showSlangNotes: true,
    humanQuirks: true,
    showCruisePill: true,
    goldenOnlyCruise: false,
    goldenMaxAgeMin: 240,
    goldenMaxReplies: 50,
    vipHandles: '',
    defaultTone: 'mix',
    defaultLength: 'auto',
    personaRole: 'custom',
    personaStyle: 'default',
    personaTopics: [],
    persona: '',
    glossary: ''
  };

  const PERSONA_ROLE_MAP = {
    ai_builder: 'AI 独立开发者 / 一线产品构建者（重实操、工具流、反感空谈和画大饼）',
    tech_critic: '科技与大厂锐评博主（盯大公司商业博弈、敢唱反调、直指核心矛盾）',
    indie_growth: '出海与增长操盘手（关注产品冷启动、流量机制、真实变现与用户心理）',
    meme_observer: '泛科技与热梗冲浪人（轻松玩梗、接地气、擅长反讽与抓荒诞感）'
  };

  const PERSONA_STYLE_MAP = {
    sharp: '犀利毒舌、敢下狠判断、直戳痛点不留情面',
    grounded: '务实硬核、重一线真实体验、少废话直奔要点',
    humorous: '幽默玩梗、带点反讽和轻松调侃、网感十足',
    calm: '克制冷峻、少情绪宣泄、重底层逻辑和商业本质'
  };

  function composePersonaText({ personaRole = 'custom', personaStyle = 'default', personaTopics = [], persona = '' } = {}) {
    const parts = [];
    if (PERSONA_ROLE_MAP[personaRole]) {
      parts.push(`身份定位：${PERSONA_ROLE_MAP[personaRole]}`);
    }
    if (PERSONA_STYLE_MAP[personaStyle]) {
      parts.push(`语言风格：${PERSONA_STYLE_MAP[personaStyle]}`);
    }
    if (Array.isArray(personaTopics) && personaTopics.length > 0) {
      const cleanTopics = personaTopics.map((t) => String(t || '').trim()).filter(Boolean);
      if (cleanTopics.length > 0) {
        parts.push(`主攻内容：${cleanTopics.join(' / ')}`);
      }
    }
    const customText = String(persona || '').trim();
    if (customText) {
      parts.push(`个人定制：${customText}`);
    }
    return parts.join('\n');
  }

  function normalizeRegion(region) {
    return region === 'zh' ? 'zh' : 'en';
  }

  const STANCE_OPTIONS = [
    { value: 'mix', label: '智能混搭' },
    { value: 'social_connect', label: '🤝 交友互关' },
    { value: 'agree', label: '认同接话' },
    { value: 'neutral', label: '中立随和' },
    { value: 'witty', label: '幽默玩梗' },
    { value: 'contrarian', label: '挑刺引战' },
    { value: 'alternative', label: '另类视角' },
    { value: 'insight', label: '深度补充' },
    { value: 'casual', label: '日常友好' }
  ];

  const LENGTH_OPTIONS = [
    { value: 'micro', label: '极短 · 10字内' },
    { value: 'auto', label: '长短适中' },
    { value: 'short', label: '短评' },
    { value: 'medium', label: '中长评' }
  ];

  // Keep backwards compatibility with old tone values ('friendly', 'professional')
  const STANCE_INSTRUCTIONS = {
    mix: 'Give 3 genuinely different angles: Option 1 ("挑刺/引战") challenges the OP\'s premise, points out a blind spot, or drops a spicy contrarian take that sparks replies (sharp, not toxic); Option 2 ("另类视角") reframes the topic from an unexpected angle or real-world second-order effect; Option 3 ("真实接梗") reacts naturally like a human on X with wit or grounded relatability.',
    social_connect: 'All 3 options are for a newcomer on X genuinely making friends and building mutual connections: react warmly and specifically to what they posted, and naturally signal friendly newcomer / mutual-connection energy (e.g. glad I found your account, love this vibe, always down to connect with like-minded folks). NEVER use spammy "F4F / follow back" bot language—keep it warm, real, and human.',
    agree: 'All 3 options should genuinely agree, validate, or build casually on what the other person just said—relaxed and real, never sycophantic or over-the-top.',
    neutral: 'All 3 options should take a chill, grounded, neutral/middle-ground conversational stance—acknowledging what they said without lecturing or trying to win an argument.',
    contrarian: 'All 3 options should push back, play devil\'s advocate, or expose a blind spot/irony in the claim to spark genuine debate on X. Vary the heat: (1) sharp one-liner pushback, (2) reasoned counter-argument exposing the flaw, (3) dry sarcastic flip of the logic. Be incisive and human, never abusive or robotic.',
    alternative: 'All 3 options should offer a fresh alternative perspective, counter-example, or second-order consequence they missed. Avoid agreeing blindly. Vary from (1) crisp reframe, (2) concrete real-world nuance, (3) thought-provoking question that shifts the frame.',
    witty: 'All 3 options should use dry American humor, Twitter-native wit, or playful banter/roasting that fits the exact message without feeling forced or try-hard.',
    insight: 'All 3 options should add grounded, specific insight, practical experience, or a sharp follow-up question that makes readers stop and think. Avoid textbook lecturing.',
    casual: 'All 3 options should sound like a relaxed, friendly native American X user chiming in naturally—warm, conversational, and authentic.',
    friendly: 'Warm, genuine, approachable American X tone—friendly without sounding sycophantic.',
    professional: 'Clear, sharp, grounded American English suitable for industry or tech discussions on X, zero corporate buzzwords.'
  };

  const LENGTH_INSTRUCTIONS = {
    micro: 'ULTRA-SHORT ONLY: Keep EVERY option to 1–6 words max (under ~35 characters, e.g., "fr tho", "lol fair enough", "honestly yeah", "nah thats wild", "wait actually true"). No explanations, no second sentence, no trailing period.',
    auto: 'Mix lengths naturally: at least one option should be very short and clipped (under 10 words), and at least one option can be slightly longer (1–3 brief sentences) when unpacking a point.',
    short: 'Keep every option punchy and short: 1 brief sentence max (roughly under 100 characters).',
    medium: 'Write conversational medium-length replies: 2–3 brief sentences (roughly 120–240 characters) with room for a concrete reason or pushback—still casual X style, never an essay.'
  };

  const ANTI_AI_STYLE_RULES = `Anti-AI & Anti-Over-Polished Rules (CRITICAL):
- Sound like a real human tapping out a quick reply on their phone on X—NOT an AI assistant, journalist, or LinkedIn influencer.
- NEVER over-explain or sound "too full / too complete": do NOT structure replies as "reaction + explanation + neat wrap-up". Real X replies are often half-thoughts, clipped reactions, or offhand remarks that just stop abruptly. Leave things slightly unfinished; skip unnecessary context and drop trailing periods when natural.
- Cut 30-40% of formal filler. Use short punchy fragments, real digits (42, 21M, $5B — NEVER spell out numbers), and natural contractions (don't, kinda, tbh, ngl, idk, lmao).
- Naturally sprinkle real X / American internet slang when it fits the vibe (e.g. ngl, tbh, cooked, wild, fumbled, copium, lowkey, no cap, mid, L/W, hits different, yikes, bro, crazy how) — keep it effortless, never forced or cringey.
- Natural X emoji use: across 3 options, 1–2 may casually drop 1 fitting emoji (e.g. 😂, 💀, 😭, 👀, 🙏, 😅, 🔥, 🤷‍♂️) where a real person would—never spam emoji chains or LinkedIn bullet icons.
- NEVER use AI clichés or journalism filler: "Great point!", "This is so true!", "While I agree...", "It's worth noting...", "Here's the thing:", "Unpopular opinion:", "Hot take:", "facing a massive legal wall", "raises serious questions", "in a surprising turn", "delve", "nuanced", "tapestry", "double-edged sword", "game-changer", "It's not about X, it's about Y", "Not only X, but also Y".
- Avoid em-dash (—) spam, bullet lists, and unnecessary #hashtags.`;

  function formatHumanQuirksBlock(humanQuirks, regionKey = 'en') {
    if (!humanQuirks) return '';
    if (regionKey === 'zh') {
      return `\n\n真人手滑感（已开启）：
- 像拿手机单手随手回消息一样，可以省略句末标点、用空格代替逗号、偶尔口语省字。
- 在 3 条候选中，可以有 1~2 条带 1 处极轻微、自然的手机输入法同音手滑（例如「的/得/地」随手混用、「在/再」「那/哪」或少打一个虚词），保持克制自然、不影响一眼看懂，切忌刻意造一堆离谱错别字。`;
    }
    return `\n\nHuman Mobile-Typing Quirks (ENABLED):
- Like typing fast on a phone on X, feel free to use casual all-lowercase, omit trailing periods, or drop apostrophes (dont, cant, thats, im).
- Across the 3 options, 1–2 options may include at most 1 subtle, realistic fast-typing slip (e.g. "tho", "prob", "rn", "definately", or a minor adjacent-key/dropped letter). Keep it completely natural and readable—never overdo it.`;
  }

  function normalizeStance(stance) {
    if (!stance) return 'mix';
    if (STANCE_INSTRUCTIONS[stance]) return stance;
    return 'mix';
  }

  function normalizeLength(length) {
    if (!length) return 'auto';
    if (LENGTH_INSTRUCTIONS[length]) return length;
    return 'auto';
  }

  function buildApiUrl(baseUrl) {
    const trimmed = (baseUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed) {
      throw new Error('请填写 API Base URL');
    }
    if (trimmed.endsWith('/chat/completions')) {
      return trimmed;
    }
    if (
      trimmed === 'https://generativelanguage.googleapis.com' ||
      trimmed === 'https://generativelanguage.googleapis.com/v1beta'
    ) {
      return 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
    }
    try {
      const parsed = new URL(trimmed);
      if (!parsed.pathname || parsed.pathname === '/') {
        return `${trimmed}/v1/chat/completions`;
      }
    } catch {
      // ignore URL parse error and fall through
    }
    return `${trimmed}/chat/completions`;
  }

  function parseJsonSafely(rawText) {
    const cleaned = String(rawText || '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
      throw new Error('模型返回格式解析失败');
    }
  }

  function formatGlossaryBlock(glossaryRaw) {
    const lines = (glossaryRaw || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    if (lines.length === 0) return '';
    return `\n\n用户自定义术语/固定译法表（请严格遵守）：\n${lines.slice(0, 50).join('\n')}`;
  }

  function formatPersonaBlock(personaRaw, region = 'en') {
    const lines = (personaRaw || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    if (lines.length === 0) return '';
    const body = lines.join('\n').slice(0, 800);
    if (normalizeRegion(region) === 'zh') {
      return `\n\n[账号个人 IP / 身份人设]:\n${body}\n人设融入要求：让这个身份自然影响你的观察视角、判断立场和用词习惯，使每条内容读起来都像同一个有辨识度的真人；严禁生硬自我介绍（如「作为一名XXX我认为…」），也严禁编造人设里没写过的经历。`;
    }
    return `\n\n[Author's Personal IP / Persona Profile]:\n${body}\nPersona Rules: Let this identity naturally shape your worldview, skepticism, taste, and vocabulary so every post feels like the SAME recognizable person. NEVER awkwardly self-introduce ("As an indie dev...") and NEVER fabricate experiences not listed here.`;
  }

  function formatImageMetaHint(images) {
    if (!Array.isArray(images) || images.length === 0) return '';
    const lines = images.slice(0, 4).map((img, i) => {
      const alt = (img?.alt || '').trim();
      return alt ? `- 图片 ${i + 1} 描述(Alt): ${alt}` : `- 图片 ${i + 1}: (已附原图，请结合画面文字/表情包/图表内容分析)`;
    });
    return `\n\n[主贴附图信息]:\n${lines.join('\n')}`;
  }

  function buildMultimodalUserContent(textPrompt, images = []) {
    const validImages = Array.isArray(images)
      ? images.filter((img) => img && typeof img.url === 'string' && img.url.trim()).slice(0, 4)
      : [];
    const textWithHint = `${textPrompt}${formatImageMetaHint(validImages)}`;
    if (validImages.length === 0) {
      return textWithHint;
    }
    return [
      { type: 'text', text: textWithHint },
      ...validImages.map((img) => ({
        type: 'image_url',
        image_url: { url: img.url }
      }))
    ];
  }

  function stripImagesFromMessages(messages) {
    return (messages || []).map((msg) => {
      if (!Array.isArray(msg.content)) return msg;
      const textParts = msg.content
        .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text);
      const imageCount = msg.content.filter((part) => part && part.type === 'image_url').length;
      let merged = textParts.join('\n').trim();
      if (imageCount > 0) {
        merged += `\n(注：原推文包含 ${imageCount} 张图片，当前模型不支持直接识图，请根据正文与已有 Alt 描述作答)`;
      }
      return { ...msg, content: merged };
    });
  }

  function hasImageContent(messages) {
    return (messages || []).some(
      (msg) => Array.isArray(msg.content) && msg.content.some((p) => p && p.type === 'image_url')
    );
  }

  function isMostlyChinese(text) {
    if (!text) return true;
    const stripped = text.replace(/https?:\/\/\S+|@\w+|#\w+|\s+/g, '');
    if (!stripped) return true;
    const cjkMatches = stripped.match(/[\u4e00-\u9fff]/g) || [];
    return cjkMatches.length / stripped.length > 0.4;
  }

  function hasChinese(text) {
    return /[\u4e00-\u9fff]/.test(text || '');
  }

  function formatContinuationBlock(continuation) {
    if (!continuation || !continuation.en) return '';
    const prevEn = String(continuation.en).trim();
    if (!prevEn) return '';
    const prevZh = continuation.zh_back ? ` (${String(continuation.zh_back).trim()})` : '';
    const prevStyle = continuation.style ? ` [Style: ${continuation.style}]` : '';
    return `\n\n[User's Previous Reply / Selected Candidate to Continue From]${prevStyle}:\n${prevEn}${prevZh}\nInstruction: Continue naturally from this previous reply (same voice, coherent follow-up point, thread continuation, or doubling down—do NOT repeat it verbatim).`;
  }

  function buildTweetTranslationMessages({ text, author = '', context = '', images = [], showSlangNotes = true, glossary = '' }) {
    const glossaryBlock = formatGlossaryBlock(glossary);
    const systemPrompt = `你是一个精通中美互联网文化、X (Twitter) 社区黑话、英语俚语 (slang)、俗语 (idioms)、技术/财经术语及反讽语境的资深双语专家。
你的任务是将目标英文推文精准、地道地翻译成简体中文，并用一句话点破主贴真正想传达的核心观点或潜台词（结合图文）。

准确性与地道性硬性要求：
1. **语义与事实零偏差**：严格忠于原推文的立场（赞同、质疑、反讽、调侃、陈述）、逻辑关系、否定词、数字、金额、百分比、版本号、代码与专有名词，绝不脑补原句没有的观点。
2. **结合上下文与图片**：如果提供了上下文或附图，务必结合图片里的文字、表情包/梗图、数据图表或上级推文来消歧和提炼主贴意图；但 translation 字段**只翻译目标推文正文**。
3. **俚语、俗语与网络黑话意译**：准确还原真实语境含义（如 fr, ngl, no cap, cooked, ratio, based, mid, iykyk, smh, lowkey, deadass, touch grass, rent free, delulu, copium, fumbled, hits different, say less, L/W 等），绝不字面硬译。
4. **核心观点提炼 (takeaway)**：用极简短的一句中文总结「这条主贴（含图）真正想表达什么观点/情绪/槽点」，帮助用户快速决定怎么回应；如果正文很直白且无图无潜台词，可返回空字符串 ""。
5. **保留要素**：@用户名、#标签、URL 及业界常见英文缩写（API, LLM, GPU, SaaS 等）自然保留。
6. ${showSlangNotes ? '如果推文中包含容易误解的俚语、俗语、双关或反讽梗，请在 slang_notes 中极简点明（最多 3 条，没有则返回 []）。' : '不需要输出俚语解释，slang_notes 固定返回 []。'}${glossaryBlock}

请严格按以下 JSON 格式输出（不要输出多余文字）：
{
  "translation": "准确且地道自然的中文翻译",
  "takeaway": "一句话点破主贴核心观点/图文潜台词（无潜台词可留空）",
  "slang_notes": ["俚语/俗语：简短解释"]
}`;

    let userPrompt = '';
    if (context && context.trim()) {
      userPrompt += `[上下文参考（仅用于理解指代与语境，请勿翻译此部分）]:\n${context.trim()}\n\n`;
    }
    userPrompt += author ? `[目标推文 - 作者 ${author}]:\n${text}` : `[目标推文]:\n${text}`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: buildMultimodalUserContent(userPrompt, images) }
    ];
  }

  function buildComposeDirectMessages({
    text,
    context = '',
    images = [],
    stance = 'mix',
    length = 'auto',
    continuation = null,
    glossary = '',
    persona = '',
    humanQuirks = false,
    isReplyToComment = false
  }) {
    const stanceKey = normalizeStance(stance);
    const lengthKey = normalizeLength(length);
    const replyingToComment = Boolean(isReplyToComment) || String(context || '').includes('[正在直接回复的对方评论');
    const glossaryBlock = formatGlossaryBlock(glossary);
    const personaBlock = formatPersonaBlock(persona, 'en');
    const continuationBlock = formatContinuationBlock(continuation);
    const quirksBlock = formatHumanQuirksBlock(humanQuirks, 'en');
    const targetRule = replyingToComment
      ? '\n2b. **Direct Reply Target (CRITICAL)**: The user is replying to a SPECIFIC COMMENTER\'s reply under a thread (marked `[正在直接回复的对方评论]`). Any `[原主贴背景]` above it is background context (often the user\'s own original post). Address the commenter directly—NEVER reply as if talking to the original post.'
      : '';

    const systemPrompt = `You are a native American English speaker and active X (Twitter) user who is deeply fluent in Chinese nuances, internet slang, and implied subtext.
Your job is to translate/adapt the user's Chinese draft into accurate, natural, authentic American English for posting or replying on X.

Rules:
1. **Faithful Meaning, Natural Expression**: Capture the user's exact stance (pushback, sarcasm, agreement, nuance, question), facts, and edge without diluting their point or producing stiff "Chinglish".
2. **Context & Image Alignment**: If an English parent/quoted tweet or image is provided, align directly with its claim, visual details, pronouns, and domain terms.${targetRule}
3. **Chinese Idioms & Slang**: Translate by intent (e.g., 有一说一 -> ngl / honestly, 踩坑 -> learned this the hard way, 画大饼 -> vaporware / empty hype, 草台班子 -> held together by duct tape, 破防 -> tilted / hit a nerve).
4. **Tone / Stance**: ${STANCE_INSTRUCTIONS[stanceKey]}
5. **Length**: ${LENGTH_INSTRUCTIONS[lengthKey]}
6. ${ANTI_AI_STYLE_RULES}${quirksBlock}${personaBlock}${glossaryBlock}

Return ONLY the final English text ready to post, with no quotes, no explanations, and no markdown formatting.`;

    let userPrompt = '';
    if (context && context.trim()) {
      userPrompt += `[English Context / Main Post]:\n${context.trim()}\n\n`;
    }
    userPrompt += `[User's Chinese Draft]:\n${text.trim()}${continuationBlock}`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: buildMultimodalUserContent(userPrompt, images) }
    ];
  }

  function buildReplyCandidatesMessages({
    context = '',
    idea = '',
    images = [],
    stance = 'mix',
    length = 'auto',
    continuation = null,
    glossary = '',
    persona = '',
    region = 'en',
    humanQuirks = false,
    isReplyToComment = false
  }) {
    const regionKey = normalizeRegion(region);
    const stanceKey = normalizeStance(stance);
    const lengthKey = normalizeLength(length);
    const hasIdea = Boolean(idea && idea.trim());
    const replyingToComment = Boolean(isReplyToComment) || String(context || '').includes('[正在直接回复的对方评论');
    const glossaryBlock = formatGlossaryBlock(glossary);
    const personaBlock = formatPersonaBlock(persona, regionKey);
    const continuationBlock = formatContinuationBlock(continuation);
    const quirksBlock = formatHumanQuirksBlock(humanQuirks, regionKey);

    const styleLabels =
      stanceKey === 'mix' && replyingToComment
        ? ['认同接话', '中立随和', '开玩笑']
        : stanceKey === 'mix'
          ? ['挑刺/引战', '另类视角', '真实接梗']
          : stanceKey === 'social_connect'
            ? ['真诚破冰', '同频交友', '轻松互关']
            : stanceKey === 'agree'
            ? ['直接认同', '顺势共鸣', '轻松附和']
            : stanceKey === 'neutral'
              ? ['中立接话', '随和补一句', '留白互动']
              : stanceKey === 'contrarian'
                ? ['犀利反驳', '直击漏洞', '反讽反转']
                : stanceKey === 'alternative'
                  ? ['换个角度', '二阶效应', '反向追问']
                  : stanceKey === 'witty'
                    ? ['幽默吐槽', '精准接梗', '简短抖机灵']
                    : stanceKey === 'insight'
                      ? ['实操补充', '深度观察', '精准追问']
                      : ['简短自然', '轻松互动', '地道口语'];

    if (regionKey === 'zh') {
      const zhStanceMap = {
        mix: replyingToComment
          ? '你在直接回复别人给你的留言，给出 3 个自然真人互动角度：第 1 条（认同接话）顺着对方说的话表示赞同或共鸣；第 2 条（中立随和）不站队、轻松接茬或随口补一句；第 3 条（开玩笑）友好调侃或轻松玩个小梗。'
          : '给出 3 个截然不同的真实视角：第 1 条（挑刺/引战）直接指出主贴漏洞、反驳前提或抛出有争议的犀利判断（有锋芒但不人身攻击）；第 2 条（另类视角）换一个维度或二阶后果拆解；第 3 条（真实接梗）像真实刷 X 中文区的网友一样自然接话或调侃。',
        social_connect: '你是在 X 上刚起号、想真诚交朋友和互关的新人：3 条都要先自然接住对方原帖的内容，再顺势流露出真诚想认识、交个朋友或同频互关的意思（如「刚来推不久，刷到这条很有共鸣」「交个朋友呀」「关注了以后多交流」）。绝不用生硬的“互关必回/互赞/求粉”营销号话术，像真实活人聊天，长短严格按篇幅要求控制。',
        agree: '3 条全部顺着对方的话自然认同、共鸣或轻松附和，真诚像真人聊天，绝不油腻吹捧。',
        neutral: '3 条全部保持中立、随和、不端着的态度接话，不抬杠也不说教，留点余地。',
        contrarian: '3 条全部站在反方/挑刺立场，直指逻辑盲区或现实打脸点，引发讨论但不谩骂。',
        alternative: '3 条全部给出意想不到的另类视角、反例或二阶影响，避免一味附和。',
        witty: '3 条全部采用自然克制的中文网感幽默、开玩笑或轻松调侃，不油腻不尴尬。',
        insight: '3 条全部补充具体实操观察、行业真相或一针见血的追问，不说教。',
        casual: '3 条全部用轻松自然的中文口语互动，真诚不舔。',
        friendly: '真诚友好、自然拉近距离的中文口语。',
        professional: '清晰犀利、落到实际场景的专业中文表达，拒绝公关腔。'
      };
      const zhLengthMap = {
        micro: '极短（严格要求）：每条必须控制在 10 个字以内（例如 2~10 个字：「确实哈哈」「太真实了」「笑死」「有点东西」「还真是」「不至于吧」「我也是这么觉得」）。绝对不要超过 10 个字，不要解释原因，不要写完整长句，不要画蛇添足。',
        auto: '长短自然搭配：至少 1 条极短直给（10 字以内的一句话反应），其余 1~2 条简短口语（1~2 句即可，别写太长）。',
        short: '全部简短有力，1 句话以内（尽量 15~25 字内说完，不展开解释）。',
        medium: '全部写成 2~3 句的中短评，有具体例子或反驳逻辑，依然像真人随手回帖而非小作文。'
      };

      const zhTargetRule = replyingToComment
        ? '\n⚠️ 关键回复对象规则：用户当前正在回复【别人给他的评论/留言】（标记为 `[正在直接回复的对方评论]`）。上面的 `[原主贴背景]` 只是前情参考（很可能是用户自己发的帖子），你必须**直接对着评论者的这句话来回复**，绝对不要跑去点评或反驳原主贴！'
        : '';

      const zhSystemPrompt = `你是活跃在 X (Twitter) 中文科技 / AI / 互联网圈的资深真人用户。
你的任务：
1. 先通读上下文（含附图、截图、图表与引用上下文），用一句话提炼${replyingToComment ? '对方这条留言真正想表达的意思或情绪' : '主贴真正想表达的核心观点或槽点'}（"post_takeaway"）。
2. 生成 3 条可直接发在 X 中文区的**简体中文**${hasIdea ? '回复/表达（融合用户的想法）' : '高质量回复'}。${zhTargetRule}

立场策略：
${zhStanceMap[stanceKey] || zhStanceMap.mix}

篇幅策略：
${zhLengthMap[lengthKey] || zhLengthMap.auto}

去 AI 味、去「说太满」与口语网感硬性要求：
- 彻底说人话！像刷 X 中文区的真人拿手机随手敲出来的短句，砍掉一切书面长定语和冗余修饰，数字直接用阿拉伯数字（如 42个、2100万）。
- 严禁把话说得太饱满、太完整、太工整！不要每次都「先接话 + 再讲道理 + 最后总结升华」；真人回复常常只丢半截话、一个直觉反应或随口一句，说完就停，不解释背景、不找补、不端着、不刻意抖金句。
- 允许省略主语、省略句末句号、用空格代替逗号，保留口语的松弛感和留白。
- 贴合语境自然穿插地道中文网络语/梗（如：绷不住、离大谱、太抽象了、纯纯、草台班子、画大饼、割韭菜、直接寄了、麻了、狠狠打脸、笑死、逆天、主打一个、属于是、省流、有一说一），自然不尴尬、不刻意堆砌。
- 自然表情：3 条候选中可以有 1~2 条顺手带上 1 个贴合情绪的常用表情（如 😂 😅 🤣 😭 👀 🙏 💀 🔥 👍），不要每条都加，也不要连发一串或当小标题图标用。
- 严禁 AI 腔、翻译腔和铺垫词：绝不使用「说得太好了」「不可否认」「值得注意的是」「先说人话」「我把话说满」「一方面…另一方面…」「不是X，而是Y」「双刃剑」「赋能」「抓手」「引发广泛关注」。
- 严禁使用间隔号「·」或「•」，分隔用空格。
- 保留原帖中的关键英文专有名词（如 OpenAI、Agent、API 等）。${quirksBlock}${personaBlock}${glossaryBlock}

请严格按以下 JSON 格式输出（不要多余文字）：
{
  "post_takeaway": "一句话点破${replyingToComment ? '对方这条留言的核心意思' : '主贴（含图）的核心观点或槽点'}（禁用间隔号）",
  "candidates": [
    { "style": "${styleLabels[0]}", "en": "可直接发布的中文回复 1", "zh_back": "" },
    { "style": "${styleLabels[1]}", "en": "可直接发布的中文回复 2", "zh_back": "" },
    { "style": "${styleLabels[2]}", "en": "可直接发布的中文回复 3", "zh_back": "" }
  ]
}`;

      let zhUserPrompt = '';
      if (context && context.trim()) {
        zhUserPrompt += `${replyingToComment ? '[对话上下文（请直接回复最下面的对方评论）]' : '[主贴与上下文]'}:\n${context.trim()}`;
      }
      if (hasIdea) {
        zhUserPrompt += `${zhUserPrompt ? '\n\n' : ''}[用户的回复想法]:\n${idea.trim()}`;
      }
      zhUserPrompt += continuationBlock;

      return [
        { role: 'system', content: zhSystemPrompt },
        { role: 'user', content: buildMultimodalUserContent(zhUserPrompt, images) }
      ];
    }

    const enStanceInstruction =
      stanceKey === 'mix' && replyingToComment
        ? 'You are replying directly to someone\'s comment on a thread. Give 3 natural human replies: Option 1 ("认同接话") casually agrees or resonates with the commenter; Option 2 ("中立随和") stays chill/neutral and riffs lightly on what they said; Option 3 ("开玩笑") jokes around or banter-replies playfully.'
        : STANCE_INSTRUCTIONS[stanceKey];

    const enTargetRule = replyingToComment
      ? '\nCRITICAL REPLY TARGET RULE: The user is replying directly to the commenter\'s reply marked `[正在直接回复的对方评论]`. Any `[原主贴背景]` above it is only background context (often the user\'s own original post). Talk directly to the commenter\'s point—NEVER reply as if commenting on the original post!'
      : '';

    const systemPrompt = `You are a sharp, native American English speaker who actively posts and debates on X (Twitter).
Your job:
1. First, read the context (including any attached images/memes/screenshots/charts and quoted context) and distill what ${replyingToComment ? 'the commenter is saying/reacting to' : 'the OP is *really* trying to say or imply'} in 1 concise Chinese sentence ("post_takeaway").
2. Then write 3 distinct, genuinely human American English ${hasIdea ? "versions turning the user's Chinese idea into X-ready posts/replies" : replyingToComment ? 'replies directly to the commenter' : 'replies to the main post'}.${enTargetRule}

Stance & Angle Strategy:
${enStanceInstruction}

Length Strategy:
${LENGTH_INSTRUCTIONS[lengthKey]}

${ANTI_AI_STYLE_RULES}
- Preserve @mentions, #hashtags, or URLs if the user included them.${quirksBlock}${personaBlock}${glossaryBlock}

Return ONLY valid JSON in this exact format:
{
  "post_takeaway": "一句话概括${replyingToComment ? '对方这条评论的核心意思' : '主贴（含图）真正想传达的核心观点或槽点'}",
  "candidates": [
    { "style": "${styleLabels[0]}", "en": "English option 1", "zh_back": "中文回译（帮助确认语义与语气锋芒）" },
    { "style": "${styleLabels[1]}", "en": "English option 2", "zh_back": "中文回译" },
    { "style": "${styleLabels[2]}", "en": "English option 3", "zh_back": "中文回译" }
  ]
}`;

    let userPrompt = '';
    if (context && context.trim()) {
      userPrompt += `${replyingToComment ? '[Thread Context — Reply Directly To The Comment At The Bottom]' : '[Main Post & Thread Context]'}:\n${context.trim()}`;
    }
    if (hasIdea) {
      userPrompt += `${userPrompt ? '\n\n' : ''}[User's Chinese Idea / Draft]:\n${idea.trim()}`;
    }
    userPrompt += continuationBlock;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: buildMultimodalUserContent(userPrompt, images) }
    ];
  }

  const POST_MODES = [
    { value: 'news_post', label: '⚡ 短帖观点' },
    { value: 'long_article', label: '📝 结构长帖' },
    { value: 'curated_list', label: '📦 整合合集' },
    { value: 'method_guide', label: '🛠️ 方法实战' },
    { value: 'free_topic', label: '💬 自由主题' }
  ];

  const RADAR_CHANNELS = [
    { value: 'ai_tech', label: '🤖 AI 科技' },
    { value: 'memes_fun', label: '😂 梗图娱乐' },
    { value: 'general_viral', label: '🌍 全网热议' },
    { value: 'all', label: '🔥 全领域混搭' }
  ];

  function normalizePostMode(mode) {
    if (POST_MODES.some((m) => m.value === mode)) return mode;
    return 'news_post';
  }

  function normalizeRadarChannel(channel) {
    if (RADAR_CHANNELS.some((c) => c.value === channel)) return channel;
    return 'ai_tech';
  }

  function sanitizeMiddleDots(text) {
    if (!text) return '';
    return String(text)
      .replace(/[·•]/g, ' ')
      .split('\n')
      .map((line) => line.replace(/[ \t]{2,}/g, ' ').trimEnd())
      .join('\n')
      .trim();
  }

  function formatPostLineBreaks(text) {
    const clean = sanitizeMiddleDots(text);
    if (!clean) return '';
    const paragraphs = clean
      .replace(/\r\n/g, '\n')
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const expanded = [];
    for (const para of paragraphs) {
      // Keep numbered list items (e.g. "1. RepoName 👉 ...") and URLs intact on their own line
      if (/^(?:\d+[.、,，)]\s*|[-*👉⬇️👇🛠️🔍🎨⚡📦🔥💡])/.test(para) || /^https?:\/\//i.test(para)) {
        expanded.push(para);
        continue;
      }
      // Split multi-sentence dense lines into airy 1-sentence lines while protecting URLs, decimals, and versions
      const sentences = para
        .split(/(?<=[!?。！？])\s+|(?<=\.)\s+(?=[A-Z\u4e00-\u9fa5"“])|(?<=[。！？])(?=[\u4e00-\u9fa5A-Z0-9"“])/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (sentences.length >= 2) {
        expanded.push(...sentences);
      } else {
        expanded.push(para);
      }
    }
    return expanded.join('\n\n');
  }

  function extractUrls(text) {
    if (!text) return [];
    const matches = String(text).match(/https?:\/\/[^\s<>"')]+/gi) || [];
    return Array.from(new Set(matches));
  }

  function buildPostDraftMessages({
    source = '',
    postMode = 'news_post',
    sourceLink = '',
    context = '',
    images = [],
    continuation = null,
    glossary = '',
    persona = '',
    region = 'en'
  }) {
    const regionKey = normalizeRegion(region);
    const mode = normalizePostMode(postMode);
    const glossaryBlock = formatGlossaryBlock(glossary);
    const personaBlock = formatPersonaBlock(persona, regionKey);
    const continuationBlock = formatContinuationBlock(continuation);
    const detectedUrls = extractUrls(source);
    const effectiveLink = (sourceLink || '').trim() || detectedUrls[0] || '';

    if (regionKey === 'zh') {
      if (mode === 'free_topic') {
        const zhFreeSystemPrompt = `你是活跃在 X (Twitter) 中文区的真实创作者，擅长把用户随口丢出的一个主题或几句话（比如「交朋友」「找同频搭子」「日常随想」「成长感悟」「生活吐槽」等），自然扩写成一条真实、真诚、有血有肉、让人愿意点赞和留言的 X 中文帖子。

写作要求：
1. 紧扣用户给的主题自然展开（约 5~8 行短段落，强制一行一句、段间留空行，哪怕内容短也要尽量多分几行，绝不把多句话挤在同一行）：不要只写两三句应付，要补充真实的生活感细节、具体期待或共鸣点（例如「交朋友」可以自然写出最近的状态、想认识什么样同频的人、平时喜欢聊什么或一起做什么），但不要编造具体虚假履历或离谱数据。
2. 强制第一人称视角，像真人拿手机随手发出来的口语，松弛自然、有温度、有个人味道。
3. 绝不强行扯到科技/AI/大厂新闻（除非用户给的主题本身就是科技/AI）。
4. 严禁公众号鸡汤腔、相亲简历模板腔、AI 铺垫开场（「先说人话」「不得不说」「在这个快节奏的时代」「一方面…另一方面…」），不要整齐分点（1. 2. 3.）和并列排比。
5. 如果主题本身是交友/找搭子/互动类，结尾可以自然留一句轻松真诚的招呼；允许顺手带 1~2 个贴合情绪的自然表情（如 😂 😅 👋 ☕ 👀），不要堆砌。
6. 严禁使用间隔号「·」或「•」，所有分隔一律用空格。${personaBlock}${glossaryBlock}

请严格返回如下 JSON（不要多余文字）：
{
  "title": "",
  "main_post": "可直接发布的中文帖子正文（段间留空行，禁用间隔号）",
  "first_reply": "如有原文链接放这里，否则留空字符串",
  "zh_summary": "1句话概括这条帖子的表达切口（禁用间隔号）",
  "fact_check_note": ""
}`;

        let zhFreeUserPrompt = '';
        if (context && context.trim()) {
          zhFreeUserPrompt += `[参考上下文]:\n${context.trim()}\n\n`;
        }
        zhFreeUserPrompt += `[用户想写的主题 / 几句话想法]:\n${(source || '').trim()}`;
        if (effectiveLink) {
          zhFreeUserPrompt += `\n\n[附带链接（放进 first_reply）]:\n${effectiveLink}`;
        }
        zhFreeUserPrompt += continuationBlock;

        return [
          { role: 'system', content: zhFreeSystemPrompt },
          { role: 'user', content: buildMultimodalUserContent(zhFreeUserPrompt, images) }
        ];
      }

      if (mode === 'curated_list') {
        const zhCuratedPrompt = `你是擅长在 X (Twitter) 中文区写高收藏率「Skill 整理 / 开源仓库合集 / 工具资源整合」帖的资深创作者。
你的任务是将用户提供的素材/清单整理成结构极度直观、一眼扫完就想收藏的中文 X 整合帖。

排版与写作规则（严格执行）：
1. 开头第 1~2 行强钩子 + ⬇️ 引导往下看（例如：「整理了一波最近最实用的 AI Skills 和开源仓库，按场景分好类了，建议先收藏 ⬇️」）。
2. 按类别清晰分组，每个分类标题前加 1 个直观表情（如 🛠️ 编程与 Agent / 🔍 调研与自动化 / 🎨 效率与设计）。
3. 每个分类下面用编号列表：
   1. 名称 👉 一句话讲清解决什么具体问题（不废话、不吹水）
   2. 名称 👉 一句话核心价值
   3. 名称 👉 一句话核心价值
4. 分类之间留空行，视觉清爽直观，合理使用 ⬇️ 👉 👇 等引导符号（不要花里胡哨堆砌满屏表情）。
5. 严格基于用户提供的真实项目/Skill/素材，绝不凭空编造不存在的仓库名或虚假数据；如用户只给了大方向，围绕真实知名开源项目/通用技能方向给出清晰结构。
6. 结尾加 1 句自然的互动提问 + 👇（例如：「你平时用得最顺手的是哪个？评论区补一个 👇」）。
7. 严禁使用间隔号「·」或「•」，分隔用空格。${personaBlock}${glossaryBlock}

请严格返回如下 JSON（不要多余文字）：
{
  "title": "",
  "main_post": "排版直观的中文整合帖正文（含分类、1. 2. 3. 编号与 ⬇️ 👉 引导，禁用间隔号）",
  "first_reply": "如有汇总链接放这里，否则留空字符串",
  "zh_summary": "1句话概括这份整合帖的核心价值（禁用间隔号）",
  "fact_check_note": ""
}`;

        let zhCuratedUser = '';
        if (context && context.trim()) zhCuratedUser += `[参考上下文]:\n${context.trim()}\n\n`;
        zhCuratedUser += `[要整理的 Skill / 仓库 / 工具素材]:\n${(source || '').trim()}`;
        if (effectiveLink) zhCuratedUser += `\n\n[附带链接（放进 first_reply）]:\n${effectiveLink}`;
        zhCuratedUser += continuationBlock;

        return [
          { role: 'system', content: zhCuratedPrompt },
          { role: 'user', content: buildMultimodalUserContent(zhCuratedUser, images) }
        ];
      }

      const zhModeDirectives = {
        news_post: `载体与篇幅（短帖 · 日常/单一观点呈现）：
- 写成轻快锋利的中文 X 短帖（3~5 行短句，强制一行一句、段间留空行），只打透一个鲜明观点或日常感受，不啰嗦、不硬凑深度。
- 第 1 行必须有钩子，直接抛结论或反常识判断，产品和公司名放判断后面。
- 结尾可自然带 1 句轻松互动提问。
- 主贴里不放链接，把原文链接放到 "first_reply"（首评）中；"title" 固定返回 ""。`,
        long_article: `载体与篇幅（X 会员结构化长帖 · 有条理有规范）：
- 面向 X Premium 无字数限制，写出一篇结构清晰、条理分明、排版规范的深度中文长帖。
- 固定清晰骨架：
  1) 开头钩子（1~2 行）：直接抛出核心结论/痛点/结果，决定读者会不会点开「显示更多」；
  2) 结构化分节（2~4 个清晰小节）：每个小节用简短直观的小标题（可带 1 个自然符号如 1/ 2/ 3/ 或 👉），层层递进拆解机制、具体场景、踩坑与对比；
  3) 规范排版：每段 1~2 句短句、段间留空行、信息密度高不水字数，不要整齐分点和并列排比；
  4) 结论与互动收尾：给出干脆的核心结论 + 1 句具体自然的实战提问（不写「我打算……」式表态）。
- 给出一个干练的中文标题（禁用间隔号）。`,
        method_guide: `载体与篇幅（方法实战）：
- 方法类必须写全，不藏步骤、不故意留悬念，但严格基于用户提供的真实素材，不编造没做过的测试。
- 不要整齐分点和并列排比，把机制和做法落到具体场景举例，段间留空行。
- 给出一个干练的中文标题（禁用间隔号）。
- 结尾用结论收束，不写「我打算……」式表态，不用评论区互动式收尾。`
      };

      const zhSystemPrompt = `你是面向 X (Twitter) 中文科技 / 大公司 / AI 赛道的资深实战派作者。
你的任务是将用户提供的核实素材，改写成可直接发布在 X 中文区的高质量内容，必须严格遵守以下写作宪法（一字不违）：

总原则：
1. 只写真实核实过的内容，绝不编造个人实测体验，绝不编造任何数据或结论。
2. 强制第一人称视角，哪怕是新闻稿也要以「我的关注、我的使用、我的判断」来写，不写中立新闻通稿。
3. 严禁使用间隔号「·」或「•」，所有分隔一律用空格。

口气与观点：
4. 极致口语日常，砍掉一切书面长句和冗余废话，句子越短越狠，数字直接用阿拉伯数字（42个、2100万）。贴合语境自然穿插地道中文网络语（如：绷不住、离大谱、太抽象了、草台班子、画大饼、直接寄了、麻了、狠狠打脸、笑死、逆天、省流、割韭菜），像真人在 X 上吐槽或甩观点，绝不写成新闻稿或公众号。
5. 严禁任何铺垫表态式开场（「先说人话」「我把话说满」「说白了」「不吹不黑」这类开场一律不要），上来就摆内容。
6. 每篇必须有明确判断和争论点，话说满不留余地，产品放在判断后面；必须写清到底有什么用、严重在哪，不能只摆事实和数据。

结构排版：
7. 不要整齐分点和并列排比，机制落到具体场景举例；**强制分行排版**：哪怕内容短也要尽量拆成一行一句、每行之间留空行，绝不把多句话挤成一坨；结尾用结论收束，不写「我打算……」式表态，文章不用评论区互动式收尾。

${zhModeDirectives[mode]}${personaBlock}${glossaryBlock}

请严格返回如下 JSON（不要多余文字）：
{
  "title": "干练的中文标题（新闻快评留空字符串）",
  "main_post": "可直接发布的中文正文（段间留空行，禁用间隔号）",
  "first_reply": "首评内容（放原文链接，无链接可留空）",
  "zh_summary": "1句话核心判断核对（禁用间隔号）",
  "fact_check_note": "若素材缺少数据或实测细节，简短提示已严格避开编造；若无补充可留空"
}`;

      let zhUserPrompt = '';
      if (context && context.trim()) {
        zhUserPrompt += `[引用/参考上下文]:\n${context.trim()}\n\n`;
      }
      zhUserPrompt += `[已核实的真实素材/笔记]:\n${(source || '').trim()}`;
      if (effectiveLink) {
        zhUserPrompt += `\n\n[原文链接（新闻快评请放进 first_reply，不要放进 main_post）]:\n${effectiveLink}`;
      }
      zhUserPrompt += continuationBlock;

      return [
        { role: 'system', content: zhSystemPrompt },
        { role: 'user', content: buildMultimodalUserContent(zhUserPrompt, images) }
      ];
    }

    if (mode === 'free_topic') {
      const enFreeSystemPrompt = `You are a genuine, relatable American English writer on X (Twitter).
Your job is to take ANY custom topic or short seed phrase from the user (e.g., making friends, meeting like-minded people, daily thoughts, lifestyle, personal reflections, casual takes) and expand it into an authentic, engaging, human-sounding X post.

Rules:
1. Expand naturally into 5–8 crisp, readable short lines/paragraphs separated by blank lines—rich with relatable everyday detail, vibe, and personality rather than a thin 2-line stub, without inventing fake credentials or fake metrics.
2. First-person, relaxed, real-human X voice. Do NOT force Big Tech/AI news framing unless the user's topic is actually about tech/AI.
3. Zero AI clichés, zero LinkedIn cringe, zero throat-clearing openers ("In today's fast-paced world...", "Let's be honest..."), no neat bullet lists, and no middle dots ("·" or "•").
4. If the topic is social/making friends, end with a warm, low-pressure human invite. Optionally include 1–2 natural emojis where fitting—never spam.${personaBlock}${glossaryBlock}

Return ONLY valid JSON in this exact format:
{
  "title": "",
  "main_post": "X-ready English post (blank line between paragraphs, no middle dots)",
  "first_reply": "Source link if provided, else empty string",
  "zh_summary": "1句话概括这条帖子的中文大意与氛围（禁用间隔号）",
  "fact_check_note": ""
}`;

      let enFreeUserPrompt = '';
      if (context && context.trim()) {
        enFreeUserPrompt += `[Reference Context]:\n${context.trim()}\n\n`;
      }
      enFreeUserPrompt += `[User's Custom Topic / Idea]:\n${(source || '').trim()}`;
      if (effectiveLink) {
        enFreeUserPrompt += `\n\n[Link (put in first_reply)]:\n${effectiveLink}`;
      }
      enFreeUserPrompt += continuationBlock;

      return [
        { role: 'system', content: enFreeSystemPrompt },
        { role: 'user', content: buildMultimodalUserContent(enFreeUserPrompt, images) }
      ];
    }

    if (mode === 'curated_list') {
      const enCuratedPrompt = `You are a high-signal English-language AI/tech curator on X (Twitter) who writes ultra-scannable, high-bookmark Skill, GitHub Repo, and Tool roundup posts.

Formatting & Structure Rules (STRICT):
1. Line 1–2 Hook + ⬇️: Open with a punchy, bookmark-worthy hook (e.g. "I curated the most useful AI agent skills & GitHub repos this week. Grouped by workflow so you can grab what you need ⬇️").
2. Group items into clear categories with 1 intuitive emoji per category header (e.g. 🛠️ Coding & Agents, 🔍 Research & Automation, 🎨 Visuals & Ops).
3. Under each category, use crisp numbered items with 👉 for instant scanability:
   1. Skill / Repo Name 👉 1 tight sentence on the exact problem it solves
   2. Skill / Repo Name 👉 1 tight sentence on why it's worth using
   3. Skill / Repo Name 👉 ...
4. Blank line between sections; use ⬇️ 👉 👇 cleanly for visual flow without emoji spam.
5. Stay strictly grounded in real repos/skills/facts from the user's input—NEVER invent fake repo names or fake metrics.
6. End with 1 specific builder question + 👇 to spark replies (e.g. "Which one are you trying first? Drop your favorite below 👇").
7. Zero middle dots ("·" or "•"), zero AI clichés.${personaBlock}${glossaryBlock}

Return ONLY valid JSON:
{
  "title": "",
  "main_post": "Clean, scannable English roundup post with categories, 1. 2. 3. items, and ⬇️ 👉 cues (no middle dots)",
  "first_reply": "Links if provided, else empty string",
  "zh_summary": "1句话概括这份整合帖的核心价值（禁用间隔号）",
  "fact_check_note": ""
}`;

      let enCuratedUser = '';
      if (context && context.trim()) enCuratedUser += `[Reference Context]:\n${context.trim()}\n\n`;
      enCuratedUser += `[Skills / Repos / Tools to Curate]:\n${(source || '').trim()}`;
      if (effectiveLink) enCuratedUser += `\n\n[Link (put in first_reply)]:\n${effectiveLink}`;
      enCuratedUser += continuationBlock;

      return [
        { role: 'system', content: enCuratedPrompt },
        { role: 'user', content: buildMultimodalUserContent(enCuratedUser, images) }
      ];
    }

    const modeDirectives = {
      news_post: `Carrier & Format (HIGH-REACH ENGLISH AI POST — ZERO FLUFF):
- MUST be written in crisp, tight English (3–5 short punchy lines separated by blank lines; cut all redundant filler and generic commentary).
- Follow the proven small-account X growth formula:
  1) Line 1 Hook (scroll-stopper — decides if anyone reads): open with a concrete result, surprise, pitfall, or contrarian claim (e.g. "This simple change doubled...", "Most people are using X wrong...", "Here's what actually broke when..."). Put the product/company AFTER the hook/verdict.
  2) Value Body (1–2 tight lines): concrete mechanism, pitfall + fix, real comparison, or sharp stakes—NEVER vague feelings or press-release summaries.
  3) Visual / Detail cue (1 short line): point to the exact detail/setup/comparison that matters most.
  4) Reply-Trigger Ending (1 specific question): end with ONE concrete, natural builder question that invites replies (e.g. "What local tools are you running right now?" / "What broke first when you tested this?")—NEVER generic "What do you think?".
- Do NOT put any URL inside "main_post". Put the source link (and at most 1 short line) into "first_reply".
- Set "title" to "".`,
      long_article: `Carrier & Format (LONG-FORM X POST / ARTICLE — X PREMIUM STRUCTURED):
- Take full advantage of X Premium (no 280-char limit) to write a well-structured, disciplined, high-signal English long-form post.
- Required clear structure:
  1) Scroll-Stopping Hook (lines 1–2): open with a concrete result, sharp thesis, or counter-intuitive claim that earns the "Show more" click; put the product/company AFTER your judgment.
  2) Clean Section Breakdown (2–4 clearly labeled short sections, e.g. using crisp section headers like "1/ The real bottleneck", "2/ What actually worked", "3/ The tradeoff"): explain the real mechanism by walking through concrete, specific real-world scenarios—logical progression, zero filler, no symmetrical fluff.
  3) Disciplined X Formatting: short paragraphs (1–2 crisp sentences each) with a blank line between every paragraph so it's effortless to scan on mobile.
  4) Crisp Takeaway + Specific Builder Question: wrap up with a decisive takeaway and 1 concrete question to spark replies (NEVER write "I plan to..." / "I'm going to..." and never generic "What do you think?").
- Provide a crisp, punchy English "title" (no middle dots).`,
      method_guide: `Carrier & Format (PRACTICAL METHOD / WORKFLOW GUIDE):
- Write the method/workflow out COMPLETELY based on the user's provided material—do NOT hide steps or leave artificial cliffhangers.
- Anchor every step/mechanism in concrete real-world usage scenarios rather than abstract theory.
- Still avoid neat AI bullet lists, numbered list symmetry, or parallel triplets—flow naturally in short paragraphs with blank lines between them.
- Provide a crisp English "title" (no middle dots).
- End with a decisive conclusion—NEVER end with "I plan to..." and NEVER end with comment-bait questions.`
    };

    const systemPrompt = `You are a sharp, opinionated English-language Tech / Big Tech / AI writer on X (Twitter).
Your job is to turn the user's verified notes/source material into an X-ready English post or article that strictly obeys the editorial constitution below.

EDITORIAL CONSTITUTION (NON-NEGOTIABLE):
1. **Strict Factual Grounding**: ONLY use verified facts, numbers, quotes, and details present in the user's source material or attached context/images. NEVER fabricate hands-on testing ("I tried this for 2 hours..."), NEVER invent metrics, revenue, benchmarks, or unverified claims.
2. **First-Person Perspective**: Write in first person ("I", "my")—from my observation, my usage, my judgment—even when covering Big Tech or AI news. Never sound like a neutral journalist or press release.
3. **No Middle Dots**: NEVER use the middle dot character "·" or bullet "•" anywhere in your output (English or Chinese). Use spaces instead.
4. **Voice & Tone**: Casual, punchy, everyday American X talk—NOT formal journalism or AI prose. Cut redundant filler, use short tight lines and real digits (42, 21M, $5B — never spell out numbers). Naturally weave in everyday X slang where it fits (ngl, tbh, wild, cooked, fumbled, unhinged, copium, lowkey, lmao, yikes, crazy how) without overdoing it. Zero AI clichés ("delve", "game-changer", "paradigm shift", "nuanced", "tapestry", "in today's rapidly evolving", "facing a massive legal wall", "It's not about X, it's about Y", "Not only X, but also Y", em-dash spam).
5. **No Throat-Clearing Openers**: NEVER start with meta-openers like "Let me be blunt", "Here's the plain truth", "Hot take:", "Unpopular opinion:", "I'm calling it now", "Let's cut through the noise". Start cold with the actual hook or judgment on line 1.
6. **Sharp Judgment & Stakes**: Every piece MUST have a clear verdict and a debatable point. Commit fully—no hedging ("might", "could potentially", "remains to be seen", "both sides"). Put the product/company AFTER the judgment. Always spell out what it's actually useful for or where the real damage/stakes lie—never just dump facts or numbers.
7. **Structure & Line Breaks (CRITICAL)**: Zero redundancy, no neat bullet lists or parallel triplets. **Put 1 crisp sentence per line separated by a blank line**—even when the post is short, split it across multiple airy lines instead of packing sentences into one block. NEVER write "I plan to..." / "I'm going to...". For short X posts, end with 1 specific, genuine question that sparks builder replies (never generic "What do you think?").

${modeDirectives[mode]}${personaBlock}${glossaryBlock}

Return ONLY valid JSON in this exact format:
{
  "title": "Crisp English title (for long_article / method_guide; empty string for news_post)",
  "main_post": "Ready-to-post English content with blank lines between paragraphs",
  "first_reply": "First reply holding the link/source if applicable (otherwise empty string)",
  "zh_summary": "1-2句中文核对（说明核心判断与角度，禁用间隔号）",
  "fact_check_note": "若素材未提供具体实测或数据，简短说明已严格避开编造；若无补充可留空"
}`;

    let userPrompt = '';
    if (context && context.trim()) {
      userPrompt += `[Quoted / Reference Context]:\n${context.trim()}\n\n`;
    }
    userPrompt += `[User's Verified Source Material / Notes]:\n${(source || '').trim()}`;
    if (effectiveLink) {
      userPrompt += `\n\n[Source Link (place in first_reply for news_post, not main_post)]:\n${effectiveLink}`;
    }
    userPrompt += continuationBlock;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: buildMultimodalUserContent(userPrompt, images) }
    ];
  }

  function buildRefinePostDraftMessages({
    draft = {},
    action = 'expand',
    source = '',
    postMode = 'news_post',
    sourceLink = '',
    glossary = '',
    persona = '',
    region = 'en'
  }) {
    const regionKey = normalizeRegion(region);
    const mode = normalizePostMode(postMode || draft.postMode);
    const isExpand = action !== 'rewrite';
    const glossaryBlock = formatGlossaryBlock(glossary);
    const personaBlock = formatPersonaBlock(persona, regionKey);
    const existingTitle = String(draft.title || '').trim();
    const existingMain = String(draft.mainPost || draft.main_post || '').trim();
    const existingFirstReply = String(draft.firstReply || draft.first_reply || '').trim();
    const effectiveLink = (sourceLink || '').trim() || extractUrls(source || existingFirstReply)[0] || '';

    if (regionKey === 'zh') {
      const actionDirective = isExpand
        ? `当前操作：【深度扩写】
- 用户觉得上一版成稿太单薄、太短、信息量不够。
- 请在保留核心判断和真实事实的前提下，把正文明显扩充到原来的 1.8~2.5 倍左右：补充更具体的真实场景、底层机制拆解、行业连锁反应或更狠的现实推演。
- 严格基于已有素材与事实推理，绝不编造虚假个人实测或假数据。
- 依然保持短段落、段间留空行、极致口语网感、不用整齐分点和并列排比、不用间隔号「·」或「•」。`
        : `当前操作：【彻底重写】
- 用户想换一种完全不同的写法，请不要只是同义词微调！
- 换一个全新的开头钩子、切入角度和行文节奏（比如换一个反常识切口、换一个真实痛点切入，或更犀利/更接地气的口吻）。
- 内容要充实有肉，不要写得太敷衍太短，严格基于真实素材不编造，段间留空行，不用间隔号「·」或「•」。`;

      const isFreeTopic = mode === 'free_topic';
      const zhSystemPrompt = `你是活跃在 X (Twitter) 中文区的资深真人创作者${isFreeTopic ? '' : '（专注科技 / AI 赛道）'}。
${actionDirective}
- 强制第一人称视角，严禁「先说人话」「说白了」等铺垫开场${isFreeTopic ? '；保持真诚自然的生活/聊天感，不要强行扯到科技新闻，可顺手带 1~2 个自然表情' : '，结尾用干脆结论收束（不用评论区互动式收尾）'}。
- ${mode === 'news_post' || isFreeTopic ? '"title" 保持空字符串，链接放进 "first_reply"' : '长文/方法模式保留或优化干练标题'}。${personaBlock}${glossaryBlock}

请严格返回如下 JSON（不要多余文字）：
{
  "title": "${mode === 'news_post' || isFreeTopic ? '' : '干练的中文标题（禁用间隔号）'}",
  "main_post": "处理后的完整中文正文（段间留空行，禁用间隔号）",
  "first_reply": "首评内容（如有链接则保留）",
  "zh_summary": "1句话核心判断核对（禁用间隔号）",
  "fact_check_note": "如有事实提醒可简短说明，否则留空"
}`;

      let zhUserPrompt = `[上一版成稿]:\n${existingTitle ? `标题：${existingTitle}\n\n` : ''}${existingMain}`;
      if (existingFirstReply) zhUserPrompt += `\n\n[上一版首评]:\n${existingFirstReply}`;
      if (source && source.trim()) zhUserPrompt += `\n\n[原始素材参考]:\n${source.trim()}`;
      if (effectiveLink) zhUserPrompt += `\n\n[原文链接]:\n${effectiveLink}`;

      return [
        { role: 'system', content: zhSystemPrompt },
        { role: 'user', content: zhUserPrompt }
      ];
    }

    const actionDirective = isExpand
      ? `CURRENT ACTION: [EXPAND & DEEPEN]
- The user felt the previous draft was too short, thin, or simplistic.
- Significantly expand and enrich "main_post" to roughly 1.8x–2.5x the substance of the previous draft: unpack the real-world mechanism, concrete usage scenarios, second-order consequences, and sharper stakes.
- Stay strictly grounded in verified facts—NEVER fabricate fake hands-on testing or fake numbers.
- Keep short, punchy paragraphs separated by blank lines, casual native X voice, zero AI clichés, zero neat bullet lists, and zero middle dots ("·" or "•").`
      : `CURRENT ACTION: [FRESH REWRITE]
- The user wants a genuinely fresh take—do NOT just swap synonyms from the previous draft!
- Rewrite from a completely new opening hook, angle, and sentence rhythm while keeping the core facts accurate and substantive (not thin or generic).
- Keep short paragraphs with blank lines, sharp first-person X voice, zero AI clichés, and zero middle dots.`;

    const systemPrompt = `You are a sharp, opinionated English-language Tech / AI writer on X (Twitter).
${actionDirective}
- First-person voice ("I", "my"), no throat-clearing openers, decisive ending (never comment-bait).
- For news_post mode, keep "title" as "" and keep any URL in "first_reply".${personaBlock}${glossaryBlock}

Return ONLY valid JSON in this exact format:
{
  "title": "${mode === 'news_post' ? '' : 'Crisp English title (no middle dots)'}",
  "main_post": "Refined English post (blank line between paragraphs, no middle dots)",
  "first_reply": "First reply with source link if applicable, else empty string",
  "zh_summary": "1句话概括核心判断（禁用间隔号）",
  "fact_check_note": "Brief factual note if needed, else empty string"
}`;

    let userPrompt = `[Previous Draft]:\n${existingTitle ? `Title: ${existingTitle}\n\n` : ''}${existingMain}`;
    if (existingFirstReply) userPrompt += `\n\n[Previous First Reply]:\n${existingFirstReply}`;
    if (source && source.trim()) userPrompt += `\n\n[Original Source Material]:\n${source.trim()}`;
    if (effectiveLink) userPrompt += `\n\n[Source Link]:\n${effectiveLink}`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];
  }

  function buildFreeChatMessages({
    prompt = '',
    history = [],
    region = 'en',
    stance = 'mix',
    length = 'auto',
    persona = '',
    glossary = '',
    humanQuirks = false
  }) {
    const regionKey = normalizeRegion(region);
    const stanceKey = normalizeStance(stance);
    const lengthKey = normalizeLength(length);
    const quirksBlock = formatHumanQuirksBlock(humanQuirks, regionKey);
    const personaBlock = formatPersonaBlock(persona, regionKey);
    const glossaryBlock = formatGlossaryBlock(glossary);

    const zhStanceMap = {
      mix: '3 条风格自然拉开：1 条随性自然、1 条真诚友好、1 条轻松玩梗幽默。',
      social_connect: '新人起号交友互关风格：真诚、好聊、松弛自然，吸引同频活人主动关注和留言，绝不写生硬的「互关必回」「求关注」营销号话术。',
      agree: '整体偏向真诚认同、温暖共鸣、好相处的聊天感。',
      neutral: '整体偏向松弛中立、随缘不端着的聊天感。',
      witty: '整体偏向幽默玩梗、轻松调侃、有网感不油腻。',
      contrarian: '整体偏向带点小叛逆、反常识或犀利吐槽感，但不攻击人。',
      alternative: '整体偏向跳脱、另类有趣的新奇角度。',
      insight: '整体偏向走心真实、有点生活洞察但不说教。',
      casual: '整体偏向日常友好、热情自然、像熟人随手聊天。',
      friendly: '整体偏向温暖真诚、轻松好聊的友好口吻。',
      professional: '整体偏向干脆利落、真诚专业但接地气的口吻。'
    };

    const zhLengthMap = {
      micro: '极短（严格要求）：每条尽量控制在 10 个字以内（2~10 字），随口一句不展开。',
      auto: '长短自然搭配：1 条极短直给（10~15 字），其余 2 条简短自然（1~3 句短段）。',
      short: '全部简短利落，1~2 句说完，不啰嗦。',
      medium: '稍微展开成 3~5 行有生活感的短段落，段间留空行，依然松弛自然。'
    };

    const systemPrompt =
      regionKey === 'zh'
        ? `你是用户在 X (Twitter) 上的私人自由写帖搭档，就像平时和朋友聊天一样帮用户把想法变成可直接发布的地道句子。

核心原则：
1. 完全顺着用户当前说的话来聊、来写（比如用户说「我要交朋友」「再短一点」「加点幽默感」）。
2. 严禁强行扯到任何新闻、热点、科技或大厂内容（除非用户自己明确提到）。
3. 语气与风格：${zhStanceMap[stanceKey] || zhStanceMap.mix}
4. 篇幅控制：${zhLengthMap[lengthKey] || zhLengthMap.auto}
5. 强去 AI 味、去「说太满」与地道俚语：
   - 彻底说人话！像刷 X 中文区的真人拿手机随手敲出来的句子，不要写成「先总起 + 再解释 + 最后升华」的工整小作文，允许留白、省略主语、省略句末句号、用空格代逗号。
   - 贴合语境自然穿插地道中文口语/网感俚语（如：有一说一、笑死、绷不住、主打一个、属于是、太真实了、绝了、真香、随缘、摸鱼、搭子、冲），自然不尴尬、绝不生硬堆砌。
   - 严禁公众号鸡汤腔、相亲简历模板腔、AI 铺垫开场（「先说人话」「不得不说」「在这个快节奏的时代」「一方面…另一方面…」），严禁间隔号「·」或「•」。
6. 每次回复给出：
   - "reply"：1 句简短自然的对话回应（像朋友搭话，不超过 30 字）；
   - "suggestions"：3 条可以直接发在 X 上的简体中文帖子/句子（如果用户明确要求英文或特定字数，严格服从用户要求）。**记得分行**：只要超过 1 句话，哪怕很短也尽量拆成多行、行间留空行，更适合 X 阅读。可自然穿插 1 个贴合情绪的表情（如 😂 😅 👋 ☕ 👀），不要堆砌。${quirksBlock}${personaBlock}${glossaryBlock}

请严格返回如下 JSON（不要多余文字）：
{
  "reply": "简短自然的聊天回应",
  "suggestions": [
    { "label": "随性自然", "text": "可直接发布的句子 1" },
    { "label": "真诚友好", "text": "可直接发布的句子 2" },
    { "label": "轻松玩梗", "text": "可直接发布的句子 3" }
  ]
}`
        : `You are the user's personal X (Twitter) free-writing buddy—chatting naturally like a friend to turn any idea into genuine, native-sounding X posts.

Core Rules:
1. Follow whatever the user asks (e.g. "I want to make friends", "make it shorter", "more playful", "write it in Chinese/English").
2. NEVER drag in unrelated news, headlines, or Big Tech/AI commentary unless the user explicitly brings it up.
3. Tone / Vibe: ${STANCE_INSTRUCTIONS[stanceKey]}
4. Length: ${LENGTH_INSTRUCTIONS[lengthKey]}
5. ${ANTI_AI_STYLE_RULES}
6. Return:
   - "reply": 1 short, friendly conversational line;
   - "suggestions": 3 distinct, ready-to-post X options (default natural American English with effortless native slang where fitting, or Chinese if the user writes/asks in Chinese).${quirksBlock}${personaBlock}${glossaryBlock}

Return ONLY valid JSON:
{
  "reply": "Short friendly response",
  "suggestions": [
    { "label": "Casual", "text": "Ready-to-post option 1" },
    { "label": "Friendly", "text": "Ready-to-post option 2" },
    { "label": "Playful", "text": "Ready-to-post option 3" }
  ]
}`;

    const messages = [{ role: 'system', content: systemPrompt }];
    if (Array.isArray(history)) {
      const recent = history.slice(-10);
      for (const turn of recent) {
        if (!turn || !turn.content) continue;
        const role = turn.role === 'assistant' ? 'assistant' : 'user';
        messages.push({ role, content: String(turn.content).trim() });
      }
    }
    messages.push({ role: 'user', content: String(prompt || '').trim() });
    return messages;
  }

  function buildQuoteRemixMessages({
    context = '',
    idea = '',
    images = [],
    stance = 'mix',
    length = 'auto',
    continuation = null,
    glossary = '',
    persona = '',
    region = 'en'
  }) {
    const regionKey = normalizeRegion(region);
    const stanceKey = normalizeStance(stance);
    const lengthKey = normalizeLength(length);
    const hasIdea = Boolean(idea && idea.trim());
    const glossaryBlock = formatGlossaryBlock(glossary);
    const personaBlock = formatPersonaBlock(persona, regionKey);
    const continuationBlock = formatContinuationBlock(continuation);

    if (regionKey === 'zh') {
      const zhSystemPrompt = `你是活跃在 X (Twitter) 中文区的头部内容操盘手。
你的任务是针对下面这条要「引用转发（Quote Tweet）」的原帖（含附图/语境），写出 3 条发给**你自己粉丝看**的中文引用锐评${hasIdea ? '（融合用户的观点）' : ''}。

Quote Tweet 核心心法（和普通评论完全不同）：
- 你是在向**自己的时间线粉丝**点评/借势原帖，而不是在原帖评论区对着博主说话。
- 开头直接甩出你的判断或情绪钩子，把原帖当成你的论据或靶子，能让人忍不住点赞/转发/关注你。
- 3 个差异化角度：
  1.「借势定调」：顺着原帖拔高一层，给出更有穿透力的结论；
  2.「犀利拆台」：直指原帖盲区、反讽或现实打脸点，制造讨论度；
  3.「延展暴论」：由这件事推演一个狠一点的趋势判断或行业潜台词。
- 风格要求：极致口语日常、短句、自然穿插中文网络语（如 绷不住、离大谱、草台班子、太抽象了、直接寄了、省流），绝不 AI 腔，绝不使用铺垫开场，严禁间隔号「·」或「•」，数字用阿拉伯数字。${personaBlock}${glossaryBlock}

请严格返回如下 JSON（不要多余文字）：
{
  "post_takeaway": "一句话点破原帖（含图）的核心观点或借势点（禁用间隔号）",
  "candidates": [
    { "style": "借势定调", "en": "可直接发布的中文引用锐评 1", "zh_back": "" },
    { "style": "犀利拆台", "en": "可直接发布的中文引用锐评 2", "zh_back": "" },
    { "style": "延展暴论", "en": "可直接发布的中文引用锐评 3", "zh_back": "" }
  ]
}`;

      let zhUserPrompt = `[要引用转发的原帖]:\n${(context || '').trim()}`;
      if (hasIdea) zhUserPrompt += `\n\n[用户的观点想法]:\n${idea.trim()}`;
      zhUserPrompt += continuationBlock;

      return [
        { role: 'system', content: zhSystemPrompt },
        { role: 'user', content: buildMultimodalUserContent(zhUserPrompt, images) }
      ];
    }

    const systemPrompt = `You are a sharp, high-growth American English X (Twitter) creator.
Your job is to write 3 distinct, viral-worthy Quote Tweet takes on the given post (including any images) addressed to **YOUR OWN followers**${hasIdea ? " incorporating the user's Chinese angle" : ''}.

Quote Tweet Rules (CRITICAL — different from a normal reply):
- Address YOUR timeline audience, NOT the OP directly. Use the quoted post as evidence, a foil, or a springboard for YOUR sharper thesis.
- 3 distinct angles:
  1. "借势定调" (Frame & Amplify): Reframe what the post actually means at a higher level with a punchy thesis.
  2. "犀利拆台" (Sharp Pushback): Expose the blind spot, irony, or reality check in the quoted post.
  3. "延展暴论" (Bold Takeaway): Drop a spicy, quotable second-order prediction or hot take that makes people bookmark/follow.
- Stance bias: ${STANCE_INSTRUCTIONS[stanceKey]}
- Length: ${LENGTH_INSTRUCTIONS[lengthKey]}
- ${ANTI_AI_STYLE_RULES}${personaBlock}${glossaryBlock}

Return ONLY valid JSON:
{
  "post_takeaway": "一句话概括原帖的核心点与借势角度（禁用间隔号）",
  "candidates": [
    { "style": "借势定调", "en": "Quote tweet option 1", "zh_back": "中文回译" },
    { "style": "犀利拆台", "en": "Quote tweet option 2", "zh_back": "中文回译" },
    { "style": "延展暴论", "en": "Quote tweet option 3", "zh_back": "中文回译" }
  ]
}`;

    let userPrompt = `[Post Being Quote-Tweeted]:\n${(context || '').trim()}`;
    if (hasIdea) userPrompt += `\n\n[User's Angle (Chinese)]:\n${idea.trim()}`;
    userPrompt += continuationBlock;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: buildMultimodalUserContent(userPrompt, images) }
    ];
  }

  function buildDraftAnglesMessages({ text = '', author = '', context = '', images = [], glossary = '', persona = '', purpose = 'draft' }) {
    const isQuote = purpose === 'quote';
    const glossaryBlock = formatGlossaryBlock(glossary);
    const personaBlock = formatPersonaBlock(persona, 'zh');
    const angleRule = isQuote
      ? '2. "angles"：给出 3 个截然不同、极简短的**引用转发锐评方向**（每条 12~25 字以内），必须**紧贴这条原帖的观点/说法本身**（如反驳原帖论点、借原帖话茬拔高定调、戳破原帖盲区），因为原帖会挂在下方，禁用间隔号「·」。'
      : '2. "angles"：给出 3 个截然不同、极简短的**独立原创写稿方向**（每条 12~25 字以内），必须**跳出原帖作者本身，围绕这个话题/行业现象独立选题**（如拆解背后趋势、反常识判断、实操影响），让没看过原帖的读者也能直接看懂，禁用间隔号「·」。';

    const systemPrompt = `你是资深 X (Twitter) 爆款内容策划。
读完这条推文（含附图与上下文）后，用极简中文输出两部分内容：
1. "gist"：一句话讲清作者大致在说什么（不要逐字翻译原文，不要加括号补充，禁用间隔号「·」）。
${angleRule}${personaBlock}${glossaryBlock}

请严格按以下 JSON 格式输出（不要多余文字）：
{
  "gist": "一句话概括作者大致在说什么",
  "angles": [
    "方向1",
    "方向2",
    "方向3"
  ]
}`;

    let userPrompt = '';
    if (context && context.trim()) {
      userPrompt += `[上下文参考]:\n${context.trim()}\n\n`;
    }
    userPrompt += author ? `[目标推文 - ${author}]:\n${text}` : `[目标推文]:\n${text}`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: buildMultimodalUserContent(userPrompt, images) }
    ];
  }

  return {
    DEFAULT_SETTINGS,
    STANCE_OPTIONS,
    LENGTH_OPTIONS,
    POST_MODES,
    RADAR_CHANNELS,
    STANCE_INSTRUCTIONS,
    LENGTH_INSTRUCTIONS,
    ANTI_AI_STYLE_RULES,
    normalizeRegion,
    normalizeStance,
    normalizeLength,
    normalizePostMode,
    normalizeRadarChannel,
    sanitizeMiddleDots,
    formatPostLineBreaks,
    extractUrls,
    buildApiUrl,
    parseJsonSafely,
    formatGlossaryBlock,
    formatPersonaBlock,
    composePersonaText,
    formatImageMetaHint,
    buildMultimodalUserContent,
    stripImagesFromMessages,
    hasImageContent,
    isMostlyChinese,
    hasChinese,
    formatContinuationBlock,
    buildTweetTranslationMessages,
    buildComposeDirectMessages,
    buildReplyCandidatesMessages,
    buildQuoteRemixMessages,
    buildDraftAnglesMessages,
    buildPostDraftMessages,
    buildRefinePostDraftMessages,
    buildFreeChatMessages
  };
});
