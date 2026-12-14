(function (root) {
  'use strict';

  const D =
    root.GMAH_DEFAULTS ||
    (typeof require === 'function' ? require('./defaults.js') : null);

  if (!D) {
    throw new Error('GMAH_DEFAULTS must be loaded before content.js');
  }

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
      const txt = (n.innerText || n.textContent || '').replace(/\s+/g, ' ').trim();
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

  function isIgnoredAncestor(el) {
    let cur = el;
    let depth = 0;
    const visited = new Set();
    if (cur && cur.nodeType !== 1) {
      try {
        cur = cur.parentElement || cur.parentNode || null;
        if (cur && cur.nodeType === 11 && cur.host) cur = cur.host;
      } catch (_) {
        cur = null;
      }
    }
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
          tag === 'TEXTAREA' ||
          tag === 'INPUT' ||
          tag === 'SCRIPT' ||
          tag === 'STYLE'
        ) {
          return true;
        }
        if (cur.getAttribute) {
          const role = (cur.getAttribute('role') || '').toLowerCase();
          if (role === 'navigation' || role === 'menubar') return true;
          if (cur.getAttribute('contenteditable') === 'true') return true;
          const testId = (cur.getAttribute('data-test-id') || '').toLowerCase();
          if (
            testId.includes('conversation-list') ||
            testId.includes('sidebar') ||
            testId.includes('sidenav') ||
            testId.includes('feedback') ||
            testId.includes('survey')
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

  function hasAncestorRoleOrTag(el, roles, tags) {
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        const tag = (cur.tagName || '').toUpperCase();
        if (tags && tags.indexOf(tag) >= 0) return true;
        if (cur.getAttribute) {
          const role = (cur.getAttribute('role') || '').toLowerCase();
          if (roles && roles.indexOf(role) >= 0) return true;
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

  function isInsideMenu(el) {
    return hasAncestorRoleOrTag(el, ['menu'], ['MAT-MENU']);
  }

  function isInsideModalDialog(el) {
    return hasAncestorRoleOrTag(el, ['dialog', 'alertdialog'], ['DIALOG', 'MAT-DIALOG-CONTAINER']);
  }

  function isElementVisible(el, win, doc, opts) {
    if (!el || el.nodeType !== 1) return false;
    try {
      if (el.disabled === true || el.hidden === true) return false;
      if (el.getAttribute) {
        if (el.getAttribute('aria-disabled') === 'true') return false;
        if (el.getAttribute('aria-hidden') === 'true') return false;
      }
    } catch (_) {}

    const w = win || (typeof window !== 'undefined' ? window : null);
    const d = doc || (el.ownerDocument || (typeof document !== 'undefined' ? document : null));

    const isPageHidden = Boolean(d && d.hidden === true);
    const isBgOrUnfocused = Boolean(d && isBackgroundOrUnfocused(d, w));
    let isWindowMinimized = false;
    try {
      isWindowMinimized = Boolean(
        isPageHidden &&
        (
          !w ||
          (w.innerWidth === 0 && w.innerHeight === 0) ||
          (w.outerWidth === 0 && w.outerHeight === 0) ||
          (typeof w.screenX === 'number' && w.screenX <= -32000) ||
          (typeof w.screenY === 'number' && w.screenY <= -32000) ||
          (typeof w.screenLeft === 'number' && w.screenLeft <= -32000) ||
          (typeof w.screenTop === 'number' && w.screenTop <= -32000) ||
          w.minimized === true ||
          w.isMinimized === true ||
          w.windowState === 'minimized' ||
          (d && (d.minimized === true || d.isMinimized === true || d.windowState === 'minimized'))
        )
      );
    } catch (_) {}
    const relaxHiddenLayout = Boolean(opts && opts.relaxHiddenLayout && isBgOrUnfocused);
    const relaxZeroRectOnly = Boolean(opts && opts.relaxZeroRectOnly && isPageHidden);

    let selfDisplay = '';
    let explicitPointerEvents = null;
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        if (cur.hidden === true) return false;
        if (cur.getAttribute && cur.getAttribute('aria-hidden') === 'true') return false;
        const curCls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (/\b(ng-hide|cdk-visually-hidden|visually-hidden|display-none|d-none|invisible)\b/i.test(curCls)) {
          return false;
        }
        if (w && typeof w.getComputedStyle === 'function') {
          const style = w.getComputedStyle(cur);
          if (style) {
            if (cur === el) {
              selfDisplay = style.display || '';
              if (style.pointerEvents) explicitPointerEvents = style.pointerEvents;
            }
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const op = parseFloat(style.opacity);
            if (!relaxHiddenLayout && style.opacity !== '' && Number.isFinite(op) && op === 0) return false;
            if (cur === el) {
              if (
                (!relaxHiddenLayout && style.width === '0px' && style.height === '0px') ||
                (typeof style.transform === 'string' && /scale\(\s*0(?:\s*,\s*0)?\s*\)/i.test(style.transform))
              ) {
                return false;
              }
            }
            if (style.pointerEvents === 'none' && explicitPointerEvents !== 'auto') return false;
          }
        }
      } catch (_) {
        // Ignore computed style errors in exotic nodes
      }
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }

    if (!relaxHiddenLayout && !relaxZeroRectOnly && !isWindowMinimized && selfDisplay !== 'contents' && typeof el.getBoundingClientRect === 'function') {
      try {
        const rect = el.getBoundingClientRect();
        if (rect && rect.width === 0 && rect.height === 0) return false;
      } catch (_) {
        // Ignore
      }
    }
    return true;
  }

  function isIconOrDecorativeNode(node) {
    if (!node || node.nodeType !== 1) return false;
    const tag = (node.tagName || '').toUpperCase();
    if (
      tag === 'MAT-ICON' ||
      tag === 'SVG' ||
      tag === 'IMG' ||
      tag === 'SCRIPT' ||
      tag === 'STYLE'
    ) {
      return true;
    }
    if (node.hidden === true) return true;
    if (node.style && (node.style.display === 'none' || node.style.visibility === 'hidden')) {
      return true;
    }
    if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') {
      return true;
    }
    const cls =
      typeof node.className === 'string'
        ? node.className
        : (node.getAttribute && node.getAttribute('class')) || '';
    if (
      /\b(mat-icon|material-icons|material-symbols(?:-outlined|-rounded|-sharp)?|google-symbols|mat-mdc-button-touch-target|mat-ripple|cdk-visually-hidden)\b/i.test(
        cls
      )
    ) {
      return true;
    }
    return false;
  }

  function appendLabelChunk(acc, part) {
    const cleanPart = typeof part === 'string' ? part.replace(/[\u200B-\u200D\uFEFF]/g, '') : '';
    if (!cleanPart) return acc;
    if (!acc) return cleanPart;
    // Insert a single space when adjacent inline tags split ASCII words (e.g. <span>Always</span><span>allow</span>)
    // without inserting artificial spaces between CJK characters (e.g. <span>始终</span><span>允许</span>).
    if (/[a-z0-9]$/i.test(acc) && /^[a-z0-9]/i.test(cleanPart)) {
      return acc + ' ' + cleanPart;
    }
    return acc + cleanPart;
  }

  function extractVisibleLabelText(node, isRoot, depth, seen) {
    if (!node) return '';
    const d = typeof depth === 'number' ? depth : 0;
    if (d > 32) return '';
    const visited = seen || new Set();
    if (visited.has(node)) return '';
    visited.add(node);

    try {
      if (!isRoot && isIconOrDecorativeNode(node)) return '';

      // Support Material Web Components (<md-filled-button> etc.) that project labels via <slot>
      if (
        node.nodeType === 1 &&
        (node.tagName || '').toUpperCase() === 'SLOT' &&
        typeof node.assignedNodes === 'function'
      ) {
        let assigned = [];
        try {
          assigned = node.assignedNodes({ flatten: true }) || [];
        } catch (_) {
          assigned = [];
        }
        if (assigned.length > 0) {
          let slotOut = '';
          for (let i = 0; i < assigned.length; i++) {
            const item = assigned[i];
            if (!item) continue;
            if (item.nodeType === 3) {
              slotOut = appendLabelChunk(slotOut, item.nodeValue || item.textContent || '');
            } else if (item.nodeType === 1 && !isIconOrDecorativeNode(item)) {
              slotOut = appendLabelChunk(slotOut, extractVisibleLabelText(item, false, d + 1, visited));
            }
          }
          return slotOut.replace(/\s+/g, ' ').trim();
        }
      }

      if (node.childNodes && typeof node.childNodes.length === 'number' && node.childNodes.length > 0) {
        let out = '';
        for (let i = 0; i < node.childNodes.length; i++) {
          const child = node.childNodes[i];
          if (!child) continue;
          if (child.nodeType === 3) {
            out = appendLabelChunk(out, child.nodeValue || child.textContent || '');
          } else if (child.nodeType === 1) {
            if (isIconOrDecorativeNode(child)) continue;
            out = appendLabelChunk(out, extractVisibleLabelText(child, false, d + 1, visited));
          }
        }
        const cleaned = out.replace(/\s+/g, ' ').trim();
        if (cleaned) return cleaned;
        return node.shadowRoot ? extractVisibleLabelText(node.shadowRoot, false, d + 1, visited) : '';
      }

      if (node.children && node.children.length > 0) {
        let out = typeof node._ownText === 'string' ? node._ownText : '';
        for (let i = 0; i < node.children.length; i++) {
          const child = node.children[i];
          if (!child || isIconOrDecorativeNode(child)) continue;
          out = appendLabelChunk(out, extractVisibleLabelText(child, false, d + 1, visited));
        }
        const cleaned = out.replace(/\s+/g, ' ').trim();
        if (cleaned) return cleaned;
        return node.shadowRoot ? extractVisibleLabelText(node.shadowRoot, false, d + 1, visited) : '';
      }

      const direct = (node.innerText || node.textContent || '').replace(/\s+/g, ' ').trim();
      if (direct) return direct;

      if (node.shadowRoot) {
        return extractVisibleLabelText(node.shadowRoot, false, d + 1, visited);
      }
    } catch (_) {}
    return '';
  }

  function getElementLabel(el) {
    if (!el) return '';
    try {
      const text = extractVisibleLabelText(el, true);
      if (text) return text;
      if (el.getAttribute) {
        return (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      }
    } catch (_) {}
    return '';
  }

  /**
   * Collects the root node plus all nested open ShadowRoots once per scan pass.
   */
  function collectSearchRoots(rootNode, out, depth, seen) {
    const roots = out || [];
    if (!rootNode) return roots;
    const visited = seen || new Set();
    if (visited.has(rootNode)) return roots;
    visited.add(rootNode);
    roots.push(rootNode);

    const d = typeof depth === 'number' ? depth : 0;
    if (d >= 32 || roots.length >= 256) return roots;

    if (typeof rootNode.querySelectorAll === 'function') {
      try {
        const allNodes = rootNode.querySelectorAll('*');
        for (let i = 0; i < allNodes.length; i++) {
          const node = allNodes[i];
          if (node && node.shadowRoot && !visited.has(node.shadowRoot)) {
            collectSearchRoots(node.shadowRoot, roots, d + 1, visited);
          }
        }
      } catch (_) {}
    }
    return roots;
  }

  function queryAllFromRoots(roots, selector, out) {
    const results = out || [];
    if (!Array.isArray(roots)) return results;
    for (let r = 0; r < roots.length; r++) {
      const rootNode = roots[r];
      if (!rootNode || typeof rootNode.querySelectorAll !== 'function') continue;
      try {
        const matched = rootNode.querySelectorAll(selector);
        for (let i = 0; i < matched.length; i++) {
          results.push(matched[i]);
        }
      } catch (_) {}
    }
    return results;
  }

  /**
   * Collects all elements matching a selector across light DOM and open shadow roots.
   */
  function queryAllDeep(rootNode, selector, out) {
    return queryAllFromRoots(collectSearchRoots(rootNode, []), selector, out);
  }

  function collectClickableElements(doc, win, searchRoots) {
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const raw = queryAllFromRoots(roots, INTERACTIVE_SELECTOR, []);
    const seen = new Set();
    const valid = [];

    for (const el of raw) {
      if (!el || seen.has(el)) continue;
      seen.add(el);
      if (isIgnoredAncestor(el)) continue;
      if (!isElementVisible(el, win, doc, { relaxHiddenLayout: true })) continue;
      const label = getElementLabel(el);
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
        // Keep only top-level turn containers so nested matches (e.g. nested .response-container)
        // never trick isInsideOlderTurn into rejecting a sibling continue button in the latest turn.
        const topLevel = filtered.filter(
          (n) => !filtered.some((other) => other !== n && containsDeep(other, n))
        );
        if (topLevel.length > 0) return topLevel;
      }
    }
    return [];
  }

  function containsDeep(ancestor, node) {
    if (!ancestor || !node) return false;
    try {
      if (typeof ancestor.contains === 'function' && ancestor.contains(node)) {
        return true;
      }
    } catch (_) {}
    let cur = node;
    let depth = 0;
    const visited = new Set();
    while (cur && depth++ < 64) {
      if (cur === ancestor) return true;
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        cur = cur.parentNode || (cur.nodeType === 11 ? cur.host : null) || null;
      } catch (_) {
        break;
      }
    }
    return false;
  }

  function isInsideOlderTurn(el, turns) {
    if (!turns || turns.length <= 1) return false;
    const latestTurn = turns[turns.length - 1];
    if (latestTurn && containsDeep(latestTurn, el)) {
      return false;
    }
    for (let i = 0; i < turns.length - 1; i++) {
      const oldTurn = turns[i];
      if (oldTurn && containsDeep(oldTurn, el)) {
        return true;
      }
    }
    return false;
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

  function isNodeBefore(a, b) {
    if (!a || !b || a === b) return false;
    if (typeof a.compareDocumentPosition === 'function') {
      try {
        return (a.compareDocumentPosition(b) & 4) !== 0;
      } catch (_) {}
    }
    const getAncestors = (node) => {
      const chain = [];
      let cur = node;
      let depth = 0;
      const seen = new Set();
      while (cur && depth++ < 64 && !seen.has(cur)) {
        seen.add(cur);
        chain.push(cur);
        try {
          cur = cur.parentNode || (cur.nodeType === 11 ? cur.host : null) || null;
        } catch (_) {
          break;
        }
      }
      return chain;
    };
    const aChain = getAncestors(a);
    const bChain = getAncestors(b);
    const bSet = new Set(bChain);
    for (let i = 0; i < aChain.length; i++) {
      if (bSet.has(aChain[i])) {
        const lca = aChain[i];
        const aChild = i > 0 ? aChain[i - 1] : a;
        const bIdx = bChain.indexOf(lca);
        const bChild = bIdx > 0 ? bChain[bIdx - 1] : b;
        if (aChild === bChild) return false;
        const list = lca.children || lca.childNodes;
        if (list && typeof list.length === 'number') {
          let ia = -1;
          let ib = -1;
          for (let k = 0; k < list.length; k++) {
            if (list[k] === aChild) ia = k;
            if (list[k] === bChild) ib = k;
          }
          if (ia >= 0 && ib >= 0) return ia < ib;
        }
        break;
      }
    }
    return false;
  }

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
        const topLevel = filtered.filter(
          (n) => !filtered.some((other) => other !== n && containsDeep(other, n))
        );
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

  function hasUserStoppedResponseNotice(doc, win, searchRoots, turns, userQueries) {
    if (!doc) return false;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const candidates = queryAllFromRoots(
      roots,
      '[role="status"], [data-test-id*="stop"], .stopped-response, .stop-response, .response-stopped, .turn-stopped, p, span, div',
      []
    );
    const latestTurn = Array.isArray(turns) && turns.length > 0 ? turns[turns.length - 1] : null;
    for (let i = candidates.length - 1; i >= 0; i--) {
      const n = candidates[i];
      if (!n || isIgnoredAncestor(n)) continue;
      if (hasAncestorRoleOrTag(n, [], ['USER-QUERY'])) continue;
      if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
      if (Array.isArray(userQueries) && userQueries.length > 0 && isBeforeLatestUserQuery(n, userQueries)) continue;
      if (latestTurn && !containsDeep(latestTurn, n) && isNodeBefore(n, latestTurn)) continue;
      const raw = (n.innerText || n.textContent || '').replace(/\s+/g, ' ').trim();
      if (!raw || raw.length > 60) continue;
      if (D.matchButtonLabel(raw, USER_STOPPED_RESPONSE_KEYWORDS, { maxLen: 60, mode: 'exact' })) {
        if (isElementVisible(n, win, doc, { relaxHiddenLayout: true })) {
          return true;
        }
      }
    }
    return false;
  }

  function computeResponseFingerprint(turns) {
    if (!turns || turns.length === 0) return null;
    const latest = turns[turns.length - 1];
    const text = D.normalizeText(latest.innerText || latest.textContent || '');
    if (!text) return null;
    const tail = text.slice(-300);
    return `${turns.length}|${text.length}|${tail}`;
  }

  function computeContentFingerprint(turns) {
    if (!turns || turns.length === 0) return null;
    const latest = turns[turns.length - 1];
    const text = D.normalizeText(latest.innerText || latest.textContent || '');
    if (!text) return null;
    const tail = text.slice(-300);
    return `${text.length}|${tail}`;
  }

  function getLatestResponseText(turns) {
    if (!turns || turns.length === 0) return '';
    const latest = turns[turns.length - 1];
    return (latest.innerText || latest.textContent || '').trim();
  }

  const BG_ALLOW_RETRY_DELAY_MS = 2500;
  const BG_CONTINUE_RETRY_DELAY_MS = 3500;
  const BG_LATE_RETRY_DELAY_MS = 12000;
  const MAX_BG_CLICK_ATTEMPTS = 2;
  const MAX_BG_HIDDEN_ATTEMPTS = 4;

  function isBackgroundOrUnfocused(doc, win) {
    if (!doc) return false;
    try {
      if (doc.hidden === true || doc.visibilityState === 'hidden' || doc.visibilityState === 'prerender') {
        return true;
      }
      if (doc.minimized === true || doc.isMinimized === true || doc.windowState === 'minimized') {
        return true;
      }
    } catch (_) {}
    const w = win || (doc.defaultView) || (typeof window !== 'undefined' ? window : null);
    if (w) {
      try {
        if (
          w.minimized === true ||
          w.isMinimized === true ||
          w.windowState === 'minimized' ||
          (w.innerWidth === 0 && w.innerHeight === 0) ||
          (w.outerWidth === 0 && w.outerHeight === 0) ||
          (typeof w.screenX === 'number' && w.screenX <= -32000) ||
          (typeof w.screenY === 'number' && w.screenY <= -32000) ||
          (typeof w.screenLeft === 'number' && w.screenLeft <= -32000) ||
          (typeof w.screenTop === 'number' && w.screenTop <= -32000)
        ) {
          return true;
        }
      } catch (_) {}
    }
    if (typeof doc.hasFocus === 'function') {
      try {
        return !doc.hasFocus();
      } catch (_) {}
    }
    return false;
  }

  function isNoisyMutationTarget(node) {
    let cur = node;
    let depth = 0;
    const visited = new Set();
    if (cur && cur.nodeType !== 1) {
      try {
        cur = cur.parentElement || cur.parentNode || null;
        if (cur && cur.nodeType === 11 && cur.host) cur = cur.host;
      } catch (_) {
        cur = null;
      }
    }
    while (cur && cur.nodeType === 1 && depth++ < 8) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        if (isIconOrDecorativeNode(cur)) return true;
        const tag = (cur.tagName || '').toUpperCase();
        if (
          tag === 'MAT-PROGRESS-SPINNER' ||
          tag === 'MAT-PROGRESS-BAR' ||
          tag === 'CANVAS' ||
          tag === 'PATH' ||
          tag === 'CIRCLE' ||
          tag === 'RECT' ||
          tag === 'BARD-AVATAR' ||
          tag === 'LOTTIE-ANIMATION'
        ) {
          return true;
        }
        const role = cur.getAttribute ? (cur.getAttribute('role') || '').toLowerCase() : '';
        if (role === 'tooltip' || role === 'progressbar' || role === 'status') return true;
        const cls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (
          /\b(mat-ripple|mat-mdc-ripple-element|mat-ripple-element|mat-mdc-button-ripple|mdc-button__ripple|cdk-overlay-backdrop|cdk-visually-hidden|mdc-tooltip|mat-mdc-tooltip|streaming-indicator|loading-text)\b/i.test(
            cls
          )
        ) {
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
        const raw = stripIconGlyphsAndLigatures(dialog.innerText || dialog.textContent || '');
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
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const nodes = queryAllFromRoots(roots, STOP_BUTTON_COMBINED_SELECTOR, []);
    for (const n of nodes) {
      if (!n || isIgnoredAncestor(n)) continue;
      if (isElementVisible(n, win, doc)) return n;
    }
    const iconNodes = queryAllFromRoots(roots, STOP_ICON_SELECTOR, []);
    for (const icon of iconNodes) {
      if (!icon || isIgnoredAncestor(icon)) continue;
      const btn = findClosestButtonAncestor(icon);
      if (btn && !isIgnoredAncestor(btn) && isElementVisible(btn, win, doc)) return btn;
    }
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
        if (isElementVisible(n, win, doc, bgOpts)) return n;
      }
      for (const icon of iconNodes) {
        if (!icon || isIgnoredAncestor(icon)) continue;
        const btn = findClosestButtonAncestor(icon);
        if (btn && !isIgnoredAncestor(btn) && isElementVisible(btn, win, doc, bgOpts)) {
          return btn;
        }
      }
    }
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
    let fallback = null;
    for (const sel of PROMPT_INPUT_SELECTORS) {
      const nodes = queryAllFromRoots(roots, sel, []);
      for (const n of nodes) {
        if (!n || isInsideHudOrNonComposer(n)) continue;
        if (n.readOnly === true) continue;
        if (n.getAttribute) {
          if (n.getAttribute('readonly') !== null) continue;
          if (n.getAttribute('aria-readonly') === 'true') continue;
        }
        if (!isElementVisible(n, win, doc, { relaxHiddenLayout: true })) continue;
        if (isInsideRichTextareaOrInputArea(n)) return n;
        if (!fallback) fallback = n;
      }
      if (fallback) return fallback;
    }
    return fallback;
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
    for (const sel of SEND_BUTTON_SELECTORS) {
      const nodes = queryAllFromRoots(roots, sel, []);
      for (const n of nodes) {
        if (!n || isExcludedFromMainSend(n)) continue;
        if (!isElementVisible(n, win, doc, { relaxHiddenLayout: true })) continue;
        if (isInsideRichTextareaOrInputArea(n)) return n;
        if (!fallback) fallback = n;
      }
      if (fallback) return fallback;
    }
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
        : String(el.innerText || el.textContent || '');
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

  // ---------------------------------------------------------------------------
  // Default Model Lock & Responsive Model Switcher Detection (Desktop / Mobile / Zoom / BG)
  // ---------------------------------------------------------------------------

  const MODEL_SWITCHER_SELECTORS = [
    'bard-mode-switcher button',
    'bard-mode-switcher [role="button"]',
    '[data-test-id="bard-mode-menu-button"]',
    '[data-test-id*="bard-mode-menu"] button',
    '[data-test-id*="model-selector"]',
    '[data-test-id*="model-switcher"]',
    '[data-test-id*="mode-switcher"] button',
    '[data-test-id*="bard-mode"] button',
    'button.gds-mode-switch-button',
    'button.input-area-switch',
    'model-picker button',
    'model-switcher button',
    '.model-picker-button',
    '.model-selector-button',
    'button[aria-haspopup="menu"][aria-label*="model" i]',
    'button[aria-haspopup="listbox"][aria-label*="model" i]',
    'button[aria-label*="switch model" i]',
    'button[aria-label*="choose model" i]',
    'button[aria-label*="select model" i]',
    'button[aria-label*="open mode picker" i]',
    'button[aria-label*="mode picker" i]',
    'button[aria-label*="model" i]',
    'button[aria-label*="模型"]',
    'button[aria-label*="模式选择"]',
    'button[aria-label*="模式選擇"]',
    'button[aria-label*="モデル"]',
    'button[aria-label*="モードを選択"]',
    '[role="button"][aria-label*="model" i]',
    '[role="button"][aria-label*="模型"]',
    '[role="button"][aria-label*="モデル"]'
  ];

  const MODEL_MENU_CONTAINER_SELECTORS = [
    'bard-mode-switcher-menu',
    '[data-test-id*="bard-mode-menu"]',
    '[data-test-id*="model-menu"]',
    '.bard-mode-list',
    '.mat-mdc-menu-panel',
    'mat-bottom-sheet-container',
    '.mat-bottom-sheet-container',
    '[role="menu"]',
    '[role="listbox"]',
    '.cdk-overlay-pane',
    'mat-dialog-container',
    '[role="dialog"]'
  ];

  const MODEL_OPTION_SELECTORS = [
    '[role="menuitemradio"]',
    '[role="menuitem"]',
    '[role="option"]',
    '[role="radio"]',
    '[role="tab"]',
    'mat-button-toggle button',
    'mat-button-toggle',
    'button.mat-mdc-menu-item',
    'button.bard-mode-list-button',
    'button[data-test-id*="mode"]',
    'button[data-test-id*="model"]',
    '.mode-option',
    '.model-option',
    'button',
    '[role="button"]'
  ];

  const THINKING_LEVEL_SUBMENU_KEYWORDS = [
    'thinking level',
    'thinking effort',
    'reasoning level',
    'reasoning effort',
    '思考等级',
    '思考等級',
    '思考程度',
    '思考深度',
    '推理等级',
    '推理等級',
    '思考レベル',
    '推論レベル'
  ];

  function isThinkingLevelSubmenuLabel(raw) {
    const norm = D.normalizeModelName(raw);
    if (!norm || norm.length > 48) return false;
    return Boolean(D.containsKeyword(norm, THINKING_LEVEL_SUBMENU_KEYWORDS));
  }

  const MODEL_UNAVAILABLE_KEYWORDS = [
    'limit reached',
    'reached your limit',
    'usage limit',
    'usage cap',
    'quota exceeded',
    'unavailable',
    'not available',
    'temporarily unavailable',
    'coming soon',
    'locked',
    '已达上限',
    '已達上限',
    '达到使用上限',
    '達到使用上限',
    '额度已用完',
    '額度已用完',
    '配额已用完',
    '配額已用完',
    '暂不可用',
    '暫不可用',
    '不可用',
    '无法使用',
    '無法使用',
    '上限に達しました',
    '利用できません',
    '利用上限'
  ];

  const MODEL_SWITCH_ERROR_KEYWORDS = [
    "can't switch",
    'cannot switch',
    'unable to switch',
    'model unavailable',
    'model is unavailable',
    'switched to',
    'switched back',
    'limit reached',
    'reached your limit',
    'usage limit',
    'quota exceeded',
    '无法切换',
    '無法切換',
    '模型不可用',
    '已切换',
    '已切換',
    '已达上限',
    '已達上限',
    '额度已用完',
    '額度已用完',
    '切り替えられません',
    '切り替わりました',
    '利用できません',
    '上限に達しました'
  ];

  const MODEL_UPSELL_OPTION_KEYWORDS = [
    'upgrade',
    'subscribe',
    'get gemini',
    'try gemini advanced',
    'google ai plan',
    'google one',
    'start trial',
    'learn more',
    'close',
    'dismiss',
    '升级',
    '升級',
    '开通',
    '開通',
    '订阅',
    '訂閱',
    '了解更多',
    '关闭',
    '關閉',
    'アップグレード',
    '詳細を見る',
    'プランを変更',
    '閉じる'
  ];

  const NON_MODEL_TRIGGER_KEYWORDS = [
    'send',
    'submit',
    'stop',
    'upload',
    'attach',
    'add file',
    'add files',
    'add photo',
    'add image',
    'microphone',
    'use microphone',
    'voice',
    'dictate',
    'settings',
    'account',
    'google account',
    'profile',
    'avatar',
    'sign out',
    'log out',
    'new chat',
    'sidebar',
    'side panel',
    'navigation',
    'main menu',
    'collapse menu',
    'expand menu',
    'feedback',
    'help',
    'upgrade',
    'delete',
    'copy',
    'edit',
    'share',
    'tools',
    'extensions',
    'more options',
    'more actions',
    '发送',
    '發送',
    '傳送',
    '提交',
    '停止',
    '上传',
    '上傳',
    '附件',
    '添加文件',
    '新增檔案',
    '麦克风',
    '麥克風',
    '语音',
    '語音',
    '设置',
    '設定',
    '账号',
    '帳號',
    '账户',
    '帳戶',
    '头像',
    '頭像',
    '侧边栏',
    '側邊欄',
    '主菜单',
    '主選單',
    '更多选项',
    '更多選項',
    '新对话',
    '新對話',
    '升级',
    '升級',
    '删除',
    '刪除',
    '复制',
    '複製',
    '工具',
    '送信',
    'マイク',
    '新しいチャット',
    'サイドバー',
    'アカウント',
    'その他'
  ];

  const GENERIC_MODEL_TRIGGER_LABELS = new Set([
    'model',
    'models',
    'mode',
    'modes',
    'switch model',
    'choose model',
    'select model',
    'open mode picker',
    'mode picker',
    'model picker',
    'model switcher',
    'gemini',
    '模型',
    '模式',
    '切换模型',
    '切換模型',
    '选择模型',
    '選擇模型',
    '打开模式选择器',
    '開啟模式選擇器',
    'モデル',
    'モード',
    'モデルを選択',
    'モードを選択'
  ]);

  const KNOWN_MODEL_NAME_HINTS = [
    'auto',
    'hydrogen',
    'neon',
    'argon',
    'carbon',
    'pro',
    'fast',
    'thinking',
    'flash',
    'ultra',
    '4.0',
    '2.5',
    '2.0',
    '3.0',
    '3.1',
    '自动',
    '自動',
    '快速',
    '思考',
    '高速',
    '深度思考',
    '思考モード'
  ];

  const MODEL_DROPDOWN_ICON_NAMES = new Set([
    'keyboard_arrow_down',
    'expand_more',
    'arrow_drop_down',
    'chevron_down',
    'unfold_more',
    'stat_minus_1',
    'keyboard_arrow_up',
    'expand_less',
    'arrow_drop_up',
    'chevron_up',
    'stat_1'
  ]);

  const MODEL_DROPDOWN_ICON_SELECTOR = [
    'mat-icon[fonticon="keyboard_arrow_down"]',
    'mat-icon[fonticon="expand_more"]',
    'mat-icon[fonticon="arrow_drop_down"]',
    'mat-icon[fonticon="chevron_down"]',
    'mat-icon[fonticon="unfold_more"]',
    'mat-icon[fonticon="stat_minus_1"]',
    'mat-icon[fonticon="keyboard_arrow_up"]',
    'mat-icon[fonticon="expand_less"]',
    'mat-icon[fonticon="arrow_drop_up"]',
    'mat-icon[fonticon="chevron_up"]',
    'mat-icon[fonticon="stat_1"]',
    'mat-icon[data-mat-icon-name="keyboard_arrow_down"]',
    'mat-icon[data-mat-icon-name="expand_more"]',
    'mat-icon[data-mat-icon-name="arrow_drop_down"]',
    'mat-icon[data-mat-icon-name="chevron_down"]',
    'mat-icon[data-mat-icon-name="unfold_more"]',
    'mat-icon[data-mat-icon-name="stat_minus_1"]',
    'mat-icon[data-mat-icon-name="keyboard_arrow_up"]',
    'mat-icon[data-mat-icon-name="expand_less"]',
    'mat-icon[data-mat-icon-name="arrow_drop_up"]',
    'mat-icon[data-mat-icon-name="chevron_up"]',
    'mat-icon[data-mat-icon-name="stat_1"]'
  ].join(',');

  const DISALLOWED_TRIGGER_ICON_NAMES = new Set([
    'send',
    'arrow_upward',
    'arrow_upward_alt',
    'north',
    'stop',
    'stop_circle',
    'square',
    'mic',
    'mic_none',
    'mic_off',
    'keyboard_voice',
    'graphic_eq',
    'add',
    'add_circle',
    'add_circle_outline',
    'add_photo_alternate',
    'attach_file',
    'upload',
    'upload_file',
    'cloud_upload',
    'image',
    'tune',
    'build',
    'extension',
    'menu',
    'menu_open',
    'dock_to_right',
    'side_navigation',
    'account_circle',
    'person',
    'more_vert',
    'more_horiz',
    'refresh',
    'replay',
    'autorenew',
    'content_copy',
    'thumb_up',
    'thumb_down'
  ]);

  const MODEL_CHECK_ICON_SELECTOR =
    'mat-icon[fonticon="check"],mat-icon[fonticon="done"],mat-icon[fonticon="check_circle"],mat-icon[fonticon="radio_button_checked"],mat-icon[data-mat-icon-name="check"],mat-icon[data-mat-icon-name="done"],mat-icon[data-mat-icon-name="check_circle"]';

  const MODEL_LOCK_ICON_SELECTOR =
    'mat-icon[fonticon="lock"],mat-icon[fonticon="lock_outline"],mat-icon[fonticon="block"],mat-icon[data-mat-icon-name="lock"],mat-icon[data-mat-icon-name="lock_outline"],mat-icon[data-mat-icon-name="block"]';

  const MODEL_SWITCH_OPEN_SETTLE_MS = 350;
  const MODEL_SWITCH_OPEN_TIMEOUT_MS = 1800;
  const MODEL_SWITCH_VERIFY_SETTLE_MS = 550;
  const MODEL_SWITCH_VERIFY_TIMEOUT_MS = 1800;
  const MODEL_SWITCH_RETRY_BACKOFF_MS = 1100;
  const MODEL_REVERT_WINDOW_MS = 90000;
  const MODEL_UNAVAILABLE_SOFT_COOLDOWN_MS = 30000;
  const USER_MODEL_INTERACTION_GRACE_MS = 4000;
  const NARROW_VIEWPORT_WIDTH_PX = 960;
  const VIEWPORT_RESIZE_GRACE_MS = 5000;

  function getDeepActiveElement(doc) {
    if (!doc) return null;
    try {
      let cur = doc.activeElement || null;
      let depth = 0;
      const seen = new Set();
      while (cur && depth++ < 16 && !seen.has(cur)) {
        seen.add(cur);
        if (cur.shadowRoot && cur.shadowRoot.activeElement) {
          cur = cur.shadowRoot.activeElement;
          continue;
        }
        break;
      }
      return cur;
    } catch (_) {
      return null;
    }
  }

  function isUserComposerFocused(doc) {
    const active = getDeepActiveElement(doc);
    if (!active || active.nodeType !== 1) return false;
    if (isInsideHudOrNonComposer(active)) return false;
    try {
      const tag = (active.tagName || '').toUpperCase();
      if (tag === 'TEXTAREA' || tag === 'INPUT') return true;
      if (active.getAttribute) {
        const ce = active.getAttribute('contenteditable');
        if (ce === 'true' || ce === '') return true;
        if ((active.getAttribute('role') || '').toLowerCase() === 'textbox') return true;
      }
      if (active.isContentEditable === true) return true;
      if (isInsideRichTextareaOrInputArea(active)) return true;
    } catch (_) {}
    return false;
  }

  function isIgnoredForModelSwitcher(el) {
    let cur = el;
    let depth = 0;
    const visited = new Set();
    if (cur && cur.nodeType !== 1) {
      try {
        cur = cur.parentElement || cur.parentNode || null;
        if (cur && cur.nodeType === 11 && cur.host) cur = cur.host;
      } catch (_) {
        cur = null;
      }
    }
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        if (cur.id === 'gmah-hud') return true;
        if (cur.getAttribute && cur.getAttribute('data-gmah-ignore') === 'true') return true;
        const tag = (cur.tagName || '').toUpperCase();
        // Explicitly ALLOW <HEADER> because Gemini's model switcher can live in the top header bar
        if (
          tag === 'NAV' ||
          tag === 'ASIDE' ||
          tag === 'PRE' ||
          tag === 'CODE' ||
          tag === 'TEXTAREA' ||
          tag === 'INPUT' ||
          tag === 'SCRIPT' ||
          tag === 'STYLE' ||
          tag === 'MODEL-RESPONSE' ||
          tag === 'USER-QUERY'
        ) {
          return true;
        }
        const cls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (/\b(model-response|response-container|user-query)\b/i.test(cls)) return true;
        if (cur.getAttribute) {
          const role = (cur.getAttribute('role') || '').toLowerCase();
          if (role === 'navigation' || role === 'menubar') return true;
          if (cur.getAttribute('contenteditable') === 'true') return true;
          if ((cur.getAttribute('data-message-author-role') || '').toLowerCase() === 'model') return true;
          const testId = (cur.getAttribute('data-test-id') || '').toLowerCase();
          if (
            testId.includes('conversation-list') ||
            testId.includes('sidebar') ||
            testId.includes('sidenav') ||
            testId.includes('feedback') ||
            testId.includes('survey')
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

  function isNodeDisabled(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      if (el.disabled === true) return true;
      if (el.getAttribute) {
        if (el.getAttribute('disabled') !== null) return true;
        if (el.getAttribute('aria-disabled') === 'true') return true;
      }
      const cls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (
        /\b(disabled|is-disabled|mat-mdc-button-disabled|mdc-button--disabled|mat-mdc-menu-item-disabled|mdc-list-item--disabled|locked|unavailable)\b/i.test(
          cls
        )
      ) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  /**
   * Like isElementVisible(), but does NOT treat disabled / aria-disabled elements as invisible,
   * so Model Guard can distinguish a disabled/locked model option from a missing one.
   */
  function isNodeDisplayed(el, win, doc, opts) {
    if (!el || el.nodeType !== 1) return false;
    try {
      if (el.hidden === true) return false;
      if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return false;
    } catch (_) {}

    const w = win || (typeof window !== 'undefined' ? window : null);
    const d = doc || (el.ownerDocument || (typeof document !== 'undefined' ? document : null));
    const isPageHidden = Boolean(d && d.hidden === true);
    const isBgOrUnfocused = Boolean(d && isBackgroundOrUnfocused(d, w));
    let isWindowMinimized = false;
    try {
      isWindowMinimized = Boolean(
        isPageHidden &&
          (!w ||
            (w.innerWidth === 0 && w.innerHeight === 0) ||
            (w.outerWidth === 0 && w.outerHeight === 0) ||
            (typeof w.screenX === 'number' && w.screenX <= -32000) ||
            (typeof w.screenY === 'number' && w.screenY <= -32000) ||
            w.minimized === true ||
            w.isMinimized === true ||
            w.windowState === 'minimized')
      );
    } catch (_) {}
    const relaxHiddenLayout = Boolean(opts && opts.relaxHiddenLayout && isBgOrUnfocused);

    let selfDisplay = '';
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        if (cur.hidden === true) return false;
        if (cur.getAttribute && cur.getAttribute('aria-hidden') === 'true') return false;
        const curCls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (/\b(ng-hide|cdk-visually-hidden|visually-hidden|display-none|d-none|invisible)\b/i.test(curCls)) {
          return false;
        }
        if (w && typeof w.getComputedStyle === 'function') {
          const style = w.getComputedStyle(cur);
          if (style) {
            if (cur === el) selfDisplay = style.display || '';
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const op = parseFloat(style.opacity);
            if (!relaxHiddenLayout && style.opacity !== '' && Number.isFinite(op) && op === 0) return false;
            if (cur === el) {
              if (
                (!relaxHiddenLayout && style.width === '0px' && style.height === '0px') ||
                (typeof style.transform === 'string' && /scale\(\s*0(?:\s*,\s*0)?\s*\)/i.test(style.transform))
              ) {
                return false;
              }
            }
          }
        }
      } catch (_) {}
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }

    if (!relaxHiddenLayout && !isWindowMinimized && selfDisplay !== 'contents' && typeof el.getBoundingClientRect === 'function') {
      try {
        const rect = el.getBoundingClientRect();
        if (rect && rect.width === 0 && rect.height === 0) return false;
      } catch (_) {}
    }
    return true;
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

  function isGarbledModelText(str) {
    if (typeof str !== 'string') return true;
    const trimmed = str.trim();
    if (!trimmed || trimmed.length > 64) return true;
    // Reject strings containing no ASCII alphanumeric or CJK/Kana characters (pure icon/symbol noise)
    if (!/[a-z0-9\u3040-\u30ff\u3400-\u9fff]/i.test(trimmed)) return true;
    // Reject obvious CSS / code / HTML fragments
    if (/[{}<>]|::|function\s*\(|var\s*\(--/i.test(trimmed)) return true;
    return false;
  }

  function isTruncatedModelText(raw) {
    if (typeof raw !== 'string') return false;
    return /(?:\.\.\.|…)\s*$/.test(raw.trim());
  }

  function cleanModelTriggerText(raw) {
    if (typeof raw !== 'string') return '';
    let s = stripIconGlyphsAndLigatures(raw)
      .replace(/[▾▼⌄›>^⌃▴▲]+$/g, '')
      .trim();
    if (!s) return '';

    // Extract model name from descriptive aria-label / title patterns on compact/narrow screens
    // e.g. "Switch model, currently Pro", "Open mode picker: 2.5 Pro", "当前模型：思考", "切换模型 (Pro)"
    const parenMatch = s.match(/[（(]([^（）()]{1,40})[)）]\s*$/);
    if (parenMatch) {
      const prefixNorm = D.normalizeText(s.slice(0, parenMatch.index));
      if (
        prefixNorm.includes('model') ||
        prefixNorm.includes('mode') ||
        prefixNorm.includes('模型') ||
        prefixNorm.includes('模式') ||
        prefixNorm.includes('モデル')
      ) {
        s = parenMatch[1].trim();
      }
    }

    s = s
      .replace(
        /^(?:open\s+mode\s+picker|mode\s+picker|model\s+switcher|model\s+selector|switch\s+model|choose\s+model|select\s+model|current\s+model|model|mode|切换模型|切換模型|选择模型|選擇模型|当前模型|當前模型|打开模式选择器|開啟模式選擇器|模型|模式|モデルを選択|モードを選択|現在のモデル|モデル)\s*[,，:：\-–—]\s*/i,
        ''
      )
      .replace(/^(?:currently|selected|当前为|當前為|当前|當前)\s*[:：]?\s*/i, '')
      .replace(/\s*(?:selected|已选|已選|選択中)$/i, '')
      .trim();

    if (isGarbledModelText(s)) return '';
    return s;
  }

  function isPureIconElement(node) {
    if (!node || node.nodeType !== 1) return false;
    const tag = (node.tagName || '').toUpperCase();
    if (tag === 'MAT-ICON' || tag === 'SVG' || tag === 'IMG' || tag === 'SCRIPT' || tag === 'STYLE') {
      return true;
    }
    const cls =
      typeof node.className === 'string'
        ? node.className
        : (node.getAttribute && node.getAttribute('class')) || '';
    if (
      /\b(mat-icon|material-icons|material-symbols(?:-outlined|-rounded|-sharp)?|google-symbols|mat-mdc-button-touch-target|mat-ripple)\b/i.test(
        cls
      )
    ) {
      return true;
    }
    return false;
  }

  /**
   * Reads text inside a model trigger including spans hidden via responsive CSS (display: none /
   * visibility: hidden / hidden / visually-hidden), while still skipping pure icon/decorative nodes.
   */
  function extractHiddenChildText(node, depth, seen) {
    if (!node) return '';
    const d = typeof depth === 'number' ? depth : 0;
    if (d > 20) return '';
    const visited = seen || new Set();
    if (visited.has(node)) return '';
    visited.add(node);

    try {
      if (node.nodeType === 1 && d > 0 && isPureIconElement(node)) return '';

      if (node.childNodes && typeof node.childNodes.length === 'number' && node.childNodes.length > 0) {
        let out = '';
        for (let i = 0; i < node.childNodes.length; i++) {
          const child = node.childNodes[i];
          if (!child) continue;
          if (child.nodeType === 3) {
            out = appendLabelChunk(out, child.nodeValue || child.textContent || '');
          } else if (child.nodeType === 1 && !isPureIconElement(child)) {
            out = appendLabelChunk(out, extractHiddenChildText(child, d + 1, visited));
          }
        }
        const cleaned = out.replace(/\s+/g, ' ').trim();
        if (cleaned) return cleaned;
        return node.shadowRoot ? extractHiddenChildText(node.shadowRoot, d + 1, visited) : '';
      }

      if (node.children && node.children.length > 0) {
        let out = typeof node._ownText === 'string' ? node._ownText : '';
        for (let i = 0; i < node.children.length; i++) {
          const child = node.children[i];
          if (!child || isPureIconElement(child)) continue;
          out = appendLabelChunk(out, extractHiddenChildText(child, d + 1, visited));
        }
        const cleaned = out.replace(/\s+/g, ' ').trim();
        if (cleaned) return cleaned;
        return node.shadowRoot ? extractHiddenChildText(node.shadowRoot, d + 1, visited) : '';
      }

      const direct = (node.textContent || node.innerText || '').replace(/\s+/g, ' ').trim();
      if (direct) return direct;
      if (node.shadowRoot) return extractHiddenChildText(node.shadowRoot, d + 1, visited);
    } catch (_) {}
    return '';
  }

  function extractModelLabelFromTrigger(el) {
    if (!el) return { label: '', isGeneric: true };
    let visibleText = '';
    try {
      visibleText = cleanModelTriggerText(extractVisibleLabelText(el, true));
    } catch (_) {}

    const visTruncated = isTruncatedModelText(visibleText);
    const normVis = D.normalizeModelName(visibleText);
    if (
      visibleText &&
      !visTruncated &&
      visibleText.length <= 48 &&
      normVis &&
      !GENERIC_MODEL_TRIGGER_LABELS.has(normVis)
    ) {
      return { label: visibleText, isGeneric: false };
    }

    // Fallback 1 for narrow / mobile / icon-only / truncated triggers: inspect aria-label / title / data attributes
    const attrSources = [];
    try {
      if (el.getAttribute) {
        attrSources.push(el.getAttribute('aria-label') || '');
        attrSources.push(el.getAttribute('title') || '');
        attrSources.push(el.getAttribute('data-model-name') || '');
        attrSources.push(el.getAttribute('data-model') || '');
      }
    } catch (_) {}

    for (const rawAttr of attrSources) {
      const cleaned = cleanModelTriggerText(rawAttr);
      const normAttr = D.normalizeModelName(cleaned);
      if (
        cleaned &&
        !isTruncatedModelText(cleaned) &&
        cleaned.length <= 48 &&
        normAttr &&
        !GENERIC_MODEL_TRIGGER_LABELS.has(normAttr)
      ) {
        return { label: cleaned, isGeneric: false };
      }
    }

    // Fallback 2: read text nodes inside button that were hidden by responsive CSS (e.g. display: none span)
    try {
      const hiddenRaw = extractHiddenChildText(el, 0);
      const hiddenCleaned = cleanModelTriggerText(hiddenRaw);
      const normHidden = D.normalizeModelName(hiddenCleaned);
      if (
        hiddenCleaned &&
        !isTruncatedModelText(hiddenCleaned) &&
        hiddenCleaned.length <= 48 &&
        normHidden &&
        !GENERIC_MODEL_TRIGGER_LABELS.has(normHidden)
      ) {
        return { label: hiddenCleaned, isGeneric: false };
      }
    } catch (_) {}

    return { label: visTruncated ? '' : (visibleText || ''), isGeneric: true };
  }

  function hasExplicitDropdownArrowIcon(el) {
    if (!el || typeof el.querySelector !== 'function') return false;
    try {
      if (el.querySelector(MODEL_DROPDOWN_ICON_SELECTOR)) return true;
      const icons = el.querySelectorAll(
        'mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons, .google-symbols'
      );
      for (let i = 0; i < icons.length; i++) {
        const fi =
          (icons[i].getAttribute &&
            (icons[i].getAttribute('fonticon') || icons[i].getAttribute('data-mat-icon-name'))) ||
          '';
        const txt = D.normalizeText(fi || icons[i].textContent || '');
        if (MODEL_DROPDOWN_ICON_NAMES.has(txt)) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function hasDropdownArrowIcon(el) {
    if (!el || typeof el.querySelector !== 'function') return false;
    if (hasExplicitDropdownArrowIcon(el)) return true;
    try {
      if (el.querySelector('svg')) return true;
    } catch (_) {}
    return false;
  }

  function isInsideHeaderOrComposer(el) {
    let cur = el;
    let depth = 0;
    const visited = new Set();
    while (cur && cur.nodeType === 1 && depth++ < 20) {
      if (visited.has(cur)) break;
      visited.add(cur);
      try {
        const tag = (cur.tagName || '').toUpperCase();
        if (
          tag === 'HEADER' ||
          tag === 'BARD-MODE-SWITCHER' ||
          tag === 'INPUT-AREA-V2' ||
          tag === 'RICH-TEXTAREA' ||
          tag === 'MODEL-PICKER' ||
          tag === 'MODEL-SWITCHER'
        ) {
          return true;
        }
        const cls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (
          /\b(top-bar|header|input-area|prompt-input|composer|text-input-field|mode-switcher|model-picker|model-selector)\b/i.test(
            cls
          )
        ) {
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

  const HARD_DISALLOWED_MODEL_TRIGGER_KEYWORDS = [
    'show thinking',
    'hide thinking',
    'thinking process',
    'model thoughts',
    'thoughts',
    'model info',
    'about model',
    'model details',
    'regenerate',
    'redo',
    '思考过程',
    '思考過程',
    '显示思考',
    '顯示思考',
    '隐藏思考',
    '隱藏思考',
    '查看思考',
    '模型信息',
    '模型資訊',
    '关于模型',
    '關於模型',
    '重新生成'
  ];

  function hasDisallowedTriggerIcon(el) {
    if (!el || typeof el.querySelectorAll !== 'function') return false;
    try {
      if (el.querySelector(SEND_ICON_SELECTOR) || el.querySelector(STOP_ICON_SELECTOR)) {
        return true;
      }
      const icons = el.querySelectorAll(
        'mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons, .google-symbols'
      );
      for (let i = 0; i < icons.length; i++) {
        const fi =
          (icons[i].getAttribute &&
            (icons[i].getAttribute('fonticon') || icons[i].getAttribute('data-mat-icon-name'))) ||
          '';
        const txt = D.normalizeText(fi || icons[i].textContent || '');
        if (txt && DISALLOWED_TRIGGER_ICON_NAMES.has(txt)) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function isExplicitModelSwitcherIdentity(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      const testId = (el.getAttribute && el.getAttribute('data-test-id') || '').toLowerCase();
      if (
        testId === 'bard-mode-menu-button' ||
        testId.includes('bard-mode') ||
        testId.includes('model-switcher') ||
        testId.includes('model-selector') ||
        testId.includes('mode-switcher') ||
        testId.includes('model-picker')
      ) {
        return true;
      }
      const cls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (/\b(gds-mode-switch-button|input-area-switch|model-picker-button|model-selector-button)\b/i.test(cls)) {
        return true;
      }
      const aria = D.normalizeText((el.getAttribute && el.getAttribute('aria-label')) || '');
      if (
        aria.includes('switch model') ||
        aria.includes('choose model') ||
        aria.includes('select model') ||
        aria.includes('model picker') ||
        aria.includes('model switcher') ||
        aria.includes('mode picker') ||
        aria.includes('切换模型') ||
        aria.includes('切換模型') ||
        aria.includes('选择模型') ||
        aria.includes('選擇模型') ||
        aria.includes('模式选择') ||
        aria.includes('模式選擇') ||
        aria.includes('モデルを選択') ||
        aria.includes('モードを選択')
      ) {
        return true;
      }
      let cur = el.parentElement || (el.getRootNode && el.getRootNode().host) || null;
      let depth = 0;
      const visited = new Set();
      while (cur && cur.nodeType === 1 && depth++ < 6 && !visited.has(cur)) {
        visited.add(cur);
        const tag = (cur.tagName || '').toUpperCase();
        if (tag === 'BARD-MODE-SWITCHER' || tag === 'MODEL-PICKER' || tag === 'MODEL-SWITCHER') {
          return true;
        }
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      }
    } catch (_) {}
    return false;
  }

  function isDisallowedModelTrigger(el) {
    if (!el) return true;
    if (isIgnoredForModelSwitcher(el)) return true;
    if (isInsideMenu(el) || isStopButtonElement(el)) return true;
    const tag = (el.tagName || '').toUpperCase();
    if (tag === 'A' && el.getAttribute && el.getAttribute('href')) return true;

    const cls =
      typeof el.className === 'string'
        ? el.className
        : (el.getAttribute && el.getAttribute('class')) || '';
    const testId = (el.getAttribute && el.getAttribute('data-test-id') || '').toLowerCase();
    if (
      /\b(send-button|stop-button|submit-button|mic-button|upload-button|account-button|avatar-button|sidenav-toggle|menu-toggle)\b/i.test(
        cls
      ) ||
      testId.includes('send-button') ||
      testId.includes('send_button') ||
      testId.includes('stop-button') ||
      testId.includes('upload') ||
      testId.includes('microphone') ||
      testId.includes('account') ||
      testId.includes('sidebar') ||
      testId.includes('tools')
    ) {
      return true;
    }

    const rawVis = (extractVisibleLabelText(el, true) || '').trim();
    if (rawVis === '+' || rawVis === '＋' || rawVis === '↑' || rawVis === '⬆' || rawVis === '×' || rawVis === '✕') {
      return true;
    }

    const aria = D.normalizeText((el.getAttribute && el.getAttribute('aria-label')) || '');
    const titleAttr = D.normalizeText((el.getAttribute && el.getAttribute('title')) || '');
    const vis = D.normalizeText(rawVis);
    const combined = `${vis} ${aria} ${titleAttr}`.trim();
    if (combined && D.containsKeyword(combined, HARD_DISALLOWED_MODEL_TRIGGER_KEYWORDS)) {
      return true;
    }

    if (hasDisallowedTriggerIcon(el)) {
      return true;
    }

    if (combined && D.containsKeyword(combined, NON_MODEL_TRIGGER_KEYWORDS)) {
      // Allow triggers whose aria explicitly says "switch model" even if it contains a generic word
      const explicitlyModel =
        combined.includes('switch model') ||
        combined.includes('choose model') ||
        combined.includes('select model') ||
        combined.includes('model picker') ||
        combined.includes('model switcher') ||
        combined.includes('mode picker') ||
        combined.includes('切换模型') ||
        combined.includes('切換模型') ||
        combined.includes('选择模型') ||
        combined.includes('選擇模型') ||
        combined.includes('模式选择') ||
        combined.includes('模式選擇') ||
        combined.includes('モデルを選択') ||
        combined.includes('モードを選択');
      if (!explicitlyModel) return true;
    }
    return false;
  }

  function getEffectiveViewportWidth(win) {
    if (!win) return 0;
    let innerW = 0;
    let vvW = 0;
    try {
      if (typeof win.innerWidth === 'number' && Number.isFinite(win.innerWidth) && win.innerWidth > 0) {
        innerW = win.innerWidth;
      }
      if (
        win.visualViewport &&
        typeof win.visualViewport.width === 'number' &&
        Number.isFinite(win.visualViewport.width) &&
        win.visualViewport.width > 0
      ) {
        vvW = win.visualViewport.width;
      }
    } catch (_) {}
    if (innerW > 0 && vvW > 0) return Math.min(innerW, vvW);
    return vvW || innerW || 0;
  }

  function isViewportNarrow(win, doc) {
    if (!win) return false;
    // Minimized window reports 0x0 with doc.hidden === true; never confuse with narrow split-screen
    if (doc && doc.hidden === true && (!win.innerWidth || win.innerWidth === 0)) {
      return false;
    }
    const w = getEffectiveViewportWidth(win);
    return w > 0 && w <= NARROW_VIEWPORT_WIDTH_PX;
  }

  function isElementOffscreen(el, win, doc) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return false;
    // Never reject background/minimized elements on viewport geometry
    if (doc && isBackgroundOrUnfocused(doc, win)) return false;
    try {
      const rect = el.getBoundingClientRect();
      if (!rect) return false;
      const w = Number(rect.width);
      const h = Number(rect.height);
      const l = Number(rect.left);
      const t = Number(rect.top);
      if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(t)) {
        return false;
      }
      if (w <= 0 || h <= 0) return true;
      if (l + w <= 0 || t + h <= -50) return true;
      const vw = getEffectiveViewportWidth(win);
      if (vw > 0 && l >= vw) return true;
    } catch (_) {}
    return false;
  }

  const MODEL_SWITCHER_DOM_PRESENCE_SELECTORS = [
    'bard-mode-switcher',
    'bard-mode-switcher button',
    'bard-mode-switcher [role="button"]',
    '[data-test-id="bard-mode-menu-button"]',
    '[data-test-id*="bard-mode-menu"]',
    '[data-test-id*="model-selector"]',
    '[data-test-id*="model-switcher"]',
    '[data-test-id*="mode-switcher"]',
    'button.gds-mode-switch-button',
    'button.input-area-switch',
    'model-picker',
    'model-picker button',
    'model-switcher',
    'model-switcher button',
    '.model-picker-button',
    '.model-selector-button',
    'button[aria-label*="switch model" i]',
    'button[aria-label*="choose model" i]',
    'button[aria-label*="select model" i]',
    'button[aria-label*="open mode picker" i]',
    'button[aria-label*="mode picker" i]',
    'button[aria-label*="切换模型"]',
    'button[aria-label*="切換模型"]',
    'button[aria-label*="选择模型"]',
    'button[aria-label*="選擇模型"]',
    'button[aria-label*="モデルを選択"]'
  ];

  function hasHiddenModelSwitcherInDom(doc, win, searchRoots) {
    if (!doc) return false;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const seen = new Set();
    for (let i = 0; i < MODEL_SWITCHER_DOM_PRESENCE_SELECTORS.length; i++) {
      const nodes = queryAllFromRoots(roots, MODEL_SWITCHER_DOM_PRESENCE_SELECTORS[i], []);
      for (const n of nodes) {
        if (!n || seen.has(n)) continue;
        seen.add(n);
        if (isIgnoredForModelSwitcher(n)) continue;
        const tag = (n.tagName || '').toUpperCase();
        const isContainer = tag === 'BARD-MODE-SWITCHER' || tag === 'MODEL-PICKER' || tag === 'MODEL-SWITCHER';
        if (!isContainer && isDisallowedModelTrigger(n)) continue;
        const displayed = isNodeDisplayed(n, win, doc, { relaxHiddenLayout: false });
        const offscreen = displayed && isElementOffscreen(n, win, doc);
        if (!displayed || offscreen) {
          return true;
        }
      }
    }
    return false;
  }

  function findModelSwitcherButton(doc, win, searchRoots, preferredModel) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const seen = new Set();

    // Pass 1: Explicit Gemini model switcher selectors (covers desktop header, composer bar, narrow/mobile layouts).
    // Prioritize genuine bard-mode-switcher / mode-switcher / model-picker selectors over broad aria-label*="model" matches
    // and strictly prefer currently visible & enabled triggers when desktop + mobile switchers coexist.
    let bestExplicit = null;
    for (let sIdx = 0; sIdx < MODEL_SWITCHER_SELECTORS.length; sIdx++) {
      const sel = MODEL_SWITCHER_SELECTORS[sIdx];
      const isStrongSelector = sIdx < 16;
      const nodes = queryAllFromRoots(roots, sel, []);
      for (const n of nodes) {
        if (!n || seen.has(n)) continue;
        seen.add(n);
        if (isDisallowedModelTrigger(n)) continue;
        const offscreen = isElementOffscreen(n, win, doc);
        const strictVis = !offscreen && isNodeDisplayed(n, win, doc, { relaxHiddenLayout: false });
        if (!strictVis && (offscreen || !isNodeDisplayed(n, win, doc, { relaxHiddenLayout: true }))) continue;
        const info = extractModelLabelFromTrigger(n);
        const disabled = isNodeDisabled(n);
        const inZone = isInsideHeaderOrComposer(n);
        const hasPopupOrChevron = Boolean(
          (n.getAttribute && (n.getAttribute('aria-haspopup') || n.getAttribute('aria-expanded') !== null)) ||
            hasDropdownArrowIcon(n)
        );
        const labelMatchesKnown = Boolean(
          info.label &&
            ((typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(info.label)) ||
              (preferredModel && D.isModelNameMatch(info.label, preferredModel)))
        );
        // For broad fallback aria-label*="model" selectors, require popup/chevron, header/composer zone, or recognized model label
        if (!isStrongSelector && !inZone && !hasPopupOrChevron && !labelMatchesKnown) continue;
        const score =
          (strictVis ? 120 : 10) +
          (!disabled ? 25 : 0) +
          (isStrongSelector ? 40 : 0) +
          (inZone ? 15 : 0) +
          (hasPopupOrChevron ? 10 : 0) +
          (labelMatchesKnown ? 15 : 0) +
          (!info.isGeneric ? 20 : 0);
        if (!bestExplicit || score > bestExplicit.score) {
          bestExplicit = {
            el: n,
            label: info.label,
            isGeneric: info.isGeneric,
            disabled,
            source: 'selector',
            score
          };
        }
      }
    }
    if (bestExplicit) return bestExplicit;

    // Pass 2: Heuristic fallback for unknown/new responsive layouts (buttons inside header or composer
    // with model label, OR icon-only/minimal pill buttons with popup/expanded/explicit dropdown arrow)
    const buttons = queryAllFromRoots(roots, 'button, [role="button"]', []);
    let bestHeuristic = null;
    for (const btn of buttons) {
      if (!btn || seen.has(btn)) continue;
      seen.add(btn);
      if (isDisallowedModelTrigger(btn)) continue;
      const offscreen = isElementOffscreen(btn, win, doc);
      const strictVis = !offscreen && isNodeDisplayed(btn, win, doc, { relaxHiddenLayout: false });
      if (!strictVis && (offscreen || !isNodeDisplayed(btn, win, doc, { relaxHiddenLayout: true }))) continue;
      if (!isInsideHeaderOrComposer(btn)) continue;

      const hasPopupAttr = (btn.getAttribute && btn.getAttribute('aria-haspopup')) || '';
      const hasPopup =
        hasPopupAttr === 'menu' ||
        hasPopupAttr === 'listbox' ||
        hasPopupAttr === 'dialog' ||
        hasPopupAttr === 'true';
      const hasExpandedAttr = Boolean(btn.getAttribute && btn.getAttribute('aria-expanded') !== null);
      const hasExplicitArrow = hasExplicitDropdownArrowIcon(btn);
      const hasChevron = hasExplicitArrow || hasDropdownArrowIcon(btn);
      const info = extractModelLabelFromTrigger(btn);
      const disabled = isNodeDisabled(btn);

      if (info.label && info.label.length <= 40 && !info.isGeneric) {
        const matchesTarget = Boolean(preferredModel && D.isModelNameMatch(info.label, preferredModel));
        const matchesHint = Boolean(D.containsKeyword(info.label, KNOWN_MODEL_NAME_HINTS));
        const matchesPresetExact = Boolean(
          Array.isArray(D.MODEL_PRESETS) && D.MODEL_PRESETS.some((p) => D.isModelNameMatch(info.label, p))
        );
        if ((hasPopup || hasChevron || matchesPresetExact) && (matchesTarget || matchesHint)) {
          const score =
            (strictVis ? 100 : 10) +
            (!disabled ? 25 : 0) +
            (matchesTarget ? 25 : 15) +
            (hasPopup ? 6 : 0) +
            (hasChevron ? 4 : 0);
          if (!bestHeuristic || score > bestHeuristic.score) {
            bestHeuristic = {
              el: btn,
              label: info.label,
              isGeneric: false,
              disabled,
              source: 'heuristic',
              score
            };
          }
          continue;
        }
      }

      // Narrow/compact icon-only or empty-text model pill inside header or composer:
      // Must carry explicit model identity OR (explicit up/down dropdown arrow) OR (menu/listbox/expanded popup + chevron)
      const explicitModelId = isExplicitModelSwitcherIdentity(btn);
      const isMenuOrListboxPopup = hasPopupAttr === 'menu' || hasPopupAttr === 'listbox';
      const isCompactArrowMenuPill = Boolean(
        (!info.label || info.isGeneric) &&
          (hasExplicitArrow || ((isMenuOrListboxPopup || hasExpandedAttr) && hasChevron))
      );
      if (explicitModelId || isCompactArrowMenuPill) {
        const score =
          (strictVis ? 100 : 10) +
          (!disabled ? 25 : 0) +
          (explicitModelId ? 20 : 8) +
          (isMenuOrListboxPopup ? 6 : hasPopup ? 4 : 0) +
          (hasExplicitArrow ? 6 : 0);
        if (!bestHeuristic || score > bestHeuristic.score) {
          bestHeuristic = {
            el: btn,
            label: info.label || '',
            isGeneric: true,
            disabled,
            source: 'heuristic_icon',
            score
          };
        }
      }
    }

    return bestHeuristic;
  }

  function extractOptionTitleAndText(el) {
    if (!el) return { title: '', fullText: '' };
    let fullText = '';
    try {
      fullText = extractVisibleLabelText(el, true);
    } catch (_) {}
    if (!fullText && el.getAttribute) {
      fullText = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
    }

    let title = '';
    const titleSelectors = [
      '.mode-title',
      '.mode-name',
      '.bard-mode-title',
      '.model-title',
      '.model-name',
      '.title',
      '.gds-title-m',
      '.gds-title-s',
      '.gds-label-l',
      '.mdc-list-item__primary-text',
      '[data-test-id*="title"]',
      '[data-test-id*="name"]',
      'strong',
      'h1',
      'h2',
      'h3',
      'h4'
    ];
    if (typeof el.querySelector === 'function') {
      for (const sel of titleSelectors) {
        try {
          const hit = el.querySelector(sel);
          if (hit) {
            const t = extractVisibleLabelText(hit, true);
            if (t && t.length <= 64) {
              title = t;
              break;
            }
          }
        } catch (_) {}
      }
    }

    if (!title && fullText) {
      // Unwrap single-child Angular Material wrappers (e.g. button > .mat-mdc-menu-item-text > div)
      // so the first non-icon child block provides the clean model title instead of title + description.
      let scope = el;
      for (let depth = 0; depth < 4 && scope && scope.children; depth++) {
        const nonIconChildren = [];
        for (let i = 0; i < scope.children.length; i++) {
          const ch = scope.children[i];
          if (ch && !isIconOrDecorativeNode(ch)) nonIconChildren.push(ch);
        }
        if (nonIconChildren.length === 1) {
          scope = nonIconChildren[0];
          continue;
        }
        if (nonIconChildren.length > 1) {
          const firstTxt = extractVisibleLabelText(nonIconChildren[0], true);
          if (firstTxt && firstTxt.length <= 64 && firstTxt.length < fullText.length) {
            title = firstTxt;
          }
          break;
        }
        break;
      }

      if (!title) {
        const rawText = String(el.innerText || '');
        const firstLine = rawText
          .split(/[\r\n]+/)
          .map((line) => stripIconGlyphsAndLigatures(line))
          .find((line) => line.length > 0 && !isGarbledModelText(line));
        if (firstLine && firstLine.length <= 64 && firstLine.length < fullText.length) {
          title = firstLine;
        }
      }
      if (!title) {
        title = stripIconGlyphsAndLigatures(fullText).slice(0, 64);
      }
    }

    const cleanFull = stripIconGlyphsAndLigatures(fullText);
    let cleanTitle = cleanModelTriggerText(title || '');

    // Gemini 4 menu items often display a usage description on line 1 ("Deeper analysis", "Everyday help",
    // "Code & complex work") and the actual model name on line 2 ("4 Neon", "4 Hydrogen", "4 Carbon").
    // Promote the real model name into `title` while preserving "Thinking level" submenu triggers as-is.
    if (
      cleanTitle &&
      cleanFull &&
      !isThinkingLevelSubmenuLabel(cleanTitle) &&
      typeof D.isNonModelDescriptionText === 'function' &&
      D.isNonModelDescriptionText(cleanTitle)
    ) {
      let promoted = '';
      if (el.children && el.children.length > 0) {
        let scope = el;
        for (let depth = 0; depth < 4 && scope && scope.children; depth++) {
          const nonIconChildren = [];
          for (let i = 0; i < scope.children.length; i++) {
            const ch = scope.children[i];
            if (ch && !isIconOrDecorativeNode(ch)) nonIconChildren.push(ch);
          }
          if (nonIconChildren.length === 1) {
            scope = nonIconChildren[0];
            continue;
          }
          if (nonIconChildren.length > 1) {
            for (let i = 0; i < nonIconChildren.length; i++) {
              const seg = cleanModelTriggerText(extractVisibleLabelText(nonIconChildren[i], true));
              if (seg && typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(seg)) {
                promoted = seg;
                break;
              }
            }
          }
          break;
        }
      }
      if (!promoted) {
        const lines = String(el.innerText || '')
          .split(/[\r\n]+/)
          .map((line) => cleanModelTriggerText(line))
          .filter(Boolean);
        for (let i = 0; i < lines.length; i++) {
          if (typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(lines[i])) {
            promoted = lines[i];
            break;
          }
        }
      }
      if (!promoted && typeof D.canonicalizeModelName === 'function') {
        const canon = D.canonicalizeModelName(cleanFull);
        if (canon) promoted = canon;
      }
      if (promoted) {
        cleanTitle = promoted;
      }
    }

    return {
      title: cleanTitle,
      fullText: cleanFull
    };
  }

  function isIconElementVisible(icon, win, doc) {
    if (!icon || icon.nodeType !== 1) return false;
    try {
      if (icon.hidden === true) return false;
      const cls =
        typeof icon.className === 'string'
          ? icon.className
          : (icon.getAttribute && icon.getAttribute('class')) || '';
      if (/\b(hidden|invisible|d-none|display-none|ng-hide)\b/i.test(cls)) return false;
      const w = win || (typeof window !== 'undefined' ? window : null);
      if (w && typeof w.getComputedStyle === 'function') {
        const st = w.getComputedStyle(icon);
        if (st) {
          if (st.display === 'none' || st.visibility === 'hidden') return false;
          const op = parseFloat(st.opacity);
          if (st.opacity !== '' && Number.isFinite(op) && op === 0) return false;
        }
      }
    } catch (_) {}
    void doc;
    return true;
  }

  function isOptionSelected(el, win, doc) {
    if (!el || el.nodeType !== 1) return false;
    try {
      if (el.getAttribute) {
        if (el.getAttribute('aria-checked') === 'true') return true;
        if (el.getAttribute('aria-selected') === 'true') return true;
        if (el.getAttribute('aria-pressed') === 'true') return true;
        if (el.getAttribute('aria-current') === 'true') return true;
        if (el.getAttribute('data-selected') === 'true') return true;
      }
      const cls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (/\b(selected|is-selected|mat-mdc-option-active|mat-button-toggle-checked|bard-mode-selected)\b/i.test(cls)) {
        return true;
      }
      if (typeof el.querySelectorAll === 'function') {
        const matchedChecks = el.querySelectorAll(MODEL_CHECK_ICON_SELECTOR);
        for (let i = 0; i < matchedChecks.length; i++) {
          if (isIconElementVisible(matchedChecks[i], win, doc)) return true;
        }
        const icons = el.querySelectorAll(
          'mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons, .google-symbols'
        );
        for (let i = 0; i < icons.length; i++) {
          if (!isIconElementVisible(icons[i], win, doc)) continue;
          const iconTxt = D.normalizeText(icons[i].textContent || '');
          if (iconTxt === 'check' || iconTxt === 'done' || iconTxt === 'check_circle') {
            return true;
          }
        }
      }
    } catch (_) {}
    return false;
  }

  function getOptionUnavailableReason(el, fullText, title, win, doc) {
    if (isNodeDisabled(el)) return 'disabled';
    try {
      if (typeof el.querySelectorAll === 'function') {
        const matchedLocks = el.querySelectorAll(MODEL_LOCK_ICON_SELECTOR);
        for (let i = 0; i < matchedLocks.length; i++) {
          if (isIconElementVisible(matchedLocks[i], win, doc)) return 'locked';
        }
        const icons = el.querySelectorAll(
          'mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons, .google-symbols'
        );
        for (let i = 0; i < icons.length; i++) {
          if (!isIconElementVisible(icons[i], win, doc)) continue;
          const iconTxt = D.normalizeText(icons[i].textContent || '');
          if (iconTxt === 'lock' || iconTxt === 'lock_outline' || iconTxt === 'block') {
            return 'locked';
          }
        }
      }
    } catch (_) {}
    const hit = D.containsKeyword(fullText || title, MODEL_UNAVAILABLE_KEYWORDS);
    if (hit) return hit;
    return null;
  }

  function collectModelOptionsInContainer(container, win, doc) {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const roots = collectSearchRoots(container, []);
    const raw = queryAllFromRoots(roots, MODEL_OPTION_SELECTORS.join(','), []);
    const seen = new Set();
    const candidates = [];

    for (const el of raw) {
      if (!el || seen.has(el)) continue;
      seen.add(el);
      if (isIgnoredForModelSwitcher(el)) continue;
      if (!isNodeDisplayed(el, win, doc, { relaxHiddenLayout: true })) continue;
      const tag = (el.tagName || '').toUpperCase();
      if (tag === 'A' && el.getAttribute && el.getAttribute('href')) continue;

      const { title, fullText } = extractOptionTitleAndText(el);
      if (!title && !fullText) continue;
      if ((title || fullText).length > 80) continue;

      // Skip close/upgrade/promo CTAs inside model menus or bottom sheets
      if (D.containsKeyword(title || fullText, MODEL_UPSELL_OPTION_KEYWORDS)) {
        const isPureClose = /^(?:close|dismiss|关闭|關閉|閉じる)$/i.test(D.normalizeModelName(title || fullText));
        const hasUpgrade = D.containsKeyword(fullText || title, [
          'upgrade',
          'subscribe',
          'get gemini',
          'google ai plan',
          '升级',
          '升級',
          '开通',
          '訂閱',
          '订阅',
          'アップグレード',
          'learn more',
          '了解更多'
        ]);
        if (isPureClose || hasUpgrade) continue;
      }

      candidates.push({
        el,
        title: title || fullText,
        fullText: fullText || title,
        selected: isOptionSelected(el, win, doc),
        unavailableReason: getOptionUnavailableReason(el, fullText, title, win, doc)
      });
    }

    // Deduplicate nested interactive wrappers sharing the same title
    const byEl = new Map();
    for (const c of candidates) byEl.set(c.el, c);
    const dropSet = new Set();
    for (const c of candidates) {
      let p = null;
      try {
        p = c.el.parentElement || (c.el.getRootNode && c.el.getRootNode().host) || null;
      } catch (_) {}
      let depth = 0;
      const visited = new Set();
      while (p && depth++ < 16) {
        if (visited.has(p)) break;
        visited.add(p);
        if (byEl.has(p)) {
          const parentItem = byEl.get(p);
          const role = (c.el.getAttribute && c.el.getAttribute('role') || '').toLowerCase();
          const isPreferred =
            (c.el.tagName || '').toUpperCase() === 'BUTTON' ||
            role === 'menuitemradio' ||
            role === 'option';
          if (isPreferred) {
            dropSet.add(parentItem.el);
          } else {
            dropSet.add(c.el);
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

    return candidates
      .filter((c) => !dropSet.has(c.el))
      .map((c) => Object.assign({}, c, { disabled: Boolean(c.unavailableReason) }));
  }

  function isLikelyModelPickerOptions(options, preferredModel) {
    if (!Array.isArray(options) || options.length === 0) return false;
    let modelLikeCount = 0;
    for (const opt of options) {
      if (preferredModel && D.scoreModelMatch(opt.title, opt.fullText, preferredModel) >= 60) {
        return true;
      }
      if (D.containsKeyword(opt.title, KNOWN_MODEL_NAME_HINTS)) {
        modelLikeCount += 1;
      } else if (opt.selected && opt.title.length <= 36) {
        modelLikeCount += 0.5;
      }
    }
    return modelLikeCount >= 1;
  }

  function findOpenModelMenu(doc, win, searchRoots, triggerEl, preferredModel) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const containers = [];
    const seen = new Set();

    // 1. Direct aria-controls / aria-owns reference from the trigger button (works across any viewport size)
    if (triggerEl && triggerEl.getAttribute) {
      for (const attr of ['aria-controls', 'aria-owns']) {
        try {
          const idRef = (triggerEl.getAttribute(attr) || '').trim();
          if (idRef && typeof doc.getElementById === 'function') {
            const target = doc.getElementById(idRef);
            if (target && !seen.has(target)) {
              seen.add(target);
              containers.push({ node: target, explicit: true });
            }
          }
        } catch (_) {}
      }
    }

    // 2. Overlay / Menu / Bottom-Sheet / Dialog containers (desktop + mobile/narrow responsive layouts)
    for (const sel of MODEL_MENU_CONTAINER_SELECTORS) {
      const matched = queryAllFromRoots(roots, sel, []);
      for (const node of matched) {
        if (!node || seen.has(node) || isIgnoredForModelSwitcher(node)) continue;
        seen.add(node);
        const isExplicit =
          sel.includes('bard-mode') || sel.includes('model-menu');
        containers.push({ node, explicit: isExplicit });
      }
    }

    let best = null;
    for (const entry of containers) {
      const node = entry.node;
      if (!isNodeDisplayed(node, win, doc, { relaxHiddenLayout: true })) continue;
      const options = collectModelOptionsInContainer(node, win, doc);
      if (options.length === 0) continue;
      if (!entry.explicit && !isLikelyModelPickerOptions(options, preferredModel)) continue;
      const score = (entry.explicit ? 100 : 0) + options.length;
      if (!best || score > best.score) {
        best = { container: node, options, score };
      }
    }

    return best;
  }

  function findThinkingLevelSubmenuTrigger(openMenu, doc, win) {
    if (!openMenu || !openMenu.container) return null;
    const seen = new Set();
    const checkItem = (el, title, fullText, disabled) => {
      if (!el || seen.has(el)) return null;
      seen.add(el);
      if (disabled || isNodeDisabled(el)) return null;
      if (!isNodeDisplayed(el, win, doc, { relaxHiddenLayout: true })) return null;
      const combined = `${title || ''} ${fullText || ''}`.trim();
      if (isThinkingLevelSubmenuLabel(title) || isThinkingLevelSubmenuLabel(combined)) {
        return { el, title: title || combined, fullText: fullText || title || combined };
      }
      const hasPopup =
        (el.getAttribute && (el.getAttribute('aria-haspopup') === 'menu' || el.getAttribute('aria-haspopup') === 'listbox')) ||
        /\bmat-mdc-menu-item-submenu-trigger\b/i.test(
          typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || ''
        );
      if (hasPopup && /\b(thinking|reasoning)\b|思考|推理/i.test(combined)) {
        return { el, title: title || combined, fullText: fullText || title || combined };
      }
      return null;
    };

    if (Array.isArray(openMenu.options)) {
      for (const opt of openMenu.options) {
        const hit = checkItem(opt.el, opt.title, opt.fullText, opt.disabled);
        if (hit) return hit;
      }
    }

    if (typeof openMenu.container.querySelectorAll === 'function') {
      const roots = collectSearchRoots(openMenu.container, []);
      const nodes = queryAllFromRoots(roots, MODEL_OPTION_SELECTORS.join(','), []);
      for (const node of nodes) {
        const { title, fullText } = extractOptionTitleAndText(node);
        const hit = checkItem(node, title, fullText, false);
        if (hit) return hit;
      }
    }
    return null;
  }

  function countPureThinkingLevelOptions(options) {
    if (!Array.isArray(options)) return 0;
    let count = 0;
    for (const opt of options) {
      if (!opt || !opt.title) continue;
      if (typeof D.isThinkingLevelOnlyLabel === 'function' && D.isThinkingLevelOnlyLabel(opt.title)) {
        count += 1;
        continue;
      }
      // Also recognize descriptive thinking-level items (e.g. "High (default)", "Medium · Balanced", "高思考")
      // while excluding recognized model names and the "Thinking level" submenu trigger itself.
      if (
        !isThinkingLevelSubmenuLabel(opt.title) &&
        !(typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(opt.title)) &&
        extractThinkingLevelFromLabel(opt.title)
      ) {
        count += 1;
      }
    }
    return count;
  }

  function findOpenThinkingLevelMenu(doc, win, searchRoots, submenuTriggerEl, mainMenuContainer) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const containers = [];
    const seen = new Set();

    if (submenuTriggerEl && submenuTriggerEl.getAttribute) {
      for (const attr of ['aria-controls', 'aria-owns']) {
        try {
          const idRef = (submenuTriggerEl.getAttribute(attr) || '').trim();
          if (idRef && typeof doc.getElementById === 'function') {
            const target = doc.getElementById(idRef);
            if (target && !seen.has(target)) {
              seen.add(target);
              containers.push({ node: target, explicit: true });
            }
          }
        } catch (_) {}
      }
    }

    for (const sel of MODEL_MENU_CONTAINER_SELECTORS) {
      const matched = queryAllFromRoots(roots, sel, []);
      for (const node of matched) {
        if (!node || seen.has(node) || isIgnoredForModelSwitcher(node)) continue;
        seen.add(node);
        containers.push({ node, explicit: false });
      }
    }

    let best = null;
    for (const entry of containers) {
      const node = entry.node;
      if (!isNodeDisplayed(node, win, doc, { relaxHiddenLayout: true })) continue;
      const options = collectModelOptionsInContainer(node, win, doc);
      const lvlCount = countPureThinkingLevelOptions(options);
      if (lvlCount < 2 && !(entry.explicit && lvlCount >= 1)) continue;
      const isSeparateFromMain = Boolean(
        !mainMenuContainer ||
          (node !== mainMenuContainer &&
            !containsDeep(node, mainMenuContainer) &&
            !containsDeep(mainMenuContainer, node))
      );
      const score = (entry.explicit ? 200 : 0) + (isSeparateFromMain ? 100 : 0) + lvlCount * 10;
      if (!best || score > best.score) {
        best = { container: node, options, lvlCount, isSeparateFromMain, score };
      }
    }
    return best;
  }

  function dispatchSubmenuHover(el, win) {
    if (!el || typeof el.dispatchEvent !== 'function') return;
    const w = win || (typeof window !== 'undefined' ? window : null);
    const enterOpts = Object.assign(
      { bubbles: false, cancelable: false, composed: true, buttons: 0, detail: 0 },
      w && typeof w.addEventListener === 'function' ? { view: w } : {}
    );
    const overOpts = Object.assign(
      { bubbles: true, cancelable: true, composed: true, buttons: 0, detail: 0 },
      w && typeof w.addEventListener === 'function' ? { view: w } : {}
    );
    try {
      if (w && typeof w.PointerEvent === 'function') {
        el.dispatchEvent(new w.PointerEvent('pointerenter', Object.assign({ pointerId: 1, isPrimary: true }, enterOpts)));
        el.dispatchEvent(new w.PointerEvent('pointerover', Object.assign({ pointerId: 1, isPrimary: true }, overOpts)));
      }
      if (w && typeof w.MouseEvent === 'function') {
        el.dispatchEvent(new w.MouseEvent('mouseenter', enterOpts));
        el.dispatchEvent(new w.MouseEvent('mouseover', overOpts));
      }
    } catch (_) {}
  }

  function extractThinkingLevelFromLabel(label) {
    if (!label || typeof D.scoreThinkingLevelMatch !== 'function' || !Array.isArray(D.THINKING_LEVEL_PRESETS)) {
      return '';
    }
    // Check from XHigh -> Low so "XHigh" matches before "High"
    for (let i = D.THINKING_LEVEL_PRESETS.length - 1; i >= 0; i--) {
      const preset = D.THINKING_LEVEL_PRESETS[i];
      if (D.isThinkingLevelMatch(label, preset)) {
        return preset;
      }
    }
    return '';
  }

  const EXPLICIT_MODEL_MENU_CONTAINER_RE = /\b(?:bard-mode|model-menu|mode-list|model-list)\b/i;

  function isModelMenuContainerNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.id === 'gmah-hud') return false;
    if (node.getAttribute && node.getAttribute('data-gmah-ignore') === 'true') return false;
    try {
      const tag = (node.tagName || '').toUpperCase();
      if (tag === 'BARD-MODE-SWITCHER-MENU' || tag === 'MAT-BOTTOM-SHEET-CONTAINER') return true;
      const role = (node.getAttribute && node.getAttribute('role') || '').toLowerCase();
      if (role === 'menu' || role === 'listbox') return true;
      const testId = (node.getAttribute && node.getAttribute('data-test-id') || '').toLowerCase();
      if (testId.includes('bard-mode-menu') || testId.includes('model-menu')) return true;
      const cls =
        typeof node.className === 'string'
          ? node.className
          : (node.getAttribute && node.getAttribute('class')) || '';
      if (/\b(?:bard-mode-list|mat-mdc-menu-panel|mat-bottom-sheet-container|cdk-overlay-pane)\b/i.test(cls)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function isExplicitModelMenuContainer(node) {
    if (!node || node.nodeType !== 1) return false;
    try {
      const tag = (node.tagName || '').toUpperCase();
      if (tag === 'BARD-MODE-SWITCHER-MENU') return true;
      const testId = (node.getAttribute && node.getAttribute('data-test-id') || '').toLowerCase();
      if (testId.includes('bard-mode-menu') || testId.includes('model-menu')) return true;
      const cls =
        typeof node.className === 'string'
          ? node.className
          : (node.getAttribute && node.getAttribute('class')) || '';
      if (EXPLICIT_MODEL_MENU_CONTAINER_RE.test(cls)) return true;
    } catch (_) {}
    return false;
  }

  function extractUserSelectedModelFromEvent(ev, doc, win) {
    if (!ev || !ev.isTrusted) return null;
    const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
    const chain = [];
    const seen = new Set();
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n && n.nodeType === 1 && !seen.has(n)) {
        seen.add(n);
        chain.push(n);
      }
    }
    let cur = ev.target;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 48) {
      if (!seen.has(cur)) {
        seen.add(cur);
        chain.push(cur);
      }
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }
    if (chain.length === 0) return null;

    let optionEl = null;
    let menuContainer = null;
    for (let i = 0; i < chain.length; i++) {
      const node = chain[i];
      if (node.id === 'gmah-hud' || (node.getAttribute && node.getAttribute('data-gmah-ignore') === 'true')) {
        return null;
      }
      if (!optionEl) {
        const tag = (node.tagName || '').toUpperCase();
        const role = (node.getAttribute && node.getAttribute('role') || '').toLowerCase();
        const cls =
          typeof node.className === 'string'
            ? node.className
            : (node.getAttribute && node.getAttribute('class')) || '';
        if (
          role === 'menuitemradio' ||
          role === 'menuitem' ||
          role === 'option' ||
          tag === 'BUTTON' ||
          role === 'button' ||
          /\b(?:mat-mdc-menu-item|bard-mode-list-button|mode-option|model-option)\b/i.test(cls)
        ) {
          optionEl = node;
        }
      }
      if (optionEl && !menuContainer && isModelMenuContainerNode(node)) {
        menuContainer = node;
        break;
      }
    }

    if (!optionEl || !menuContainer) return null;
    if (isIgnoredForModelSwitcher(optionEl) || isIgnoredForModelSwitcher(menuContainer)) return null;
    if ((optionEl.tagName || '').toUpperCase() === 'A' && optionEl.getAttribute && optionEl.getAttribute('href')) {
      return null;
    }

    const { title, fullText } = extractOptionTitleAndText(optionEl);
    const candidate = cleanModelTriggerText(title || '');
    if (!candidate || candidate.length > 48 || isGarbledModelText(candidate)) return null;

    const normCand = D.normalizeModelName(candidate);
    if (!normCand || GENERIC_MODEL_TRIGGER_LABELS.has(normCand)) return null;
    if (isThinkingLevelSubmenuLabel(candidate)) return null;
    if (typeof D.isThinkingLevelOnlyLabel === 'function' && D.isThinkingLevelOnlyLabel(candidate)) return null;
    if (typeof D.isNonModelDescriptionText === 'function' && D.isNonModelDescriptionText(candidate)) return null;
    if (D.containsKeyword(candidate, NON_MODEL_TRIGGER_KEYWORDS)) return null;
    if (getOptionUnavailableReason(optionEl, fullText, candidate, win, doc)) return null;

    if (D.containsKeyword(candidate, MODEL_UPSELL_OPTION_KEYWORDS)) {
      const isPureClose = /^(?:close|dismiss|关闭|關閉|閉じる)$/i.test(normCand);
      const hasUpgrade = D.containsKeyword(fullText || candidate, [
        'upgrade',
        'subscribe',
        'get gemini',
        'google ai plan',
        '升级',
        '升級',
        '开通',
        '訂閱',
        '订阅',
        'アップグレード',
        'learn more',
        '了解更多'
      ]);
      if (isPureClose || hasUpgrade) return null;
    }

    const explicitMenu = isExplicitModelMenuContainer(menuContainer);
    const matchesKnown = Boolean(
      (typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(candidate)) ||
        (Array.isArray(D.MODEL_PRESETS) && D.MODEL_PRESETS.some((p) => D.isModelNameMatch(candidate, p)))
    );
    // Strict guard against MCP connector / Tools / extension menus (e.g. "Desktop Commander"):
    // NEVER pass `candidate` itself into isLikelyModelPickerOptions (which caused self-matching!).
    // Non-explicit menus (generic .cdk-overlay-pane / [role="menu"]) MUST both match a real known
    // model name AND belong to a container whose sibling items look like a real model picker.
    if (!explicitMenu) {
      if (!matchesKnown) {
        return null;
      }
      const siblingOptions = collectModelOptionsInContainer(menuContainer, win, doc);
      if (!isLikelyModelPickerOptions(siblingOptions, null)) {
        return null;
      }
    } else if (!matchesKnown) {
      const siblingOptions = collectModelOptionsInContainer(menuContainer, win, doc);
      const recognizedSiblings = siblingOptions.filter(
        (o) => o && o.title && typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(o.title)
      );
      if (recognizedSiblings.length === 0) {
        return null;
      }
    }

    return candidate;
  }

  function extractUserSelectedThinkingLevelFromEvent(ev, doc, win) {
    if (!ev || !ev.isTrusted) return null;
    if (typeof D.canonicalizeThinkingLevel !== 'function') return null;
    const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
    const chain = [];
    const seen = new Set();
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n && n.nodeType === 1 && !seen.has(n)) {
        seen.add(n);
        chain.push(n);
      }
    }
    let cur = ev.target;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 48) {
      if (!seen.has(cur)) {
        seen.add(cur);
        chain.push(cur);
      }
      try {
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      } catch (_) {
        cur = null;
      }
    }
    if (chain.length === 0) return null;

    let optionEl = null;
    let menuContainer = null;
    for (let i = 0; i < chain.length; i++) {
      const node = chain[i];
      if (node.id === 'gmah-hud' || (node.getAttribute && node.getAttribute('data-gmah-ignore') === 'true')) {
        return null;
      }
      if (!optionEl) {
        const tag = (node.tagName || '').toUpperCase();
        const role = (node.getAttribute && node.getAttribute('role') || '').toLowerCase();
        const cls =
          typeof node.className === 'string'
            ? node.className
            : (node.getAttribute && node.getAttribute('class')) || '';
        if (
          role === 'menuitemradio' ||
          role === 'menuitem' ||
          role === 'option' ||
          role === 'radio' ||
          tag === 'BUTTON' ||
          role === 'button' ||
          /\b(?:mat-mdc-menu-item|bard-mode-list-button|mode-option|model-option)\b/i.test(cls)
        ) {
          optionEl = node;
        }
      }
      if (optionEl && !menuContainer && isModelMenuContainerNode(node)) {
        menuContainer = node;
        break;
      }
    }
    if (!optionEl || !menuContainer) return null;
    if (isIgnoredForModelSwitcher(optionEl) || isIgnoredForModelSwitcher(menuContainer)) return null;

    const { title, fullText } = extractOptionTitleAndText(optionEl);
    const candidate = cleanModelTriggerText(title || '');
    if (!candidate || candidate.length > 32) return null;
    if (getOptionUnavailableReason(optionEl, fullText, candidate, win, doc)) return null;
    const canonical = D.canonicalizeThinkingLevel(candidate);
    return canonical || null;
  }

  function dismissModelMenu(doc, win, triggerEl, menuContainer, clickFn) {
    const w = win || (typeof window !== 'undefined' ? window : null);
    const escOpts = {
      key: 'Escape',
      code: 'Escape',
      keyCode: 27,
      which: 27,
      bubbles: true,
      cancelable: true,
      composed: true
    };
    const targets = [menuContainer, doc && doc.body, doc, w].filter(Boolean);
    for (const target of targets) {
      if (typeof target.dispatchEvent !== 'function') continue;
      try {
        if (w && typeof w.KeyboardEvent === 'function') {
          target.dispatchEvent(new w.KeyboardEvent('keydown', escOpts));
          target.dispatchEvent(new w.KeyboardEvent('keyup', escOpts));
        } else {
          target.dispatchEvent(Object.assign({ type: 'keydown', target }, escOpts));
          target.dispatchEvent(Object.assign({ type: 'keyup', target }, escOpts));
        }
        break;
      } catch (_) {}
    }

    try {
      if (doc && typeof doc.querySelector === 'function') {
        const backdrop = doc.querySelector('.cdk-overlay-backdrop');
        if (backdrop && isNodeDisplayed(backdrop, w, doc, { relaxHiddenLayout: true })) {
          if (typeof clickFn === 'function') clickFn(backdrop, w, 1);
          else if (typeof backdrop.click === 'function') backdrop.click();
          return;
        }
      }
    } catch (_) {}

    try {
      if (triggerEl && triggerEl.getAttribute && triggerEl.getAttribute('aria-expanded') === 'true') {
        if (typeof clickFn === 'function') clickFn(triggerEl, w, 1);
        else if (typeof triggerEl.click === 'function') triggerEl.click();
      }
    } catch (_) {}

    // Fallback for narrow-screen Bottom Sheet / Dialog containers with an explicit Close button
    try {
      if (
        menuContainer &&
        menuContainer.isConnected !== false &&
        typeof menuContainer.querySelector === 'function' &&
        isNodeDisplayed(menuContainer, w, doc, { relaxHiddenLayout: true })
      ) {
        const closeBtn = menuContainer.querySelector(
          'button[aria-label*="Close" i], button[aria-label*="Dismiss" i], button[aria-label*="关闭"], button[aria-label*="關閉"], button[aria-label*="閉じる"]'
        );
        if (closeBtn && isNodeDisplayed(closeBtn, w, doc, { relaxHiddenLayout: true })) {
          if (typeof clickFn === 'function') clickFn(closeBtn, w, 1);
          else if (typeof closeBtn.click === 'function') closeBtn.click();
        }
      }
    } catch (_) {}
  }

  // ---------------------------------------------------------------------------
  // Transient UI / Server / MCP Error Detection, Auto-Retry & >10 Auto-Branch
  // ---------------------------------------------------------------------------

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
    const btns = queryAllFromRoots(roots, 'button, [role="button"]', []);
    const transientKws = (settings && settings.transientErrorKeywords) || D.DEFAULT_SETTINGS.transientErrorKeywords || [];
    const quotaKws = ((settings && settings.quotaErrorKeywords) || D.DEFAULT_SETTINGS.quotaErrorKeywords || [])
      .concat((settings && settings.customQuotaErrorKeywords) || []);

    for (let i = btns.length - 1; i >= 0; i--) {
      const btn = btns[i];
      if (!isRetryButtonElement(btn, doc, win)) continue;
      if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(btn, turns)) continue;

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
        const rawTxt = stripIconGlyphsAndLigatures(cur.innerText || cur.textContent || '');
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

  /**
   * Silent Audio Keepalive (Web Audio sub-audible anti-freeze stream).
   * Leverages Chromium's active-audio exemption so background/occluded/minimized Gemini tabs
   * are never frozen or pushed into 5-minute deep timer throttling.
   * Uses an inaudible 18Hz sine wave at ultra-low gain (~0.0008, ~-62 dBFS) with smooth 50ms
   * fade-in/fade-out ramps so there is zero audible sound, zero clicks/pops, and zero interference
   * with user music or videos. Automatically stops immediately when disabled, tripped, or closed.
   */
  class SilentAudioKeepalive {
    constructor(win, onStateChange) {
      this.win = win || (typeof window !== 'undefined' ? window : null);
      this.onStateChange = typeof onStateChange === 'function' ? onStateChange : null;
      this.ctx = null;
      this.osc = null;
      this.gainNode = null;
      this.wanted = false;
      this.opGen = 0;
      this.state = 'off'; // 'off' | 'active' | 'waiting_gesture' | 'unsupported'
    }

    getAudioContextCtor() {
      const w = this.win;
      if (!w) return null;
      return w.AudioContext || w.webkitAudioContext || null;
    }

    setState(next) {
      if (this.state === next) return;
      this.state = next;
      if (this.onStateChange) {
        try {
          this.onStateChange(next);
        } catch (_) {}
      }
    }

    sync(shouldRun) {
      this.wanted = Boolean(shouldRun);
      if (this.wanted) {
        return this.activate();
      }
      return this.deactivate();
    }

    activate() {
      this.wanted = true;
      this.opGen += 1;
      const myGen = this.opGen;
      const AudioCtx = this.getAudioContextCtor();
      if (typeof AudioCtx !== 'function') {
        this.setState('unsupported');
        return this.state;
      }

      try {
        if (!this.ctx || this.ctx.state === 'closed') {
          this.ctx = new AudioCtx();
          this.osc = null;
          this.gainNode = null;
          const boundCtx = this.ctx;
          try {
            boundCtx.onstatechange = () => {
              if (this.ctx !== boundCtx || !this.wanted) return;
              if (boundCtx.state === 'running') {
                this.setState('active');
              } else if (boundCtx.state === 'suspended' || boundCtx.state === 'interrupted') {
                this.setState('waiting_gesture');
              } else if (boundCtx.state === 'closed') {
                this.osc = null;
                this.gainNode = null;
                this.ctx = null;
                if (this.wanted) {
                  this.setState('waiting_gesture');
                }
              }
            };
          } catch (_) {}
        }
        if (!this.osc || !this.gainNode) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          if (osc.frequency && typeof osc.frequency.setValueAtTime === 'function') {
            osc.frequency.setValueAtTime(18, this.ctx.currentTime || 0);
          } else if (osc.frequency) {
            osc.frequency.value = 18;
          }
          const t0 = Number(this.ctx.currentTime) || 0;
          if (gain.gain && typeof gain.gain.setValueAtTime === 'function') {
            gain.gain.setValueAtTime(0.00001, t0);
            if (typeof gain.gain.linearRampToValueAtTime === 'function') {
              gain.gain.linearRampToValueAtTime(0.0008, t0 + 0.05);
            } else {
              gain.gain.setValueAtTime(0.0008, t0 + 0.05);
            }
          } else if (gain.gain) {
            gain.gain.value = 0.0008;
          }
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          this.osc = osc;
          this.gainNode = gain;
        }

        if (this.ctx.state === 'running') {
          this.setState('active');
          return this.state;
        }

        if (typeof this.ctx.resume === 'function') {
          const ctxRef = this.ctx;
          const resumeRes = ctxRef.resume();
          if (ctxRef.state === 'running') {
            this.setState('active');
            return this.state;
          }
          this.setState('waiting_gesture');
          if (resumeRes && typeof resumeRes.then === 'function') {
            resumeRes.then(
              () => {
                if (myGen !== this.opGen || !this.wanted || this.ctx !== ctxRef) return;
                if (ctxRef.state === 'running') {
                  this.setState('active');
                }
              },
              () => {
                if (myGen !== this.opGen || !this.wanted || this.ctx !== ctxRef) return;
                this.setState('waiting_gesture');
              }
            );
          }
          return this.state;
        }

        this.setState('active');
        return this.state;
      } catch (_) {
        this.cleanupNodes();
        this.setState('unsupported');
        return this.state;
      }
    }

    onUserGesture() {
      if (!this.wanted) return this.state;
      if (this.state === 'active' && this.ctx && this.ctx.state === 'running') {
        return this.state;
      }
      return this.activate();
    }

    cleanupNodes() {
      if (this.gainNode && this.ctx) {
        try {
          const t0 = Number(this.ctx.currentTime) || 0;
          if (this.gainNode.gain && typeof this.gainNode.gain.setValueAtTime === 'function') {
            this.gainNode.gain.setValueAtTime(0, t0);
          } else if (this.gainNode.gain) {
            this.gainNode.gain.value = 0;
          }
        } catch (_) {}
      }
      if (this.osc) {
        try { this.osc.stop(); } catch (_) {}
        try { this.osc.disconnect(); } catch (_) {}
        this.osc = null;
      }
      if (this.gainNode) {
        try { this.gainNode.disconnect(); } catch (_) {}
        this.gainNode = null;
      }
      if (this.ctx) {
        const ctxRef = this.ctx;
        this.ctx = null;
        try {
          ctxRef.onstatechange = null;
        } catch (_) {}
        try {
          if (typeof ctxRef.close === 'function') {
            const p = ctxRef.close();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } else if (typeof ctxRef.suspend === 'function') {
            const p = ctxRef.suspend();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
        } catch (_) {}
      }
    }

    deactivate() {
      this.wanted = false;
      this.opGen += 1;
      this.cleanupNodes();
      this.setState('off');
      return this.state;
    }

    destroy() {
      return this.deactivate();
    }
  }

  class GmahEngine {
    constructor(options) {
      const opts = options || {};
      this.doc = opts.doc || (typeof document !== 'undefined' ? document : null);
      this.win = opts.win || (typeof window !== 'undefined' ? window : null);
      this.now = typeof opts.now === 'function' ? opts.now : () => Date.now();
      this.randomFn = typeof opts.randomFn === 'function' ? opts.randomFn : Math.random;
      this.clickFn = typeof opts.clickFn === 'function' ? opts.clickFn : defaultClickElement;
      this.fillInputFn = typeof opts.fillInputFn === 'function' ? opts.fillInputFn : defaultFillPromptInput;
      this.onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : null;
      this.onStatsSave = typeof opts.onStatsSave === 'function' ? opts.onStatsSave : null;
      this.onSettingsSave = typeof opts.onSettingsSave === 'function' ? opts.onSettingsSave : null;
      this.onChatOverridesSave = typeof opts.onChatOverridesSave === 'function' ? opts.onChatOverridesSave : null;
      this.onMainWorldClick = typeof opts.onMainWorldClick === 'function' ? opts.onMainWorldClick : null;
      this.onMainWorldFillPrompt = typeof opts.onMainWorldFillPrompt === 'function' ? opts.onMainWorldFillPrompt : null;
      this.onStallAlert = typeof opts.onStallAlert === 'function' ? opts.onStallAlert : null;
      this.onStallResolved = typeof opts.onStallResolved === 'function' ? opts.onStallResolved : null;
      this.onBreakerTrip = typeof opts.onBreakerTrip === 'function' ? opts.onBreakerTrip : null;
      this.onBreakerClear = typeof opts.onBreakerClear === 'function' ? opts.onBreakerClear : null;
      this.onActionToast = typeof opts.onActionToast === 'function' ? opts.onActionToast : null;

      this.lastUrl = this.win && this.win.location ? this.win.location.href : '';
      this.conversationKey =
        typeof D.extractConversationKey === 'function' ? D.extractConversationKey(this.lastUrl) : null;
      this.globalSettings = D.mergeSettings(opts.settings);
      this.chatOverrides =
        typeof D.sanitizeChatOverridesMap === 'function'
          ? D.sanitizeChatOverridesMap(opts.chatOverrides)
          : {};
      this.settings =
        typeof D.resolveEffectiveSettings === 'function'
          ? D.resolveEffectiveSettings(this.globalSettings, this.getCurrentChatOverride())
          : D.mergeSettings(opts.settings);
      this.stats = D.normalizeStats(opts.stats, D.getTodayKey(new Date(this.safeNow())));
      this.mainWorldClickSeq = 0;
      this.mainWorldFillSeq = 0;

      this.clickedElements = new Set();
      this.clickAttempts = new Map(); // el -> { kind, count, lastAttemptAt, label, tier }
      this.initialStaleTurnFp = null;
      this.handledFallbackTurnFps = new Set();
      this.missingChipContinue = null;
      this.pendingPromptSendVerify = null;

      // Per-page / per-conversation isolated counters (never polluted by other Gemini tabs)
      this.pageAllowCount = 0;
      this.pageContinueCount = 0;

      // Transient UI / server / MCP error auto-recovery & optional >10 auto-branch state
      this.consecutiveErrorCount = 0;
      this.errorBranchCount = 0;
      this.lastErrorRecoverAt = 0;
      this.lastErrorTurnFp = null;
      this.errorContinueFlow = null;
      this.errorBranchFlow = null;
      this.taskContinueCount = 0;
      this.stagnantCount = 0;
      this.bgNoStopSinceAt = 0;
      this.bgNoStopTurnFp = null;
      this.lastContinueFingerprint = null;
      this.lastContinueContentFingerprint = null;
      this.lastAllowClickAt = 0;
      this.lastContinueClickAt = 0;
      this.nextAllowCooldownMs = 0;
      this.nextContinueCooldownMs = 0;
      this.nextErrorRecoverCooldownMs = 0;
      this.recentActionTimestamps = [];
      this.humanPreClickDelay = Boolean(opts.humanPreClickDelay);
      this.pendingHumanAction = null; // { kind, el, readyAt, hoverAt, hovered, createdAt }
      this.lastMutationAt = 0;
      this.statusKey = 'hudStatusMonitoring';
      this.statusVars = null;
      this.lastStatusText = this.tr('hudStatusMonitoring');
      this.isGenerating = false;
      this.isNonChatPage = isNonChatGeminiUrl(this.lastUrl);
      this.ignoreStaleInitialContinue = Boolean(opts.ignoreStaleInitialContinue);
      this.suppressInitialContinueUntil = this.ignoreStaleInitialContinue ? this.safeNow() + 2000 : 0;

      // Connection / waiting stall timer & auto-recovery state
      this.stallStartAt = 0;
      this.stallElapsedMs = 0;
      this.stallConnectingLabel = '';
      this.stallFingerprint = null;
      this.stallAlertActive = false;
      this.stallRecovery = null;
      this.stallRecoveryCount = 0;
      this.stallRecoveryBlockedFp = null;
      this.stallRecoveryBaselineFp = null;

      // Default model lock & auto-switch guard state
      this.detectedModel = '';
      this.availableModels = [];
      this.modelGuard = null;
      this.modelSwitchFailures = 0;
      this.consecutiveModelReverts = 0;
      this.recentModelSwitchTimestamps = [];
      this.lastModelSwitchAt = 0;
      this.lastModelVerifiedAt = 0;
      this.detectedThinkingLevel = '';
      this.lastThinkingLevelVerifiedAt = 0;
      this.thinkingLevelCooldownUntil = 0;
      this.modelUnavailableCooldownUntil = 0;
      this.modelMismatchActive = false;
      this.modelDeferredNarrow = false;
      this.lastViewportResizeAt = 0;
      this.lastNarrowDeferLogAt = 0;
      this.lastModelSuccessTurnFp = null;
      this.lastUserInteractionAt = 0;
      this.manualStopBlocked = false;
      this.manualStopAt = 0;
      this.manualStopTurnFp = null;
      this.manualStopUserQueryCount = 0;

      // Silent Audio Keepalive (optional anti-freeze Web Audio stream)
      this.silentAudioState = 'off';
      this.silentAudio = new SilentAudioKeepalive(this.win, (nextState) => {
        const prevState = this.silentAudioState;
        this.silentAudioState = nextState;
        if (nextState === 'active' && prevState === 'waiting_gesture') {
          this.addLog(this.tr('logSilentAudioOn'));
        }
        this.emitState();
      });

      this.circuitBreaker = {
        tripped: false,
        reasonCode: null,
        reasonKey: null,
        reasonVars: null,
        reason: ''
      };

      this.logs = [];
      this.maxLogs = 40;

      const initOverride = this.getCurrentChatOverride();
      if (initOverride && initOverride.emergencyStopped === true) {
        const reason = this.tr('breakerReasonEmergency');
        this.circuitBreaker = {
          tripped: true,
          reasonCode: 'emergency_stop',
          reasonKey: 'breakerReasonEmergency',
          reasonVars: null,
          reason
        };
        this.statusKey = null;
        this.statusVars = null;
        this.lastStatusText = this.tr('hudStatusBreaker', { reason });
      }
    }

    safeNow() {
      try {
        const val = typeof this.now === 'function' ? Number(this.now()) : Date.now();
        if (Number.isFinite(val)) return val;
      } catch (_) {}
      return Date.now();
    }

    sanitizeTimestamps(now) {
      if (!Number.isFinite(now)) return;
      if (!Number.isFinite(this.lastMutationAt) || this.lastMutationAt > now) {
        this.lastMutationAt = now;
      }
      if (!Number.isFinite(this.lastAllowClickAt) || this.lastAllowClickAt > now) {
        this.lastAllowClickAt = 0;
      }
      if (!Number.isFinite(this.lastContinueClickAt) || this.lastContinueClickAt > now) {
        this.lastContinueClickAt = 0;
      }
      if (!Number.isFinite(this.bgNoStopSinceAt) || this.bgNoStopSinceAt > now) {
        this.bgNoStopSinceAt = now;
      }
      if (!Number.isFinite(this.stallStartAt) || this.stallStartAt > now) {
        this.stallStartAt = now;
      }
      if (!Number.isFinite(this.suppressInitialContinueUntil) || this.suppressInitialContinueUntil > now + 30000) {
        this.suppressInitialContinueUntil = 0;
      }
      if (Array.isArray(this.recentActionTimestamps)) {
        this.recentActionTimestamps = this.recentActionTimestamps.filter(
          (ts) => Number.isFinite(ts) && ts <= now && ts >= now - 60000
        );
      } else {
        this.recentActionTimestamps = [];
      }
      if (this.stallRecovery) {
        if (!Number.isFinite(this.stallRecovery.startedAt) || this.stallRecovery.startedAt > now) {
          this.stallRecovery.startedAt = now;
        }
        if (!Number.isFinite(this.stallRecovery.phaseAt) || this.stallRecovery.phaseAt > now) {
          this.stallRecovery.phaseAt = now;
        }
        if (
          typeof this.stallRecovery.lastConfirmAt === 'number' &&
          (!Number.isFinite(this.stallRecovery.lastConfirmAt) || this.stallRecovery.lastConfirmAt > now)
        ) {
          this.stallRecovery.lastConfirmAt = now;
        }
      }
      if (!Number.isFinite(this.lastModelSwitchAt) || this.lastModelSwitchAt > now) {
        this.lastModelSwitchAt = 0;
      }
      if (!Number.isFinite(this.lastModelVerifiedAt) || this.lastModelVerifiedAt > now) {
        this.lastModelVerifiedAt = 0;
      }
      if (!Number.isFinite(this.lastUserInteractionAt) || this.lastUserInteractionAt > now) {
        this.lastUserInteractionAt = 0;
      }
      if (!Number.isFinite(this.lastViewportResizeAt) || this.lastViewportResizeAt > now) {
        this.lastViewportResizeAt = 0;
      }
      if (!Number.isFinite(this.lastNarrowDeferLogAt) || this.lastNarrowDeferLogAt > now) {
        this.lastNarrowDeferLogAt = 0;
      }
      if (!Number.isFinite(this.manualStopAt) || this.manualStopAt > now) {
        this.manualStopAt = 0;
      }
      if (
        this.pendingPromptSendVerify &&
        (!Number.isFinite(this.pendingPromptSendVerify.sentAt) || this.pendingPromptSendVerify.sentAt > now)
      ) {
        this.pendingPromptSendVerify.sentAt = now;
      }
      if (!Number.isFinite(this.modelUnavailableCooldownUntil) || this.modelUnavailableCooldownUntil > now + 120000) {
        this.modelUnavailableCooldownUntil = 0;
      }
      if (!Number.isFinite(this.thinkingLevelCooldownUntil) || this.thinkingLevelCooldownUntil > now + 600000) {
        this.thinkingLevelCooldownUntil = 0;
      }
      if (Array.isArray(this.recentModelSwitchTimestamps)) {
        this.recentModelSwitchTimestamps = this.recentModelSwitchTimestamps.filter(
          (ts) => Number.isFinite(ts) && ts <= now && ts >= now - MODEL_REVERT_WINDOW_MS
        );
      } else {
        this.recentModelSwitchTimestamps = [];
      }
      if (this.modelGuard) {
        if (!Number.isFinite(this.modelGuard.startedAt) || this.modelGuard.startedAt > now) {
          this.modelGuard.startedAt = now;
        }
        if (!Number.isFinite(this.modelGuard.phaseAt) || this.modelGuard.phaseAt > now) {
          this.modelGuard.phaseAt = now;
        }
      }
      if (this.missingChipContinue) {
        if (!Number.isFinite(this.missingChipContinue.firstSeenAt) || this.missingChipContinue.firstSeenAt > now) {
          this.missingChipContinue.firstSeenAt = now;
        }
        if (!Number.isFinite(this.missingChipContinue.phaseAt) || this.missingChipContinue.phaseAt > now) {
          this.missingChipContinue.phaseAt = now;
        }
      }
      if (!Number.isFinite(this.lastErrorRecoverAt) || this.lastErrorRecoverAt > now) {
        this.lastErrorRecoverAt = 0;
      }
      if (this.errorContinueFlow) {
        if (!Number.isFinite(this.errorContinueFlow.phaseAt) || this.errorContinueFlow.phaseAt > now) {
          this.errorContinueFlow.phaseAt = now;
        }
      }
      if (this.errorBranchFlow) {
        if (!Number.isFinite(this.errorBranchFlow.startedAt) || this.errorBranchFlow.startedAt > now) {
          this.errorBranchFlow.startedAt = now;
        }
        if (!Number.isFinite(this.errorBranchFlow.phaseAt) || this.errorBranchFlow.phaseAt > now) {
          this.errorBranchFlow.phaseAt = now;
        }
      }
      if (this.clickAttempts && this.clickAttempts.size > 0) {
        for (const entry of this.clickAttempts.values()) {
          if (entry && (!Number.isFinite(entry.lastAttemptAt) || entry.lastAttemptAt > now)) {
            entry.lastAttemptAt = now;
          }
        }
      }
    }

    boundTrackingSets(maxCapacity) {
      const cap = typeof maxCapacity === 'number' && maxCapacity > 0 ? maxCapacity : 500;
      if (this.clickedElements && this.clickedElements.size > cap) {
        const excess = this.clickedElements.size - cap;
        let count = 0;
        for (const item of this.clickedElements) {
          this.clickedElements.delete(item);
          if (++count >= excess) break;
        }
      }
      if (this.clickAttempts && this.clickAttempts.size > cap) {
        const excess = this.clickAttempts.size - cap;
        let count = 0;
        for (const key of this.clickAttempts.keys()) {
          this.clickAttempts.delete(key);
          if (++count >= excess) break;
        }
      }
      if (this.handledFallbackTurnFps && this.handledFallbackTurnFps.size > 200) {
        const excess = this.handledFallbackTurnFps.size - 200;
        let count = 0;
        for (const fp of this.handledFallbackTurnFps) {
          this.handledFallbackTurnFps.delete(fp);
          if (++count >= excess) break;
        }
      }
    }

    pruneDisconnectedTrackedNodes() {
      if (this.clickedElements && this.clickedElements.size > 0) {
        for (const el of Array.from(this.clickedElements)) {
          if (!el || el.nodeType !== 1 || el.isConnected === false) {
            this.clickedElements.delete(el);
          }
        }
      }
      if (this.clickAttempts && this.clickAttempts.size > 0) {
        for (const el of Array.from(this.clickAttempts.keys())) {
          if (!el || el.nodeType !== 1 || el.isConnected === false) {
            this.clickAttempts.delete(el);
          }
        }
      }
    }

    trackClicked(el) {
      if (!el) return;
      this.clickedElements.add(el);
      this.boundTrackingSets(500);
    }

    trackClickAttempt(el, data) {
      if (!el) return;
      this.clickAttempts.set(el, data);
      this.boundTrackingSets(500);
    }

    tr(key, vars) {
      const lang = this.settings && this.settings.language;
      return D.t(lang, key, vars);
    }

    setStatus(key, vars) {
      this.statusKey = key;
      this.statusVars = vars || null;
      this.lastStatusText = this.tr(key, vars);
    }

    refreshLocalizedTexts() {
      if (this.circuitBreaker.tripped && this.circuitBreaker.reasonKey) {
        this.circuitBreaker.reason = this.tr(
          this.circuitBreaker.reasonKey,
          this.circuitBreaker.reasonVars
        );
        this.lastStatusText = this.tr('hudStatusBreaker', { reason: this.circuitBreaker.reason });
      } else if (this.statusKey) {
        this.lastStatusText = this.tr(this.statusKey, this.statusVars);
      }
    }

    addLog(message) {
      const entry = {
        time: formatTime(new Date(this.now())),
        message
      };
      this.logs.unshift(entry);
      if (this.logs.length > this.maxLogs) {
        this.logs.length = this.maxLogs;
      }
      return entry;
    }

    clearLogs() {
      this.logs = [];
      this.emitState();
    }

    getCurrentChatOverride() {
      if (!this.conversationKey || !this.chatOverrides) return {};
      const entry = this.chatOverrides[this.conversationKey];
      return entry && typeof entry === 'object' ? entry : {};
    }

    hasChatOverride() {
      const entry = this.getCurrentChatOverride();
      return typeof D.hasChatOverrideChanges === 'function' ? D.hasChatOverrideChanges(entry) : false;
    }

    recomputeEffectiveSettings() {
      this.settings =
        typeof D.resolveEffectiveSettings === 'function'
          ? D.resolveEffectiveSettings(this.globalSettings, this.getCurrentChatOverride())
          : D.mergeSettings(this.globalSettings);
    }

    persistChatOverrides(removedKey) {
      if (!this.onChatOverridesSave) return;
      const sanitized =
        typeof D.sanitizeChatOverridesMap === 'function'
          ? D.sanitizeChatOverridesMap(this.chatOverrides)
          : Object.assign({}, this.chatOverrides);
      this.chatOverrides = sanitized;
      this.onChatOverridesSave(sanitized, {
        conversationKey: this.conversationKey,
        override: this.conversationKey ? this.chatOverrides[this.conversationKey] || null : null,
        removedKey: removedKey || null
      });
    }

    getState() {
      const chatOverride = Object.assign({}, this.getCurrentChatOverride());
      return {
        settings: this.settings,
        globalSettings: this.globalSettings,
        conversationKey: this.conversationKey,
        chatOverride,
        hasChatOverride: this.hasChatOverride(),
        chatEmergencyStopped: Boolean(
          chatOverride.emergencyStopped === true ||
            (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'emergency_stop')
        ),
        stats: this.stats,
        pageAllowCount: this.pageAllowCount,
        pageContinueCount: this.pageContinueCount,
        taskContinueCount: this.taskContinueCount,
        isGenerating: this.isGenerating,
        isNonChatPage: this.isNonChatPage,
        stallAlertActive: this.stallAlertActive,
        stallElapsedMs: this.stallElapsedMs,
        stallConnectingLabel: this.stallConnectingLabel,
        stallRecoveryActive: Boolean(this.stallRecovery),
        stallRecoveryCount: this.stallRecoveryCount,
        detectedModel: this.detectedModel || '',
        detectedThinkingLevel: this.detectedThinkingLevel || '',
        availableModels: Array.isArray(this.availableModels) ? this.availableModels.slice() : [],
        modelMismatchActive: Boolean(this.modelMismatchActive),
        modelSwitchingActive: Boolean(this.modelGuard),
        modelDeferredNarrow: Boolean(this.modelDeferredNarrow),
        modelSwitchFailures: this.modelSwitchFailures,
        consecutiveErrorCount: this.consecutiveErrorCount,
        errorBranchCount: this.errorBranchCount,
        errorRecoverActive: Boolean(this.errorContinueFlow || this.errorBranchFlow),
        silentAudioState: this.silentAudioState || 'off',
        lastStatusText: this.lastStatusText,
        circuitBreaker: Object.assign({}, this.circuitBreaker),
        logs: this.logs.slice()
      };
    }

    emitState() {
      if (this.onStateChange) {
        this.onStateChange(this.getState());
      }
    }

    emitToast(title, detail, tone, durationMs) {
      if (!this.onActionToast || !title) return;
      try {
        this.onActionToast({
          title: String(title),
          detail: detail ? String(detail) : '',
          tone: tone || 'info',
          durationMs: typeof durationMs === 'number' && durationMs > 0 ? durationMs : 3600
        });
      } catch (_) {}
    }

    resetStallMonitor(notifyIfActive, resolvedLog) {
      const wasActive = this.stallAlertActive;
      this.stallStartAt = 0;
      this.stallElapsedMs = 0;
      this.stallConnectingLabel = '';
      this.stallFingerprint = null;
      this.stallAlertActive = false;
      this.stallRecovery = null;
      this.stallRecoveryBlockedFp = null;
      if (wasActive) {
        if (this.statusKey === 'hudStatusStallMinutes' || (this.lastStatusText && this.lastStatusText.startsWith('⚠️'))) {
          this.setStatus('hudStatusMonitoring');
        }
        if (resolvedLog) {
          this.addLog(resolvedLog);
        }
        if (notifyIfActive && this.onStallResolved) {
          this.onStallResolved();
        }
      }
    }

    reconcileBreakerWithSettings() {
      if (!this.circuitBreaker.tripped) return false;
      if (
        this.circuitBreaker.reasonCode === 'daily_limit' &&
        (this.settings.dailyContinueLimit === 0 ||
          this.stats.continueCount < this.settings.dailyContinueLimit)
      ) {
        this.clearBreaker('今日计数已清零或上限已放开，自动解除每日熔断');
        return true;
      }
      if (
        this.circuitBreaker.reasonCode === 'task_limit' &&
        this.taskContinueCount < this.settings.maxContinuesPerTask
      ) {
        this.clearBreaker('单次任务上限已提高，自动解除任务熔断');
        return true;
      }
      if (this.circuitBreaker.reasonCode === 'model_unavailable') {
        const failedModel =
          this.circuitBreaker.reasonVars && typeof this.circuitBreaker.reasonVars.model === 'string'
            ? this.circuitBreaker.reasonVars.model
            : '';
        if (
          !this.settings.modelLockEnabled ||
          !this.settings.preferredModel ||
          (failedModel && failedModel !== this.settings.preferredModel)
        ) {
          this.clearBreaker();
          return true;
        }
      }
      return false;
    }

    syncDisabledDomFlag() {
      if (!this.doc || !this.doc.documentElement) return;
      try {
        const rootEl = this.doc.documentElement;
        if (!this.settings.enabled) {
          if (typeof rootEl.setAttribute === 'function') {
            rootEl.setAttribute('data-gmah-disabled', '1');
          }
          // Strip any lingering MAIN-world click/fill target tokens so in-flight scripts cannot fire
          if (typeof this.doc.querySelectorAll === 'function') {
            const roots = collectSearchRoots(this.doc.body || this.doc, []);
            const tokens = queryAllFromRoots(roots, '[data-gmah-click-target],[data-gmah-fill-target]', []);
            for (let i = 0; i < tokens.length; i++) {
              try {
                if (tokens[i] && typeof tokens[i].removeAttribute === 'function') {
                  tokens[i].removeAttribute('data-gmah-click-target');
                  tokens[i].removeAttribute('data-gmah-fill-target');
                }
              } catch (_) {}
            }
          }
        } else if (typeof rootEl.removeAttribute === 'function') {
          rootEl.removeAttribute('data-gmah-disabled');
        }
      } catch (_) {}
    }

    syncSilentAudioKeepalive() {
      if (!this.silentAudio) return 'off';
      const shouldRun = Boolean(
        this.settings &&
          this.settings.enabled &&
          this.settings.backgroundMode &&
          this.settings.silentAudioKeepalive &&
          !this.isNonChatPage &&
          !(this.circuitBreaker && this.circuitBreaker.tripped)
      );
      return this.silentAudio.sync(shouldRun);
    }

    notifyUserGestureForAudio() {
      if (!this.silentAudio) return 'off';
      const shouldRun = Boolean(
        this.settings &&
          this.settings.enabled &&
          this.settings.backgroundMode &&
          this.settings.silentAudioKeepalive &&
          !this.isNonChatPage &&
          !(this.circuitBreaker && this.circuitBreaker.tripped)
      );
      if (!shouldRun) return this.silentAudio.deactivate();
      return this.silentAudio.onUserGesture();
    }

    stopSilentAudioKeepalive() {
      if (!this.silentAudio) return 'off';
      return this.silentAudio.deactivate();
    }

    applyEffectiveSettingsSideEffects(prevStallAlert) {
      this.refreshLocalizedTexts();
      this.syncDisabledDomFlag();
      this.syncSilentAudioKeepalive();
      if (!this.settings.enabled) {
        this.resetStallMonitor(true);
        this.stallRecovery = null;
        this.stallRecoveryBlockedFp = null;
        this.missingChipContinue = null;
        this.pendingPromptSendVerify = null;
        this.pendingHumanAction = null;
        this.errorContinueFlow = null;
        this.errorBranchFlow = null;
        this.clickAttempts.clear();
        if (this.modelGuard && !this.modelGuard.manual) {
          this.resetModelGuardState(true);
        }
      } else {
        if (!this.settings.autoContinue) {
          this.missingChipContinue = null;
          this.errorContinueFlow = null;
          if (this.pendingHumanAction && this.pendingHumanAction.kind === 'continue') {
            this.pendingHumanAction = null;
          }
          if (this.pendingPromptSendVerify && this.pendingPromptSendVerify.source === 'missing_chip') {
            this.pendingPromptSendVerify = null;
          }
          for (const [el, entry] of Array.from(this.clickAttempts.entries())) {
            if (entry && entry.kind === 'continue') {
              this.clickAttempts.delete(el);
            }
          }
        }
        if (!this.settings.autoAllow) {
          if (this.pendingHumanAction && this.pendingHumanAction.kind === 'allow') {
            this.pendingHumanAction = null;
          }
          for (const [el, entry] of Array.from(this.clickAttempts.entries())) {
            if (entry && entry.kind === 'allow') {
              this.clickAttempts.delete(el);
            }
          }
        }
        if (!this.settings.stallAutoRecoverEnabled && this.stallRecovery && !this.stallRecovery.manual) {
          this.stallRecovery = null;
          this.stallRecoveryBlockedFp = null;
        }
        if (!this.settings.modelLockEnabled && this.modelGuard && !this.modelGuard.manual) {
          this.resetModelGuardState(true);
        }
        if (!this.settings.stallAlertEnabled && this.stallAlertActive) {
          this.stallAlertActive = false;
          if (this.statusKey === 'hudStatusStallMinutes') {
            this.setStatus('hudStatusMonitoring');
          }
          if (this.onStallResolved) {
            this.onStallResolved();
          }
        }
      }
      if (prevStallAlert && !this.settings.stallAlertEnabled) {
        if (this.onStallResolved) {
          this.onStallResolved();
        }
      }
    }

    updateSettings(partial, persist) {
      const prevStallAlert = this.settings ? this.settings.stallAlertEnabled : true;
      const prevThinkingLevel = this.globalSettings ? this.globalSettings.preferredThinkingLevel : '';
      const prevPreferredModel = this.globalSettings ? this.globalSettings.preferredModel : '';
      const prevGlobalEnabled = this.globalSettings ? this.globalSettings.enabled : true;
      const prevGlobalAutoContinue = this.globalSettings ? this.globalSettings.autoContinue : true;
      this.globalSettings = D.mergeSettings(Object.assign({}, this.globalSettings, partial));
      // When the user explicitly disables the Global Master Switch or Global Auto-Continue,
      // clear conflicting per-chat `enabled: true` / `autoContinue: true` overrides so turning off
      // the whole extension actually stops automation everywhere instead of silently keeping a chat ON.
      let overridesPruned = false;
      if (
        partial &&
        Object.prototype.hasOwnProperty.call(partial, 'enabled') &&
        partial.enabled === false &&
        prevGlobalEnabled !== false &&
        this.chatOverrides &&
        typeof this.chatOverrides === 'object'
      ) {
        for (const k of Object.keys(this.chatOverrides)) {
          const ov = this.chatOverrides[k];
          if (ov && typeof ov === 'object' && ov.enabled === true) {
            delete ov.enabled;
            if (typeof D.hasChatOverrideChanges === 'function' && !D.hasChatOverrideChanges(ov)) {
              delete this.chatOverrides[k];
            }
            overridesPruned = true;
          }
        }
      }
      if (
        partial &&
        Object.prototype.hasOwnProperty.call(partial, 'autoContinue') &&
        partial.autoContinue === false &&
        prevGlobalAutoContinue !== false &&
        this.chatOverrides &&
        typeof this.chatOverrides === 'object'
      ) {
        for (const k of Object.keys(this.chatOverrides)) {
          const ov = this.chatOverrides[k];
          if (ov && typeof ov === 'object' && ov.autoContinue === true) {
            delete ov.autoContinue;
            if (typeof D.hasChatOverrideChanges === 'function' && !D.hasChatOverrideChanges(ov)) {
              delete this.chatOverrides[k];
            }
            overridesPruned = true;
          }
        }
      }
      if (
        this.globalSettings.preferredThinkingLevel !== prevThinkingLevel ||
        this.globalSettings.preferredModel !== prevPreferredModel
      ) {
        this.lastModelVerifiedAt = 0;
        this.lastThinkingLevelVerifiedAt = 0;
        this.thinkingLevelCooldownUntil = 0;
      }
      this.recomputeEffectiveSettings();
      this.applyEffectiveSettingsSideEffects(prevStallAlert);
      if (persist && this.onSettingsSave) {
        this.onSettingsSave(this.globalSettings);
      }
      if (persist && overridesPruned && this.onChatOverridesSave) {
        this.onChatOverridesSave(this.chatOverrides, null);
      }
      if (!this.reconcileBreakerWithSettings()) {
        this.emitState();
      }
    }

    syncConversationKeyFromLocation() {
      const currentHref = this.win && this.win.location ? this.win.location.href : '';
      if (currentHref && currentHref !== this.lastUrl) {
        this.onConversationChange(currentHref);
        return true;
      }
      return false;
    }

    updateChatOverride(partial, persist) {
      this.syncConversationKeyFromLocation();
      if (!this.conversationKey || !partial || typeof partial !== 'object') {
        return this.updateSettings(partial, persist);
      }
      const prevStallAlert = this.settings ? this.settings.stallAlertEnabled : true;
      const prevPrefModel = this.settings ? this.settings.preferredModel : '';
      const prevPrefLevel = this.settings ? this.settings.preferredThinkingLevel : '';
      const current = Object.assign({}, this.getCurrentChatOverride());
      const allowedKeys = Array.isArray(D.CHAT_OVERRIDE_KEYS) ? D.CHAT_OVERRIDE_KEYS : [];
      const stringKeys = Array.isArray(D.CHAT_STRING_OVERRIDE_KEYS) ? D.CHAT_STRING_OVERRIDE_KEYS : [];
      let changed = false;

      for (const key of allowedKeys) {
        if (!Object.prototype.hasOwnProperty.call(partial, key)) continue;
        const val = partial[key];
        if (val === null || val === undefined) {
          if (Object.prototype.hasOwnProperty.call(current, key)) {
            delete current[key];
            changed = true;
          }
        } else if (typeof val === 'boolean') {
          if (val === this.globalSettings[key]) {
            if (Object.prototype.hasOwnProperty.call(current, key)) {
              delete current[key];
              changed = true;
            }
          } else if (current[key] !== val) {
            current[key] = val;
            changed = true;
          }
        }
      }

      for (const key of stringKeys) {
        if (!Object.prototype.hasOwnProperty.call(partial, key)) continue;
        const val = partial[key];
        if (val === null || val === undefined) {
          if (Object.prototype.hasOwnProperty.call(current, key)) {
            delete current[key];
            changed = true;
          }
        } else if (typeof val === 'string') {
          const clean =
            typeof D.sanitizeModelName === 'function'
              ? D.sanitizeModelName(val, '')
              : val.trim();
          const globalVal = typeof this.globalSettings[key] === 'string' ? this.globalSettings[key] : '';
          if (clean === globalVal) {
            if (Object.prototype.hasOwnProperty.call(current, key)) {
              delete current[key];
              changed = true;
            }
          } else if (key === 'preferredModel' && !clean) {
            if (Object.prototype.hasOwnProperty.call(current, key)) {
              delete current[key];
              changed = true;
            }
          } else if (current[key] !== clean) {
            current[key] = clean;
            changed = true;
          }
        }
      }

      if (Object.prototype.hasOwnProperty.call(partial, 'emergencyStopped')) {
        if (partial.emergencyStopped === true) {
          if (current.emergencyStopped !== true) {
            current.emergencyStopped = true;
            changed = true;
          }
        } else if (current.emergencyStopped) {
          delete current.emergencyStopped;
          changed = true;
        }
      }

      if (typeof D.hasChatOverrideChanges === 'function' && D.hasChatOverrideChanges(current)) {
        current.updatedAt = this.safeNow();
        this.chatOverrides[this.conversationKey] = D.sanitizeChatOverride(current);
      } else {
        delete this.chatOverrides[this.conversationKey];
      }

      this.recomputeEffectiveSettings();
      if (
        this.settings.preferredModel !== prevPrefModel ||
        this.settings.preferredThinkingLevel !== prevPrefLevel
      ) {
        this.lastModelVerifiedAt = 0;
        this.lastThinkingLevelVerifiedAt = 0;
        this.thinkingLevelCooldownUntil = 0;
      }
      this.applyEffectiveSettingsSideEffects(prevStallAlert);

      if (current.emergencyStopped === true) {
        this.tripBreaker('emergency_stop', null, 'breakerReasonEmergency');
      } else if (
        Object.prototype.hasOwnProperty.call(partial, 'emergencyStopped') &&
        !partial.emergencyStopped &&
        this.circuitBreaker.tripped &&
        this.circuitBreaker.reasonCode === 'emergency_stop'
      ) {
        this.clearBreaker();
      }

      if (persist && changed) {
        this.persistChatOverrides();
      }
      if (!this.reconcileBreakerWithSettings()) {
        this.emitState();
      }
      return this.getCurrentChatOverride();
    }

    clearChatOverride(persist) {
      this.syncConversationKeyFromLocation();
      if (!this.conversationKey) return false;
      const prevStallAlert = this.settings ? this.settings.stallAlertEnabled : true;
      const hadOverride = this.hasChatOverride();
      const wasEmergency = this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'emergency_stop';
      delete this.chatOverrides[this.conversationKey];
      this.recomputeEffectiveSettings();
      this.applyEffectiveSettingsSideEffects(prevStallAlert);
      if (persist && hadOverride) {
        this.persistChatOverrides();
      }
      if (wasEmergency) {
        this.clearBreaker(this.tr('logChatOverrideCleared'));
      } else {
        if (hadOverride) this.addLog(this.tr('logChatOverrideCleared'));
        if (!this.reconcileBreakerWithSettings()) {
          this.emitState();
        }
      }
      return hadOverride;
    }

    setChatOverridesMap(rawMap) {
      const prevStallAlert = this.settings ? this.settings.stallAlertEnabled : true;
      this.chatOverrides =
        typeof D.sanitizeChatOverridesMap === 'function'
          ? D.sanitizeChatOverridesMap(rawMap)
          : {};
      this.recomputeEffectiveSettings();
      this.applyEffectiveSettingsSideEffects(prevStallAlert);

      const curOverride = this.getCurrentChatOverride();
      if (curOverride.emergencyStopped === true) {
        if (!this.circuitBreaker.tripped || this.circuitBreaker.reasonCode !== 'emergency_stop') {
          this.tripBreaker('emergency_stop', null, 'breakerReasonEmergency');
          return;
        }
      } else if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'emergency_stop') {
        this.clearBreaker();
        return;
      }

      if (!this.reconcileBreakerWithSettings()) {
        this.emitState();
      }
    }

    triggerMainWorldClick(el, attempt, kind, label) {
      if (!el || !this.onMainWorldClick) return false;
      const target = resolveClickTarget(el, attempt);
      if (!target || typeof target.setAttribute !== 'function') return false;
      this.mainWorldClickSeq += 1;
      const token = `gmah_${this.safeNow()}_${this.mainWorldClickSeq}`;
      try {
        target.setAttribute('data-gmah-click-target', token);
      } catch (_) {
        return false;
      }
      try {
        this.onMainWorldClick({ token, attempt: Number(attempt) || 2, kind: kind || 'click', label: label || '' });
        return true;
      } catch (_) {
        try {
          if (typeof target.removeAttribute === 'function') target.removeAttribute('data-gmah-click-target');
        } catch (_) {}
        return false;
      }
    }

    triggerMainWorldFillPrompt(el, text, autoSend) {
      if (!this.onMainWorldFillPrompt || typeof text !== 'string' || !text.trim()) return false;
      let token = '';
      if (el && typeof el.setAttribute === 'function') {
        this.mainWorldFillSeq += 1;
        token = `gmah_fill_${this.safeNow()}_${this.mainWorldFillSeq}`;
        try {
          el.setAttribute('data-gmah-fill-target', token);
        } catch (_) {
          token = '';
        }
      }
      try {
        this.onMainWorldFillPrompt({ token, text, autoSend: Boolean(autoSend) });
        return true;
      } catch (_) {
        if (el && token && typeof el.removeAttribute === 'function') {
          try { el.removeAttribute('data-gmah-fill-target'); } catch (_) {}
        }
        return false;
      }
    }

    ensureTodayStats() {
      const today = D.getTodayKey(new Date(this.now()));
      if (this.stats.date !== today) {
        this.stats = D.createEmptyStats(today);
        if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'daily_limit') {
          this.clearBreaker('新的一天已自动重置每日额度计数');
        }
        if (this.onStatsSave) this.onStatsSave(this.stats);
      }
    }

    recordMutation() {
      this.lastMutationAt = this.now();
    }

    nextRandom() {
      try {
        const v = Number(this.randomFn());
        if (Number.isFinite(v)) return Math.max(0, Math.min(1, v));
      } catch (_) {}
      return 0.5;
    }

    nextBellRandom() {
      return (this.nextRandom() + this.nextRandom() + this.nextRandom()) / 3;
    }

    pickRandomDelay(minMs, maxMs) {
      const lo = Math.max(0, Math.round(Number(minMs) || 0));
      const hi = Math.max(lo, Math.round(Number(maxMs) || lo));
      if (hi === lo) return lo;
      return lo + Math.round(this.nextRandom() * (hi - lo));
    }

    pickHumanDelay(minMs, maxMs, extraPauseChance) {
      const lo = Math.max(0, Math.round(Number(minMs) || 0));
      const hi = Math.max(lo, Math.round(Number(maxMs) || lo));
      let delay = hi === lo ? lo : lo + Math.round(this.nextBellRandom() * (hi - lo));
      const chance = typeof extraPauseChance === 'number' ? extraPauseChance : 0.15;
      if (chance > 0 && this.nextRandom() < chance) {
        delay += this.pickRandomDelay(400, 1400);
      }
      return delay;
    }

    recordAutomatedAction(now) {
      this.recentActionTimestamps.push(now);
      const cutoff = now - 300000; // Track rolling 5-minute activity window for anti-bot pacing
      while (this.recentActionTimestamps.length > 0 && this.recentActionTimestamps[0] < cutoff) {
        this.recentActionTimestamps.shift();
      }
    }

    getBurstExtraDelayMs(now) {
      if (!this.settings.humanPacingEnabled) return 0;
      const cutoff300 = now - 300000;
      const cutoff60 = now - 60000;
      const cutoff20 = now - 20000;
      while (this.recentActionTimestamps.length > 0 && this.recentActionTimestamps[0] < cutoff300) {
        this.recentActionTimestamps.shift();
      }
      const in300s = this.recentActionTimestamps.length;
      let in60s = 0;
      let in20s = 0;
      for (let i = in300s - 1; i >= 0; i--) {
        const ts = this.recentActionTimestamps[i];
        if (ts >= cutoff60) in60s += 1;
        else break;
        if (ts >= cutoff20) in20s += 1;
      }
      if (in300s >= 16) {
        return this.pickHumanDelay(7000, 14000, 0.2);
      }
      if (in60s >= 6) {
        return this.pickHumanDelay(4000, 8200, 0.2);
      }
      if (in20s >= 4) {
        return this.pickHumanDelay(2200, 4400, 0.15);
      }
      if (this.humanPreClickDelay && in20s >= 3) {
        return this.pickHumanDelay(1200, 2600, 0.1);
      }
      return 0;
    }

    computeEffectiveAllowCooldownMs(now) {
      const base = this.settings.allowCooldownMs;
      if (!this.settings.humanPacingEnabled) return base;
      const jitter = Math.round(this.nextBellRandom() * Math.min(350, base * 0.45));
      return base + jitter + this.getBurstExtraDelayMs(now);
    }

    computeEffectiveContinueCooldownMs(now) {
      const base = this.settings.continueCooldownMs;
      if (!this.settings.humanPacingEnabled) return base;
      if (this.humanPreClickDelay) {
        const in60s = this.recentActionTimestamps.filter((ts) => ts >= now - 60000).length;
        const maxJitter = in60s >= 2 ? Math.min(2600, Math.max(900, base * 0.55)) : Math.min(1200, base * 0.3);
        const jitter = Math.round(this.nextBellRandom() * maxJitter);
        return base + jitter + this.getBurstExtraDelayMs(now);
      }
      const in20s = this.recentActionTimestamps.filter((ts) => ts >= now - 20000).length;
      const maxJitter = in20s >= 2 ? Math.min(900, base * 0.25) : Math.min(180, base * 0.05);
      const jitter = Math.round(this.nextRandom() * maxJitter);
      return base + jitter + this.getBurstExtraDelayMs(now);
    }

    computeEffectiveErrorRecoverCooldownMs(now) {
      const base = Math.max(1000, Number(this.settings.errorRecoverCooldownMs) || 3500);
      if (!this.settings.humanPacingEnabled || !this.humanPreClickDelay) return base;
      const factor = Math.min(4, 1 + 0.6 * Math.max(0, this.consecutiveErrorCount - 1));
      return Math.round(base * factor) + this.pickHumanDelay(800, 2600, 0.2) + this.getBurstExtraDelayMs(now);
    }

    stepHumanPreClickDelay(kind, el, now, latestText) {
      if (!this.humanPreClickDelay || !this.settings.humanPacingEnabled || !el) {
        return null;
      }
      const p = this.pendingHumanAction;
      if (p && p.kind === kind && p.el === el) {
        if (now >= p.readyAt) {
          this.pendingHumanAction = null;
          return null; // Ready to click now!
        }
        if (!p.hovered && now >= p.hoverAt) {
          p.hovered = true;
          dispatchHumanHover(el, this.win, this.randomFn);
        }
        const rem = Math.max(150, Math.min(30000, Math.round(p.readyAt - now)));
        if (kind === 'continue') {
          this.setStatus('hudStatusHumanPacingWait', { secs: (rem / 1000).toFixed(1) });
        }
        this.emitState();
        return {
          action: 'wait',
          reason: 'human_pacing',
          kind,
          retryInMs: Math.min(rem, !p.hovered ? Math.max(150, Math.round(p.hoverAt - now)) : rem)
        };
      }

      // First sight of this candidate button: schedule natural human reaction + reading delay
      let delayMs;
      if (kind === 'allow') {
        delayMs = this.pickHumanDelay(1100, 2700, 0.18) + this.getBurstExtraDelayMs(now);
      } else {
        const textLen = typeof latestText === 'string' ? latestText.length : 0;
        const readingBonus = Math.min(2200, Math.round(textLen * 1.4));
        delayMs = this.pickHumanDelay(1800, 4600, 0.2) + readingBonus + this.getBurstExtraDelayMs(now);
      }
      const hoverOffset = Math.round(delayMs * (0.45 + this.nextRandom() * 0.25));
      this.pendingHumanAction = {
        kind,
        el,
        createdAt: now,
        hoverAt: now + Math.max(250, hoverOffset),
        readyAt: now + delayMs,
        hovered: false
      };
      if (kind === 'continue') {
        this.setStatus('hudStatusHumanPacingWait', { secs: (delayMs / 1000).toFixed(1) });
      }
      this.emitState();
      return {
        action: 'wait',
        reason: 'human_pacing',
        kind,
        retryInMs: Math.max(180, Math.min(15000, hoverOffset))
      };
    }

    computeRecoveryStopSettleMs(isManual) {
      if (!this.settings.humanPacingEnabled) return STALL_STOP_SETTLE_MS;
      if (this.humanPreClickDelay) {
        return isManual ? this.pickHumanDelay(1500, 2400, 0) : this.pickHumanDelay(2200, 3800, 0.15);
      }
      return isManual ? this.pickRandomDelay(1500, 2400) : this.pickRandomDelay(2000, 3400);
    }

    computeRecoverySendSettleMs(isManual) {
      if (!this.settings.humanPacingEnabled) return STALL_SEND_SETTLE_MS;
      if (this.humanPreClickDelay) {
        return isManual ? this.pickHumanDelay(900, 1700, 0) : this.pickHumanDelay(1200, 2500, 0.15);
      }
      return isManual ? this.pickRandomDelay(900, 1700) : this.pickRandomDelay(1100, 2200);
    }

    tripBreaker(reasonCode, reason, reasonKey, reasonVars) {
      if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === reasonCode) {
        return;
      }
      this.resetStallMonitor(true);
      const resolvedReason = reasonKey ? this.tr(reasonKey, reasonVars) : reason;
      this.circuitBreaker = {
        tripped: true,
        reasonCode,
        reasonKey: reasonKey || null,
        reasonVars: reasonVars || null,
        reason: resolvedReason
      };
      this.statusKey = null;
      this.statusVars = null;
      this.lastStatusText = this.tr('hudStatusBreaker', { reason: resolvedReason });
      this.stopSilentAudioKeepalive();
      this.addLog(`🛑 熔断触发: ${resolvedReason}`);
      this.emitToast(
        this.tr('hudToastBreakerTitle'),
        this.tr('hudToastBreakerDetail', { reason: resolvedReason }),
        'danger',
        5200
      );
      if (this.onBreakerTrip) {
        this.onBreakerTrip({
          reasonCode,
          reason: resolvedReason,
          notify: reasonCode !== 'emergency_stop' && Boolean(this.settings.stallAlertEnabled)
        });
      }
      this.emitState();
    }

    emergencyStop(opts) {
      const persist = !opts || opts.persist !== false;
      if (this.conversationKey && !this.isNonChatPage) {
        const cur = Object.assign({}, this.getCurrentChatOverride(), {
          emergencyStopped: true,
          updatedAt: this.safeNow()
        });
        this.chatOverrides[this.conversationKey] =
          typeof D.sanitizeChatOverride === 'function' ? D.sanitizeChatOverride(cur) : cur;
        if (persist) {
          this.persistChatOverrides();
        }
      }
      this.tripBreaker('emergency_stop', null, 'breakerReasonEmergency');
    }

    clearBreaker(logMsg, opts) {
      const prevCode = this.circuitBreaker.reasonCode;
      const persist = !opts || opts.persist !== false;
      if (
        prevCode === 'emergency_stop' &&
        this.conversationKey &&
        this.chatOverrides &&
        this.chatOverrides[this.conversationKey] &&
        this.chatOverrides[this.conversationKey].emergencyStopped
      ) {
        const nextEntry = Object.assign({}, this.chatOverrides[this.conversationKey]);
        delete nextEntry.emergencyStopped;
        if (typeof D.hasChatOverrideChanges === 'function' && D.hasChatOverrideChanges(nextEntry)) {
          nextEntry.updatedAt = this.safeNow();
          this.chatOverrides[this.conversationKey] = D.sanitizeChatOverride(nextEntry);
        } else {
          delete this.chatOverrides[this.conversationKey];
        }
        if (persist) {
          this.persistChatOverrides();
        }
      }
      this.resetStallMonitor(true);
      this.circuitBreaker = {
        tripped: false,
        reasonCode: null,
        reasonKey: null,
        reasonVars: null,
        reason: ''
      };
      if (prevCode === 'task_limit' || prevCode === 'stagnant_output' || prevCode === 'emergency_stop') {
        this.taskContinueCount = 0;
        this.stagnantCount = 0;
        this.lastContinueFingerprint = null;
        this.lastContinueContentFingerprint = null;
      }
      this.stallRecoveryCount = 0;
      this.stallRecoveryBaselineFp = null;
      this.consecutiveErrorCount = 0;
      this.errorBranchCount = 0;
      this.lastErrorRecoverAt = 0;
      this.lastErrorTurnFp = null;
      this.errorContinueFlow = null;
      this.errorBranchFlow = null;
      this.resetModelGuardState(true);
      this.modelSwitchFailures = 0;
      this.consecutiveModelReverts = 0;
      this.recentModelSwitchTimestamps = [];
      this.modelUnavailableCooldownUntil = 0;
      this.modelMismatchActive = false;
      this.modelDeferredNarrow = false;
      this.manualStopBlocked = false;
      this.manualStopAt = 0;
      this.manualStopTurnFp = null;
      this.manualStopUserQueryCount = 0;
      this.pendingPromptSendVerify = null;
      this.syncSilentAudioKeepalive();
      this.setStatus('hudStatusMonitoring');
      this.addLog(logMsg || '✅ 已解除熔断并重置本次任务计数');
      if (this.onBreakerClear) {
        this.onBreakerClear();
      }
      this.emitState();
    }

    onUserManualStop() {
      const now = this.safeNow();
      this.manualStopBlocked = true;
      this.manualStopAt = now;
      try {
        const roots = this.doc ? collectSearchRoots(this.doc.body || this.doc, []) : [];
        this.manualStopTurnFp = computeResponseFingerprint(getAssistantTurns(this.doc, roots));
        this.manualStopUserQueryCount = getUserQueries(this.doc, roots).length;
      } catch (_) {
        this.manualStopTurnFp = null;
        this.manualStopUserQueryCount = 0;
      }
      this.lastUserInteractionAt = now;
      this.missingChipContinue = null;
      this.pendingPromptSendVerify = null;
      this.resetStallMonitor(true);
      this.clickAttempts.clear();
      if (this.modelGuard && !this.modelGuard.manual) {
        this.modelGuard = null;
      }
      this.addLog('⏹️ 检测到用户手动停止，已暂停本轮自动继续（发送新消息后恢复）');
      this.emitState();
    }

    onUserManualPrompt() {
      const now = this.safeNow();
      this.manualStopBlocked = false;
      this.manualStopAt = 0;
      this.manualStopTurnFp = null;
      this.manualStopUserQueryCount = 0;
      this.pendingPromptSendVerify = null;
      this.resetStallMonitor(true);
      this.stallRecoveryCount = 0;
      this.stallRecoveryBaselineFp = null;
      this.modelSwitchFailures = 0;
      this.consecutiveModelReverts = 0;
      this.modelUnavailableCooldownUntil = 0;
      this.lastUserInteractionAt = now;
      if (this.modelGuard && !this.modelGuard.manual) {
        this.modelGuard = null;
      }
      this.suppressInitialContinueUntil = 0;
      this.initialStaleTurnFp = null;
      this.missingChipContinue = null;
      this.consecutiveErrorCount = 0;
      this.errorBranchCount = 0;
      this.lastErrorRecoverAt = 0;
      this.lastErrorTurnFp = null;
      this.errorContinueFlow = null;
      this.errorBranchFlow = null;
      this.taskContinueCount = 0;
      this.stagnantCount = 0;
      this.bgNoStopSinceAt = 0;
      this.bgNoStopTurnFp = null;
      this.lastContinueFingerprint = null;
      this.lastContinueContentFingerprint = null;
      this.clickAttempts.clear();
      this.lastMutationAt = now;

      if (
        this.circuitBreaker.tripped &&
        (this.circuitBreaker.reasonCode === 'task_limit' ||
          this.circuitBreaker.reasonCode === 'stagnant_output')
      ) {
        this.clearBreaker('检测到新消息，自动重置单次任务继续计数');
      } else {
        this.addLog('💬 检测到用户发送新指令，本次继续计数已归零');
        this.emitState();
      }
    }

    onConversationChange(newUrl) {
      const prevUrl = this.lastUrl;
      const prevKey = this.conversationKey;
      const prevStallAlert = this.settings ? this.settings.stallAlertEnabled : true;
      this.resetStallMonitor(true);
      this.resetModelGuardState(false);
      this.modelSwitchFailures = 0;
      this.consecutiveModelReverts = 0;
      this.recentModelSwitchTimestamps = [];
      this.modelUnavailableCooldownUntil = 0;
      this.thinkingLevelCooldownUntil = 0;
      this.lastModelVerifiedAt = 0;
      this.lastThinkingLevelVerifiedAt = 0;
      this.modelMismatchActive = false;
      this.modelDeferredNarrow = false;
      this.lastModelSuccessTurnFp = null;
      this.manualStopBlocked = false;
      this.manualStopAt = 0;
      this.manualStopTurnFp = null;
      this.manualStopUserQueryCount = 0;
      this.stallRecoveryCount = 0;
      this.stallRecoveryBaselineFp = null;
      this.lastUrl = newUrl;
      this.isNonChatPage = isNonChatGeminiUrl(newUrl);
      const nextKey =
        typeof D.extractConversationKey === 'function' ? D.extractConversationKey(newUrl) : null;
      // Do NOT suppress continue when transitioning from fresh /app landing page into a brand-new /app/<id> chat
      const isFreshChatCreation = isFreshChatLandingUrl(prevUrl) && !this.isNonChatPage && !isFreshChatLandingUrl(newUrl);
      if (
        isFreshChatCreation &&
        prevKey === 'landing' &&
        nextKey &&
        nextKey !== 'landing' &&
        this.chatOverrides &&
        this.chatOverrides.landing
      ) {
        const inherited = Object.assign({}, this.chatOverrides.landing, { updatedAt: this.safeNow() });
        this.chatOverrides[nextKey] =
          typeof D.sanitizeChatOverride === 'function' ? D.sanitizeChatOverride(inherited) : inherited;
        delete this.chatOverrides.landing;
        this.conversationKey = nextKey;
        this.persistChatOverrides('landing');
      } else {
        this.conversationKey = nextKey;
      }

      this.recomputeEffectiveSettings();
      this.applyEffectiveSettingsSideEffects(prevStallAlert);

      this.suppressInitialContinueUntil =
        this.ignoreStaleInitialContinue && !isFreshChatCreation ? this.now() + 2000 : 0;
      this.initialStaleTurnFp = null;
      this.missingChipContinue = null;
      this.pendingPromptSendVerify = null;
      this.pendingHumanAction = null;
      this.consecutiveErrorCount = 0;
      this.errorBranchCount = 0;
      this.lastErrorRecoverAt = 0;
      this.nextErrorRecoverCooldownMs = 0;
      this.lastErrorTurnFp = null;
      this.errorContinueFlow = null;
      this.errorBranchFlow = null;
      this.handledFallbackTurnFps.clear();
      this.taskContinueCount = 0;
      this.stagnantCount = 0;
      this.bgNoStopSinceAt = 0;
      this.bgNoStopTurnFp = null;
      this.lastContinueFingerprint = null;
      this.lastContinueContentFingerprint = null;
      this.clickAttempts.clear();
      if (!isFreshChatCreation) {
        this.pageAllowCount = 0;
        this.pageContinueCount = 0;
        this.isGenerating = false;
        this.detectedModel = '';
        this.detectedThinkingLevel = '';
        this.lastThinkingLevelVerifiedAt = 0;
        this.logs = [];
        this.setStatus('hudStatusMonitoring');
      }

      const nextOverride = this.getCurrentChatOverride();
      if (nextOverride && nextOverride.emergencyStopped === true) {
        if (!this.circuitBreaker.tripped || this.circuitBreaker.reasonCode !== 'emergency_stop') {
          this.tripBreaker('emergency_stop', null, 'breakerReasonEmergency');
          this.addLog(this.tr('logChatEmergencyRestored'));
          this.emitState();
        } else {
          this.emitState();
        }
        return;
      }

      if (
        this.circuitBreaker.tripped &&
        this.circuitBreaker.reasonCode !== 'daily_limit'
      ) {
        this.clearBreaker(this.tr('logChatChangedClearBreaker'), { persist: false });
      } else {
        this.emitState();
      }
    }

    detectLoadingIndicator(searchRoots, turns, userQueries) {
      if (!this.doc) return false;
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      const queries = Array.isArray(userQueries) ? userQueries : [];
      const loadingNodes = queryAllFromRoots(roots, LOADING_COMBINED_SELECTOR, []);
      for (const n of loadingNodes) {
        if (!n || isIgnoredAncestor(n)) continue;
        if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
        if (queries.length > 0 && isBeforeLatestUserQuery(n, queries)) continue;
        if (isElementVisible(n, this.win, this.doc)) {
          return true;
        }
      }
      return false;
    }

    detectGenerating(searchRoots, turns, now, userQueries) {
      if (!this.doc) return false;
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      if (findStopButton(this.doc, this.win, roots, false)) {
        this.bgNoStopSinceAt = 0;
        this.bgNoStopTurnFp = null;
        return true;
      }
      if (!this.detectLoadingIndicator(roots, turns, userQueries)) {
        this.bgNoStopSinceAt = 0;
        this.bgNoStopTurnFp = null;
        return false;
      }
      // If Gemini is showing the "Cancel generating response?" confirmation modal while hiding the Stop button,
      // the active loading indicator is genuinely live — never bypass it as a lingering animation.
      if (findCancelGenerationDialog(this.doc, this.win, roots)) {
        this.bgNoStopSinceAt = 0;
        this.bgNoStopTurnFp = null;
        return true;
      }
      // Once the Stop button is gone, a lingering spinner / [aria-busy="true"] can remain in DOM
      // (paused leave-animations in background tabs OR stuck Angular loading attribute in foreground).
      // Wait a short grace period with unchanged output before safely unblocking, while protecting
      // genuinely active MCP connecting / tool / thinking states up to a 45s safety cap.
      if (typeof now === 'number') {
        const isBg = isBackgroundOrUnfocused(this.doc, this.win);
        const turnFp = computeResponseFingerprint(turns) || '';
        const hasConnecting = Boolean(this.detectConnectingStatus(roots, turns, userQueries));
        const hasToolOrThinking = hasActiveToolOrThinking(this.doc, this.win, roots, turns);
        const graceMs = isBg
          ? Math.max(2200, this.settings.idleSettleMs)
          : Math.max(2800, this.settings.idleSettleMs + 800);

        if (this.bgNoStopSinceAt === 0 || turnFp !== this.bgNoStopTurnFp) {
          this.bgNoStopSinceAt = now;
          this.bgNoStopTurnFp = turnFp;
          return true;
        }
        if (hasConnecting || hasToolOrThinking) {
          if (now - this.bgNoStopSinceAt >= 45000) {
            return false;
          }
          return true;
        }
        if (now - this.bgNoStopSinceAt >= graceMs) {
          return false;
        }
      }
      return true;
    }

    detectConnectingStatus(searchRoots, turns, userQueries) {
      if (!this.doc) return null;
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      const queries = Array.isArray(userQueries) ? userQueries : getUserQueries(this.doc, roots);
      const pendingQuery = hasPendingUserQueryAfterLatestTurn(turns, queries);
      const hasLiveStop = Boolean(findStopButton(this.doc, this.win, roots, false));
      const nodes = queryAllFromRoots(roots, CONNECTING_STATUS_COMBINED_SELECTOR, []);
      for (const n of nodes) {
        if (isIgnoredAncestor(n) || !isElementVisible(n, this.win, this.doc)) continue;
        if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
        if (queries.length > 0 && isBeforeLatestUserQuery(n, queries)) continue;
        const txt = (n.innerText || n.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 140) continue;
        if (!D.containsKeyword(txt, CONNECTING_KEYWORDS)) continue;
        // Completed tool/expansion panels inside a finished turn (no Stop button & no pending query)
        // must NOT freeze Auto-Continue unless the node itself is an explicit live status/progress element
        // or still hosts an active spinner/progressbar.
        if (!hasLiveStop && !pendingQuery) {
          const role = (n.getAttribute && (n.getAttribute('role') || '').toLowerCase()) || '';
          const ariaBusy = n.getAttribute && n.getAttribute('aria-busy') === 'true';
          const cls =
            typeof n.className === 'string'
              ? n.className
              : (n.getAttribute && n.getAttribute('class')) || '';
          const isExplicitLiveStatus =
            role === 'status' ||
            role === 'progressbar' ||
            ariaBusy ||
            /\b(connecting|loading-text|mcp-status|tool-execution|thinking-indicator)\b/i.test(cls);
          if (!isExplicitLiveStatus) {
            let hasLiveSpinner = false;
            try {
              if (
                typeof n.querySelector === 'function' &&
                n.querySelector('[aria-busy="true"], mat-progress-spinner, mat-progress-bar, [role="progressbar"], .streaming-indicator')
              ) {
                hasLiveSpinner = true;
              }
            } catch (_) {}
            if (!hasLiveSpinner) continue;
          }
        }
        return txt;
      }
      // Fallback 1: when Gemini is actively generating/waiting, scan short visible labels inside the latest turn
      // so MCP tool connection cards (e.g. "正在连接 Desktop Commander...") are caught even without role="status"
      if (this.isGenerating && Array.isArray(turns) && turns.length > 0) {
        const latestTurn = turns[turns.length - 1];
        if (latestTurn && typeof latestTurn.querySelectorAll === 'function') {
          const turnRoots = collectSearchRoots(latestTurn, []);
          const candidates = queryAllFromRoots(turnRoots, 'span,div,button,mat-expansion-panel-header', []);
          let best = null;
          for (const el of candidates) {
            if (!el || isIgnoredAncestor(el) || !isElementVisible(el, this.win, this.doc)) continue;
            const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!txt || txt.length > 100) continue;
            if (D.containsKeyword(txt, CONNECTING_KEYWORDS)) {
              if (!best || txt.length < best.length) {
                best = txt;
              }
            }
          }
          if (best) return best;
        }
      }
      // Fallback 2: when a user query has been submitted and no new <model-response> exists yet,
      // catch pending MCP status rows like "... Connecting to Desktop Commander" rendered below the query.
      if (queries.length > 0 && hasPendingUserQueryAfterLatestTurn(turns, queries)) {
        const latestQuery = queries[queries.length - 1];
        const pendingNodes = queryAllFromRoots(roots, 'span,div,p', []);
        let best = null;
        for (let i = pendingNodes.length - 1; i >= 0; i--) {
          const el = pendingNodes[i];
          if (!el || isIgnoredAncestor(el) || !isElementVisible(el, this.win, this.doc)) continue;
          if (!isNodeBefore(latestQuery, el)) continue;
          const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || txt.length > 100) continue;
          if (D.containsKeyword(txt, CONNECTING_KEYWORDS)) {
            if (!best || txt.length < best.length) {
              best = txt;
            }
          }
        }
        if (best) return best;
      }
      return null;
    }

    cleanConnectingDisplayLabel(connectingText) {
      if (typeof connectingText !== 'string' || !connectingText.trim()) return '';
      const cleaned = connectingText
        .replace(/\(\s*\d+\s*[s秒]?\s*\)/gi, '')
        .replace(/[.。…]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned) return '';
      return cleaned.length > 34 ? `${cleaned.slice(0, 33)}…` : cleaned;
    }

    computeStallProgressFingerprint(turns, connectingText) {
      let turnFp = '';
      if (turns && turns.length > 0) {
        const latest = turns[turns.length - 1];
        let text = D.normalizeText(latest.innerText || latest.textContent || '');
        let rawContent = D.normalizeText(latest.textContent || '');
        if (connectingText) {
          const normConn = D.normalizeText(connectingText);
          if (normConn) {
            if (text.includes(normConn)) text = text.split(normConn).join('');
            if (rawContent.includes(normConn)) rawContent = rawContent.split(normConn).join('');
          }
        }
        text = text.replace(/\s+/g, ' ').trim();
        rawContent = rawContent.replace(/\s+/g, ' ').trim();
        // Include raw textContent length (e.g. collapsed Gemini 4 thinking panels) so deep thinking progress
        // resets the stall clock and never falsely triggers stall auto-stop mid-answer.
        const hiddenDiffLen = rawContent.length > text.length ? rawContent.length : 0;
        turnFp =
          text || hiddenDiffLen > 0
            ? `${turns.length}|${text.length}|${hiddenDiffLen}|${text.slice(-300)}`
            : `${turns.length}|0|0|`;
      }
      // Strip volatile digits / animated ellipsis from status indicators (e.g. "Connecting (12s)...")
      const stableStatus = connectingText
        ? D.normalizeText(connectingText)
            .replace(/\d+/g, '#')
            .replace(/[.。…]+/g, '')
            .trim()
            .slice(0, 100)
        : '';
      return `${turnFp}|a:${this.stats.allowCount}|c:${this.stats.continueCount}|s:${stableStatus}`;
    }

    updateStallMonitor(now, turns, isWaiting, connectingText) {
      if (!this.settings.enabled) {
        this.resetStallMonitor(true);
        return { stalled: false, elapsedMs: 0, fp: null };
      }

      // While a multi-step stall auto-recovery (stop -> fill -> send) is in progress,
      // let stepStallRecovery own the transition instead of resetting mid-flight.
      if (this.stallRecovery) {
        return { stalled: false, elapsedMs: this.stallElapsedMs, fp: this.stallFingerprint, recovering: true };
      }

      const curTurnFp = computeResponseFingerprint(turns);
      if (this.stallRecoveryBaselineFp && curTurnFp && curTurnFp !== this.stallRecoveryBaselineFp) {
        this.stallRecoveryCount = 0;
        this.stallRecoveryBaselineFp = null;
      }

      if (!isWaiting) {
        this.resetStallMonitor(true, this.tr('logStallRecovered'));
        return { stalled: false, elapsedMs: 0, fp: null };
      }

      this.stallConnectingLabel = this.cleanConnectingDisplayLabel(connectingText);
      const fp = this.computeStallProgressFingerprint(turns, connectingText);
      if (this.stallStartAt === 0 || fp !== this.stallFingerprint) {
        this.stallStartAt = now;
        this.stallElapsedMs = 0;
        this.stallFingerprint = fp;
        this.stallRecoveryBlockedFp = null;
        if (this.stallAlertActive) {
          this.stallAlertActive = false;
          if (this.statusKey === 'hudStatusStallMinutes' || (this.lastStatusText && this.lastStatusText.startsWith('⚠️'))) {
            this.setStatus('hudStatusMonitoring');
          }
          this.addLog(this.tr('logStallProgress'));
          if (this.onStallResolved) this.onStallResolved();
        }
        return { stalled: false, elapsedMs: 0, fp };
      }

      const elapsedMs = Math.max(0, now - this.stallStartAt);
      this.stallElapsedMs = elapsedMs;
      return { stalled: true, elapsedMs, fp };
    }

    maybeTriggerStallAlert(now, stallInfo) {
      if (!this.settings.enabled || !this.settings.stallAlertEnabled) return false;
      if (!stallInfo || !stallInfo.stalled) return false;
      const thresholdMs = Math.max(1, this.settings.stallAlertMinutes) * 60 * 1000;
      if (!this.stallAlertActive && stallInfo.elapsedMs >= thresholdMs) {
        this.stallAlertActive = true;
        const mins = Math.max(1, Math.floor(stallInfo.elapsedMs / 60000));
        this.setStatus('hudStatusStallMinutes', { mins });
        this.addLog(this.tr('logStallTriggered', { mins }));
        if (this.onStallAlert) {
          this.onStallAlert({
            minutes: mins,
            elapsedMs: stallInfo.elapsedMs,
            url: this.lastUrl
          });
        }
        this.emitState();
        return true;
      }
      return false;
    }

    stepStallRecovery(now, turns, searchRoots, stallInfo) {
      const isManualActive = Boolean(this.stallRecovery && this.stallRecovery.manual);
      if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'emergency_stop') {
        this.stallRecovery = null;
        return null;
      }
      if (!isManualActive && (!this.settings.enabled || !this.settings.stallAutoRecoverEnabled || this.circuitBreaker.tripped)) {
        this.stallRecovery = null;
        return null;
      }

      const abortRecovery = (logKey, logVars) => {
        const failedFp = (this.stallRecovery && this.stallRecovery.stallFp) || (stallInfo && stallInfo.fp) || null;
        this.stallRecovery = null;
        this.stallRecoveryBlockedFp = failedFp;
        if (logKey) {
          this.setStatus(logKey, logVars);
          this.addLog(this.tr(logKey, logVars));
        } else {
          this.setStatus('hudStatusMonitoring');
        }
        this.emitState();
        return null;
      };

      const executeFillPhase = (sr) => {
        // Never type or send behind an open cancel-generation confirmation dialog
        if (findCancelGenerationDialog(this.doc, this.win, searchRoots)) {
          sr.phase = 'stopping';
          return this.stepStallRecovery(now, turns, searchRoots, stallInfo);
        }
        if (
          !sr.manual &&
          sr.typedChars === 0 &&
          this.settings.modelLockEnabled &&
          this.settings.preferredModel
        ) {
          const modelRes = this.stepModelGuard(now, turns, searchRoots);
          if (modelRes) {
            return modelRes;
          }
        }

        const inputEl = findPromptInput(this.doc, this.win, searchRoots);
        if (!inputEl) {
          if (now - sr.phaseAt < 4000) {
            this.emitState();
            return { action: 'wait', reason: 'stall_recover_awaiting_input', retryInMs: 600 };
          }
          return abortRecovery('logStallRecoverFailed');
        }

        const existingText = readPromptInputText(inputEl);
        const normPrompt = D.normalizeText(sr.promptText);
        const normExisting = D.normalizeText(existingText);
        const isOurPartialOrFull =
          !normExisting || normExisting === normPrompt || normPrompt.startsWith(normExisting);
        if (!isOurPartialOrFull) {
          return abortRecovery('logStallRecoverDraftSkip', { prompt: sr.promptText });
        }

        sr.inputEl = inputEl;

        // Human-paced natural character-by-character typing (avoids instant 0ms clipboard dump)
        if (this.settings.humanPacingEnabled && sr.promptText.length > 1 && normExisting !== normPrompt) {
          const curLen = typeof sr.typedChars === 'number' && sr.typedChars > 0 ? sr.typedChars : 0;
          const stepSize = sr.promptText.length <= 8 ? 1 : Math.ceil(sr.promptText.length / 6);
          const nextCount = Math.min(sr.promptText.length, curLen + stepSize);
          const partialText = sr.promptText.slice(0, nextCount);
          this.fillInputFn(inputEl, partialText, this.doc, this.win);
          sr.typedChars = nextCount;
          sr.phaseAt = now;

          if (nextCount < sr.promptText.length) {
            sr.phase = 'typing';
            sr.nextCharDelayMs = this.pickRandomDelay(140, 280);
            this.setStatus('hudStatusStallTyping', { prompt: sr.promptText });
            this.emitState();
            return {
              action: 'stall_recover_type',
              typed: partialText,
              prompt: sr.promptText,
              element: inputEl,
              retryInMs: sr.nextCharDelayMs
            };
          }
        } else if (normExisting !== normPrompt) {
          this.fillInputFn(inputEl, sr.promptText, this.doc, this.win);
          sr.typedChars = sr.promptText.length;
        }
        if (isBackgroundOrUnfocused(this.doc, this.win) && sr.typedChars >= sr.promptText.length) {
          this.triggerMainWorldFillPrompt(inputEl, sr.promptText, false);
        }

        const sendSettleMs = this.computeRecoverySendSettleMs(Boolean(sr.manual));
        sr.phase = 'sending';
        sr.phaseAt = now;
        sr.sendSettleMs = sendSettleMs;
        sr.fillAttempts += 1;
        this.setStatus(
          this.settings.humanPacingEnabled ? 'hudStatusStallPacing' : 'hudStatusStallSending',
          { prompt: sr.promptText }
        );
        this.emitState();
        return {
          action: 'stall_recover_fill',
          prompt: sr.promptText,
          element: inputEl,
          retryInMs: sendSettleMs + 100
        };
      };

      // 1. Continue an in-progress recovery state machine
      if (this.stallRecovery) {
        const sr = this.stallRecovery;

        if (sr.phase === 'stopping') {
          // Handle Gemini's "Cancel generating response?" confirmation modal (e.g. "要取消生成回答吗？" -> "是，取消")
          // Gemini may hide the Stop button while this modal is still open, so check it BEFORE findStopButton!
          const cancelDialog = findCancelGenerationDialog(this.doc, this.win, searchRoots);
          const computeStopGiveupMs = () => {
            if (sr.dialogFirstSeenAt && sr.dialogFirstSeenAt - sr.startedAt >= 2000) {
              return Math.min(STALL_STOP_GIVEUP_MS + 4000, sr.dialogFirstSeenAt - sr.startedAt + STALL_STOP_GIVEUP_MS);
            }
            return STALL_STOP_GIVEUP_MS;
          };
          if (cancelDialog) {
            if (!sr.dialogFirstSeenAt) {
              sr.dialogFirstSeenAt = now;
            }
            const stopGiveupMs = computeStopGiveupMs();
            if (now - sr.startedAt >= stopGiveupMs) {
              return abortRecovery('logStallRecoverFailed');
            }
            const confirmBtn = cancelDialog.confirmBtn;
            if (!confirmBtn || cancelDialog.confirmDisabled) {
              this.emitState();
              return {
                action: 'wait',
                reason: 'stall_recover_confirm_wait',
                retryInMs: 400
              };
            }
            const confirmAttempts = sr.confirmAttempts || 0;
            const sinceConfirm = sr.lastConfirmAt ? now - sr.lastConfirmAt : Infinity;
            if (confirmAttempts === 0) {
              sr.confirmAttempts = 1;
              sr.lastConfirmAt = now;
              sr.phaseAt = now;
              this.clickFn(confirmBtn, this.win, 1, this.randomFn);
              if (isBackgroundOrUnfocused(this.doc, this.win)) {
                this.triggerMainWorldClick(
                  confirmBtn,
                  1,
                  'stop_confirm',
                  cancelDialog.confirmLabel || 'Yes, cancel'
                );
              }
              this.addLog(
                this.tr('logStallRecoverConfirmCancel', { label: cancelDialog.confirmLabel || 'Yes, cancel' })
              );
              this.emitState();
              return {
                action: 'stall_recover_confirm_cancel',
                manual: Boolean(sr.manual),
                label: cancelDialog.confirmLabel,
                attempt: 1,
                element: confirmBtn,
                retryInMs: 600
              };
            }
            if (sinceConfirm < STALL_CONFIRM_RETRY_MS) {
              this.emitState();
              return {
                action: 'wait',
                reason: 'stall_recover_confirm_closing',
                retryInMs: Math.max(250, Math.min(800, STALL_CONFIRM_RETRY_MS - sinceConfirm))
              };
            }
            if (confirmAttempts < 3) {
              sr.confirmAttempts = confirmAttempts + 1;
              sr.lastConfirmAt = now;
              sr.phaseAt = now;
              this.clickFn(confirmBtn, this.win, sr.confirmAttempts, this.randomFn);
              // On retry attempts (>= 2), escalate to MAIN world even in foreground so Angular Material dialogs respond reliably
              if (isBackgroundOrUnfocused(this.doc, this.win) || sr.confirmAttempts >= 2) {
                this.triggerMainWorldClick(
                  confirmBtn,
                  sr.confirmAttempts,
                  'stop_confirm',
                  cancelDialog.confirmLabel || 'Yes, cancel'
                );
              }
              this.emitState();
              return {
                action: 'stall_recover_confirm_cancel_retry',
                manual: Boolean(sr.manual),
                label: cancelDialog.confirmLabel,
                attempt: sr.confirmAttempts,
                element: confirmBtn,
                retryInMs: 800
              };
            }
            this.emitState();
            return {
              action: 'wait',
              reason: 'stall_recover_confirm_closing',
              retryInMs: Math.max(250, Math.min(800, stopGiveupMs - (now - sr.startedAt)))
            };
          }

          const stopGiveupMs = computeStopGiveupMs();
          const stopBtn = findStopButton(this.doc, this.win, searchRoots);
          if (stopBtn) {
            const elapsed = now - sr.phaseAt;
            if (elapsed < STALL_STOP_RETRY_MS) {
              this.emitState();
              return {
                action: 'wait',
                reason: 'stall_recover_stopping',
                retryInMs: Math.max(250, Math.min(1000, STALL_STOP_RETRY_MS - elapsed))
              };
            }
            if (sr.stopAttempts < 2) {
              sr.stopAttempts += 1;
              sr.phaseAt = now;
              this.clickFn(stopBtn, this.win, sr.stopAttempts, this.randomFn);
              if (isBackgroundOrUnfocused(this.doc, this.win)) {
                this.triggerMainWorldClick(stopBtn, sr.stopAttempts, 'stop', 'Stop');
              }
              this.emitState();
              return {
                action: 'stall_recover_stop_retry',
                attempt: sr.stopAttempts,
                element: stopBtn,
                retryInMs: 1200
              };
            }
            if (now - sr.startedAt < stopGiveupMs) {
              this.emitState();
              return { action: 'wait', reason: 'stall_recover_stopping', retryInMs: 800 };
            }
            return abortRecovery('logStallRecoverFailed');
          }

          // After confirming a cancel dialog, also wait until active streaming/spinner finishes stopping
          if (sr.confirmAttempts > 0 && this.isGenerating) {
            if (now - sr.startedAt < stopGiveupMs) {
              sr.phaseAt = now;
              this.emitState();
              return { action: 'wait', reason: 'stall_recover_stopping', retryInMs: 400 };
            }
            return abortRecovery('logStallRecoverFailed');
          }

          // Stop button is gone; wait a natural randomized cooldown so backend aborts cleanly before typing
          const targetStopSettleMs =
            typeof sr.stopSettleMs === 'number' && sr.stopSettleMs > 0
              ? sr.stopSettleMs
              : this.computeRecoveryStopSettleMs(Boolean(sr.manual));
          sr.stopSettleMs = targetStopSettleMs;
          const sinceStop = now - sr.phaseAt;
          if (sinceStop < targetStopSettleMs) {
            this.emitState();
            return {
              action: 'wait',
              reason: 'stall_recover_settling',
              retryInMs: Math.max(200, targetStopSettleMs - sinceStop)
            };
          }

          sr.phase = 'filling';
          sr.phaseAt = now;
          return executeFillPhase(sr);
        }

        if (sr.phase === 'filling') {
          return executeFillPhase(sr);
        }

        if (sr.phase === 'typing') {
          const waitCharMs = typeof sr.nextCharDelayMs === 'number' ? sr.nextCharDelayMs : 180;
          const sinceChar = now - sr.phaseAt;
          if (sinceChar < waitCharMs) {
            this.emitState();
            return {
              action: 'wait',
              reason: 'stall_recover_typing',
              retryInMs: Math.max(100, waitCharMs - sinceChar)
            };
          }
          return executeFillPhase(sr);
        }

        if (sr.phase === 'sending') {
          if (findCancelGenerationDialog(this.doc, this.win, searchRoots)) {
            sr.phase = 'stopping';
            return this.stepStallRecovery(now, turns, searchRoots, stallInfo);
          }
          const targetSendSettleMs =
            typeof sr.sendSettleMs === 'number' && sr.sendSettleMs > 0
              ? sr.sendSettleMs
              : this.computeRecoverySendSettleMs(Boolean(sr.manual));
          const sinceFill = now - sr.phaseAt;
          if (sinceFill < targetSendSettleMs) {
            this.emitState();
            return {
              action: 'wait',
              reason: 'stall_recover_send_settle',
              retryInMs: Math.max(150, targetSendSettleMs - sinceFill)
            };
          }

          const inputEl =
            sr.inputEl && sr.inputEl.isConnected
              ? sr.inputEl
              : findPromptInput(this.doc, this.win, searchRoots);

          if (inputEl) {
            const curText = readPromptInputText(inputEl);
            if (!curText && sr.fillAttempts < 2) {
              sr.fillAttempts += 1;
              sr.phaseAt = now;
              this.fillInputFn(inputEl, sr.promptText, this.doc, this.win);
              this.emitState();
              return {
                action: 'stall_recover_fill',
                prompt: sr.promptText,
                element: inputEl,
                retryInMs: targetSendSettleMs + 100
              };
            }
          }

          const sendBtn = findSendButton(this.doc, this.win, searchRoots);
          let method = null;
          let targetEl = null;
          const fallbackDeadlineMs = targetSendSettleMs + STALL_SEND_FALLBACK_MS;

          if (sendBtn) {
            this.clickFn(sendBtn, this.win, 1, this.randomFn);
            if (!inputEl || readPromptInputText(inputEl).length > 0) {
              this.triggerMainWorldClick(sendBtn, 2, 'send', 'Send');
            }
            method = 'button';
            targetEl = sendBtn;
          } else if (sinceFill < fallbackDeadlineMs) {
            if (inputEl && !sr.bgFillRetried) {
              sr.bgFillRetried = true;
              this.triggerMainWorldFillPrompt(inputEl, sr.promptText, false);
            }
            this.emitState();
            return {
              action: 'wait',
              reason: 'stall_recover_awaiting_send',
              retryInMs: Math.max(200, Math.min(500, fallbackDeadlineMs - sinceFill))
            };
          } else if (inputEl) {
            dispatchEnterKey(inputEl, this.win);
            if (isBackgroundOrUnfocused(this.doc, this.win) || readPromptInputText(inputEl).length > 0) {
              this.triggerMainWorldFillPrompt(inputEl, sr.promptText, true);
            }
            method = 'enter';
            targetEl = inputEl;
          } else {
            return abortRecovery('logStallRecoverFailed');
          }

          const promptText = sr.promptText;
          const baselineFp = sr.baselineFp;
          const hadStopButton = sr.hadStopButton;
          const wasManual = Boolean(sr.manual);
          const stallQueries = getUserQueries(this.doc, searchRoots);
          if (!wasManual) {
            this.stallRecoveryCount += 1;
            this.stallRecoveryBaselineFp = baselineFp;
          }
          this.recordAutomatedAction(now);
          this.stallRecovery = null;
          this.stallStartAt = 0;
          this.stallElapsedMs = 0;
          this.stallConnectingLabel = '';
          this.stallFingerprint = null;
          this.stallRecoveryBlockedFp = null;
          this.lastMutationAt = now;
          const textRemainsAfterStallSend = Boolean(inputEl && readPromptInputText(inputEl).length > 0);
          if (textRemainsAfterStallSend) {
            this.pendingPromptSendVerify = {
              promptText,
              inputEl,
              sentAt: now,
              attempts: 0,
              prevQueryCount: stallQueries.length,
              fp: computeResponseFingerprint(turns),
              source: 'stall_recover'
            };
          } else {
            this.pendingPromptSendVerify = null;
          }

          if (this.stallAlertActive) {
            this.stallAlertActive = false;
            if (this.onStallResolved) this.onStallResolved();
          }

          if (wasManual) {
            this.setStatus('logForceRecoverSent', { prompt: promptText });
            this.addLog(this.tr('logForceRecoverSent', { prompt: promptText }));
          } else {
            this.setStatus('hudStatusStallRecovered', {
              prompt: promptText,
              count: this.stallRecoveryCount,
              max: this.settings.maxStallRecoveriesPerTask
            });
            this.addLog(
              this.tr('logStallRecoverSent', {
                prompt: promptText,
                count: this.stallRecoveryCount,
                max: this.settings.maxStallRecoveriesPerTask
              })
            );
          }
          this.emitToast(
            this.tr('hudToastStallRecoverTitle'),
            this.tr('hudToastStallRecoverDetail', { prompt: promptText }),
            'info',
            4000
          );
          this.emitState();
          return {
            action: 'stall_recover_sent',
            manual: wasManual,
            prompt: promptText,
            method,
            hadStopButton,
            element: targetEl,
            recoveryCount: this.stallRecoveryCount,
            maxRecoveries: this.settings.maxStallRecoveriesPerTask
          };
        }

        this.stallRecovery = null;
        return null;
      }

      // 2. Check if a new stall auto-recovery should start
      if (!stallInfo || !stallInfo.stalled) return null;
      if (this.stallRecoveryBlockedFp && this.stallRecoveryBlockedFp === stallInfo.fp) return null;

      const recoverThresholdMs = Math.max(1, this.settings.stallAutoRecoverMinutes) * 60 * 1000;
      if (stallInfo.elapsedMs < recoverThresholdMs) return null;

      // Safety check: never auto-recover into a quota/rate-limit error
      const quotaHit = this.detectQuotaOrError(turns, searchRoots);
      if (quotaHit) {
        this.tripBreaker('quota_error', null, 'breakerReasonQuotaError', { kw: quotaHit });
        return { action: 'tripped', reason: 'quota_error', keyword: quotaHit };
      }

      // Safety cap: stop looping after maxStallRecoveriesPerTask consecutive recoveries without progress
      if (this.stallRecoveryCount >= this.settings.maxStallRecoveriesPerTask) {
        this.stallRecoveryBlockedFp = stallInfo.fp;
        this.addLog(
          this.tr('logStallRecoverLimit', {
            count: this.stallRecoveryCount,
            max: this.settings.maxStallRecoveriesPerTask
          })
        );
        this.emitState();
        return null;
      }

      const stopBtn = findStopButton(this.doc, this.win, searchRoots);
      const cancelDialog = findCancelGenerationDialog(this.doc, this.win, searchRoots);
      const inputEl = findPromptInput(this.doc, this.win, searchRoots);
      if (!stopBtn && !cancelDialog && !inputEl) {
        // Page lacks Stop button, cancel confirmation dialog, and prompt input; fall back cleanly to desktop alert if enabled
        return null;
      }

      const promptText = this.settings.stallAutoRecoverPrompt || D.DEFAULT_SETTINGS.stallAutoRecoverPrompt;
      const mins = Math.max(1, Math.floor(stallInfo.elapsedMs / 60000));
      const baselineFp = computeResponseFingerprint(turns);

      if (stopBtn || cancelDialog) {
        const stopSettleMs = this.computeRecoveryStopSettleMs(false);
        if (stopBtn && !cancelDialog) {
          this.clickFn(stopBtn, this.win, 1, this.randomFn);
          if (isBackgroundOrUnfocused(this.doc, this.win)) {
            this.triggerMainWorldClick(stopBtn, 1, 'stop', 'Stop');
          }
        }
        this.stallRecovery = {
          phase: 'stopping',
          startedAt: now,
          phaseAt: now,
          stopSettleMs,
          stopAttempts: stopBtn && !cancelDialog ? 1 : 0,
          confirmAttempts: 0,
          lastConfirmAt: 0,
          fillAttempts: 0,
          sendAttempts: 0,
          typedChars: 0,
          minutes: mins,
          promptText,
          baselineFp,
          hadStopButton: Boolean(stopBtn || cancelDialog),
          stallFp: stallInfo.fp,
          inputEl: null
        };
        this.setStatus('hudStatusStallStopping', { mins });
        this.addLog(this.tr('logStallRecoverStop', { mins, prompt: promptText }));
        if (cancelDialog) {
          return this.stepStallRecovery(now, turns, searchRoots, stallInfo);
        }
        this.emitState();
        return {
          action: 'stall_recover_stop',
          minutes: mins,
          prompt: promptText,
          element: stopBtn,
          retryInMs: Math.min(1200, stopSettleMs)
        };
      }

      // No stop button present (e.g. stuck connecting indicator with unlocked input) -> fill & send directly
      this.stallRecovery = {
        phase: 'filling',
        startedAt: now,
        phaseAt: now,
        stopAttempts: 0,
        fillAttempts: 0,
        sendAttempts: 0,
        typedChars: 0,
        minutes: mins,
        promptText,
        baselineFp,
        hadStopButton: false,
        stallFp: stallInfo.fp,
        inputEl: null
      };
      this.addLog(this.tr('logStallRecoverDirect', { mins, prompt: promptText }));
      return executeFillPhase(this.stallRecovery);
    }

    /**
     * User-triggered immediate cancel & send continue (bypasses the 5-min wait threshold).
     */
    forceStallRecovery() {
      if (!this.doc) return { action: 'noop', reason: 'no_doc' };
      const currentHref = this.win && this.win.location ? this.win.location.href : this.lastUrl;
      if (isNonChatGeminiUrl(currentHref || this.lastUrl)) {
        return { action: 'noop', reason: 'non_chat_page' };
      }
      if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'emergency_stop') {
        return { action: 'blocked', reason: 'emergency_stop' };
      }

      const now = this.now();
      const searchRoots = collectSearchRoots(this.doc.body || this.doc, []);
      const turns = getAssistantTurns(this.doc, searchRoots);
      this.isGenerating = this.detectGenerating(searchRoots, turns, now);

      // If a recovery is already mid-flight, promote to manual and advance immediately
      if (this.stallRecovery) {
        this.stallRecovery.manual = true;
        return this.stepStallRecovery(now, turns, searchRoots, { stalled: false, elapsedMs: this.stallElapsedMs, fp: this.stallFingerprint });
      }

      const stopBtn = findStopButton(this.doc, this.win, searchRoots);
      const cancelDialog = findCancelGenerationDialog(this.doc, this.win, searchRoots);
      const inputEl = findPromptInput(this.doc, this.win, searchRoots);
      if (!stopBtn && !cancelDialog && !inputEl) {
        this.addLog(this.tr('logForceRecoverNoTarget'));
        this.emitState();
        return { action: 'noop', reason: 'force_recover_no_target' };
      }

      const promptText = this.settings.stallAutoRecoverPrompt || D.DEFAULT_SETTINGS.stallAutoRecoverPrompt;
      const baselineFp = computeResponseFingerprint(turns);
      this.stallRecoveryBlockedFp = null;

      if (stopBtn || cancelDialog) {
        const stopSettleMs = this.computeRecoveryStopSettleMs(true);
        if (stopBtn && !cancelDialog) {
          this.clickFn(stopBtn, this.win, 1, this.randomFn);
          if (isBackgroundOrUnfocused(this.doc, this.win)) {
            this.triggerMainWorldClick(stopBtn, 1, 'stop', 'Stop');
          }
        }
        this.stallRecovery = {
          phase: 'stopping',
          manual: true,
          startedAt: now,
          phaseAt: now,
          stopSettleMs,
          stopAttempts: stopBtn && !cancelDialog ? 1 : 0,
          confirmAttempts: 0,
          lastConfirmAt: 0,
          fillAttempts: 0,
          sendAttempts: 0,
          typedChars: 0,
          minutes: Math.floor((this.stallElapsedMs || 0) / 60000),
          promptText,
          baselineFp,
          hadStopButton: Boolean(stopBtn || cancelDialog),
          stallFp: this.stallFingerprint,
          inputEl: null
        };
        this.setStatus('hudStatusForceStopping', { prompt: promptText });
        this.addLog(this.tr('logForceRecoverStop', { prompt: promptText }));
        if (cancelDialog) {
          return this.stepStallRecovery(now, turns, searchRoots, { stalled: false, elapsedMs: this.stallElapsedMs, fp: this.stallFingerprint });
        }
        this.emitState();
        return {
          action: 'stall_recover_stop',
          manual: true,
          prompt: promptText,
          element: stopBtn,
          retryInMs: Math.min(1200, stopSettleMs)
        };
      }

      this.stallRecovery = {
        phase: 'filling',
        manual: true,
        startedAt: now,
        phaseAt: now,
        stopAttempts: 0,
        fillAttempts: 0,
        sendAttempts: 0,
        typedChars: 0,
        minutes: Math.floor((this.stallElapsedMs || 0) / 60000),
        promptText,
        baselineFp,
        hadStopButton: false,
        stallFp: this.stallFingerprint,
        inputEl: null
      };
      this.addLog(this.tr('logForceRecoverDirect', { prompt: promptText }));
      return this.stepStallRecovery(now, turns, searchRoots, { stalled: false, elapsedMs: this.stallElapsedMs, fp: this.stallFingerprint });
    }

    resetModelGuardState(keepDetected) {
      this.modelGuard = null;
      this.thinkingLevelCooldownUntil = 0;
      if (!keepDetected) {
        this.detectedModel = '';
        this.lastModelVerifiedAt = 0;
        this.lastThinkingLevelVerifiedAt = 0;
      }
    }

    /**
     * Records active user interaction on the Gemini page (clicking screen, focusing composer, typing)
     * so automatic model switching never steals focus or pops open menus while the user is writing.
     */
    recordUserInteraction(opts) {
      const now = this.safeNow();
      this.lastUserInteractionAt = now;
      if (opts && opts.abortAutoModelSwitch && this.modelGuard && !this.modelGuard.manual) {
        this.modelGuard = null;
        if (this.statusKey === 'hudStatusModelSwitching' || this.statusKey === 'hudStatusModelChecking' || this.statusKey === 'hudStatusThinkingSwitching') {
          this.setStatus('hudStatusMonitoring');
        }
        this.emitState();
      }
    }

    /**
     * Records a window / visualViewport resize event so responsive hiding or layout reflow
     * never causes false model_unavailable failures or interrupts in-flight switches with errors.
     */
    recordViewportResize() {
      const now = this.safeNow();
      this.lastViewportResizeAt = now;
      if (this.modelGuard && !this.modelGuard.manual) {
        const searchRoots = this.doc ? collectSearchRoots(this.doc.body || this.doc, []) : [];
        const switcher = this.doc
          ? findModelSwitcherButton(this.doc, this.win, searchRoots, this.settings.preferredModel)
          : null;
        const openMenu = this.doc
          ? findOpenModelMenu(
              this.doc,
              this.win,
              searchRoots,
              switcher ? switcher.el : (this.modelGuard.triggerEl || null),
              this.modelGuard.targetModel
            )
          : null;
        if (
          !switcher ||
          (!openMenu && (this.modelGuard.phase === 'selecting' || this.modelGuard.phase === 'selecting_thinking')) ||
          (this.modelGuard.phase === 'verifying' && !openMenu && !switcher)
        ) {
          this.modelGuard = null;
          this.modelSwitchFailures = 0;
          this.modelUnavailableCooldownUntil = 0;
          if (!switcher) {
            this.modelDeferredNarrow = true;
          }
          if (
            this.statusKey === 'hudStatusModelSwitching' ||
            this.statusKey === 'hudStatusModelChecking' ||
            this.statusKey === 'hudStatusThinkingSwitching'
          ) {
            this.setStatus(this.modelDeferredNarrow ? 'hudStatusModelDeferredNarrow' : 'hudStatusMonitoring');
          }
          this.emitState();
        }
      }
    }

    isViewportNarrowOrResizing(now) {
      const ts = typeof now === 'number' && Number.isFinite(now) ? now : this.safeNow();
      if (isViewportNarrow(this.win, this.doc)) return true;
      if (this.lastViewportResizeAt > 0 && ts - this.lastViewportResizeAt < VIEWPORT_RESIZE_GRACE_MS) {
        return true;
      }
      return false;
    }

    isModelSwitcherHiddenByResponsiveLayout(now, searchRoots) {
      if (this.isViewportNarrowOrResizing(now)) return true;
      if (hasHiddenModelSwitcherInDom(this.doc, this.win, searchRoots)) return true;
      return false;
    }

    /**
     * Automatically records a model manually chosen by the user in Gemini's native UI
     * so Model Lock remembers it and switches back if Gemini later changes to another model.
     */
    recordUserSelectedModel(modelName) {
      const rawClean = D.sanitizeModelName(modelName, '');
      if (!rawClean || isGarbledModelText(rawClean)) return false;
      if (typeof D.isThinkingLevelOnlyLabel === 'function' && D.isThinkingLevelOnlyLabel(rawClean)) return false;
      if (typeof D.isNonModelDescriptionText === 'function' && D.isNonModelDescriptionText(rawClean)) return false;
      const clean =
        typeof D.canonicalizeModelName === 'function'
          ? D.canonicalizeModelName(rawClean) || rawClean
          : rawClean;
      if (typeof D.isNonModelDescriptionText === 'function' && D.isNonModelDescriptionText(clean)) return false;
      if (typeof D.isRecognizedModelName === 'function' && !D.isRecognizedModelName(clean)) return false;

      const now = this.safeNow();
      const prevTarget = D.sanitizeModelName(this.settings.preferredModel, '');
      this.detectedModel = clean;
      this.modelGuard = null;
      this.modelSwitchFailures = 0;
      this.consecutiveModelReverts = 0;
      this.recentModelSwitchTimestamps = [];
      this.modelUnavailableCooldownUntil = 0;
      this.thinkingLevelCooldownUntil = 0;
      this.modelMismatchActive = false;
      this.modelDeferredNarrow = false;
      this.lastModelSwitchAt = now;
      this.lastModelVerifiedAt = now;

      if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'model_unavailable') {
        this.clearBreaker();
      }

      const changedModel = !prevTarget || !D.isModelNameMatch(prevTarget, clean);
      const nextThinkingLevel =
        typeof D.normalizeThinkingLevelForModel === 'function'
          ? D.normalizeThinkingLevelForModel(clean, this.globalSettings.preferredThinkingLevel)
          : this.globalSettings.preferredThinkingLevel;
      const patch = {
        preferredModel: clean,
        preferredThinkingLevel: nextThinkingLevel
      };
      if (!this.globalSettings.modelLockEnabled) {
        patch.modelLockEnabled = true;
      }
      this.updateSettings(patch, true);
      if (this.getCurrentChatOverride().modelLockEnabled === false) {
        this.updateChatOverride({ modelLockEnabled: true }, true);
      }

      if (changedModel || !this.settings.modelLockEnabled) {
        this.addLog(this.tr('logModelAutoRecorded', { model: clean }));
        this.emitToast(
          this.tr('hudToastModelAutoRecordedTitle', { model: clean }),
          this.tr('hudToastModelAutoRecordedDetail', { model: clean }),
          'info',
          4200
        );
      }
      this.emitState();
      return true;
    }

    recordUserSelectedThinkingLevel(levelName) {
      if (typeof D.canonicalizeThinkingLevel !== 'function') return false;
      const canonical = D.canonicalizeThinkingLevel(levelName);
      if (!canonical) return false;
      const activeModel = this.settings.preferredModel || this.detectedModel || '';
      const normalized =
        typeof D.normalizeThinkingLevelForModel === 'function'
          ? D.normalizeThinkingLevelForModel(activeModel, canonical)
          : canonical;
      if (!normalized) return false;
      if (this.globalSettings.preferredThinkingLevel === normalized) return true;
      this.updateSettings({ preferredThinkingLevel: normalized }, true);
      this.addLog(this.tr('logThinkingLevelSet', { level: normalized }));
      this.emitState();
      return true;
    }

    updateAvailableModelsFromOptions(options) {
      if (!Array.isArray(options) || options.length === 0) return;
      const seen = new Set();
      const list = [];
      for (const opt of options) {
        if (!opt || typeof opt.title !== 'string') continue;
        const clean = D.sanitizeModelName(cleanModelTriggerText(opt.title), '');
        if (!clean || isGarbledModelText(clean)) continue;
        if (typeof D.isThinkingLevelOnlyLabel === 'function' && D.isThinkingLevelOnlyLabel(clean)) continue;
        if (typeof D.isNonModelDescriptionText === 'function' && D.isNonModelDescriptionText(clean)) continue;
        const key = clean.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        list.push(clean);
        if (list.length >= 16) break;
      }
      if (list.length > 0) {
        this.availableModels = list;
      }
    }

    detectCurrentModelInfo(searchRoots) {
      if (!this.doc) return { switcher: null, detectedModel: this.detectedModel || '' };
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      const switcher = findModelSwitcherButton(this.doc, this.win, roots, this.settings.preferredModel);
      if (switcher && !switcher.isGeneric && switcher.label) {
        this.detectedModel = switcher.label;
      }
      // If a model menu is already open (e.g. user opened it or narrow-screen inspection), also read options & active check
      const openMenu = findOpenModelMenu(
        this.doc,
        this.win,
        roots,
        switcher ? switcher.el : null,
        this.settings.preferredModel
      );
      if (openMenu && openMenu.options.length > 0) {
        this.updateAvailableModelsFromOptions(openMenu.options);
        const sel = openMenu.options.find((o) => o.selected);
        if (sel && sel.title) {
          this.detectedModel = sel.title;
        }
      }
      return { switcher, openMenu, detectedModel: this.detectedModel || '' };
    }

    detectModelSwitchErrorBanner(searchRoots) {
      if (!this.doc) return null;
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      const alertNodes = queryAllFromRoots(roots, ALERT_COMBINED_SELECTOR, []);
      for (const n of alertNodes) {
        if (isIgnoredAncestor(n) || !isNodeDisplayed(n, this.win, this.doc)) continue;
        const txt = (n.innerText || n.textContent || '').trim();
        if (!txt || txt.length > 240) continue;
        const hit = D.containsKeyword(txt, MODEL_SWITCH_ERROR_KEYWORDS);
        if (hit) return hit;
      }
      return null;
    }

    handleModelUnavailableFailure(now, targetModel, breakerReasonKey, logKey, logVars, isHardImmediate) {
      this.modelGuard = null;
      this.modelSwitchFailures += 1;
      const maxRetries = Math.max(1, Number(this.settings.maxModelSwitchRetries) || 3);
      const effectiveLimit = isHardImmediate ? Math.min(2, maxRetries) : maxRetries;

      if (logKey) {
        this.addLog(this.tr(logKey, logVars || { model: targetModel }));
      }

      if (this.modelSwitchFailures >= effectiveLimit) {
        this.modelMismatchActive = true;
        if (this.settings.stopOnModelUnavailable) {
          this.tripBreaker('model_unavailable', null, breakerReasonKey, { model: targetModel });
          return {
            action: 'tripped',
            reason: 'model_unavailable',
            detail: breakerReasonKey,
            model: targetModel
          };
        }
        this.modelUnavailableCooldownUntil = now + MODEL_UNAVAILABLE_SOFT_COOLDOWN_MS;
        this.modelSwitchFailures = 0;
        const reasonText = this.tr(breakerReasonKey, { model: targetModel });
        this.addLog(this.tr('logModelUnavailableWarn', { model: targetModel, reason: reasonText }));
        this.emitState();
        return {
          action: 'model_unavailable_warn',
          model: targetModel,
          reason: breakerReasonKey,
          retryInMs: MODEL_UNAVAILABLE_SOFT_COOLDOWN_MS
        };
      }

      this.modelUnavailableCooldownUntil = now + MODEL_SWITCH_RETRY_BACKOFF_MS;
      this.emitState();
      return {
        action: 'wait',
        reason: 'model_switch_retry_backoff',
        model: targetModel,
        attempt: this.modelSwitchFailures,
        max: effectiveLimit,
        retryInMs: MODEL_SWITCH_RETRY_BACKOFF_MS
      };
    }

    shouldDeferAutoModelSwitch(now, searchRoots) {
      // Never defer in background/minimized tabs (user is not actively typing in this tab)
      if (isBackgroundOrUnfocused(this.doc, this.win)) return false;
      // 1. User is currently focused inside Gemini's prompt composer
      if (isUserComposerFocused(this.doc)) return true;
      // 2. User recently clicked or interacted with the page (within grace window)
      if (this.lastUserInteractionAt > 0 && now - this.lastUserInteractionAt < USER_MODEL_INTERACTION_GRACE_MS) {
        return true;
      }
      // 3. User has unsent draft text in the prompt box
      const inputEl = findPromptInput(this.doc, this.win, searchRoots);
      if (inputEl && readPromptInputText(inputEl).length > 0) {
        return true;
      }
      return false;
    }

    findBestThinkingLevelOption(options, targetThinkingLevel, excludeEl) {
      if (!targetThinkingLevel || !Array.isArray(options) || typeof D.scoreThinkingLevelMatch !== 'function') {
        return null;
      }
      let bestLevelOpt = null;
      let bestLevelScore = 0;
      for (const opt of options) {
        if (!opt || opt.el === excludeEl || opt.disabled) continue;
        // Never confuse the "Thinking level ▸" submenu trigger itself with an inline thinking-level option
        if (isThinkingLevelSubmenuLabel(opt.title)) continue;
        // Never treat a model option as a standalone thinking-level chip
        if (typeof D.isThinkingLevelOnlyLabel === 'function' && !D.isThinkingLevelOnlyLabel(opt.title)) {
          if (typeof D.isRecognizedModelName === 'function' && D.isRecognizedModelName(opt.title)) {
            continue;
          }
        }
        const lvlScore = D.scoreThinkingLevelMatch(opt.title, opt.fullText, targetThinkingLevel);
        if (lvlScore >= 65 && lvlScore > bestLevelScore) {
          bestLevelScore = lvlScore;
          bestLevelOpt = opt;
        }
      }
      return bestLevelOpt;
    }

    stepModelGuard(now, turns, searchRoots) {
      const info = this.detectCurrentModelInfo(searchRoots);
      const switcher = info.switcher;
      const isManualActive = Boolean(this.modelGuard && this.modelGuard.manual);
      const targetModel =
        (this.modelGuard && this.modelGuard.targetModel) ||
        D.sanitizeModelName(this.settings.preferredModel, '');
      const rawThinkingLevel = D.sanitizeModelName(this.settings.preferredThinkingLevel, '');
      const targetThinkingLevel =
        typeof D.normalizeThinkingLevelForModel === 'function'
          ? D.normalizeThinkingLevelForModel(targetModel, rawThinkingLevel)
          : rawThinkingLevel;
      const lockActive = Boolean(
        this.settings.enabled && this.settings.modelLockEnabled && targetModel
      );

      if (switcher && this.modelDeferredNarrow) {
        this.modelDeferredNarrow = false;
        if (
          this.statusKey === 'hudStatusModelDeferredNarrow' ||
          this.statusKey === 'hudStatusModelManualNarrowHidden'
        ) {
          this.setStatus('hudStatusMonitoring');
        }
      }

      if (!isManualActive && !lockActive) {
        this.modelMismatchActive = Boolean(
          targetModel && this.detectedModel && !D.isModelNameMatch(this.detectedModel, targetModel)
        );
        return null;
      }

      // Protect active foreground typing / screen clicking from being interrupted by automatic model switching
      if (!isManualActive && this.shouldDeferAutoModelSwitch(now, searchRoots)) {
        if (this.modelGuard && !this.modelGuard.manual) {
          this.modelGuard = null;
          if (
            this.statusKey === 'hudStatusModelSwitching' ||
            this.statusKey === 'hudStatusModelChecking' ||
            this.statusKey === 'hudStatusThinkingSwitching'
          ) {
            this.setStatus('hudStatusMonitoring');
          }
        }
        if (switcher && !switcher.isGeneric && switcher.label) {
          this.detectedModel = switcher.label;
          this.modelMismatchActive = !D.isModelNameMatch(switcher.label, targetModel);
        }
        return null;
      }

      const maxRetries = Math.max(1, Number(this.settings.maxModelSwitchRetries) || 3);
      const isBgNow = isBackgroundOrUnfocused(this.doc, this.win);
      const openTimeoutMs = isBgNow ? 3600 : MODEL_SWITCH_OPEN_TIMEOUT_MS;
      const verifyTimeoutMs = isBgNow ? 3600 : MODEL_SWITCH_VERIFY_TIMEOUT_MS;

      // Reset consecutive revert streak once the conversation makes real new output progress on target model
      const curTurnFp = computeResponseFingerprint(turns) || '__empty__';
      if (this.lastModelSuccessTurnFp && curTurnFp !== this.lastModelSuccessTurnFp) {
        this.consecutiveModelReverts = 0;
        this.recentModelSwitchTimestamps = [];
        this.lastModelSuccessTurnFp = null;
      }
      // Decay stale revert count once outside the active 90s revert window
      if (this.lastModelSwitchAt > 0 && now - this.lastModelSwitchAt > MODEL_REVERT_WINDOW_MS) {
        this.consecutiveModelReverts = 0;
      }

      // 1. Continue an in-progress multi-step model switch / inspection state machine
      if (this.modelGuard) {
        const mg = this.modelGuard;
        const triggerEl =
          (mg.triggerEl && mg.triggerEl.isConnected ? mg.triggerEl : null) ||
          (switcher ? switcher.el : null);

        if (mg.phase === 'selecting') {
          const openMenu =
            info.openMenu ||
            findOpenModelMenu(this.doc, this.win, searchRoots, triggerEl, mg.targetModel);

          if (!openMenu) {
            // If window was narrowed / resized mid-switch and hid the model button or menu,
            // abort cleanly with zero failure count instead of tripping model_unavailable.
            if (!switcher && this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) {
              this.modelGuard = null;
              this.modelSwitchFailures = 0;
              this.modelUnavailableCooldownUntil = 0;
              this.modelDeferredNarrow = true;
              if (mg.inspectOnly) {
                this.emitState();
                return { action: 'model_detect_failed', reason: 'model_switcher_hidden_narrow', models: this.availableModels.slice() };
              }
              if (mg.manual) {
                this.setStatus('hudStatusModelManualNarrowHidden');
                this.addLog(this.tr('logModelManualNarrowHidden', { model: mg.targetModel }));
                this.emitState();
                return { action: 'noop', reason: 'model_switcher_hidden_narrow', model: mg.targetModel };
              }
              if (now - this.lastNarrowDeferLogAt >= 60000) {
                this.lastNarrowDeferLogAt = now;
                this.addLog(this.tr('logModelDeferredNarrow'));
              }
              this.setStatus('hudStatusModelDeferredNarrow');
              this.emitState();
              return null;
            }
            const elapsed = now - mg.phaseAt;
            if (elapsed >= 700 && mg.openAttempts < 2 && triggerEl && !isNodeDisabled(triggerEl)) {
              mg.openAttempts += 1;
              mg.phaseAt = now;
              this.clickFn(triggerEl, this.win, mg.openAttempts, this.randomFn);
              if (isBackgroundOrUnfocused(this.doc, this.win)) {
                this.triggerMainWorldClick(triggerEl, mg.openAttempts, 'model_trigger', 'Model');
              }
              this.emitState();
              return {
                action: 'model_switch_open_retry',
                model: mg.targetModel,
                attempt: mg.openAttempts,
                retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
              };
            }
            if (elapsed < openTimeoutMs) {
              this.emitState();
              return {
                action: 'wait',
                reason: 'model_switch_awaiting_menu',
                model: mg.targetModel,
                retryInMs: Math.max(200, Math.min(400, openTimeoutMs - elapsed))
              };
            }
            if (mg.inspectOnly) {
              this.modelGuard = null;
              this.emitState();
              return { action: 'model_detect_failed', models: this.availableModels.slice() };
            }
            if (
              (!switcher && this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) ||
              (this.lastViewportResizeAt >= mg.startedAt && this.isViewportNarrowOrResizing(now))
            ) {
              this.modelGuard = null;
              this.modelSwitchFailures = 0;
              this.modelUnavailableCooldownUntil = 0;
              if (!switcher) this.modelDeferredNarrow = true;
              this.setStatus(this.modelDeferredNarrow ? 'hudStatusModelDeferredNarrow' : 'hudStatusMonitoring');
              this.emitState();
              return null;
            }
            return this.handleModelUnavailableFailure(
              now,
              mg.targetModel,
              'breakerReasonModelSwitchFailed',
              'logModelNoSwitcher',
              { model: mg.targetModel },
              false
            );
          }

          this.updateAvailableModelsFromOptions(openMenu.options);
          const selectedOpt = openMenu.options.find((o) => o.selected) || null;
          if (selectedOpt && selectedOpt.title) {
            this.detectedModel = selectedOpt.title;
          }

          // Pure model list inspection (e.g. user clicked "Detect Models")
          if (mg.inspectOnly) {
            dismissModelMenu(this.doc, this.win, triggerEl, openMenu.container, this.clickFn);
            this.modelGuard = null;
            this.emitState();
            return {
              action: 'model_detected',
              models: this.availableModels.slice(),
              currentModel: this.detectedModel
            };
          }

          // Already selected in menu (e.g. narrow-screen icon-only button check, thinking-level-only adjustment,
          // or reopened menu where trigger already shows the target model even if menu item lacks aria-checked)
          const triggerAlreadyMatchesModel = Boolean(
            switcher &&
              !switcher.isGeneric &&
              switcher.label &&
              D.isModelNameMatch(switcher.label, mg.targetModel)
          );
          const alreadyOnTargetModel = Boolean(
            (selectedOpt && D.isModelNameMatch(selectedOpt.title, mg.targetModel)) ||
              ((mg.reopenedForThinking || !selectedOpt) && triggerAlreadyMatchesModel)
          );
          if (alreadyOnTargetModel) {
            const matchedTitle =
              (selectedOpt && selectedOpt.title) ||
              (switcher && !switcher.isGeneric && switcher.label) ||
              mg.chosenTitle ||
              mg.targetModel;
            const switcherMatchesLevel = Boolean(
              !targetThinkingLevel ||
                (switcher && switcher.label && D.isThinkingLevelMatch(switcher.label, targetThinkingLevel))
            );
            if (targetThinkingLevel && !mg.thinkingLevelApplied && !switcherMatchesLevel) {
              // 1) If a secondary Thinking-level submenu is already open, jump directly to selecting the level
              const openSub = findOpenThinkingLevelMenu(
                this.doc,
                this.win,
                searchRoots,
                mg.submenuTriggerEl,
                openMenu.container
              );
              if (openSub) {
                mg.phase = 'selecting_thinking';
                mg.phaseAt = now;
                mg.chosenTitle = matchedTitle;
                mg.mainMenuContainer = openMenu.container;
                return this.stepModelGuard(now, turns, searchRoots);
              }
              // 2) Inline thinking-level option rendered directly in the main menu
              const levelOpt = this.findBestThinkingLevelOption(
                openMenu.options,
                targetThinkingLevel,
                selectedOpt ? selectedOpt.el : null
              );
              if (levelOpt) {
                if (levelOpt.selected || isOptionSelected(levelOpt.el, this.win, this.doc)) {
                  this.detectedThinkingLevel = targetThinkingLevel;
                  this.lastThinkingLevelVerifiedAt = now;
                  mg.thinkingLevelApplied = true;
                } else {
                  this.clickFn(levelOpt.el, this.win, 1, this.randomFn);
                  if (isBackgroundOrUnfocused(this.doc, this.win) && levelOpt.el.isConnected !== false) {
                    this.triggerMainWorldClick(levelOpt.el, 1, 'thinking_level', levelOpt.title);
                  }
                  this.recordAutomatedAction(now);
                  mg.phase = 'verifying_thinking';
                  mg.phaseAt = now;
                  mg.chosenTitle = matchedTitle;
                  mg.chosenThinkingEl = levelOpt.el;
                  mg.thinkingLevelApplied = true;
                  this.setStatus('hudStatusThinkingSwitching', { level: targetThinkingLevel });
                  this.emitState();
                  return {
                    action: 'model_switch_thinking_level',
                    model: matchedTitle,
                    thinkingLevel: targetThinkingLevel,
                    element: levelOpt.el,
                    retryInMs: MODEL_SWITCH_VERIFY_SETTLE_MS
                  };
                }
              } else {
                // 3) Gemini 4 nested "Thinking level ▸" submenu trigger inside the model menu
                const subTrigger = findThinkingLevelSubmenuTrigger(openMenu, this.doc, this.win);
                if (subTrigger) {
                  dispatchSubmenuHover(subTrigger.el, this.win);
                  this.clickFn(subTrigger.el, this.win, 1, this.randomFn);
                  if (isBackgroundOrUnfocused(this.doc, this.win)) {
                    this.triggerMainWorldClick(subTrigger.el, 1, 'thinking_submenu_trigger', subTrigger.title);
                  }
                  this.recordAutomatedAction(now);
                  mg.phase = 'selecting_thinking';
                  mg.phaseAt = now;
                  mg.chosenTitle = matchedTitle;
                  mg.submenuTriggerEl = subTrigger.el;
                  mg.mainMenuContainer = openMenu.container;
                  mg.submenuAttempts = 1;
                  this.setStatus('hudStatusThinkingSwitching', { level: targetThinkingLevel });
                  this.emitState();
                  return {
                    action: 'model_switch_thinking_open',
                    model: matchedTitle,
                    thinkingLevel: targetThinkingLevel,
                    element: subTrigger.el,
                    retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
                  };
                }
              }
            }
            dismissModelMenu(this.doc, this.win, triggerEl, openMenu.container, this.clickFn);
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelVerifiedAt = now;
            if (targetThinkingLevel) {
              this.lastThinkingLevelVerifiedAt = now;
              if (!mg.thinkingLevelApplied && !switcherMatchesLevel) {
                this.thinkingLevelCooldownUntil = now + 300000;
              }
            }
            this.addLog(this.tr('logModelVerified', { model: matchedTitle }));
            this.setStatus('hudStatusMonitoring');
            this.emitState();
            return {
              action: 'model_verified',
              model: matchedTitle,
              targetModel: mg.targetModel,
              retryInMs: 250
            };
          }

          // Phase 1: Score ONLY genuine model options (skip pure thinking-level chips, submenu triggers, and non-model descriptions)
          let bestOpt = null;
          let bestScore = 0;
          for (const opt of openMenu.options) {
            if (isThinkingLevelSubmenuLabel(opt.title)) continue;
            if (typeof D.isThinkingLevelOnlyLabel === 'function' && D.isThinkingLevelOnlyLabel(opt.title)) {
              continue;
            }
            const score = D.scoreModelMatch(opt.title, opt.fullText, mg.targetModel, targetThinkingLevel);
            if (score >= 60 && score > bestScore) {
              bestScore = score;
              bestOpt = opt;
            }
          }

          if (!bestOpt) {
            dismissModelMenu(this.doc, this.win, triggerEl, openMenu.container, this.clickFn);
            return this.handleModelUnavailableFailure(
              now,
              mg.targetModel,
              'breakerReasonModelNotFound',
              'logModelNotFound',
              { model: mg.targetModel },
              false
            );
          }

          if (bestOpt.disabled) {
            dismissModelMenu(this.doc, this.win, triggerEl, openMenu.container, this.clickFn);
            return this.handleModelUnavailableFailure(
              now,
              mg.targetModel,
              'breakerReasonModelDisabled',
              'logModelDisabled',
              { model: mg.targetModel, reason: bestOpt.unavailableReason || 'disabled' },
              true
            );
          }

          // Scroll into view safely for compact / short-height scrollable menus
          if (!isBackgroundOrUnfocused(this.doc, this.win) && typeof bestOpt.el.scrollIntoView === 'function') {
            try {
              bestOpt.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            } catch (_) {}
          }

          // Phase 1: Select model FIRST (do not double-click thinking level in the same tick before model settles)
          this.clickFn(bestOpt.el, this.win, 1, this.randomFn);
          if (
            isBackgroundOrUnfocused(this.doc, this.win) &&
            bestOpt.el.isConnected !== false &&
            !isOptionSelected(bestOpt.el, this.win, this.doc)
          ) {
            this.triggerMainWorldClick(bestOpt.el, 2, 'model_option', bestOpt.title);
          }
          this.recordAutomatedAction(now);

          mg.phase = 'verifying';
          mg.phaseAt = now;
          mg.chosenTitle = bestOpt.title;
          mg.optionEl = bestOpt.el;
          mg.thinkingLevelApplied = Boolean(
            !targetThinkingLevel ||
              (typeof D.isThinkingLevelMatch === 'function' && D.isThinkingLevelMatch(bestOpt.title, targetThinkingLevel))
          );
          this.setStatus('hudStatusModelChecking', { model: mg.targetModel });
          this.emitState();
          return {
            action: 'model_switch_select',
            model: bestOpt.title,
            targetModel: mg.targetModel,
            element: bestOpt.el,
            retryInMs: MODEL_SWITCH_VERIFY_SETTLE_MS
          };
        }

        if (mg.phase === 'verifying') {
          const errBanner = this.detectModelSwitchErrorBanner(searchRoots);
          if (errBanner) {
            if (info.openMenu) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            return this.handleModelUnavailableFailure(
              now,
              mg.targetModel,
              'breakerReasonModelDisabled',
              'logModelDisabled',
              { model: mg.targetModel, reason: errBanner },
              true
            );
          }

          const elapsed = now - mg.phaseAt;
          const triggerMatchesNow = Boolean(
            switcher &&
              !switcher.isGeneric &&
              switcher.label &&
              D.isModelNameMatch(switcher.label, mg.targetModel)
          );
          const menuSelectedMatches = Boolean(
            info.openMenu &&
              info.openMenu.options.some(
                (o) => o.selected && D.isModelNameMatch(o.title, mg.targetModel)
              )
          );

          if (triggerMatchesNow || menuSelectedMatches) {
            const triggerLevelNow = extractThinkingLevelFromLabel(switcher && switcher.label);
            if (triggerLevelNow) {
              this.detectedThinkingLevel = triggerLevelNow;
            }
            const thinkingNeedsAdjust = Boolean(
              targetThinkingLevel &&
                !mg.thinkingLevelApplied &&
                !(triggerLevelNow && triggerLevelNow.toLowerCase() === targetThinkingLevel.toLowerCase())
            );

            // Phase 2: Model is now active -> apply locked Thinking Level (inline, open submenu, or re-open menu for "Thinking level ▸")
            if (thinkingNeedsAdjust) {
              const openSub = findOpenThinkingLevelMenu(
                this.doc,
                this.win,
                searchRoots,
                mg.submenuTriggerEl,
                info.openMenu ? info.openMenu.container : null
              );
              if (openSub) {
                mg.phase = 'selecting_thinking';
                mg.phaseAt = now;
                mg.mainMenuContainer = info.openMenu ? info.openMenu.container : null;
                return this.stepModelGuard(now, turns, searchRoots);
              }
              if (info.openMenu && info.openMenu.options) {
                const bestLvl = this.findBestThinkingLevelOption(info.openMenu.options, targetThinkingLevel, mg.optionEl);
                if (bestLvl && !bestLvl.selected && !isOptionSelected(bestLvl.el, this.win, this.doc)) {
                  this.clickFn(bestLvl.el, this.win, 1, this.randomFn);
                  if (isBackgroundOrUnfocused(this.doc, this.win) && bestLvl.el.isConnected !== false) {
                    this.triggerMainWorldClick(bestLvl.el, 1, 'thinking_level', bestLvl.title);
                  }
                  mg.phase = 'verifying_thinking';
                  mg.thinkingLevelApplied = true;
                  mg.chosenThinkingEl = bestLvl.el;
                  mg.phaseAt = now;
                  this.setStatus('hudStatusThinkingSwitching', { level: targetThinkingLevel });
                  this.emitState();
                  return {
                    action: 'model_switch_thinking_level',
                    model: mg.chosenTitle || mg.targetModel,
                    thinkingLevel: targetThinkingLevel,
                    element: bestLvl.el,
                    retryInMs: MODEL_SWITCH_VERIFY_SETTLE_MS
                  };
                }
                const subTrigger = findThinkingLevelSubmenuTrigger(info.openMenu, this.doc, this.win);
                if (subTrigger) {
                  dispatchSubmenuHover(subTrigger.el, this.win);
                  this.clickFn(subTrigger.el, this.win, 1, this.randomFn);
                  if (isBackgroundOrUnfocused(this.doc, this.win)) {
                    this.triggerMainWorldClick(subTrigger.el, 1, 'thinking_submenu_trigger', subTrigger.title);
                  }
                  mg.phase = 'selecting_thinking';
                  mg.phaseAt = now;
                  mg.submenuTriggerEl = subTrigger.el;
                  mg.mainMenuContainer = info.openMenu.container;
                  mg.submenuAttempts = 1;
                  this.setStatus('hudStatusThinkingSwitching', { level: targetThinkingLevel });
                  this.emitState();
                  return {
                    action: 'model_switch_thinking_open',
                    model: mg.chosenTitle || mg.targetModel,
                    thinkingLevel: targetThinkingLevel,
                    element: subTrigger.el,
                    retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
                  };
                }
              } else if (!mg.reopenedForThinking && triggerEl && !isNodeDisabled(triggerEl)) {
                // Gemini auto-closes the model menu after clicking a model; re-open it once to open "Thinking level ▸"
                this.clickFn(triggerEl, this.win, 1, this.randomFn);
                if (
                  isBackgroundOrUnfocused(this.doc, this.win) &&
                  !(triggerEl.getAttribute && triggerEl.getAttribute('aria-expanded') === 'true') &&
                  !findOpenModelMenu(this.doc, this.win, null, triggerEl, mg.targetModel)
                ) {
                  this.triggerMainWorldClick(triggerEl, 1, 'model_trigger', (switcher && switcher.label) || 'Model');
                }
                mg.phase = 'selecting';
                mg.reopenedForThinking = true;
                mg.openAttempts = 1;
                mg.phaseAt = now;
                this.setStatus('hudStatusThinkingSwitching', { level: targetThinkingLevel });
                this.emitState();
                return {
                  action: 'model_switch_open',
                  model: mg.targetModel,
                  forThinkingLevel: targetThinkingLevel,
                  element: triggerEl,
                  retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
                };
              }
            }

            if (info.openMenu) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            const resolvedModel =
              (switcher && !switcher.isGeneric && switcher.label) ||
              mg.chosenTitle ||
              mg.targetModel;
            this.detectedModel = resolvedModel;
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelSwitchAt = now;
            this.lastModelVerifiedAt = now;
            if (targetThinkingLevel) {
              this.lastThinkingLevelVerifiedAt = now;
            }
            this.lastModelSuccessTurnFp = curTurnFp;
            this.recentModelSwitchTimestamps.push(now);
            this.setStatus('hudStatusModelSwitched', { model: resolvedModel });
            this.addLog(this.tr('logModelSwitched', { model: resolvedModel }));
            this.emitToast(
              this.tr('hudToastModelSwitchedTitle', { model: resolvedModel }),
              this.tr('hudToastModelSwitchedDetail', { model: resolvedModel }),
              'success',
              3600
            );
            this.emitState();
            return {
              action: 'model_switched',
              model: resolvedModel,
              targetModel: mg.targetModel,
              retryInMs: 250
            };
          }

          // On narrow icon-only viewports, if the menu closed cleanly after clicking the enabled option and no error banner appeared
          if (
            switcher &&
            switcher.isGeneric &&
            !info.openMenu &&
            elapsed >= MODEL_SWITCH_VERIFY_SETTLE_MS
          ) {
            if (
              targetThinkingLevel &&
              !mg.thinkingLevelApplied &&
              !mg.reopenedForThinking &&
              triggerEl &&
              !isNodeDisabled(triggerEl)
            ) {
              this.clickFn(triggerEl, this.win, 1, this.randomFn);
              if (
                isBackgroundOrUnfocused(this.doc, this.win) &&
                !(triggerEl.getAttribute && triggerEl.getAttribute('aria-expanded') === 'true') &&
                !findOpenModelMenu(this.doc, this.win, null, triggerEl, mg.targetModel)
              ) {
                this.triggerMainWorldClick(triggerEl, 1, 'model_trigger', 'Model');
              }
              mg.phase = 'selecting';
              mg.reopenedForThinking = true;
              mg.openAttempts = 1;
              mg.phaseAt = now;
              this.setStatus('hudStatusThinkingSwitching', { level: targetThinkingLevel });
              this.emitState();
              return {
                action: 'model_switch_open',
                model: mg.targetModel,
                forThinkingLevel: targetThinkingLevel,
                element: triggerEl,
                retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
              };
            }
            const resolvedModel = mg.chosenTitle || mg.targetModel;
            this.detectedModel = resolvedModel;
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelSwitchAt = now;
            this.lastModelVerifiedAt = now;
            if (targetThinkingLevel) {
              this.lastThinkingLevelVerifiedAt = now;
            }
            this.lastModelSuccessTurnFp = curTurnFp;
            this.recentModelSwitchTimestamps.push(now);
            this.setStatus('hudStatusModelSwitched', { model: resolvedModel });
            this.addLog(this.tr('logModelSwitched', { model: resolvedModel }));
            this.emitToast(
              this.tr('hudToastModelSwitchedTitle', { model: resolvedModel }),
              this.tr('hudToastModelSwitchedDetail', { model: resolvedModel }),
              'success',
              3600
            );
            this.emitState();
            return {
              action: 'model_switched',
              model: resolvedModel,
              targetModel: mg.targetModel,
              retryInMs: 250
            };
          }

          // If window was narrowed / resized mid-verify and hid the switcher + menu, abort cleanly without failure
          if (!switcher && !info.openMenu && this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) {
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelUnavailableCooldownUntil = 0;
            this.modelDeferredNarrow = true;
            if (mg.manual) {
              this.setStatus('hudStatusModelManualNarrowHidden');
              this.addLog(this.tr('logModelManualNarrowHidden', { model: mg.targetModel }));
              this.emitState();
              return { action: 'noop', reason: 'model_switcher_hidden_narrow', model: mg.targetModel };
            }
            this.setStatus('hudStatusModelDeferredNarrow');
            this.emitState();
            return null;
          }

          if (elapsed < verifyTimeoutMs) {
            this.emitState();
            return {
              action: 'wait',
              reason: 'model_switch_verifying',
              model: mg.targetModel,
              retryInMs: Math.max(250, Math.min(450, verifyTimeoutMs - elapsed))
            };
          }

          if (info.openMenu) {
            dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
          }
          if (
            (!switcher && this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) ||
            (this.lastViewportResizeAt >= mg.startedAt && this.isViewportNarrowOrResizing(now))
          ) {
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelUnavailableCooldownUntil = 0;
            if (!switcher) this.modelDeferredNarrow = true;
            this.setStatus(this.modelDeferredNarrow ? 'hudStatusModelDeferredNarrow' : 'hudStatusMonitoring');
            this.emitState();
            return null;
          }
          return this.handleModelUnavailableFailure(
            now,
            mg.targetModel,
            'breakerReasonModelSwitchFailed',
            'logModelReverted',
            {
              model: mg.targetModel,
              current: this.detectedModel || '?',
              attempt: this.modelSwitchFailures + 1,
              max: maxRetries
            },
            false
          );
        }

        if (mg.phase === 'selecting_thinking') {
          const subMenu = findOpenThinkingLevelMenu(
            this.doc,
            this.win,
            searchRoots,
            mg.submenuTriggerEl,
            mg.mainMenuContainer
          );

          if (!subMenu) {
            if (!switcher && !info.openMenu && this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) {
              this.modelGuard = null;
              this.modelSwitchFailures = 0;
              this.modelUnavailableCooldownUntil = 0;
              this.modelDeferredNarrow = true;
              this.setStatus('hudStatusModelDeferredNarrow');
              this.emitState();
              return null;
            }
            const elapsed = now - mg.phaseAt;
            const liveSubTrigger =
              mg.submenuTriggerEl && mg.submenuTriggerEl.isConnected
                ? mg.submenuTriggerEl
                : info.openMenu
                  ? (findThinkingLevelSubmenuTrigger(info.openMenu, this.doc, this.win) || {}).el || null
                  : null;
            if (elapsed >= 500 && (mg.submenuAttempts || 0) < 2 && liveSubTrigger && !isNodeDisabled(liveSubTrigger)) {
              mg.submenuAttempts = (mg.submenuAttempts || 1) + 1;
              mg.submenuTriggerEl = liveSubTrigger;
              mg.phaseAt = now;
              dispatchSubmenuHover(liveSubTrigger, this.win);
              this.clickFn(liveSubTrigger, this.win, mg.submenuAttempts, this.randomFn);
              if (isBackgroundOrUnfocused(this.doc, this.win)) {
                this.triggerMainWorldClick(liveSubTrigger, mg.submenuAttempts, 'thinking_submenu_trigger', 'Thinking level');
              }
              this.emitState();
              return {
                action: 'model_switch_thinking_open_retry',
                model: mg.chosenTitle || mg.targetModel,
                thinkingLevel: targetThinkingLevel,
                attempt: mg.submenuAttempts,
                retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
              };
            }
            if (elapsed < openTimeoutMs) {
              this.emitState();
              return {
                action: 'wait',
                reason: 'model_switch_awaiting_thinking_menu',
                model: mg.targetModel,
                thinkingLevel: targetThinkingLevel,
                retryInMs: Math.max(200, Math.min(400, openTimeoutMs - elapsed))
              };
            }
            // Submenu did not open (e.g. model/plan has no thinking-level menu) -> finish cleanly without tripping breaker
            if (info.openMenu) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            const resolvedModel =
              (switcher && !switcher.isGeneric && switcher.label) ||
              mg.chosenTitle ||
              mg.targetModel;
            this.detectedModel = resolvedModel;
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelVerifiedAt = now;
            this.lastThinkingLevelVerifiedAt = now;
            this.thinkingLevelCooldownUntil = now + 300000;
            this.setStatus('hudStatusMonitoring');
            this.emitState();
            return {
              action: 'model_verified',
              model: resolvedModel,
              targetModel: mg.targetModel,
              thinkingLevelSkipped: true,
              retryInMs: 250
            };
          }

          let chosenLvlOpt = this.findBestThinkingLevelOption(subMenu.options, targetThinkingLevel, null);
          let appliedLevelName = targetThinkingLevel;
          if ((!chosenLvlOpt || chosenLvlOpt.disabled) && targetThinkingLevel.toLowerCase() === 'xhigh') {
            const fallbackHigh = this.findBestThinkingLevelOption(subMenu.options, 'High', null);
            if (fallbackHigh && !fallbackHigh.disabled) {
              chosenLvlOpt = fallbackHigh;
              appliedLevelName = 'High';
              this.thinkingLevelCooldownUntil = now + 300000;
            }
          }

          if (!chosenLvlOpt || chosenLvlOpt.disabled) {
            dismissModelMenu(this.doc, this.win, triggerEl, subMenu.container, this.clickFn);
            if (info.openMenu && info.openMenu.container !== subMenu.container) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            const resolvedModel =
              (switcher && !switcher.isGeneric && switcher.label) ||
              mg.chosenTitle ||
              mg.targetModel;
            this.detectedModel = resolvedModel;
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelVerifiedAt = now;
            this.lastThinkingLevelVerifiedAt = now;
            this.thinkingLevelCooldownUntil = now + 300000;
            this.setStatus('hudStatusMonitoring');
            this.emitState();
            return {
              action: 'model_verified',
              model: resolvedModel,
              targetModel: mg.targetModel,
              thinkingLevelSkipped: true,
              retryInMs: 250
            };
          }

          if (chosenLvlOpt.selected || isOptionSelected(chosenLvlOpt.el, this.win, this.doc)) {
            dismissModelMenu(this.doc, this.win, triggerEl, subMenu.container, this.clickFn);
            if (info.openMenu && info.openMenu.container !== subMenu.container) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            const resolvedModel =
              (switcher && !switcher.isGeneric && switcher.label) ||
              mg.chosenTitle ||
              mg.targetModel;
            this.detectedModel = resolvedModel;
            this.detectedThinkingLevel = appliedLevelName;
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelVerifiedAt = now;
            this.lastThinkingLevelVerifiedAt = now;
            this.setStatus('hudStatusMonitoring');
            this.emitState();
            return {
              action: 'model_verified',
              model: resolvedModel,
              targetModel: mg.targetModel,
              thinkingLevel: appliedLevelName,
              retryInMs: 250
            };
          }

          this.clickFn(chosenLvlOpt.el, this.win, 1, this.randomFn);
          if (
            isBackgroundOrUnfocused(this.doc, this.win) &&
            chosenLvlOpt.el.isConnected !== false &&
            !isOptionSelected(chosenLvlOpt.el, this.win, this.doc)
          ) {
            this.triggerMainWorldClick(chosenLvlOpt.el, 2, 'thinking_level', chosenLvlOpt.title);
          }
          this.recordAutomatedAction(now);
          mg.phase = 'verifying_thinking';
          mg.phaseAt = now;
          mg.thinkingLevelApplied = true;
          mg.appliedLevelName = appliedLevelName;
          mg.chosenThinkingEl = chosenLvlOpt.el;
          this.setStatus('hudStatusThinkingSwitching', { level: appliedLevelName });
          this.emitState();
          return {
            action: 'model_switch_thinking_level',
            model: mg.chosenTitle || mg.targetModel,
            thinkingLevel: appliedLevelName,
            element: chosenLvlOpt.el,
            retryInMs: MODEL_SWITCH_VERIFY_SETTLE_MS
          };
        }

        if (mg.phase === 'verifying_thinking') {
          const errBanner = this.detectModelSwitchErrorBanner(searchRoots);
          if (errBanner) {
            if (info.openMenu) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            return this.handleModelUnavailableFailure(
              now,
              mg.targetModel,
              'breakerReasonModelDisabled',
              'logModelDisabled',
              { model: mg.targetModel, reason: errBanner },
              true
            );
          }

          const desiredLevel = mg.appliedLevelName || targetThinkingLevel;
          const elapsed = now - mg.phaseAt;
          const openSub = findOpenThinkingLevelMenu(
            this.doc,
            this.win,
            searchRoots,
            mg.submenuTriggerEl,
            mg.mainMenuContainer
          );
          const triggerLevelMatches = Boolean(
            switcher && switcher.label && desiredLevel && D.isThinkingLevelMatch(switcher.label, desiredLevel)
          );
          const submenuClosedCleanly = Boolean(!openSub && elapsed >= MODEL_SWITCH_VERIFY_SETTLE_MS);
          const optionCheckedNow = Boolean(
            mg.chosenThinkingEl &&
              mg.chosenThinkingEl.isConnected !== false &&
              isOptionSelected(mg.chosenThinkingEl, this.win, this.doc)
          );

          if (triggerLevelMatches || optionCheckedNow || submenuClosedCleanly) {
            if (openSub) {
              dismissModelMenu(this.doc, this.win, triggerEl, openSub.container, this.clickFn);
            }
            if (info.openMenu) {
              dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
            }
            const resolvedModel =
              (switcher && !switcher.isGeneric && switcher.label) ||
              mg.chosenTitle ||
              mg.targetModel;
            this.detectedModel = resolvedModel;
            this.detectedThinkingLevel = desiredLevel;
            this.modelGuard = null;
            this.modelSwitchFailures = 0;
            this.modelMismatchActive = false;
            this.lastModelSwitchAt = now;
            this.lastModelVerifiedAt = now;
            this.lastThinkingLevelVerifiedAt = now;
            this.lastModelSuccessTurnFp = curTurnFp;
            this.recentModelSwitchTimestamps.push(now);
            const levelAlreadyInLabel = Boolean(
              desiredLevel &&
                typeof D.isThinkingLevelMatch === 'function' &&
                D.isThinkingLevelMatch(resolvedModel, desiredLevel)
            );
            const displaySwitched =
              desiredLevel && !levelAlreadyInLabel ? `${resolvedModel} · ${desiredLevel}` : resolvedModel;
            this.setStatus('hudStatusModelSwitched', { model: displaySwitched });
            this.addLog(this.tr('logModelSwitched', { model: displaySwitched }));
            this.emitToast(
              this.tr('hudToastModelSwitchedTitle', { model: displaySwitched }),
              this.tr('hudToastModelSwitchedDetail', { model: displaySwitched }),
              'success',
              3600
            );
            this.emitState();
            return {
              action: 'model_switched',
              model: resolvedModel,
              targetModel: mg.targetModel,
              thinkingLevel: desiredLevel,
              retryInMs: 250
            };
          }

          if (elapsed < verifyTimeoutMs) {
            this.emitState();
            return {
              action: 'wait',
              reason: 'model_switch_verifying_thinking',
              model: mg.targetModel,
              thinkingLevel: desiredLevel,
              retryInMs: Math.max(250, Math.min(450, verifyTimeoutMs - elapsed))
            };
          }

          if (openSub) {
            dismissModelMenu(this.doc, this.win, triggerEl, openSub.container, this.clickFn);
          }
          if (info.openMenu) {
            dismissModelMenu(this.doc, this.win, triggerEl, info.openMenu.container, this.clickFn);
          }
          const resolvedModel =
            (switcher && !switcher.isGeneric && switcher.label) ||
            mg.chosenTitle ||
            mg.targetModel;
          this.detectedModel = resolvedModel;
          this.modelGuard = null;
          this.lastThinkingLevelVerifiedAt = now;
          this.thinkingLevelCooldownUntil = now + 300000;
          this.setStatus('hudStatusMonitoring');
          this.emitState();
          return {
            action: 'model_verified',
            model: resolvedModel,
            targetModel: mg.targetModel,
            retryInMs: 250
          };
        }

        this.modelGuard = null;
        return null;
      }

      // 2. Idle check: verify whether the active model matches preferredModel
      if (this.modelUnavailableCooldownUntil > now) {
        if (this.modelSwitchFailures > 0) {
          // Active retry backoff: hold off Auto-Continue until retry runs
          const rem = Math.max(150, Math.min(10000, this.modelUnavailableCooldownUntil - now));
          this.emitState();
          return {
            action: 'wait',
            reason: 'model_switch_retry_backoff',
            model: targetModel,
            retryInMs: rem
          };
        }
        // Soft-warning cooldown when stopOnModelUnavailable is false: let normal work continue
        return null;
      }

      if (!switcher) {
        // Narrow viewport, recent resize reflow, or a responsive-hidden model switcher present in DOM:
        // NEVER increment failures, NEVER trip model_unavailable, and NEVER block Auto-Allow/Auto-Continue!
        if (this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) {
          const newlyDeferred = !this.modelDeferredNarrow;
          this.modelSwitchFailures = 0;
          this.modelUnavailableCooldownUntil = 0;
          this.modelDeferredNarrow = true;
          if (newlyDeferred || now - this.lastNarrowDeferLogAt >= 60000) {
            this.lastNarrowDeferLogAt = now;
            this.addLog(this.tr('logModelDeferredNarrow'));
            if (newlyDeferred) {
              this.emitToast(
                this.tr('hudToastModelNarrowTitle'),
                this.tr('hudToastModelNarrowDetail'),
                'warn',
                4200
              );
            }
          }
          if (
            this.statusKey === 'hudStatusMonitoring' ||
            this.statusKey === 'hudStatusModelSwitching' ||
            this.statusKey === 'hudStatusModelChecking' ||
            this.statusKey === 'hudStatusThinkingSwitching'
          ) {
            this.setStatus('hudStatusModelDeferredNarrow');
          }
          this.emitState();
          return null;
        }
        if (this.lastMutationAt > 0 && now - this.lastMutationAt < 2500) {
          this.emitState();
          return {
            action: 'wait',
            reason: 'model_switcher_settling',
            model: targetModel,
            retryInMs: 400
          };
        }
        return this.handleModelUnavailableFailure(
          now,
          targetModel,
          'breakerReasonModelNoSwitcher',
          'logModelNoSwitcher',
          { model: targetModel },
          false
        );
      }

      // Trigger clearly shows a model name that matches preferredModel
      const detectedTriggerLevel = extractThinkingLevelFromLabel(switcher.label);
      if (detectedTriggerLevel) {
        this.detectedThinkingLevel = detectedTriggerLevel;
      }
      const thinkingLevelCoolingDown = Boolean(
        this.thinkingLevelCooldownUntil > 0 && now < this.thinkingLevelCooldownUntil
      );
      const hasThinkingLevelMismatch = Boolean(
        targetThinkingLevel &&
          !thinkingLevelCoolingDown &&
          (detectedTriggerLevel
            ? detectedTriggerLevel.toLowerCase() !== targetThinkingLevel.toLowerCase()
            : this.lastThinkingLevelVerifiedAt === 0 ||
              (this.detectedThinkingLevel &&
                this.detectedThinkingLevel.toLowerCase() !== targetThinkingLevel.toLowerCase()))
      );
      if (
        !switcher.isGeneric &&
        switcher.label &&
        D.isModelNameMatch(switcher.label, targetModel) &&
        !hasThinkingLevelMismatch
      ) {
        this.detectedModel = switcher.label;
        this.modelMismatchActive = false;
        this.modelSwitchFailures = 0;
        this.lastModelVerifiedAt = now;
        return null;
      }

      // Narrow-screen / compact icon-only trigger: once verified for this conversation, keep trusting it
      // until settings change, conversation changes, or the user clicks "Switch Now" (never pop open randomly every 15s!).
      if (
        switcher.isGeneric &&
        this.detectedModel &&
        D.isModelNameMatch(this.detectedModel, targetModel) &&
        this.lastModelVerifiedAt > 0
      ) {
        this.modelMismatchActive = false;
        return null;
      }

      // Typing & click-to-write protection: NEVER open/click the model switcher menu while the user
      // is clicking the screen, focusing the prompt box, or composing unsent text.
      if (!isManualActive) {
        const recentInteraction = Boolean(
          this.lastUserInteractionAt > 0 &&
            now - this.lastUserInteractionAt < USER_MODEL_INTERACTION_GRACE_MS
        );
        const composerFocused = isUserComposerFocused(this.doc);
        const promptInputEl = findPromptInput(this.doc, this.win, searchRoots);
        const hasUnsentDraft = Boolean(promptInputEl && readPromptInputText(promptInputEl).length > 0);
        if (composerFocused || hasUnsentDraft || recentInteraction) {
          this.modelMismatchActive = Boolean(!switcher.isGeneric);
          return null;
        }
      }

      // Mismatch or unverified icon-only trigger!
      if (!switcher.isGeneric) {
        this.modelMismatchActive = true;
        // Anti-flap revert protection: if Gemini keeps reverting the model right after we switched it
        if (this.lastModelSwitchAt > 0 && now - this.lastModelSwitchAt <= MODEL_REVERT_WINDOW_MS) {
          this.consecutiveModelReverts += 1;
          this.lastModelSwitchAt = 0;
          this.addLog(
            this.tr('logModelReverted', {
              model: targetModel,
              current: switcher.label || '?',
              attempt: this.consecutiveModelReverts,
              max: maxRetries
            })
          );
          if (this.consecutiveModelReverts >= maxRetries) {
            if (this.settings.stopOnModelUnavailable) {
              this.tripBreaker('model_unavailable', null, 'breakerReasonModelReverted', {
                model: targetModel
              });
              return {
                action: 'tripped',
                reason: 'model_unavailable',
                detail: 'breakerReasonModelReverted',
                model: targetModel
              };
            }
            this.modelUnavailableCooldownUntil = now + MODEL_UNAVAILABLE_SOFT_COOLDOWN_MS;
            this.consecutiveModelReverts = 0;
            this.emitState();
            return {
              action: 'model_unavailable_warn',
              model: targetModel,
              reason: 'breakerReasonModelReverted',
              retryInMs: MODEL_UNAVAILABLE_SOFT_COOLDOWN_MS
            };
          }
        } else if (this.modelSwitchFailures === 0) {
          this.addLog(
            this.tr('logModelMismatch', {
              current: switcher.label || '?',
              model: targetModel
            })
          );
        }
      }

      if (switcher.disabled) {
        return this.handleModelUnavailableFailure(
          now,
          targetModel,
          'breakerReasonModelDisabled',
          'logModelDisabled',
          { model: targetModel, reason: 'switcher_disabled' },
          true
        );
      }

      // If the model menu is ALREADY open (e.g. from a prior interaction), inspect/select directly
      // instead of clicking switcher.el again (which would toggle the menu CLOSED and cause a false failure!).
      const attemptNum = Math.min(maxRetries, this.modelSwitchFailures + 1);
      if (info.openMenu) {
        this.modelGuard = {
          phase: 'selecting',
          targetModel,
          startedAt: now,
          phaseAt: now,
          openAttempts: 1,
          manual: false,
          inspectOnly: false,
          triggerEl: switcher.el
        };
        return this.stepModelGuard(now, turns, searchRoots);
      }

      // Open the model switcher menu to select targetModel
      this.clickFn(switcher.el, this.win, 1, this.randomFn);
      if (
        isBackgroundOrUnfocused(this.doc, this.win) &&
        !(switcher.el.getAttribute && switcher.el.getAttribute('aria-expanded') === 'true') &&
        !findOpenModelMenu(this.doc, this.win, null, switcher.el, targetModel)
      ) {
        this.triggerMainWorldClick(switcher.el, 1, 'model_trigger', switcher.label || 'Model');
      }
      this.modelGuard = {
        phase: 'selecting',
        targetModel,
        startedAt: now,
        phaseAt: now,
        openAttempts: 1,
        manual: false,
        inspectOnly: false,
        triggerEl: switcher.el
      };
      this.setStatus('hudStatusModelSwitching', {
        model: targetModel,
        attempt: attemptNum,
        max: maxRetries
      });
      this.addLog(
        this.tr('logModelSwitchOpen', {
          model: targetModel,
          attempt: attemptNum,
          max: maxRetries
        })
      );
      this.emitState();
      return {
        action: 'model_switch_open',
        model: targetModel,
        currentModel: this.detectedModel,
        element: switcher.el,
        retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
      };
    }

    /**
     * Manual trigger from HUD / Popup: either detect available models on the page (`inspectOnly: true`)
     * or immediately verify & switch to `preferredModel`.
     */
    forceModelCheckOrSwitch(opts) {
      if (!this.doc) return { action: 'noop', reason: 'no_doc' };
      const options = opts || {};
      const inspectOnly = Boolean(options.inspectOnly);
      const currentHref = this.win && this.win.location ? this.win.location.href : this.lastUrl;
      if (isNonChatGeminiUrl(currentHref || this.lastUrl)) {
        return { action: 'noop', reason: 'non_chat_page' };
      }
      if (!inspectOnly && this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'emergency_stop') {
        return { action: 'blocked', reason: 'emergency_stop' };
      }

      const now = this.safeNow();
      const searchRoots = collectSearchRoots(this.doc.body || this.doc, []);
      const turns = getAssistantTurns(this.doc, searchRoots);
      const info = this.detectCurrentModelInfo(searchRoots);

      if (inspectOnly) {
        if (info.openMenu && info.openMenu.options.length > 0) {
          this.updateAvailableModelsFromOptions(info.openMenu.options);
          this.emitState();
          return {
            action: 'model_detected',
            models: this.availableModels.slice(),
            currentModel: this.detectedModel
          };
        }
        if (!info.switcher || info.switcher.disabled) {
          this.emitState();
          return {
            action: 'noop',
            reason: 'model_switcher_not_found',
            currentModel: this.detectedModel
          };
        }
        this.clickFn(info.switcher.el, this.win, 1, this.randomFn);
        if (
          isBackgroundOrUnfocused(this.doc, this.win) &&
          !(info.switcher.el.getAttribute && info.switcher.el.getAttribute('aria-expanded') === 'true') &&
          !findOpenModelMenu(this.doc, this.win, null, info.switcher.el, '')
        ) {
          this.triggerMainWorldClick(info.switcher.el, 1, 'model_trigger', 'Model');
        }
        this.modelGuard = {
          phase: 'selecting',
          targetModel: D.sanitizeModelName(this.settings.preferredModel, ''),
          startedAt: now,
          phaseAt: now,
          openAttempts: 1,
          manual: true,
          inspectOnly: true,
          triggerEl: info.switcher.el
        };
        this.emitState();
        return {
          action: 'model_switch_open',
          inspectOnly: true,
          element: info.switcher.el,
          retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
        };
      }

      const targetModel = D.sanitizeModelName(options.model || this.settings.preferredModel, '');
      if (!targetModel) {
        return { action: 'noop', reason: 'no_preferred_model' };
      }
      if (this.circuitBreaker.tripped && this.circuitBreaker.reasonCode === 'model_unavailable') {
        this.clearBreaker();
      }
      this.modelSwitchFailures = 0;
      this.consecutiveModelReverts = 0;
      this.modelUnavailableCooldownUntil = 0;
      this.lastModelVerifiedAt = 0;

      const rawThinkingLevel = D.sanitizeModelName(this.settings.preferredThinkingLevel, '');
      const targetThinkingLevel =
        typeof D.normalizeThinkingLevelForModel === 'function'
          ? D.normalizeThinkingLevelForModel(targetModel, rawThinkingLevel)
          : rawThinkingLevel;
      const currentTriggerLevel = extractThinkingLevelFromLabel(info.switcher && info.switcher.label);
      const needsThinkingCheck = Boolean(
        targetThinkingLevel &&
          !(currentTriggerLevel && currentTriggerLevel.toLowerCase() === targetThinkingLevel.toLowerCase())
      );

      if (
        info.switcher &&
        !info.switcher.isGeneric &&
        info.switcher.label &&
        D.isModelNameMatch(info.switcher.label, targetModel) &&
        !needsThinkingCheck
      ) {
        this.detectedModel = info.switcher.label;
        if (currentTriggerLevel) this.detectedThinkingLevel = currentTriggerLevel;
        this.modelMismatchActive = false;
        this.lastModelVerifiedAt = now;
        this.addLog(this.tr('logModelVerified', { model: info.switcher.label }));
        this.emitState();
        return { action: 'model_verified', model: info.switcher.label, targetModel };
      }

      if (!info.switcher) {
        // Manual "Switch Now" on narrow viewport where the model button is hidden by responsive CSS:
        // show a gentle localized hint instead of tripping the red ERR model_unavailable breaker.
        if (this.isModelSwitcherHiddenByResponsiveLayout(now, searchRoots)) {
          this.modelSwitchFailures = 0;
          this.modelUnavailableCooldownUntil = 0;
          this.modelDeferredNarrow = true;
          this.setStatus('hudStatusModelManualNarrowHidden');
          this.addLog(this.tr('logModelManualNarrowHidden', { model: targetModel }));
          this.emitToast(
            this.tr('hudToastModelNarrowTitle'),
            this.tr('hudToastModelNarrowDetail'),
            'warn',
            4500
          );
          this.emitState();
          return {
            action: 'noop',
            reason: 'model_switcher_hidden_narrow',
            model: targetModel
          };
        }
        return this.handleModelUnavailableFailure(
          now,
          targetModel,
          'breakerReasonModelNoSwitcher',
          'logModelNoSwitcher',
          { model: targetModel },
          false
        );
      }
      this.modelDeferredNarrow = false;
      if (info.switcher.disabled) {
        return this.handleModelUnavailableFailure(
          now,
          targetModel,
          'breakerReasonModelDisabled',
          'logModelDisabled',
          { model: targetModel, reason: 'switcher_disabled' },
          true
        );
      }

      this.clickFn(info.switcher.el, this.win, 1, this.randomFn);
      if (
        isBackgroundOrUnfocused(this.doc, this.win) &&
        !(info.switcher.el.getAttribute && info.switcher.el.getAttribute('aria-expanded') === 'true') &&
        !findOpenModelMenu(this.doc, this.win, null, info.switcher.el, targetModel)
      ) {
        this.triggerMainWorldClick(info.switcher.el, 1, 'model_trigger', info.switcher.label || 'Model');
      }
      this.modelGuard = {
        phase: 'selecting',
        targetModel,
        startedAt: now,
        phaseAt: now,
        openAttempts: 1,
        manual: true,
        inspectOnly: false,
        triggerEl: info.switcher.el
      };
      this.setStatus('hudStatusModelSwitching', {
        model: targetModel,
        attempt: 1,
        max: Math.max(1, Number(this.settings.maxModelSwitchRetries) || 3)
      });
      this.addLog(
        this.tr('logModelSwitchOpen', {
          model: targetModel,
          attempt: 1,
          max: Math.max(1, Number(this.settings.maxModelSwitchRetries) || 3)
        })
      );
      this.emitState();
      return {
        action: 'model_switch_open',
        manual: true,
        model: targetModel,
        element: info.switcher.el,
        retryInMs: MODEL_SWITCH_OPEN_SETTLE_MS
      };
    }

    detectAntiBotChallenge(turns, searchRoots) {
      if (!this.doc) return null;
      const href = this.win && this.win.location ? String(this.win.location.href || '') : String(this.lastUrl || '');
      if (/google\.[^/]+\/sorry(?:\/|$|\?)|\/recaptcha\/api/i.test(href)) {
        return 'google_sorry_page';
      }
      const antiBotKws =
        (D && Array.isArray(D.ANTI_BOT_KEYWORDS) && D.ANTI_BOT_KEYWORDS) || [
          '流量有異常情況',
          '異常流量',
          'unusual traffic',
          'automated queries',
          'not a robot',
          'verify you are human'
        ];
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);

      // 1. Visible reCAPTCHA / Google sorry iframes or containers
      const captchaNodes = queryAllFromRoots(
        roots,
        'iframe, #recaptcha, .g-recaptcha, .rc-anchor, [data-sitekey]',
        []
      );
      for (const node of captchaNodes) {
        if (!node || isIgnoredAncestor(node)) continue;
        const tag = (node.tagName || '').toUpperCase();
        if (tag === 'IFRAME') {
          const src = String((node.getAttribute && node.getAttribute('src')) || '');
          const title = String((node.getAttribute && node.getAttribute('title')) || '');
          if (!/recaptcha|google\.[^/]+\/sorry|captcha|turnstile/i.test(`${src} ${title}`)) {
            continue;
          }
        }
        if (isElementVisible(node, this.win, this.doc, { relaxHiddenLayout: true })) {
          return 'reCAPTCHA';
        }
      }

      // 2. Visible alert / modal / dialog banners carrying unusual-traffic warnings
      const bannerNodes = queryAllFromRoots(
        roots,
        `${ALERT_COMBINED_SELECTOR}, ${CANCEL_GENERATION_DIALOG_COMBINED}`,
        []
      );
      for (const node of bannerNodes) {
        if (!node || isIgnoredAncestor(node)) continue;
        if (!isElementVisible(node, this.win, this.doc, { relaxHiddenLayout: true })) continue;
        const txt = (node.innerText || node.textContent || '').trim();
        if (!txt || txt.length > 800) continue;
        const hit = D.containsKeyword(txt, antiBotKws);
        if (hit) return hit;
      }

      // 3. Short assistant response or standalone Google interstitial page text (excludes code blocks & HUD)
      const latestText = getLatestResponseText(turns);
      if (latestText && latestText.length <= 420) {
        const hit = D.containsKeyword(latestText, antiBotKws);
        if (hit) return hit;
      }
      if ((!Array.isArray(turns) || turns.length === 0) && this.doc.body) {
        const bodyTxt = (this.doc.body.innerText || this.doc.body.textContent || '').trim();
        if (bodyTxt && bodyTxt.length <= 2400) {
          const hit = D.containsKeyword(bodyTxt, antiBotKws);
          if (hit) return hit;
        }
      }
      return null;
    }

    detectQuotaOrError(turns, searchRoots) {
      if (!this.settings.stopOnQuotaOrError) return null;

      const effectiveQuotaKws = (this.settings.quotaErrorKeywords || []).concat(
        this.settings.customQuotaErrorKeywords || []
      );

      // 1. Check visible alert/toast banners
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      const alertNodes = queryAllFromRoots(roots, ALERT_COMBINED_SELECTOR, []);
      for (const n of alertNodes) {
        if (isIgnoredAncestor(n) || !isElementVisible(n, this.win, this.doc)) continue;
        const txt = (n.innerText || n.textContent || '').trim();
        if (typeof D.isTurnToolLimitContinuePrompt === 'function' && D.isTurnToolLimitContinuePrompt(txt)) {
          continue;
        }
        const hit = D.containsKeyword(txt, effectiveQuotaKws);
        if (hit) return hit;
      }

      // 2. Check latest assistant response only when short/error-like (avoids false positives in long coding/doc replies)
      const latestText = getLatestResponseText(turns);
      if (latestText && latestText.length <= 320) {
        if (typeof D.isTurnToolLimitContinuePrompt === 'function' && D.isTurnToolLimitContinuePrompt(latestText)) {
          return null;
        }
        const hit = D.containsKeyword(latestText, effectiveQuotaKws);
        if (hit) return hit;
      }
      return null;
    }

    /**
     * Detects all recoverable transient Gemini errors:
     * 1) Right-side / inline error badge + reload/retry icon button
     * 2) Error snackbar / toast / alert banner / MCP tool error card
     * 3) Short error assistant response (with optional regenerate/retry button)
     * Hard quota/rate-limit errors are strictly excluded so Layer A trips immediately.
     */
    detectTransientError(turns, searchRoots) {
      if (!this.doc) return null;
      const roots = Array.isArray(searchRoots)
        ? searchRoots
        : collectSearchRoots(this.doc.body || this.doc, []);
      const transientKws =
        (this.settings && this.settings.transientErrorKeywords) ||
        D.DEFAULT_SETTINGS.transientErrorKeywords ||
        [];
      const quotaKws = (
        (this.settings && this.settings.quotaErrorKeywords) ||
        D.DEFAULT_SETTINGS.quotaErrorKeywords ||
        []
      ).concat((this.settings && this.settings.customQuotaErrorKeywords) || []);

      // Pass 1: Explicit error containers / alerts / snackbars / MCP tool error cards
      const errNodes = queryAllFromRoots(roots, TRANSIENT_ERROR_CONTAINER_COMBINED, []);
      for (let i = errNodes.length - 1; i >= 0; i--) {
        const n = errNodes[i];
        if (!n || isIgnoredAncestor(n)) continue;
        if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
        if (!isElementVisible(n, this.win, this.doc, { relaxHiddenLayout: true })) continue;
        const txt = stripIconGlyphsAndLigatures(n.innerText || n.textContent || '');
        if (!txt || txt.length > 280) continue;
        if (D.containsKeyword(txt, quotaKws)) return null;
        const kwHit = D.containsKeyword(txt, transientKws) || D.containsKeyword(txt, SHORT_ERROR_SIGNALS);
        if (kwHit) {
          const retryBtn = findRetryButtonNear(n, this.doc, this.win);
          const dismissBtn = findDismissButtonInside(n, this.doc, this.win);
          return {
            kind: retryBtn ? 'error_banner_with_retry' : 'error_banner',
            detail: kwHit,
            container: n,
            retryBtn,
            dismissBtn
          };
        }
      }

      // Pass 2: Standalone right-side / inline error badge + reload icon button (even without role="alert")
      const standalone = findStandaloneErrorWithReload(this.doc, this.win, roots, turns, this.settings);
      if (standalone) return standalone;

      // Pass 3: Short error assistant turn (e.g. "Something went wrong", "出了点问题", "MCP error")
      if (Array.isArray(turns) && turns.length > 0) {
        const latestTurn = turns[turns.length - 1];
        const latestText = stripIconGlyphsAndLigatures(getLatestResponseText(turns));
        if (latestText && latestText.length <= 320) {
          if (typeof D.isTurnToolLimitContinuePrompt === 'function' && D.isTurnToolLimitContinuePrompt(latestText)) {
            return null;
          }
          if (D.containsKeyword(latestText, quotaKws)) return null;
          const kwHit =
            D.containsKeyword(latestText, transientKws) ||
            (latestText.length <= 24 && !NON_ERROR_RESOLUTION_RE.test(latestText)
              ? D.containsKeyword(latestText, SHORT_ERROR_SIGNALS)
              : null);
          if (kwHit) {
            const retryBtn = findRetryButtonNear(latestTurn, this.doc, this.win);
            return {
              kind: retryBtn ? 'turn_error_with_retry' : 'turn_error',
              detail: kwHit,
              container: latestTurn,
              retryBtn,
              dismissBtn: null
            };
          }
        }
      }

      return null;
    }

    /**
     * Auto-detects transient errors, clicks retry/reload or clears & continues (1..threshold retries),
     * and if errors exceed threshold (default >10 consecutive retries), automatically creates a new branch
     * when `autoBranchOnRepeatedError` is explicitly enabled (or safely trips `repeated_error` breaker).
     */
    stepErrorRecovery(now, turns, searchRoots) {
      if (!this.settings.enabled || !this.settings.autoErrorRecoverEnabled) {
        this.errorContinueFlow = null;
        this.errorBranchFlow = null;
        return null;
      }
      if (this.circuitBreaker.tripped) {
        this.errorContinueFlow = null;
        this.errorBranchFlow = null;
        return null;
      }

      const isBgNow = isBackgroundOrUnfocused(this.doc, this.win);
      const threshold = Math.max(3, Number(this.settings.errorBranchThreshold) || 10);
      const maxBranches = Math.max(1, Number(this.settings.maxErrorBranchesPerTask) || 2);

      // 1. Advance in-progress native Edit -> Update branch flow
      if (this.errorBranchFlow) {
        const bf = this.errorBranchFlow;
        const submitBtn = findEditSubmitButton(this.doc, this.win, searchRoots, bf.userQueryEl);
        if (submitBtn) {
          this.clickFn(submitBtn, this.win, 1, this.randomFn);
          if (isBgNow) {
            this.triggerMainWorldClick(submitBtn, 1, 'error_branch_submit', 'Update');
          }
          this.errorBranchFlow = null;
          this.errorBranchCount += 1;
          this.consecutiveErrorCount = 0;
          this.lastErrorRecoverAt = now;
          this.lastMutationAt = now;
          this.recordAutomatedAction(now);
          this.setStatus('hudStatusErrorBranched', {
            branch: this.errorBranchCount,
            maxBranch: maxBranches
          });
          this.addLog(
            this.tr('logErrorBranchSuccess', {
              method: 'Edit -> Update',
              branch: this.errorBranchCount,
              maxBranch: maxBranches
            })
          );
          this.emitToast(
            this.tr('hudToastErrorBranchCreatedTitle', {
              branch: this.errorBranchCount,
              maxBranch: maxBranches
            }),
            this.tr('hudToastErrorBranchCreatedDetail', { method: 'Edit -> Update' }),
            'success',
            4500
          );
          this.emitState();
          return {
            action: 'error_branch_created',
            method: 'edit_branch',
            branchCount: this.errorBranchCount,
            maxBranches,
            element: submitBtn,
            retryInMs: 600
          };
        }

        const elapsed = now - bf.startedAt;
        if (elapsed < 3200) {
          this.emitState();
          return {
            action: 'wait',
            reason: 'error_branch_awaiting_submit',
            retryInMs: Math.max(200, Math.min(450, 3200 - elapsed))
          };
        }

        // Edit box didn't open or no Update button appeared -> fall back safely
        this.errorBranchFlow = null;
        this.addLog(this.tr('logErrorBranchFailed'));
        this.tripBreaker('repeated_error', null, 'breakerReasonRepeatedError', { max: threshold });
        return { action: 'tripped', reason: 'repeated_error', max: threshold };
      }

      // 2. Advance in-progress error-continue send flow (when error had no Retry button)
      if (this.errorContinueFlow && this.errorContinueFlow.phase === 'sending') {
        const ef = this.errorContinueFlow;
        const settleMs = this.settings.humanPacingEnabled ? 450 : 250;
        const sinceFill = now - ef.phaseAt;
        if (sinceFill < settleMs) {
          this.emitState();
          return {
            action: 'wait',
            reason: 'error_recover_send_settle',
            retryInMs: Math.max(150, settleMs - sinceFill)
          };
        }

        const inputEl =
          ef.inputEl && ef.inputEl.isConnected
            ? ef.inputEl
            : findPromptInput(this.doc, this.win, searchRoots);
        const sendBtn = findSendButton(this.doc, this.win, searchRoots);
        let method = null;
        let targetEl = null;

        if (sendBtn) {
          this.clickFn(sendBtn, this.win, 1, this.randomFn);
          if (!inputEl || readPromptInputText(inputEl).length > 0) {
            this.triggerMainWorldClick(sendBtn, 2, 'send', 'Send');
          }
          method = 'button';
          targetEl = sendBtn;
        } else if (sinceFill < settleMs + STALL_SEND_FALLBACK_MS) {
          if (inputEl && !ef.bgFillRetried) {
            ef.bgFillRetried = true;
            this.triggerMainWorldFillPrompt(inputEl, ef.promptText, false);
          }
          this.emitState();
          return {
            action: 'wait',
            reason: 'error_recover_awaiting_send',
            retryInMs: Math.max(200, Math.min(500, settleMs + STALL_SEND_FALLBACK_MS - sinceFill))
          };
        } else if (inputEl) {
          dispatchEnterKey(inputEl, this.win);
          if (isBgNow || readPromptInputText(inputEl).length > 0) {
            this.triggerMainWorldFillPrompt(inputEl, ef.promptText, true);
          }
          method = 'enter';
          targetEl = inputEl;
        } else {
          this.errorContinueFlow = null;
          return null;
        }

        const isBranchFallback = Boolean(ef.isBranchFallback);
        const promptText = ef.promptText;
        const errQueries = getUserQueries(this.doc, searchRoots);
        this.errorContinueFlow = null;
        this.lastErrorRecoverAt = now;
        this.lastMutationAt = now;
        this.recordAutomatedAction(now);
        if (inputEl && readPromptInputText(inputEl).length > 0) {
          this.pendingPromptSendVerify = {
            promptText,
            inputEl,
            sentAt: now,
            attempts: 0,
            prevQueryCount: errQueries.length,
            fp: computeResponseFingerprint(turns),
            source: 'error_recover'
          };
        } else {
          this.pendingPromptSendVerify = null;
        }

        if (isBranchFallback) {
          this.errorBranchCount += 1;
          this.consecutiveErrorCount = 0;
          this.setStatus('hudStatusErrorBranched', {
            branch: this.errorBranchCount,
            maxBranch: maxBranches
          });
          this.addLog(
            this.tr('logErrorBranchSuccess', {
              method: 'Fresh Continue',
              branch: this.errorBranchCount,
              maxBranch: maxBranches
            })
          );
          this.emitState();
          return {
            action: 'error_branch_created',
            method: 'composer_branch',
            prompt: promptText,
            branchCount: this.errorBranchCount,
            maxBranches,
            element: targetEl,
            retryInMs: 600
          };
        }

        this.emitState();
        return {
          action: 'error_recover_sent',
          prompt: promptText,
          method,
          count: this.consecutiveErrorCount,
          max: threshold,
          element: targetEl,
          retryInMs: this.settings.errorRecoverCooldownMs
        };
      }

      // 3. Detect any active transient error on page
      const errInfo = this.detectTransientError(turns, searchRoots);
      const curFp = computeResponseFingerprint(turns) || '';

      if (!errInfo) {
        // Genuine recovery: no error visible & output progressed to a new turn -> reset counter cleanly
        if (
          this.consecutiveErrorCount > 0 &&
          !this.isGenerating &&
          curFp &&
          this.lastErrorTurnFp &&
          curFp !== this.lastErrorTurnFp
        ) {
          this.consecutiveErrorCount = 0;
          this.lastErrorTurnFp = null;
          this.addLog(this.tr('logErrorRecovered'));
          if (this.statusKey === 'hudStatusErrorRetrying') {
            this.setStatus('hudStatusMonitoring');
          }
          this.emitState();
        }
        return null;
      }

      // Cooldown between error recovery attempts (exponential human backoff when humanPacingEnabled is ON)
      const baseErrorCooldownMs = Math.max(1000, Number(this.settings.errorRecoverCooldownMs) || 3500);
      const cooldownMs = this.settings.humanPacingEnabled
        ? Math.max(baseErrorCooldownMs, this.nextErrorRecoverCooldownMs || baseErrorCooldownMs)
        : baseErrorCooldownMs;
      if (this.lastErrorRecoverAt > 0 && now - this.lastErrorRecoverAt < cooldownMs) {
        const rem = Math.max(200, cooldownMs - (now - this.lastErrorRecoverAt));
        this.emitState();
        return {
          action: 'wait',
          reason: 'error_recover_cooldown',
          detail: errInfo.detail,
          retryInMs: rem
        };
      }

      this.consecutiveErrorCount += 1;
      this.lastErrorRecoverAt = now;
      this.nextErrorRecoverCooldownMs = this.computeEffectiveErrorRecoverCooldownMs(now);
      this.lastErrorTurnFp = curFp || '__error__';

      // 4. Exceeded threshold (default strictly > 10 consecutive error retries!)
      if (this.consecutiveErrorCount > threshold) {
        if (this.settings.autoBranchOnRepeatedError && this.errorBranchCount < maxBranches) {
          this.setStatus('hudStatusErrorBranching', { max: threshold });
          this.addLog(this.tr('logErrorBranchStart', { max: threshold }));

          // Strategy A: Native Gemini "Branch / Fork" button if present
          const nativeBranchBtn = findNativeBranchButton(this.doc, this.win, searchRoots, turns);
          if (nativeBranchBtn) {
            this.clickFn(nativeBranchBtn, this.win, 1, this.randomFn);
            if (isBgNow) {
              this.triggerMainWorldClick(nativeBranchBtn, 1, 'error_branch_native', 'Branch');
            }
            this.errorBranchCount += 1;
            this.consecutiveErrorCount = 0;
            this.lastMutationAt = now;
            this.recordAutomatedAction(now);
            this.setStatus('hudStatusErrorBranched', {
              branch: this.errorBranchCount,
              maxBranch: maxBranches
            });
            this.addLog(
              this.tr('logErrorBranchSuccess', {
                method: 'Branch',
                branch: this.errorBranchCount,
                maxBranch: maxBranches
              })
            );
            this.emitToast(
              this.tr('hudToastErrorBranchCreatedTitle', {
                branch: this.errorBranchCount,
                maxBranch: maxBranches
              }),
              this.tr('hudToastErrorBranchCreatedDetail', { method: 'Branch' }),
              'success',
              4500
            );
            this.emitState();
            return {
              action: 'error_branch_created',
              method: 'native_branch',
              branchCount: this.errorBranchCount,
              maxBranches,
              element: nativeBranchBtn,
              retryInMs: 600
            };
          }

          // Strategy B: Native Gemini Edit on latest <user-query> -> Update to fork a clean new branch (2/2)
          const editTarget = findLatestUserQueryEditButton(this.doc, this.win, searchRoots);
          if (editTarget && editTarget.editBtn) {
            this.clickFn(editTarget.editBtn, this.win, 1, this.randomFn);
            if (isBgNow) {
              this.triggerMainWorldClick(editTarget.editBtn, 1, 'error_branch_edit', 'Edit');
            }
            this.errorBranchFlow = {
              phase: 'editing',
              userQueryEl: editTarget.userQueryEl,
              startedAt: now,
              phaseAt: now,
              attempts: 1
            };
            this.emitState();
            return {
              action: 'error_branch_edit_open',
              element: editTarget.editBtn,
              retryInMs: 450
            };
          }

          // Strategy C: Fallback clean branch continuation prompt in composer (if unlocked & draft-free)
          const inputEl = findPromptInput(this.doc, this.win, searchRoots);
          if (inputEl) {
            const branchPrompt = '继续，刚才该分支连续报错，请从当前进度重新继续';
            const existing = D.normalizeText(readPromptInputText(inputEl));
            if (!existing || existing === D.normalizeText(branchPrompt)) {
              if (errInfo.dismissBtn) {
                this.clickFn(errInfo.dismissBtn, this.win, 1, this.randomFn);
                if (isBgNow) this.triggerMainWorldClick(errInfo.dismissBtn, 1, 'error_dismiss', 'Dismiss');
              }
              this.fillInputFn(inputEl, branchPrompt, this.doc, this.win);
              if (isBgNow) this.triggerMainWorldFillPrompt(inputEl, branchPrompt, false);
              this.errorContinueFlow = {
                phase: 'sending',
                promptText: branchPrompt,
                inputEl,
                phaseAt: now,
                isBranchFallback: true,
                bgFillRetried: false
              };
              this.emitState();
              return {
                action: 'error_branch_fill',
                prompt: branchPrompt,
                element: inputEl,
                retryInMs: 450
              };
            }
          }

          this.addLog(this.tr('logErrorBranchFailed'));
        }

        this.tripBreaker('repeated_error', null, 'breakerReasonRepeatedError', { max: threshold });
        return {
          action: 'tripped',
          reason: 'repeated_error',
          count: this.consecutiveErrorCount,
          max: threshold
        };
      }

      // 5. Within 1..threshold retries: Priority 1 -> click Retry/Reload icon button directly
      if (errInfo.retryBtn) {
        this.clickFn(errInfo.retryBtn, this.win, 1, this.randomFn);
        if (isBgNow) {
          this.triggerMainWorldClick(errInfo.retryBtn, 1, 'error_retry', 'Retry');
        }
        this.recordAutomatedAction(now);
        this.lastMutationAt = now;
        this.setStatus('hudStatusErrorRetrying', {
          count: this.consecutiveErrorCount,
          max: threshold
        });
        this.addLog(
          this.tr('logErrorDetectedRetry', {
            detail: errInfo.detail,
            count: this.consecutiveErrorCount,
            max: threshold
          })
        );
        this.emitToast(
          this.tr('hudToastErrorRetryTitle', {
            count: this.consecutiveErrorCount,
            max: threshold
          }),
          this.tr('hudToastErrorRetryDetail'),
          'warn',
          3600
        );
        this.emitState();
        return {
          action: 'error_recover_retry',
          kind: errInfo.kind,
          detail: errInfo.detail,
          count: this.consecutiveErrorCount,
          max: threshold,
          element: errInfo.retryBtn,
          retryInMs: cooldownMs
        };
      }

      // 6. Priority 2 -> Dismiss error banner (if present) and send "继续" via composer (only when autoContinue is ON)
      if (!this.settings.autoContinue) {
        return null;
      }
      if (errInfo.dismissBtn) {
        this.clickFn(errInfo.dismissBtn, this.win, 1, this.randomFn);
        if (isBgNow) {
          this.triggerMainWorldClick(errInfo.dismissBtn, 1, 'error_dismiss', 'Dismiss');
        }
      }

      const inputEl = findPromptInput(this.doc, this.win, searchRoots);
      if (!inputEl) {
        this.emitState();
        return {
          action: 'wait',
          reason: 'error_recover_no_target',
          detail: errInfo.detail,
          retryInMs: cooldownMs
        };
      }

      const promptText =
        this.settings.missingChipContinuePrompt || D.DEFAULT_SETTINGS.missingChipContinuePrompt || '继续';
      const normExisting = D.normalizeText(readPromptInputText(inputEl));
      const normPrompt = D.normalizeText(promptText);
      if (normExisting && normExisting !== normPrompt && !normPrompt.startsWith(normExisting)) {
        // User has an unsent draft: never count this skipped tick toward the >10 repeated-error threshold
        this.consecutiveErrorCount = Math.max(0, this.consecutiveErrorCount - 1);
        this.addLog(this.tr('logMissingChipDraftSkip', { prompt: promptText }));
        this.emitState();
        return { action: 'skipped', reason: 'error_recover_draft_present' };
      }

      if (normExisting !== normPrompt) {
        this.fillInputFn(inputEl, promptText, this.doc, this.win);
        if (isBgNow) {
          this.triggerMainWorldFillPrompt(inputEl, promptText, false);
        }
      }

      this.errorContinueFlow = {
        phase: 'sending',
        promptText,
        inputEl,
        phaseAt: now,
        isBranchFallback: false,
        bgFillRetried: false
      };
      this.setStatus('hudStatusErrorRetrying', {
        count: this.consecutiveErrorCount,
        max: threshold
      });
      this.addLog(
        this.tr('logErrorDetectedContinue', {
          detail: errInfo.detail,
          count: this.consecutiveErrorCount,
          max: threshold
        })
      );
      this.emitState();
      return {
        action: 'error_recover_fill',
        kind: errInfo.kind,
        detail: errInfo.detail,
        prompt: promptText,
        count: this.consecutiveErrorCount,
        max: threshold,
        element: inputEl,
        retryInMs: this.settings.humanPacingEnabled ? 500 : 300
      };
    }

    findAllowCandidate(clickables) {
      const alwaysMatches = [];
      const singleMatches = [];

      const defaultAlways = this.settings.alwaysAllowKeywords || [];
      const customAlways = this.settings.customAlwaysAllowKeywords || [];
      const singleKws = this.settings.singleAllowKeywords || [];
      const denyKws = this.settings.denyBlacklistKeywords || [];

      for (const item of clickables) {
        if (this.clickedElements.has(item.el)) continue;
        if (hasClickedSiblingButton(item.el, this.clickedElements, this.clickAttempts)) continue;
        if (D.containsKeyword(item.label, denyKws)) continue;

        const lower = D.normalizeText(item.label);
        if (
          lower.includes('cookie') ||
          lower.includes('クッキー') ||
          lower.includes('notification') ||
          lower.includes('通知') ||
          lower.includes('microphone') ||
          lower.includes('マイク') ||
          lower.includes('camera') ||
          lower.includes('カメラ') ||
          lower.includes('location') ||
          lower.includes('位置') ||
          lower.includes('麦克风') ||
          lower.includes('麥克風') ||
          lower.includes('摄像头') ||
          lower.includes('攝影機')
        ) {
          continue;
        }

        const mAlways =
          D.matchButtonLabel(item.label, defaultAlways, {
            maxLen: 72,
            mode: 'exact_or_contains'
          }) ||
          D.matchButtonLabel(item.label, customAlways, {
            maxLen: 80,
            mode: 'exact_or_contains'
          });

        if (mAlways) {
          alwaysMatches.push({ item, match: mAlways, tier: 'always' });
          continue;
        }

        // Only explicit "Always allow" items may be clicked inside role="menu" dropdowns
        if (isInsideMenu(item.el)) continue;

        const mSingle = D.matchButtonLabel(item.label, singleKws, {
          maxLen: 56,
          mode: 'exact_or_prefix'
        });

        if (mSingle) {
          // Non-exact or generic single-word allow (e.g. "Allow", "同意", "允许", "Allow Desktop Commander")
          // requires sibling approval context (e.g. Deny / Cancel / Always Allow nearby)
          const singleKey = D.stripEdgePunctuation(mSingle.keyword);
          const needsSiblingContext = !mSingle.exact || GENERIC_SINGLE_ALLOW_SET.has(singleKey);
          if (!needsSiblingContext || hasSiblingApprovalContext(item.el, this.settings)) {
            singleMatches.push({ item, match: mSingle, tier: 'single' });
          }
        }
      }

      if (this.settings.preferAlwaysAllow && alwaysMatches.length > 0) {
        return alwaysMatches[alwaysMatches.length - 1];
      }
      if (!this.settings.preferAlwaysAllow && singleMatches.length > 0) {
        return singleMatches[singleMatches.length - 1];
      }
      if (alwaysMatches.length > 0) {
        return alwaysMatches[alwaysMatches.length - 1];
      }
      if (this.settings.fallbackSingleAllow && singleMatches.length > 0) {
        return singleMatches[singleMatches.length - 1];
      }
      return null;
    }

    getBgRetryPolicy(kind, currentCount) {
      const maxAttempts = this.doc && this.doc.hidden === true ? MAX_BG_HIDDEN_ATTEMPTS : MAX_BG_CLICK_ATTEMPTS;
      if (currentCount >= maxAttempts) return null;
      const baseDelay = kind === 'allow' ? BG_ALLOW_RETRY_DELAY_MS : BG_CONTINUE_RETRY_DELAY_MS;
      // Fast retry on attempt 2 (2.5s / 3.5s); late background-thaw retries on attempts 3-4 (12s / 15s)
      const delay = currentCount >= MAX_BG_CLICK_ATTEMPTS ? BG_LATE_RETRY_DELAY_MS + (currentCount - MAX_BG_CLICK_ATTEMPTS) * 3000 : baseDelay;
      return { delay, maxAttempts };
    }

    findBgRetryCandidate(kind, visibleSet, now) {
      if (!isBackgroundOrUnfocused(this.doc, this.win) || this.clickAttempts.size === 0) return null;
      for (const [el, entry] of this.clickAttempts.entries()) {
        if (!entry || entry.kind !== kind) continue;
        const policy = this.getBgRetryPolicy(kind, entry.count);
        if (!policy) continue;
        if (!visibleSet.has(el)) continue;
        if (now - entry.lastAttemptAt >= policy.delay) {
          return { el, entry, maxAttempts: policy.maxAttempts };
        }
      }
      return null;
    }

    getNextBgRetryDelayMs(visibleSet, now) {
      if (!isBackgroundOrUnfocused(this.doc, this.win) || this.clickAttempts.size === 0) return 0;
      let minRemaining = 0;
      for (const [el, entry] of this.clickAttempts.entries()) {
        if (!entry) continue;
        const policy = this.getBgRetryPolicy(entry.kind, entry.count);
        if (!policy) continue;
        if (!visibleSet.has(el)) continue;
        const rem = Math.max(100, policy.delay - (now - entry.lastAttemptAt));
        if (minRemaining === 0 || rem < minRemaining) {
          minRemaining = rem;
        }
      }
      return minRemaining;
    }

    findContinueCandidate(clickables, turns, userQueries) {
      // Never auto-click Continue / Yes on pages without at least one assistant turn
      if (!Array.isArray(turns) || turns.length === 0) return null;
      const queries = Array.isArray(userQueries) ? userQueries : [];
      if (hasPendingUserQueryAfterLatestTurn(turns, queries)) return null;

      const defaultCont = this.settings.continueKeywords || [];
      const customCont = this.settings.customContinueKeywords || [];
      const denyKws = this.settings.denyBlacklistKeywords || [];
      const latestTurn = turns[turns.length - 1];
      const matches = [];

      for (const item of clickables) {
        if (this.clickedElements.has(item.el)) continue;
        if (isInsideMenu(item.el) || isInsideModalDialog(item.el)) continue;
        if (D.containsKeyword(item.label, denyKws)) continue;
        if (isInsideOlderTurn(item.el, turns)) continue;
        if (queries.length > 0 && isBeforeLatestUserQuery(item.el, queries)) continue;

        // Strict exact match for built-in continue keywords so normal follow-up chips
        // (e.g. "继续优化性能" / "Continue exploring options") are NEVER mis-clicked.
        const mDefault = D.matchButtonLabel(item.label, defaultCont, {
          maxLen: 36,
          mode: 'exact'
        });
        if (mDefault) {
          const matchedKey = D.stripEdgePunctuation(mDefault.keyword);
          // Protect generic affirmative words ("Yes", "确认", "好的") from clicking unrelated page controls,
          // surveys, or dialogs: must be an explicit Gemini follow-up chip or inside the latest assistant turn
          // AND must not have a negative sibling.
          if (GENERIC_AFFIRMATIVE_CONTINUE_SET.has(matchedKey)) {
            const isChipOrInLatestTurn =
              isFollowUpChipElement(item.el, item.label) ||
              Boolean(latestTurn && containsDeep(latestTurn, item.el));
            if (!isChipOrInLatestTurn || hasNegativeSiblingInGroup(item.el)) {
              continue;
            }
          }
          matches.push({ item, match: mDefault });
          continue;
        }

        const mCustom = D.matchButtonLabel(item.label, customCont, {
          maxLen: 80,
          mode: 'exact_or_contains'
        });

        if (mCustom) {
          matches.push({ item, match: mCustom });
        }
      }

      if (matches.length === 0) return null;
      return matches[matches.length - 1];
    }

    inspectVisibleButtons() {
      if (!this.doc) return [];
      const clickables = collectClickableElements(this.doc, this.win);
      const seenLabels = new Set();
      const out = [];
      // Traverse bottom-to-top so newest chat buttons (approval cards, Yes/继续 chips) appear first
      for (let i = clickables.length - 1; i >= 0; i--) {
        const item = clickables[i];
        const txt = item.label.replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 72) continue;
        const key = txt.toLowerCase();
        if (seenLabels.has(key)) continue;
        seenLabels.add(key);
        out.push({ text: txt, el: item.el });
        if (out.length >= 25) break;
      }
      return out;
    }

    addCustomKeyword(kind, text) {
      const cleaned = (text || '').trim();
      if (!cleaned) return false;
      if (kind === 'allow') {
        const next = D.parseKeywordInput(
          this.settings.customAlwaysAllowKeywords.concat([cleaned]).join('\n')
        );
        this.updateSettings({ customAlwaysAllowKeywords: next }, true);
        this.addLog(`➕ 已添加自定义允许词：「${cleaned}」`);
      } else {
        const next = D.parseKeywordInput(
          this.settings.customContinueKeywords.concat([cleaned]).join('\n')
        );
        this.updateSettings({ customContinueKeywords: next }, true);
        this.addLog(`➕ 已添加自定义继续词：「${cleaned}」`);
      }
      this.emitState();
      return true;
    }

    /**
     * Marks any currently visible continue candidates as already seen so restored/navigated
     * chats in background or secondary browser windows do not auto-click stale history chips.
     */
    markExistingContinueCandidatesSeen() {
      if (!this.doc) return 0;
      const searchRoots = collectSearchRoots(this.doc.body || this.doc, []);
      const turns = getAssistantTurns(this.doc, searchRoots);
      const userQueries = getUserQueries(this.doc, searchRoots);
      const now = typeof this.now === 'function' ? this.now() : Date.now();
      if (this.detectGenerating(searchRoots, turns, now, userQueries)) return 0;
      const initialFp = computeResponseFingerprint(turns);
      if (initialFp) {
        this.initialStaleTurnFp = initialFp;
      }
      const clickables = collectClickableElements(this.doc, this.win, searchRoots);
      let count = 0;
      let guard = 0;
      while (guard < 20) {
        guard += 1;
        const hit = this.findContinueCandidate(clickables, turns, userQueries);
        if (!hit) break;
        this.trackClicked(hit.item.el);
        count += 1;
      }
      return count;
    }

    /**
     * Fallback auto-continue when Gemini finishes a multi-step response asking to proceed
     * or hits an output truncation cue, but forgets to render the bottom-right recommended chip.
     */
    stepMissingChipContinue(now, turns, searchRoots, userQueries) {
      if (!this.settings.enabled || !this.settings.autoContinue || !this.settings.autoTypeContinueWhenNoChip) {
        this.missingChipContinue = null;
        return null;
      }
      if (!Array.isArray(turns) || turns.length === 0) {
        this.missingChipContinue = null;
        return null;
      }
      const queries = Array.isArray(userQueries) ? userQueries : [];
      if (
        hasPendingUserQueryAfterLatestTurn(turns, queries) ||
        this.manualStopBlocked ||
        hasUserStoppedResponseNotice(this.doc, this.win, searchRoots, turns, queries)
      ) {
        this.missingChipContinue = null;
        return null;
      }

      const fp = computeResponseFingerprint(turns);
      const contentFp = computeContentFingerprint(turns);
      if (!fp) {
        this.missingChipContinue = null;
        return null;
      }

      // 1. Advance an in-progress missing-chip send phase
      if (this.missingChipContinue && this.missingChipContinue.phase === 'sending') {
        const mc = this.missingChipContinue;
        if (mc.fp !== fp) {
          this.missingChipContinue = null;
          return null;
        }
        const settleMs =
          this.humanPreClickDelay && this.settings.humanPacingEnabled
            ? (mc.sendSettleMs || 950)
            : (this.settings.humanPacingEnabled ? 450 : 250);
        const sinceFill = now - mc.phaseAt;
        if (sinceFill < settleMs) {
          this.emitState();
          return {
            action: 'wait',
            reason: 'missing_chip_send_settle',
            retryInMs: Math.max(150, settleMs - sinceFill)
          };
        }

        const inputEl =
          mc.inputEl && mc.inputEl.isConnected
            ? mc.inputEl
            : findPromptInput(this.doc, this.win, searchRoots);
        const sendBtn = findSendButton(this.doc, this.win, searchRoots);
        const isBgNow = isBackgroundOrUnfocused(this.doc, this.win);
        let method = null;
        let targetEl = null;

        if (sendBtn) {
          this.clickFn(sendBtn, this.win, 1, this.randomFn);
          if (!inputEl || readPromptInputText(inputEl).length > 0) {
            this.triggerMainWorldClick(sendBtn, 2, 'send', 'Send');
          }
          method = 'button';
          targetEl = sendBtn;
        } else if (sinceFill < settleMs + STALL_SEND_FALLBACK_MS) {
          if (inputEl && !mc.bgFillRetried) {
            mc.bgFillRetried = true;
            this.triggerMainWorldFillPrompt(inputEl, mc.promptText, false);
          }
          this.emitState();
          return {
            action: 'wait',
            reason: 'missing_chip_awaiting_send',
            retryInMs: Math.max(200, Math.min(500, settleMs + STALL_SEND_FALLBACK_MS - sinceFill))
          };
        } else if (inputEl) {
          dispatchEnterKey(inputEl, this.win);
          if (isBgNow || readPromptInputText(inputEl).length > 0) {
            this.triggerMainWorldFillPrompt(inputEl, mc.promptText, true);
          }
          method = 'enter';
          targetEl = inputEl;
        } else {
          this.missingChipContinue = null;
          return null;
        }

        const promptText = mc.promptText;
        this.missingChipContinue = null;
        this.handledFallbackTurnFps.add(fp);
        this.lastContinueClickAt = now;
        this.recordAutomatedAction(now);
        this.nextContinueCooldownMs = this.computeEffectiveContinueCooldownMs(now);
        this.lastContinueFingerprint = fp;
        this.lastContinueContentFingerprint = contentFp;
        this.taskContinueCount += 1;
        this.pageContinueCount += 1;
        this.stats.continueCount += 1;
        this.resetStallMonitor(true);
        this.lastMutationAt = now;
        const textRemainsAfterSend = Boolean(inputEl && readPromptInputText(inputEl).length > 0);
        if (textRemainsAfterSend) {
          this.pendingPromptSendVerify = {
            promptText,
            inputEl,
            sentAt: now,
            attempts: 0,
            prevQueryCount: queries.length,
            fp,
            source: 'missing_chip'
          };
        } else {
          this.pendingPromptSendVerify = null;
        }
        if (this.onStatsSave) this.onStatsSave(this.stats, { continue: 1 });

        this.setStatus('hudStatusMissingChipSent', {
          prompt: promptText,
          task: this.taskContinueCount,
          max: this.settings.maxContinuesPerTask
        });
        this.addLog(
          this.tr('logMissingChipSent', {
            prompt: promptText,
            task: this.taskContinueCount,
            max: this.settings.maxContinuesPerTask
          })
        );
        this.emitToast(
          this.tr('hudToastMissingChipTitle', {
            prompt: promptText,
            task: this.taskContinueCount,
            max: this.settings.maxContinuesPerTask
          }),
          this.tr('hudToastMissingChipDetail', { prompt: promptText }),
          'success',
          3800
        );
        this.emitState();
        return {
          action: 'missing_chip_sent',
          prompt: promptText,
          method,
          element: targetEl,
          taskContinueCount: this.taskContinueCount,
          dailyContinueCount: this.stats.continueCount,
          pendingRetryInMs: textRemainsAfterSend ? 1300 : 0
        };
      }

      // 2. Do not auto-type into initial historical chats or turns already handled
      if (this.initialStaleTurnFp === fp || this.handledFallbackTurnFps.has(fp)) {
        this.missingChipContinue = null;
        return null;
      }
      if (this.suppressInitialContinueUntil > 0 && now < this.suppressInitialContinueUntil) {
        this.initialStaleTurnFp = fp;
        this.missingChipContinue = null;
        return null;
      }

      const latestText = getLatestResponseText(turns);
      if (!latestText) {
        this.missingChipContinue = null;
        return null;
      }
      const tail = latestText.slice(-600);
      const turnToolLimitCue =
        typeof D.isTurnToolLimitContinuePrompt === 'function'
          ? D.isTurnToolLimitContinuePrompt(tail)
          : null;
      const effectiveTruncKws = (this.settings.truncationCueKeywords || []).concat(
        this.settings.customTruncationCueKeywords || []
      );
      const effectiveCompletionKws = (this.settings.completionCueKeywords || []).concat(
        this.settings.customCompletionCueKeywords || []
      );
      const truncCue = D.containsKeyword(tail, effectiveTruncKws) || turnToolLimitCue;
      const explicitReplyContinue = Boolean(MISSING_CHIP_CONTINUE_RE.test(tail));
      const politeClosing =
        !truncCue &&
        !explicitReplyContinue &&
        Boolean(D.containsKeyword(tail, POLITE_CLOSING_EXCLUSION_CUES));
      if (politeClosing) {
        this.missingChipContinue = null;
        return null;
      }
      const promptCue =
        D.containsKeyword(tail, MISSING_CHIP_CONTINUE_CUES) ||
        (explicitReplyContinue ? 'reply_continue' : null);
      if (!truncCue && !promptCue) {
        this.missingChipContinue = null;
        return null;
      }

      // Layer F: Completion cue guard
      if (this.settings.stopOnCompletionCues) {
        const doneCue = D.containsKeyword(tail, effectiveCompletionKws);
        const hasStrongOverride = Boolean(
          truncCue ||
            explicitReplyContinue ||
            D.containsKeyword(tail, [
              '是否继续',
              '要我继续',
              '继续下一步',
              '回复继续',
              '回复「继续」',
              '回我继续',
              '回我「继续」',
              '请直接回复',
              '请确认',
              '确认后继续',
              '确认后我',
              '是否现在执行',
              '需要我立即',
              '是否繼續',
              '要我繼續',
              '繼續下一步',
              '回覆繼續',
              '回覆「繼續」',
              '回我繼續',
              '回我「繼續」',
              'would you like me to continue',
              'shall i proceed',
              'should i continue',
              'ready for the next step',
              'reply "continue"'
            ])
        );
        if (doneCue && !hasStrongOverride) {
          this.handledFallbackTurnFps.add(fp);
          this.missingChipContinue = null;
          this.setStatus('hudStatusSkippedCompletion', { cue: doneCue });
          this.addLog(`🛡️ 检测到完工信号「${doneCue}」，跳过自动补发继续`);
          this.emitState();
          return { action: 'skipped', reason: 'completion_cue', keyword: doneCue };
        }
      }

      const promptText = this.settings.missingChipContinuePrompt || D.DEFAULT_SETTINGS.missingChipContinuePrompt || '继续';
      const baseDelayMs = Math.max(1000, Number(this.settings.missingChipContinueDelayMs) || 4000);

      if (!this.missingChipContinue || this.missingChipContinue.fp !== fp) {
        const extraJitter =
          this.humanPreClickDelay && this.settings.humanPacingEnabled
            ? this.pickHumanDelay(1000, 2800, 0.2) + this.getBurstExtraDelayMs(now)
            : 0;
        this.missingChipContinue = {
          phase: 'waiting',
          fp,
          contentFp,
          firstSeenAt: now,
          phaseAt: now,
          targetDelayMs: baseDelayMs + extraJitter,
          sendSettleMs:
            this.humanPreClickDelay && this.settings.humanPacingEnabled
              ? this.pickHumanDelay(800, 1700, 0.1)
              : (this.settings.humanPacingEnabled ? 450 : 250),
          cue: truncCue || promptCue,
          promptText,
          inputEl: null
        };
      }

      const delayMs = this.missingChipContinue.targetDelayMs || baseDelayMs;
      const waitedMs = now - this.missingChipContinue.firstSeenAt;
      if (waitedMs < delayMs) {
        const remMs = Math.max(200, delayMs - waitedMs);
        const remSec = Math.max(1, Math.ceil(remMs / 1000));
        this.setStatus('hudStatusMissingChipWaiting', { sec: remSec, prompt: promptText });
        this.emitState();
        return {
          action: 'wait',
          reason: 'missing_chip_grace',
          cue: this.missingChipContinue.cue,
          retryInMs: Math.min(1500, remMs)
        };
      }

      // Layer C: Per-task cap
      if (this.taskContinueCount >= this.settings.maxContinuesPerTask) {
        this.missingChipContinue = null;
        this.tripBreaker('task_limit', null, 'breakerReasonTaskLimit', {
          task: this.taskContinueCount,
          max: this.settings.maxContinuesPerTask
        });
        return { action: 'tripped', reason: 'task_limit' };
      }

      // Layer D: Daily cap
      if (this.settings.dailyContinueLimit > 0 && this.stats.continueCount >= this.settings.dailyContinueLimit) {
        this.missingChipContinue = null;
        this.tripBreaker('daily_limit', null, 'breakerReasonDailyLimit', {
          daily: this.stats.continueCount,
          cap: this.settings.dailyContinueLimit
        });
        return { action: 'tripped', reason: 'daily_limit' };
      }

      // Layer E: Cooldown
      const effectiveContinueCooldown =
        this.lastContinueClickAt > 0
          ? Math.max(this.settings.continueCooldownMs, this.nextContinueCooldownMs || this.settings.continueCooldownMs)
          : 0;
      if (this.lastContinueClickAt > 0 && now - this.lastContinueClickAt < effectiveContinueCooldown) {
        this.emitState();
        const rawCooldown = effectiveContinueCooldown - (now - this.lastContinueClickAt);
        const safeRetry = Number.isFinite(rawCooldown) ? Math.max(150, Math.min(60000, Math.round(rawCooldown))) : 1000;
        return {
          action: 'wait',
          reason: 'cooldown',
          retryInMs: safeRetry
        };
      }

      // Layer G: Stagnant / repeated output guard
      const isDomUnchanged = Boolean(this.lastContinueFingerprint && fp === this.lastContinueFingerprint);
      const isRepeatedReply = Boolean(
        this.lastContinueContentFingerprint && contentFp === this.lastContinueContentFingerprint
      );
      if (this.settings.stopOnStagnantOutput && (isDomUnchanged || isRepeatedReply)) {
        this.missingChipContinue = null;
        this.stagnantCount += 1;
        this.tripBreaker('stagnant_output', null, 'breakerReasonStagnant');
        return { action: 'tripped', reason: 'stagnant_output' };
      }

      const inputEl = findPromptInput(this.doc, this.win, searchRoots);
      if (!inputEl) {
        return null;
      }

      // Protect any unsent draft text the user is currently typing
      const existingText = readPromptInputText(inputEl);
      const normPrompt = D.normalizeText(promptText);
      const normExisting = D.normalizeText(existingText);
      if (normExisting && normExisting !== normPrompt && !normPrompt.startsWith(normExisting)) {
        this.handledFallbackTurnFps.add(fp);
        this.missingChipContinue = null;
        this.addLog(this.tr('logMissingChipDraftSkip', { prompt: promptText }));
        this.emitState();
        return { action: 'skipped', reason: 'missing_chip_draft_present' };
      }

      if (normExisting !== normPrompt) {
        this.fillInputFn(inputEl, promptText, this.doc, this.win);
        if (isBackgroundOrUnfocused(this.doc, this.win)) {
          this.triggerMainWorldFillPrompt(inputEl, promptText, false);
        }
      }

      this.missingChipContinue.phase = 'sending';
      this.missingChipContinue.phaseAt = now;
      this.missingChipContinue.inputEl = inputEl;
      this.emitState();
      return {
        action: 'missing_chip_fill',
        prompt: promptText,
        element: inputEl,
        retryInMs: this.settings.humanPacingEnabled ? 500 : 300
      };
    }

    /**
     * Post-send 1.2s verification & retry: if an automated prompt ("继续" / stall recover / error recover)
     * is still sitting unsent inside the composer after 1.2s (no generation, no new <user-query>,
     * and the exact same prompt remains in the box), re-trigger Send + MAIN-world atomic fill+send
     * up to 2 times without double-counting stats.
     */
    stepPendingPromptSendVerify(now, turns, searchRoots, userQueries) {
      const v = this.pendingPromptSendVerify;
      if (!v) return null;
      if (
        !this.settings.enabled ||
        this.circuitBreaker.tripped ||
        (v.source === 'missing_chip' && !this.settings.autoContinue)
      ) {
        this.pendingPromptSendVerify = null;
        return null;
      }
      const queries = Array.isArray(userQueries) ? userQueries : [];
      const currentFp = computeResponseFingerprint(turns);
      if (
        this.isGenerating ||
        this.manualStopBlocked ||
        hasPendingUserQueryAfterLatestTurn(turns, queries) ||
        queries.length > v.prevQueryCount ||
        (v.fp && currentFp && currentFp !== v.fp) ||
        hasUserStoppedResponseNotice(this.doc, this.win, searchRoots, turns, queries)
      ) {
        this.pendingPromptSendVerify = null;
        return null;
      }

      const inputEl =
        v.inputEl && v.inputEl.isConnected
          ? v.inputEl
          : findPromptInput(this.doc, this.win, searchRoots);
      if (!inputEl) {
        this.pendingPromptSendVerify = null;
        return null;
      }

      const curText = readPromptInputText(inputEl);
      const normCur = D.normalizeText(curText);
      const normPrompt = D.normalizeText(v.promptText);
      if (!normCur || normCur !== normPrompt) {
        // Composer was cleared (sent!) or user edited the draft -> stop verifying
        this.pendingPromptSendVerify = null;
        return null;
      }

      const elapsed = now - v.sentAt;
      if (elapsed < 1200) {
        return null;
      }

      if (v.attempts >= 2) {
        this.pendingPromptSendVerify = null;
        return null;
      }

      v.attempts += 1;
      v.sentAt = now;
      v.inputEl = inputEl;

      const sendBtn = findSendButton(this.doc, this.win, searchRoots);
      let method = 'enter';
      let targetEl = inputEl;
      if (sendBtn) {
        this.clickFn(sendBtn, this.win, v.attempts + 1, this.randomFn);
        method = 'button';
        targetEl = sendBtn;
      } else {
        dispatchEnterKey(inputEl, this.win);
      }

      if (readPromptInputText(inputEl).length > 0) {
        this.triggerMainWorldFillPrompt(inputEl, v.promptText, true);
      }
      this.lastMutationAt = now;
      this.addLog(`🔁 检测到「${v.promptText}」滞留在输入框，自动补发 (${v.attempts}/2)`);
      this.emitState();
      return {
        action: 'prompt_send_retry',
        prompt: v.promptText,
        method,
        attempt: v.attempts,
        max: 2,
        element: targetEl,
        pendingRetryInMs: v.attempts < 2 ? 1300 : 0
      };
    }

    /**
     * Single scan tick. Returns an action descriptor for deterministic testing & debugging.
     */
    scanOnce() {
      if (!this.doc) return { action: 'noop', reason: 'no_doc' };

      const now = this.safeNow();
      this.sanitizeTimestamps(now);
      this.pruneDisconnectedTrackedNodes();
      this.boundTrackingSets(500);

      // SPA URL change check
      const currentHref = this.win && this.win.location ? this.win.location.href : this.lastUrl;
      if (currentHref && currentHref !== this.lastUrl) {
        this.onConversationChange(currentHref);
      }

      this.isNonChatPage = isNonChatGeminiUrl(currentHref || this.lastUrl);
      if (this.isNonChatPage) {
        this.isGenerating = false;
        this.resetStallMonitor(true);
        this.stopSilentAudioKeepalive();
        this.emitState();
        return { action: 'noop', reason: 'non_chat_page' };
      }

      this.ensureTodayStats();
      const searchRoots = collectSearchRoots(this.doc.body || this.doc, []);
      const turns = getAssistantTurns(this.doc, searchRoots);
      const userQueries = getUserQueries(this.doc, searchRoots);
      const pendingUserQuery = hasPendingUserQueryAfterLatestTurn(turns, userQueries);
      this.isGenerating = this.detectGenerating(searchRoots, turns, now, userQueries);
      if (this.manualStopBlocked) {
        const currentFpForStop = computeResponseFingerprint(turns);
        const newQueryArrived = userQueries.length > this.manualStopUserQueryCount;
        const newGenerationResumed =
          this.isGenerating &&
          (now - this.manualStopAt >= 2500 ||
            (currentFpForStop && this.manualStopTurnFp && currentFpForStop !== this.manualStopTurnFp));
        if (newQueryArrived || newGenerationResumed) {
          this.manualStopBlocked = false;
          this.manualStopAt = 0;
          this.manualStopTurnFp = null;
          this.manualStopUserQueryCount = 0;
        }
      }
      if (this.isGenerating) {
        this.suppressInitialContinueUntil = 0;
        this.initialStaleTurnFp = null;
        this.missingChipContinue = null;
        this.pendingPromptSendVerify = null;
      }

      // Emergency stop, anti-bot challenge & hard model-unavailable error block EVERYTHING (Allow, Continue & Recovery)
      if (
        this.circuitBreaker.tripped &&
        (this.circuitBreaker.reasonCode === 'emergency_stop' ||
          this.circuitBreaker.reasonCode === 'model_unavailable' ||
          this.circuitBreaker.reasonCode === 'anti_bot')
      ) {
        if (this.modelGuard && this.modelGuard.manual && this.modelGuard.inspectOnly) {
          const inspectRes = this.stepModelGuard(now, turns, searchRoots);
          if (inspectRes) return inspectRes;
        }
        this.detectCurrentModelInfo(searchRoots);
        this.resetStallMonitor(true);
        this.emitState();
        return { action: 'blocked', reason: this.circuitBreaker.reasonCode };
      }

      // Allow an explicit user-triggered "Resume Now" (manual force-recovery) to finish even if auto-monitoring is paused
      if (this.stallRecovery && this.stallRecovery.manual) {
        const manualRes = this.stepStallRecovery(now, turns, searchRoots, {
          stalled: false,
          elapsedMs: this.stallElapsedMs,
          fp: this.stallFingerprint,
          recovering: true
        });
        if (manualRes) return manualRes;
      }

      // Allow an explicit user-triggered model detection or manual switch to finish even if auto-monitoring is paused
      if (this.modelGuard && this.modelGuard.manual) {
        const manualModelRes = this.stepModelGuard(now, turns, searchRoots);
        if (manualModelRes) return manualModelRes;
      }

      if (!this.settings.enabled) {
        this.detectCurrentModelInfo(searchRoots);
        this.resetStallMonitor(true);
        this.stopSilentAudioKeepalive();
        this.emitState();
        return { action: 'noop', reason: 'disabled' };
      }

      if (this.silentAudio) {
        const wantAudio = Boolean(
          this.settings.enabled &&
            this.settings.backgroundMode &&
            this.settings.silentAudioKeepalive &&
            !this.isNonChatPage &&
            !(this.circuitBreaker && this.circuitBreaker.tripped)
        );
        if (wantAudio !== this.silentAudio.wanted) {
          this.syncSilentAudioKeepalive();
        }
      }

      const clickables = collectClickableElements(this.doc, this.win, searchRoots);
      const visibleSet = new Set(clickables.map((c) => c.el));
      const connectingText = this.detectConnectingStatus(searchRoots, turns, userQueries);
      const isWaiting = Boolean(this.isGenerating || connectingText);

      // Prune clicked elements that are no longer visible/mounted so Angular-recycled
      // DOM buttons can be clicked again in subsequent prompts without double-clicking live ones.
      if (this.clickedElements.size > 0) {
        for (const prevEl of Array.from(this.clickedElements)) {
          if (!visibleSet.has(prevEl)) {
            this.clickedElements.delete(prevEl);
          }
        }
      }
      if (this.clickAttempts.size > 0) {
        for (const prevEl of Array.from(this.clickAttempts.keys())) {
          if (!visibleSet.has(prevEl)) {
            this.clickAttempts.delete(prevEl);
          }
        }
      }

      // 0. Anti-Bot / Unusual Traffic / CAPTCHA instant circuit breaker (halts BEFORE any Allow or Continue click!)
      const antiBotHit = this.detectAntiBotChallenge(turns, searchRoots);
      if (antiBotHit) {
        this.pendingHumanAction = null;
        this.missingChipContinue = null;
        this.addLog(this.tr('logAntiBotTripped', { kw: antiBotHit }));
        this.tripBreaker('anti_bot', null, 'breakerReasonAntiBot');
        return { action: 'tripped', reason: 'anti_bot', keyword: antiBotHit };
      }

      // 1. Check MCP Permission Allow first (works even while Gemini turn is paused mid-generation!)
      if (this.settings.autoAllow) {
        const allowElapsed = now - this.lastAllowClickAt;
        const effectiveAllowCooldown =
          this.lastAllowClickAt > 0
            ? Math.max(this.settings.allowCooldownMs, this.nextAllowCooldownMs || this.settings.allowCooldownMs)
            : 0;
        if (allowElapsed >= effectiveAllowCooldown) {
          const allowHit = this.findAllowCandidate(clickables);
          if (allowHit) {
            const allowPaceWait = this.stepHumanPreClickDelay('allow', allowHit.item.el, now, '');
            if (allowPaceWait) {
              return allowPaceWait;
            }
            this.trackClicked(allowHit.item.el);
            this.trackClickAttempt(allowHit.item.el, {
              kind: 'allow',
              count: 1,
              lastAttemptAt: now,
              label: allowHit.item.label,
              tier: allowHit.tier
            });
            this.lastAllowClickAt = now;
            this.recordAutomatedAction(now);
            this.nextAllowCooldownMs = this.computeEffectiveAllowCooldownMs(now);
            this.pageAllowCount += 1;
            this.stats.allowCount += 1;
            this.resetStallMonitor(true);
            if (this.onStatsSave) this.onStatsSave(this.stats, { allow: 1 });
            this.clickFn(allowHit.item.el, this.win, 1, this.randomFn);
            const isBgNow = isBackgroundOrUnfocused(this.doc, this.win);
            if (isBgNow) {
              this.triggerMainWorldClick(allowHit.item.el, 1, 'allow', allowHit.item.label);
            }
            const tag = allowHit.tier === 'always' ? '始终允许' : '允许';
            const bgTag = isBgNow ? ' [后台]' : '';
            this.setStatus('hudStatusClickedAllow', { label: allowHit.item.label });
            this.addLog(`✅ 自动点击[${tag}]${bgTag}：「${allowHit.item.label}」`);
            this.emitToast(
              this.tr('hudToastAllowTitle'),
              this.tr('hudToastAllowDetail', { label: allowHit.item.label }),
              'info',
              3200
            );
            this.emitState();
            return {
              action: 'clicked_allow',
              tier: allowHit.tier,
              label: allowHit.item.label,
              element: allowHit.item.el,
              pendingRetryInMs: isBgNow ? BG_ALLOW_RETRY_DELAY_MS : 0
            };
          }

          // Background click safety retry: if a previously clicked permission button failed to dismiss while hidden
          const allowRetry = this.findBgRetryCandidate('allow', visibleSet, now);
          if (allowRetry) {
            allowRetry.entry.count += 1;
            allowRetry.entry.lastAttemptAt = now;
            this.lastAllowClickAt = now;
            this.recordAutomatedAction(now);
            this.nextAllowCooldownMs = this.computeEffectiveAllowCooldownMs(now);
            this.resetStallMonitor(true);
            this.clickFn(allowRetry.el, this.win, allowRetry.entry.count, this.randomFn);
            const mainWorldEscalated = this.triggerMainWorldClick(
              allowRetry.el,
              allowRetry.entry.count,
              'allow',
              allowRetry.entry.label
            );
            const maxRetry = allowRetry.maxAttempts || MAX_BG_CLICK_ATTEMPTS;
            this.setStatus('hudStatusRetryClick', {
              label: allowRetry.entry.label,
              attempt: allowRetry.entry.count,
              max: maxRetry
            });
            this.addLog(
              mainWorldEscalated
                ? this.tr('logMainWorldRetry', {
                    label: allowRetry.entry.label,
                    attempt: allowRetry.entry.count,
                    max: maxRetry
                  })
                : `🔁 后台重试点击允许：「${allowRetry.entry.label}」 (${allowRetry.entry.count}/${maxRetry})`
            );
            this.emitState();
            return {
              action: 'retried_allow',
              tier: allowRetry.entry.tier,
              label: allowRetry.entry.label,
              attempt: allowRetry.entry.count,
              mainWorldEscalated,
              element: allowRetry.el,
              pendingRetryInMs: this.getNextBgRetryDelayMs(visibleSet, now)
            };
          }
        } else {
          const pendingAllow = this.findAllowCandidate(clickables);
          if (pendingAllow) {
            this.emitState();
            const rawWait = effectiveAllowCooldown - allowElapsed;
            const safeRetry = Number.isFinite(rawWait) ? Math.max(100, Math.min(60000, Math.round(rawWait))) : 500;
            return {
              action: 'wait',
              reason: 'allow_cooldown',
              retryInMs: safeRetry
            };
          }
        }
      }

      // Track connection / generation stall timeout (auto-recovers via stop + "继续", or fires desktop alert)
      const stallInfo = this.updateStallMonitor(now, turns, isWaiting, connectingText);
      const recoverResult = this.stepStallRecovery(now, turns, searchRoots, stallInfo);
      if (recoverResult) {
        return recoverResult;
      }
      this.maybeTriggerStallAlert(now, stallInfo);

      // If a cancel-generation confirmation modal is still open (e.g. after recovery timed out or user clicked Stop),
      // pause idle automation so we never type/send or switch models behind the modal overlay.
      if (findCancelGenerationDialog(this.doc, this.win, searchRoots)) {
        this.emitState();
        return { action: 'wait', reason: 'cancel_dialog_open', retryInMs: 800 };
      }

      // Post-send 1.2s verification: if an automated prompt ("继续" etc.) is still sitting unsent in composer, retry send cleanly
      if (!isWaiting && this.pendingPromptSendVerify) {
        const sendRetryRes = this.stepPendingPromptSendVerify(now, turns, searchRoots, userQueries);
        if (sendRetryRes) {
          return sendRetryRes;
        }
      }

      // If a model switch verification is actively in progress, advance it first so
      // model-switch snackbar errors (e.g. "reached your limit for Pro") are attributed to model_unavailable.
      if (!isWaiting && !pendingUserQuery && this.modelGuard) {
        const activeModelResult = this.stepModelGuard(now, turns, searchRoots);
        if (activeModelResult) {
          return activeModelResult;
        }
      }

      // Layer A: Hard Quota / Rate-limit Detection (always trips immediately before any error retry)
      if (!this.circuitBreaker.tripped) {
        const earlyQuotaHit = this.detectQuotaOrError(turns, searchRoots);
        if (earlyQuotaHit) {
          this.tripBreaker('quota_error', null, 'breakerReasonQuotaError', { kw: earlyQuotaHit });
          return { action: 'tripped', reason: 'quota_error', keyword: earlyQuotaHit };
        }
      }

      // 1.4 Smart Transient Error Auto-Recovery & Optional >10 Auto-Branch
      if (
        !isWaiting ||
        this.errorBranchFlow ||
        this.errorContinueFlow ||
        !findStopButton(this.doc, this.win, searchRoots, true)
      ) {
        const errorRecoverResult = this.stepErrorRecovery(now, turns, searchRoots);
        if (errorRecoverResult) {
          return errorRecoverResult;
        }
      }

      // 1.5 Default Model Lock & Auto-Switch Guard (runs when idle, BEFORE Auto-Continue)
      if (!isWaiting && !pendingUserQuery) {
        const modelResult = this.stepModelGuard(now, turns, searchRoots);
        if (modelResult) {
          return modelResult;
        }
      } else {
        this.detectCurrentModelInfo(searchRoots);
      }

      // 2. Check Auto-Continue (strictly guarded by 6-layer anti-quota-burn circuit breaker)
      if (!this.settings.autoContinue) {
        this.emitState();
        return {
          action: 'noop',
          reason: 'auto_continue_off',
          pendingRetryInMs: this.getNextBgRetryDelayMs(visibleSet, now)
        };
      }

      if (this.circuitBreaker.tripped) {
        this.emitState();
        return { action: 'blocked', reason: this.circuitBreaker.reasonCode };
      }

      // Layer A: Quota / Rate-limit / Error Detection
      const quotaHit = this.detectQuotaOrError(turns, searchRoots);
      if (quotaHit) {
        this.tripBreaker('quota_error', null, 'breakerReasonQuotaError', { kw: quotaHit });
        return { action: 'tripped', reason: 'quota_error', keyword: quotaHit };
      }

      // Layer B: Wait for streaming to finish + DOM settle + pending user query
      if (this.isGenerating || connectingText) {
        let retryInMs = 0;
        if (this.doc && isBackgroundOrUnfocused(this.doc, this.win) && this.bgNoStopSinceAt > 0) {
          const graceMs = Math.max(2200, this.settings.idleSettleMs);
          const rawGrace = graceMs - (now - this.bgNoStopSinceAt);
          retryInMs = Number.isFinite(rawGrace) ? Math.max(250, Math.min(30000, Math.round(rawGrace))) : 500;
        }
        this.emitState();
        return {
          action: 'wait',
          reason: this.isGenerating ? 'generating' : 'connecting',
          connectingText: connectingText || undefined,
          retryInMs,
          pendingRetryInMs: this.getNextBgRetryDelayMs(visibleSet, now)
        };
      }
      const userStoppedNotice = hasUserStoppedResponseNotice(
        this.doc,
        this.win,
        searchRoots,
        turns,
        userQueries
      );
      if (this.manualStopBlocked || userStoppedNotice) {
        this.missingChipContinue = null;
        for (const [prevEl, entry] of Array.from(this.clickAttempts.entries())) {
          if (entry && entry.kind === 'continue') {
            this.clickAttempts.delete(prevEl);
          }
        }
        this.emitState();
        return {
          action: 'noop',
          reason: 'user_stopped_response'
        };
      }
      if (pendingUserQuery) {
        this.missingChipContinue = null;
        for (const [prevEl, entry] of Array.from(this.clickAttempts.entries())) {
          if (entry && entry.kind === 'continue') {
            this.clickAttempts.delete(prevEl);
          }
        }
        this.emitState();
        return {
          action: 'wait',
          reason: 'pending_user_query',
          retryInMs: 800,
          pendingRetryInMs: this.getNextBgRetryDelayMs(visibleSet, now)
        };
      }
      // Advance an in-progress missing-chip send BEFORE idleSettleMs so composer DOM mutations
      // caused by filling "继续" never stall or reset our own send step.
      if (this.missingChipContinue && this.missingChipContinue.phase === 'sending') {
        const sendingRes = this.stepMissingChipContinue(now, turns, searchRoots, userQueries);
        if (sendingRes) {
          return sendingRes;
        }
      }
      if (this.lastMutationAt > 0 && now - this.lastMutationAt < this.settings.idleSettleMs) {
        this.emitState();
        const rawSettle = this.settings.idleSettleMs - (now - this.lastMutationAt);
        const safeRetry = Number.isFinite(rawSettle) ? Math.max(150, Math.min(30000, Math.round(rawSettle))) : 300;
        return {
          action: 'wait',
          reason: 'settling',
          retryInMs: safeRetry
        };
      }

      // Background click safety retry for Continue button that failed to dismiss while tab was hidden
      const currentFp = computeResponseFingerprint(turns);
      for (const [prevEl, entry] of Array.from(this.clickAttempts.entries())) {
        if (!entry || entry.kind !== 'continue') continue;
        const fpAdvanced = Boolean(entry.fingerprint && currentFp && currentFp !== entry.fingerprint);
        const queryCountAdvanced =
          typeof entry.userQueryCount === 'number' && userQueries.length > entry.userQueryCount;
        const staleTurn = isInsideOlderTurn(prevEl, turns) || isBeforeLatestUserQuery(prevEl, userQueries);
        if (fpAdvanced || queryCountAdvanced || staleTurn) {
          // Previous continue click already submitted a query or produced new output; clear retry record
          this.clickAttempts.delete(prevEl);
          if (fpAdvanced) {
            this.clickedElements.delete(prevEl);
          }
        }
      }
      const contRetry = this.findBgRetryCandidate('continue', visibleSet, now);
      if (contRetry) {
        contRetry.entry.count += 1;
        contRetry.entry.lastAttemptAt = now;
        this.lastContinueClickAt = now;
        this.resetStallMonitor(true);
        this.clickFn(contRetry.el, this.win, contRetry.entry.count, this.randomFn);
        const postRetryRoots = collectSearchRoots(this.doc.body || this.doc, []);
        const postRetryQueries = getUserQueries(this.doc, postRetryRoots);
        const retryAlreadyTookEffect = Boolean(
          !contRetry.el.isConnected ||
            !isElementVisible(contRetry.el, this.win, this.doc, { relaxHiddenLayout: true }) ||
            postRetryQueries.length > userQueries.length ||
            isBeforeLatestUserQuery(contRetry.el, postRetryQueries) ||
            findStopButton(this.doc, this.win, postRetryRoots, false)
        );
        if (retryAlreadyTookEffect) {
          this.clickAttempts.delete(contRetry.el);
        }
        const mainWorldEscalated = retryAlreadyTookEffect
          ? false
          : this.triggerMainWorldClick(
              contRetry.el,
              contRetry.entry.count,
              'continue',
              contRetry.entry.label
            );
        const maxRetry = contRetry.maxAttempts || MAX_BG_CLICK_ATTEMPTS;
        this.setStatus('hudStatusRetryClick', {
          label: contRetry.entry.label,
          attempt: contRetry.entry.count,
          max: maxRetry
        });
        this.addLog(
          mainWorldEscalated
            ? this.tr('logMainWorldRetry', {
                label: contRetry.entry.label,
                attempt: contRetry.entry.count,
                max: maxRetry
              })
            : `🔁 后台重试点击继续：「${contRetry.entry.label}」 (${contRetry.entry.count}/${maxRetry})`
        );
        this.emitState();
        return {
          action: 'retried_continue',
          label: contRetry.entry.label,
          attempt: contRetry.entry.count,
          mainWorldEscalated,
          element: contRetry.el,
          pendingRetryInMs: retryAlreadyTookEffect ? 0 : this.getNextBgRetryDelayMs(visibleSet, now)
        };
      }

      // Find candidate first so we don't prematurely trip limits when there is no continue button!
      const contHit = this.findContinueCandidate(clickables, turns, userQueries);
      if (!contHit) {
        const missingChipRes = this.stepMissingChipContinue(now, turns, searchRoots, userQueries);
        if (missingChipRes) {
          return missingChipRes;
        }
        this.emitState();
        return {
          action: 'noop',
          reason: 'no_continue_candidate',
          pendingRetryInMs: this.getNextBgRetryDelayMs(visibleSet, now)
        };
      }
      this.missingChipContinue = null;

      if (this.suppressInitialContinueUntil > 0 && now < this.suppressInitialContinueUntil) {
        this.trackClicked(contHit.item.el);
        const staleFp = computeResponseFingerprint(turns);
        if (staleFp) this.initialStaleTurnFp = staleFp;
        this.emitState();
        return { action: 'noop', reason: 'initial_stale_continue_ignored' };
      }

      // Layer C: Per-task cap
      if (this.taskContinueCount >= this.settings.maxContinuesPerTask) {
        this.tripBreaker('task_limit', null, 'breakerReasonTaskLimit', {
          task: this.taskContinueCount,
          max: this.settings.maxContinuesPerTask
        });
        return { action: 'tripped', reason: 'task_limit' };
      }

      // Layer D: Daily cap (0 = unlimited, user can set a positive cap at any time)
      if (this.settings.dailyContinueLimit > 0 && this.stats.continueCount >= this.settings.dailyContinueLimit) {
        this.tripBreaker('daily_limit', null, 'breakerReasonDailyLimit', {
          daily: this.stats.continueCount,
          cap: this.settings.dailyContinueLimit
        });
        return { action: 'tripped', reason: 'daily_limit' };
      }

      // Layer E: Cooldown (with randomized human-like pacing jitter & anti-burst protection)
      const effectiveContinueCooldown =
        this.lastContinueClickAt > 0
          ? Math.max(this.settings.continueCooldownMs, this.nextContinueCooldownMs || this.settings.continueCooldownMs)
          : 0;
      if (this.lastContinueClickAt > 0 && now - this.lastContinueClickAt < effectiveContinueCooldown) {
        this.emitState();
        const rawCooldown = effectiveContinueCooldown - (now - this.lastContinueClickAt);
        const safeRetry = Number.isFinite(rawCooldown) ? Math.max(150, Math.min(60000, Math.round(rawCooldown))) : 1000;
        return {
          action: 'wait',
          reason: 'cooldown',
          retryInMs: safeRetry
        };
      }

      // Layer F: Completion cue guard (overridden by truncation cues, explicit continue-generating button, or follow-up prompt cues)
      if (this.settings.stopOnCompletionCues) {
        const latestText = getLatestResponseText(turns);
        if (latestText) {
          const tail = latestText.slice(-500);
          const doneCue = D.containsKeyword(
            tail,
            (this.settings.completionCueKeywords || []).concat(this.settings.customCompletionCueKeywords || [])
          );
          const truncCue = D.containsKeyword(
            tail,
            (this.settings.truncationCueKeywords || []).concat(this.settings.customTruncationCueKeywords || [])
          );
          const isExplicitTruncBtn = EXPLICIT_TRUNCATION_CONTINUE_SET.has(
            D.stripEdgePunctuation(contHit.item.label)
          );
          const isFollowUpChip = isFollowUpChipElement(contHit.item.el, contHit.item.label);
          const hasFollowupOverride = Boolean(
            isExplicitTruncBtn ||
              D.containsKeyword(tail, STRONG_FOLLOWUP_PROMPT_CUES) ||
              (isFollowUpChip && D.containsKeyword(tail, FOLLOWUP_PROMPT_OVERRIDE_CUES))
          );
          if (doneCue && !truncCue && !hasFollowupOverride) {
            this.trackClicked(contHit.item.el);
            this.setStatus('hudStatusSkippedCompletion', { cue: doneCue });
            this.addLog(`🛡️ 检测到完工信号「${doneCue}」，跳过点击「${contHit.item.label}」`);
            this.emitState();
            return { action: 'skipped', reason: 'completion_cue', keyword: doneCue };
          }
        }
      }

      // Layer G: Stagnant / repeated output guard (catches both unchanged DOM and identical repeated replies across turns)
      const fp = computeResponseFingerprint(turns);
      const contentFp = computeContentFingerprint(turns);
      const isDomUnchanged = Boolean(this.lastContinueFingerprint && fp === this.lastContinueFingerprint);
      const isRepeatedReply = Boolean(
        this.lastContinueContentFingerprint && contentFp === this.lastContinueContentFingerprint
      );
      if (this.settings.stopOnStagnantOutput && (isDomUnchanged || isRepeatedReply)) {
        this.stagnantCount += 1;
        this.tripBreaker('stagnant_output', null, 'breakerReasonStagnant');
        return { action: 'tripped', reason: 'stagnant_output' };
      }

      // Layer H: Human-like reading & reaction pre-click delay (anti-bot pacing in real browser)
      const contPaceWait = this.stepHumanPreClickDelay('continue', contHit.item.el, now, getLatestResponseText(turns));
      if (contPaceWait) {
        return contPaceWait;
      }

      // Safe to click continue!
      this.trackClicked(contHit.item.el);
      this.trackClickAttempt(contHit.item.el, {
        kind: 'continue',
        count: 1,
        lastAttemptAt: now,
        label: contHit.item.label,
        fingerprint: fp,
        userQueryCount: userQueries.length
      });
      this.lastContinueClickAt = now;
      this.recordAutomatedAction(now);
      this.nextContinueCooldownMs = this.computeEffectiveContinueCooldownMs(now);
      this.lastContinueFingerprint = fp;
      this.lastContinueContentFingerprint = contentFp;
      this.taskContinueCount += 1;
      this.pageContinueCount += 1;
      this.stats.continueCount += 1;
      this.resetStallMonitor(true);
      if (this.onStatsSave) this.onStatsSave(this.stats, { continue: 1 });

      this.clickFn(contHit.item.el, this.win, 1, this.randomFn);
      const isBgNow = isBackgroundOrUnfocused(this.doc, this.win);
      let clickAlreadyTookEffect = false;
      if (isBgNow) {
        const postRoots = collectSearchRoots(this.doc.body || this.doc, []);
        const postQueries = getUserQueries(this.doc, postRoots);
        clickAlreadyTookEffect = Boolean(
          !contHit.item.el.isConnected ||
            !isElementVisible(contHit.item.el, this.win, this.doc, { relaxHiddenLayout: true }) ||
            postQueries.length > userQueries.length ||
            isBeforeLatestUserQuery(contHit.item.el, postQueries) ||
            findStopButton(this.doc, this.win, postRoots, false)
        );
        if (clickAlreadyTookEffect) {
          this.clickAttempts.delete(contHit.item.el);
        } else {
          this.triggerMainWorldClick(contHit.item.el, 1, 'continue', contHit.item.label);
        }
      }
      const bgTag = isBgNow ? ' [后台]' : '';
      this.setStatus('hudStatusClickedContinue', {
        task: this.taskContinueCount,
        max: this.settings.maxContinuesPerTask
      });
      this.addLog(
        `▶️ 自动点击继续${bgTag}：「${contHit.item.label}」 (${this.taskContinueCount}/${this.settings.maxContinuesPerTask})`
      );
      this.emitToast(
        this.tr('hudToastContinueTitle', {
          task: this.taskContinueCount,
          max: this.settings.maxContinuesPerTask
        }),
        this.tr('hudToastContinueDetail', { label: contHit.item.label }),
        'success',
        3800
      );
      this.emitState();

      return {
        action: 'clicked_continue',
        label: contHit.item.label,
        element: contHit.item.el,
        taskContinueCount: this.taskContinueCount,
        dailyContinueCount: this.stats.continueCount,
        pendingRetryInMs: isBgNow && !clickAlreadyTookEffect ? BG_CONTINUE_RETRY_DELAY_MS : 0
      };
    }
  }

  // Export for unit / integration tests
  root.GMAH_ENGINE = {
    GmahEngine,
    SilentAudioKeepalive,
    collectClickableElements,
    getAssistantTurns,
    getUserQueries,
    hasPendingUserQueryAfterLatestTurn,
    isBeforeLatestUserQuery,
    hasUserStoppedResponseNotice,
    isIgnoredAncestor,
    isNoisyMutationTarget,
    isBackgroundOrUnfocused,
    isElementVisible,
    isFollowUpChipElement,
    isNonChatGeminiUrl,
    isFreshChatLandingUrl,
    getElementLabel,
    computeResponseFingerprint,
    computeContentFingerprint,
    resolveClickTarget,
    defaultClickElement,
    hasActiveToolOrThinking,
    findStopButton,
    findCancelGenerationDialog,
    findPromptInput,
    findSendButton,
    readPromptInputText,
    defaultFillPromptInput,
    isIgnoredForModelSwitcher,
    isNodeDisabled,
    isNodeDisplayed,
    stripIconGlyphsAndLigatures,
    isGarbledModelText,
    cleanModelTriggerText,
    extractModelLabelFromTrigger,
    hasDropdownArrowIcon,
    isDisallowedModelTrigger,
    hasHiddenModelSwitcherInDom,
    isViewportNarrow,
    findModelSwitcherButton,
    findOpenModelMenu,
    findThinkingLevelSubmenuTrigger,
    findOpenThinkingLevelMenu,
    extractThinkingLevelFromLabel,
    extractUserSelectedModelFromEvent,
    extractUserSelectedThinkingLevelFromEvent,
    isUserComposerFocused,
    dismissModelMenu,
    findStandaloneErrorWithReload,
    findLatestUserQueryEditButton,
    findNativeBranchButton
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.GMAH_ENGINE;
  }

  // Browser bootstrap (only on gemini.google.com when chrome.storage is present)
  function bootstrapBrowser() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__GMAH_BOOTSTRAPPED__) return;
    const isGeminiHost =
      window.location &&
      typeof window.location.hostname === 'string' &&
      window.location.hostname === 'gemini.google.com';
    if (!isGeminiHost) return;

    window.__GMAH_BOOTSTRAPPED__ = true;

    const hadRuntimeId =
      typeof chrome !== 'undefined' && Boolean(chrome.runtime && chrome.runtime.id);
    const hasChromeStorage =
      typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

    let contextInvalidated = false;
    let settingsReady = !hasChromeStorage;
    let observer = null;
    let heartbeatInterval = null;
    let scanTimer = null;
    let reconnectTimer = null;
    let bgPort = null;
    let bgKeepaliveLockRelease = null;
    let bgKeepaliveLockPending = false;
    let bgLockGeneration = 0;
    const bgLockName = `gmah_bg_keepalive_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const hudApi = root.GMAH_HUD;
    let hud = null;

    function isContextAlive() {
      if (contextInvalidated) return false;
      if (hadRuntimeId) {
        try {
          if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.id) {
            teardownStaleContext();
            return false;
          }
        } catch (_) {
          teardownStaleContext();
          return false;
        }
      }
      return true;
    }

    const saveSettings = (settings) => {
      if (!isContextAlive() || !hasChromeStorage) return;
      try {
        chrome.storage.local.set({ [D.STORAGE_KEY]: settings });
      } catch (_) {
        teardownStaleContext();
      }
    };
    let statsFlushInFlight = false;
    let pendingStatsDelta = { allow: 0, continue: 0, date: null };

    function performStatsDeltaRMW(batch, done) {
      try {
        chrome.storage.local.get([D.STATS_KEY], (res) => {
          if (!isContextAlive()) {
            done();
            return;
          }
          const stored = D.normalizeStats(res && res[D.STATS_KEY], batch.date);
          const merged = {
            date: batch.date,
            allowCount: stored.allowCount + batch.allow,
            continueCount: stored.continueCount + batch.continue
          };
          engine.stats = Object.assign({}, merged);
          engine.emitState();
          try {
            chrome.storage.local.set({ [D.STATS_KEY]: Object.assign({}, merged) }, () => {
              done();
            });
          } catch (_) {
            done();
            teardownStaleContext();
          }
        });
      } catch (_) {
        done();
        teardownStaleContext();
      }
    }

    function flushPendingStatsDelta() {
      if (statsFlushInFlight || !isContextAlive() || !hasChromeStorage) return;
      if (pendingStatsDelta.allow === 0 && pendingStatsDelta.continue === 0) return;
      const batch = {
        allow: pendingStatsDelta.allow,
        continue: pendingStatsDelta.continue,
        date: pendingStatsDelta.date || D.getTodayKey()
      };
      pendingStatsDelta.allow = 0;
      pendingStatsDelta.continue = 0;
      statsFlushInFlight = true;

      const finish = () => {
        statsFlushInFlight = false;
        if (pendingStatsDelta.allow > 0 || pendingStatsDelta.continue > 0) {
          flushPendingStatsDelta();
        }
      };

      if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
        try {
          navigator.locks.request('gmah_stats_write_lock', () => {
            return new Promise((resolve) => {
              performStatsDeltaRMW(batch, () => {
                resolve();
                finish();
              });
            });
          }).catch(() => {
            performStatsDeltaRMW(batch, finish);
          });
        } catch (_) {
          performStatsDeltaRMW(batch, finish);
        }
      } else {
        performStatsDeltaRMW(batch, finish);
      }
    }

    const saveStats = (stats, delta) => {
      if (!isContextAlive() || !hasChromeStorage) return;
      try {
        if (delta && typeof chrome.storage.local.get === 'function') {
          pendingStatsDelta.date = stats.date;
          pendingStatsDelta.allow += delta.allow || 0;
          pendingStatsDelta.continue += delta.continue || 0;
          flushPendingStatsDelta();
          return;
        }
        chrome.storage.local.set({ [D.STATS_KEY]: Object.assign({}, stats) });
      } catch (_) {
        teardownStaleContext();
      }
    };

    function sendToBackground(msg) {
      if (!isContextAlive()) return;
      if (bgPort) {
        try {
          bgPort.postMessage(msg);
          return;
        } catch (_) {
          bgPort = null;
        }
      }
      if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
        try {
          const res = chrome.runtime.sendMessage(msg, () => {
            void (chrome.runtime && chrome.runtime.lastError);
          });
          if (res && typeof res.catch === 'function') res.catch(() => {});
        } catch (_) {
          isContextAlive();
        }
      }
    }

    let chatOverridesWriteQueue = Promise.resolve();
    const saveChatOverrides = (overridesMap, meta) => {
      if (!isContextAlive() || !hasChromeStorage) return;
      const keyName = D.CHAT_OVERRIDES_KEY || 'gmah_chat_overrides_v1';
      const metaCopy = meta ? Object.assign({}, meta, { override: meta.override ? Object.assign({}, meta.override) : null }) : null;
      const mapCopy = overridesMap && typeof overridesMap === 'object' ? Object.assign({}, overridesMap) : {};
      chatOverridesWriteQueue = chatOverridesWriteQueue.then(() => new Promise((resolve) => {
        if (!isContextAlive() || !hasChromeStorage) {
          resolve();
          return;
        }
        try {
          if (metaCopy && metaCopy.conversationKey && typeof chrome.storage.local.get === 'function') {
            chrome.storage.local.get([keyName], (res) => {
              if (!isContextAlive()) {
                resolve();
                return;
              }
              const currentMap =
                typeof D.sanitizeChatOverridesMap === 'function'
                  ? D.sanitizeChatOverridesMap(res && res[keyName])
                  : {};
              if (metaCopy.removedKey && metaCopy.removedKey !== metaCopy.conversationKey) {
                delete currentMap[metaCopy.removedKey];
              }
              if (metaCopy.override && typeof D.hasChatOverrideChanges === 'function' && D.hasChatOverrideChanges(metaCopy.override)) {
                currentMap[metaCopy.conversationKey] = D.sanitizeChatOverride(metaCopy.override);
              } else {
                delete currentMap[metaCopy.conversationKey];
              }
              const finalMap =
                typeof D.sanitizeChatOverridesMap === 'function'
                  ? D.sanitizeChatOverridesMap(currentMap)
                  : currentMap;
              engine.chatOverrides = finalMap;
              try {
                chrome.storage.local.set({ [keyName]: finalMap }, () => resolve());
              } catch (_) {
                teardownStaleContext();
                resolve();
              }
            });
            return;
          }
          const cleaned =
            typeof D.sanitizeChatOverridesMap === 'function'
              ? D.sanitizeChatOverridesMap(mapCopy)
              : Object.assign({}, mapCopy);
          chrome.storage.local.set({ [keyName]: cleaned }, () => resolve());
        } catch (_) {
          teardownStaleContext();
          resolve();
        }
      }));
    };

    const engine = new GmahEngine({
      doc: document,
      win: window,
      ignoreStaleInitialContinue: true,
      humanPreClickDelay: true,
      // Never start with default enabled:true before persisted chrome.storage.local settings load!
      settings: hasChromeStorage ? { enabled: false } : undefined,
      clickFn: (el, win, attempt, randomFn) => {
        if (!isContextAlive()) return false;
        const isManualInFlight = Boolean(
          (engine.stallRecovery && engine.stallRecovery.manual) ||
            (engine.modelGuard && engine.modelGuard.manual)
        );
        if (!isManualInFlight && !engine.settings.enabled) return false;
        return defaultClickElement(el, win, attempt, randomFn);
      },
      fillInputFn: (el, text, doc, win) => {
        if (!isContextAlive()) return false;
        const isManualInFlight = Boolean(engine.stallRecovery && engine.stallRecovery.manual);
        if (!isManualInFlight && !engine.settings.enabled) return false;
        return defaultFillPromptInput(el, text, doc, win);
      },
      onSettingsSave: saveSettings,
      onChatOverridesSave: saveChatOverrides,
      onStatsSave: saveStats,
      onMainWorldClick: (payload) => {
        if (!isContextAlive()) return;
        const isManualInFlight = Boolean(
          (engine.stallRecovery && engine.stallRecovery.manual) ||
            (engine.modelGuard && engine.modelGuard.manual)
        );
        if (!isManualInFlight && !engine.settings.enabled) return;
        sendToBackground(Object.assign({ type: 'GMAH_MAIN_WORLD_CLICK' }, payload || {}));
      },
      onMainWorldFillPrompt: (payload) => {
        if (!isContextAlive()) return;
        const isManualInFlight = Boolean(engine.stallRecovery && engine.stallRecovery.manual);
        if (!isManualInFlight && !engine.settings.enabled) return;
        sendToBackground(Object.assign({ type: 'GMAH_MAIN_WORLD_FILL_PROMPT' }, payload || {}));
      },
      onStallAlert: (payload) => {
        sendToBackground(Object.assign({ type: 'GMAH_STALL_ALERT' }, payload || {}));
      },
      onStallResolved: () => {
        sendToBackground({ type: 'GMAH_STALL_CLEAR' });
      },
      onBreakerTrip: (payload) => {
        sendToBackground(Object.assign({ type: 'GMAH_BREAKER_ALERT' }, payload || {}));
      },
      onBreakerClear: () => {
        sendToBackground({ type: 'GMAH_BREAKER_CLEAR' });
      },
      onActionToast: (payload) => {
        if (hud && !contextInvalidated && typeof hud.showToast === 'function') {
          hud.showToast(payload);
        }
      },
      onStateChange: (state) => {
        if (hud && !contextInvalidated) hud.update(state);
      }
    });

    function showHudToggleToast(key, nextVal, labelKey, scopeTag) {
      if (!hud || contextInvalidated || typeof hud.showToast !== 'function') return;
      const prefix = scopeTag ? `[${scopeTag}] ` : '';
      if (key === 'modelLockEnabled') {
        const pref = engine.settings.preferredModel || '';
        hud.showToast({
          title: `${prefix}${engine.tr(nextVal ? 'hudToastModelLockOnTitle' : 'hudToastModelLockOffTitle')}`,
          detail: nextVal
            ? (pref
                ? engine.tr('hudToastModelLockOnDetail', { model: pref })
                : engine.tr('hudToastModelLockOnUnsetDetail'))
            : engine.tr('hudToastModelLockOffDetail'),
          tone: nextVal ? 'success' : 'info',
          durationMs: 4200
        });
        return;
      }
      if (key === 'autoBranchOnRepeatedError') {
        const maxThreshold = Math.max(3, Number(engine.settings.errorBranchThreshold) || 10);
        hud.showToast({
          title: `${prefix}${engine.tr(nextVal ? 'hudToastErrorBranchOnTitle' : 'hudToastErrorBranchOffTitle')}`,
          detail: engine.tr(nextVal ? 'hudToastErrorBranchOnDetail' : 'hudToastErrorBranchOffDetail', {
            max: maxThreshold
          }),
          tone: nextVal ? 'success' : 'info',
          durationMs: 4500
        });
        return;
      }
      hud.showToast({
        title: `${prefix}${engine.tr(nextVal ? 'hudToastToggleOnTitle' : 'hudToastToggleOffTitle', {
          feature: engine.tr(labelKey)
        })}`,
        detail: '',
        tone: nextVal ? 'success' : 'info',
        durationMs: 2800
      });
    }

    function canRunScanInCurrentVisibility() {
      if (!settingsReady) return false;
      if (engine.settings.backgroundMode) return true;
      if (isBackgroundOrUnfocused(document, window)) return false;
      return true;
    }

    function toggleScopedSetting(key, scope, labelKey) {
      if (!isContextAlive()) return;
      engine.syncConversationKeyFromLocation();
      const useChatScope = scope !== 'global' && Boolean(engine.conversationKey) && !engine.isNonChatPage;
      const scopeTag = engine.tr(useChatScope ? 'scopeChat' : 'scopeGlobal');
      if (useChatScope) {
        const nextVal = !engine.settings[key];
        engine.updateChatOverride({ [key]: nextVal }, true);
        if (key === 'enabled' || key === 'backgroundMode') {
          syncBackgroundKeepaliveLock();
        }
        if (key === 'stallAlertEnabled' && !nextVal) {
          sendToBackground({ type: 'GMAH_STALL_CLEAR' });
        }
        engine.addLog(
          engine.tr('logChatOverrideSet', {
            key: engine.tr(labelKey),
            val: engine.tr(nextVal ? 'stateOn' : 'stateOff')
          })
        );
        showHudToggleToast(key, nextVal, labelKey, scopeTag);
        engine.emitState();
        return;
      }
      const nextVal = !engine.globalSettings[key];
      engine.updateSettings({ [key]: nextVal }, true);
      if (key === 'enabled' || key === 'backgroundMode') {
        syncBackgroundKeepaliveLock();
      }
      if (key === 'stallAlertEnabled' && !nextVal) {
        sendToBackground({ type: 'GMAH_STALL_CLEAR' });
        sendToBackground({ type: 'GMAH_CLEAR_ALL_STALL_NOTIFICATIONS' });
      }
      if (key === 'enabled') {
        engine.addLog(nextVal ? '▶️ 插件已开启' : '⏸️ 插件已暂停');
      } else if (key === 'backgroundMode') {
        engine.addLog(nextVal ? '🌙 后台静默运行已开启' : '🌙 后台静默运行已关闭');
      } else if (key === 'stallAlertEnabled') {
        engine.addLog(nextVal ? '🔔 桌面通知提醒已开启' : '🔕 桌面通知提醒已关闭');
      } else if (key === 'stallAutoRecoverEnabled') {
        engine.addLog(engine.tr(nextVal ? 'logStallRecoverOn' : 'logStallRecoverOff'));
      } else if (key === 'modelLockEnabled') {
        engine.addLog(engine.tr(nextVal ? 'logModelLockOn' : 'logModelLockOff'));
      } else if (key === 'autoBranchOnRepeatedError') {
        engine.addLog(
          `🌿 ${engine.tr('hudRowErrorBranch')}: ${engine.tr(nextVal ? 'stateOn' : 'stateOff')}`
        );
      }
      showHudToggleToast(key, nextVal, labelKey, scopeTag);
      engine.emitState();
    }

    if (hudApi && typeof hudApi.createHud === 'function') {
      hud = hudApi.createHud({
        onToggleMinimize: () => {
          if (!isContextAlive()) return;
          engine.updateSettings({ hudMinimized: !engine.globalSettings.hudMinimized }, true);
        },
        onToggleTheme: () => {
          if (!isContextAlive()) return;
          const nextTheme = engine.globalSettings.theme === 'light' ? 'dark' : 'light';
          engine.updateSettings({ theme: nextTheme }, true);
          engine.addLog(
            nextTheme === 'light'
              ? `☀️ ${D.t(engine.settings.language, 'toastThemeLight')}`
              : `🌙 ${D.t(engine.settings.language, 'toastThemeDark')}`
          );
          engine.emitState();
        },
        onCycleLanguage: () => {
          if (!isContextAlive()) return;
          const order = D.SUPPORTED_LANGUAGES || ['zh-CN', 'zh-TW', 'en', 'ja'];
          const cur = D.resolveLanguage(engine.globalSettings.language);
          const nextLang = order[(order.indexOf(cur) + 1) % order.length];
          engine.updateSettings({ language: nextLang }, true);
          engine.addLog(`🌐 ${D.t(nextLang, 'toastLangChanged')} (${D.t(nextLang, 'langLabel')})`);
          engine.emitState();
        },
        onToggleEnabled: (scope) => toggleScopedSetting('enabled', scope, 'hudRowMaster'),
        onToggleAllow: (scope) => toggleScopedSetting('autoAllow', scope, 'hudRowAllow'),
        onToggleContinue: (scope) => toggleScopedSetting('autoContinue', scope, 'hudRowContinue'),
        onToggleBackground: (scope) => toggleScopedSetting('backgroundMode', scope, 'hudRowBackground'),
        onToggleSilentAudio: (explicitVal, scope) => {
          if (!isContextAlive()) return;
          engine.syncConversationKeyFromLocation();
          const useChatScope = scope !== 'global' && Boolean(engine.conversationKey) && !engine.isNonChatPage;
          const scopeTag = engine.tr(useChatScope ? 'scopeChat' : 'scopeGlobal');
          const baseVal = useChatScope ? engine.settings.silentAudioKeepalive : engine.globalSettings.silentAudioKeepalive;
          const nextVal = typeof explicitVal === 'boolean' ? explicitVal : !baseVal;
          if (useChatScope) {
            const ovPatch = { silentAudioKeepalive: nextVal };
            if (nextVal && !engine.settings.backgroundMode) {
              ovPatch.backgroundMode = true;
            }
            engine.updateChatOverride(ovPatch, true);
          } else {
            const patch = { silentAudioKeepalive: nextVal };
            if (nextVal && !engine.globalSettings.backgroundMode) {
              patch.backgroundMode = true;
            }
            engine.updateSettings(patch, true);
          }
          syncBackgroundKeepaliveLock();
          const audioState = engine.settings.silentAudioKeepalive
            ? engine.notifyUserGestureForAudio()
            : engine.stopSilentAudioKeepalive();
          engine.addLog(
            engine.tr(
              nextVal
                ? (audioState === 'active' ? 'logSilentAudioOn' : 'logSilentAudioWaiting')
                : 'logSilentAudioOff'
            )
          );
          if (hud && typeof hud.showToast === 'function') {
            hud.showToast({
              title: `[${scopeTag}] ${engine.tr(nextVal ? 'hudToastSilentAudioOnTitle' : 'hudToastSilentAudioOffTitle')}`,
              detail: engine.tr(
                nextVal
                  ? (audioState === 'active' ? 'hudToastSilentAudioOnDetail' : 'hudToastSilentAudioWaitingDetail')
                  : 'hudToastSilentAudioOffDetail'
              ),
              tone: nextVal ? 'success' : 'info',
              durationMs: 4200
            });
          }
          engine.emitState();
        },
        onOpenGitHub: () => {
          if (!isContextAlive()) return;
          const repoUrl = (D && D.GITHUB_REPO_URL) || 'https://github.com/ngiken/KenEasy-Gemini-MCP-Auto-Helper';
          try {
            const opened = typeof window !== 'undefined' && typeof window.open === 'function'
              ? window.open(repoUrl, '_blank', 'noopener,noreferrer')
              : null;
            if (opened) return;
          } catch (_) {}
          sendToBackground({ type: 'GMAH_OPEN_GITHUB' });
        },
        onCompleteOnboarding: () => {
          if (!isContextAlive()) return;
          if (!engine.globalSettings.onboardingCompleted) {
            engine.updateSettings({ onboardingCompleted: true }, true);
          }
        },
        onSkipOnboarding: () => {
          if (!isContextAlive()) return;
          if (!engine.globalSettings.onboardingCompleted) {
            engine.updateSettings({ onboardingCompleted: true }, true);
          }
        },
        onToggleNotification: (scope) => toggleScopedSetting('stallAlertEnabled', scope, 'hudRowNotif'),
        onToggleStallRecover: (scope) => toggleScopedSetting('stallAutoRecoverEnabled', scope, 'hudRowStallRecover'),
        onToggleModelLock: (scope) => {
          if (!isContextAlive()) return;
          engine.syncConversationKeyFromLocation();
          const useChatScope = scope !== 'global' && Boolean(engine.conversationKey) && !engine.isNonChatPage;
          const defaultPreset = (D && Array.isArray(D.MODEL_PRESETS) && D.MODEL_PRESETS[0]) || 'Auto';
          if (useChatScope) {
            const nextVal = !engine.settings.modelLockEnabled;
            const ovPatch = { modelLockEnabled: nextVal };
            if (nextVal && !engine.settings.preferredModel) {
              ovPatch.preferredModel = defaultPreset;
            }
            engine.updateChatOverride(ovPatch, true);
            engine.addLog(
              engine.tr('logChatOverrideSet', {
                key: engine.tr('hudRowModelLock'),
                val: engine.tr(nextVal ? 'stateOn' : 'stateOff')
              })
            );
            showHudToggleToast('modelLockEnabled', nextVal, 'hudRowModelLock', engine.tr('scopeChat'));
            engine.emitState();
            return;
          }
          if (!engine.globalSettings.preferredModel) {
            engine.updateSettings({ preferredModel: defaultPreset }, true);
          }
          toggleScopedSetting('modelLockEnabled', scope, 'hudRowModelLock');
        },
        onToggleErrorBranch: (scope) => toggleScopedSetting('autoBranchOnRepeatedError', scope, 'hudRowErrorBranch'),
        onOpenDetailedSettings: () => {
          if (!isContextAlive()) return;
          if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            try {
              const res = chrome.runtime.sendMessage({ type: 'GMAH_OPEN_POPUP' }, () => {
                void (chrome.runtime && chrome.runtime.lastError);
              });
              if (res && typeof res.catch === 'function') res.catch(() => {});
              return;
            } catch (_) {}
          }
          sendToBackground({ type: 'GMAH_OPEN_POPUP' });
        },
        onSetPreferredModel: (modelName, scope) => {
          if (!isContextAlive()) return;
          engine.syncConversationKeyFromLocation();
          const clean = D.sanitizeModelName(modelName, '');
          const useChatScope = scope !== 'global' && Boolean(engine.conversationKey) && !engine.isNonChatPage;
          const scopeTag = engine.tr(useChatScope ? 'scopeChat' : 'scopeGlobal');
          if (useChatScope) {
            const ovPatch = { preferredModel: clean };
            if (clean && !engine.settings.modelLockEnabled) {
              ovPatch.modelLockEnabled = true;
            }
            engine.updateChatOverride(ovPatch, true);
          } else {
            const patch = { preferredModel: clean };
            if (clean && !engine.globalSettings.modelLockEnabled) {
              patch.modelLockEnabled = true;
            }
            engine.updateSettings(patch, true);
          }
          if (clean) {
            const effLvl = (useChatScope ? engine.settings : engine.globalSettings).preferredThinkingLevel || '';
            const displayModel = effLvl ? `${clean} · ${effLvl}` : clean;
            engine.addLog(`[${scopeTag}] ${engine.tr('logPreferredModelSet', { model: displayModel })}`);
            if (hud && typeof hud.showToast === 'function') {
              hud.showToast({
                title: `[${scopeTag}] ${engine.tr('hudToastModelSetTitle', { model: displayModel })}`,
                detail: engine.tr('hudToastModelSetDetail', { model: displayModel }),
                tone: 'success',
                durationMs: 3800
              });
            }
          }
          engine.emitState();
          if (clean && engine.settings.modelLockEnabled && canRunScanInCurrentVisibility()) {
            if (!engine.isGenerating) {
              const res = engine.forceModelCheckOrSwitch({ inspectOnly: false });
              scheduleFollowupForResult(res);
            } else {
              scheduleScan(200);
            }
          }
        },
        onSetPreferredThinkingLevel: (levelName, scope) => {
          if (!isContextAlive()) return;
          engine.syncConversationKeyFromLocation();
          const clean = D.sanitizeModelName(levelName, '');
          const useChatScope = scope !== 'global' && Boolean(engine.conversationKey) && !engine.isNonChatPage;
          const scopeTag = engine.tr(useChatScope ? 'scopeChat' : 'scopeGlobal');
          if (useChatScope) {
            engine.updateChatOverride({ preferredThinkingLevel: clean }, true);
          } else {
            engine.updateSettings({ preferredThinkingLevel: clean }, true);
          }
          const activeCfg = useChatScope ? engine.settings : engine.globalSettings;
          const curModel = activeCfg.preferredModel || '';
          const effLvl = activeCfg.preferredThinkingLevel || '';
          if (hud && typeof hud.showToast === 'function') {
            hud.showToast({
              title: `[${scopeTag}] ${
                effLvl
                  ? engine.tr('toastThinkingLevelSet', { level: curModel ? `${curModel} · ${effLvl}` : effLvl })
                  : engine.tr('toastThinkingLevelAuto')
              }`,
              detail: curModel && effLvl ? engine.tr('hudToastModelSetDetail', { model: `${curModel} · ${effLvl}` }) : '',
              tone: 'info',
              durationMs: 3200
            });
          }
          engine.emitState();
          if (engine.settings.modelLockEnabled && engine.settings.preferredModel && canRunScanInCurrentVisibility()) {
            if (!engine.isGenerating) {
              const res = engine.forceModelCheckOrSwitch({ inspectOnly: false });
              scheduleFollowupForResult(res);
            } else {
              scheduleScan(200);
            }
          }
        },
        onForceModelSwitch: () => {
          if (!isContextAlive()) return;
          const res = engine.forceModelCheckOrSwitch({ inspectOnly: false });
          scheduleFollowupForResult(res);
        },
        onResetChatOverride: () => {
          if (!isContextAlive()) return;
          engine.clearChatOverride(true);
          syncBackgroundKeepaliveLock();
        },
        onForceStallRecover: () => {
          if (!isContextAlive()) return;
          const res = engine.forceStallRecovery();
          scheduleFollowupForResult(res);
        },
        onPositionChange: (pos) => {
          if (!isContextAlive()) return;
          try {
            if (hasChromeStorage) {
              chrome.storage.local.set({ gmah_hud_position: pos });
            }
          } catch (_) {}
        },
        onEmergencyStop: () => {
          if (!isContextAlive()) return;
          engine.emergencyStop();
        },
        onResetBreaker: () => {
          if (!isContextAlive()) return;
          engine.clearBreaker();
        },
        onInspectButtons: () => (isContextAlive() ? engine.inspectVisibleButtons() : []),
        onAddKeyword: (kind, text) => {
          if (!isContextAlive()) return;
          engine.addCustomKeyword(kind, text);
        },
        onClearLogs: () => {
          if (!isContextAlive()) return;
          engine.clearLogs();
        }
      });
      hud.mount();
    }

    // Detect if a second duplicate copy of this extension (e.g. unpacked + store/zip install) is also mounted on this page
    const myExtId =
      typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.id === 'string'
        ? chrome.runtime.id
        : '';
    let duplicateExtDetected = false;
    try {
      const rootEl = document && document.documentElement;
      if (rootEl && myExtId && typeof rootEl.getAttribute === 'function') {
        const prevExtId = rootEl.getAttribute('data-gmah-ext-id') || '';
        if (prevExtId && prevExtId !== myExtId) {
          duplicateExtDetected = true;
        }
        if (typeof rootEl.setAttribute === 'function') {
          rootEl.setAttribute('data-gmah-ext-id', myExtId);
        }
      }
    } catch (_) {}

    // Load initial persisted settings, per-chat overrides & stats
    if (hasChromeStorage) {
      let settingsRetryTimer = null;
      const loadInitialPersistedState = (attempt) => {
        if (!isContextAlive() || settingsReady) return;
        try {
          const chatOverridesKey = D.CHAT_OVERRIDES_KEY || 'gmah_chat_overrides_v1';
          chrome.storage.local.get([D.STORAGE_KEY, D.STATS_KEY, chatOverridesKey], (res) => {
            if (settingsRetryTimer) {
              clearTimeout(settingsRetryTimer);
              settingsRetryTimer = null;
            }
            if (!isContextAlive() || settingsReady) return;
            const migratedRes = D.migrateStoredSettings(res && res[D.STORAGE_KEY]);
            engine.globalSettings = migratedRes.settings;
            engine.chatOverrides =
              typeof D.sanitizeChatOverridesMap === 'function'
                ? D.sanitizeChatOverridesMap(res && res[chatOverridesKey])
                : {};
            engine.recomputeEffectiveSettings();
            engine.applyEffectiveSettingsSideEffects(true);
            if (migratedRes.migrated) {
              saveSettings(engine.globalSettings);
            }
            if (res && res[D.STATS_KEY]) {
              engine.stats = D.normalizeStats(res[D.STATS_KEY]);
            }
            const curChatOverride = engine.getCurrentChatOverride();
            if (curChatOverride && curChatOverride.emergencyStopped === true) {
              engine.tripBreaker('emergency_stop', null, 'breakerReasonEmergency');
              engine.addLog(engine.tr('logChatEmergencyRestored'));
            }
            settingsReady = true;
            syncBackgroundKeepaliveLock();
            engine.markExistingContinueCandidatesSeen();
            engine.addLog(engine.tr('logReady'));
            if (duplicateExtDetected) {
              engine.addLog('⚠️ 检测到 Chrome 安装了两份本插件副本，请在 chrome://extensions 中关闭或卸载重复副本');
              if (hud && typeof hud.showToast === 'function') {
                hud.showToast({
                  title: '⚠️ 检测到重复安装的插件副本',
                  detail: '请在 chrome://extensions 中检查并移除多余的旧副本，避免关闭一个后另一个仍在运行',
                  tone: 'warn',
                  durationMs: 7000
                });
              }
            }
            engine.emitState();
            if (
              hud &&
              typeof hud.openGuide === 'function' &&
              engine.settings.showHud &&
              !engine.globalSettings.onboardingCompleted &&
              !engine.isNonChatPage
            ) {
              hud.openGuide(0);
            }
            if (canRunScanInCurrentVisibility() && engine.settings.enabled) {
              runScanAndSchedule();
            }
          });
          // If chrome.storage.local.get did not respond within 1.5s, retry ONCE rather than
          // blindly flipping settingsReady=true with default enabled=true!
          if (attempt === 0) {
            settingsRetryTimer = setTimeout(() => {
              settingsRetryTimer = null;
              if (!settingsReady && isContextAlive()) {
                loadInitialPersistedState(1);
              }
            }, 1500);
          }
        } catch (_) {
          teardownStaleContext();
        }
      };

      loadInitialPersistedState(0);

      try {
        const chatOverridesKey = D.CHAT_OVERRIDES_KEY || 'gmah_chat_overrides_v1';
        chrome.storage.onChanged.addListener((changes, area) => {
          if (!isContextAlive() || area !== 'local') return;
          let uiStateChanged = false;
          if (changes[D.STORAGE_KEY] && changes[D.STORAGE_KEY].newValue) {
            const oldAlert = engine.settings ? engine.settings.stallAlertEnabled : true;
            engine.globalSettings = D.mergeSettings(changes[D.STORAGE_KEY].newValue);
            engine.recomputeEffectiveSettings();
            engine.applyEffectiveSettingsSideEffects(oldAlert);
            if (!engine.settings.enabled) {
              if (scanTimer) {
                clearTimeout(scanTimer);
                scanTimer = null;
              }
            }
            if (!engine.settings.enabled || (oldAlert && !engine.settings.stallAlertEnabled)) {
              sendToBackground({ type: 'GMAH_CLEAR_ALL_STALL_NOTIFICATIONS' });
            }
            syncBackgroundKeepaliveLock();
            uiStateChanged = true;
          }
          if (changes[chatOverridesKey]) {
            engine.setChatOverridesMap(changes[chatOverridesKey].newValue || {});
            if (!engine.settings.enabled && scanTimer) {
              clearTimeout(scanTimer);
              scanTimer = null;
            }
            syncBackgroundKeepaliveLock();
            uiStateChanged = true;
          }
          if (changes.gmah_hud_position && hud) {
            if (changes.gmah_hud_position.newValue && typeof hud.setPosition === 'function') {
              hud.setPosition(changes.gmah_hud_position.newValue);
            } else if (!changes.gmah_hud_position.newValue && typeof hud.resetPosition === 'function') {
              const curPos = hud.getPosition ? hud.getPosition() : null;
              if (curPos && (curPos.left !== null || curPos.top !== null)) {
                hud.resetPosition();
              }
            }
          }
          if (changes[D.STATS_KEY] && changes[D.STATS_KEY].newValue) {
            // Sync global daily stats for dailyContinueLimit enforcement ONLY; never pollute this page's HUD monitor
            engine.stats = D.normalizeStats(changes[D.STATS_KEY].newValue);
          }
          if (engine.reconcileBreakerWithSettings()) {
            return;
          }
          if (uiStateChanged) {
            engine.emitState();
          }
        });
      } catch (_) {
        teardownStaleContext();
        return;
      }
    } else {
      engine.emitState();
    }

    // Listen to manual user interaction, typing, send & manual model/thinking-level selection in Gemini's native UI
    function isEventInsideHud(ev) {
      if (!ev) return false;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : null;
      if (Array.isArray(path)) {
        for (let i = 0; i < path.length; i++) {
          const n = path[i];
          if (n && n.nodeType === 1 && (n.id === 'gmah-hud' || (n.getAttribute && n.getAttribute('data-gmah-ignore') === 'true'))) {
            return true;
          }
        }
      }
      let cur = ev.target;
      let guard = 0;
      while (cur && cur.nodeType === 1 && guard++ < 32) {
        if (cur.id === 'gmah-hud' || (cur.getAttribute && cur.getAttribute('data-gmah-ignore') === 'true')) {
          return true;
        }
        cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
      }
      return false;
    }

    function isComposerTarget(target) {
      if (!target || target.nodeType !== 1) return false;
      try {
        const tag = (target.tagName || '').toUpperCase();
        if (tag === 'TEXTAREA' || tag === 'INPUT') return true;
        if (target.getAttribute && target.getAttribute('contenteditable') === 'true') return true;
        if (typeof target.closest === 'function' && target.closest('[contenteditable="true"], rich-textarea, .input-area, .prompt-input')) {
          return true;
        }
        if (isInsideRichTextareaOrInputArea(target)) return true;
      } catch (_) {}
      return false;
    }

    function handlePointerDown(ev) {
      if (!isContextAlive() || !ev.isTrusted) return;
      engine.notifyUserGestureForAudio();
      if (isEventInsideHud(ev)) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : null;
      const t = (path && path.length > 0 ? path[0] : null) || ev.target;
      engine.recordUserInteraction({ abortAutoModelSwitch: isComposerTarget(t) });
    }

    function handleFocusIn(ev) {
      if (!isContextAlive()) return;
      if (isEventInsideHud(ev)) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : null;
      const t = (path && path.length > 0 ? path[0] : null) || ev.target;
      if (isComposerTarget(t)) {
        engine.recordUserInteraction({ abortAutoModelSwitch: true });
      }
    }

    function handleInput(ev) {
      if (!isContextAlive() || !ev.isTrusted) return;
      if (isEventInsideHud(ev)) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : null;
      const t = (path && path.length > 0 ? path[0] : null) || ev.target;
      if (isComposerTarget(t)) {
        engine.recordUserInteraction({ abortAutoModelSwitch: true });
      }
    }

    function handleKeydown(ev) {
      if (!isContextAlive() || !ev.isTrusted) return;
      engine.notifyUserGestureForAudio();
      if (isEventInsideHud(ev)) return;
      if ((ev.key === 'Enter' || ev.key === ' ') && !ev.isComposing) {
        const pickedModel = extractUserSelectedModelFromEvent(ev, document, window);
        if (pickedModel) {
          engine.recordUserSelectedModel(pickedModel);
          return;
        }
        const pickedLevel = extractUserSelectedThinkingLevelFromEvent(ev, document, window);
        if (pickedLevel) {
          engine.recordUserSelectedThinkingLevel(pickedLevel);
          return;
        }
      }
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : null;
      const t = (path && path.length > 0 ? path[0] : null) || ev.target;
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
        if (
          t &&
          t.nodeType === 1 &&
          (t.tagName === 'TEXTAREA' ||
            (t.getAttribute && t.getAttribute('contenteditable') === 'true') ||
            (t.closest && t.closest('[contenteditable="true"]')))
        ) {
          engine.onUserManualPrompt();
          return;
        }
      }
      engine.recordUserInteraction({ abortAutoModelSwitch: isComposerTarget(t) });
    }

    function handleClick(ev) {
      if (!isContextAlive() || !ev.isTrusted) return;
      if (isEventInsideHud(ev)) return;
      const pickedModel = extractUserSelectedModelFromEvent(ev, document, window);
      if (pickedModel) {
        engine.recordUserSelectedModel(pickedModel);
        return;
      }
      const pickedLevel = extractUserSelectedThinkingLevelFromEvent(ev, document, window);
      if (pickedLevel) {
        engine.recordUserSelectedThinkingLevel(pickedLevel);
        return;
      }
      const clickPath = typeof ev.composedPath === 'function' ? ev.composedPath() : null;
      const clickTarget = (clickPath && clickPath.length > 0 ? clickPath[0] : null) || ev.target;
      engine.recordUserInteraction({ abortAutoModelSwitch: isComposerTarget(clickTarget) });
      let btn = null;
      if (Array.isArray(clickPath)) {
        for (let i = 0; i < clickPath.length; i++) {
          const node = clickPath[i];
          if (!node || node.nodeType !== 1) continue;
          const tag = (node.tagName || '').toUpperCase();
          const role = (node.getAttribute && node.getAttribute('role') || '').toLowerCase();
          if (tag === 'BUTTON' || role === 'button') {
            btn = node;
            break;
          }
        }
      }
      if (!btn) {
        btn = ev.target && ev.target.closest ? ev.target.closest('button, [role="button"]') : null;
      }
      if (!btn || isIgnoredAncestor(btn)) return;
      const lbl = D.normalizeText(getElementLabel(btn));
      const aria = D.normalizeText((btn.getAttribute && btn.getAttribute('aria-label')) || '');
      const testId = (btn.getAttribute && btn.getAttribute('data-test-id') || '').toLowerCase();
      const cls = typeof btn.className === 'string' ? btn.className : '';
      const inComposerArea = isInsideRichTextareaOrInputArea(btn);
      const exactStopLabel =
        lbl === 'stop' ||
        lbl === 'stop generating' ||
        lbl === 'stop response' ||
        lbl === '停止' ||
        lbl === '停止生成' ||
        lbl === '停止回复' ||
        lbl === '停止回覆' ||
        lbl === '取消生成' ||
        aria === 'stop' ||
        aria === 'stop generating' ||
        aria === 'stop response' ||
        aria === '停止' ||
        aria === '停止生成' ||
        aria === '停止回复' ||
        aria === '取消生成';
      const isExplicitStopBtn =
        /\bstop(?:-button)?\b/i.test(cls) ||
        testId.includes('stop') ||
        (typeof btn.querySelector === 'function' && Boolean(btn.querySelector(STOP_ICON_SELECTOR)));
      // Only treat genuine Stop-generating buttons as manual stop — never ordinary chips/buttons whose text mentions "stop"/"停止"
      if (isExplicitStopBtn || (exactStopLabel && (inComposerArea || engine.isGenerating))) {
        engine.onUserManualStop();
        return;
      }
      const hasSendIcon = (() => {
        if (typeof btn.querySelector !== 'function') return false;
        try {
          if (btn.querySelector(SEND_ICON_SELECTOR)) return true;
          const ic = btn.querySelector('mat-icon, .material-symbols-outlined, .material-symbols-rounded, .google-symbols');
          if (ic && SEND_ICON_TEXT_SET.has(D.normalizeText(ic.textContent || ''))) return true;
        } catch (_) {}
        return false;
      })();
      if (
        lbl === 'send' ||
        lbl === 'send message' ||
        lbl === 'send prompt' ||
        lbl === 'submit' ||
        lbl === '发送' ||
        lbl === '发送消息' ||
        lbl === '发送提示' ||
        lbl === '發送' ||
        lbl === '發送訊息' ||
        lbl === '傳送' ||
        lbl === '傳送訊息' ||
        lbl === '提交' ||
        lbl === '送信' ||
        lbl === 'メッセージを送信' ||
        aria.includes('send') ||
        aria.includes('submit') ||
        aria.includes('发送') ||
        aria.includes('發送') ||
        aria.includes('傳送') ||
        aria.includes('提交') ||
        aria.includes('送信') ||
        testId.includes('send') ||
        testId.includes('submit') ||
        /\b(send-button|submit)\b/i.test(cls) ||
        (inComposerArea && hasSendIcon) ||
        isFollowUpChipElement(btn, lbl)
      ) {
        engine.onUserManualPrompt();
      }
    }

    function scheduleFollowupForResult(res) {
      if (!res || !isContextAlive()) return;
      const nextDelay =
        typeof res.retryInMs === 'number' && res.retryInMs > 0
          ? res.retryInMs + 100
          : typeof res.pendingRetryInMs === 'number' && res.pendingRetryInMs > 0
            ? res.pendingRetryInMs + 120
            : 0;
      if (nextDelay <= 0) return;
      if (engine.settings.backgroundMode && isBackgroundOrUnfocused(document, window)) {
        sendToBackground({
          type: 'GMAH_SCHEDULE_TICK',
          delayMs: nextDelay,
          reason: res.reason || res.action || 'bg_followup'
        });
      } else {
        const isMultiStep =
          (typeof res.action === 'string' &&
            (res.action.startsWith('stall_recover_') ||
              res.action.startsWith('model_switch_') ||
              res.action.startsWith('missing_chip_') ||
              res.action.startsWith('error_recover_') ||
              res.action.startsWith('error_branch_') ||
              res.action === 'prompt_send_retry')) ||
          (typeof res.reason === 'string' &&
            (res.reason === 'human_pacing' ||
              res.reason.startsWith('stall_recover_') ||
              res.reason.startsWith('model_switch_') ||
              res.reason.startsWith('missing_chip_') ||
              res.reason.startsWith('error_recover_') ||
              res.reason.startsWith('error_branch_')));
        if (isMultiStep) {
          scheduleScan(nextDelay);
        }
      }
    }

    function runScanAndSchedule() {
      if (!isContextAlive() || !canRunScanInCurrentVisibility()) return null;
      const res = engine.scanOnce();
      scheduleFollowupForResult(res);
      return res;
    }

    function handleVisibilityChange() {
      if (!isContextAlive()) return;
      if (!bgPort) {
        connectBackgroundPort();
      }
      if (!document.hidden && engine.settings.backgroundMode) {
        // Returning from hidden / screen-off / sleep: re-acquire keepalive lock, audio keepalive, refresh port & scan immediately
        syncBackgroundKeepaliveLock();
        engine.syncSilentAudioKeepalive();
        forceReconnectBackgroundPort();
        sendToBackground({ type: 'GMAH_TAB_KEEPALIVE', hidden: false });
      } else if (document.hidden && engine.settings.backgroundMode) {
        syncBackgroundKeepaliveLock();
        engine.syncSilentAudioKeepalive();
        sendToBackground({ type: 'GMAH_TAB_KEEPALIVE', hidden: true });
        sendToBackground({
          type: 'GMAH_SCHEDULE_TICK',
          delayMs: 500,
          reason: 'visibility_hidden'
        });
      }
      if (canRunScanInCurrentVisibility()) {
        runScanAndSchedule();
      }
    }

    function handleWindowBlur() {
      if (!isContextAlive()) return;
      if (engine.settings.backgroundMode) {
        if (!bgPort) connectBackgroundPort();
        sendToBackground({ type: 'GMAH_TAB_KEEPALIVE', hidden: Boolean(document.hidden) });
        sendToBackground({
          type: 'GMAH_SCHEDULE_TICK',
          delayMs: 600,
          reason: 'window_blur'
        });
      }
    }

    function handleWindowFocus() {
      if (!isContextAlive()) return;
      if (engine.settings.backgroundMode) {
        syncBackgroundKeepaliveLock();
        engine.syncSilentAudioKeepalive();
        forceReconnectBackgroundPort();
        sendToBackground({ type: 'GMAH_TAB_KEEPALIVE', hidden: Boolean(document.hidden) });
      } else if (!bgPort) {
        connectBackgroundPort();
      }
      if (canRunScanInCurrentVisibility()) {
        runScanAndSchedule();
      }
    }

    function setBgActiveDomFlag(active) {
      try {
        const rootEl = document && document.documentElement;
        if (!rootEl) return;
        if (active) {
          if (typeof rootEl.setAttribute === 'function') {
            rootEl.setAttribute('data-gmah-bg-active', '1');
          }
          if (rootEl.dataset) rootEl.dataset.gmahBgActive = '1';
        } else {
          if (typeof rootEl.removeAttribute === 'function') {
            rootEl.removeAttribute('data-gmah-bg-active');
          }
          if (rootEl.dataset) delete rootEl.dataset.gmahBgActive;
        }
      } catch (_) {}
    }

    // Chromium Background Tab Freezing Shield: holding a unique per-tab shared Web Lock
    // signals Chrome's PageScheduler not to freeze this Gemini tab while backgroundMode is ON.
    function releaseBackgroundKeepaliveLock() {
      bgLockGeneration += 1;
      bgKeepaliveLockPending = false;
      setBgActiveDomFlag(false);
      if (bgKeepaliveLockRelease) {
        const fn = bgKeepaliveLockRelease;
        bgKeepaliveLockRelease = null;
        try { fn(); } catch (_) {}
      }
    }

    function syncBackgroundKeepaliveLock() {
      const shouldHold = Boolean(
        isContextAlive() &&
          engine.settings.enabled &&
          engine.settings.backgroundMode
      );
      if (!shouldHold) {
        releaseBackgroundKeepaliveLock();
        return;
      }
      setBgActiveDomFlag(true);
      if (bgKeepaliveLockRelease || bgKeepaliveLockPending) return;
      const nav = typeof navigator !== 'undefined' ? navigator : (window && window.navigator);
      if (!nav || !nav.locks || typeof nav.locks.request !== 'function') return;
      bgKeepaliveLockPending = true;
      const gen = bgLockGeneration;
      try {
        const lockPromise = nav.locks.request(bgLockName, { mode: 'shared' }, () => {
          return new Promise((resolve) => {
            bgKeepaliveLockPending = false;
            if (
              gen !== bgLockGeneration ||
              !isContextAlive() ||
              !engine.settings.enabled ||
              !engine.settings.backgroundMode
            ) {
              resolve();
              return;
            }
            bgKeepaliveLockRelease = resolve;
          });
        });
        if (lockPromise && typeof lockPromise.catch === 'function') {
          lockPromise.catch(() => {
            if (gen === bgLockGeneration) bgKeepaliveLockPending = false;
          });
        }
      } catch (_) {
        if (gen === bgLockGeneration) bgKeepaliveLockPending = false;
      }
    }

    function handlePageFreeze() {
      releaseBackgroundKeepaliveLock();
      engine.stopSilentAudioKeepalive();
    }

    function handlePageResume() {
      if (!isContextAlive()) return;
      syncBackgroundKeepaliveLock();
      engine.syncSilentAudioKeepalive();
      forceReconnectBackgroundPort();
      if (canRunScanInCurrentVisibility()) {
        runScanAndSchedule();
      }
    }

    function handleViewportResize() {
      if (!isContextAlive()) return;
      engine.recordViewportResize();
      if (canRunScanInCurrentVisibility()) {
        scheduleScan(450);
      }
    }

    function teardownStaleContext() {
      if (contextInvalidated) return;
      contextInvalidated = true;
      releaseBackgroundKeepaliveLock();
      engine.stopSilentAudioKeepalive();
      try {
        if (document && document.documentElement) {
          if (typeof document.documentElement.setAttribute === 'function') {
            document.documentElement.setAttribute('data-gmah-disabled', '1');
          }
          if (
            myExtId &&
            typeof document.documentElement.getAttribute === 'function' &&
            document.documentElement.getAttribute('data-gmah-ext-id') === myExtId &&
            typeof document.documentElement.removeAttribute === 'function'
          ) {
            document.documentElement.removeAttribute('data-gmah-ext-id');
          }
        }
      } catch (_) {}
      if (observer) {
        try { observer.disconnect(); } catch (_) {}
        observer = null;
      }
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (bgPort) {
        try { bgPort.disconnect(); } catch (_) {}
        bgPort = null;
      }
      if (hud) {
        try { hud.unmount(); } catch (_) {}
      }
      try {
        document.removeEventListener('pointerdown', handlePointerDown, true);
        document.removeEventListener('focusin', handleFocusIn, true);
        document.removeEventListener('input', handleInput, true);
        document.removeEventListener('keydown', handleKeydown, true);
        document.removeEventListener('click', handleClick, true);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        document.removeEventListener('freeze', handlePageFreeze);
        document.removeEventListener('resume', handlePageResume);
        window.removeEventListener('blur', handleWindowBlur);
        window.removeEventListener('focus', handleWindowFocus);
        window.removeEventListener('resize', handleViewportResize);
        if (window.visualViewport && typeof window.visualViewport.removeEventListener === 'function') {
          window.visualViewport.removeEventListener('resize', handleViewportResize);
        }
        window.removeEventListener('pagehide', handlePageFreeze);
        window.removeEventListener('beforeunload', handlePageFreeze);
      } catch (_) {}
      try {
        delete window.__GMAH_BOOTSTRAPPED__;
      } catch (_) {
        window.__GMAH_BOOTSTRAPPED__ = false;
      }
    }

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('input', handleInput, true);
    document.addEventListener('keydown', handleKeydown, true);
    document.addEventListener('click', handleClick, true);

    // Observe DOM mutations outside HUD (including open ShadowRoots of Material Web Components).
    // When tab is hidden/minimized or unfocused and backgroundMode is on, use microtask scheduling
    // PLUS Service Worker delayed ticks so Chrome's background timer throttling can never stall clicks!
    let lastMicrotaskScanAt = 0;
    let microtaskQueued = false;
    const observedShadowRoots = typeof WeakSet === 'function' ? new WeakSet() : null;

    function observeShadowTree(rootNode) {
      if (!observer || !rootNode) return;
      const attach = (sr) => {
        if (!sr || (observedShadowRoots && observedShadowRoots.has(sr))) return;
        if (observedShadowRoots) observedShadowRoots.add(sr);
        try {
          observer.observe(sr, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['disabled', 'hidden', 'aria-hidden', 'aria-disabled']
          });
        } catch (_) {}
      };
      if (rootNode.shadowRoot) {
        attach(rootNode.shadowRoot);
        observeShadowTree(rootNode.shadowRoot);
      }
      if (typeof rootNode.querySelectorAll === 'function') {
        const descendants = rootNode.querySelectorAll('*');
        for (let i = 0; i < descendants.length; i++) {
          const d = descendants[i];
          if (d && d.shadowRoot && !isIgnoredAncestor(d)) {
            attach(d.shadowRoot);
            observeShadowTree(d.shadowRoot);
          }
        }
      }
    }

    function scheduleScan(delay) {
      if (!isContextAlive() || !settingsReady) return;
      if (isBackgroundOrUnfocused(document, window) && engine.settings.backgroundMode) {
        if (!microtaskQueued) {
          microtaskQueued = true;
          Promise.resolve().then(() => {
            microtaskQueued = false;
            if (!isContextAlive() || !canRunScanInCurrentVisibility()) return;
            const now = Date.now();
            if (now - lastMicrotaskScanAt >= 200) {
              lastMicrotaskScanAt = now;
              runScanAndSchedule();
            } else {
              // Fast 250ms SW follow-up so rapid MCP Allow dialogs aren't delayed while Continue still settles cleanly
              sendToBackground({
                type: 'GMAH_SCHEDULE_TICK',
                delayMs: 250,
                reason: 'bg_mutation_burst'
              });
            }
          });
        }
        return;
      }
      if (scanTimer) return;
      scanTimer = setTimeout(() => {
        scanTimer = null;
        if (!isContextAlive() || !canRunScanInCurrentVisibility()) return;
        runScanAndSchedule();
      }, delay);
    }

    if (typeof MutationObserver === 'function' && document.body) {
      observer = new MutationObserver((mutations) => {
        if (!isContextAlive()) return;
        let relevantContent = false;
        let relevantAttr = false;
        for (const m of mutations) {
          if (m.addedNodes && m.addedNodes.length > 0) {
            for (let i = 0; i < m.addedNodes.length; i++) {
              const added = m.addedNodes[i];
              if (added && added.nodeType === 1 && !isIgnoredAncestor(added)) {
                observeShadowTree(added);
              }
            }
          }
          if (m.target && !isIgnoredAncestor(m.target) && !isNoisyMutationTarget(m.target)) {
            if (m.type === 'attributes') {
              relevantAttr = true;
            } else if (m.type === 'childList') {
              // Ignore body/container childList mutations that ONLY add/remove HUD, tooltip, backdrop, or ripple nodes
              const added = m.addedNodes || [];
              const removed = m.removedNodes || [];
              let hasSubstantiveNode = added.length === 0 && removed.length === 0;
              for (let i = 0; !hasSubstantiveNode && i < added.length; i++) {
                const n = added[i];
                if (n && !isIgnoredAncestor(n) && !isNoisyMutationTarget(n)) {
                  hasSubstantiveNode = true;
                }
              }
              for (let i = 0; !hasSubstantiveNode && i < removed.length; i++) {
                const n = removed[i];
                if (n && !isIgnoredAncestor(n) && !isNoisyMutationTarget(n)) {
                  hasSubstantiveNode = true;
                }
              }
              if (hasSubstantiveNode) {
                relevantContent = true;
              }
            } else {
              relevantContent = true;
            }
          }
        }
        if (relevantContent) {
          engine.recordMutation();
          scheduleScan(300);
        } else if (relevantAttr) {
          scheduleScan(200);
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['disabled', 'hidden', 'aria-hidden', 'aria-disabled']
      });
      observeShadowTree(document.body);
    }

    // Background Service Worker Port (keeps scanning alive at 1.5s intervals + seamless 4-min rotation)
    let quickReconnectCount = 0;
    let lastQuickReconnectWindowAt = 0;
    let rotatingPort = false;

    function forceReconnectBackgroundPort() {
      if (!isContextAlive()) return;
      if (bgPort) {
        rotatingPort = true;
        const old = bgPort;
        bgPort = null;
        try { old.disconnect(); } catch (_) {}
        rotatingPort = false;
      }
      connectBackgroundPort();
    }

    function connectBackgroundPort() {
      if (!isContextAlive()) return;
      if (
        typeof chrome === 'undefined' ||
        !chrome.runtime ||
        !chrome.runtime.id ||
        typeof chrome.runtime.connect !== 'function'
      ) {
        return;
      }
      if (bgPort) return;
      try {
        const port = chrome.runtime.connect({ name: 'gmah-tab' });
        bgPort = port;
        port.onMessage.addListener((msg) => {
          if (!isContextAlive()) return;
          quickReconnectCount = 0;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'GMAH_ROTATE_PORT') {
            // Proactively replace the long-lived port before Chrome's 5-min MV3 forced disconnect
            port.__gmahRotating = true;
            if (bgPort === port) {
              bgPort = null;
            }
            try { port.disconnect(); } catch (_) {}
            connectBackgroundPort();
            return;
          }
          if (msg.type === 'GMAH_BG_TICK') {
            if (canRunScanInCurrentVisibility()) {
              runScanAndSchedule();
            }
            try {
              if (bgPort === port) {
                port.postMessage({ type: 'GMAH_TAB_PONG', ts: Date.now(), hidden: Boolean(document.hidden) });
              }
            } catch (_) {
              // Ignore transient port close
            }
          }
        });
        port.onDisconnect.addListener(() => {
          if (bgPort === port) {
            bgPort = null;
          }
          if (port.__gmahRotating || !isContextAlive()) return;
          if (!chrome.runtime || !chrome.runtime.id) {
            teardownStaleContext();
            return;
          }
          const reconnectNow = Date.now();
          if (reconnectNow - lastQuickReconnectWindowAt >= 30000) {
            quickReconnectCount = 0;
            lastQuickReconnectWindowAt = reconnectNow;
          }
          if (isBackgroundOrUnfocused(document, window) && engine.settings.backgroundMode && quickReconnectCount < 10) {
            quickReconnectCount += 1;
            // Wake Service Worker via sendMessage before reconnecting Port so restarts don't burn retries
            if (typeof chrome.runtime.sendMessage === 'function') {
              try {
                chrome.runtime.sendMessage({ type: 'GMAH_TAB_KEEPALIVE', hidden: Boolean(document.hidden) }, () => {
                  void (chrome.runtime && chrome.runtime.lastError);
                  if (isContextAlive() && !bgPort) connectBackgroundPort();
                });
                return;
              } catch (_) {}
            }
            Promise.resolve().then(() => connectBackgroundPort());
            return;
          }
          if (!reconnectTimer) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connectBackgroundPort();
            }, 2500);
          }
        });
        port.postMessage({
          type: 'GMAH_TAB_HELLO',
          url: window.location.href,
          hidden: Boolean(document.hidden),
          stallAlertActive: Boolean(engine.stallAlertActive),
          breakerTripped: Boolean(engine.circuitBreaker && engine.circuitBreaker.tripped)
        });
      } catch (_) {
        bgPort = null;
        isContextAlive();
      }
    }

    connectBackgroundPort();
    syncBackgroundKeepaliveLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('freeze', handlePageFreeze);
    document.addEventListener('resume', handlePageResume);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('resize', handleViewportResize);
    if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', handleViewportResize);
    }
    window.addEventListener('pagehide', handlePageFreeze);
    window.addEventListener('beforeunload', handlePageFreeze);

    // Periodic foreground heartbeat (Service Worker Port + Alarms take over when tab is hidden)
    heartbeatInterval = setInterval(() => {
      if (!isContextAlive()) return;
      syncBackgroundKeepaliveLock();
      if (!bgPort && engine.settings.enabled && engine.settings.backgroundMode) {
        connectBackgroundPort();
      }
      if (hud && engine.settings.showHud && !document.getElementById('gmah-hud')) {
        hud.mount();
      }
      if (canRunScanInCurrentVisibility()) {
        runScanAndSchedule();
      }
    }, 900);

    // Runtime message listener for popup quick actions & background alarm wakes
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (!isContextAlive() || !msg || typeof msg !== 'object') return;
        if (msg.type === 'GMAH_BG_TICK') {
          if (
            !bgPort ||
            msg.source === 'pong_recovery' ||
            msg.source === 'alarm' ||
            msg.source === 'resync' ||
            msg.source === 'keepalive_sync'
          ) {
            forceReconnectBackgroundPort();
          }
          if (canRunScanInCurrentVisibility()) {
            const res = runScanAndSchedule();
            sendResponse({ ok: true, result: res });
          } else {
            sendResponse({ ok: true, skipped: 'background_disabled' });
          }
        } else if (msg.type === 'GMAH_APPLY_SETTINGS' && msg.settings) {
          const prevPrefModel = engine.globalSettings ? engine.globalSettings.preferredModel : '';
          const prevPrefLevel = engine.globalSettings ? engine.globalSettings.preferredThinkingLevel : '';
          engine.updateSettings(msg.settings, false);
          syncBackgroundKeepaliveLock();
          if (engine.settings.enabled && engine.settings.backgroundMode && !bgPort) {
            connectBackgroundPort();
          }
          const modelOrLevelChanged =
            engine.globalSettings.preferredModel !== prevPrefModel ||
            engine.globalSettings.preferredThinkingLevel !== prevPrefLevel;
          if (
            modelOrLevelChanged &&
            engine.settings.enabled &&
            engine.settings.modelLockEnabled &&
            engine.settings.preferredModel &&
            !engine.isGenerating &&
            canRunScanInCurrentVisibility()
          ) {
            const switchRes = engine.forceModelCheckOrSwitch({ inspectOnly: false });
            scheduleFollowupForResult(switchRes);
          }
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_UPDATE_CHAT_OVERRIDE' && msg.override) {
          engine.syncConversationKeyFromLocation();
          const ov = Object.assign({}, msg.override);
          if (ov.silentAudioKeepalive === true && !engine.settings.backgroundMode && !Object.prototype.hasOwnProperty.call(ov, 'backgroundMode')) {
            ov.backgroundMode = true;
          }
          engine.updateChatOverride(ov, true);
          syncBackgroundKeepaliveLock();
          if (engine.settings.enabled && engine.settings.backgroundMode && !bgPort) {
            connectBackgroundPort();
          }
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_RESET_CHAT_OVERRIDE') {
          engine.clearChatOverride(true);
          syncBackgroundKeepaliveLock();
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_GET_STATE') {
          engine.syncConversationKeyFromLocation();
          if (engine.settings.enabled && engine.settings.backgroundMode && !bgPort) {
            connectBackgroundPort();
          }
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_RESET_BREAKER') {
          engine.clearBreaker();
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_EMERGENCY_STOP') {
          engine.emergencyStop();
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_FORCE_STALL_RECOVER') {
          const res = engine.forceStallRecovery();
          scheduleFollowupForResult(res);
          sendResponse({ ok: true, result: res, state: engine.getState() });
        } else if (msg.type === 'GMAH_DETECT_MODELS') {
          const res = engine.forceModelCheckOrSwitch({ inspectOnly: true });
          scheduleFollowupForResult(res);
          sendResponse({ ok: true, result: res, state: engine.getState() });
        } else if (msg.type === 'GMAH_FORCE_MODEL_SWITCH') {
          const res = engine.forceModelCheckOrSwitch({
            inspectOnly: false,
            model: typeof msg.model === 'string' ? msg.model : undefined
          });
          scheduleFollowupForResult(res);
          sendResponse({ ok: true, result: res, state: engine.getState() });
        } else if (msg.type === 'GMAH_USE_CURRENT_MODEL') {
          const info = engine.detectCurrentModelInfo();
          const detected = D.sanitizeModelName(info && info.detectedModel, '');
          if (detected) {
            engine.updateSettings({ preferredModel: detected }, true);
            engine.addLog(engine.tr('logPreferredModelSet', { model: detected }));
          }
          sendResponse({ ok: true, detectedModel: detected, state: engine.getState() });
        } else if (msg.type === 'GMAH_RESET_HUD_POS') {
          if (hud && typeof hud.resetPosition === 'function') {
            hud.resetPosition();
          }
          sendResponse({ ok: true, state: engine.getState() });
        } else if (msg.type === 'GMAH_OPEN_GUIDE') {
          if (engine.globalSettings.hudMinimized) {
            engine.updateSettings({ hudMinimized: false }, true);
          }
          if (hud && typeof hud.openGuide === 'function') {
            hud.openGuide(0);
          }
          sendResponse({ ok: true, state: engine.getState() });
        }
      });
    }
  }

  bootstrapBrowser();
})(typeof globalThis !== 'undefined' ? globalThis : window);
