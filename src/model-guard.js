(function (root) {
  'use strict';

  const D =
    root.GMAH_DEFAULTS ||
    (typeof require === 'function' ? require('../defaults.js') : null);
  const C =
    root.GMAH_DOM_CACHE ||
    (typeof require === 'function' ? require('./dom-cache.js') : null);
  const Q =
    root.GMAH_DOM_QUERIES ||
    (typeof require === 'function' ? require('./dom-queries.js') : null);

  if (!D || !C || !Q) {
    throw new Error('GMAH_DEFAULTS, GMAH_DOM_CACHE and GMAH_DOM_QUERIES must be loaded before src/model-guard.js');
  }

  const {
    getActiveScanContext,
    invalidateScanContext,
    getCachedComputedStyle,
    getCachedRect,
    readNodeTextFast,
    isIgnoredAncestor,
    isIgnoredForModelSwitcher,
    isInsideMenu,
    isBackgroundOrUnfocused,
    isNodeDisabled,
    isNodeDisplayed,
    isIconOrDecorativeNode,
    appendLabelChunk,
    extractVisibleLabelText,
    collectSearchRoots,
    queryAllFromRoots,
    containsDeep
  } = C;

  const {
    ALERT_COMBINED_SELECTOR,
    STOP_ICON_SELECTOR,
    SEND_ICON_SELECTOR,
    isNonChatGeminiUrl,
    getAssistantTurns,
    computeResponseFingerprint,
    isInsideHudOrNonComposer,
    isStopButtonElement,
    isInsideRichTextareaOrInputArea,
    findPromptInput,
    readPromptInputText,
    stripIconGlyphsAndLigatures
  } = Q;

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

  const STRONG_MODEL_SWITCHER_COMBINED = MODEL_SWITCHER_SELECTORS.slice(0, 7).join(',');
  const BROAD_MODEL_SWITCHER_COMBINED = MODEL_SWITCHER_SELECTORS.slice(7).join(',');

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
  const MODEL_MENU_CONTAINER_COMBINED = MODEL_MENU_CONTAINER_SELECTORS.join(',');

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
      const rect = getCachedRect(el, getActiveScanContext(doc, win));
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

  const MODEL_SWITCHER_DOM_PRESENCE_COMBINED = MODEL_SWITCHER_DOM_PRESENCE_SELECTORS.join(',');

  function hasHiddenModelSwitcherInDom(doc, win, searchRoots) {
    if (!doc) return false;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const seen = new Set();
    const nodes = queryAllFromRoots(roots, MODEL_SWITCHER_DOM_PRESENCE_COMBINED, []);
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
    return false;
  }

  function findModelSwitcherButton(doc, win, searchRoots, preferredModel) {
    if (!doc) return null;
    const roots = Array.isArray(searchRoots) ? searchRoots : collectSearchRoots(doc.body || doc, []);
    const seen = new Set();

    // Pass 1: Explicit Gemini model switcher selectors (covers desktop header, composer bar, narrow/mobile layouts).
    // Query strong selectors in ONE combined QSA first; short-circuit immediately if a strict-visible enabled trigger matches
    // instead of running 20+ fallback selectors across a 20,000-node DOM on every scan.
    let bestExplicit = null;
    const evaluateCandidates = (nodes, isStrongSelector) => {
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
    };

    evaluateCandidates(queryAllFromRoots(roots, STRONG_MODEL_SWITCHER_COMBINED, []), true);
    // Short-circuit: a strong strict-visible enabled trigger (score >= 185) beats any broad selector (max 205 only if broad has everything while strong lacked zone+chevron+known)
    if (!bestExplicit || bestExplicit.score < 205) {
      evaluateCandidates(queryAllFromRoots(roots, BROAD_MODEL_SWITCHER_COMBINED, []), false);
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
        const rawText = readNodeTextFast(el);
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
        const lines = readNodeTextFast(el)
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
      const st = getCachedComputedStyle(icon, w, getActiveScanContext(doc, w));
      if (st) {
        if (st.display === 'none' || st.visibility === 'hidden') return false;
        const op = parseFloat(st.opacity);
        if (st.opacity !== '' && Number.isFinite(op) && op === 0) return false;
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
    const menuNodes = queryAllFromRoots(roots, MODEL_MENU_CONTAINER_COMBINED, []);
    for (const node of menuNodes) {
      if (!node || seen.has(node) || isIgnoredForModelSwitcher(node)) continue;
      seen.add(node);
      const tag = (node.tagName || '').toUpperCase();
      const testId = (node.getAttribute && node.getAttribute('data-test-id') || '').toLowerCase();
      const isExplicit =
        tag === 'BARD-MODE-SWITCHER-MENU' ||
        testId.includes('bard-mode-menu') ||
        testId.includes('model-menu');
      containers.push({ node, explicit: isExplicit });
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

  class ModelGuardMixin {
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
        const txt = readNodeTextFast(n).trim();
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
          invalidateScanContext();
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
          invalidateScanContext();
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
      invalidateScanContext();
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
        invalidateScanContext();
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
      invalidateScanContext();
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
  }

  function installModelGuardMethods(proto) {
    for (const name of Object.getOwnPropertyNames(ModelGuardMixin.prototype)) {
      if (name !== 'constructor') {
        proto[name] = ModelGuardMixin.prototype[name];
      }
    }
  }

  const exportsObj = {
    MODEL_SWITCHER_SELECTORS,
    MODEL_REVERT_WINDOW_MS,
    getDeepActiveElement,
    isUserComposerFocused,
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
    dismissModelMenu,
    installModelGuardMethods
  };

  root.GMAH_MODEL_GUARD = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
