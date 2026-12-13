'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const D = require('../defaults.js');
const {
  GmahEngine,
  hasActiveToolOrThinking,
  stripIconGlyphsAndLigatures,
  isGarbledModelText,
  cleanModelTriggerText,
  findModelSwitcherButton,
  extractUserSelectedModelFromEvent,
  findCancelGenerationDialog
} = require('../content.js');
const {
  createBackgroundController,
  mainWorldClickByToken,
  mainWorldFillPromptByToken
} = require('../background.js');
const { createHud } = require('../hud.js');
const { createPopupController } = require('../popup.js');

function matchSingle(el, sel) {
  const s = sel.trim();
  if (!s || el.nodeType !== 1) return false;
  if (s === '*') return true;
  let rem = s;
  const tagM = rem.match(/^([a-zA-Z0-9_-]+)/);
  if (tagM) {
    if (el.tagName.toLowerCase() !== tagM[1].toLowerCase()) return false;
    rem = rem.slice(tagM[0].length);
  }
  while (rem.length > 0) {
    if (rem[0] === '#') {
      const m = rem.match(/^#([a-zA-Z0-9_-]+)/);
      if (!m || el.id !== m[1]) return false;
      rem = rem.slice(m[0].length);
    } else if (rem[0] === '.') {
      const m = rem.match(/^\.([a-zA-Z0-9_-]+)/);
      if (!m) return false;
      const cls = String(el.className || '').split(/\s+/).filter(Boolean);
      if (!cls.includes(m[1])) return false;
      rem = rem.slice(m[0].length);
    } else if (rem[0] === '[') {
      const m = rem.match(/^\[([a-zA-Z0-9_-]+)(?:(\*?=)"([^"]*)"(\s+i)?)?\]/);
      if (!m) return false;
      const actual = el.getAttribute(m[1]);
      if (actual === null || actual === undefined) return false;
      if (m[2] === '=') {
        if (m[4] ? actual.toLowerCase() !== m[3].toLowerCase() : actual !== m[3]) return false;
      } else if (m[2] === '*=') {
        if (m[4] ? !actual.toLowerCase().includes(m[3].toLowerCase()) : !actual.includes(m[3])) return false;
      }
      rem = rem.slice(m[0].length);
    } else {
      return false;
    }
  }
  return true;
}

function matchesSelectorList(el, list) {
  return String(list || '').split(',').some((part) => {
    const segs = part.trim().split(/\s+(?![^\[]*\])/).filter(Boolean);
    if (segs.length === 0) return false;
    if (!matchSingle(el, segs[segs.length - 1])) return false;
    let cur = el.parentNode;
    for (let i = segs.length - 2; i >= 0; i--) {
      let ok = false;
      while (cur && cur.nodeType === 1) {
        if (matchSingle(cur, segs[i])) {
          ok = true;
          cur = cur.parentNode;
          break;
        }
        cur = cur.parentNode;
      }
      if (!ok) return false;
    }
    return true;
  });
}

class MiniNode {
  constructor(tagName, ownerDocument, opts) {
    const o = opts || {};
    this.nodeType = o.nodeType || 1;
    this.tagName = (tagName || 'DIV').toUpperCase();
    this.ownerDocument = ownerDocument;
    this.attrs = new Map();
    this.children = [];
    this.parentNode = null;
    this.shadowRoot = null;
    this.style = Object.assign({ display: '', visibility: '', opacity: '', pointerEvents: '', width: '', height: '', transform: '' }, o.style || {});
    this.disabled = Boolean(o.disabled);
    this.hidden = Boolean(o.hidden);
    this.value = o.value !== undefined ? String(o.value) : '';
    this.rect = o.rect || { left: 20, top: 20, width: 120, height: 32 };
    this._ownText = o.text || '';
    this._listeners = new Map();
    this.clickCount = 0;
    this.dispatchedEvents = [];
    if (o.id) this.id = o.id;
    if (o.className) this.className = o.className;
    if (o.attrs) {
      for (const [k, v] of Object.entries(o.attrs)) this.setAttribute(k, v);
    }
  }
  get id() { return this.attrs.get('id') || ''; }
  set id(v) { this.attrs.set('id', String(v)); }
  get className() { return this.attrs.get('class') || ''; }
  set className(v) { this.attrs.set('class', String(v)); }
  get classList() {
    const self = this;
    return {
      add(c) {
        const p = String(self.className || '').split(/\s+/).filter(Boolean);
        if (!p.includes(c)) p.push(c);
        self.className = p.join(' ');
      },
      remove(c) {
        self.className = String(self.className || '').split(/\s+/).filter((x) => x && x !== c).join(' ');
      }
    };
  }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  get isConnected() {
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument.body || cur === this.ownerDocument.documentElement) return true;
      cur = cur.parentNode;
    }
    return false;
  }
  get textContent() {
    if (this.children.length === 0) return this._ownText;
    return (this._ownText ? this._ownText + ' ' : '') + this.children.map((c) => c.textContent).join(' ');
  }
  set textContent(v) {
    this._ownText = String(v == null ? '' : v);
    this.children = [];
  }
  get innerText() { return this.textContent; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  removeChild(c) {
    const idx = this.children.indexOf(c);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      c.parentNode = null;
    }
    return c;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  getBoundingClientRect() { return this.rect; }
  focus() {}
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this._listeners.get(type);
    if (!list) return;
    const idx = list.indexOf(fn);
    if (idx >= 0) list.splice(idx, 1);
  }
  dispatchEvent(ev) {
    this.dispatchedEvents.push(ev);
    const list = this._listeners.get(ev && ev.type) || [];
    for (const fn of list.slice()) fn(ev);
    return true;
  }
  click() {
    this.clickCount += 1;
    this.dispatchEvent({ type: 'click', target: this });
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => {
      for (const ch of n.children) {
        if (matchesSelectorList(ch, sel)) out.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

function createEnv(url, opts) {
  const o = opts || {};
  const doc = {
    hidden: Boolean(o.hidden),
    visibilityState: o.hidden ? 'hidden' : 'visible',
    _focused: o.focused !== undefined ? Boolean(o.focused) : !o.hidden,
    hasFocus() { return this._focused; },
    createElement(tag, elOpts) { return new MiniNode(tag, doc, elOpts); },
    getElementById(id) { return doc.body.querySelector(`#${id}`); },
    querySelectorAll(sel) { return doc.body.querySelectorAll(sel); },
    querySelector(sel) { return doc.body.querySelector(sel); },
    addEventListener() {},
    removeEventListener() {}
  };
  doc.documentElement = new MiniNode('HTML', doc);
  doc.body = new MiniNode('BODY', doc);
  doc.documentElement.appendChild(doc.body);
  const win = {
    location: { href: url || 'https://gemini.google.com/app/v23chat' },
    innerWidth: 1280,
    innerHeight: 800,
    getComputedStyle: (el) => el.style || {},
    addEventListener() {},
    removeEventListener() {},
    Event: function Event(type, init) { Object.assign(this, { type }, init || {}); },
    InputEvent: function InputEvent(type, init) { Object.assign(this, { type }, init || {}); },
    MouseEvent: function MouseEvent(type, init) { Object.assign(this, { type }, init || {}); },
    KeyboardEvent: function KeyboardEvent(type, init) { Object.assign(this, { type }, init || {}); }
  };
  doc.defaultView = win;
  return { doc, win };
}

function addComposer(doc) {
  const editor = doc.createElement('div', {
    className: 'ql-editor ql-blank',
    attrs: { contenteditable: 'true', role: 'textbox' }
  });
  const sendBtn = doc.createElement('button', {
    className: 'send-button',
    attrs: { 'aria-label': '发送消息' },
    disabled: true
  });
  editor.addEventListener('input', () => {
    if (editor.textContent.trim()) sendBtn.disabled = false;
  });
  doc.body.appendChild(editor);
  doc.body.appendChild(sendBtn);
  return { editor, sendBtn };
}

function runTests(test) {
  test('v2.3.0 missing bottom-right chip: waits grace period, then auto-types and sends "继续" (including MAIN-world BG escalation)', () => {
    const { doc, win } = createEnv('https://gemini.google.com/app/missing-chip', { hidden: true, focused: false });
    let now = 500000;

    const turn = doc.createElement('model-response', { text: '第一步修改完成。接下来将处理其余模块，是否继续？' });
    doc.body.appendChild(turn);
    const { editor, sendBtn } = addComposer(doc);

    const mwFillCalls = [];
    const mwClickCalls = [];
    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      settings: {
        autoContinue: true,
        autoTypeContinueWhenNoChip: true,
        missingChipContinueDelayMs: 4000,
        missingChipContinuePrompt: '继续',
        backgroundMode: true
      },
      onMainWorldFillPrompt: (payload) => mwFillCalls.push(payload),
      onMainWorldClick: (payload) => {
        mwClickCalls.push(payload);
        if (payload && payload.kind === 'send') {
          editor.textContent = '';
        }
      }
    });

    // t = 0: enters grace wait (giving late-rendering chip a chance to appear)
    const r1 = engine.scanOnce();
    assert.strictEqual(r1.action, 'wait');
    assert.strictEqual(r1.reason, 'missing_chip_grace');
    assert.strictEqual(sendBtn.clickCount, 0);

    // t = +4.1s: grace elapsed, no chip rendered -> fills "继续" and escalates fill to MAIN world
    now += 4100;
    const r2 = engine.scanOnce();
    assert.strictEqual(r2.action, 'missing_chip_fill');
    assert.strictEqual(editor.textContent.trim(), '继续');
    assert.strictEqual(mwFillCalls.length, 1);
    assert.strictEqual(mwFillCalls[0].text, '继续');

    // t = +500ms: settles & sends via Send button + MAIN world click
    now += 500;
    const r3 = engine.scanOnce();
    assert.strictEqual(r3.action, 'missing_chip_sent');
    assert.strictEqual(r3.method, 'button');
    assert.strictEqual(sendBtn.clickCount, 1);
    assert.ok(mwClickCalls.some((c) => c.kind === 'send'));
    assert.strictEqual(engine.taskContinueCount, 1);
    assert.strictEqual(engine.stats.continueCount, 1);

    // Same turn will NOT be auto-sent a second time
    now += 6000;
    const r4 = engine.scanOnce();
    assert.strictEqual(r4.action, 'noop');
    assert.strictEqual(r4.reason, 'no_continue_candidate');
    assert.strictEqual(sendBtn.clickCount, 1);
  });

  test('v2.3.0 missing chip guard: skips normal replies, protects unsent user drafts, and lets late chips win', () => {
    // 1. Normal finished reply without continuation cue -> noop
    {
      const { doc, win } = createEnv();
      let now = 100000;
      doc.body.appendChild(doc.createElement('model-response', { text: '今天天气很好，温度 22 度。' }));
      addComposer(doc);
      const engine = new GmahEngine({ doc, win, now: () => now });
      assert.strictEqual(engine.scanOnce().action, 'noop');
      now += 10000;
      assert.strictEqual(engine.scanOnce().action, 'noop');
    }

    // 2. User already typing draft text in composer -> never overwrite
    {
      const { doc, win } = createEnv();
      let now = 100000;
      doc.body.appendChild(doc.createElement('model-response', { text: '阶段一完成，是否继续下一步？' }));
      const { editor, sendBtn } = addComposer(doc);
      editor.textContent = '等等，先改一下端口';
      const engine = new GmahEngine({ doc, win, now: () => now, settings: { missingChipContinueDelayMs: 2000 } });
      assert.strictEqual(engine.scanOnce().reason, 'missing_chip_grace');
      now += 2500;
      const r = engine.scanOnce();
      assert.strictEqual(r.action, 'skipped');
      assert.strictEqual(r.reason, 'missing_chip_draft_present');
      assert.strictEqual(editor.textContent.trim(), '等等，先改一下端口');
      assert.strictEqual(sendBtn.clickCount, 0);
    }

    // 3. Late-rendering chip appears during grace wait -> clicks chip directly instead of typing!
    {
      const { doc, win } = createEnv();
      let now = 100000;
      const turn = doc.createElement('model-response', { text: '第一部分写完了，是否继续？' });
      doc.body.appendChild(turn);
      const { sendBtn } = addComposer(doc);
      const engine = new GmahEngine({ doc, win, now: () => now, settings: { missingChipContinueDelayMs: 4000 } });
      assert.strictEqual(engine.scanOnce().reason, 'missing_chip_grace');
      now += 1500;
      const lateChip = doc.createElement('button', { className: 'follow-up-chip', text: '继续' });
      turn.appendChild(lateChip);
      const r = engine.scanOnce();
      assert.strictEqual(r.action, 'clicked_continue');
      assert.strictEqual(lateChip.clickCount, 1);
      assert.strictEqual(sendBtn.clickCount, 0);
    }
  });

  test('v2.3.0 background reliability: completed tool/thinking panels do NOT freeze detectGenerating, and mainWorldFillPromptByToken works cleanly', () => {
    const { doc, win } = createEnv('https://gemini.google.com/app/bg-done', { hidden: true, focused: false });
    let now = 600000;

    // Finished turn keeps collapsed "Show thinking" and "Used tool" blocks plus a frozen CSS spinner (no Stop button)
    const turn = doc.createElement('model-response', { text: '文件已修改完成，是否继续下一步？' });
    turn.appendChild(doc.createElement('div', { className: 'tool-call', text: 'Used Desktop Commander' }));
    turn.appendChild(doc.createElement('div', { attrs: { 'data-test-id': 'thinking-accordion' }, text: 'Show thinking' }));
    const contBtn = doc.createElement('button', { text: '继续' });
    turn.appendChild(contBtn);
    doc.body.appendChild(turn);
    doc.body.appendChild(doc.createElement('mat-progress-spinner'));

    const engine = new GmahEngine({ doc, win, now: () => now, settings: { backgroundMode: true } });
    // Completed collapsed blocks must NOT report active tool/thinking
    assert.strictEqual(hasActiveToolOrThinking(doc, win, null, [turn]), false);
    // Grace timer starts at t=0
    assert.strictEqual(engine.scanOnce().reason, 'generating');
    // Unblocks in 2.3s (NOT stuck for 45s!) and clicks Continue in background
    now += 2300;
    const res = engine.scanOnce();
    assert.strictEqual(res.action, 'clicked_continue');
    assert.strictEqual(contBtn.clickCount, 1);

    // Direct unit verification of mainWorldFillPromptByToken in MAIN world
    const prevDoc = global.document;
    const prevWin = global.window;
    global.document = doc;
    global.window = win;
    try {
      const { editor, sendBtn } = addComposer(doc);
      editor.setAttribute('data-gmah-fill-target', 'tok_fill_1');
      const r = mainWorldFillPromptByToken('tok_fill_1', '继续', true);
      assert.strictEqual(r.filled, true);
      assert.strictEqual(r.sent, true);
      assert.strictEqual(editor.textContent.trim(), '继续');
      assert.strictEqual(sendBtn.clickCount, 1);

      // Refuses to overwrite unrelated user draft
      editor.textContent = '用户正在输入的内容';
      editor.setAttribute('data-gmah-fill-target', 'tok_fill_2');
      const rDraft = mainWorldFillPromptByToken('tok_fill_2', '继续', true);
      assert.strictEqual(rDraft.filled, false);
      assert.strictEqual(rDraft.reason, 'draft_present');
    } finally {
      global.document = prevDoc;
      global.window = prevWin;
    }
  });

  test('v2.3.0 anti-garbled model text stripping & preset-only HUD model panel + Detailed Settings button opening top-right popup', async () => {
    // 1. Garbled PUA icon glyphs, replacement chars, and Material Icon ligatures are stripped cleanly
    assert.strictEqual(stripIconGlyphsAndLigatures('Pro \uE5CF keyboard_arrow_down'), 'Pro');
    assert.strictEqual(cleanModelTriggerText('auto_awesome Thinking \uE838 expand_more'), 'Thinking');
    assert.strictEqual(cleanModelTriggerText('\uE5CF \uFFFD keyboard_arrow_down'), '');
    assert.strictEqual(isGarbledModelText('\uE5CF\uE838'), true);
    assert.strictEqual(isGarbledModelText('var(--gm3-sys-color)'), true);
    assert.strictEqual(cleanModelTriggerText('2.5 Pro check_circle'), '2.5 Pro');

    // 2. HUD model panel renders curated presets ONLY (zero Detect/Use Current/garbled scraped list)
    const { doc, win } = createEnv();
    const prevDoc = global.document;
    const prevWin = global.window;
    global.document = doc;
    global.window = win;
    try {
      let openPopupCount = 0;
      const chosenModels = [];
      const engine = new GmahEngine({ doc, win, settings: { modelLockEnabled: true, preferredModel: 'Pro' } });
      engine.availableModels = ['\uE5CF garbled_junk'];

      const hud = createHud({
        onSetPreferredModel: (m) => {
          chosenModels.push(m);
          engine.updateSettings({ preferredModel: m }, false);
          hud.update(engine.getState());
        },
        onOpenDetailedSettings: () => {
          openPopupCount += 1;
        }
      });
      const rootEl = hud.mount();
      hud.update(engine.getState());

      // Clicking "⚙ 详细设置" invokes onOpenDetailedSettings
      const settingsBtn = rootEl.querySelector('.gmah-action-settings');
      assert.ok(settingsBtn && settingsBtn.textContent.includes('详细设置'));
      settingsBtn.click();
      assert.strictEqual(openPopupCount, 1);

      // Model panel strictly shows D.MODEL_PRESETS and ignores scraped availableModels
      hud.setActivePanel('model');
      const chips = rootEl.querySelectorAll('.gmah-model-chip');
      assert.deepStrictEqual(chips.map((c) => c.textContent), D.MODEL_PRESETS);
      chips.find((c) => c.textContent === '3 Pro').click();
      assert.deepStrictEqual(chosenModels, ['3 Pro']);
      hud.unmount();
    } finally {
      global.document = prevDoc;
      global.window = prevWin;
    }

    // 3. background.js GMAH_OPEN_POPUP calls chrome.action.openPopup natively, with standalone window fallback
    let openPopupOpts = null;
    const createdWindows = [];
    const focusedWindows = [];
    let shouldRejectOpenPopup = false;

    const mockChrome = {
      runtime: {
        lastError: null,
        getURL: (p) => `chrome-extension://testid/${p}`,
        onConnect: { addListener() {} },
        onMessage: { addListener() {} },
        onInstalled: { addListener() {} },
        onStartup: { addListener() {} }
      },
      storage: { local: { get: (_k, cb) => cb({}) }, onChanged: { addListener() {} } },
      action: {
        openPopup: (opts) => {
          openPopupOpts = opts;
          if (shouldRejectOpenPopup) return Promise.reject(new Error('No active gesture'));
          return Promise.resolve();
        }
      },
      windows: {
        create: (opts, cb) => {
          createdWindows.push(opts);
          if (cb) cb({ id: 909 });
        },
        update: (id, opts, cb) => {
          focusedWindows.push({ id, opts });
          if (cb) cb({ id });
        },
        onFocusChanged: { addListener() {} }
      },
      tabs: { query: (_q, cb) => cb([]), onUpdated: { addListener() {} }, onRemoved: { addListener() {} }, onActivated: { addListener() {} } },
      alarms: { create() {}, onAlarm: { addListener() {} } }
    };

    const bg = createBackgroundController(mockChrome);
    bg.init();

    // Native action.openPopup succeeds
    let resp1 = null;
    bg.handleRuntimeMessage({ type: 'GMAH_OPEN_POPUP' }, { tab: { id: 12, windowId: 42 } }, (r) => { resp1 = r; });
    assert.deepStrictEqual(openPopupOpts, { windowId: 42 });

    // Fallback to standalone popup window when action.openPopup throws synchronously
    mockChrome.windows.get = (_id, cb) => cb({ id: 42, left: 100, top: 50, width: 1600, height: 900 });
    mockChrome.action.openPopup = () => { throw new Error('Gesture required'); };
    let resp2 = null;
    bg.handleRuntimeMessage({ type: 'GMAH_OPEN_POPUP' }, { tab: { id: 12, windowId: 42 } }, (r) => { resp2 = r; });
    assert.strictEqual(createdWindows.length, 1);
    assert.ok(createdWindows[0].url.endsWith('popup.html?standalone=1&tabId=12'));
    assert.strictEqual(createdWindows[0].type, 'popup');
    assert.strictEqual(createdWindows[0].left, 1268);
    assert.strictEqual(createdWindows[0].top, 114);
    assert.deepStrictEqual(resp2, { ok: true, method: 'window' });

    // Second click reuses existing standalone window instead of spawning duplicates
    let resp3 = null;
    bg.handleRuntimeMessage({ type: 'GMAH_OPEN_POPUP' }, { tab: { id: 12, windowId: 42 } }, (r) => { resp3 = r; });
    assert.strictEqual(createdWindows.length, 1);
    assert.strictEqual(focusedWindows.length, 1);
    assert.strictEqual(focusedWindows[0].id, 909);
    assert.deepStrictEqual(resp3, { ok: true, method: 'window_reused' });
    void resp1;
  });

  test('v3.0.0 audit: polite closing remarks never falsely trigger missing-chip continue', () => {
    const { doc, win } = createEnv();
    let now = 200000;
    doc.body.appendChild(
      doc.createElement('model-response', {
        text: '所有修改已全部完成！如果你还需要我帮你优化其他地方，随时告诉我。'
      })
    );
    const { sendBtn } = addComposer(doc);
    const engine = new GmahEngine({ doc, win, now: () => now, settings: { missingChipContinueDelayMs: 2000 } });
    assert.strictEqual(engine.scanOnce().action, 'noop');
    now += 5000;
    assert.strictEqual(engine.scanOnce().action, 'noop');
    assert.strictEqual(sendBtn.clickCount, 0);
  });

  test('v3.0.0 audit: model switcher detects SVG chevron/exact preset pills, decays stale reverts, and returns fast post-switch retryInMs', () => {
    const { doc, win } = createEnv('https://gemini.google.com/app', { hidden: true, focused: false });
    let now = 300000;

    // Header button with inline <svg> chevron and exact preset text "Fast"
    const header = doc.createElement('header');
    const trigger = doc.createElement('button', { text: 'Fast' });
    trigger.appendChild(doc.createElement('svg'));
    header.appendChild(trigger);
    doc.body.appendChild(header);

    const found = findModelSwitcherButton(doc, win, null, 'Pro');
    assert.ok(found && found.el === trigger && found.label === 'Fast');

    // Open menu on click
    const menu = doc.createElement('div', { className: 'mat-mdc-menu-panel', attrs: { role: 'menu' } });
    const optFast = doc.createElement('button', { attrs: { role: 'menuitemradio', 'aria-checked': 'true' }, text: 'Fast' });
    const optPro = doc.createElement('button', { attrs: { role: 'menuitemradio', 'aria-checked': 'false' }, text: 'Pro' });
    menu.appendChild(optFast);
    menu.appendChild(optPro);
    trigger.addEventListener('click', () => {
      if (!menu.isConnected) doc.body.appendChild(menu);
    });
    optPro.addEventListener('click', () => {
      trigger.textContent = 'Pro';
      trigger.appendChild(doc.createElement('svg'));
      optFast.setAttribute('aria-checked', 'false');
      optPro.setAttribute('aria-checked', 'true');
      menu.remove();
    });

    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      settings: { modelLockEnabled: true, preferredModel: 'Pro', maxModelSwitchRetries: 3 }
    });

    // Step 1: open menu
    const rOpen = engine.scanOnce();
    assert.strictEqual(rOpen.action, 'model_switch_open');

    // Step 2: select Pro (even after 2200ms background lag < 3600ms bg timeout!)
    now += 2200;
    const rSel = engine.scanOnce();
    assert.strictEqual(rSel.action, 'model_switch_select');

    // Step 3: verify Pro -> returns retryInMs=250 for immediate follow-up
    now += 600;
    const rVer = engine.scanOnce();
    assert.strictEqual(rVer.action, 'model_switched');
    assert.strictEqual(rVer.retryInMs, 250);
    assert.strictEqual(engine.lastModelSuccessTurnFp, '__empty__');

    // Stale revert decay after >90s window
    engine.consecutiveModelReverts = 2;
    now += 100000;
    engine.scanOnce();
    assert.strictEqual(engine.consecutiveModelReverts, 0);
  });

  test('v3.0.0 audit: standalone popup mode applies standalone-mode class, targets tabId, and keeps span-2 layout', () => {
    const { doc, win } = createEnv('chrome-extension://test/popup.html?standalone=1&tabId=77');
    win.location.search = '?standalone=1&tabId=77';
    const card = doc.createElement('section', { id: 'chatControlCard' });
    const wrap = doc.createElement('label', { className: 'chat-toggle-item span-2' });
    const chk = doc.createElement('input', { id: 'chatModelLockEnabled' });
    wrap.appendChild(chk);
    card.appendChild(wrap);
    doc.body.appendChild(card);

    const queriedOrder = [];
    const mockChrome = {
      runtime: { lastError: null },
      storage: { local: { get: (_k, cb) => cb({}), set: (_v, cb) => { if (cb) cb(); } } },
      tabs: {
        query: (_q, cb) => cb([
          { id: 11, active: true, highlighted: true, windowId: 1 },
          { id: 77, active: false, highlighted: false, windowId: 2 }
        ]),
        sendMessage: (tabId, _msg, cb) => {
          queriedOrder.push(tabId);
          cb({
            ok: true,
            state: {
              conversationKey: 'chat:abc',
              settings: D.mergeSettings({ modelLockEnabled: true }),
              chatOverride: { modelLockEnabled: true },
              hasChatOverride: true
            }
          });
        }
      }
    };

    const popup = createPopupController(doc, mockChrome);
    popup.init();
    assert.ok(doc.body.className.includes('standalone-mode'), 'standalone=1 must add standalone-mode body class');
    assert.strictEqual(queriedOrder[0], 77, 'tabId=77 must be prioritized first');
    assert.ok(wrap.className.includes('overridden'), 'chatModelLockEnabled must mark overridden state');
  });

  test('v3.0.0 audit: light theme HUD CSS explicitly styles custom-overridden row labels with dark ink', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'hud.css'), 'utf8');
    assert.ok(
      /#gmah-hud\.gmah-theme-light\s+\.gmah-row\.gmah-row-custom\s+\.gmah-row-label/.test(css),
      'hud.css light theme must override .gmah-row.gmah-row-custom .gmah-row-label so light text never blends into white background'
    );
  });

  test('v3.0.0 error recovery: detects right-side error + reload icon button, snackbar errors, and MCP tool errors; clicks retry & resets on recovery', () => {
    // 1) Right-side standalone error badge + reload icon button (even without role="alert"!)
    const { doc, win } = createEnv('https://gemini.google.com/app/err-right', { hidden: true, focused: false });
    let now = 700000;

    const rightBox = doc.createElement('div', { className: 'right-inline-status', text: 'Error' });
    const reloadBtn = doc.createElement('button', { attrs: { 'aria-label': '重新加载' } });
    reloadBtn.appendChild(doc.createElement('mat-icon', { attrs: { fonticon: 'refresh' } }));
    rightBox.appendChild(reloadBtn);
    doc.body.appendChild(rightBox);

    const mwClicks = [];
    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      settings: { autoErrorRecoverEnabled: true, errorRecoverCooldownMs: 3000 },
      onMainWorldClick: (p) => mwClicks.push(p)
    });

    const r1 = engine.scanOnce();
    assert.strictEqual(r1.action, 'error_recover_retry');
    assert.strictEqual(r1.kind, 'right_error_reload');
    assert.strictEqual(r1.count, 1);
    assert.strictEqual(reloadBtn.clickCount, 1);
    assert.ok(mwClicks.some((c) => c.kind === 'error_retry'), 'Background retry must escalate to MAIN world');

    // Cooldown prevents spamming
    now += 1000;
    const rCool = engine.scanOnce();
    assert.strictEqual(rCool.action, 'wait');
    assert.strictEqual(rCool.reason, 'error_recover_cooldown');

    // Error resolves and new normal turn arrives -> consecutiveErrorCount auto-resets to 0!
    rightBox.remove();
    doc.body.appendChild(doc.createElement('model-response', { text: '已经恢复正常，继续输出代码完成。' }));
    now += 4000;
    engine.scanOnce();
    assert.strictEqual(engine.consecutiveErrorCount, 0);

    // 2) Error snackbar without Retry button -> dismisses snackbar and sends "继续"
    const snack = doc.createElement('mat-snack-bar-container', { text: '出了点问题，请稍后重试' });
    const dismissBtn = doc.createElement('button', { text: '关闭' });
    snack.appendChild(dismissBtn);
    doc.body.appendChild(snack);
    const { editor, sendBtn } = addComposer(doc);

    now += 4000;
    const rFill = engine.scanOnce();
    assert.strictEqual(rFill.action, 'error_recover_fill');
    assert.strictEqual(dismissBtn.clickCount, 1);
    assert.strictEqual(editor.textContent.trim(), '继续');

    now += 600;
    const rSent = engine.scanOnce();
    assert.strictEqual(rSent.action, 'error_recover_sent');
    assert.strictEqual(sendBtn.clickCount, 1);
  });

  test('v3.0.0 error recovery guards: hard quota STILL trips quota_error immediately, and code-block "Error" never false-triggers', () => {
    // 1) Hard quota limit must trip quota_error (never retry-loop)
    {
      const { doc, win } = createEnv();
      let now = 800000;
      const alert = doc.createElement('div', { attrs: { role: 'alert' }, text: 'You have reached your usage limit.' });
      doc.body.appendChild(alert);
      const engine = new GmahEngine({ doc, win, now: () => now });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'tripped');
      assert.strictEqual(res.reason, 'quota_error');
    }

    // 2) Code block containing the word "Error" + normal long reply must NEVER false-trigger error recovery
    {
      const { doc, win } = createEnv();
      let now = 800000;
      const turn = doc.createElement('model-response', { text: '这是一个很长的代码示例说明，用来演示 JavaScript 中的错误处理机制，请参考下面的完整实现方案和注意事项，确认逻辑清晰可靠。' + 'a'.repeat(300) });
      const pre = doc.createElement('pre');
      const code = doc.createElement('code', { text: 'throw new Error("Something went wrong");' });
      pre.appendChild(code);
      turn.appendChild(pre);
      doc.body.appendChild(turn);
      const engine = new GmahEngine({ doc, win, now: () => now });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'noop');
      assert.strictEqual(engine.consecutiveErrorCount, 0);
    }
  });

  test('v3.0.0 >10 consecutive error auto-branch: strictly requires setting ON and >10 retries before Edit->Update branching', () => {
    // Case A: autoBranchOnRepeatedError is OFF (default!) -> retries 1..10, then trips repeated_error on #11 (NO branching!)
    {
      const { doc, win } = createEnv();
      let now = 900000;
      const errCard = doc.createElement('div', { className: 'response-error', text: 'Something went wrong' });
      const retryBtn = doc.createElement('button', { attrs: { 'aria-label': 'Retry' } });
      errCard.appendChild(retryBtn);
      doc.body.appendChild(errCard);

      const uq = doc.createElement('user-query', { text: '帮我继续写完这个功能' });
      const editBtn = doc.createElement('button', { attrs: { 'aria-label': 'Edit' } });
      uq.appendChild(editBtn);
      doc.body.appendChild(uq);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { autoErrorRecoverEnabled: true, autoBranchOnRepeatedError: false, errorBranchThreshold: 10, errorRecoverCooldownMs: 2000 }
      });

      for (let i = 1; i <= 10; i++) {
        const r = engine.scanOnce();
        assert.strictEqual(r.action, 'error_recover_retry', `Retry #${i} must retry in-place`);
        assert.strictEqual(r.count, i);
        now += 2500;
      }
      assert.strictEqual(retryBtn.clickCount, 10);
      assert.strictEqual(editBtn.clickCount, 0);

      // 11th error (> 10) with setting OFF -> safely trips repeated_error breaker without branching!
      const r11 = engine.scanOnce();
      assert.strictEqual(r11.action, 'tripped');
      assert.strictEqual(r11.reason, 'repeated_error');
      assert.strictEqual(editBtn.clickCount, 0);
    }

    // Case B: autoBranchOnRepeatedError is ON -> retries 1..10 in-place, on #11 (>10) opens Edit -> clicks Update to fork new branch!
    {
      const { doc, win } = createEnv();
      let now = 1000000;
      const errCard = doc.createElement('div', { className: 'response-error', text: '出了点问题' });
      const retryBtn = doc.createElement('button', { attrs: { 'aria-label': '重试' } });
      errCard.appendChild(retryBtn);
      doc.body.appendChild(errCard);

      const uq = doc.createElement('user-query', { text: '帮我继续写完这个功能' });
      const editBtn = doc.createElement('button', { attrs: { 'aria-label': '编辑' } });
      const updateBtn = doc.createElement('button', { text: '更新' });
      editBtn.addEventListener('click', () => {
        if (!updateBtn.isConnected) uq.appendChild(updateBtn);
      });
      uq.appendChild(editBtn);
      doc.body.appendChild(uq);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { autoErrorRecoverEnabled: true, autoBranchOnRepeatedError: true, errorBranchThreshold: 10, maxErrorBranchesPerTask: 2, errorRecoverCooldownMs: 2000 }
      });

      // Attempts 1..10 MUST stay in-place retries (never branch early at <= 10!)
      for (let i = 1; i <= 10; i++) {
        const r = engine.scanOnce();
        assert.strictEqual(r.action, 'error_recover_retry');
        assert.strictEqual(editBtn.clickCount, 0, `Must NOT branch at retry #${i} <= 10`);
        now += 2500;
      }

      // Attempt #11 (> 10) -> triggers Edit -> Update native branch!
      const rOpenEdit = engine.scanOnce();
      assert.strictEqual(rOpenEdit.action, 'error_branch_edit_open');
      assert.strictEqual(editBtn.clickCount, 1);

      now += 450;
      const rBranch = engine.scanOnce();
      assert.strictEqual(rBranch.action, 'error_branch_created');
      assert.strictEqual(rBranch.method, 'edit_branch');
      assert.strictEqual(updateBtn.clickCount, 1);
      assert.strictEqual(engine.errorBranchCount, 1);
      assert.strictEqual(engine.consecutiveErrorCount, 0, 'Fresh branch resets consecutive error counter');
    }
  });

  test('issue #1 auto stall recovery: confirms "要取消生成回答吗？" ("是，取消") when Stop hides before dialog closes', () => {
    const { doc, win } = createEnv();
    let now = 1100000;

    // 1. Mount stalled MCP tool call turn + Stop button + composer
    const turn = doc.createElement('model-response', { text: '正在执行工具...' });
    const spinner = doc.createElement('mat-progress-spinner', { attrs: { 'aria-busy': 'true' } });
    const status = doc.createElement('div', { attrs: { role: 'status' }, text: '正在连接 Desktop Commander...' });
    turn.appendChild(spinner);
    turn.appendChild(status);
    doc.body.appendChild(turn);

    const stopBtn = doc.createElement('button', { attrs: { 'aria-label': '停止' }, text: '停止' });
    doc.body.appendChild(stopBtn);

    const input = doc.createElement('div', {
      className: 'ql-editor',
      attrs: { contenteditable: 'true', role: 'textbox' }
    });
    const sendBtn = doc.createElement('button', { className: 'send-button', attrs: { 'aria-label': '发送' } });
    doc.body.appendChild(input);
    doc.body.appendChild(sendBtn);

    // Unrelated modal should NEVER match findCancelGenerationDialog
    const unrelatedModal = doc.createElement('div', { attrs: { role: 'dialog' } });
    unrelatedModal.appendChild(doc.createElement('h2', { text: '删除对话？' }));
    unrelatedModal.appendChild(doc.createElement('button', { text: '取消' }));
    unrelatedModal.appendChild(doc.createElement('button', { text: '删除' }));
    doc.body.appendChild(unrelatedModal);
    assert.strictEqual(findCancelGenerationDialog(doc, win), null, 'Unrelated dialog must not match');
    unrelatedModal.remove();

    // When Stop is clicked, Gemini hides Stop button and pops up "要取消生成回答吗？"
    // with "不要" and initially disabled "是，取消"
    let dialogEl = null;
    let noBtn = null;
    let confirmBtn = null;
    stopBtn.addEventListener('click', () => {
      stopBtn.remove();
      dialogEl = doc.createElement('mat-dialog-container', { attrs: { role: 'dialog', 'aria-modal': 'true' } });
      const title = doc.createElement('h2', { className: 'mat-mdc-dialog-title', text: '要取消生成回答吗？' });
      noBtn = doc.createElement('button', { text: '不要' });
      confirmBtn = doc.createElement('button', { text: '是，取消', attrs: { disabled: 'true' } });
      confirmBtn.disabled = true;
      dialogEl.appendChild(title);
      dialogEl.appendChild(noBtn);
      dialogEl.appendChild(confirmBtn);
      doc.body.appendChild(dialogEl);

      confirmBtn.addEventListener('click', () => {
        if (confirmBtn.disabled) return;
        dialogEl.remove();
        spinner.remove();
        status.remove();
      });
    });

    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      settings: {
        stallAutoRecoverEnabled: true,
        stallAutoRecoverMinutes: 1,
        stallAutoRecoverPrompt: '继续，刚才mcp连接断开了',
        humanPacingEnabled: false
      }
    });

    // Establish stall start, then pass 1-minute threshold
    engine.scanOnce();
    now += 61000;
    const rStop = engine.scanOnce();
    assert.strictEqual(rStop.action, 'stall_recover_stop');
    assert.ok(dialogEl && dialogEl.isConnected, 'Cancel confirmation dialog appeared');
    assert.strictEqual(stopBtn.isConnected, false, 'Stop button already hidden by Gemini');

    // While confirmBtn is still disabled -> must wait (NOT jump into filling, NOT click "不要")
    now += 300;
    const rWaitDisabled = engine.scanOnce();
    assert.strictEqual(rWaitDisabled.action, 'wait');
    assert.strictEqual(rWaitDisabled.reason, 'stall_recover_confirm_wait');
    assert.strictEqual(noBtn.clickCount, 0);
    assert.strictEqual(confirmBtn.clickCount, 0);
    assert.strictEqual(input.textContent, '');

    // Confirm button becomes enabled -> engine clicks "是，取消"
    confirmBtn.disabled = false;
    confirmBtn.removeAttribute('disabled');
    now += 400;
    const rConfirm = engine.scanOnce();
    assert.strictEqual(rConfirm.action, 'stall_recover_confirm_cancel');
    assert.strictEqual(rConfirm.label, '是，取消');
    assert.strictEqual(confirmBtn.clickCount, 1);
    assert.strictEqual(noBtn.clickCount, 0);
    assert.strictEqual(dialogEl.isConnected, false, 'Dialog closed after confirm click');

    // After stop settle cooldown, engine fills & sends recovery prompt
    now += 900;
    const rFill = engine.scanOnce();
    assert.strictEqual(rFill.action, 'stall_recover_fill');
    assert.strictEqual(input.textContent, '继续，刚才mcp连接断开了');

    now += 500;
    const rSent = engine.scanOnce();
    assert.strictEqual(rSent.action, 'stall_recover_sent');
    assert.strictEqual(sendBtn.clickCount, 1);

    // Also verify English variant detection
    const enDialog = doc.createElement('div', { attrs: { role: 'dialog' } });
    enDialog.appendChild(doc.createElement('h2', { text: 'Cancel generating response?' }));
    enDialog.appendChild(doc.createElement('button', { text: 'No' }));
    const enYes = doc.createElement('button', { text: 'Yes, cancel' });
    enDialog.appendChild(enYes);
    doc.body.appendChild(enDialog);
    const enHit = findCancelGenerationDialog(doc, win);
    assert.ok(enHit && enHit.confirmBtn === enYes, 'English cancel confirmation dialog must match Yes, cancel');
  });

  test('issue #1 manual forceStallRecovery: retries confirm click in background with MAIN-world escalation', () => {
    const { doc, win } = createEnv('https://gemini.google.com/app/issue1-bg', { hidden: true, focused: false });
    let now = 1200000;

    const turn = doc.createElement('model-response', { text: 'Calling MCP tool...' });
    const spinner = doc.createElement('mat-progress-spinner', { attrs: { 'aria-busy': 'true' } });
    turn.appendChild(spinner);
    doc.body.appendChild(turn);

    const stopBtn = doc.createElement('button', { attrs: { 'aria-label': 'Stop' } });
    doc.body.appendChild(stopBtn);

    const input = doc.createElement('div', {
      className: 'ql-editor',
      attrs: { contenteditable: 'true', role: 'textbox' }
    });
    const sendBtn = doc.createElement('button', { className: 'send-button', attrs: { 'aria-label': 'Send' } });
    doc.body.appendChild(input);
    doc.body.appendChild(sendBtn);

    let dialogEl = null;
    let confirmBtn = null;
    const mainWorldClicks = [];

    // Simulate background tab where isolated-world clicks don't immediately detach the button;
    // MAIN-world escalation delivers the click cleanly!
    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      onMainWorldClick: (info) => {
        mainWorldClicks.push(info);
        if (info.kind === 'stop' && stopBtn.isConnected) {
          stopBtn.remove();
          dialogEl = doc.createElement('div', { attrs: { role: 'dialog' } });
          dialogEl.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
          dialogEl.appendChild(doc.createElement('button', { text: '不要' }));
          confirmBtn = doc.createElement('button', { text: '是，取消' });
          dialogEl.appendChild(confirmBtn);
          doc.body.appendChild(dialogEl);
        } else if (info.kind === 'stop_confirm' && info.attempt >= 2 && dialogEl && dialogEl.isConnected) {
          dialogEl.remove();
          spinner.remove();
        }
      },
      settings: {
        stallAutoRecoverPrompt: '继续',
        humanPacingEnabled: false
      }
    });

    // User clicks manual immediate recover
    const rManualStop = engine.forceStallRecovery();
    assert.strictEqual(rManualStop.action, 'stall_recover_stop');
    assert.strictEqual(rManualStop.manual, true);
    assert.ok(mainWorldClicks.some((c) => c.kind === 'stop'), 'Background manual stop escalates to MAIN world');

    // Attempt 1 clicks confirm button + MAIN world escalation
    now += 300;
    const rConfirm1 = engine.scanOnce();
    assert.strictEqual(rConfirm1.action, 'stall_recover_confirm_cancel');
    assert.strictEqual(rConfirm1.attempt, 1);
    assert.strictEqual(confirmBtn.clickCount, 1);
    assert.ok(mainWorldClicks.some((c) => c.kind === 'stop_confirm' && c.attempt === 1));

    // Before retry cooldown -> waits for dialog to close
    now += 800;
    const rClosing = engine.scanOnce();
    assert.strictEqual(rClosing.action, 'wait');
    assert.strictEqual(rClosing.reason, 'stall_recover_confirm_closing');

    // After STALL_CONFIRM_RETRY_MS (2000ms) -> retries confirm click + MAIN world escalation
    now += 1500;
    const rConfirm2 = engine.scanOnce();
    assert.strictEqual(rConfirm2.action, 'stall_recover_confirm_cancel_retry');
    assert.strictEqual(rConfirm2.attempt, 2);
    assert.strictEqual(confirmBtn.clickCount, 2);
    assert.ok(mainWorldClicks.some((c) => c.kind === 'stop_confirm' && c.attempt === 2));
    assert.strictEqual(dialogEl.isConnected, false, 'Dialog closed on retry');

    // Settle -> fill -> send
    now += 900;
    assert.strictEqual(engine.scanOnce().action, 'stall_recover_fill');
    now += 500;
    const rSent = engine.scanOnce();
    assert.strictEqual(rSent.action, 'stall_recover_sent');
    assert.strictEqual(rSent.manual, true);
  });

  test('issue #1 persistent cancel dialog: aborts recovery cleanly on stop timeout without sending prompt', () => {
    const { doc, win } = createEnv();
    let now = 1300000;

    const turn = doc.createElement('model-response', { text: '工具卡住...' });
    doc.body.appendChild(turn);

    const stopBtn = doc.createElement('button', { attrs: { 'aria-label': '停止' } });
    doc.body.appendChild(stopBtn);

    const input = doc.createElement('div', {
      className: 'ql-editor',
      attrs: { contenteditable: 'true', role: 'textbox' }
    });
    const sendBtn = doc.createElement('button', { className: 'send-button', attrs: { 'aria-label': '发送' } });
    doc.body.appendChild(input);
    doc.body.appendChild(sendBtn);

    let noBtn = null;
    stopBtn.addEventListener('click', () => {
      stopBtn.remove();
      const dialogEl = doc.createElement('div', { attrs: { role: 'dialog' } });
      dialogEl.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      noBtn = doc.createElement('button', { text: '不要' });
      // Confirm button clicks never close the stuck dialog
      const confirmBtn = doc.createElement('button', { text: '是，取消' });
      dialogEl.appendChild(noBtn);
      dialogEl.appendChild(confirmBtn);
      doc.body.appendChild(dialogEl);
    });

    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      settings: {
        stallAutoRecoverPrompt: '继续，刚才mcp连接断开了',
        humanPacingEnabled: false
      }
    });

    assert.strictEqual(engine.forceStallRecovery().action, 'stall_recover_stop');

    // First confirm click at +400ms
    now += 400;
    assert.strictEqual(engine.scanOnce().action, 'stall_recover_confirm_cancel');

    // Retry #2 at +2500ms
    now += 2100;
    assert.strictEqual(engine.scanOnce().action, 'stall_recover_confirm_cancel_retry');

    // Past STALL_STOP_GIVEUP_MS (6000ms from startedAt) -> aborts recovery cleanly!
    now += 3800;
    engine.scanOnce();
    assert.strictEqual(engine.stallRecovery, null, 'Stuck cancel dialog must abort recovery on stop timeout');
    assert.strictEqual(noBtn.clickCount, 0, 'Must never click 不要');
    assert.strictEqual(input.textContent, '', 'Must never type prompt while cancel dialog stayed open');
    assert.strictEqual(sendBtn.clickCount, 0, 'Must never send prompt when cancel dialog timed out');
  });

  test('issue #1 multi-locale & DOM matrix: zh-CN/zh-TW/en/ja, spaced comma, nested MDC span, native <dialog>, generic h1, and strict negative guard', () => {
    const cases = [
      {
        name: 'zh-CN Angular Material nested mdc-button__label + spaced comma',
        tag: 'mat-dialog-container',
        attrs: { role: 'dialog', 'aria-modal': 'true' },
        headings: [{ tag: 'h2', cls: 'mat-mdc-dialog-title', text: '要取消生成回答吗？' }],
        neg: '不要',
        pos: '是， 取消',
        nestedSpan: true
      },
      {
        name: 'zh-TW cancel modal',
        tag: 'div',
        attrs: { role: 'alertdialog' },
        headings: [{ tag: 'h2', text: '要取消產生回答嗎？' }],
        neg: '不要',
        pos: '確認取消'
      },
      {
        name: 'en cancel modal (Keep generating / Cancel response)',
        tag: 'dialog',
        attrs: { open: '' },
        headings: [{ tag: 'h3', text: 'Cancel generating response?' }],
        neg: 'Keep generating',
        pos: 'Cancel response'
      },
      {
        name: 'ja cancel modal',
        tag: 'div',
        attrs: { role: 'dialog' },
        headings: [{ tag: 'h2', text: '回答の生成をキャンセルしますか？' }],
        neg: 'いいえ',
        pos: 'はい、 キャンセル'
      },
      {
        name: 'generic first heading + cancel question in dialog body',
        tag: 'div',
        attrs: { role: 'dialog' },
        headings: [{ tag: 'h1', text: '确认' }],
        bodyText: '要取消生成回答吗？取消后将停止当前工具调用。',
        neg: '不要取消',
        pos: '是，取消'
      }
    ];

    for (const c of cases) {
      const { doc, win } = createEnv();
      const dlg = doc.createElement(c.tag, { attrs: c.attrs });
      for (const h of c.headings) {
        dlg.appendChild(doc.createElement(h.tag, { className: h.cls || '', text: h.text }));
      }
      if (c.bodyText) {
        dlg.appendChild(doc.createElement('p', { text: c.bodyText }));
      }
      const negBtn = doc.createElement('button', { text: c.neg });
      const posBtn = doc.createElement('button');
      if (c.nestedSpan) {
        posBtn.appendChild(doc.createElement('span', { className: 'mdc-button__label', text: c.pos }));
      } else {
        posBtn.textContent = c.pos;
      }
      dlg.appendChild(negBtn);
      dlg.appendChild(posBtn);
      doc.body.appendChild(dlg);

      const hit = findCancelGenerationDialog(doc, win);
      assert.ok(hit, `Expected cancel dialog match for: ${c.name}`);
      assert.strictEqual(hit.confirmBtn, posBtn, `Expected positive confirm button for: ${c.name}`);
      assert.strictEqual(hit.confirmDisabled, false, `Confirm button should be enabled for: ${c.name}`);
    }

    // Negative guard: dialog with only "不要" / "继续生成" / "Keep generating" must never select confirmBtn
    {
      const { doc, win } = createEnv();
      const dlg = doc.createElement('div', { attrs: { role: 'dialog' } });
      dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      dlg.appendChild(doc.createElement('button', { text: '不要' }));
      dlg.appendChild(doc.createElement('button', { text: '继续生成' }));
      dlg.appendChild(doc.createElement('button', { text: 'Keep generating' }));
      doc.body.appendChild(dlg);
      const hit = findCancelGenerationDialog(doc, win);
      assert.ok(hit, 'Dialog itself is recognized');
      assert.strictEqual(hit.confirmBtn, null, 'Negative/keep buttons must NEVER be selected as confirmBtn');
    }
  });

  test('issue #1 deep edge cases: already-open dialog on auto-recover, post-confirm spinner wait, humanPacing typing, foreground retry MAIN-world escalation, and post-abort modal guard', () => {
    // Case A: Auto-recover starts when cancel modal is ALREADY open & Stop is hidden,
    // plus spinner lingers after confirm click, plus default humanPacingEnabled=true!
    {
      const { doc, win } = createEnv();
      let now = 1400000;

      const turn = doc.createElement('model-response', { text: '调用 MCP 工具中...' });
      const spinner = doc.createElement('mat-progress-spinner', { attrs: { 'aria-busy': 'true' } });
      turn.appendChild(spinner);
      doc.body.appendChild(turn);

      // Modal is ALREADY open while Stop button is hidden
      const dlg = doc.createElement('mat-dialog-container', { attrs: { role: 'dialog', 'aria-modal': 'true' } });
      dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      const noBtn = doc.createElement('button', { text: '不要' });
      const yesBtn = doc.createElement('button', { text: '是，取消' });
      dlg.appendChild(noBtn);
      dlg.appendChild(yesBtn);
      doc.body.appendChild(dlg);

      const { editor, sendBtn } = addComposer(doc);

      // Clicking "是，取消" closes modal immediately, but spinner stays for 800ms before clearing
      yesBtn.addEventListener('click', () => {
        dlg.remove();
      });

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        randomFn: () => 0.5,
        settings: {
          stallAutoRecoverEnabled: true,
          stallAutoRecoverMinutes: 1,
          stallAutoRecoverPrompt: '继续，刚才mcp连接断开了',
          humanPacingEnabled: true
        }
      });

      // Establish stall start, pass 1 min threshold
      engine.scanOnce();
      now += 61000;
      const r1 = engine.scanOnce();
      assert.strictEqual(r1.action, 'stall_recover_confirm_cancel', 'Must confirm already-open cancel modal instead of typing behind it');
      assert.strictEqual(yesBtn.clickCount, 1);
      assert.strictEqual(noBtn.clickCount, 0);
      assert.strictEqual(editor.textContent, '', 'Must NOT type while dialog was open');

      // Spinner still active -> must wait until generation fully stops!
      now += 500;
      const rSpin = engine.scanOnce();
      assert.strictEqual(rSpin.action, 'wait');
      assert.strictEqual(rSpin.reason, 'stall_recover_stopping');
      assert.strictEqual(editor.textContent, '', 'Must NOT type while spinner is still active after confirm');

      // Spinner finishes -> wait stopSettleMs -> chunked human-paced typing -> send!
      spinner.remove();
      now += 2000;
      let sent = false;
      for (let i = 0; i < 20; i++) {
        const step = engine.scanOnce();
        if (step.action === 'stall_recover_sent') {
          sent = true;
          break;
        }
        assert.ok(
          step.action === 'stall_recover_type' || step.action === 'stall_recover_fill' || step.action === 'wait',
          `Unexpected step during human-paced recovery: ${step.action}`
        );
        now += Math.max(300, (step.retryInMs || 300) + 50);
      }
      assert.strictEqual(sent, true, 'Human-paced recovery must complete typing and send prompt');
      assert.strictEqual(editor.textContent, '继续，刚才mcp连接断开了');
      assert.strictEqual(sendBtn.clickCount, 1);
    }

    // Case B: Foreground stuck cancel dialog executes all 3 attempts within 6s with MAIN-world escalation on retry >=2,
    // updates HUD status on abort, and blocks idle actions behind the still-open modal!
    {
      const { doc, win } = createEnv();
      let now = 1500000;

      const turn = doc.createElement('model-response', { text: '步骤1已完成，是否继续下一步？' });
      doc.body.appendChild(turn);
      const stopBtn = doc.createElement('button', { attrs: { 'aria-label': '停止' } });
      doc.body.appendChild(stopBtn);
      const { editor, sendBtn } = addComposer(doc);

      let dlg = null;
      let yesBtn = null;
      stopBtn.addEventListener('click', () => {
        stopBtn.remove();
        dlg = doc.createElement('div', { attrs: { role: 'dialog' } });
        dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
        dlg.appendChild(doc.createElement('button', { text: '不要' }));
        yesBtn = doc.createElement('button', { text: '是，取消' });
        dlg.appendChild(yesBtn);
        doc.body.appendChild(dlg);
      });

      const mwClicks = [];
      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        onMainWorldClick: (p) => mwClicks.push(p),
        settings: { humanPacingEnabled: false, autoTypeContinueWhenNoChip: true }
      });

      assert.strictEqual(engine.forceStallRecovery().action, 'stall_recover_stop');
      now += 400;
      assert.strictEqual(engine.scanOnce().action, 'stall_recover_confirm_cancel');
      assert.strictEqual(mwClicks.length, 0, 'Attempt 1 in foreground uses direct click first');

      // Attempt 2 at +1950ms -> escalates to MAIN world even in foreground!
      now += 1550;
      const r2 = engine.scanOnce();
      assert.strictEqual(r2.action, 'stall_recover_confirm_cancel_retry');
      assert.strictEqual(r2.attempt, 2);
      assert.ok(mwClicks.some((c) => c.kind === 'stop_confirm' && c.attempt === 2), 'Retry #2 must escalate to MAIN world in foreground');

      // Attempt 3 at +3500ms -> still within STALL_STOP_GIVEUP_MS (6000ms)!
      now += 1550;
      const r3 = engine.scanOnce();
      assert.strictEqual(r3.action, 'stall_recover_confirm_cancel_retry');
      assert.strictEqual(r3.attempt, 3);
      assert.ok(mwClicks.some((c) => c.kind === 'stop_confirm' && c.attempt === 3), 'Retry #3 must run within 6000ms window');

      // Past 6000ms -> aborts recovery cleanly, clears "正在终止" status, and blocks idle auto-type behind open modal!
      now += 2800;
      const rAfter = engine.scanOnce();
      assert.strictEqual(engine.stallRecovery, null, 'Must abort recovery on timeout');
      assert.strictEqual(rAfter.action, 'wait');
      assert.strictEqual(rAfter.reason, 'cancel_dialog_open', 'Must not run idle automation while cancel modal remains open');
      assert.ok(
        engine.lastStatusText && !engine.lastStatusText.includes('正在终止'),
        `HUD status must be updated on abort, got: ${engine.lastStatusText}`
      );
      assert.strictEqual(editor.textContent, '', 'Must never type behind open cancel dialog');
      assert.strictEqual(sendBtn.clickCount, 0);
    }
  });

  test('v3.0.0 audit round 2: short normal replies mentioning error never false-trigger Redo, user drafts never inflate >10 error counter, and Edit submit ignores main Send', () => {
    // 1) Short normal reply mentioning "错误" / "error" next to a Redo/refresh button must NOT trigger error recovery!
    {
      const { doc, win } = createEnv();
      let now = 1600000;
      const turn = doc.createElement('model-response');
      const body = doc.createElement('div', { className: 'response-body' });
      body.appendChild(doc.createElement('p', { text: '你的代码里的错误已经修复好了！' }));
      const actions = doc.createElement('div', { className: 'action-bar' });
      const redoBtn = doc.createElement('button', { attrs: { 'aria-label': '重新生成' } });
      redoBtn.appendChild(doc.createElement('mat-icon', { attrs: { fonticon: 'refresh' } }));
      actions.appendChild(redoBtn);
      body.appendChild(actions);
      turn.appendChild(body);
      doc.body.appendChild(turn);

      const engine = new GmahEngine({ doc, win, now: () => now });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'noop', 'Short normal reply mentioning 错误 must NOT trigger error recovery');
      assert.strictEqual(redoBtn.clickCount, 0);
      assert.strictEqual(engine.consecutiveErrorCount, 0);
    }

    // 2) Short English resolution reply "I fixed the error." must NOT trigger Pass 3 error recovery
    {
      const { doc, win } = createEnv();
      let now = 1600000;
      doc.body.appendChild(doc.createElement('model-response', { text: 'I fixed the error.' }));
      const engine = new GmahEngine({ doc, win, now: () => now });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'noop', 'Short resolution reply must NOT trigger transient error');
      assert.strictEqual(engine.consecutiveErrorCount, 0);
    }

    // 3) User unsent draft while snackbar error (no Retry button) is visible must NOT inflate consecutiveErrorCount
    {
      const { doc, win } = createEnv();
      let now = 1700000;
      const snack = doc.createElement('mat-snack-bar-container', { text: '出了点问题，请稍后重试' });
      doc.body.appendChild(snack);
      const { editor } = addComposer(doc);
      editor.textContent = '我还在输入下一条指令...';

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { autoErrorRecoverEnabled: true, autoBranchOnRepeatedError: true, errorBranchThreshold: 3, errorRecoverCooldownMs: 1000 }
      });

      for (let i = 0; i < 6; i++) {
        const res = engine.scanOnce();
        assert.strictEqual(res.action, 'skipped');
        assert.strictEqual(res.reason, 'error_recover_draft_present');
        now += 1500;
      }
      assert.strictEqual(engine.consecutiveErrorCount, 0, 'Skipped draft ticks must NEVER inflate consecutiveErrorCount');
      assert.strictEqual(engine.circuitBreaker.tripped, false);
    }

    // 4) mainWorldClickByToken ignores pointer-events: none closing overlay elements
    {
      const { doc, win } = createEnv();
      const btn = doc.createElement('button', { text: '是，取消', attrs: { 'data-gmah-click-target': 'tok_pe_none' } });
      btn.style.pointerEvents = 'none';
      doc.body.appendChild(btn);
      const origDoc = global.document;
      const origWin = global.window;
      global.document = doc;
      global.window = win;
      try {
        const res = mainWorldClickByToken('tok_pe_none', 2, 'stop_confirm');
        assert.strictEqual(res.clicked, false);
        assert.strictEqual(res.reason, 'hidden');
        assert.strictEqual(btn.clickCount, 0);
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }
  });

  test('issue #1 E2E integration: late cancel modal during filling/sending + MAIN-world click & fill + HUD log verification', () => {
    const { doc, win } = createEnv('https://gemini.google.com/app/issue1-e2e', { hidden: true, focused: false });
    let now = 1800000;

    const turn = doc.createElement('model-response', { text: 'MCP 正在连接工具...' });
    const spinner = doc.createElement('mat-progress-spinner', { attrs: { 'aria-busy': 'true' } });
    turn.appendChild(spinner);
    doc.body.appendChild(turn);

    const stopBtn = doc.createElement('button', { attrs: { 'aria-label': '停止' }, text: '停止' });
    doc.body.appendChild(stopBtn);
    const { editor, sendBtn } = addComposer(doc);

    let dlg = null;
    let noBtn = null;
    let yesBtn = null;
    let mwClickCount = 0;
    let mwFillCount = 0;

    // Simulate delayed modal: Stop hides immediately, modal mounts 900ms later right when filling begins!
    stopBtn.addEventListener('click', () => {
      stopBtn.remove();
      spinner.remove();
    });

    const origDoc = global.document;
    const origWin = global.window;
    global.document = doc;
    global.window = win;

    try {
      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: {
          stallAutoRecoverEnabled: true,
          stallAutoRecoverMinutes: 1,
          stallAutoRecoverPrompt: '继续，刚才mcp连接断开了',
          humanPacingEnabled: false
        },
        onMainWorldClick: (payload) => {
          mwClickCount += 1;
          mainWorldClickByToken(payload.token, payload.attempt, payload.kind);
        },
        onMainWorldFillPrompt: (payload) => {
          mwFillCount += 1;
          mainWorldFillPromptByToken(payload.token, payload.text, payload.autoSend);
        }
      });

      const hud = createHud();
      hud.mount();
      engine.onStateChange = (st) => hud.update(st);

      // Hit stall threshold -> clicks Stop
      engine.scanOnce();
      now += 61000;
      const rStop = engine.scanOnce();
      assert.strictEqual(rStop.action, 'stall_recover_stop');

      // Right after stop settle expires (900ms), Gemini lazily renders "要取消生成回答吗？"
      dlg = doc.createElement('mat-dialog-container', { attrs: { role: 'dialog', 'aria-modal': 'true' } });
      dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      noBtn = doc.createElement('button', { text: '不要' });
      yesBtn = doc.createElement('button', { text: '是，取消' });
      yesBtn.addEventListener('click', () => {
        dlg.remove();
      });
      dlg.appendChild(noBtn);
      dlg.appendChild(yesBtn);
      doc.body.appendChild(dlg);

      now += 950;
      const rIntercept = engine.scanOnce();
      assert.strictEqual(rIntercept.action, 'stall_recover_confirm_cancel', 'Late cancel modal must be intercepted before filling');
      assert.strictEqual(noBtn.clickCount, 0);
      assert.strictEqual(dlg.isConnected, false, 'Cancel modal must close via confirm click');
      assert.strictEqual(editor.textContent, '', 'Must NOT type before late cancel modal is closed');

      // Now settle -> fill (with MAIN-world fill) -> send (with MAIN-world click)!
      now += 900;
      const rFill = engine.scanOnce();
      assert.strictEqual(rFill.action, 'stall_recover_fill');
      assert.strictEqual(editor.textContent, '继续，刚才mcp连接断开了');
      assert.ok(mwFillCount >= 1, 'Background fill must run MAIN-world fill');

      now += 500;
      const rSent = engine.scanOnce();
      assert.strictEqual(rSent.action, 'stall_recover_sent');
      assert.ok(sendBtn.clickCount >= 1, 'Send button must be clicked after modal closes');
      assert.ok(mwClickCount >= 2, 'Background stop/confirm/send must execute MAIN-world clicks');
      assert.ok(
        engine.logs.some((l) => l.message.includes('取消生成确认弹窗') && l.message.includes('是，取消')),
        'Engine logs must record Issue #1 confirm cancel action'
      );
      hud.unmount();
    } finally {
      global.document = origDoc;
      global.window = origWin;
    }
  });

  test('v3.0.0 audit round 3 (defaults v5/v6->v7 migration): strips moved transient error phrases from legacy quotaErrorKeywords while preserving real & custom quota cues', () => {
    const legacyStored = {
      settingsVersion: 5,
      preferredModel: '',
      quotaErrorKeywords: [
        'reached your limit',
        'too many requests',
        'something went wrong',
        '出了点问题',
        '出了點問題',
        '問題が発生しました',
        'エラーが発生しました',
        'my custom hard quota limit'
      ]
    };
    const mig = D.migrateStoredSettings(legacyStored);
    assert.strictEqual(mig.migrated, true);
    assert.strictEqual(mig.settings.settingsVersion, D.SETTINGS_VERSION);
    assert.strictEqual(mig.settings.modelLockEnabled, true, 'Default modelLockEnabled migrates to true');
    assert.strictEqual(mig.settings.preferredModel, '', 'Empty legacy preferredModel stays unset until user picks a model');

    for (const moved of ['something went wrong', '出了点问题', '出了點問題', '問題が発生しました', 'エラーが発生しました']) {
      assert.ok(
        !mig.settings.quotaErrorKeywords.some((k) => D.normalizeText(k) === D.normalizeText(moved)),
        `Legacy moved phrase "${moved}" must be stripped from quotaErrorKeywords`
      );
      assert.ok(
        mig.settings.transientErrorKeywords.some((k) => D.normalizeText(k) === D.normalizeText(moved)),
        `Moved phrase "${moved}" must remain in transientErrorKeywords`
      );
    }
    assert.ok(mig.settings.quotaErrorKeywords.includes('reached your limit'), 'Real quota keywords must remain');
    assert.ok(mig.settings.quotaErrorKeywords.includes('my custom hard quota limit'), 'User custom quota keywords must remain');

    // End-to-end verification: upgraded settings auto-retry "Something went wrong" instead of tripping quota_error
    const { doc, win } = createEnv();
    const snack = doc.createElement('mat-snack-bar-container', { text: 'Something went wrong' });
    const retryBtn = doc.createElement('button', { attrs: { 'aria-label': 'Retry' }, text: 'Retry' });
    snack.appendChild(retryBtn);
    doc.body.appendChild(snack);
    const engine = new GmahEngine({ doc, win, now: () => 2000000, settings: mig.settings });
    const res = engine.scanOnce();
    assert.strictEqual(res.action, 'error_recover_retry', 'Migrated user must get transient error retry instead of quota_error');
    assert.strictEqual(engine.circuitBreaker.tripped, false);
    assert.strictEqual(retryBtn.clickCount, 1);
  });

  test('v3.0.0 audit round 3 (background mainWorldFillPromptByToken hardening): guards open modals, skips hidden/user-query buttons, supports zh-TW 發送, and checks filledOk', () => {
    // Case A: Visible confirmation modal blocks autoSend
    {
      const { doc, win } = createEnv();
      const editor = doc.createElement('div', {
        className: 'ql-editor',
        attrs: { contenteditable: 'true', role: 'textbox', 'data-gmah-fill-target': 'tok_modal' }
      });
      const sendBtn = doc.createElement('button', { className: 'send-button', attrs: { 'aria-label': 'Send' } });
      const dlg = doc.createElement('div', { attrs: { role: 'dialog' } });
      dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      doc.body.appendChild(editor);
      doc.body.appendChild(sendBtn);
      doc.body.appendChild(dlg);

      const origDoc = global.document;
      const origWin = global.window;
      global.document = doc;
      global.window = win;
      try {
        const res = mainWorldFillPromptByToken('tok_modal', '继续', true);
        assert.strictEqual(res.filled, true);
        assert.strictEqual(res.sent, false);
        assert.strictEqual(res.reason, 'modal_open');
        assert.strictEqual(sendBtn.clickCount, 0);
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }

    // Case B: Hidden first send button + <user-query> button skipped; visible zh-TW "發送" button clicked
    {
      const { doc, win } = createEnv();
      const editor = doc.createElement('div', {
        className: 'ql-editor',
        attrs: { contenteditable: 'true', role: 'textbox', 'data-gmah-fill-target': 'tok_zhtw' }
      });
      const hiddenSend = doc.createElement('button', {
        className: 'send-button',
        attrs: { 'aria-label': 'Send' },
        style: { display: 'none' }
      });
      const uq = doc.createElement('user-query');
      const uqBtn = doc.createElement('button', { attrs: { 'aria-label': 'Send edit' } });
      uq.appendChild(uqBtn);
      const peNoneSend = doc.createElement('button', {
        className: 'send-button',
        attrs: { 'aria-label': 'Send' },
        style: { pointerEvents: 'none' }
      });
      const twSend = doc.createElement('button', { attrs: { 'aria-label': '發送提示' } });
      doc.body.appendChild(hiddenSend);
      doc.body.appendChild(uq);
      doc.body.appendChild(peNoneSend);
      doc.body.appendChild(editor);
      doc.body.appendChild(twSend);

      const origDoc = global.document;
      const origWin = global.window;
      global.document = doc;
      global.window = win;
      try {
        const res = mainWorldFillPromptByToken('tok_zhtw', '繼續', true);
        assert.strictEqual(res.filled, true);
        assert.strictEqual(res.sent, true);
        assert.strictEqual(hiddenSend.clickCount, 0, 'Hidden send button must be skipped');
        assert.strictEqual(uqBtn.clickCount, 0, '<user-query> button must be skipped');
        assert.strictEqual(peNoneSend.clickCount, 0, 'pointer-events:none send button must be skipped');
        assert.strictEqual(twSend.clickCount, 1, 'Visible zh-TW 發送 button must be clicked');
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }

    // Case C: If input refuses text write (filledOk === false), autoSend must NOT click Send or press Enter
    {
      const { doc, win } = createEnv();
      const lockedInput = doc.createElement('textarea', {
        attrs: { 'data-gmah-fill-target': 'tok_locked' }
      });
      Object.defineProperty(lockedInput, 'value', {
        get() { return ''; },
        set() { /* simulates blocked / detached framework control */ }
      });
      const sendBtn = doc.createElement('button', { className: 'send-button', attrs: { 'aria-label': 'Send' } });
      doc.body.appendChild(lockedInput);
      doc.body.appendChild(sendBtn);

      const origDoc = global.document;
      const origWin = global.window;
      global.document = doc;
      global.window = win;
      try {
        const res = mainWorldFillPromptByToken('tok_locked', '继续', true);
        assert.strictEqual(res.filled, false);
        assert.strictEqual(res.sent, false);
        assert.strictEqual(sendBtn.clickCount, 0, 'Must never click Send when fill failed');
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }
  });

  test('v3.0.0 audit round 3 (background standalone popup reuse): updates reused standalone window URL tabId when triggered from another Gemini tab', () => {
    const createdWindows = [];
    const updatedWindows = [];
    const updatedTabs = [];
    let popupTabUrl = '';

    const mockApi = {
      runtime: {
        lastError: null,
        getURL: (rel) => `chrome-extension://test-ext/${rel}`,
        onConnect: { addListener: () => {} },
        onMessage: { addListener: () => {} },
        onInstalled: { addListener: () => {} },
        onStartup: { addListener: () => {} }
      },
      storage: {
        local: { get: (_k, cb) => cb && cb({}), set: (_o, cb) => cb && cb() },
        onChanged: { addListener: () => {} }
      },
      alarms: { create: () => {}, clear: () => {}, onAlarm: { addListener: () => {} } },
      tabs: {
        query: (q, cb) => {
          if (q && q.windowId === 888) {
            cb([{ id: 999, windowId: 888, url: popupTabUrl }]);
          } else {
            cb([]);
          }
        },
        update: (id, props, cb) => {
          updatedTabs.push({ id, props });
          if (props && props.url) popupTabUrl = props.url;
          if (cb) cb({ id, url: popupTabUrl });
        },
        onUpdated: { addListener: () => {} },
        onActivated: { addListener: () => {} },
        onRemoved: { addListener: () => {} }
      },
      windows: {
        get: (id, cb) => cb({ id, left: 100, top: 50, width: 1440 }),
        create: (opts, cb) => {
          createdWindows.push(opts);
          popupTabUrl = opts.url;
          cb({ id: 888 });
        },
        update: (id, opts, cb) => {
          updatedWindows.push({ id, opts });
          cb({ id });
        },
        onFocusChanged: { addListener: () => {} }
      },
      action: {
        openPopup: () => { throw new Error('not_in_gesture'); },
        setBadgeText: () => {},
        setBadgeBackgroundColor: () => {}
      }
    };

    const bg = createBackgroundController(mockApi);
    let r1 = null;
    let r2 = null;
    bg.openDetailedSettingsPopup({ id: 101, windowId: 1 }, (res) => { r1 = res; });
    assert.ok(r1 && r1.ok && r1.method === 'window', 'Initial open should create standalone window');
    assert.strictEqual(createdWindows.length, 1);
    assert.ok(createdWindows[0].url.includes('tabId=101'), 'Initial standalone window binds to tabId=101');

    bg.openDetailedSettingsPopup({ id: 202, windowId: 1 }, (res) => { r2 = res; });
    assert.ok(r2 && r2.ok && r2.method === 'window_reused', 'Second open should reuse standalone window');
    assert.strictEqual(createdWindows.length, 1, 'Should reuse existing standalone window');
    assert.strictEqual(updatedWindows.length, 1);
    assert.strictEqual(updatedWindows[0].id, 888);
    assert.strictEqual(updatedTabs.length, 1, 'Reused standalone popup tab must update URL to new tabId');
    assert.ok(updatedTabs[0].props.url.includes('tabId=202'), `Expected tabId=202, got ${updatedTabs[0].props.url}`);
  });

  test('v3.0.0 audit round 3 (issue #1 slow modal & overlay pane): matches .cdk-overlay-pane / bottom-sheet and extends stop timeout cleanly for slow-appearing dialogs', () => {
    // Case A: .cdk-overlay-pane (no role="dialog") and mat-bottom-sheet-container
    {
      const { doc, win } = createEnv();
      const pane = doc.createElement('div', { className: 'cdk-overlay-pane' });
      pane.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      pane.appendChild(doc.createElement('button', { text: '不要' }));
      const yesBtn = doc.createElement('button', { text: '是，取消生成' });
      pane.appendChild(yesBtn);
      doc.body.appendChild(pane);

      const hit = findCancelGenerationDialog(doc, win);
      assert.ok(hit, '.cdk-overlay-pane cancel modal must be detected');
      assert.strictEqual(hit.confirmBtn, yesBtn);
    }
    {
      const { doc, win } = createEnv();
      const sheet = doc.createElement('mat-bottom-sheet-container');
      sheet.appendChild(doc.createElement('h2', { text: '回答の生成をキャンセルしますか？' }));
      sheet.appendChild(doc.createElement('button', { text: 'いいえ' }));
      const yesBtn = doc.createElement('button', { text: 'はい、キャンセルする' });
      sheet.appendChild(yesBtn);
      doc.body.appendChild(sheet);

      const hit = findCancelGenerationDialog(doc, win);
      assert.ok(hit, 'mat-bottom-sheet-container cancel modal must be detected');
      assert.strictEqual(hit.confirmBtn, yesBtn);
    }

    // Case B: Stop click takes 3000ms before modal mounts; confirm succeeds on retry #3 (at +6200ms) within extended budget
    {
      const { doc, win } = createEnv();
      let now = 2100000;
      doc.body.appendChild(doc.createElement('model-response', { text: 'MCP 正在连接...' }));
      const stopBtn = doc.createElement('button', { attrs: { 'aria-label': '停止' } });
      doc.body.appendChild(stopBtn);
      const { editor, sendBtn } = addComposer(doc);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { stallAutoRecoverPrompt: '继续，刚才mcp连接断开了', humanPacingEnabled: false }
      });

      assert.strictEqual(engine.forceStallRecovery().action, 'stall_recover_stop');

      // Stop stays 2600ms -> stop retry -> then Stop hides and modal mounts at +3000ms
      now += 2600;
      assert.strictEqual(engine.scanOnce().action, 'stall_recover_stop_retry');
      stopBtn.remove();

      const dlg = doc.createElement('mat-dialog-container', { attrs: { role: 'dialog' } });
      dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      dlg.appendChild(doc.createElement('button', { text: '不要' }));
      const yesBtn = doc.createElement('button', { text: '是，取消' });
      let clicks = 0;
      yesBtn.addEventListener('click', () => {
        clicks += 1;
        if (clicks >= 3) dlg.remove();
      });
      dlg.appendChild(yesBtn);
      doc.body.appendChild(dlg);

      // Confirm #1 at +3000ms
      now += 400;
      assert.strictEqual(engine.scanOnce().action, 'stall_recover_confirm_cancel');
      // Confirm #2 at +4600ms
      now += 1600;
      assert.strictEqual(engine.scanOnce().action, 'stall_recover_confirm_cancel_retry');
      // Confirm #3 at +6200ms (past fixed 6000ms, succeeds thanks to slow-modal budget extension!)
      now += 1600;
      const r3 = engine.scanOnce();
      assert.strictEqual(r3.action, 'stall_recover_confirm_cancel_retry');
      assert.strictEqual(r3.attempt, 3);
      assert.strictEqual(dlg.isConnected, false, 'Third confirm retry closes the slow modal');

      // Now finishes settling -> fill -> send cleanly
      now += 900;
      assert.strictEqual(engine.scanOnce().action, 'stall_recover_fill');
      now += 500;
      assert.strictEqual(engine.scanOnce().action, 'stall_recover_sent');
      assert.strictEqual(editor.textContent, '继续，刚才mcp连接断开了');
      assert.strictEqual(sendBtn.clickCount, 1);
    }

    // Case C: Permanently stuck slow modal still aborts cleanly within <=10000ms without sending
    {
      const { doc, win } = createEnv();
      let now = 2200000;
      doc.body.appendChild(doc.createElement('model-response', { text: 'MCP 正在连接...' }));
      const stopBtn = doc.createElement('button', { attrs: { 'aria-label': '停止' } });
      doc.body.appendChild(stopBtn);
      const { editor, sendBtn } = addComposer(doc);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { stallAutoRecoverPrompt: '继续，刚才mcp连接断开了', humanPacingEnabled: false }
      });

      assert.strictEqual(engine.forceStallRecovery().action, 'stall_recover_stop');
      now += 3000;
      stopBtn.remove();
      const dlg = doc.createElement('div', { className: 'cdk-overlay-pane' });
      dlg.appendChild(doc.createElement('h2', { text: '要取消生成回答吗？' }));
      dlg.appendChild(doc.createElement('button', { text: '不要' }));
      dlg.appendChild(doc.createElement('button', { text: '是，取消' }));
      doc.body.appendChild(dlg);

      assert.strictEqual(engine.scanOnce().action, 'stall_recover_confirm_cancel');
      now += 6100; // Total 9100ms >= min(10000, 3000 + 6000) = 9000ms -> must abort cleanly!
      const afterAbort = engine.scanOnce();
      assert.strictEqual(engine.stallRecovery, null, 'Permanently stuck slow modal must abort within extended cap');
      assert.strictEqual(afterAbort.action, 'wait');
      assert.strictEqual(afterAbort.reason, 'cancel_dialog_open');
      assert.strictEqual(editor.textContent, '');
      assert.strictEqual(sendBtn.clickCount, 0);
    }
  });

  test('v3.0.0 user-selected model auto-record & auto-switch-back: records trusted native model pick and switches back if Gemini changes model', () => {
    const { doc, win } = createEnv();
    let now = 2300000;

    // 1. Default settings have modelLockEnabled=true and preferredModel='' (no false trip before user chooses)
    const def = D.mergeSettings(null);
    assert.strictEqual(def.modelLockEnabled, true);
    assert.strictEqual(def.preferredModel, '');

    let activeModel = 'Fast';
    const switcher = doc.createElement('bard-mode-switcher');
    const triggerBtn = doc.createElement('button', {
      className: 'input-area-switch',
      attrs: { 'data-test-id': 'bard-mode-menu-button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' },
      text: activeModel
    });
    switcher.appendChild(triggerBtn);
    doc.body.appendChild(switcher);

    const savedPatches = [];
    const engine = new GmahEngine({
      doc,
      win,
      now: () => now,
      onSettingsSave: (s) => savedPatches.push({ modelLockEnabled: s.modelLockEnabled, preferredModel: s.preferredModel })
    });

    // Before user selects a model, scanOnce does not error or open menus
    assert.strictEqual(engine.scanOnce().action, 'noop');
    assert.strictEqual(engine.circuitBreaker.tripped, false);

    // 2. Simulate user opening Gemini model menu and clicking "Thinking" (trusted event)
    const menu = doc.createElement('bard-mode-switcher-menu', { attrs: { role: 'menu' } });
    const optFast = doc.createElement('button', {
      className: 'mat-mdc-menu-item',
      attrs: { role: 'menuitemradio', 'aria-checked': 'false' }
    });
    optFast.appendChild(doc.createElement('span', { className: 'mode-title', text: 'Fast' }));

    const optThinking = doc.createElement('button', {
      className: 'mat-mdc-menu-item',
      attrs: { role: 'menuitemradio', 'aria-checked': 'true' }
    });
    optThinking.appendChild(doc.createElement('span', { className: 'mode-title', text: 'Thinking' }));

    const optUpsell = doc.createElement('button', {
      className: 'mat-mdc-menu-item',
      attrs: { role: 'menuitem' },
      text: 'Upgrade to Google AI Pro'
    });

    menu.appendChild(optFast);
    menu.appendChild(optThinking);
    menu.appendChild(optUpsell);
    doc.body.appendChild(menu);

    // Untrusted click must be ignored
    const untrustedTitle = optThinking.querySelector('.mode-title');
    assert.strictEqual(
      extractUserSelectedModelFromEvent({ isTrusted: false, target: untrustedTitle }, doc, win),
      null,
      'Untrusted synthetic events must never overwrite preferredModel'
    );

    // Upsell option must be ignored
    assert.strictEqual(
      extractUserSelectedModelFromEvent({ isTrusted: true, target: optUpsell }, doc, win),
      null,
      'Upsell menu items must never be recorded as preferredModel'
    );

    // Unrelated non-model menu (e.g. Delete / Share) must be ignored
    const otherMenu = doc.createElement('div', { className: 'mat-mdc-menu-panel', attrs: { role: 'menu' } });
    const delBtn = doc.createElement('button', { className: 'mat-mdc-menu-item', attrs: { role: 'menuitem' }, text: 'Delete' });
    otherMenu.appendChild(delBtn);
    doc.body.appendChild(otherMenu);
    assert.strictEqual(
      extractUserSelectedModelFromEvent({ isTrusted: true, target: delBtn }, doc, win),
      null,
      'Non-model menu items must never be recorded'
    );
    otherMenu.remove();

    // Trusted user click on inner span of "Thinking" option -> recorded automatically!
    const picked = extractUserSelectedModelFromEvent({ isTrusted: true, target: untrustedTitle }, doc, win);
    assert.strictEqual(picked, 'Thinking');
    assert.strictEqual(engine.recordUserSelectedModel(picked), true);
    assert.strictEqual(engine.settings.preferredModel, 'Thinking');
    assert.strictEqual(engine.settings.modelLockEnabled, true);
    assert.ok(savedPatches.some((p) => p.preferredModel === 'Thinking' && p.modelLockEnabled === true));

    // Close menu and simulate Gemini later switching itself to a 2nd model ("Fast")
    menu.remove();
    activeModel = 'Fast';
    triggerBtn.textContent = 'Fast';

    // Wire triggerBtn click to open menu so engine can auto-switch back to "Thinking"
    let liveMenu = null;
    triggerBtn.addEventListener('click', () => {
      if (liveMenu) liveMenu.remove();
      liveMenu = doc.createElement('bard-mode-switcher-menu', { attrs: { role: 'menu' } });
      for (const mName of ['Fast', 'Thinking', 'Pro']) {
        const b = doc.createElement('button', {
          className: 'mat-mdc-menu-item',
          attrs: { role: 'menuitemradio', 'aria-checked': mName === activeModel ? 'true' : 'false' }
        });
        b.appendChild(doc.createElement('span', { className: 'mode-title', text: mName }));
        b.addEventListener('click', () => {
          activeModel = mName;
          triggerBtn.textContent = mName;
          liveMenu.remove();
        });
        liveMenu.appendChild(b);
      }
      doc.body.appendChild(liveMenu);
    });

    now += 1000;
    const rOpen = engine.scanOnce();
    assert.strictEqual(rOpen.action, 'model_switch_open', 'Must open switcher when Gemini drifts to 2nd model');
    assert.strictEqual(rOpen.model, 'Thinking');

    now += 400;
    const rSelect = engine.scanOnce();
    assert.strictEqual(rSelect.action, 'model_switch_select');
    assert.strictEqual(rSelect.model, 'Thinking');

    now += 600;
    const rVerify = engine.scanOnce();
    assert.strictEqual(rVerify.action, 'model_switched');
    assert.strictEqual(activeModel, 'Thinking', 'Must auto-switch back to the model user previously selected');
  });

  test('v3.0.0 turn tool-call limit prompt ("本轮工具调用次数已达上限，请直接回复 「继续」" & multilingual equivalents): auto-sends "继续" without bottom-right chip or quota_error trip', () => {
    const prompts = [
      '本轮工具调用次数已达上限，请直接回复 「继续」',
      '已完成前 15 步文件修改，本轮工具调用次数已达上限，请直接回复「继续」',
      '本轮工具额度刚好在改完上述代码后用完，还差最后一步收尾。回我「继续」，我一步完成打包推送。',
      '本輪工具調用次數已達上限，請直接回覆「繼續」',
      'Tool call limit reached for this turn, please reply "Continue".',
      'このターンのツール呼び出し回数の上限に達しました。「続行」と返信してください。'
    ];

    for (const msg of prompts) {
      const { doc, win } = createEnv();
      let now = 2400000;
      const turn = doc.createElement('model-response', { text: msg });
      doc.body.appendChild(turn);
      const { editor, sendBtn } = addComposer(doc);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: {
          autoContinue: true,
          autoTypeContinueWhenNoChip: true,
          missingChipContinueDelayMs: 2000,
          missingChipContinuePrompt: '继续',
          humanPacingEnabled: false
        }
      });

      // Must NOT trip quota_error or transient error
      assert.strictEqual(engine.detectQuotaOrError([turn], null), null, `Must not trip quota_error for: ${msg}`);
      assert.strictEqual(engine.detectTransientError([turn], null), null, `Must not treat as transient error for: ${msg}`);

      const r1 = engine.scanOnce();
      assert.strictEqual(r1.action, 'wait');
      assert.strictEqual(r1.reason, 'missing_chip_grace', `Should enter missing-chip grace for: ${msg}`);
      assert.strictEqual(engine.circuitBreaker.tripped, false);

      now += 2100;
      const r2 = engine.scanOnce();
      assert.strictEqual(r2.action, 'missing_chip_fill', `Should fill "继续" without bottom-right chip for: ${msg}`);
      assert.strictEqual(editor.textContent, '继续');

      now += 350;
      const r3 = engine.scanOnce();
      assert.strictEqual(r3.action, 'missing_chip_sent', `Should auto-send "继续" for: ${msg}`);
      assert.strictEqual(sendBtn.clickCount, 1);
    }

    // Real account quota limit must STILL immediately trip quota_error!
    {
      const { doc, win } = createEnv();
      const turn = doc.createElement('model-response', { text: 'You reached your limit for Pro. Try again later.' });
      doc.body.appendChild(turn);
      const engine = new GmahEngine({ doc, win, now: () => 2500000 });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'tripped');
      assert.strictEqual(res.reason, 'quota_error');
    }
  });

  test('v3.1.0 anti-spam guards: strips "Yes, Please" default, blocks repeat-click behind pending <user-query>, prevents BG double-submit, and honors manual Stop / "You stopped this response"', () => {
    // 1) Defaults & v10 -> v11 migration strip "yes, please" and "はい、お願いします"
    assert.strictEqual(D.SETTINGS_VERSION >= 11, true);
    assert.ok(!D.DEFAULT_SETTINGS.continueKeywords.includes('yes, please'));
    assert.ok(!D.DEFAULT_SETTINGS.continueKeywords.includes('はい、お願いします'));
    const mig = D.migrateStoredSettings({
      settingsVersion: 10,
      continueKeywords: ['继续', 'yes, please', 'はい、お願いします', 'continue']
    });
    assert.strictEqual(mig.migrated, true);
    assert.ok(!mig.settings.continueKeywords.includes('yes, please'));
    assert.ok(!mig.settings.continueKeywords.includes('はい、お願いします'));
    assert.ok(mig.settings.continueKeywords.includes('继续'));

    // 2) Persistent "Yes, Please" FollowUp card button is NEVER auto-clicked by default
    {
      const { doc, win } = createEnv();
      const turn = doc.createElement('model-response', { text: '准备好了，是否现在提交推送？' });
      const yesPleaseBtn = doc.createElement('button', { text: 'Yes, Please' });
      turn.appendChild(yesPleaseBtn);
      doc.body.appendChild(turn);

      const engine = new GmahEngine({ doc, win, now: () => 2600000 });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'noop');
      assert.strictEqual(yesPleaseBtn.clickCount, 0);
    }

    // 3) Background click on persistent Continue button that appends <user-query> must NOT double-submit via MAIN world
    //    and must NOT retry after 3.5s while <user-query> + "... Connecting to Desktop Commander" is pending!
    {
      const { doc, win } = createEnv();
      doc.hidden = true;
      doc.visibilityState = 'hidden';
      let now = 2700000;

      const turn1 = doc.createElement('model-response', { text: 'Ready to commit and push?' });
      const contBtn = doc.createElement('button', { text: 'Continue' });
      turn1.appendChild(contBtn);
      doc.body.appendChild(turn1);

      let submittedCount = 0;
      contBtn.addEventListener('click', () => {
        submittedCount += 1;
        // Persistent button stays in DOM, while Gemini appends a new <user-query> below turn1
        const uq = doc.createElement('user-query', { text: '现在执行 git add 并推送' });
        doc.body.appendChild(uq);
      });

      const mwCalls = [];
      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { backgroundMode: true, autoContinue: true, humanPacingEnabled: false },
        onMainWorldClick: (p) => mwCalls.push(p)
      });

      const r1 = engine.scanOnce();
      assert.strictEqual(r1.action, 'clicked_continue');
      assert.strictEqual(submittedCount, 1, 'Isolated click must submit exactly once');
      assert.strictEqual(mwCalls.length, 0, 'Must NOT escalate to MAIN world once <user-query> already appeared');
      assert.strictEqual(r1.pendingRetryInMs, 0, 'Must NOT schedule BG retry when click already submitted');

      // 5s later, still no <model-response> yet -> pending_user_query blocks any repeat click or retry
      now += 5000;
      const r2 = engine.scanOnce();
      assert.strictEqual(r2.action, 'wait');
      assert.strictEqual(r2.reason, 'pending_user_query');
      assert.strictEqual(submittedCount, 1);

      // When "... Connecting to Desktop Commander" renders below the pending <user-query>, detectConnectingStatus catches it
      const connRow = doc.createElement('div', { text: '... Connecting to Desktop Commander' });
      doc.body.appendChild(connRow);
      now += 1000;
      const r3 = engine.scanOnce();
      assert.strictEqual(r3.action, 'wait');
      assert.strictEqual(r3.reason, 'connecting');
      assert.strictEqual(submittedCount, 1);
    }

    // 4) mainWorldClickByToken(kind="continue") refuses when <user-query> already follows button or Stop button is visible
    {
      const { doc, win } = createEnv();
      const origDoc = global.document;
      const origWin = global.window;
      try {
        global.document = doc;
        global.window = win;

        const turn1 = doc.createElement('model-response', { text: 'Step 1' });
        const btn = doc.createElement('button', {
          text: 'Continue',
          attrs: { 'data-gmah-click-target': 'tok_after_uq' }
        });
        turn1.appendChild(btn);
        doc.body.appendChild(turn1);
        const uq = doc.createElement('user-query', { text: 'Proceed' });
        doc.body.appendChild(uq);

        // Mock DOM compareDocumentPosition (bit 4 = FOLLOWING)
        btn.compareDocumentPosition = (other) => (other === uq ? 4 : 0);

        const resSubmitted = mainWorldClickByToken('tok_after_uq', 1, 'continue');
        assert.strictEqual(resSubmitted.clicked, false);
        assert.strictEqual(resSubmitted.reason, 'already_submitted');
        assert.strictEqual(btn.clickCount, 0);

        // Stop button present also aborts MAIN-world continue click
        uq.remove();
        btn.setAttribute('data-gmah-click-target', 'tok_while_stop');
        const stopBtn = doc.createElement('button', {
          className: 'stop-button',
          attrs: { 'aria-label': 'Stop generating' }
        });
        doc.body.appendChild(stopBtn);
        const resGen = mainWorldClickByToken('tok_while_stop', 1, 'continue');
        assert.strictEqual(resGen.clicked, false);
        assert.strictEqual(resGen.reason, 'already_generating');
        assert.strictEqual(btn.clickCount, 0);
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }

    // 5) "You stopped this response" notice & manual onUserManualStop() block auto-continue until a fresh turn arrives
    {
      const { doc, win } = createEnv();
      let now = 2800000;
      const turn1 = doc.createElement('model-response', { text: '是否继续下一步？' });
      const contBtn = doc.createElement('button', { text: 'Continue' });
      turn1.appendChild(contBtn);
      doc.body.appendChild(turn1);

      const uq1 = doc.createElement('user-query', { text: '执行提交' });
      doc.body.appendChild(uq1);
      const stoppedNotice = doc.createElement('div', { text: 'You stopped this response' });
      doc.body.appendChild(stoppedNotice);

      const engine = new GmahEngine({ doc, win, now: () => now, settings: { autoContinue: true } });
      const rStopped = engine.scanOnce();
      assert.strictEqual(rStopped.action, 'noop');
      assert.strictEqual(rStopped.reason, 'user_stopped_response');
      assert.strictEqual(contBtn.clickCount, 0);

      // Manual stop block also stops auto-continue even without visible notice text
      stoppedNotice.remove();
      uq1.remove();
      engine.onUserManualStop();
      const rManual = engine.scanOnce();
      assert.strictEqual(rManual.action, 'noop');
      assert.strictEqual(rManual.reason, 'user_stopped_response');
      assert.strictEqual(contBtn.clickCount, 0);

      // Once user sends a new prompt and a new turn completes, auto-continue resumes normally
      engine.onUserManualPrompt();
      const uq2 = doc.createElement('user-query', { text: '新的任务' });
      doc.body.appendChild(uq2);
      const turn2 = doc.createElement('model-response', { text: '新任务第一步完成，点击继续。' });
      const contBtn2 = doc.createElement('button', { text: 'Continue' });
      turn2.appendChild(contBtn2);
      doc.body.appendChild(turn2);

      now += 2500;
      const rResumed = engine.scanOnce();
      assert.strictEqual(rResumed.action, 'clicked_continue');
      assert.strictEqual(contBtn2.clickCount, 1);
    }
  });

  test('v3.1.0 stuck-prompt recovery & per-page HUD isolation: recognizes arrow_upward Send, bypasses self-mutation settle, retries unsent "继续" after 1.2s, and isolates HUD monitor strictly to current page', () => {
    const ORIGIN = 'https://' + 'gemini.google.com';
    // 1) Gemini 4 upward-arrow (arrow_upward) send button is detected even without "Send" aria-label,
    //    and filling "继续" triggering a DOM mutation does NOT stall the sending phase behind idleSettleMs.
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/arrow-send-test`);
      let now = 3000000;
      const turn = doc.createElement('model-response', { text: '本轮工具额度已用完，回我「继续」即可收尾。' });
      doc.body.appendChild(turn);

      const inputArea = doc.createElement('div', { className: 'input-area' });
      const editor = doc.createElement('div', {
        className: 'ql-editor ql-blank',
        attrs: { contenteditable: 'true', role: 'textbox' }
      });
      const arrowSendBtn = doc.createElement('button', { className: 'submit-icon-btn' });
      arrowSendBtn.appendChild(doc.createElement('mat-icon', { attrs: { fonticon: 'arrow_upward' } }));
      inputArea.appendChild(editor);
      inputArea.appendChild(arrowSendBtn);
      doc.body.appendChild(inputArea);

      const mwFills = [];
      const mwClicks = [];
      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: {
          autoContinue: true,
          autoTypeContinueWhenNoChip: true,
          missingChipContinueDelayMs: 2000,
          idleSettleMs: 1800,
          humanPacingEnabled: false
        },
        onMainWorldFillPrompt: (p) => mwFills.push(p),
        onMainWorldClick: (p) => mwClicks.push(p)
      });

      assert.strictEqual(engine.scanOnce().reason, 'missing_chip_grace');
      now += 2100;
      const rFill = engine.scanOnce();
      assert.strictEqual(rFill.action, 'missing_chip_fill');
      assert.strictEqual(editor.textContent, '继续');

      // Simulate Gemini mutating composer DOM right after fill (toggling mic -> blue arrow)
      engine.recordMutation();
      now += 300; // < idleSettleMs (1800ms), yet sending MUST proceed immediately!
      const rSent = engine.scanOnce();
      assert.strictEqual(rSent.action, 'missing_chip_sent');
      assert.strictEqual(rSent.method, 'button');
      assert.strictEqual(arrowSendBtn.clickCount, 1, 'Must click Gemini 4 arrow_upward Send button');
      assert.strictEqual(mwClicks.some((c) => c.kind === 'send'), true, 'Must escalate foreground send when text still remains');
      assert.strictEqual(rSent.pendingRetryInMs, 1300);

      // Before 1.2s: no premature retry
      now += 800;
      const rBefore = engine.scanOnce();
      assert.notStrictEqual(rBefore.action, 'prompt_send_retry');
      assert.strictEqual(arrowSendBtn.clickCount, 1);

      // At >= 1.2s with "继续" STILL stuck in editor: post-send verifier retries without double-counting!
      now += 500;
      const rRetry1 = engine.scanOnce();
      assert.strictEqual(rRetry1.action, 'prompt_send_retry');
      assert.strictEqual(rRetry1.attempt, 1);
      assert.strictEqual(arrowSendBtn.clickCount, 2);
      assert.strictEqual(mwFills.some((f) => f.autoSend === true && f.text === '继续'), true);
      assert.strictEqual(engine.taskContinueCount, 1, 'Retry must NOT double-count taskContinueCount');
      assert.strictEqual(engine.pageContinueCount, 1, 'Retry must NOT double-count pageContinueCount');
      assert.strictEqual(engine.stats.continueCount, 1, 'Retry must NOT double-count daily stats');

      // Once composer clears after retry #1, verification stops cleanly
      editor.textContent = '';
      now += 2000;
      assert.strictEqual(engine.scanOnce().action, 'noop');
      assert.strictEqual(arrowSendBtn.clickCount, 2);
    }

    // 2) mainWorldClickByToken(kind="send") refuses double-send when composer is already empty
    {
      const { doc, win } = createEnv();
      const origDoc = global.document;
      const origWin = global.window;
      try {
        global.document = doc;
        global.window = win;

        const editor = doc.createElement('div', {
          className: 'ql-editor',
          attrs: { contenteditable: 'true', role: 'textbox' },
          text: ''
        });
        const sendBtn = doc.createElement('button', {
          className: 'send-button',
          attrs: { 'aria-label': 'Send', 'data-gmah-click-target': 'tok_send_empty' }
        });
        doc.body.appendChild(editor);
        doc.body.appendChild(sendBtn);

        const res = mainWorldClickByToken('tok_send_empty', 2, 'send');
        assert.strictEqual(res.clicked, false);
        assert.strictEqual(res.reason, 'already_sent');
        assert.strictEqual(sendBtn.clickCount, 0);
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }

    // 3) HUD bottom monitor box strictly displays THIS page's counts/status (never other tabs' global stats),
    //    both in "本对话" and "全局默认" scope, and resets cleanly when switching conversations.
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/chat_alpha`);
      const origDoc = global.document;
      const origWin = global.window;
      global.document = doc;
      global.window = win;
      try {
        const allowBtn = doc.createElement('button', { text: '始终允许' });
        doc.body.appendChild(allowBtn);
        const engine = new GmahEngine({
          doc,
          win,
          now: () => 3100000,
          stats: { date: D.getTodayKey(new Date(3100000)), allowCount: 42, continueCount: 37 }
        });

        const hud = createHud();
        const rootEl = hud.mount();
        hud.update(engine.getState());

        const statusBox = rootEl.querySelector('.gmah-status');
        assert.ok(statusBox.textContent.includes('本页允许 0'), `Expected page allow 0, got: ${statusBox.textContent}`);
        assert.ok(statusBox.textContent.includes('本页继续 0/∞'), `Expected page continue 0, got: ${statusBox.textContent}`);
        assert.ok(!statusBox.textContent.includes('42') && !statusBox.textContent.includes('37'), 'Other tabs global stats must NOT leak into HUD monitor');

        // Clicking Allow on THIS page increments pageAllowCount to 1 (while global stats is 43)
        assert.strictEqual(engine.scanOnce().action, 'clicked_allow');
        hud.update(engine.getState());
        assert.ok(statusBox.textContent.includes('本页允许 1'));

        // Even when another tab bumps global stats or user flips HUD scope to Global, monitor still shows THIS page only
        engine.stats = { date: engine.stats.date, allowCount: 99, continueCount: 88 };
        hud.setScope('global');
        hud.update(engine.getState());
        assert.ok(statusBox.textContent.includes('本页允许 1'));
        assert.ok(!statusBox.textContent.includes('99') && !statusBox.textContent.includes('88'));

        // Navigating to a different conversation resets page counts, logs, and status cleanly
        engine.onConversationChange(`${ORIGIN}/app/chat_beta`);
        hud.update(engine.getState());
        assert.strictEqual(engine.pageAllowCount, 0);
        assert.strictEqual(engine.pageContinueCount, 0);
        assert.strictEqual(engine.logs.length, 0);
        assert.ok(statusBox.textContent.includes('本页允许 0'));
        assert.ok(statusBox.textContent.includes('监控中'));
        hud.unmount();
      } finally {
        global.document = origDoc;
        global.window = origWin;
      }
    }
  });

  test('v3.1.0 deep stall-audit fixes: foreground lingering spinner unblocks, completed MCP tool panels never lock connecting, completion cues never override explicit reply-continue, and <user-query> stop quotes never false-block', () => {
    const ORIGIN = 'https://' + 'gemini.google.com';

    // 1) Foreground lingering spinner without Stop button (plus old-turn [aria-busy="true"]) must NOT freeze Auto-Continue forever
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/fg-lingering-spinner`, { hidden: false, focused: true });
      let now = 3200000;

      const oldTurn = doc.createElement('model-response', { text: '旧回合已完成。' });
      oldTurn.appendChild(doc.createElement('div', { attrs: { 'aria-busy': 'true' } }));
      doc.body.appendChild(oldTurn);

      const newTurn = doc.createElement('model-response', { text: '本轮重构已完成，请点击继续。' });
      const contBtn = doc.createElement('button', { text: '继续' });
      newTurn.appendChild(contBtn);
      doc.body.appendChild(newTurn);

      const engine = new GmahEngine({ doc, win, now: () => now, settings: { idleSettleMs: 1800 } });
      // Old-turn [aria-busy="true"] is immediately ignored -> clicks Continue on tick 1!
      const rOldBusy = engine.scanOnce();
      assert.strictEqual(rOldBusy.action, 'clicked_continue', 'Old turn [aria-busy="true"] must NOT block latest turn continue');
      assert.strictEqual(contBtn.clickCount, 1);

      // Now add a lingering foreground mat-progress-spinner on a new turn with NO Stop button
      const turn3 = doc.createElement('model-response', { text: '下一阶段就绪，点击继续。' });
      const contBtn3 = doc.createElement('button', { text: '继续' });
      turn3.appendChild(contBtn3);
      doc.body.appendChild(turn3);
      const fgSpinner = doc.createElement('mat-progress-spinner', { rect: { width: 24, height: 24 } });
      doc.body.appendChild(fgSpinner);

      now += 5000;
      const rWait = engine.scanOnce();
      assert.strictEqual(rWait.action, 'wait');
      assert.strictEqual(rWait.reason, 'generating');
      assert.strictEqual(contBtn3.clickCount, 0);

      // After foreground grace (idleSettleMs + 800 = 2600 -> max(2800, 2600) = 2800ms), lingering spinner safely unblocks!
      now += 2900;
      const rUnblocked = engine.scanOnce();
      assert.strictEqual(rUnblocked.action, 'clicked_continue', 'Foreground lingering spinner without Stop must unblock after grace');
      assert.strictEqual(contBtn3.clickCount, 1);
    }

    // 2) Completed collapsed MCP tool expansion panel inside a finished turn (no Stop, no spinner) must NOT lock connecting
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/completed-mcp-panel`, { hidden: false, focused: true });
      let now = 3300000;
      const turn = doc.createElement('model-response', { text: '文件修改完成，点击继续运行打包。' });
      const completedToolPanel = doc.createElement('mat-expansion-panel-header', {
        text: 'Calling tool Desktop Commander'
      });
      const contBtn = doc.createElement('button', { text: '继续' });
      turn.appendChild(completedToolPanel);
      turn.appendChild(contBtn);
      doc.body.appendChild(turn);

      const engine = new GmahEngine({ doc, win, now: () => now });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'clicked_continue', 'Static completed tool expansion panel without Stop/spinner must NOT freeze Auto-Continue');
      assert.strictEqual(contBtn.clickCount, 1);
    }

    // 3) Completion cues ("全部测试通过" / "全部完成") MUST NOT suppress explicit reply-continue ("回复「继续」" / "回我「继续」")
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/completion-with-continue`, { hidden: false, focused: true });
      let now = 3400000;
      const turn = doc.createElement('model-response', {
        text: '全部代码修复已完成，全部测试通过！还差最后一步打包推送，请直接回复「继续」或随时告诉我。'
      });
      doc.body.appendChild(turn);
      const { editor, sendBtn } = addComposer(doc);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: {
          autoContinue: true,
          autoTypeContinueWhenNoChip: true,
          stopOnCompletionCues: true,
          missingChipContinueDelayMs: 2000,
          humanPacingEnabled: false
        }
      });

      const r1 = engine.scanOnce();
      assert.strictEqual(r1.action, 'wait');
      assert.strictEqual(r1.reason, 'missing_chip_grace', 'Explicit 回复「继续」 must override completion cues and polite closing');
      now += 2100;
      const r2 = engine.scanOnce();
      assert.strictEqual(r2.action, 'missing_chip_fill');
      assert.strictEqual(editor.textContent, '继续');
      now += 350;
      const r3 = engine.scanOnce();
      assert.strictEqual(r3.action, 'missing_chip_sent');
      assert.strictEqual(sendBtn.clickCount, 1);
    }

    // 4) Quoting "You stopped this response" inside a <user-query> must NEVER false-trigger user_stopped_response
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/quoted-stop-in-query`);
      const uq = doc.createElement('user-query');
      uq.appendChild(doc.createElement('p', { text: 'You stopped this response' }));
      doc.body.appendChild(uq);

      const turn = doc.createElement('model-response', { text: '已经修好该问题，点击继续测试。' });
      const contBtn = doc.createElement('button', { text: '继续' });
      turn.appendChild(contBtn);
      doc.body.appendChild(turn);

      const engine = new GmahEngine({ doc, win, now: () => 3500000 });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'clicked_continue', 'Quoted stop notice inside <user-query> must NOT block auto-continue');
      assert.strictEqual(contBtn.clickCount, 1);
    }
  });

  test('v3.1.0 strict kill-switch: disabling extension or Auto-Continue immediately stops all flows, prunes per-chat overrides & blocks MAIN-world clicks', () => {
    const ORIGIN = 'https://gemini.google.com';
    // 1) Turning global enabled=false prunes conflicting per-chat enabled:true override, clears in-flight flows, sets data-gmah-disabled="1" & strips tokens
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/kill-switch-chat`);
      let now = 3600000;
      const turn = doc.createElement('model-response', { text: '请回复「继续」' });
      const contBtn = doc.createElement('button', { text: '继续' });
      contBtn.setAttribute('data-gmah-click-target', 'tok_stale_1');
      turn.appendChild(contBtn);
      doc.body.appendChild(turn);
      const { editor, sendBtn } = addComposer(doc);
      editor.setAttribute('data-gmah-fill-target', 'tok_fill_1');

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { enabled: true, autoContinue: true, humanPacingEnabled: false },
        chatOverrides: {
          'chat:kill-switch-chat': { enabled: true, autoContinue: true, updatedAt: now }
        }
      });

      // Seed in-flight queues
      engine.missingChipContinue = { phase: 'sending', fp: 'fp1', phaseAt: now, promptText: '继续', inputEl: editor };
      engine.pendingPromptSendVerify = { promptText: '继续', inputEl: editor, sentAt: now - 2000, attempts: 0, prevQueryCount: 0, fp: 'fp1', source: 'missing_chip' };
      engine.errorContinueFlow = { phase: 'sending', promptText: '继续', inputEl: editor, phaseAt: now };

      // User disables global master switch -> MUST stop this chat immediately even though chatOverride had enabled:true!
      engine.updateSettings({ enabled: false }, true);
      assert.strictEqual(engine.settings.enabled, false, 'Global enabled=false must override/prune per-chat enabled:true');
      assert.strictEqual(engine.missingChipContinue, null);
      assert.strictEqual(engine.pendingPromptSendVerify, null);
      assert.strictEqual(engine.errorContinueFlow, null);
      assert.strictEqual(doc.documentElement.getAttribute('data-gmah-disabled'), '1');
      assert.strictEqual(contBtn.getAttribute('data-gmah-click-target'), null, 'Lingering click target token must be stripped');
      assert.strictEqual(editor.getAttribute('data-gmah-fill-target'), null, 'Lingering fill target token must be stripped');

      now += 2000;
      const rDisabled = engine.scanOnce();
      assert.strictEqual(rDisabled.action, 'noop');
      assert.strictEqual(rDisabled.reason, 'disabled');
      assert.strictEqual(contBtn.clickCount, 0);
      assert.strictEqual(sendBtn.clickCount, 0);
    }

    // 2) Turning global autoContinue=false prunes per-chat autoContinue:true, clears missingChipContinue/pendingPromptSendVerify & stops error-banner "继续"
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/kill-continue-chat`);
      let now = 3700000;
      const snack = doc.createElement('mat-snack-bar-container', { text: '出了点问题，请稍后重试' });
      doc.body.appendChild(snack);
      const { editor, sendBtn } = addComposer(doc);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        settings: { enabled: true, autoContinue: true, autoErrorRecoverEnabled: true, humanPacingEnabled: false },
        chatOverrides: {
          'chat:kill-continue-chat': { autoContinue: true, updatedAt: now }
        }
      });
      engine.missingChipContinue = { phase: 'sending', fp: 'fp2', phaseAt: now, promptText: '继续', inputEl: editor };
      engine.pendingPromptSendVerify = { promptText: '继续', inputEl: editor, sentAt: now - 2000, attempts: 0, prevQueryCount: 0, fp: 'fp2', source: 'missing_chip' };

      engine.updateSettings({ autoContinue: false }, true);
      assert.strictEqual(engine.settings.autoContinue, false);
      assert.strictEqual(engine.missingChipContinue, null);
      assert.strictEqual(engine.pendingPromptSendVerify, null);

      const rErr = engine.scanOnce();
      assert.strictEqual(rErr.action, 'noop');
      assert.strictEqual(rErr.reason, 'auto_continue_off');
      assert.strictEqual(editor.textContent, '', 'Error fallback must NOT type "继续" when autoContinue is OFF');
      assert.strictEqual(sendBtn.clickCount, 0);
    }

    // 3) MAIN-world click & fill helpers refuse execution when data-gmah-disabled="1" is set on <html>
    {
      const { doc, win } = createEnv(`${ORIGIN}/app/mw-disabled-guard`);
      doc.documentElement.setAttribute('data-gmah-disabled', '1');
      const btn = doc.createElement('button', { text: '继续' });
      btn.setAttribute('data-gmah-click-target', 'tok_blocked');
      doc.body.appendChild(btn);
      const { editor, sendBtn } = addComposer(doc);
      editor.setAttribute('data-gmah-fill-target', 'tok_fill_blocked');

      const prevDoc = global.document;
      const prevWin = global.window;
      global.document = doc;
      global.window = win;
      try {
        const clickRes = mainWorldClickByToken('tok_blocked', 1, 'continue');
        assert.strictEqual(clickRes.clicked, false);
        assert.strictEqual(clickRes.reason, 'extension_disabled');
        assert.strictEqual(btn.clickCount, 0);

        const fillRes = mainWorldFillPromptByToken('tok_fill_blocked', '继续', true);
        assert.strictEqual(fillRes.filled, false);
        assert.strictEqual(fillRes.sent, false);
        assert.strictEqual(fillRes.reason, 'extension_disabled');
        assert.strictEqual(sendBtn.clickCount, 0);
      } finally {
        global.document = prevDoc;
        global.window = prevWin;
      }
    }

    // 4) background.js blocks GMAH_MAIN_WORLD_CLICK (continue/allow) & GMAH_MAIN_WORLD_FILL_PROMPT when extension is disabled
    {
      let executeScriptCalls = 0;
      let msgHandler = null;
      const mockApi = {
        runtime: {
          lastError: null,
          onMessage: { addListener: (fn) => { msgHandler = fn; } },
          onConnect: { addListener: () => {} },
          onInstalled: { addListener: () => {} },
          onStartup: { addListener: () => {} }
        },
        storage: {
          local: {
            get: (_k, cb) => cb({ [D.STORAGE_KEY]: { enabled: false, backgroundMode: false } }),
            set: (_v, cb) => { if (cb) cb(); }
          },
          onChanged: { addListener: () => {} }
        },
        tabs: {
          query: (_q, cb) => cb([]),
          onUpdated: { addListener: () => {} },
          onActivated: { addListener: () => {} },
          onRemoved: { addListener: () => {} }
        },
        windows: { onFocusChanged: { addListener: () => {} } },
        alarms: { create: () => {}, clear: () => {}, onAlarm: { addListener: () => {} } },
        scripting: {
          executeScript: (_opts, cb) => {
            executeScriptCalls += 1;
            if (cb) cb([{ result: { clicked: true } }]);
          }
        }
      };

      const bg = createBackgroundController(mockApi, { setIntervalFn: () => 1, clearIntervalFn: () => {}, setTimeoutFn: () => 1, clearTimeoutFn: () => {} });
      bg.init();
      assert.ok(typeof msgHandler === 'function');

      let respClick = null;
      msgHandler(
        { type: 'GMAH_MAIN_WORLD_CLICK', token: 't1', attempt: 1, kind: 'continue' },
        { tab: { id: 9, url: `${ORIGIN}/app/disabled-tab` } },
        (r) => { respClick = r; }
      );
      assert.strictEqual(respClick.ok, false);
      assert.strictEqual(respClick.reason, 'disabled');
      assert.strictEqual(executeScriptCalls, 0, 'Background must NEVER execute MAIN-world continue click while disabled');

      let respFill = null;
      msgHandler(
        { type: 'GMAH_MAIN_WORLD_FILL_PROMPT', token: 't2', text: '继续', autoSend: true },
        { tab: { id: 9, url: `${ORIGIN}/app/disabled-tab` } },
        (r) => { respFill = r; }
      );
      assert.strictEqual(respFill.ok, false);
      assert.strictEqual(respFill.reason, 'disabled');
      assert.strictEqual(executeScriptCalls, 0, 'Background must NEVER execute MAIN-world fill/send while disabled');
    }
  });
}

module.exports = { runTests };
