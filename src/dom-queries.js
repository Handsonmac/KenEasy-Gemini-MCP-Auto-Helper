(function (root) {
  'use strict';

  const D =
    root.GMAH_DEFAULTS ||
    (typeof require === 'function' ? require('../defaults.js') : null);
  const C =
    root.GMAH_DOM_CACHE ||
    (typeof require === 'function' ? require('./dom-cache.js') : null);

  if (!D || !C) {
    throw new Error('GMAH_DEFAULTS and GMAH_DOM_CACHE must be loaded before src/dom-queries.js');
  }

  const {
    getActiveScanContext,
    getTurnTextSnapshot,
    readNodeTextFast,
    isIgnoredAncestor,
    hasAncestorRoleOrTag,
    isInsideMenu,
    isInsideModalDialog,
    isBackgroundOrUnfocused,
    isNodeDisabled,
    isElementVisible,
    isNodeDisplayed,
    isIconOrDecorativeNode,
    extractVisibleLabelText,
    getElementLabel,
    collectSearchRoots,
    queryAllFromRoots,
    containsDeep,
    isNodeBefore
  } = C;

  const INTERACTIVE_SELECTOR = [
    'button',
    '[role="button"]',
    '[role="menuitem"]',
    'a[role="button"]',
    'mat-chip',
    'mat-chip-option',
    'mat-action-chip',
    '.mat-mdc-chip',
    '.mdc-evolution-chip',
    'md-filled-button',
    'md-outlined-button',
    'md-text-button',
    'md-tonal-button',
    'md-elevated-button',
    'mwc-button',
    '[data-test-id*="button"]',
    '[data-test-id*="chip"]',
    '[data-test-id*="continue"]',
    '[data-test-id*="allow"]',
    '[data-test-id*="approve"]',
    '.suggestion-chip',
    '.follow-up-chip'
  ].join(',');

  const APPROVAL_EXTRA_SIBLING_KEYWORDS = [
    'no',
    'not now',
    'skip',
    'block',
    'never',
    '否',
    '暂不',
    '跳过',
    '阻止'
  ];

  const GENERIC_AFFIRMATIVE_CONTINUE_SET = new Set([
    'yes',
    'confirm',
    '是',
    '是的',
    '好',
    '好的',
    '确认',
    '確認',
    '确定',
    '確定',
    'はい'
  ]);

  const GENERIC_SINGLE_ALLOW_SET = new Set([
    '允许',
    '允許',
    '容許',
    '批准',
    '同意',
    'allow',
    'approve',
    'accept',
    'permit',
    '許可',
    '承認'
  ]);

  const EXPLICIT_TRUNCATION_CONTINUE_SET = new Set([
    '继续生成',
    '繼續生成',
    '点击继续',
    '點擊繼續',
    'continue generating',
    'continue generation',
    'click to continue',
    '生成を続ける',
    'クリックして続行'
  ]);

  const NON_CHAT_PATH_RE = /^\/(?:u\/\d+\/)?(?:gems|extensions|saved-info|plugins|updates|sharing|settings|faq|advanced|pricing|about)(?:\/|$)/i;
  const FRESH_CHAT_LANDING_PATH_RE = /^\/(?:u\/\d+\/)?(?:app\/?)?$/i;

  function isNonChatGeminiUrl(url) {
    if (typeof url !== 'string' || !url) return false;
    try {
      const parsed = new URL(url, 'https://gemini.google.com');
      return NON_CHAT_PATH_RE.test(parsed.pathname || '');
    } catch (_) {
      return /gemini\.google\.com\/(?:u\/\d+\/)?(?:gems|extensions|saved-info|plugins|updates|sharing|settings|faq|advanced|pricing|about)(?:\/|$|\?|#)/i.test(
        url
      );
    }
  }

  function isFreshChatLandingUrl(url) {
    if (typeof url !== 'string' || !url) return false;
    try {
      const parsed = new URL(url, 'https://gemini.google.com');
      return FRESH_CHAT_LANDING_PATH_RE.test(parsed.pathname || '');
    } catch (_) {
      return /gemini\.google\.com\/(?:u\/\d+\/)?(?:app\/?)?(?:\?|#|$)/i.test(url);
    }
  }

  const DIALOG_OR_SURVEY_NEGATIVE_SIBLINGS = [
    'no',
    'cancel',
    'delete',
    'remove',
    'deny',
    'reject',
    'dismiss',
    'close',
    'not now',
    '否',
    '不是',
    '取消',
    '删除',
    '刪除',
    '拒绝',
    '拒絕',
    '关闭',
    '關閉',
    '不需要'
  ];

  const STOP_BUTTON_SELECTORS = [
    'button[aria-label*="Stop" i]',
    'button[aria-label*="停止"]',
    'button[aria-label*="取消生成"]',
    'button[aria-label*="终止"]',
    'button[aria-label*="終止"]',
    'button[aria-label*="中止"]',
    'button[aria-label*="Stop generating" i]',
    'button[aria-label*="Stop response" i]',
    '[data-test-id*="stop-button"]',
    '[data-test-id*="stop_button"]',
    'button.stop-button',
    'button.stop',
    '.send-button.stop',
    '[role="button"][aria-label*="Stop" i]',
    '[role="button"][aria-label*="停止"]'
  ];

  const LOADING_SELECTORS = [
    '[aria-busy="true"]',
    '.response-streaming',
    '.streaming-indicator',
    'mat-progress-spinner',
    'mat-progress-bar',
    '.pending-response'
  ];

  const TURN_SELECTORS = [
    'model-response',
    '.model-response',
    '[data-message-author-role="model"]',
    '.response-container',
    'message-content'
  ];

  const ALERT_SELECTORS = [
    '[role="alert"]',
    '.error-message',
    '.quota-warning',
    '.rate-limit-banner',
    'mat-snack-bar-container'
  ];

  const CONNECTING_STATUS_SELECTORS = [
    '[role="status"]',
    '[role="progressbar"]',
    '.tool-call',
    '.tool-execution',
    '.mcp-status',
    '.mcp-tool-call',
    '.connecting',
    '.loading-text',
    '.thinking-indicator',
    'tool-call',
    'mcp-tool-call',
    'mat-expansion-panel-header',
    '[data-test-id*="tool"]',
    '[data-test-id*="mcp"]',
    '[data-test-id*="connect"]',
    '[data-test-id*="progress"]',
    '[data-test-id*="loading"]'
  ];

  const CONNECTING_KEYWORDS = [
    'connecting',
    'connecting to',
    'reconnecting',
    'calling tool',
    'running tool',
    'executing tool',
    'waiting for tool',
    'waiting for mcp',
    'loading mcp',
    '正在连接',
    '正在连接到',
    '重新连接',
    '连接中',
    '連接中',
    '正在連接',
    '正在連線',
    '連線中',
    '正在调用',
    '正在調用',
    '正在运行工具',
    '正在执行工具',
    '等待响应',
    '等待工具',
    '接続中',
    '接続しています',
    'ツールを実行',
    'ツールを呼び出し',
    '応答を待っています'
  ];

  const PROMPT_INPUT_SELECTORS = [
    '.ql-editor[contenteditable="true"]',
    '[contenteditable="true"][role="textbox"]',
    '[contenteditable="true"][aria-label*="prompt" i]',
    '[contenteditable="true"][aria-label*="Gemini" i]',
    '[contenteditable="true"][aria-label*="输入"]',
    '[contenteditable="true"][aria-label*="輸入"]',
    '[contenteditable="true"][aria-label*="入力"]',
    '[contenteditable="true"][aria-label*="消息"]',
    '[contenteditable="true"][aria-label*="訊息"]',
    'textarea[aria-label*="prompt" i]',
    'textarea[aria-label*="Gemini" i]',
    'textarea[aria-label*="输入"]',
    'textarea[aria-label*="輸入"]',
    'textarea[aria-label*="入力"]',
    'textarea.prompt-textarea',
    'textarea'
  ];

  const SEND_BUTTON_SELECTORS = [
    'button.send-button',
    'button.submit',
    'button[aria-label="Send message" i]',
    'button[aria-label="Send prompt" i]',
    'button[aria-label="Send" i]',
    'button[aria-label*="Send message" i]',
    'button[aria-label*="Send prompt" i]',
    'button[aria-label*="Send" i]',
    'button[aria-label="Submit" i]',
    'button[aria-label*="Submit" i]',
    'button[aria-label="提交"]',
    'button[aria-label*="提交"]',
    'button[aria-label="发送"]',
    'button[aria-label="发送消息"]',
    'button[aria-label="发送提示"]',
    'button[aria-label*="发送"]',
    'button[aria-label*="發送"]',
    'button[aria-label="傳送"]',
    'button[aria-label="傳送訊息"]',
    'button[aria-label*="傳送"]',
    'button[aria-label="送信"]',
    'button[aria-label*="送信"]',
    'button[data-test-id*="send-button"]',
    'button[data-test-id*="send_button"]',
    'button[data-test-id*="submit"]',
    '[role="button"][aria-label*="Send" i]',
    '[role="button"][aria-label*="Submit" i]',
    '[role="button"][aria-label*="提交"]',
    '[role="button"][aria-label*="发送"]',
    '[role="button"][aria-label*="發送"]',
    '[role="button"][aria-label*="傳送"]',
    '[role="button"][aria-label*="送信"]',
    '.send-button'
  ];

  const STRONG_FOLLOWUP_PROMPT_CUES = [
    '点下方',
    '点击下方',
    '點下方',
    '點擊下方',
    '是否继续',
    '要我继续',
    '要不要',
    '继续下一步',
    '下一步',
    '需要我',
    '确认没问题',
    '確認沒問題',
    'would you like',
    'shall i',
    'should i',
    'want me to',
    'ready to',
    'proceed',
    'confirm'
  ];

  const FOLLOWUP_PROMPT_OVERRIDE_CUES = ['?', '？'].concat(STRONG_FOLLOWUP_PROMPT_CUES);

  const MISSING_CHIP_CONTINUE_CUES = [
    '是否继续',
    '是否需要继续',
    '要继续吗',
    '可以继续吗',
    '要我继续',
    '要不要继续',
    '需要我继续',
    '继续下一步',
    '进入下一步',
    '开始下一步',
    '执行下一步',
    '进行下一步',
    '下一步吗',
    '下一步？',
    '下一步?',
    '是否开始下一步',
    '是否执行下一步',
    '请确认是否继续',
    '请确认',
    '确认后继续',
    '确认后我将',
    '确认后我',
    '确认后直接',
    '确认无误后',
    '如果没问题',
    '如无异议',
    '是否现在执行',
    '要现在执行吗',
    '是否立即执行',
    '需要我立即',
    '要我立即',
    '需要我执行',
    '需要我修改',
    '需要我更新',
    '可以开始了吗',
    '开始执行吗',
    '继续执行吗',
    '下一轮直接',
    '回复继续',
    '回复「继续」',
    '回复 「继续」',
    '回复“继续”',
    '回复 “继续”',
    '回我继续',
    '回我「继续」',
    '回我“继续”',
    '回复我继续',
    '回复我「继续」',
    '直接回继续',
    '直接回「继续」',
    '请直接回复继续',
    '请直接回复「继续」',
    '请直接回复 「继续」',
    '回复「好」',
    '回复好',
    '回复是',
    '输入继续',
    '输入「继续」',
    '发送继续',
    '发送「继续」',
    '发「继续」',
    '告诉我是否继续',
    '是否需要我继续',
    '接下来继续',
    '继续吗',
    '继续？',
    '继续?',
    '要唔要继续',
    '继续唔继续',
    '是否繼續',
    '是否需要繼續',
    '要繼續嗎',
    '可以繼續嗎',
    '要我繼續',
    '要不要繼續',
    '需要我繼續',
    '繼續下一步',
    '進入下一步',
    '開始下一步',
    '執行下一步',
    '下一步嗎',
    '下一步？',
    '請確認',
    '是否開始下一步',
    '是否執行下一步',
    '請確認是否繼續',
    '確認後繼續',
    '回覆繼續',
    '回覆「繼續」',
    '回覆 「繼續」',
    '請直接回覆繼續',
    '請直接回覆「繼續」',
    '請直接回覆 「繼續」',
    '輸入繼續',
    '繼續嗎',
    '繼續？',
    '繼續?',
    'would you like me to continue',
    'would you like me to proceed',
    'would you like to continue',
    'would you like to proceed',
    'do you want me to continue',
    'do you want me to proceed',
    'shall i continue',
    'shall i proceed',
    'should i continue',
    'should i proceed',
    'want me to continue',
    'want me to proceed',
    'proceed to the next',
    'move on to the next',
    'continue with the next',
    'ready for the next step',
    'ready to proceed',
    'let me know if you want me to continue',
    'let me know if you would like me to continue',
    "let me know if you'd like me to proceed",
    'say continue',
    'type continue',
    'reply continue',
    'reply "continue"',
    'please reply "continue"',
    'confirm to proceed',
    '「続行」と返信',
    '「続ける」と返信',
    '続けますか',
    '続行しますか',
    '次のステップに進みますか'
  ];

  const MISSING_CHIP_CONTINUE_RE =
    /(?:(?:回复我?|回覆我?|回我|直接回(?:复|覆)?|输入|輸入|发送|發送|发给我|發給我)\s*[「『“"‘'【\[]?\s*(?:继续|繼續|continue|proceed|続行|続ける)\s*[」』”"’'】\]]?|(?:发|發|打|敲|说|說)\s*[「『“"‘'【\[]\s*(?:继续|繼續|continue|proceed)\s*[」』”"’'】\]]|(?:reply|type|send|say|enter)\s+(?:me\s+)?(?:with\s+)?["'“‘]?(?:continue|proceed|go ahead)["'”’]?)/i;

  const POLITE_CLOSING_EXCLUSION_CUES = [
    '随时告诉我',
    '隨時告訴我',
    '随时联系',
    '如有其他问题',
    '如有其他問題',
    '如果还有其他',
    '如果還有其他',
    '还需要什么帮助',
    '還需要什麼幫助',
    '还有其他需要',
    '還有其他需要',
    'if you have any other questions',
    'if you need anything else',
    'anything else i can help',
    'feel free to ask',
    'let me know if you have any questions',
    '何かお手伝いできることは',
    '他にご質問があれば'
  ];

  const PROMPT_INPUT_COMBINED_SELECTOR = PROMPT_INPUT_SELECTORS.join(',');
  const SEND_BUTTON_COMBINED_SELECTOR = SEND_BUTTON_SELECTORS.join(',');
  const STOP_BUTTON_COMBINED_SELECTOR = STOP_BUTTON_SELECTORS.join(',');
  const LOADING_COMBINED_SELECTOR = LOADING_SELECTORS.join(',');
  const ALERT_COMBINED_SELECTOR = ALERT_SELECTORS.join(',');
  const CONNECTING_STATUS_COMBINED_SELECTOR = CONNECTING_STATUS_SELECTORS.join(',');
  const TOOL_OR_THINKING_SELECTORS = [
    '.tool-call',
    '.tool-execution',
    '.mcp-status',
    '.mcp-tool-call',
    'tool-call',
    'mcp-tool-call',
    '.thinking-indicator',
    '[data-test-id*="tool-call"]',
    '[data-test-id*="tool_call"]',
    '[data-test-id*="thinking"]'
  ];
  const TOOL_OR_THINKING_COMBINED_SELECTOR = TOOL_OR_THINKING_SELECTORS.join(',');

  function hasActiveToolOrThinking(doc, win, searchRoots, turns) {
    if (!doc) return false;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const nodes = queryAllFromRoots(roots, TOOL_OR_THINKING_COMBINED_SELECTOR, []);
    for (const n of nodes) {
      if (!n || isIgnoredAncestor(n)) continue;
      if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
      if (!isElementVisible(n, win, doc, { relaxZeroRectOnly: true })) continue;
      const cls =
        typeof n.className === 'string'
          ? n.className
          : (n.getAttribute && n.getAttribute('class')) || '';
      const isExplicitLiveIndicator =
        /\b(thinking-indicator|mcp-status|tool-execution)\b/i.test(cls) ||
        (n.getAttribute && n.getAttribute('aria-busy') === 'true');
      if (isExplicitLiveIndicator) return true;
      // Completed Gemini responses keep collapsed "Show thinking" / "Used tool" blocks in DOM.
      // Only treat generic tool/thinking blocks as active if they still have a live spinner/progressbar
      // or an active connecting/running status label!
      try {
        if (
          typeof n.querySelector === 'function' &&
          n.querySelector('[aria-busy="true"], mat-progress-spinner, mat-progress-bar, [role="progressbar"], .streaming-indicator')
        ) {
          return true;
        }
      } catch (_) {}
      const txt = readNodeTextFast(n).replace(/\s+/g, ' ').trim();
      if (txt && txt.length <= 160 && D.containsKeyword(txt, CONNECTING_KEYWORDS)) {
        return true;
      }
    }
    return false;
  }

  function formatTime(date) {
    const d = date instanceof Date ? date : new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  }


  function collectClickableElements(doc, win, searchRoots, opts) {
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const raw = queryAllFromRoots(roots, INTERACTIVE_SELECTOR, []);
    const seen = new Set();
    const valid = [];
    const turns = opts && Array.isArray(opts.turns) && opts.turns.length > 1 ? opts.turns : null;
    const settings = opts && opts.settings ? opts.settings : null;
    const allowFilterKws =
      turns && settings
        ? (settings.alwaysAllowKeywords || [])
            .concat(settings.customAlwaysAllowKeywords || [])
            .concat(settings.singleAllowKeywords || [])
        : null;

    for (const el of raw) {
      if (!el || seen.has(el)) continue;
      seen.add(el);
      if (isIgnoredAncestor(el)) continue;
      // Fast-path for 60+ turn long conversations: skip historical Copy/Share/Like buttons inside older turns
      // BEFORE calling isElementVisible() (which triggers getComputedStyle + getBoundingClientRect).
      // Any rare Allow button inside an older turn still passes through via zero-reflow label pre-check.
      let cachedLabel = null;
      if (turns && isInsideOlderTurn(el, turns)) {
        cachedLabel = getElementLabel(el);
        if (!cachedLabel) continue;
        if (allowFilterKws && !D.containsKeyword(cachedLabel, allowFilterKws)) continue;
      }
      if (!isElementVisible(el, win, doc, { relaxHiddenLayout: true })) continue;
      const label = cachedLabel !== null ? cachedLabel : getElementLabel(el);
      if (!label) continue;
      valid.push({ el, label });
    }

    // Deduplicate nested clickables that share the exact same label.
    // Prefer native <button> over wrapper containers (e.g. <mat-chip><button>继续</button></mat-chip>),
    // since Angular Material attaches click listeners on the inner <button> and events bubble upward.
    const byEl = new Map();
    for (const item of valid) {
      byEl.set(item.el, item);
    }

    const isNativeButton = (node) => (node.tagName || '').toUpperCase() === 'BUTTON';

    const dropSet = new Set();
    for (const item of valid) {
      const normLabel = D.normalizeText(item.label);
      let p = null;
      try {
        p = item.el.parentElement || (item.el.getRootNode && item.el.getRootNode().host) || null;
      } catch (_) {}
      let depth = 0;
      const visited = new Set();
      while (p && depth++ < 64) {
        if (visited.has(p)) break;
        visited.add(p);
        const parentItem = byEl.get(p);
        if (parentItem && D.normalizeText(parentItem.label) === normLabel) {
          if (isNativeButton(item.el) && !isNativeButton(parentItem.el)) {
            dropSet.add(parentItem.el);
          } else {
            dropSet.add(item.el);
          }
          break;
        }
        try {
          p = p.parentElement || (p.getRootNode && p.getRootNode().host) || null;
        } catch (_) {
          p = null;
        }
      }
    }

    return valid.filter((item) => !dropSet.has(item.el));
  }

  const SIBLING_BUTTON_SELECTOR =
    'button, [role="button"], md-filled-button, md-outlined-button, md-text-button, md-tonal-button, md-elevated-button, mwc-button';

  function hasClickedSiblingButton(el, clickedElements, clickAttempts) {
    const hasTracked =
      (clickedElements && clickedElements.size > 0) ||
      (clickAttempts && clickAttempts.size > 0);
    if (!hasTracked) return false;
    let container = null;
    try {
      container =
        el.parentElement ||
        el.parentNode ||
        (el.getRootNode && el.getRootNode() !== el ? el.getRootNode() : null);
    } catch (_) {}
    const visited = new Set();
    for (let depth = 0; depth < 5 && container; depth++) {
      if (visited.has(container)) break;
      visited.add(container);
      try {
        const tag = (container.tagName || '').toUpperCase();
        if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN') break;
        if (typeof container.querySelectorAll === 'function') {
          const siblings = container.querySelectorAll(SIBLING_BUTTON_SELECTOR);
          if (siblings.length > 8) break;
          let otherCount = 0;
          for (let i = 0; i < siblings.length; i++) {
            const sib = siblings[i];
            if (sib === el || containsDeep(sib, el) || containsDeep(el, sib)) continue;
            otherCount += 1;
            if (
              (clickedElements && clickedElements.has(sib)) ||
              (clickAttempts && clickAttempts.has(sib))
            ) {
              return true;
            }
          }
          // Stop at the innermost multi-button group so separate stacked cards stay independent
          if (otherCount > 0) break;
        }
      } catch (_) {}
      try {
        container =
          container.parentElement ||
          (container.nodeType === 11 ? container.host : container.parentNode) ||
          null;
      } catch (_) {
        container = null;
      }
    }
    return false;
  }

  function hasSiblingApprovalContext(el, settings) {
    const denyAndAlways = []
      .concat(settings.denyBlacklistKeywords || [])
      .concat(APPROVAL_EXTRA_SIBLING_KEYWORDS)
      .concat(settings.alwaysAllowKeywords || [])
      .concat(settings.customAlwaysAllowKeywords || []);

    let container = null;
    try {
      container =
        el.parentElement ||
        el.parentNode ||
        (el.getRootNode && el.getRootNode() !== el ? el.getRootNode() : null);
    } catch (_) {}
    const visited = new Set();
    for (let depth = 0; depth < 5 && container; depth++) {
      if (visited.has(container)) break;
      visited.add(container);
      try {
        const tag = (container.tagName || '').toUpperCase();
        if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN') break;
        if (typeof container.querySelectorAll === 'function') {
          const siblings = container.querySelectorAll(SIBLING_BUTTON_SELECTOR);
          if (siblings.length > 8) break;
          for (let i = 0; i < siblings.length; i++) {
            const sib = siblings[i];
            if (sib === el || containsDeep(sib, el) || containsDeep(el, sib)) continue;
            const sibLabel = getElementLabel(sib);
            if (sibLabel && sibLabel.length <= 64 && D.containsKeyword(sibLabel, denyAndAlways)) {
              return true;
            }
          }
        }
      } catch (_) {}
      try {
        container =
          container.parentElement ||
          (container.nodeType === 11 ? container.host : container.parentNode) ||
          null;
      } catch (_) {
        container = null;
      }
    }
    return false;
  }

  function isFollowUpChipElement(el, rawLabel) {
    if (typeof rawLabel === 'string' && /^\s*[↪↳↵↩]/.test(rawLabel)) {
      return true;
    }
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 4) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        const tag = (cur.tagName || '').toUpperCase();
        if (tag === 'MAT-CHIP' || tag === 'MAT-ACTION-CHIP' || tag === 'MAT-CHIP-OPTION') {
          return true;
        }
        const cls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (/\b(follow-up-chip|suggestion-chip|mat-mdc-chip|mdc-evolution-chip)\b/i.test(cls)) {
          return true;
        }
        const testId = (cur.getAttribute && cur.getAttribute('data-test-id') || '').toLowerCase();
        if (testId.includes('chip') || testId.includes('follow-up') || testId.includes('suggestion')) {
          return true;
        }
      } catch (_) {}
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }
    return false;
  }

  function hasNegativeSiblingInGroup(el) {
    let container = null;
    try {
      container =
        el.parentElement ||
        el.parentNode ||
        (el.getRootNode && el.getRootNode() !== el ? el.getRootNode() : null);
    } catch (_) {}
    const visited = new Set();
    for (let depth = 0; depth < 2 && container; depth++) {
      if (visited.has(container)) break;
      visited.add(container);
      try {
        const tag = (container.tagName || '').toUpperCase();
        if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN' || tag === 'MODEL-RESPONSE') break;
        if (typeof container.querySelectorAll === 'function') {
          const siblings = container.querySelectorAll(SIBLING_BUTTON_SELECTOR);
          if (siblings.length > 6) break;
          let otherCount = 0;
          for (let i = 0; i < siblings.length; i++) {
            const sib = siblings[i];
            if (sib === el || containsDeep(sib, el) || containsDeep(el, sib)) continue;
            otherCount += 1;
            const sibLabel = getElementLabel(sib);
            if (
              sibLabel &&
              D.matchButtonLabel(sibLabel, DIALOG_OR_SURVEY_NEGATIVE_SIBLINGS, {
                maxLen: 20,
                mode: 'exact'
              })
            ) {
              return true;
            }
          }
          if (otherCount > 0) break;
        }
      } catch (_) {}
      try {
        container =
          container.parentElement ||
          (container.nodeType === 11 ? container.host : container.parentNode) ||
          null;
      } catch (_) {
        container = null;
      }
    }
    return false;
  }

  function getAssistantTurns(doc, searchRoots) {
    if (!doc) return [];
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    for (const sel of TURN_SELECTORS) {
      const nodes = queryAllFromRoots(roots, sel, []);
      if (nodes.length === 0) continue;
      const seen = new Set();
      const filtered = [];
      for (const n of nodes) {
        if (!n || seen.has(n)) continue;
        seen.add(n);
        if (isIgnoredAncestor(n)) continue;
        if (n.hidden === true) continue;
        if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') continue;
        filtered.push(n);
      }
      if (filtered.length > 0) {
        if (filtered.length === 1) return filtered;
        const filteredSet = new Set(filtered);
        const topLevel = [];
        for (let i = 0; i < filtered.length; i++) {
          const n = filtered[i];
          let hasFilteredAncestor = false;
          let p = n.parentNode || n.parentElement || null;
          let d = 0;
          const seenAnc = new Set();
          while (p && d++ < 24 && !seenAnc.has(p)) {
            seenAnc.add(p);
            if (filteredSet.has(p)) {
              hasFilteredAncestor = true;
              break;
            }
            p = p.parentNode || p.parentElement || (p.nodeType === 11 ? p.host : null) || null;
          }
          if (!hasFilteredAncestor) topLevel.push(n);
        }
        if (topLevel.length > 0) return topLevel;
      }
    }
    return [];
  }


  function isInsideOlderTurn(el, turns) {
    if (!el || !turns || turns.length <= 1) return false;
    const latestTurn = turns[turns.length - 1];
    const ctx = getActiveScanContext(null, null);
    let olderSet = null;
    let cache = null;
    if (ctx) {
      if (ctx.olderTurnsRef !== turns || ctx.olderTurnsLatest !== latestTurn) {
        ctx.olderTurnsRef = turns;
        ctx.olderTurnsLatest = latestTurn;
        ctx.olderTurnsSet = new Set();
        for (let i = 0; i < turns.length - 1; i++) {
          if (turns[i]) ctx.olderTurnsSet.add(turns[i]);
        }
        ctx.insideOlderTurnCache = new WeakMap();
      }
      olderSet = ctx.olderTurnsSet;
      cache = ctx.insideOlderTurnCache;
      if (cache.has(el)) return cache.get(el);
    } else {
      olderSet = new Set();
      for (let i = 0; i < turns.length - 1; i++) {
        if (turns[i]) olderSet.add(turns[i]);
      }
    }

    // Fast O(depth) ancestor walk (checks latestTurn & olderTurnsSet simultaneously)
    let cur = el;
    let depth = 0;
    const visited = new Set();
    const trail = [];
    let result = false;
    while (cur && depth++ < 64) {
      if (cache && cur.nodeType === 1 && cache.has(cur)) {
        result = cache.get(cur);
        break;
      }
      if (visited.has(cur)) break;
      visited.add(cur);
      if (cur === latestTurn) {
        result = false;
        break;
      }
      if (olderSet.has(cur)) {
        result = true;
        break;
      }
      if (cur.nodeType === 1) trail.push(cur);
      try {
        cur = cur.parentNode || (cur.nodeType === 11 ? cur.host : null) || null;
      } catch (_) {
        break;
      }
    }
    if (cache && trail.length > 0) {
      for (let i = 0; i < trail.length; i++) cache.set(trail[i], result);
    }
    return result;
  }

  const USER_STOPPED_RESPONSE_KEYWORDS = [
    'you stopped this response',
    'you stopped generating',
    'you stopped this generation',
    '你已停止此回答',
    '你已停止此回覆',
    '你已停止生成此回答',
    '已停止此回答',
    '已停止此回覆',
    'この回答を停止しました',
    '回答の生成を停止しました'
  ];

  const CHAT_USER_QUERY_SELECTORS = [
    'user-query',
    '.user-query',
    '[data-message-author-role="user"]',
    '.query-content'
  ];


  function getUserQueries(doc, searchRoots) {
    if (!doc) return [];
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    for (const sel of CHAT_USER_QUERY_SELECTORS) {
      const nodes = queryAllFromRoots(roots, sel, []);
      if (nodes.length === 0) continue;
      const seen = new Set();
      const filtered = [];
      for (const n of nodes) {
        if (!n || seen.has(n)) continue;
        seen.add(n);
        if (isIgnoredAncestor(n)) continue;
        if (n.hidden === true) continue;
        if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') continue;
        filtered.push(n);
      }
      if (filtered.length > 0) {
        if (filtered.length === 1) return filtered;
        const filteredSet = new Set(filtered);
        const topLevel = [];
        for (let i = 0; i < filtered.length; i++) {
          const n = filtered[i];
          let hasFilteredAncestor = false;
          let p = n.parentNode || n.parentElement || null;
          let d = 0;
          const seenAnc = new Set();
          while (p && d++ < 24 && !seenAnc.has(p)) {
            seenAnc.add(p);
            if (filteredSet.has(p)) {
              hasFilteredAncestor = true;
              break;
            }
            p = p.parentNode || p.parentElement || (p.nodeType === 11 ? p.host : null) || null;
          }
          if (!hasFilteredAncestor) topLevel.push(n);
        }
        if (topLevel.length > 0) return topLevel;
      }
    }
    return [];
  }

  function hasPendingUserQueryAfterLatestTurn(turns, userQueries) {
    if (!Array.isArray(userQueries) || userQueries.length === 0) return false;
    if (!Array.isArray(turns) || turns.length === 0) return true;
    const latestTurn = turns[turns.length - 1];
    const latestQuery = userQueries[userQueries.length - 1];
    if (!latestTurn || !latestQuery) return false;
    if (containsDeep(latestTurn, latestQuery) || containsDeep(latestQuery, latestTurn)) return false;
    return isNodeBefore(latestTurn, latestQuery);
  }

  function isBeforeLatestUserQuery(el, userQueries) {
    if (!el || !Array.isArray(userQueries) || userQueries.length === 0) return false;
    const latestQuery = userQueries[userQueries.length - 1];
    if (!latestQuery || el === latestQuery || containsDeep(latestQuery, el)) return false;
    return isNodeBefore(el, latestQuery);
  }

  const EXPLICIT_STOP_NOTICE_SELECTOR =
    '[role="status"], [data-test-id*="stop"], .stopped-response, .stop-response, .response-stopped, .turn-stopped';
  const STOP_NOTICE_FAST_RE = /stop|停止|中止/i;

  function collectFollowingTextNodes(anchorNode, maxNodes) {
    const out = [];
    if (!anchorNode) return out;
    const cap = typeof maxNodes === 'number' ? maxNodes : 240;
    const visited = new Set();
    let cur = anchorNode;
    let climb = 0;
    while (cur && climb++ < 8 && out.length < cap) {
      let parent = null;
      try {
        parent = cur.parentElement || cur.parentNode || null;
      } catch (_) {}
      if (!parent) break;
      const pTag = (parent.tagName || '').toUpperCase();
      const children = parent.children;
      if (children && typeof children.length === 'number') {
        let idx = -1;
        for (let i = 0; i < children.length; i++) {
          if (children[i] === cur) {
            idx = i;
            break;
          }
        }
        if (idx >= 0) {
          for (let i = idx + 1; i < children.length && out.length < cap; i++) {
            const sib = children[i];
            if (!sib || sib.nodeType !== 1 || visited.has(sib)) continue;
            if (isIgnoredAncestor(sib)) continue;
            const sTag = (sib.tagName || '').toUpperCase();
            if (sTag === 'USER-QUERY') continue;
            const stack = [sib];
            while (stack.length > 0 && out.length < cap) {
              const node = stack.pop();
              if (!node || node.nodeType !== 1 || visited.has(node)) continue;
              visited.add(node);
              const nTag = (node.tagName || '').toUpperCase();
              if (nTag === 'USER-QUERY') continue;
              if (nTag === 'P' || nTag === 'SPAN' || nTag === 'DIV') {
                out.push(node);
              }
              const ch = node.children;
              if (ch && ch.length > 0) {
                for (let k = ch.length - 1; k >= 0; k--) stack.push(ch[k]);
              }
            }
          }
        }
      }
      if (pTag === 'BODY' || pTag === 'HTML') break;
      cur = parent;
    }
    return out;
  }

  function hasUserStoppedResponseNotice(doc, win, searchRoots, turns, userQueries) {
    if (!doc) return false;
    const ctx = getActiveScanContext(doc, win);
    if (ctx && ctx.userStoppedNotice !== undefined) return ctx.userStoppedNotice;

    const latestTurn = Array.isArray(turns) && turns.length > 0 ? turns[turns.length - 1] : null;
    const latestQuery = Array.isArray(userQueries) && userQueries.length > 0 ? userQueries[userQueries.length - 1] : null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);

    const checkList = (nodes) => {
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        if (!n || isIgnoredAncestor(n)) continue;
        if (hasAncestorRoleOrTag(n, [], ['USER-QUERY'])) continue;
        if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
        if (Array.isArray(userQueries) && userQueries.length > 0 && isBeforeLatestUserQuery(n, userQueries)) continue;
        if (latestTurn && !containsDeep(latestTurn, n) && isNodeBefore(n, latestTurn)) continue;
        const raw = readNodeTextFast(n).replace(/\s+/g, ' ').trim();
        if (!raw || raw.length > 60 || !STOP_NOTICE_FAST_RE.test(raw)) continue;
        if (D.matchButtonLabel(raw, USER_STOPPED_RESPONSE_KEYWORDS, { maxLen: 60, mode: 'exact' })) {
          if (isElementVisible(n, win, doc, { relaxHiddenLayout: true })) {
            return true;
          }
        }
      }
      return false;
    };

    // 1. Explicit status / stop-notice selectors across roots (tiny result set)
    const explicitNodes = queryAllFromRoots(roots, EXPLICIT_STOP_NOTICE_SELECTOR, []);
    if (explicitNodes.length > 0 && checkList(explicitNodes)) {
      if (ctx) ctx.userStoppedNotice = true;
      return true;
    }

    // 2. Scoped scan inside latestTurn ONLY if latestTurn's raw text even mentions stop/停止/中止
    if (latestTurn) {
      const snap = getTurnTextSnapshot(latestTurn, false);
      if (snap.rawText && STOP_NOTICE_FAST_RE.test(snap.rawText)) {
        const turnRoots = collectSearchRoots(latestTurn, []);
        const turnNodes = queryAllFromRoots(turnRoots, 'p, span, div', []);
        if (turnNodes.length > 0 && checkList(turnNodes)) {
          if (ctx) ctx.userStoppedNotice = true;
          return true;
        }
      }
      // 3. Walk only siblings/subtrees AFTER latestTurn (catches standalone stop notice rendered after latestTurn)
      const trailingNodes = collectFollowingTextNodes(latestTurn, 240);
      if (trailingNodes.length > 0 && checkList(trailingNodes)) {
        if (ctx) ctx.userStoppedNotice = true;
        return true;
      }
    } else if (latestQuery) {
      const trailingNodes = collectFollowingTextNodes(latestQuery, 240);
      if (trailingNodes.length > 0 && checkList(trailingNodes)) {
        if (ctx) ctx.userStoppedNotice = true;
        return true;
      }
    } else {
      const bodyRaw = readNodeTextFast(doc.body || doc);
      if (bodyRaw && STOP_NOTICE_FAST_RE.test(bodyRaw)) {
        const fallbackNodes = queryAllFromRoots(roots, 'p, span, div', []);
        if (fallbackNodes.length > 0 && checkList(fallbackNodes)) {
          if (ctx) ctx.userStoppedNotice = true;
          return true;
        }
      }
    }

    if (ctx) ctx.userStoppedNotice = false;
    return false;
  }
  function computeResponseFingerprint(turns) {
    if (!turns || turns.length === 0) return null;
    const latest = turns[turns.length - 1];
    const snap = getTurnTextSnapshot(latest, true);
    const text = D.normalizeText(snap.innerText || snap.rawText || '');
    if (!text) return null;
    const tail = text.slice(-300);
    return `${turns.length}|${text.length}|${tail}`;
  }

  function computeContentFingerprint(turns) {
    if (!turns || turns.length === 0) return null;
    const latest = turns[turns.length - 1];
    const snap = getTurnTextSnapshot(latest, true);
    const text = D.normalizeText(snap.innerText || snap.rawText || '');
    if (!text) return null;
    const tail = text.slice(-300);
    return `${text.length}|${tail}`;
  }

  function getLatestResponseText(turns) {
    if (!turns || turns.length === 0) return '';
    const latest = turns[turns.length - 1];
    const snap = getTurnTextSnapshot(latest, true);
    return String(snap.innerText || snap.rawText || '').trim();
  }

  const BG_ALLOW_RETRY_DELAY_MS = 2500;
  const BG_CONTINUE_RETRY_DELAY_MS = 3500;
  const BG_LATE_RETRY_DELAY_MS = 12000;
  const MAX_BG_CLICK_ATTEMPTS = 2;
  const MAX_BG_HIDDEN_ATTEMPTS = 4;


  function resolveClickTarget(el, attempt) {
    const tryNum = typeof attempt === 'number' ? attempt : 2;
    if (!el || tryNum < 2) return el;
    try {
      // On retry, pierce custom Material Web Components (<md-filled-button>, etc.) or Shadow DOM
      if (el.shadowRoot && typeof el.shadowRoot.querySelector === 'function') {
        const inner = el.shadowRoot.querySelector('button, [role="button"]');
        if (inner && !inner.disabled) return inner;
      }
      // Also pierce Angular Material chips (<mat-chip>, <mat-chip-option>, <suggestion-chip>, etc.)
      // whose inner native <button> handles the actual click event
      const tag = (el.tagName || '').toUpperCase();
      const cls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      const isChip =
        tag === 'MAT-CHIP' ||
        tag === 'MAT-CHIP-OPTION' ||
        tag === 'MAT-ACTION-CHIP' ||
        tag === 'SUGGESTION-CHIP' ||
        /\b(suggestion-chip|follow-up-chip|mat-mdc-chip|mdc-evolution-chip)\b/i.test(cls);

      if (isChip && typeof el.querySelector === 'function') {
        const inner = el.querySelector('button, [role="button"]');
        if (inner && !inner.disabled) {
          if (inner.shadowRoot && typeof inner.shadowRoot.querySelector === 'function') {
            const deep = inner.shadowRoot.querySelector('button, [role="button"]');
            if (deep && !deep.disabled) return deep;
          }
          return inner;
        }
      }
    } catch (_) {}
    return el;
  }

  function computeBellOffset(randomFn, span) {
    if (typeof randomFn !== 'function') return 0;
    const sample = () => {
      const n = Number(randomFn());
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.5;
    };
    const bell = (sample() + sample()) / 2;
    return (bell - 0.5) * (span || 0.44);
  }

  function dispatchHumanHover(el, win, randomFn) {
    if (!el) return;
    const w = win || (typeof window !== 'undefined' ? window : null);
    const target = resolveClickTarget(el, 1);
    let coords = {};
    if (typeof target.getBoundingClientRect === 'function') {
      try {
        const rect = target.getBoundingClientRect();
        if (rect && Number.isFinite(rect.width) && Number.isFinite(rect.height) && rect.width > 0 && rect.height > 0) {
          const offsetX = computeBellOffset(randomFn, 0.44);
          const offsetY = computeBellOffset(randomFn, 0.44);
          const left = Number.isFinite(rect.left) ? rect.left : 0;
          const top = Number.isFinite(rect.top) ? rect.top : 0;
          coords = {
            clientX: Math.round(left + rect.width * (0.5 + offsetX)),
            clientY: Math.round(top + rect.height * (0.5 + offsetY))
          };
        }
      } catch (_) {}
    }
    const baseOpts = Object.assign(
      { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 0, detail: 0 },
      w && typeof w.addEventListener === 'function' ? { view: w } : {},
      coords
    );
    const enterOpts = Object.assign({ bubbles: false, cancelable: false }, baseOpts);
    try {
      if (w && typeof w.PointerEvent === 'function') {
        target.dispatchEvent(new w.PointerEvent('pointerenter', Object.assign({ pointerId: 1, isPrimary: true }, enterOpts)));
        target.dispatchEvent(new w.PointerEvent('pointerover', Object.assign({ pointerId: 1, isPrimary: true }, baseOpts)));
        target.dispatchEvent(new w.PointerEvent('pointermove', Object.assign({ pointerId: 1, isPrimary: true }, baseOpts)));
      }
      if (w && typeof w.MouseEvent === 'function') {
        target.dispatchEvent(new w.MouseEvent('mouseenter', enterOpts));
        target.dispatchEvent(new w.MouseEvent('mouseover', baseOpts));
        target.dispatchEvent(new w.MouseEvent('mousemove', baseOpts));
      }
    } catch (_) {}
  }

  function defaultClickElement(el, win, attempt, randomFn) {
    const w = win || (typeof window !== 'undefined' ? window : null);
    const tryNum = attempt || 1;
    const target = resolveClickTarget(el, tryNum);
    let coords = {};
    let approachCoords = null;
    let releaseCoords = null;
    if (typeof target.getBoundingClientRect === 'function') {
      try {
        const rect = target.getBoundingClientRect();
        if (rect && Number.isFinite(rect.width) && Number.isFinite(rect.height) && rect.width > 0 && rect.height > 0) {
          // On initial click with human pacing randomFn, use bell-curve variation within inner safe box (±22%);
          // on retry attempts (attempt >= 2), aim dead-center for maximum hit reliability.
          let offsetX = 0;
          let offsetY = 0;
          if (tryNum < 2 && typeof randomFn === 'function') {
            offsetX = computeBellOffset(randomFn, 0.44);
            offsetY = computeBellOffset(randomFn, 0.44);
          }
          const left = Number.isFinite(rect.left) ? rect.left : 0;
          const top = Number.isFinite(rect.top) ? rect.top : 0;
          const cx = Math.round(left + rect.width * (0.5 + offsetX));
          const cy = Math.round(top + rect.height * (0.5 + offsetY));
          coords = { clientX: cx, clientY: cy };
          if (tryNum < 2 && typeof randomFn === 'function') {
            const dx = Math.round((offsetX >= 0 ? -1 : 1) * Math.max(4, Math.min(18, rect.width * 0.16)));
            const dy = Math.round((offsetY >= 0 ? -1 : 1) * Math.max(3, Math.min(12, rect.height * 0.2)));
            approachCoords = { clientX: cx + dx, clientY: cy + dy };
            releaseCoords = {
              clientX: cx + (offsetX >= 0 ? 1 : -1),
              clientY: cy + (offsetY >= 0 ? 1 : -1)
            };
          }
        }
      } catch (_) {}
    }

    const baseOpts = Object.assign(
      { bubbles: true, cancelable: true, composed: true, button: 0 },
      w && typeof w.addEventListener === 'function' ? { view: w } : {},
      coords
    );
    const enterOpts = Object.assign(
      { bubbles: false, cancelable: false, composed: true, buttons: 0, detail: 0 },
      w && typeof w.addEventListener === 'function' ? { view: w } : {},
      coords
    );
    const hoverOpts = Object.assign({ buttons: 0, detail: 0 }, baseOpts);
    const approachOpts = approachCoords ? Object.assign({}, hoverOpts, approachCoords) : null;
    const downOpts = Object.assign({ buttons: 1, detail: 1 }, baseOpts);
    const upOpts = Object.assign({ buttons: 0, detail: 1 }, baseOpts, releaseCoords || {});

    // Safe non-scrolling focus on retry attempts helps background Angular/MWC components register interaction
    if (tryNum >= 2 && typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch (_) {
        try {
          target.focus();
        } catch (_) {}
      }
    }

    try {
      if (w && typeof w.PointerEvent === 'function') {
        target.dispatchEvent(new w.PointerEvent('pointerenter', Object.assign({ pointerId: 1, isPrimary: true }, enterOpts)));
        target.dispatchEvent(new w.PointerEvent('pointerover', Object.assign({ pointerId: 1, isPrimary: true }, hoverOpts)));
        if (approachOpts) {
          target.dispatchEvent(new w.PointerEvent('pointermove', Object.assign({ pointerId: 1, isPrimary: true }, approachOpts)));
        }
        target.dispatchEvent(new w.PointerEvent('pointermove', Object.assign({ pointerId: 1, isPrimary: true }, hoverOpts)));
      }
      if (w && typeof w.MouseEvent === 'function') {
        target.dispatchEvent(new w.MouseEvent('mouseenter', enterOpts));
        target.dispatchEvent(new w.MouseEvent('mouseover', hoverOpts));
        if (approachOpts) {
          target.dispatchEvent(new w.MouseEvent('mousemove', approachOpts));
        }
        target.dispatchEvent(new w.MouseEvent('mousemove', hoverOpts));
      }
      if (w && typeof w.PointerEvent === 'function') {
        target.dispatchEvent(new w.PointerEvent('pointerdown', Object.assign({ pointerId: 1, isPrimary: true }, downOpts)));
      }
      if (w && typeof w.MouseEvent === 'function') {
        target.dispatchEvent(new w.MouseEvent('mousedown', downOpts));
      }
      if (w && typeof w.PointerEvent === 'function') {
        target.dispatchEvent(new w.PointerEvent('pointerup', Object.assign({ pointerId: 1, isPrimary: true }, upOpts)));
      }
      if (w && typeof w.MouseEvent === 'function') {
        target.dispatchEvent(new w.MouseEvent('mouseup', upOpts));
      }
    } catch (_) {
      // Fallback to plain click
    }
    if (typeof target.click === 'function') {
      target.click();
    } else if (w && typeof w.MouseEvent === 'function') {
      target.dispatchEvent(new w.MouseEvent('click', upOpts));
    }
    // On late background thaw retries (attempt >= 3), also send Enter activation for focused Material buttons
    if (tryNum >= 3 && typeof target.dispatchEvent === 'function') {
      dispatchEnterKey(target, w);
    }
  }

  const STALL_STOP_SETTLE_MS = 800;
  const STALL_STOP_RETRY_MS = 2500;
  const STALL_STOP_GIVEUP_MS = 6000;
  const STALL_CONFIRM_RETRY_MS = 1500;
  const STALL_SEND_SETTLE_MS = 400;
  const STALL_SEND_FALLBACK_MS = 2000;

  const CANCEL_GENERATION_DIALOG_SELECTORS = [
    '[role="dialog"]',
    '[role="alertdialog"]',
    'dialog[open]',
    'mat-dialog-container',
    '.mat-mdc-dialog-container',
    'mat-bottom-sheet-container',
    '.cdk-overlay-pane',
    '[aria-modal="true"]'
  ];
  const CANCEL_GENERATION_DIALOG_COMBINED = CANCEL_GENERATION_DIALOG_SELECTORS.join(',');

  const CANCEL_GENERATION_TITLE_KEYWORDS = [
    '要取消生成回答吗',
    '取消生成回答',
    '要停止生成回答吗',
    '停止生成回答',
    '要取消生成吗',
    '要取消產生回答嗎',
    '取消產生回答',
    '要停止產生回答嗎',
    '停止產生回答',
    '要取消產生嗎',
    'cancel generating response',
    'cancel this response',
    'cancel response',
    'stop generating response',
    'cancel generation',
    '回答の生成をキャンセルしますか',
    '生成をキャンセルしますか',
    '回答の生成を停止しますか'
  ];

  const CANCEL_GENERATION_CONFIRM_LABELS = [
    '是，取消',
    '是, 取消',
    '是,取消',
    '是、取消',
    '是 取消',
    '是，取消生成',
    '是, 取消生成',
    '是，停止',
    '是, 停止',
    '是,停止',
    '是的，取消',
    '是的, 取消',
    '是的,取消',
    '确认取消',
    '确定取消',
    '确认停止',
    '取消生成',
    '停止生成',
    '確認取消',
    '確定取消',
    '確認停止',
    '取消產生',
    '停止產生',
    'yes, cancel',
    'yes,cancel',
    'yes cancel',
    'yes, cancel response',
    'yes, stop',
    'yes,stop',
    'yes stop',
    'cancel response',
    'stop generating',
    'confirm cancel',
    'はい、キャンセル',
    'はい, キャンセル',
    'はい,キャンセル',
    'はい、キャンセルする',
    'はい、中止',
    'はい、停止',
    'キャンセルする',
    '生成をキャンセル',
    '生成を停止'
  ];

  const CANCEL_CONFIRM_NEGATIVE_GUARD_RE = /不要|不取消|don't|do not|keep|いいえ|続行|继续|繼續/i;

  function findCancelGenerationDialog(doc, win, searchRoots) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const dialogs = queryAllFromRoots(roots, CANCEL_GENERATION_DIALOG_COMBINED, []);
    for (let i = dialogs.length - 1; i >= 0; i--) {
      const dialog = dialogs[i];
      if (!dialog || isIgnoredAncestor(dialog)) continue;
      if (!isNodeDisplayed(dialog, win, doc, { relaxHiddenLayout: true })) continue;

      const dRoots = collectSearchRoots(dialog, []);
      let titleText = '';
      const headings = queryAllFromRoots(
        dRoots,
        'h1, h2, h3, h4, [mat-dialog-title], .mat-mdc-dialog-title, [role="heading"]',
        []
      );
      for (const h of headings) {
        if (!h || !isNodeDisplayed(h, win, doc, { relaxHiddenLayout: true })) continue;
        const txt = stripIconGlyphsAndLigatures(h.innerText || h.textContent || '');
        if (txt && D.containsKeyword(txt, CANCEL_GENERATION_TITLE_KEYWORDS)) {
          titleText = txt;
          break;
        }
      }
      if (!titleText) {
        const raw = stripIconGlyphsAndLigatures(readNodeTextFast(dialog));
        if (raw && raw.length <= 600 && D.containsKeyword(raw, CANCEL_GENERATION_TITLE_KEYWORDS)) {
          titleText = raw;
        }
      }
      if (!titleText) continue;

      const btns = queryAllFromRoots(
        dRoots,
        'button, [role="button"], a[role="button"], md-filled-button, md-outlined-button, md-text-button, md-tonal-button, md-elevated-button, mwc-button',
        []
      );
      let confirmBtn = null;
      let confirmLabel = '';
      let confirmDisabled = false;
      for (const btn of btns) {
        if (!btn || isIgnoredAncestor(btn)) continue;
        if (!isNodeDisplayed(btn, win, doc, { relaxHiddenLayout: true })) continue;
        const lbl = getElementLabel(btn);
        if (!lbl || CANCEL_CONFIRM_NEGATIVE_GUARD_RE.test(lbl)) continue;
        const compactLbl = lbl.replace(/([,，、])\s+/g, '$1');
        const hit =
          D.matchButtonLabel(lbl, CANCEL_GENERATION_CONFIRM_LABELS, {
            maxLen: 40,
            mode: 'exact'
          }) ||
          (compactLbl !== lbl
            ? D.matchButtonLabel(compactLbl, CANCEL_GENERATION_CONFIRM_LABELS, {
                maxLen: 40,
                mode: 'exact'
              })
            : null);
        if (hit) {
          confirmBtn = btn;
          confirmLabel = lbl;
          confirmDisabled =
            isNodeDisabled(btn) || !isElementVisible(btn, win, doc, { relaxHiddenLayout: true });
          break;
        }
      }

      return {
        dialog,
        titleText,
        confirmBtn,
        confirmLabel,
        confirmDisabled
      };
    }
    return null;
  }

  function isInsideHudOrNonComposer(el) {
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        if (cur.id === 'gmah-hud') return true;
        if (cur.getAttribute && cur.getAttribute('data-gmah-ignore') === 'true') return true;
        const tag = (cur.tagName || '').toUpperCase();
        if (
          tag === 'NAV' ||
          tag === 'ASIDE' ||
          tag === 'HEADER' ||
          tag === 'PRE' ||
          tag === 'CODE' ||
          tag === 'SCRIPT' ||
          tag === 'STYLE' ||
          tag === 'DIALOG' ||
          tag === 'MAT-DIALOG-CONTAINER'
        ) {
          return true;
        }
        if (cur.getAttribute) {
          const role = (cur.getAttribute('role') || '').toLowerCase();
          if (role === 'navigation' || role === 'menubar' || role === 'dialog' || role === 'alertdialog') {
            return true;
          }
          const testId = (cur.getAttribute('data-test-id') || '').toLowerCase();
          if (
            testId.includes('conversation-list') ||
            testId.includes('sidebar') ||
            testId.includes('sidenav') ||
            testId.includes('feedback') ||
            testId.includes('survey') ||
            testId.includes('search')
          ) {
            return true;
          }
        }
      } catch (_) {}
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }
    return false;
  }

  const STOP_ICON_SELECTOR =
    'mat-icon[fonticon="stop"],mat-icon[fonticon="stop_circle"],mat-icon[data-mat-icon-name="stop"],mat-icon[data-mat-icon-name="stop_circle"],.stop-icon';

  function isStopButtonElement(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      const cls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (/\bstop(?:-button)?\b/i.test(cls)) return true;
      const testId = (el.getAttribute && el.getAttribute('data-test-id') || '').toLowerCase();
      if (testId.includes('stop')) return true;
      if (typeof el.querySelector === 'function') {
        try {
          if (el.querySelector(STOP_ICON_SELECTOR)) return true;
        } catch (_) {}
      }
      const aria = D.normalizeText((el.getAttribute && el.getAttribute('aria-label')) || '');
      const lbl = D.normalizeText(getElementLabel(el));
      const combined = `${aria} ${lbl}`;
      return (
        /\bstop\b/i.test(combined) ||
        combined.includes('停止') ||
        combined.includes('取消生成') ||
        combined.includes('终止') ||
        combined.includes('終止') ||
        combined.includes('中止')
      );
    } catch (_) {
      return false;
    }
  }

  function findClosestButtonAncestor(node) {
    let cur = node;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        const tag = (cur.tagName || '').toUpperCase();
        const role = cur.getAttribute ? (cur.getAttribute('role') || '').toLowerCase() : '';
        if (tag === 'BUTTON' || role === 'button') return cur;
      } catch (_) {}
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }
    return null;
  }

  function findStopButton(doc, win, searchRoots, strictOnly) {
    if (!doc) return null;
    const ctx = getActiveScanContext(doc, win);
    const cacheKey = strictOnly ? 'stopButtonStrict' : 'stopButtonLoose';
    if (ctx && ctx[cacheKey] !== undefined) {
      return ctx[cacheKey];
    }
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const nodes = queryAllFromRoots(roots, STOP_BUTTON_COMBINED_SELECTOR, []);
    for (const n of nodes) {
      if (!n || isIgnoredAncestor(n)) continue;
      if (isElementVisible(n, win, doc)) {
        if (ctx) {
          ctx.stopButtonStrict = n;
          ctx.stopButtonLoose = n;
        }
        return n;
      }
    }
    const iconNodes = queryAllFromRoots(roots, STOP_ICON_SELECTOR, []);
    for (const icon of iconNodes) {
      if (!icon || isIgnoredAncestor(icon)) continue;
      const btn = findClosestButtonAncestor(icon);
      if (btn && !isIgnoredAncestor(btn) && isElementVisible(btn, win, doc)) {
        if (ctx) {
          ctx.stopButtonStrict = btn;
          ctx.stopButtonLoose = btn;
        }
        return btn;
      }
    }
    if (ctx) ctx.stopButtonStrict = null;
    if (!strictOnly && doc.hidden === true) {
      // If a real non-Stop Send button is strictly visible, any opacity:0 / 0x0 Stop button is a stale fade-out remnant.
      const strictSendPresent = Boolean(
        queryAllFromRoots(roots, SEND_BUTTON_SELECTORS.join(','), []).some(
          (sb) => sb && !isIgnoredAncestor(sb) && !isStopButtonElement(sb) && isElementVisible(sb, win, doc)
        )
      );
      const bgOpts = strictSendPresent ? { relaxZeroRectOnly: true } : { relaxHiddenLayout: true };
      for (const n of nodes) {
        if (!n || isIgnoredAncestor(n)) continue;
        if (isElementVisible(n, win, doc, bgOpts)) {
          if (ctx) ctx.stopButtonLoose = n;
          return n;
        }
      }
      for (const icon of iconNodes) {
        if (!icon || isIgnoredAncestor(icon)) continue;
        const btn = findClosestButtonAncestor(icon);
        if (btn && !isIgnoredAncestor(btn) && isElementVisible(btn, win, doc, bgOpts)) {
          if (ctx) ctx.stopButtonLoose = btn;
          return btn;
        }
      }
    }
    if (ctx && !strictOnly) ctx.stopButtonLoose = null;
    return null;
  }

  function isInsideRichTextareaOrInputArea(el) {
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 16) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        const tag = (cur.tagName || '').toUpperCase();
        if (tag === 'RICH-TEXTAREA') return true;
        const cls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (/\b(input-area|text-input-field|prompt-input|composer)\b/i.test(cls)) return true;
      } catch (_) {}
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }
    return false;
  }

  function findPromptInput(doc, win, searchRoots) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const nodes = queryAllFromRoots(roots, PROMPT_INPUT_COMBINED_SELECTOR, []);
    let fallback = null;
    let ceFallback = null;
    for (const n of nodes) {
      if (!n || isInsideHudOrNonComposer(n)) continue;
      if (n.readOnly === true) continue;
      if (n.getAttribute) {
        if (n.getAttribute('readonly') !== null) continue;
        if (n.getAttribute('aria-readonly') === 'true') continue;
      }
      if (!isElementVisible(n, win, doc, { relaxHiddenLayout: true })) continue;
      if (isInsideRichTextareaOrInputArea(n)) return n;
      if (!ceFallback && n.getAttribute && n.getAttribute('contenteditable') === 'true') {
        ceFallback = n;
      }
      if (!fallback) fallback = n;
    }
    return ceFallback || fallback;
  }

  const SEND_ICON_SELECTOR =
    'mat-icon[fonticon="send"],mat-icon[data-mat-icon-name="send"],mat-icon[fonticon="arrow_upward"],mat-icon[data-mat-icon-name="arrow_upward"],mat-icon[fonticon="arrow_upward_alt"],mat-icon[data-mat-icon-name="arrow_upward_alt"],mat-icon[fonticon="north"],mat-icon[data-mat-icon-name="north"],.send-icon';

  const SEND_ICON_TEXT_SET = new Set(['send', 'arrow_upward', 'arrow_upward_alt', 'north']);

  function isExcludedFromMainSend(el) {
    if (!el) return true;
    if (isIgnoredAncestor(el) || isStopButtonElement(el)) return true;
    if (isInsideModalDialog(el)) return true;
    if (hasAncestorRoleOrTag(el, [], ['USER-QUERY'])) return true;
    return false;
  }

  function findSendButton(doc, win, searchRoots) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    let fallback = null;
    const nodes = queryAllFromRoots(roots, SEND_BUTTON_COMBINED_SELECTOR, []);
    for (const n of nodes) {
      if (!n || isExcludedFromMainSend(n)) continue;
      if (!isElementVisible(n, win, doc, { relaxHiddenLayout: true })) continue;
      if (isInsideRichTextareaOrInputArea(n)) return n;
      if (!fallback) fallback = n;
    }
    if (fallback) return fallback;
    const iconNodes = queryAllFromRoots(roots, SEND_ICON_SELECTOR, []);
    for (const icon of iconNodes) {
      if (!icon || isIgnoredAncestor(icon)) continue;
      const btn = findClosestButtonAncestor(icon);
      if (btn && !isExcludedFromMainSend(btn) && isElementVisible(btn, win, doc, { relaxHiddenLayout: true })) {
        if (isInsideRichTextareaOrInputArea(btn)) return btn;
        if (!fallback) fallback = btn;
      }
    }
    if (fallback) return fallback;
    // Fallback for Gemini 4 upward-arrow / send ligature icons inside the composer area
    const genericIcons = queryAllFromRoots(
      roots,
      'mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .google-symbols',
      []
    );
    for (const icon of genericIcons) {
      if (!icon || isIgnoredAncestor(icon)) continue;
      const iconText = D.normalizeText(icon.textContent || '');
      if (!SEND_ICON_TEXT_SET.has(iconText)) continue;
      const btn = findClosestButtonAncestor(icon);
      if (
        btn &&
        !isExcludedFromMainSend(btn) &&
        isInsideRichTextareaOrInputArea(btn) &&
        isElementVisible(btn, win, doc, { relaxHiddenLayout: true })
      ) {
        return btn;
      }
    }
    return null;
  }

  function readPromptInputText(el) {
    if (!el) return '';
    const tag = (el.tagName || '').toUpperCase();
    const raw =
      tag === 'TEXTAREA' || tag === 'INPUT'
        ? String(el.value || '')
        : String(readNodeTextFast(el));
    return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  }

  function dispatchSyntheticEvent(el, type, win, extra) {
    if (!el || typeof el.dispatchEvent !== 'function') return;
    const w = win || (typeof window !== 'undefined' ? window : null);
    const opts = Object.assign({ bubbles: true, cancelable: true, composed: true }, extra || {});
    try {
      if ((type === 'input' || type === 'beforeinput') && w && typeof w.InputEvent === 'function') {
        el.dispatchEvent(new w.InputEvent(type, opts));
        return;
      }
      if (w && typeof w.Event === 'function') {
        el.dispatchEvent(new w.Event(type, opts));
        return;
      }
    } catch (_) {
      // Fall through to plain object dispatch for lightweight mock DOMs
    }
    try {
      el.dispatchEvent(Object.assign({ type, target: el }, opts));
    } catch (_) {}
  }

  function defaultFillPromptInput(el, text, doc, win) {
    if (!el || typeof text !== 'string') return false;
    const w = win || (typeof window !== 'undefined' ? window : null);
    const d = doc || el.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const cleanText = text.trim();
    if (!cleanText) return false;

    if (typeof el.focus === 'function') {
      try {
        el.focus({ preventScroll: true });
      } catch (_) {
        try {
          el.focus();
        } catch (_) {}
      }
    }

    const tag = (el.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'INPUT') {
      try {
        const proto =
          tag === 'TEXTAREA'
            ? w && w.HTMLTextAreaElement && w.HTMLTextAreaElement.prototype
            : w && w.HTMLInputElement && w.HTMLInputElement.prototype;
        const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
        if (desc && typeof desc.set === 'function') {
          desc.set.call(el, cleanText);
        } else {
          el.value = cleanText;
        }
      } catch (_) {
        el.value = cleanText;
      }
      dispatchSyntheticEvent(el, 'input', w, { inputType: 'insertText', data: cleanText });
      dispatchSyntheticEvent(el, 'change', w);
      return readPromptInputText(el) === cleanText;
    }

    // Contenteditable (e.g. Gemini's Quill .ql-editor inside <rich-textarea>)
    let insertedByCommand = false;
    if (d && typeof d.execCommand === 'function') {
      try {
        if (w && typeof w.getSelection === 'function' && typeof d.createRange === 'function') {
          const range = d.createRange();
          range.selectNodeContents(el);
          const sel = w.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
        insertedByCommand = Boolean(d.execCommand('insertText', false, cleanText));
      } catch (_) {
        insertedByCommand = false;
      }
    }

    if (!insertedByCommand || readPromptInputText(el) !== cleanText) {
      if (el.classList && typeof el.classList.remove === 'function') {
        try {
          el.classList.remove('ql-blank');
        } catch (_) {}
      }
      const cls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (/\bql-editor\b/i.test(cls) && d && typeof d.createElement === 'function') {
        try {
          el.textContent = '';
          const p = d.createElement('p');
          p.textContent = cleanText;
          el.appendChild(p);
        } catch (_) {
          el.textContent = cleanText;
        }
      } else {
        el.textContent = cleanText;
      }
      dispatchSyntheticEvent(el, 'beforeinput', w, { inputType: 'insertText', data: cleanText });
      dispatchSyntheticEvent(el, 'input', w, { inputType: 'insertText', data: cleanText });
      dispatchSyntheticEvent(el, 'change', w);
    }

    return readPromptInputText(el) === cleanText;
  }

  function dispatchEnterKey(el, win) {
    if (!el || typeof el.dispatchEvent !== 'function') return;
    const w = win || (typeof window !== 'undefined' ? window : null);
    const keyOpts = {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
      composed: true
    };
    for (const type of ['keydown', 'keypress', 'keyup']) {
      try {
        if (w && typeof w.KeyboardEvent === 'function') {
          el.dispatchEvent(new w.KeyboardEvent(type, keyOpts));
        } else {
          el.dispatchEvent(Object.assign({ type, target: el }, keyOpts));
        }
      } catch (_) {}
    }
  }


  const ICON_LIGATURE_TOKEN_RE =
    /\b(?:keyboard_arrow_down|keyboard_arrow_up|expand_more|expand_less|arrow_drop_down|arrow_drop_up|unfold_more|unfold_less|stat_1|stat_minus_1|check_circle|radio_button_checked|radio_button_unchecked|auto_awesome|spark|sparkles|bolt|psychology|diamond|lock_outline|chevron_right|chevron_down|chevron_up|chevron_left|more_vert|more_horiz|check|done|lock|close)\b/gi;

  function stripIconGlyphsAndLigatures(raw) {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/[\u200B-\u200D\uFEFF\uFFFD]/g, '')
      .replace(/[\uE000-\uF8FF]/g, ' ')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(ICON_LIGATURE_TOKEN_RE, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }


  const TRANSIENT_ERROR_CONTAINER_SELECTORS = [
    '[role="alert"]',
    'mat-snack-bar-container',
    '.error-message',
    '.error-container',
    '.error-card',
    '.error-banner',
    '.response-error',
    '.tool-call-error',
    '.mcp-error',
    '.tool-error',
    '[data-test-id*="error"]',
    '[class*="error-state"]',
    '[class*="error-pill"]',
    '[class*="error-chip"]',
    '[class*="error-toast"]'
  ];
  const TRANSIENT_ERROR_CONTAINER_COMBINED = TRANSIENT_ERROR_CONTAINER_SELECTORS.join(',');

  const RETRY_ICON_SELECTOR =
    'mat-icon[fonticon="refresh"],mat-icon[fonticon="replay"],mat-icon[fonticon="autorenew"],mat-icon[fonticon="sync"],mat-icon[fonticon="restart_alt"],mat-icon[data-mat-icon-name="refresh"],mat-icon[data-mat-icon-name="replay"],mat-icon[data-mat-icon-name="autorenew"],mat-icon[data-mat-icon-name="sync"]';

  const RETRY_BUTTON_KEYWORDS = [
    'retry',
    'try again',
    'reload',
    'regenerate',
    'redo',
    'refresh',
    '重试',
    '重試',
    '再试',
    '再試',
    '再试一次',
    '再試一次',
    '重新加载',
    '重新載入',
    '重新生成',
    '重新尝试',
    '重新嘗試',
    '刷新',
    '再試行',
    'やり直す',
    '再生成',
    '再読み込み'
  ];

  const DISMISS_ERROR_BUTTON_KEYWORDS = [
    'dismiss',
    'close',
    'ok',
    'got it',
    '关闭',
    '關閉',
    '知道了',
    '忽略',
    '閉じる'
  ];

  const SHORT_ERROR_SIGNALS = [
    'error',
    '错误',
    '錯誤',
    '报错',
    '報錯',
    '出错',
    '出錯',
    '失败',
    '失敗',
    'エラー'
  ];

  const NATIVE_BRANCH_BUTTON_SELECTORS = [
    'button[aria-label*="branch" i]',
    'button[aria-label*="fork" i]',
    'button[aria-label*="分支"]',
    '[data-test-id*="branch"]',
    '[role="menuitem"][aria-label*="branch" i]',
    '[role="menuitem"][aria-label*="分支"]'
  ];
  const NATIVE_BRANCH_BUTTON_COMBINED = NATIVE_BRANCH_BUTTON_SELECTORS.join(',');

  const USER_QUERY_SELECTORS = [
    'user-query',
    '.user-query',
    '[data-message-author-role="user"]',
    '.query-content'
  ];

  const USER_EDIT_ICON_SELECTOR =
    'mat-icon[fonticon="edit"],mat-icon[fonticon="edit_note"],mat-icon[data-mat-icon-name="edit"],mat-icon[data-mat-icon-name="edit_note"]';

  const USER_EDIT_BUTTON_KEYWORDS = [
    'edit',
    'edit text',
    'edit prompt',
    '编辑',
    '編輯',
    '修改',
    '編集'
  ];

  const USER_EDIT_SUBMIT_KEYWORDS = [
    'update',
    'save',
    'submit',
    'send',
    '更新',
    '保存',
    '儲存',
    '发送',
    '傳送',
    '送信',
    '保存して送信'
  ];

  function isRetryButtonElement(btn, doc, win) {
    if (!btn || btn.nodeType !== 1) return false;
    if (isIgnoredAncestor(btn) || isStopButtonElement(btn)) return false;
    if (!isElementVisible(btn, win, doc, { relaxHiddenLayout: true })) return false;
    try {
      if (typeof btn.querySelector === 'function' && btn.querySelector(RETRY_ICON_SELECTOR)) {
        return true;
      }
      if (typeof btn.querySelectorAll === 'function') {
        const icons = btn.querySelectorAll('mat-icon, .material-symbols-outlined, .material-symbols-rounded, .google-symbols');
        for (let i = 0; i < icons.length; i++) {
          const txt = D.normalizeText(icons[i].textContent || '');
          if (txt === 'refresh' || txt === 'replay' || txt === 'autorenew' || txt === 'sync' || txt === 'restart_alt') {
            return true;
          }
        }
      }
    } catch (_) {}
    const lbl = getElementLabel(btn);
    const aria = (btn.getAttribute && (btn.getAttribute('aria-label') || btn.getAttribute('title'))) || '';
    const combined = `${lbl} ${aria}`.trim();
    if (!combined || combined.length > 64) return false;
    return Boolean(
      D.matchButtonLabel(lbl, RETRY_BUTTON_KEYWORDS, { maxLen: 40, mode: 'exact_or_contains' }) ||
        D.matchButtonLabel(aria, RETRY_BUTTON_KEYWORDS, { maxLen: 64, mode: 'exact_or_contains' })
    );
  }

  function findRetryButtonNear(node, doc, win) {
    if (!node) return null;
    const scanContainer = (container) => {
      if (!container || typeof container.querySelectorAll !== 'function') return null;
      const roots = collectSearchRoots(container, []);
      const btns = queryAllFromRoots(roots, 'button, [role="button"]', []);
      for (const btn of btns) {
        if (isRetryButtonElement(btn, doc, win)) return btn;
      }
      return null;
    };

    const direct = scanContainer(node);
    if (direct) return direct;

    let parent = null;
    try {
      parent = node.parentElement || (node.getRootNode && node.getRootNode().host) || null;
    } catch (_) {}
    for (let depth = 0; depth < 2 && parent; depth++) {
      const tag = (parent.tagName || '').toUpperCase();
      if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN') break;
      const hit = scanContainer(parent);
      if (hit) return hit;
      try {
        parent = parent.parentElement || (parent.getRootNode && parent.getRootNode().host) || null;
      } catch (_) {
        parent = null;
      }
    }
    return null;
  }

  function findDismissButtonInside(container, doc, win) {
    if (!container || typeof container.querySelectorAll !== 'function') return null;
    const roots = collectSearchRoots(container, []);
    const btns = queryAllFromRoots(roots, 'button, [role="button"]', []);
    for (const btn of btns) {
      if (isIgnoredAncestor(btn) || isStopButtonElement(btn) || isRetryButtonElement(btn, doc, win)) continue;
      if (!isElementVisible(btn, win, doc, { relaxHiddenLayout: true })) continue;
      const lbl = getElementLabel(btn);
      const aria = (btn.getAttribute && (btn.getAttribute('aria-label') || btn.getAttribute('title'))) || '';
      if (
        D.matchButtonLabel(lbl, DISMISS_ERROR_BUTTON_KEYWORDS, { maxLen: 32, mode: 'exact_or_contains' }) ||
        D.matchButtonLabel(aria, DISMISS_ERROR_BUTTON_KEYWORDS, { maxLen: 48, mode: 'exact_or_contains' })
      ) {
        return btn;
      }
    }
    return null;
  }

  const NON_ERROR_RESOLUTION_RE = /修复|修復|已解决|已解決|解决|解決|完成|成功|正常|fixed|solved|resolved|success|completed/i;

  function hasExplicitErrorContainerHint(node) {
    if (!node || node.nodeType !== 1) return false;
    try {
      const role = (node.getAttribute && node.getAttribute('role') || '').toLowerCase();
      if (role === 'alert') return true;
      const tag = (node.tagName || '').toUpperCase();
      if (tag === 'MAT-SNACK-BAR-CONTAINER') return true;
      const cls =
        typeof node.className === 'string'
          ? node.className
          : (node.getAttribute && node.getAttribute('class')) || '';
      const testId = (node.getAttribute && node.getAttribute('data-test-id') || '').toLowerCase();
      return /\berror\b|error-|snack-bar|toast/i.test(cls) || testId.includes('error');
    } catch (_) {
      return false;
    }
  }

  function findStandaloneErrorWithReload(doc, win, searchRoots, turns, settings) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    // Reuse cached INTERACTIVE_SELECTOR results when inside ScanContext to avoid an extra full-DOM QSA
    const ctx = getActiveScanContext(doc, win);
    let btns;
    if (ctx && ctx.primaryRoots && roots === ctx.primaryRoots && ctx.qsaCache.has(INTERACTIVE_SELECTOR)) {
      const cached = ctx.qsaCache.get(INTERACTIVE_SELECTOR);
      btns = [];
      for (let k = 0; k < cached.length; k++) {
        const el = cached[k];
        if (!el) continue;
        const tag = (el.tagName || '').toUpperCase();
        if (tag === 'BUTTON' || (el.getAttribute && el.getAttribute('role') === 'button')) {
          btns.push(el);
        }
      }
    } else {
      btns = queryAllFromRoots(roots, 'button, [role="button"]', []);
    }
    const transientKws = (settings && settings.transientErrorKeywords) || D.DEFAULT_SETTINGS.transientErrorKeywords || [];
    const quotaKws = ((settings && settings.quotaErrorKeywords) || D.DEFAULT_SETTINGS.quotaErrorKeywords || [])
      .concat((settings && settings.customQuotaErrorKeywords) || []);

    const hasMultiTurns = Array.isArray(turns) && turns.length > 1;
    for (let i = btns.length - 1; i >= 0; i--) {
      const btn = btns[i];
      if (!btn || isIgnoredAncestor(btn)) continue;
      // Short-circuit historical turns BEFORE isStopButtonElement / isElementVisible / isRetryButtonElement
      if (hasMultiTurns && isInsideOlderTurn(btn, turns)) continue;
      if (isStopButtonElement(btn)) continue;
      if (!isElementVisible(btn, win, doc, { relaxHiddenLayout: true })) continue;
      if (!isRetryButtonElement(btn, doc, win)) continue;

      // Inspect surrounding wrapper (depth <= 2) for right-side / inline error badge + reload icon
      let cur = null;
      try {
        cur = btn.parentElement || (btn.getRootNode && btn.getRootNode().host) || null;
      } catch (_) {}
      for (let depth = 0; depth < 2 && cur; depth++) {
        const tag = (cur.tagName || '').toUpperCase();
        if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN') break;
        const explicitErr = hasExplicitErrorContainerHint(cur);
        if (!explicitErr && (tag === 'MODEL-RESPONSE' || tag === 'MESSAGE-CONTENT')) break;
        if (!explicitErr) {
          const curCls =
            typeof cur.className === 'string'
              ? cur.className
              : (cur.getAttribute && cur.getAttribute('class')) || '';
          if (/\b(model-response|response-container|markdown)\b/i.test(curCls)) break;
        }
        const rawTxt = stripIconGlyphsAndLigatures(readNodeTextFast(cur));
        if (rawTxt && rawTxt.length <= 240) {
          if (D.containsKeyword(rawTxt, quotaKws)) return null;
          let kwHit = D.containsKeyword(rawTxt, transientKws);
          if (!kwHit && rawTxt.length <= 28 && !NON_ERROR_RESOLUTION_RE.test(rawTxt)) {
            let hasProseBlock = false;
            try {
              hasProseBlock = Boolean(
                !explicitErr &&
                  typeof cur.querySelector === 'function' &&
                  cur.querySelector('p, pre, code, ul, ol')
              );
            } catch (_) {}
            if (!hasProseBlock) {
              kwHit = D.containsKeyword(rawTxt, SHORT_ERROR_SIGNALS);
            }
          }
          if (kwHit) {
            return {
              kind: 'right_error_reload',
              detail: kwHit,
              container: cur,
              retryBtn: btn,
              dismissBtn: findDismissButtonInside(cur, doc, win)
            };
          }
        }
        try {
          cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
        } catch (_) {
          cur = null;
        }
      }
    }
    return null;
  }

  function findNativeBranchButton(doc, win, searchRoots, turns) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const nodes = queryAllFromRoots(roots, NATIVE_BRANCH_BUTTON_COMBINED, []);
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (!n || isIgnoredAncestor(n)) continue;
      if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
      if (!isElementVisible(n, win, doc, { relaxHiddenLayout: true })) continue;
      return n;
    }
    return null;
  }

  function findLatestUserQueryEditButton(doc, win, searchRoots) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    let queries = [];
    for (const sel of USER_QUERY_SELECTORS) {
      const found = queryAllFromRoots(roots, sel, []).filter((n) => n && !isIgnoredAncestor(n));
      if (found.length > 0) {
        queries = found;
        break;
      }
    }
    if (queries.length === 0) return null;
    const latestQuery = queries[queries.length - 1];
    const qRoots = collectSearchRoots(latestQuery, []);
    const btns = queryAllFromRoots(qRoots, 'button, [role="button"]', []);
    for (const btn of btns) {
      if (!btn || isIgnoredAncestor(btn)) continue;
      if (!isElementVisible(btn, win, doc, { relaxHiddenLayout: true })) continue;
      try {
        if (typeof btn.querySelector === 'function' && btn.querySelector(USER_EDIT_ICON_SELECTOR)) {
          return { userQueryEl: latestQuery, editBtn: btn };
        }
      } catch (_) {}
      const lbl = getElementLabel(btn);
      const aria = (btn.getAttribute && (btn.getAttribute('aria-label') || btn.getAttribute('title'))) || '';
      if (
        D.matchButtonLabel(lbl, USER_EDIT_BUTTON_KEYWORDS, { maxLen: 32, mode: 'exact_or_contains' }) ||
        D.matchButtonLabel(aria, USER_EDIT_BUTTON_KEYWORDS, { maxLen: 48, mode: 'exact_or_contains' })
      ) {
        return { userQueryEl: latestQuery, editBtn: btn };
      }
    }
    return null;
  }

  function findEditSubmitButton(doc, win, searchRoots, userQueryEl) {
    const scopedToQuery = Boolean(userQueryEl && userQueryEl.isConnected !== false);
    const scope = scopedToQuery ? userQueryEl : (doc && (doc.body || doc));
    if (!scope) return null;
    const roots = collectSearchRoots(scope, []);
    const btns = queryAllFromRoots(roots, 'button, [role="button"]', []);
    for (let i = btns.length - 1; i >= 0; i--) {
      const btn = btns[i];
      if (!btn || isIgnoredAncestor(btn) || isStopButtonElement(btn)) continue;
      if (!scopedToQuery) {
        const cls = typeof btn.className === 'string' ? btn.className : '';
        if (/\bsend-button\b/i.test(cls) || isInsideRichTextareaOrInputArea(btn)) continue;
      }
      if (!isElementVisible(btn, win, doc, { relaxHiddenLayout: true })) continue;
      const lbl = getElementLabel(btn);
      const aria = (btn.getAttribute && (btn.getAttribute('aria-label') || btn.getAttribute('title'))) || '';
      if (
        D.matchButtonLabel(lbl, USER_EDIT_SUBMIT_KEYWORDS, { maxLen: 32, mode: 'exact_or_contains' }) ||
        D.matchButtonLabel(aria, USER_EDIT_SUBMIT_KEYWORDS, { maxLen: 48, mode: 'exact_or_contains' })
      ) {
        return btn;
      }
    }
    return null;
  }


  const exportsObj = {
    INTERACTIVE_SELECTOR,
    APPROVAL_EXTRA_SIBLING_KEYWORDS,
    GENERIC_AFFIRMATIVE_CONTINUE_SET,
    GENERIC_SINGLE_ALLOW_SET,
    EXPLICIT_TRUNCATION_CONTINUE_SET,
    DIALOG_OR_SURVEY_NEGATIVE_SIBLINGS,
    STOP_BUTTON_SELECTORS,
    LOADING_SELECTORS,
    TURN_SELECTORS,
    ALERT_SELECTORS,
    CONNECTING_STATUS_SELECTORS,
    CONNECTING_KEYWORDS,
    PROMPT_INPUT_SELECTORS,
    SEND_BUTTON_SELECTORS,
    STRONG_FOLLOWUP_PROMPT_CUES,
    FOLLOWUP_PROMPT_OVERRIDE_CUES,
    MISSING_CHIP_CONTINUE_CUES,
    MISSING_CHIP_CONTINUE_RE,
    POLITE_CLOSING_EXCLUSION_CUES,
    STOP_BUTTON_COMBINED_SELECTOR,
    LOADING_COMBINED_SELECTOR,
    ALERT_COMBINED_SELECTOR,
    CONNECTING_STATUS_COMBINED_SELECTOR,
    TOOL_OR_THINKING_COMBINED_SELECTOR,
    USER_STOPPED_RESPONSE_KEYWORDS,
    CHAT_USER_QUERY_SELECTORS,
    BG_ALLOW_RETRY_DELAY_MS,
    BG_CONTINUE_RETRY_DELAY_MS,
    BG_LATE_RETRY_DELAY_MS,
    MAX_BG_CLICK_ATTEMPTS,
    MAX_BG_HIDDEN_ATTEMPTS,
    STALL_STOP_SETTLE_MS,
    STALL_STOP_RETRY_MS,
    STALL_STOP_GIVEUP_MS,
    STALL_CONFIRM_RETRY_MS,
    STALL_SEND_SETTLE_MS,
    STALL_SEND_FALLBACK_MS,
    CANCEL_GENERATION_DIALOG_COMBINED,
    STOP_ICON_SELECTOR,
    SEND_ICON_SELECTOR,
    SEND_ICON_TEXT_SET,
    ICON_LIGATURE_TOKEN_RE,
    TRANSIENT_ERROR_CONTAINER_COMBINED,
    SHORT_ERROR_SIGNALS,
    NON_ERROR_RESOLUTION_RE,
    isNonChatGeminiUrl,
    isFreshChatLandingUrl,
    hasActiveToolOrThinking,
    formatTime,
    collectClickableElements,
    hasClickedSiblingButton,
    hasSiblingApprovalContext,
    isFollowUpChipElement,
    hasNegativeSiblingInGroup,
    getAssistantTurns,
    isInsideOlderTurn,
    getUserQueries,
    hasPendingUserQueryAfterLatestTurn,
    isBeforeLatestUserQuery,
    hasUserStoppedResponseNotice,
    computeResponseFingerprint,
    computeContentFingerprint,
    getLatestResponseText,
    resolveClickTarget,
    computeBellOffset,
    dispatchHumanHover,
    defaultClickElement,
    findCancelGenerationDialog,
    isInsideHudOrNonComposer,
    isStopButtonElement,
    findClosestButtonAncestor,
    findStopButton,
    isInsideRichTextareaOrInputArea,
    findPromptInput,
    isExcludedFromMainSend,
    findSendButton,
    readPromptInputText,
    dispatchSyntheticEvent,
    defaultFillPromptInput,
    dispatchEnterKey,
    stripIconGlyphsAndLigatures,
    isRetryButtonElement,
    findRetryButtonNear,
    findDismissButtonInside,
    hasExplicitErrorContainerHint,
    findStandaloneErrorWithReload,
    findNativeBranchButton,
    findLatestUserQueryEditButton,
    findEditSubmitButton
  };

  root.GMAH_DOM_QUERIES = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
