(function (root) {
  'use strict';

  const D =
    root.GMAH_DEFAULTS ||
    (typeof require === 'function' ? require('../defaults.js') : null);

  const HIDDEN_CLASS_RE = /\b(ng-hide|cdk-visually-hidden|visually-hidden|display-none|d-none|invisible)\b/i;
  const DECORATIVE_CLASS_RE =
    /\b(mat-icon|material-icons|material-symbols(?:-outlined|-rounded|-sharp)?|google-symbols|mat-mdc-button-touch-target|mat-ripple|cdk-visually-hidden)\b/i;
  const NOISY_CLASS_RE =
    /\b(mat-ripple|mat-mdc-ripple-element|mat-ripple-element|mat-mdc-button-ripple|mdc-button__ripple|cdk-overlay-backdrop|cdk-visually-hidden|mdc-tooltip|mat-mdc-tooltip|streaming-indicator|loading-text)\b/i;
  const MODEL_IGNORED_CLASS_RE = /\b(model-response|response-container|user-query)\b/i;
  const DISABLED_CLASS_RE =
    /\b(disabled|is-disabled|mat-mdc-button-disabled|mdc-button--disabled|mat-mdc-menu-item-disabled|mdc-list-item--disabled|locked|unavailable)\b/i;
  const SCALE_ZERO_RE = /scale\(\s*0(?:\s*,\s*0)?\s*\)/i;

  const STYLE_ERR_SENTINEL = {};
  const RECT_ERR_SENTINEL = {};

  // Per-rootNode incremental ShadowRoot registry (populated by MutationObserver in browser)
  const shadowRegistryMap = typeof WeakMap === 'function' ? new WeakMap() : null;

  class ShadowRootRegistry {
    constructor(rootNode, onNewShadowRoot) {
      this.rootNode = rootNode;
      this.onNewShadowRoot = typeof onNewShadowRoot === 'function' ? onNewShadowRoot : null;
      this.hosts = new Set();
      this._initialScanned = false;
    }

    init() {
      if (this._initialScanned) return;
      this._initialScanned = true;
      this.scanSubtree(this.rootNode, 0);
    }

    registerHost(host, depth, visited) {
      if (!host || !host.shadowRoot) return;
      const sr = host.shadowRoot;
      if (visited && visited.has(sr)) return;
      if (visited) visited.add(sr);
      const isNew = !this.hosts.has(host);
      if (isNew && this.hosts.size < 255) {
        this.hosts.add(host);
        if (this.onNewShadowRoot) {
          try { this.onNewShadowRoot(sr); } catch (_) {}
        }
      }
      if (depth < 32) {
        this.scanSubtree(sr, depth + 1, visited);
      }
    }

    scanSubtree(node, depth, seen) {
      if (!node) return;
      const d = typeof depth === 'number' ? depth : 0;
      if (d >= 32 || this.hosts.size >= 255) return;
      const visited = seen || new Set();
      if (visited.has(node)) return;
      visited.add(node);

      if (node.shadowRoot) {
        this.registerHost(node, d, visited);
      }

      // Fast path: leaf elements without children need zero traversal or qsa('*')
      const children = node.children;
      if (children && typeof children.length === 'number') {
        if (children.length === 0) return;
        // Iterative DFS using child arrays avoids creating huge NodeList allocations from qsa('*')
        const stack = [];
        for (let i = children.length - 1; i >= 0; i--) {
          stack.push(children[i]);
        }
        let guard = 0;
        while (stack.length > 0 && guard++ < 50000) {
          const cur = stack.pop();
          if (!cur || cur.nodeType !== 1 || visited.has(cur)) continue;
          visited.add(cur);
          if (cur.shadowRoot) {
            this.registerHost(cur, d + 1, visited);
          }
          const ch = cur.children;
          if (ch && ch.length > 0) {
            for (let i = ch.length - 1; i >= 0; i--) {
              stack.push(ch[i]);
            }
          }
        }
        return;
      }

      if (typeof node.querySelectorAll === 'function') {
        try {
          const all = node.querySelectorAll('*');
          for (let i = 0; i < all.length; i++) {
            const cur = all[i];
            if (cur && cur.shadowRoot && !visited.has(cur.shadowRoot)) {
              this.registerHost(cur, d + 1, visited);
            }
          }
        } catch (_) {}
      }
    }

    getRoots() {
      const roots = [this.rootNode];
      if (this.hosts.size === 0) return roots;
      const seen = new Set([this.rootNode]);
      for (const host of Array.from(this.hosts)) {
        if (!host || host.isConnected === false || !host.shadowRoot) {
          this.hosts.delete(host);
          continue;
        }
        const sr = host.shadowRoot;
        if (!seen.has(sr)) {
          seen.add(sr);
          roots.push(sr);
        }
      }
      return roots;
    }

    clear() {
      this.hosts.clear();
      this._initialScanned = false;
    }
  }

  function registerShadowRegistry(rootNode, registry) {
    if (shadowRegistryMap && rootNode && registry) {
      shadowRegistryMap.set(rootNode, registry);
    }
  }

  function unregisterShadowRegistry(rootNode) {
    if (shadowRegistryMap && rootNode) {
      shadowRegistryMap.delete(rootNode);
    }
  }

  function getShadowRegistry(rootNode) {
    return shadowRegistryMap && rootNode ? shadowRegistryMap.get(rootNode) || null : null;
  }

  // Per-scan memoization context: eliminates duplicate style, rect, ancestor, QSA & text reads within one scan tick
  let activeScanCtx = null;

  function createScanContext(doc, win) {
    return {
      doc: doc || null,
      win: win || null,
      ignored: new WeakMap(),
      ignoredForModel: new WeakMap(),
      computedStyle: new WeakMap(),
      rect: new WeakMap(),
      // Ancestor visibility state: 0 = hidden, 1 = visible, 2 = visible-except-pointer-events-none
      visChainStrict: new WeakMap(),
      visChainRelaxed: new WeakMap(),
      dispChainStrict: new WeakMap(),
      dispChainRelaxed: new WeakMap(),
      qsaCache: new Map(),
      primaryRootNode: null,
      primaryRoots: null,
      turnTextCache: new WeakMap(),
      olderTurnsRef: null,
      olderTurnsLatest: null,
      olderTurnsSet: null,
      insideOlderTurnCache: null,
      stopButtonStrict: undefined,
      stopButtonLoose: undefined,
      userStoppedNotice: undefined,
      isBgOrUnfocused: undefined,
      isWindowMinimized: undefined
    };
  }

  function getActiveScanContext(doc, win) {
    if (!activeScanCtx) return null;
    if (doc && activeScanCtx.doc && activeScanCtx.doc !== doc) return null;
    if (win && activeScanCtx.win && activeScanCtx.win !== win) return null;
    return activeScanCtx;
  }

  function invalidateScanContext() {
    if (!activeScanCtx) return;
    activeScanCtx = createScanContext(activeScanCtx.doc, activeScanCtx.win);
  }

  function withScanContext(doc, win, fn) {
    const prev = activeScanCtx;
    if (prev && prev.doc === doc && prev.win === win) {
      return fn(prev);
    }
    const ctx = createScanContext(doc, win);
    activeScanCtx = ctx;
    try {
      return fn(ctx);
    } finally {
      activeScanCtx = prev;
    }
  }

  function getCachedComputedStyle(el, win, ctx) {
    if (!el || !win || typeof win.getComputedStyle !== 'function') return null;
    if (ctx && ctx.computedStyle.has(el)) {
      const cached = ctx.computedStyle.get(el);
      return cached === STYLE_ERR_SENTINEL ? null : cached;
    }
    try {
      const st = win.getComputedStyle(el);
      if (ctx) ctx.computedStyle.set(el, st || null);
      return st || null;
    } catch (_) {
      if (ctx) ctx.computedStyle.set(el, STYLE_ERR_SENTINEL);
      return null;
    }
  }

  function getCachedRect(el, ctx) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    if (ctx && ctx.rect.has(el)) {
      const cached = ctx.rect.get(el);
      return cached === RECT_ERR_SENTINEL ? null : cached;
    }
    try {
      const r = el.getBoundingClientRect();
      if (ctx) ctx.rect.set(el, r || null);
      return r || null;
    } catch (_) {
      if (ctx) ctx.rect.set(el, RECT_ERR_SENTINEL);
      return null;
    }
  }

  /**
   * Zero-reflow text read helper: prefers textContent (no layout calculation) and
   * falls back to innerText only if textContent is empty/absent.
   */
  function readNodeTextFast(node) {
    if (!node) return '';
    try {
      const tc = node.textContent;
      if (typeof tc === 'string' && tc.length > 0) return tc;
      const it = node.innerText;
      return typeof it === 'string' ? it : '';
    } catch (_) {
      return '';
    }
  }

  /**
   * Caches latest turn text snapshots (textContent & optional innerText) once per scan tick.
   */
  function getTurnTextSnapshot(turn, needInnerText) {
    if (!turn) {
      return { rawText: '', innerText: '', normRaw: '', normInner: '' };
    }
    const ctx = activeScanCtx;
    let snap = ctx ? ctx.turnTextCache.get(turn) : null;
    if (!snap) {
      let rawText = '';
      try { rawText = String(turn.textContent || ''); } catch (_) {}
      snap = {
        rawText,
        innerText: null,
        normRaw: null,
        normInner: null
      };
      if (ctx) ctx.turnTextCache.set(turn, snap);
    }
    if (needInnerText && snap.innerText === null) {
      let it = '';
      try {
        // In real browsers, if the turn has no own innerText override and we only need text,
        // innerText is read at most ONCE per scan tick and memoized across all detectors.
        it = String(turn.innerText || snap.rawText || '');
      } catch (_) {
        it = snap.rawText;
      }
      snap.innerText = it;
    }
    return snap;
  }

  function getParentAcrossShadow(node) {
    try {
      return node.parentElement || (node.getRootNode && node.getRootNode().host) || null;
    } catch (_) {
      return null;
    }
  }

  function isIgnoredAncestor(el) {
    if (!el) return false;
    const ctx = activeScanCtx;
    if (ctx && el.nodeType === 1 && ctx.ignored.has(el)) {
      return ctx.ignored.get(el);
    }

    let cur = el;
    let depth = 0;
    const visited = new Set();
    const chain = [];
    if (cur && cur.nodeType !== 1) {
      try {
        cur = cur.parentElement || cur.parentNode || null;
        if (cur && cur.nodeType === 11 && cur.host) cur = cur.host;
      } catch (_) {
        cur = null;
      }
    }

    let result = false;
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (ctx && ctx.ignored.has(cur)) {
        result = ctx.ignored.get(cur);
        break;
      }
      if (visited.has(cur)) break;
      visited.add(cur);
      chain.push(cur);
      try {
        if (cur.id === 'gmah-hud') { result = true; break; }
        if (cur.getAttribute && cur.getAttribute('data-gmah-ignore') === 'true') { result = true; break; }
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
          result = true;
          break;
        }
        if (cur.getAttribute) {
          const role = (cur.getAttribute('role') || '').toLowerCase();
          if (role === 'navigation' || role === 'menubar') { result = true; break; }
          if (cur.getAttribute('contenteditable') === 'true') { result = true; break; }
          const testId = (cur.getAttribute('data-test-id') || '').toLowerCase();
          if (
            testId &&
            (testId.includes('conversation-list') ||
              testId.includes('sidebar') ||
              testId.includes('sidenav') ||
              testId.includes('feedback') ||
              testId.includes('survey'))
          ) {
            result = true;
            break;
          }
        }
      } catch (_) {}
      cur = getParentAcrossShadow(cur);
    }

    if (ctx && chain.length > 0) {
      if (!result) {
        // Every node in chain is guaranteed non-ignored
        for (let i = 0; i < chain.length; i++) ctx.ignored.set(chain[i], false);
      } else {
        // The starting element and every node below the matching ignored ancestor is ignored
        for (let i = 0; i < chain.length; i++) ctx.ignored.set(chain[i], true);
      }
    }
    return result;
  }

  function isIgnoredForModelSwitcher(el) {
    if (!el) return false;
    const ctx = activeScanCtx;
    if (ctx && el.nodeType === 1 && ctx.ignoredForModel.has(el)) {
      return ctx.ignoredForModel.get(el);
    }

    let cur = el;
    let depth = 0;
    const visited = new Set();
    const chain = [];
    if (cur && cur.nodeType !== 1) {
      try {
        cur = cur.parentElement || cur.parentNode || null;
        if (cur && cur.nodeType === 11 && cur.host) cur = cur.host;
      } catch (_) {
        cur = null;
      }
    }

    let result = false;
    while (cur && cur.nodeType === 1 && depth++ < 64) {
      if (ctx && ctx.ignoredForModel.has(cur)) {
        result = ctx.ignoredForModel.get(cur);
        break;
      }
      if (visited.has(cur)) break;
      visited.add(cur);
      chain.push(cur);
      try {
        if (cur.id === 'gmah-hud') { result = true; break; }
        if (cur.getAttribute && cur.getAttribute('data-gmah-ignore') === 'true') { result = true; break; }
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
          result = true;
          break;
        }
        const cls =
          typeof cur.className === 'string'
            ? cur.className
            : (cur.getAttribute && cur.getAttribute('class')) || '';
        if (cls && MODEL_IGNORED_CLASS_RE.test(cls)) { result = true; break; }
        if (cur.getAttribute) {
          const role = (cur.getAttribute('role') || '').toLowerCase();
          if (role === 'navigation' || role === 'menubar') { result = true; break; }
          if (cur.getAttribute('contenteditable') === 'true') { result = true; break; }
          if ((cur.getAttribute('data-message-author-role') || '').toLowerCase() === 'model') { result = true; break; }
          const testId = (cur.getAttribute('data-test-id') || '').toLowerCase();
          if (
            testId &&
            (testId.includes('conversation-list') ||
              testId.includes('sidebar') ||
              testId.includes('sidenav') ||
              testId.includes('feedback') ||
              testId.includes('survey'))
          ) {
            result = true;
            break;
          }
        }
      } catch (_) {}
      cur = getParentAcrossShadow(cur);
    }

    if (ctx && chain.length > 0) {
      for (let i = 0; i < chain.length; i++) ctx.ignoredForModel.set(chain[i], result);
    }
    return result;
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
      cur = getParentAcrossShadow(cur);
    }
    return false;
  }

  function isInsideMenu(el) {
    return hasAncestorRoleOrTag(el, ['menu'], ['MAT-MENU']);
  }

  function isInsideModalDialog(el) {
    return hasAncestorRoleOrTag(el, ['dialog', 'alertdialog'], ['DIALOG', 'MAT-DIALOG-CONTAINER']);
  }

  function isBackgroundOrUnfocused(doc, win) {
    if (!doc) return false;
    const ctx = getActiveScanContext(doc, win);
    if (ctx && ctx.isBgOrUnfocused !== undefined) {
      return ctx.isBgOrUnfocused;
    }
    let result = false;
    try {
      if (doc.hidden === true || doc.visibilityState === 'hidden' || doc.visibilityState === 'prerender') {
        result = true;
      } else if (doc.minimized === true || doc.isMinimized === true || doc.windowState === 'minimized') {
        result = true;
      }
    } catch (_) {}
    if (!result) {
      const w = win || doc.defaultView || (typeof window !== 'undefined' ? window : null);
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
            result = true;
          }
        } catch (_) {}
      }
    }
    if (!result && typeof doc.hasFocus === 'function') {
      try {
        result = !doc.hasFocus();
      } catch (_) {}
    }
    if (ctx) ctx.isBgOrUnfocused = result;
    return result;
  }

  function checkWindowMinimized(doc, win, ctx) {
    if (ctx && ctx.isWindowMinimized !== undefined) return ctx.isWindowMinimized;
    const isPageHidden = Boolean(doc && doc.hidden === true);
    let result = false;
    if (isPageHidden) {
      try {
        result = Boolean(
          !win ||
            (win.innerWidth === 0 && win.innerHeight === 0) ||
            (win.outerWidth === 0 && win.outerHeight === 0) ||
            (typeof win.screenX === 'number' && win.screenX <= -32000) ||
            (typeof win.screenY === 'number' && win.screenY <= -32000) ||
            (typeof win.screenLeft === 'number' && win.screenLeft <= -32000) ||
            (typeof win.screenTop === 'number' && win.screenTop <= -32000) ||
            win.minimized === true ||
            win.isMinimized === true ||
            win.windowState === 'minimized' ||
            (doc && (doc.minimized === true || doc.isMinimized === true || doc.windowState === 'minimized'))
        );
      } catch (_) {}
    }
    if (ctx) ctx.isWindowMinimized = result;
    return result;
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
      if (cls && DISABLED_CLASS_RE.test(cls)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  /**
   * Memoized ancestor visibility evaluator:
   * Returns 0 (hidden), 1 (visible), or 2 (visible structurally, but an ancestor has pointer-events: none).
   */
  function evalAncestorChain(startNode, win, relaxHiddenLayout, checkPointerEvents, chainCache, ctx) {
    if (!startNode || startNode.nodeType !== 1) return 1;
    if (chainCache && chainCache.has(startNode)) {
      return chainCache.get(startNode);
    }

    const trail = [];
    const visited = new Set();
    let cur = startNode;
    let depth = 0;
    let state = 1; // 1 = visible, 2 = visible-with-pe-none, 0 = hidden

    while (cur && cur.nodeType === 1 && depth++ < 63) {
      if (chainCache && chainCache.has(cur)) {
        const cached = chainCache.get(cur);
        if (cached === 0) state = 0;
        else if (cached === 2 && state === 1) state = 2;
        break;
      }
      if (visited.has(cur)) break;
      visited.add(cur);

      let nodeState = 1;
      try {
        if (cur.hidden === true) {
          nodeState = 0;
        } else if (cur.getAttribute && cur.getAttribute('aria-hidden') === 'true') {
          nodeState = 0;
        } else {
          const curCls =
            typeof cur.className === 'string'
              ? cur.className
              : (cur.getAttribute && cur.getAttribute('class')) || '';
          if (curCls && HIDDEN_CLASS_RE.test(curCls)) {
            nodeState = 0;
          } else {
            const style = getCachedComputedStyle(cur, win, ctx);
            if (style) {
              if (style.display === 'none' || style.visibility === 'hidden') {
                nodeState = 0;
              } else {
                const op = style.opacity !== '' ? parseFloat(style.opacity) : NaN;
                if (!relaxHiddenLayout && Number.isFinite(op) && op === 0) {
                  nodeState = 0;
                } else if (checkPointerEvents && style.pointerEvents === 'none') {
                  nodeState = 2;
                }
              }
            }
          }
        }
      } catch (_) {}

      trail.push({ node: cur, ownState: nodeState });
      if (nodeState === 0) {
        state = 0;
        break;
      }
      if (nodeState === 2) {
        state = 2;
      }
      cur = getParentAcrossShadow(cur);
    }

    if (chainCache && trail.length > 0) {
      let acc = state === 0 ? 0 : (cur && chainCache.has(cur) ? chainCache.get(cur) : 1);
      for (let i = trail.length - 1; i >= 0; i--) {
        const item = trail[i];
        if (item.ownState === 0 || acc === 0) {
          acc = 0;
        } else if (item.ownState === 2 || acc === 2) {
          acc = 2;
        } else {
          acc = 1;
        }
        chainCache.set(item.node, acc);
      }
      return acc;
    }
    return state;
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
    const d = doc || el.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const ctx = getActiveScanContext(d, w);

    const isPageHidden = Boolean(d && d.hidden === true);
    const isBgOrUnfocused = Boolean(d && isBackgroundOrUnfocused(d, w));
    const isWindowMinimized = checkWindowMinimized(d, w, ctx);
    const relaxHiddenLayout = Boolean(opts && opts.relaxHiddenLayout && isBgOrUnfocused);
    const relaxZeroRectOnly = Boolean(opts && opts.relaxZeroRectOnly && isPageHidden);

    let selfDisplay = '';
    let explicitPointerEvents = null;

    // 1. Check self first (cheap fast-reject before walking ancestors)
    try {
      const selfCls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (selfCls && HIDDEN_CLASS_RE.test(selfCls)) return false;

      const style = getCachedComputedStyle(el, w, ctx);
      if (style) {
        selfDisplay = style.display || '';
        if (style.pointerEvents) explicitPointerEvents = style.pointerEvents;
        if (selfDisplay === 'none' || style.visibility === 'hidden') return false;
        const op = style.opacity !== '' ? parseFloat(style.opacity) : NaN;
        if (!relaxHiddenLayout && Number.isFinite(op) && op === 0) return false;
        if (
          (!relaxHiddenLayout && style.width === '0px' && style.height === '0px') ||
          (typeof style.transform === 'string' && SCALE_ZERO_RE.test(style.transform))
        ) {
          return false;
        }
        if (style.pointerEvents === 'none') return false;
      }
    } catch (_) {}

    // 2. Check ancestor chain (heavily memoized in ScanContext)
    const parent = getParentAcrossShadow(el);
    if (parent && parent.nodeType === 1) {
      const chainCache = ctx ? (relaxHiddenLayout ? ctx.visChainRelaxed : ctx.visChainStrict) : null;
      const ancState = evalAncestorChain(parent, w, relaxHiddenLayout, true, chainCache, ctx);
      if (ancState === 0) return false;
      if (ancState === 2 && explicitPointerEvents !== 'auto') return false;
    }

    // 3. Bounding rect check (memoized in ScanContext)
    if (!relaxHiddenLayout && !relaxZeroRectOnly && !isWindowMinimized && selfDisplay !== 'contents') {
      const rect = getCachedRect(el, ctx);
      if (rect && rect.width === 0 && rect.height === 0) return false;
    }
    return true;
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
    const d = doc || el.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const ctx = getActiveScanContext(d, w);

    const isBgOrUnfocused = Boolean(d && isBackgroundOrUnfocused(d, w));
    const isWindowMinimized = checkWindowMinimized(d, w, ctx);
    const relaxHiddenLayout = Boolean(opts && opts.relaxHiddenLayout && isBgOrUnfocused);

    let selfDisplay = '';
    try {
      const selfCls =
        typeof el.className === 'string'
          ? el.className
          : (el.getAttribute && el.getAttribute('class')) || '';
      if (selfCls && HIDDEN_CLASS_RE.test(selfCls)) return false;

      const style = getCachedComputedStyle(el, w, ctx);
      if (style) {
        selfDisplay = style.display || '';
        if (selfDisplay === 'none' || style.visibility === 'hidden') return false;
        const op = style.opacity !== '' ? parseFloat(style.opacity) : NaN;
        if (!relaxHiddenLayout && Number.isFinite(op) && op === 0) return false;
        if (
          (!relaxHiddenLayout && style.width === '0px' && style.height === '0px') ||
          (typeof style.transform === 'string' && SCALE_ZERO_RE.test(style.transform))
        ) {
          return false;
        }
      }
    } catch (_) {}

    const parent = getParentAcrossShadow(el);
    if (parent && parent.nodeType === 1) {
      const chainCache = ctx ? (relaxHiddenLayout ? ctx.dispChainRelaxed : ctx.dispChainStrict) : null;
      const ancState = evalAncestorChain(parent, w, relaxHiddenLayout, false, chainCache, ctx);
      if (ancState === 0) return false;
    }

    if (!relaxHiddenLayout && !isWindowMinimized && selfDisplay !== 'contents') {
      const rect = getCachedRect(el, ctx);
      if (rect && rect.width === 0 && rect.height === 0) return false;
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
    if (cls && DECORATIVE_CLASS_RE.test(cls)) {
      return true;
    }
    return false;
  }

  function appendLabelChunk(acc, part) {
    const cleanPart = typeof part === 'string' ? part.replace(/[\u200B-\u200D\uFEFF]/g, '') : '';
    if (!cleanPart) return acc;
    if (!acc) return cleanPart;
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

      // Zero-reflow leaf text read (prefers textContent over innerText)
      const direct = readNodeTextFast(node).replace(/\s+/g, ' ').trim();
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
   * Collects the root node plus all nested open ShadowRoots.
   * Hot-path: O(K) via ShadowRootRegistry when MutationObserver is active (zero qsa('*')).
   * Fallback: cached once per ScanContext, using iterative child-tree walk before qsa('*').
   */
  function collectSearchRoots(rootNode, out, depth, seen) {
    const isTopCall = !out || out.length === 0;
    const d = typeof depth === 'number' ? depth : 0;

    if (d === 0 && rootNode) {
      // 1. O(K) Incremental ShadowRootRegistry (real browser with MutationObserver)
      const reg = getShadowRegistry(rootNode);
      if (reg) {
        const regRoots = reg.getRoots();
        if (activeScanCtx && !activeScanCtx.primaryRoots && (rootNode === activeScanCtx.doc || rootNode === (activeScanCtx.doc && activeScanCtx.doc.body))) {
          activeScanCtx.primaryRootNode = rootNode;
          activeScanCtx.primaryRoots = regRoots;
        }
        if (isTopCall) return regRoots;
        for (let i = 0; i < regRoots.length; i++) out.push(regRoots[i]);
        return out;
      }

      // 2. Per-scan cache hit for primary root
      if (activeScanCtx && activeScanCtx.primaryRoots && activeScanCtx.primaryRootNode === rootNode) {
        if (isTopCall) return activeScanCtx.primaryRoots;
        for (let i = 0; i < activeScanCtx.primaryRoots.length; i++) out.push(activeScanCtx.primaryRoots[i]);
        return out;
      }
    }

    const roots = out || [];
    if (!rootNode) return roots;
    const visited = seen || new Set();
    if (visited.has(rootNode)) return roots;
    visited.add(rootNode);
    roots.push(rootNode);

    if (d >= 32 || roots.length >= 256) return roots;

    // Prefer iterative child traversal over querySelectorAll('*') to avoid NodeList allocation & selector engine overhead
    if (rootNode.children && typeof rootNode.children.length === 'number') {
      const stack = [];
      for (let i = rootNode.children.length - 1; i >= 0; i--) {
        stack.push(rootNode.children[i]);
      }
      let guard = 0;
      while (stack.length > 0 && roots.length < 256 && guard++ < 60000) {
        const node = stack.pop();
        if (!node || visited.has(node)) continue;
        visited.add(node);
        if (node.shadowRoot && !visited.has(node.shadowRoot)) {
          collectSearchRoots(node.shadowRoot, roots, d + 1, visited);
        }
        const ch = node.children;
        if (ch && ch.length > 0) {
          for (let i = ch.length - 1; i >= 0; i--) {
            stack.push(ch[i]);
          }
        }
      }
    } else if (typeof rootNode.querySelectorAll === 'function') {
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

    if (
      d === 0 &&
      isTopCall &&
      activeScanCtx &&
      !activeScanCtx.primaryRoots &&
      (rootNode === activeScanCtx.doc || rootNode === (activeScanCtx.doc && activeScanCtx.doc.body))
    ) {
      activeScanCtx.primaryRootNode = rootNode;
      activeScanCtx.primaryRoots = roots;
    }
    return roots;
  }

  function queryAllFromRoots(roots, selector, out) {
    const canUseCache =
      Boolean(
        activeScanCtx &&
          activeScanCtx.primaryRoots &&
          roots === activeScanCtx.primaryRoots &&
          (!out || out.length === 0)
      );
    if (canUseCache && activeScanCtx.qsaCache.has(selector)) {
      return activeScanCtx.qsaCache.get(selector);
    }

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

    if (canUseCache) {
      activeScanCtx.qsaCache.set(selector, results);
    }
    return results;
  }

  function queryAllDeep(rootNode, selector, out) {
    return queryAllFromRoots(collectSearchRoots(rootNode, []), selector, out);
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
        if (cls && NOISY_CLASS_RE.test(cls)) {
          return true;
        }
      } catch (_) {}
      cur = getParentAcrossShadow(cur);
    }
    return false;
  }

  const exportsObj = {
    ShadowRootRegistry,
    registerShadowRegistry,
    unregisterShadowRegistry,
    getShadowRegistry,
    withScanContext,
    getActiveScanContext,
    invalidateScanContext,
    getCachedComputedStyle,
    getCachedRect,
    readNodeTextFast,
    getTurnTextSnapshot,
    isIgnoredAncestor,
    isIgnoredForModelSwitcher,
    hasAncestorRoleOrTag,
    isInsideMenu,
    isInsideModalDialog,
    isBackgroundOrUnfocused,
    isNodeDisabled,
    isElementVisible,
    isNodeDisplayed,
    isIconOrDecorativeNode,
    appendLabelChunk,
    extractVisibleLabelText,
    getElementLabel,
    collectSearchRoots,
    queryAllFromRoots,
    queryAllDeep,
    containsDeep,
    isNodeBefore,
    isNoisyMutationTarget
  };

  root.GMAH_DOM_CACHE = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
