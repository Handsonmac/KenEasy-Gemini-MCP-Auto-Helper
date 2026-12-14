'use strict';

const assert = require('assert');
const D = require('../defaults.js');
const { GmahEngine, SilentAudioKeepalive } = require('../content.js');
const { createHud } = require('../hud.js');
const { createPopupController } = require('../popup.js');

const GEMINI_ORIGIN = 'https://' + 'gemini.google.com';

// ---------------------------------------------------------------------------
// Minimal DOM + Web Audio Mock Helpers
// ---------------------------------------------------------------------------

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
      const m = rem.match(/^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]/);
      if (!m) return false;
      const val = el.getAttribute(m[1]);
      if (val === null || val === undefined) return false;
      if (m[2] !== undefined && val !== m[2]) return false;
      rem = rem.slice(m[0].length);
    } else {
      return false;
    }
  }
  return true;
}

class MockNode {
  constructor(tag, doc, opts) {
    const o = opts || {};
    this.nodeType = 1;
    this.tagName = String(tag || 'DIV').toUpperCase();
    this.ownerDocument = doc;
    this.attrs = new Map();
    this.children = [];
    this.parentNode = null;
    this.style = Object.assign({}, o.style || {});
    this._listeners = new Map();
    this._text = o.text || '';
    this.value = o.value || '';
    this.checked = Boolean(o.checked);
    this.disabled = Boolean(o.disabled);
    this.rect = o.rect || { left: 10, top: 10, width: 220, height: 32 };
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
        const arr = String(self.className || '').split(/\s+/).filter(Boolean);
        if (!arr.includes(c)) arr.push(c);
        self.className = arr.join(' ');
      },
      remove(c) {
        const arr = String(self.className || '').split(/\s+/).filter((x) => x && x !== c);
        self.className = arr.join(' ');
      },
      contains(c) {
        return String(self.className || '').split(/\s+/).includes(c);
      }
    };
  }

  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children = [];
    this._text = String(v === null || v === undefined ? '' : v);
  }

  get isConnected() {
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument.body || cur === this.ownerDocument.documentElement) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  setAttribute(k, v) { this.attrs.set(String(k), String(v)); }
  getAttribute(k) { return this.attrs.has(String(k)) ? this.attrs.get(String(k)) : null; }
  removeAttribute(k) { this.attrs.delete(String(k)); }

  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }

  getBoundingClientRect() {
    return Object.assign({ right: this.rect.left + this.rect.width, bottom: this.rect.top + this.rect.height }, this.rect);
  }

  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
  }

  removeEventListener(type, fn) {
    const arr = this._listeners.get(type);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }

  dispatchEvent(ev) {
    const arr = this._listeners.get(ev.type) || [];
    for (const fn of arr.slice()) fn(ev);
    return true;
  }

  click() {
    this.dispatchEvent({ type: 'click', target: this, stopPropagation() {}, preventDefault() {} });
  }

  querySelectorAll(sel) {
    const parts = String(sel || '').split(',').map((s) => s.trim()).filter(Boolean);
    const out = [];
    const walk = (n) => {
      for (const c of n.children) {
        if (parts.some((p) => matchSingle(c, p))) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }

  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
}

function createMockDocAndWin(url, audioOpts) {
  const doc = {
    hidden: false,
    documentElement: null,
    body: null,
    _listeners: new Map(),
    createElement(tag, opts) { return new MockNode(tag, doc, opts); },
    getElementById(id) { return doc.documentElement ? doc.documentElement.querySelector(`#${id}`) : null; },
    querySelectorAll(sel) { return doc.documentElement ? doc.documentElement.querySelectorAll(sel) : []; },
    querySelector(sel) { return doc.documentElement ? doc.documentElement.querySelector(sel) : null; },
    hasFocus() { return true; },
    addEventListener(type, fn) {
      if (!doc._listeners.has(type)) doc._listeners.set(type, []);
      doc._listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = doc._listeners.get(type);
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    }
  };
  doc.documentElement = new MockNode('html', doc);
  doc.body = new MockNode('body', doc);
  doc.documentElement.appendChild(doc.body);

  const createdContexts = [];
  const opts = audioOpts || {};
  class MockAudioContext {
    constructor() {
      if (opts.throwOnConstruct) throw new Error('AudioContext blocked');
      this.state = opts.initialState || 'running';
      this.currentTime = 0;
      this.destination = { kind: 'destination' };
      this.oscillators = [];
      this.gains = [];
      this.closedCount = 0;
      this.resumeCount = 0;
      createdContexts.push(this);
    }
    createOscillator() {
      const osc = {
        type: '',
        frequency: {
          value: 440,
          setValueAtTime(v) { this.value = v; }
        },
        connectedTo: null,
        started: false,
        stopped: false,
        disconnected: false,
        connect(dest) { this.connectedTo = dest; },
        start() { this.started = true; },
        stop() { this.stopped = true; },
        disconnect() { this.disconnected = true; }
      };
      this.oscillators.push(osc);
      return osc;
    }
    createGain() {
      const gain = {
        gain: {
          value: 1,
          values: [],
          setValueAtTime(v) { this.value = v; this.values.push(v); },
          linearRampToValueAtTime(v) { this.value = v; this.values.push(v); }
        },
        connectedTo: null,
        disconnected: false,
        connect(dest) { this.connectedTo = dest; },
        disconnect() { this.disconnected = true; }
      };
      this.gains.push(gain);
      return gain;
    }
    resume() {
      this.resumeCount += 1;
      if (opts.resumeBehavior === 'stay_suspended') {
        return Promise.resolve();
      }
      if (opts.resumeBehavior === 'reject') {
        return Promise.reject(new Error('Autoplay blocked'));
      }
      if (opts.resumeBehavior === 'sync_running') {
        this.state = 'running';
        return Promise.resolve();
      }
      this.state = 'running';
      return Promise.resolve();
    }
    close() {
      this.closedCount += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  const win = {
    location: { href: url || `${GEMINI_ORIGIN}/app/test-v40` },
    innerWidth: 1440,
    innerHeight: 900,
    getComputedStyle: (el) => Object.assign({ display: 'block', visibility: 'visible', opacity: '1', pointerEvents: 'auto' }, el.style || {}),
    addEventListener() {},
    removeEventListener() {}
  };
  if (!opts.noAudioContext) {
    win.AudioContext = MockAudioContext;
  }

  return { doc, win, createdContexts };
}

function runTests(test) {
  test('v4.1 defaults & 4-locale i18n: silentAudioKeepalive/onboardingCompleted defaults, anti-bot keywords & zero defensive virus copy', () => {
    assert.strictEqual(D.DEFAULT_SETTINGS.silentAudioKeepalive, false, 'silentAudioKeepalive must default to false (opt-in)');
    assert.strictEqual(D.DEFAULT_SETTINGS.onboardingCompleted, false, 'onboardingCompleted must default to false for first-run guide');
    assert.ok(D.CHAT_OVERRIDE_KEYS.includes('silentAudioKeepalive'), 'silentAudioKeepalive must be per-chat overridable');
    assert.ok(D.CHAT_STRING_OVERRIDE_KEYS.includes('preferredModel'), 'preferredModel must be per-chat overridable');
    assert.ok(D.CHAT_STRING_OVERRIDE_KEYS.includes('preferredThinkingLevel'), 'preferredThinkingLevel must be per-chat overridable');
    assert.strictEqual(D.GITHUB_REPO_URL, 'https://github.com/ngiken/KenEasy-Gemini-MCP-Auto-Helper');
    assert.ok(Array.isArray(D.ANTI_BOT_KEYWORDS) && D.ANTI_BOT_KEYWORDS.includes('流量有異常情況'));

    const badMerged = D.mergeSettings({ silentAudioKeepalive: 'yes', onboardingCompleted: 123 });
    assert.strictEqual(badMerged.silentAudioKeepalive, false);
    assert.strictEqual(badMerged.onboardingCompleted, false);

    const goodMerged = D.mergeSettings({ silentAudioKeepalive: true, onboardingCompleted: true });
    assert.strictEqual(goodMerged.silentAudioKeepalive, true);
    assert.strictEqual(goodMerged.onboardingCompleted, true);

    const requiredKeys = [
      'hudRowSilentAudio',
      'lblSilentAudioKeepalive',
      'silentAudioWhyBtn',
      'silentAudioWhyBtnShort',
      'silentAudioWhyTitle',
      'silentAudioWhyLead',
      'silentAudioWhyBody1',
      'silentAudioWhyBody2',
      'guideBtnLabel',
      'guideHeaderTitle',
      'guideStepIndicator',
      'guideSkipBtn',
      'guideNextBtn',
      'guideDoneBtn',
      'guideStep1Title',
      'guideStep2Title',
      'guideStep3Title',
      'guideStep4Title',
      'guideSkipAudioBannerTitle',
      'guideSkipAudioBannerBody',
      'guideSkipAudioEnableBtn',
      'guideSkipAudioAlreadyOnBtn',
      'guideSkipAudioDismissBtn',
      'githubBtnLabel',
      'githubBtnShort',
      'githubBtnTitle',
      'breakerReasonAntiBot',
      'hudStatusHumanPacingWait',
      'logAntiBotTripped'
    ];
    for (const lang of D.SUPPORTED_LANGUAGES) {
      for (const k of requiredKeys) {
        const txt = D.t(lang, k, { step: 1, total: 4, secs: '2.1', kw: 'unusual traffic' });
        assert.ok(typeof txt === 'string' && txt.length > 0 && txt !== k, `Missing i18n key ${k} in ${lang}`);
        assert.ok(
          !/病毒|virus|ウイルス/i.test(txt),
          `Copy ${lang}.${k} must NOT contain defensive "not a virus" wording: ${txt}`
        );
      }
    }
  });

  test('v4.0 SilentAudioKeepalive: 18Hz ultra-low inaudible gain, clean stop/close, autoplay gesture recovery & resilience', () => {
    // 1. Normal activation -> 18Hz sine, gain 0.0008, clean deactivate zeroes gain & closes ctx
    {
      const { win, createdContexts } = createMockDocAndWin();
      const states = [];
      const keepalive = new SilentAudioKeepalive(win, (s) => states.push(s));

      assert.strictEqual(keepalive.sync(true), 'active');
      assert.strictEqual(createdContexts.length, 1);
      const ctx = createdContexts[0];
      assert.strictEqual(ctx.oscillators.length, 1);
      assert.strictEqual(ctx.oscillators[0].type, 'sine');
      assert.strictEqual(ctx.oscillators[0].frequency.value, 18, 'Frequency must be sub-audible 18Hz');
      assert.strictEqual(ctx.oscillators[0].started, true);
      assert.strictEqual(ctx.gains[0].gain.value, 0.0008, 'Gain must be ultra-low inaudible 0.0008');

      assert.strictEqual(keepalive.sync(false), 'off');
      assert.strictEqual(ctx.gains[0].gain.value, 0, 'Deactivate must zero gain');
      assert.strictEqual(ctx.oscillators[0].stopped, true);
      assert.strictEqual(ctx.oscillators[0].disconnected, true);
      assert.strictEqual(ctx.gains[0].disconnected, true);
      assert.strictEqual(ctx.closedCount, 1);
      assert.deepStrictEqual(states, ['active', 'off']);
    }

    // 2. Autoplay suspended -> waiting_gesture -> recovers to active on onUserGesture()
    {
      const audioOpts = { initialState: 'suspended', resumeBehavior: 'stay_suspended' };
      const { win } = createMockDocAndWin(null, audioOpts);
      const keepalive = new SilentAudioKeepalive(win);
      assert.strictEqual(keepalive.sync(true), 'waiting_gesture');
      assert.strictEqual(keepalive.state, 'waiting_gesture');

      audioOpts.resumeBehavior = 'sync_running';
      assert.strictEqual(keepalive.onUserGesture(), 'active');
      assert.strictEqual(keepalive.state, 'active');
      keepalive.destroy();
      assert.strictEqual(keepalive.state, 'off');
    }

    // 3. Missing or throwing AudioContext degrades cleanly to unsupported without throwing
    {
      const { win: noAudioWin } = createMockDocAndWin(null, { noAudioContext: true });
      const k1 = new SilentAudioKeepalive(noAudioWin);
      assert.strictEqual(k1.sync(true), 'unsupported');
      assert.strictEqual(k1.sync(false), 'off');

      const { win: throwingWin } = createMockDocAndWin(null, { throwOnConstruct: true });
      const k2 = new SilentAudioKeepalive(throwingWin);
      assert.strictEqual(k2.sync(true), 'unsupported');
      assert.strictEqual(k2.sync(false), 'off');
    }

    // 4. Rapid 20x toggle stress leaves zero active contexts
    {
      const { win, createdContexts } = createMockDocAndWin();
      const k = new SilentAudioKeepalive(win);
      for (let i = 0; i < 20; i++) {
        k.sync(true);
        k.sync(false);
      }
      assert.strictEqual(k.state, 'off');
      assert.ok(createdContexts.every((c) => c.closedCount === 1 && c.state === 'closed'));
    }
  });

  test('v4.0 GmahEngine lifecycle: audio auto-stops on disable, bg off, circuit breaker & non-chat page, and resumes on recovery', () => {
    const { doc, win, createdContexts } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/chat-audio-1`);
    const engine = new GmahEngine({
      doc,
      win,
      settings: {
        enabled: true,
        backgroundMode: true,
        silentAudioKeepalive: true
      }
    });

    engine.scanOnce();
    assert.strictEqual(engine.silentAudioState, 'active');
    assert.strictEqual(engine.getState().silentAudioState, 'active');

    engine.updateSettings({ enabled: false }, false);
    assert.strictEqual(engine.silentAudioState, 'off');
    assert.strictEqual(createdContexts[createdContexts.length - 1].state, 'closed');

    engine.updateSettings({ enabled: true }, false);
    assert.strictEqual(engine.silentAudioState, 'active');

    engine.updateSettings({ backgroundMode: false }, false);
    assert.strictEqual(engine.silentAudioState, 'off');
    engine.updateSettings({ backgroundMode: true }, false);
    assert.strictEqual(engine.silentAudioState, 'active');

    engine.emergencyStop();
    assert.strictEqual(engine.silentAudioState, 'off');
    engine.clearBreaker();
    assert.strictEqual(engine.silentAudioState, 'active');

    win.location.href = `${GEMINI_ORIGIN}/settings`;
    engine.scanOnce();
    assert.strictEqual(engine.silentAudioState, 'off');

    win.location.href = `${GEMINI_ORIGIN}/app/chat-audio-2`;
    engine.scanOnce();
    assert.strictEqual(engine.silentAudioState, 'active');

    engine.updateSettings({ silentAudioKeepalive: false }, false);
    assert.strictEqual(engine.silentAudioState, 'off');
    engine.scanOnce();
    assert.strictEqual(engine.silentAudioState, 'off');
  });

  test('v4.0 HUD: 4-step Quick Guide completes in <=5 clicks, Skip ALWAYS promotes Silent Audio, and "?" explains why audio plays', () => {
    const { doc, win } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/hud-guide-test`);
    const prevDoc = global.document;
    const prevWin = global.window;
    global.document = doc;
    global.window = win;

    try {
      const engine = new GmahEngine({
        doc,
        win,
        settings: {
          enabled: true,
          backgroundMode: true,
          silentAudioKeepalive: false,
          onboardingCompleted: false
        }
      });

      let completedCalls = 0;
      let skippedCalls = 0;
      let audioToggleCalls = 0;

      const hud = createHud({
        onCompleteOnboarding: () => {
          completedCalls += 1;
          engine.updateSettings({ onboardingCompleted: true }, false);
        },
        onSkipOnboarding: () => {
          skippedCalls += 1;
          engine.updateSettings({ onboardingCompleted: true }, false);
        },
        onToggleSilentAudio: (explicitVal) => {
          audioToggleCalls += 1;
          const nextVal = typeof explicitVal === 'boolean' ? explicitVal : !engine.globalSettings.silentAudioKeepalive;
          engine.updateSettings({ silentAudioKeepalive: nextVal }, false);
          hud.update(engine.getState());
        }
      });

      const rootEl = hud.mount();
      hud.update(engine.getState());

      // 1. Test "?" Why Audio button opens concise non-defensive explainer card
      const whyBtn = rootEl.querySelector('.gmah-audio-why-btn');
      assert.ok(whyBtn, 'HUD must render "?" Why Audio button');
      whyBtn.click();
      assert.strictEqual(hud.getActivePanel(), 'audio_why');
      const whyCard = rootEl.querySelector('.gmah-audio-why-card');
      assert.ok(whyCard, 'Clicking "?" must open .gmah-audio-why-card');
      assert.ok(!/病毒|virus|ウイルス/i.test(whyCard.textContent), 'Explainer must not contain defensive virus wording');
      assert.ok(whyCard.textContent.includes('无声') && whyCard.textContent.includes('冻结'));

      // 2. Test 4-step Quick Guide completes in exactly 4 clicks (<= 5 clicks!)
      const guideBtn = rootEl.querySelector('.gmah-guide-btn');
      assert.ok(guideBtn, 'HUD header must have 📖 guide button');
      guideBtn.click();
      assert.strictEqual(hud.getActivePanel(), 'guide');
      assert.strictEqual(hud.getGuideStep(), 0);

      let clicksToFinish = 0;
      while (hud.getActivePanel() === 'guide' && clicksToFinish < 10) {
        if (hud.getGuideStep() === 2) {
          const step3Text = rootEl.querySelector('.gmah-guide-card').textContent;
          assert.ok(step3Text.includes('静音防休眠') && !/病毒/.test(step3Text));
        }
        const nextBtn = rootEl.querySelector('.gmah-guide-next-btn');
        assert.ok(nextBtn, `Step ${hud.getGuideStep() + 1} must have Next/Done button`);
        nextBtn.click();
        clicksToFinish += 1;
      }
      assert.strictEqual(clicksToFinish, 4, '4-step onboarding must complete in exactly 4 clicks (<= 5)');
      assert.strictEqual(hud.getActivePanel(), null, 'Guide must close cleanly after finishing');
      assert.strictEqual(completedCalls, 1);
      assert.strictEqual(engine.globalSettings.onboardingCompleted, true);

      // 3. Test Skip button -> ALWAYS shows special Silent Audio Keepalive recommendation card!
      hud.openGuide(0);
      assert.strictEqual(hud.getActivePanel(), 'guide');
      const skipBtn = rootEl.querySelector('.gmah-guide-skip-btn');
      assert.ok(skipBtn, 'Guide must have Skip button alongside steps');
      skipBtn.click();
      assert.strictEqual(skippedCalls, 1);
      assert.strictEqual(hud.getActivePanel(), 'skip_audio', 'Clicking Skip MUST transition to skip_audio spotlight card');

      const skipCard = rootEl.querySelector('.gmah-skip-audio-card');
      assert.ok(skipCard, 'Skip spotlight card must be mounted');
      assert.ok(
        skipCard.textContent.includes('静音防休眠') && !/病毒/.test(skipCard.textContent),
        'Skip spotlight card must promote Silent Audio cleanly without defensive wording'
      );

      // Clicking "开启静音防休眠" inside Skip card enables silent audio & closes panel
      const skipEnableBtn = rootEl.querySelector('.gmah-skip-enable-audio-btn');
      assert.ok(skipEnableBtn);
      skipEnableBtn.click();
      assert.strictEqual(audioToggleCalls, 1);
      assert.strictEqual(engine.settings.silentAudioKeepalive, true);
      assert.strictEqual(engine.silentAudioState, 'active');
      assert.strictEqual(hud.getActivePanel(), null);

      // If audio is ALREADY ON and user opens guide & clicks Skip, primary button confirms & closes without turning audio OFF!
      hud.openGuide(2);
      rootEl.querySelector('.gmah-guide-skip-btn').click();
      assert.strictEqual(hud.getActivePanel(), 'skip_audio');
      const alreadyOnBtn = rootEl.querySelector('.gmah-skip-enable-audio-btn');
      assert.strictEqual(alreadyOnBtn.textContent, D.t('zh-CN', 'guideSkipAudioAlreadyOnBtn'));
      alreadyOnBtn.click();
      assert.strictEqual(audioToggleCalls, 1, 'Must NOT accidentally turn off Silent Audio when already enabled');
      assert.strictEqual(engine.settings.silentAudioKeepalive, true);
      assert.strictEqual(hud.getActivePanel(), null);

      // HUD Silent Audio pill reflects active state & turns "已暂停" when master switch disabled
      const rows = rootEl.querySelectorAll('.gmah-row');
      const audioRow = rows[4];
      const audioPill = audioRow.querySelectorAll('.gmah-pill')[1];
      assert.strictEqual(audioPill.textContent, D.t('zh-CN', 'silentAudioStateActive'));

      engine.updateSettings({ enabled: false }, false);
      hud.update(engine.getState());
      assert.strictEqual(audioPill.textContent, D.t('zh-CN', 'statePaused'), 'Paused master switch must show Paused on Silent Audio pill');

      hud.unmount();
    } finally {
      global.document = prevDoc;
      global.window = prevWin;
    }
  });

  test('v4.0 Popup: first-run 4-step guide, Skip -> Silent Audio spotlight, "?" explainer toggle & btnDefaults preserves onboarding', () => {
    const { doc } = createMockDocAndWin();
    const ids = [
      'enabled', 'autoAllow', 'preferAlwaysAllow', 'fallbackSingleAllow',
      'autoContinue', 'autoTypeContinueWhenNoChip', 'autoErrorRecoverEnabled', 'autoBranchOnRepeatedError',
      'backgroundMode', 'preventTabDiscard', 'silentAudioKeepalive', 'showHud',
      'stopOnCompletionCues', 'stopOnStagnantOutput', 'stopOnQuotaOrError', 'humanPacingEnabled',
      'stallAlertEnabled', 'stallAutoRecoverEnabled', 'modelLockEnabled', 'stopOnModelUnavailable',
      'language', 'btnToggleTheme', 'btnOpenGuide', 'popupGuideCard',
      'btnSilentAudioWhyPopup', 'silentAudioWhyCard', 'btnDefaults', 'btnSave', 'toast'
    ];
    for (const id of ids) {
      const tag = id === 'language' ? 'select' : id.startsWith('btn') ? 'button' : id.includes('Card') || id === 'toast' ? 'div' : 'input';
      const node = doc.createElement(tag, { id });
      if (id === 'silentAudioWhyCard' || id === 'popupGuideCard') node.style.display = 'none';
      doc.body.appendChild(node);
    }

    const storageData = {
      [D.STORAGE_KEY]: D.mergeSettings({ onboardingCompleted: false, silentAudioKeepalive: false, backgroundMode: false })
    };
    const mockChrome = {
      runtime: { lastError: null, sendMessage: (_m, cb) => { if (cb) cb({ ok: true }); } },
      storage: {
        local: {
          get: (_keys, cb) => cb(Object.assign({}, storageData)),
          set: (obj, cb) => { Object.assign(storageData, obj); if (cb) cb(); }
        }
      },
      tabs: { query: (_q, cb) => cb([]) }
    };

    const popup = createPopupController(doc, mockChrome);
    popup.init();

    // 1. First run auto-opens popupGuideCard in 4-step guide mode
    const guideCard = doc.getElementById('popupGuideCard');
    assert.strictEqual(guideCard.style.display, 'flex', 'Popup must auto-display 4-step guide on first run');
    assert.ok(guideCard.textContent.includes('第 1 / 4 步'));

    // 2. Clicking Skip saves onboardingCompleted=true silently and shows Silent Audio spotlight!
    const skipBtn = guideCard.querySelectorAll('button')[0];
    assert.ok(skipBtn && skipBtn.textContent.includes('Skip'));
    skipBtn.click();
    assert.strictEqual(storageData[D.STORAGE_KEY].onboardingCompleted, true);
    assert.strictEqual(doc.getElementById('toast').textContent, '', 'Skip save must be silent (no unrelated toast)');
    assert.ok(guideCard.className.includes('skip-spotlight'), 'Skip must switch popup guide card to Silent Audio spotlight');
    assert.ok(guideCard.textContent.includes('静音防休眠'));

    // 3. Clicking Enable inside Skip spotlight enables both silentAudioKeepalive & backgroundMode
    const enableBtn = guideCard.querySelectorAll('button')[0];
    enableBtn.click();
    assert.strictEqual(storageData[D.STORAGE_KEY].silentAudioKeepalive, true);
    assert.strictEqual(storageData[D.STORAGE_KEY].backgroundMode, true);
    assert.strictEqual(guideCard.style.display, 'none');

    // 4. Clicking "?" toggles silentAudioWhyCard visibility
    const whyCard = doc.getElementById('silentAudioWhyCard');
    const whyBtn = doc.getElementById('btnSilentAudioWhyPopup');
    assert.strictEqual(whyCard.style.display, 'none');
    whyBtn.click();
    assert.strictEqual(whyCard.style.display, 'flex');
    whyBtn.click();
    assert.strictEqual(whyCard.style.display, 'none');

    // 5. Clicking btnDefaults preserves onboardingCompleted=true
    doc.getElementById('btnDefaults').click();
    assert.strictEqual(storageData[D.STORAGE_KEY].onboardingCompleted, true, 'Restoring defaults must not reset onboardingCompleted');
    assert.strictEqual(storageData[D.STORAGE_KEY].silentAudioKeepalive, false);
  });

  test('v4.1 SilentAudioKeepalive: onstatechange sync & async resume() opGen lock prevents stale state pollution', () => {
    const { win, createdContexts } = createMockDocAndWin();
    let resolveResume = null;
    const OrigCtx = win.AudioContext;
    win.AudioContext = class extends OrigCtx {
      constructor() {
        super();
        this.state = 'suspended';
      }
      resume() {
        this.resumeCount += 1;
        return new Promise((res) => {
          resolveResume = () => {
            this.state = 'running';
            res();
          };
        });
      }
    };

    const states = [];
    const k = new SilentAudioKeepalive(win, (s) => states.push(s));
    assert.strictEqual(k.sync(true), 'waiting_gesture');
    const ctx1 = createdContexts[0];
    assert.strictEqual(typeof ctx1.onstatechange, 'function', 'Must attach ctx.onstatechange listener');

    // External browser transition to running -> updates to active; external suspend -> waiting_gesture
    ctx1.state = 'running';
    ctx1.onstatechange();
    assert.strictEqual(k.state, 'active');
    ctx1.state = 'suspended';
    ctx1.onstatechange();
    assert.strictEqual(k.state, 'waiting_gesture');

    // Deactivate BEFORE pending resume() resolves -> stale Promise callback MUST be ignored via opGen lock!
    assert.strictEqual(k.sync(false), 'off');
    assert.strictEqual(ctx1.onstatechange, null, 'cleanupNodes must detach onstatechange');
    assert.ok(typeof resolveResume === 'function');
    resolveResume();
    assert.strictEqual(k.state, 'off', 'Stale resume resolution must NOT flip deactivated keepalive back to active');
  });

  test('v4.1 Per-Chat Isolation (Silent Audio, Model/Thinking Level, Continue) & GitHub Buttons in HUD + Popup', () => {
    const { doc, win } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/chatAlpha`);
    const prevDoc = global.document;
    const prevWin = global.window;
    global.document = doc;
    global.window = win;

    try {
      const engine = new GmahEngine({
        doc,
        win,
        settings: {
          enabled: true,
          backgroundMode: true,
          autoContinue: true,
          silentAudioKeepalive: false,
          preferredModel: '4 Neon',
          preferredThinkingLevel: 'Medium',
          onboardingCompleted: true
        }
      });

      let githubOpenCount = 0;
      const hud = createHud({
        onOpenGitHub: () => { githubOpenCount += 1; },
        onToggleSilentAudio: (explicitVal, scope) => {
          const isChat = scope !== 'global';
          const base = isChat ? engine.settings.silentAudioKeepalive : engine.globalSettings.silentAudioKeepalive;
          const next = typeof explicitVal === 'boolean' ? explicitVal : !base;
          if (isChat) engine.updateChatOverride({ silentAudioKeepalive: next }, false);
          else engine.updateSettings({ silentAudioKeepalive: next }, false);
          hud.update(engine.getState());
        },
        onSetPreferredModel: (model, scope) => {
          if (scope !== 'global') engine.updateChatOverride({ preferredModel: model }, false);
          else engine.updateSettings({ preferredModel: model }, false);
          hud.update(engine.getState());
        },
        onSetPreferredThinkingLevel: (lvl, scope) => {
          if (scope !== 'global') engine.updateChatOverride({ preferredThinkingLevel: lvl }, false);
          else engine.updateSettings({ preferredThinkingLevel: lvl }, false);
          hud.update(engine.getState());
        }
      });

      const rootEl = hud.mount();
      hud.update(engine.getState());

      // 1. HUD GitHub button exists & invokes onOpenGitHub
      const ghBtn = rootEl.querySelector('.gmah-github-btn');
      assert.ok(ghBtn, 'HUD header must have GitHub button');
      ghBtn.click();
      assert.strictEqual(githubOpenCount, 1);

      // 2. Toggle Silent Audio & pick 4 Carbon + High under 'chat' scope -> ONLY chatAlpha changes!
      assert.strictEqual(hud.getScope(), 'chat');
      const rows = rootEl.querySelectorAll('.gmah-row');
      const audioRow = rows[4];
      const audioPill = audioRow.querySelectorAll('.gmah-pill')[1];
      audioPill.click();
      assert.strictEqual(engine.settings.silentAudioKeepalive, true);
      assert.strictEqual(engine.globalSettings.silentAudioKeepalive, false, 'Chat-scope Silent Audio must NOT mutate global default');
      assert.ok(audioRow.className.includes('gmah-row-custom'), 'Overridden Silent Audio row must show custom indicator');

      hud.setActivePanel('model');
      const carbonChip = rootEl.querySelectorAll('.gmah-model-chip').find((c) => c.textContent === '4 Carbon');
      assert.ok(carbonChip);
      carbonChip.click();
      const highChip = rootEl.querySelectorAll('.gmah-thinking-chip').find((c) => c.textContent === 'High');
      assert.ok(highChip);
      highChip.click();
      assert.strictEqual(engine.settings.preferredModel, '4 Carbon');
      assert.strictEqual(engine.settings.preferredThinkingLevel, 'High');
      assert.strictEqual(engine.globalSettings.preferredModel, '4 Neon', 'Chat-scope model must NOT mutate global default');
      assert.strictEqual(engine.globalSettings.preferredThinkingLevel, 'Medium');

      // 3. Switch to chatBeta -> strictly follows global defaults (audio OFF, 4 Neon · Medium)
      win.location.href = `${GEMINI_ORIGIN}/app/chatBeta`;
      engine.onConversationChange(win.location.href);
      hud.update(engine.getState());
      assert.strictEqual(engine.settings.silentAudioKeepalive, false, 'chatBeta must NOT inherit chatAlpha Silent Audio');
      assert.strictEqual(engine.silentAudioState, 'off');
      assert.strictEqual(engine.settings.preferredModel, '4 Neon');
      assert.strictEqual(engine.settings.preferredThinkingLevel, 'Medium');

      // 4. Switch back to chatAlpha -> restores chatAlpha's isolated Silent Audio & 4 Carbon · High
      win.location.href = `${GEMINI_ORIGIN}/app/chatAlpha`;
      engine.onConversationChange(win.location.href);
      hud.update(engine.getState());
      assert.strictEqual(engine.settings.silentAudioKeepalive, true);
      assert.strictEqual(engine.silentAudioState, 'active');
      assert.strictEqual(engine.settings.preferredModel, '4 Carbon');
      assert.strictEqual(engine.settings.preferredThinkingLevel, 'High');

      // 5. Switch HUD to 'global' scope -> displays global OFF while chatAlpha stays ON
      hud.setScope('global');
      assert.strictEqual(audioPill.textContent, D.t('zh-CN', 'silentAudioStateOff'));

      hud.unmount();
    } finally {
      global.document = prevDoc;
      global.window = prevWin;
    }

    // 6. Popup GitHub button + per-chat chatSilentAudioKeepalive + skip_audio already-on confirmation
    const pEnv = createMockDocAndWin();
    const pDoc = pEnv.doc;
    const pIds = [
      'enabled', 'autoAllow', 'autoContinue', 'backgroundMode', 'silentAudioKeepalive',
      'showHud', 'language', 'btnToggleTheme', 'btnOpenGuide', 'btnOpenGitHub', 'popupGuideCard',
      'btnSilentAudioWhyPopup', 'silentAudioWhyCard', 'btnDefaults', 'btnSave', 'toast',
      'chatControlCard', 'chatLabel', 'chatOverrideBadge', 'btnResetChatOverride', 'btnChatEmergency'
    ];
    for (const id of pIds) {
      const tag = id === 'language' ? 'select' : id.startsWith('btn') ? 'button' : id.includes('Card') || id === 'toast' ? 'div' : 'input';
      const n = pDoc.createElement(tag, { id });
      if (id === 'silentAudioWhyCard' || id === 'popupGuideCard') n.style.display = 'none';
      pDoc.body.appendChild(n);
    }
    const chatAudioWrap = pDoc.createElement('label', { className: 'chat-toggle-item' });
    const chatAudioInp = pDoc.createElement('input', { id: 'chatSilentAudioKeepalive' });
    chatAudioWrap.appendChild(chatAudioInp);
    pDoc.body.appendChild(chatAudioWrap);

    const openedTabs = [];
    const sentMsgs = [];
    const store = {
      [D.STORAGE_KEY]: D.mergeSettings({ onboardingCompleted: true, silentAudioKeepalive: true, backgroundMode: true })
    };
    const mockChrome = {
      runtime: { lastError: null, sendMessage: (_m, cb) => { if (cb) cb({ ok: true }); } },
      storage: {
        local: {
          get: (_k, cb) => cb(Object.assign({}, store)),
          set: (o, cb) => { Object.assign(store, o); if (cb) cb(); }
        }
      },
      tabs: {
        create: (opts) => openedTabs.push(opts),
        query: (_q, cb) => cb([{ id: 7, active: true, highlighted: true, windowId: 1 }]),
        sendMessage: (tabId, msg, cb) => {
          sentMsgs.push({ tabId, msg });
          if (cb) {
            cb({
              ok: true,
              state: {
                conversationKey: 'chat:tab7',
                isNonChatPage: false,
                settings: D.mergeSettings({ silentAudioKeepalive: false }),
                globalSettings: store[D.STORAGE_KEY],
                chatOverride: { silentAudioKeepalive: false },
                hasChatOverride: true,
                circuitBreaker: { tripped: false }
              }
            });
          }
        }
      }
    };

    const popup = createPopupController(pDoc, mockChrome);
    popup.init();

    // Clicking Popup GitHub button opens repo URL in new tab
    pDoc.getElementById('btnOpenGitHub').click();
    assert.strictEqual(openedTabs.length, 1);
    assert.strictEqual(openedTabs[0].url, D.GITHUB_REPO_URL);

    // Toggling chatSilentAudioKeepalive sends per-chat override to active tab only
    sentMsgs.length = 0;
    chatAudioInp.checked = true;
    chatAudioInp.dispatchEvent({ type: 'change' });
    assert.strictEqual(sentMsgs.length, 1);
    assert.strictEqual(sentMsgs[0].msg.type, 'GMAH_UPDATE_CHAT_OVERRIDE');
    assert.deepStrictEqual(sentMsgs[0].msg.override, { silentAudioKeepalive: true });

    // Opening Guide when silentAudioKeepalive is already ON and clicking Skip shows confirm button (does NOT turn audio off!)
    pDoc.getElementById('btnOpenGuide').click();
    const gCard = pDoc.getElementById('popupGuideCard');
    gCard.querySelectorAll('button')[0].click(); // Skip
    const alreadyOnBtn = gCard.querySelectorAll('button')[0];
    assert.strictEqual(alreadyOnBtn.textContent, D.t('zh-CN', 'guideSkipAudioAlreadyOnBtn'));
    alreadyOnBtn.click();
    assert.strictEqual(store[D.STORAGE_KEY].silentAudioKeepalive, true, 'Confirming skip spotlight must keep silentAudioKeepalive ON');
    assert.strictEqual(gCard.style.display, 'none');
  });

  test('v4.1 Anti-Bot Pacing & Protection: pre-click human delay + hover, exponential error backoff & instant unusual-traffic breaker', () => {
    // 1. Pre-click human delay + mid-wait hover for Allow & Continue when humanPreClickDelay=true
    {
      const { doc, win } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/human-pace-1`);
      let now = 500000;
      const hoverEvents = [];
      win.PointerEvent = class { constructor(type, opts) { this.type = type; Object.assign(this, opts); } };
      win.MouseEvent = class { constructor(type, opts) { this.type = type; Object.assign(this, opts); } };

      const allowBtn = doc.createElement('button', { text: '始终允许', rect: { left: 200, top: 300, width: 120, height: 36 } });
      allowBtn.clickCount = 0;
      const origClick = allowBtn.click.bind(allowBtn);
      allowBtn.click = () => { allowBtn.clickCount += 1; origClick(); };
      for (const t of ['pointerover', 'pointermove', 'mouseover', 'mousemove', 'pointerdown', 'pointerup']) {
        allowBtn.addEventListener(t, (e) => hoverEvents.push({ type: e.type, x: e.clientX, y: e.clientY }));
      }
      doc.body.appendChild(allowBtn);

      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        randomFn: () => 0.5,
        humanPreClickDelay: true,
        settings: { enabled: true, autoAllow: true, autoContinue: true, humanPacingEnabled: true }
      });

      // t=0: Must NOT click immediately! Enters human_pacing wait.
      const r0 = engine.scanOnce();
      assert.strictEqual(r0.action, 'wait');
      assert.strictEqual(r0.reason, 'human_pacing');
      assert.strictEqual(allowBtn.clickCount, 0, 'Must NOT 0ms-click Allow when humanPacingEnabled is ON');

      // Mid-wait: dispatches human hover events before clicking
      now += r0.retryInMs + 50;
      const rHover = engine.scanOnce();
      assert.strictEqual(rHover.action, 'wait');
      assert.strictEqual(rHover.reason, 'human_pacing');
      assert.ok(hoverEvents.some((e) => e.type === 'pointerover') && hoverEvents.some((e) => e.type === 'mouseover'), 'Must hover button mid-wait');
      assert.strictEqual(allowBtn.clickCount, 0);

      // After reaction delay finishes: clicks cleanly with approach move + pointerdown/up
      now += rHover.retryInMs + 50;
      const rClick = engine.scanOnce();
      assert.strictEqual(rClick.action, 'clicked_allow');
      assert.strictEqual(allowBtn.clickCount, 1);
      allowBtn.remove();

      // Now test Continue with a long response -> waits human reading+reaction delay & updates HUD status
      const turn = doc.createElement('model-response', { text: '这是一个较长的阶段性回答。'.repeat(40) });
      const contBtn = doc.createElement('button', { text: '继续', rect: { left: 200, top: 420, width: 100, height: 32 } });
      contBtn.clickCount = 0;
      const origContClick = contBtn.click.bind(contBtn);
      contBtn.click = () => { contBtn.clickCount += 1; origContClick(); };
      turn.appendChild(contBtn);
      doc.body.appendChild(turn);

      const c0 = engine.scanOnce();
      assert.strictEqual(c0.action, 'wait');
      assert.strictEqual(c0.reason, 'human_pacing');
      assert.strictEqual(c0.kind, 'continue');
      assert.ok(engine.lastStatusText.includes('拟人防风控等待'), 'HUD must show human pacing status');
      assert.strictEqual(contBtn.clickCount, 0);

      // Advance past full reading + reaction delay -> clicks Continue
      now += 6500;
      const c1 = engine.scanOnce();
      assert.strictEqual(c1.action, 'clicked_continue');
      assert.strictEqual(contBtn.clickCount, 1);
    }

    // 2. Google unusual traffic / anti-bot challenge IMMEDIATELY trips anti_bot breaker BEFORE any click & stops Silent Audio!
    {
      const { doc, win } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/anti-bot-check`);
      const alertBanner = doc.createElement('div', {
        attrs: { role: 'alert' },
        text: '我們的系統偵測到您的電腦網路送出的流量有異常情況。請稍後重新傳送要求。為什麼會發生這種情況？'
      });
      const allowBtn = doc.createElement('button', { text: '始终允许' });
      allowBtn.clickCount = 0;
      allowBtn.click = () => { allowBtn.clickCount += 1; };
      doc.body.appendChild(alertBanner);
      doc.body.appendChild(allowBtn);

      let breakerNotified = null;
      const engine = new GmahEngine({
        doc,
        win,
        settings: { enabled: true, backgroundMode: true, silentAudioKeepalive: true, autoAllow: true },
        onBreakerTrip: (p) => { breakerNotified = p; }
      });

      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'tripped', 'Unusual traffic notice MUST trip breaker immediately');
      assert.strictEqual(res.reason, 'anti_bot');
      assert.strictEqual(allowBtn.clickCount, 0, 'Must NEVER click Allow when anti-bot warning is present');
      assert.strictEqual(engine.silentAudioState, 'off', 'Silent audio must stop on anti_bot trip');
      assert.ok(breakerNotified && breakerNotified.reasonCode === 'anti_bot');

      // Subsequent scan remains strictly blocked until user resets
      const res2 = engine.scanOnce();
      assert.strictEqual(res2.action, 'blocked');
      assert.strictEqual(res2.reason, 'anti_bot');
    }

    // 3. Visible reCAPTCHA iframe ALSO trips anti_bot immediately
    {
      const { doc, win } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/recaptcha-check`);
      const frame = doc.createElement('iframe', { attrs: { src: 'https://www.google.com/recaptcha/api2/anchor' } });
      doc.body.appendChild(frame);
      const engine = new GmahEngine({ doc, win, settings: { enabled: true } });
      const res = engine.scanOnce();
      assert.strictEqual(res.action, 'tripped');
      assert.strictEqual(res.reason, 'anti_bot');
      assert.strictEqual(res.keyword, 'reCAPTCHA');
    }

    // 4. Exponential error backoff grows cooldown on repeated errors in real browser mode
    {
      const { doc, win } = createMockDocAndWin(`${GEMINI_ORIGIN}/app/err-backoff`);
      let now = 800000;
      const engine = new GmahEngine({
        doc,
        win,
        now: () => now,
        randomFn: () => 0.5,
        humanPreClickDelay: true,
        settings: { errorRecoverCooldownMs: 3000, humanPacingEnabled: true }
      });
      engine.consecutiveErrorCount = 1;
      const cd1 = engine.computeEffectiveErrorRecoverCooldownMs(now);
      engine.consecutiveErrorCount = 3;
      const cd3 = engine.computeEffectiveErrorRecoverCooldownMs(now);
      assert.ok(cd3 > cd1 + 2500, `Expected exponential error backoff (cd3=${cd3} > cd1=${cd1} + 2500)`);
    }
  });
}

module.exports = { runTests };
