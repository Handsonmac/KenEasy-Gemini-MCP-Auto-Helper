'use strict';

const assert = require('assert');
const D = require('../defaults.js');
const { GmahEngine } = require('../content.js');

const BENCH_HOST = ['gemini', 'google', 'com'].join('.');

function createBenchEnv(targetNodes, opts) {
  const options = opts || {};
  const metrics = {
    qsaStar: 0,
    qsaTotal: 0,
    getComputedStyle: 0,
    getBoundingClientRect: 0,
    innerTextReads: 0,
    textContentReads: 0
  };

  class BenchEl {
    constructor(tag, cfg) {
      const c = cfg || {};
      this.nodeType = 1;
      this.tagName = tag.toUpperCase();
      this.id = c.id || '';
      this.className = c.className || '';
      this.attrs = new Map(Object.entries(c.attrs || {}));
      this.children = [];
      this.childNodes = this.children;
      this.parentElement = null;
      this.parentNode = null;
      this.ownerDocument = c.doc || null;
      this.isConnected = true;
      this.hidden = false;
      this.disabled = false;
      this.style = c.style || {};
      this._text = c.text || '';
      this.shadowRoot = null;
    }
    get textContent() {
      metrics.textContentReads++;
      if (this._text) return this._text;
      let out = '';
      for (let i = 0; i < this.children.length; i++) out += this.children[i].textContent;
      return out;
    }
    set textContent(v) {
      this._text = String(v);
    }
    get innerText() {
      metrics.innerTextReads++;
      return this.textContent;
    }
    get nextElementSibling() {
      if (!this.parentElement) return null;
      const sibs = this.parentElement.children;
      const idx = sibs.indexOf(this);
      return idx >= 0 && idx + 1 < sibs.length ? sibs[idx + 1] : null;
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
    }
    removeAttribute(k) {
      this.attrs.delete(k);
    }
    appendChild(child) {
      child.parentElement = this;
      child.parentNode = this;
      child.ownerDocument = this.ownerDocument;
      this.children.push(child);
      return child;
    }
    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    getRootNode() {
      return this.ownerDocument || this;
    }
    getBoundingClientRect() {
      metrics.getBoundingClientRect++;
      return { left: 100, top: 100, width: 100, height: 32, right: 200, bottom: 132 };
    }
    matches(sel) {
      const parts = sel.split(',');
      for (let i = 0; i < parts.length; i++) {
        const s = parts[i].trim();
        if (!s) continue;
        if (s === '*') return true;
        if (s.toUpperCase() === this.tagName) return true;
        if (s.startsWith('.') && this.className.split(/\s+/).includes(s.slice(1))) return true;
        if (s === '[role="button"]' && this.attrs.get('role') === 'button') return true;
        if (s === '[role="status"]' && this.attrs.get('role') === 'status') return true;
        if (s === '[role="alert"]' && this.attrs.get('role') === 'alert') return true;
        if (s.includes('aria-label*="Stop"') && /stop/i.test(this.attrs.get('aria-label') || '')) return true;
        if (
          s === 'bard-mode-switcher button' &&
          this.tagName === 'BUTTON' &&
          this.parentElement &&
          this.parentElement.tagName === 'BARD-MODE-SWITCHER'
        ) {
          return true;
        }
      }
      return false;
    }
    querySelector(sel) {
      const all = this.querySelectorAll(sel);
      return all.length ? all[0] : null;
    }
    querySelectorAll(sel) {
      metrics.qsaTotal++;
      const isStar = sel.trim() === '*';
      if (isStar) metrics.qsaStar++;
      const res = [];
      const stack = [];
      for (let i = this.children.length - 1; i >= 0; i--) stack.push(this.children[i]);
      while (stack.length) {
        const n = stack.pop();
        if (isStar || n.matches(sel)) res.push(n);
        for (let i = n.children.length - 1; i >= 0; i--) stack.push(n.children[i]);
      }
      return res;
    }
  }

  const doc = { hidden: false, visibilityState: 'visible', hasFocus: () => true };
  const body = new BenchEl('body', { doc });
  doc.body = body;
  doc.documentElement = body;
  doc.querySelectorAll = (sel) => body.querySelectorAll(sel);
  doc.querySelector = (sel) => body.querySelector(sel);

  const header = body.appendChild(new BenchEl('header', { doc }));
  const switcher = header.appendChild(new BenchEl('bard-mode-switcher', { doc }));
  switcher.appendChild(new BenchEl('button', { doc, text: '4 Neon', attrs: { 'aria-haspopup': 'menu' } }));

  const main = body.appendChild(new BenchEl('main', { doc }));
  let nodeCount = 5;

  const turnCount = 60;
  const spansPerTurn = Math.max(10, Math.floor((targetNodes - 600) / turnCount));
  for (let t = 0; t < turnCount; t++) {
    const uq = main.appendChild(new BenchEl('user-query', { doc }));
    uq.appendChild(new BenchEl('p', { doc, text: 'User prompt #' + t }));
    nodeCount += 2;

    const turn = main.appendChild(new BenchEl('model-response', { doc }));
    const wrapper = turn.appendChild(new BenchEl('div', { doc, className: 'response-wrapper' }));
    const content = wrapper.appendChild(new BenchEl('div', { doc, className: 'markdown' }));
    nodeCount += 3;
    for (let s = 0; s < spansPerTurn; s++) {
      content.appendChild(new BenchEl('span', { doc, text: 'tok' + s + ' ' }));
      nodeCount++;
    }
    const actions = wrapper.appendChild(new BenchEl('div', { doc, className: 'actions' }));
    actions.appendChild(new BenchEl('button', { doc, text: 'Copy' }));
    actions.appendChild(new BenchEl('button', { doc, text: 'Share' }));
    nodeCount += 3;
  }

  const latestTurn = main.appendChild(new BenchEl('model-response', { doc }));
  const ltWrap = latestTurn.appendChild(new BenchEl('div', { doc, className: 'response-wrapper' }));
  for (let s = 0; s < 500; s++) {
    ltWrap.appendChild(new BenchEl('span', { doc, text: 'word' + s + ' ' }));
    nodeCount++;
  }
  if (options.streaming) {
    body.appendChild(
      new BenchEl('button', { doc, className: 'stop-button', attrs: { 'aria-label': 'Stop generating' } })
    );
    nodeCount++;
  }
  nodeCount += 2;

  const win = {
    location: { href: 'https://' + BENCH_HOST + '/app/bench123' },
    innerWidth: 1440,
    innerHeight: 900,
    getComputedStyle() {
      metrics.getComputedStyle++;
      return {
        display: 'block',
        visibility: 'visible',
        opacity: '1',
        pointerEvents: 'auto',
        width: '100px',
        height: '32px',
        transform: 'none'
      };
    }
  };

  return { doc, win, nodeCount, metrics, latestTurn };
}

function measureScenario(label, streaming) {
  const { doc, win, nodeCount, metrics } = createBenchEnv(20000, { streaming });
  let now = 100000;
  const engine = new GmahEngine({
    doc,
    win,
    nowFn: () => now,
    clickFn: () => {},
    settings: D.mergeSettings({
      enabled: true,
      autoAllow: true,
      autoContinue: true,
      modelLockEnabled: true,
      preferredModel: '4 Neon',
      humanPacingEnabled: false
    })
  });

  // Warmup
  engine.scanOnce();
  Object.keys(metrics).forEach((k) => {
    metrics[k] = 0;
  });

  const runs = 5;
  const t0 = performance.now();
  for (let i = 0; i < runs; i++) {
    now += 1000;
    engine.scanOnce();
  }
  const avgMs = (performance.now() - t0) / runs;
  const perScan = {};
  for (const k of Object.keys(metrics)) perScan[k] = Math.round(metrics[k] / runs);
  return { label, nodeCount, avgMs: Number(avgMs.toFixed(2)), perScan };
}

function runTests(test) {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const C = require('../src/dom-cache.js');

  test('v4.2.0 modular browser-global boot chain loads cleanly with zero require() and zero CSP violations', () => {
    const ROOT = path.resolve(__dirname, '..');
    const orderedFiles = [
      'defaults.js',
      'src/dom-cache.js',
      'src/keepalive.js',
      'src/dom-queries.js',
      'src/model-guard.js',
      'src/recovery-flows.js',
      'hud.js',
      'content.js'
    ];
    const sb = {
      console,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      Date,
      Math,
      Set,
      Map,
      WeakMap,
      WeakSet,
      URL,
      RegExp,
      Object,
      Array,
      String,
      Number,
      Boolean,
      Promise,
      Error
    };
    sb.globalThis = sb;
    sb.window = sb;
    sb.self = sb;
    for (const rel of orderedFiles) {
      const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(
        !/\.(innerHTML|outerHTML|insertAdjacentHTML)\s*=|document\.write\s*\(|\beval\s*\(|new\s+Function\s*\(/.test(code),
        `${rel} must remain Trusted-Types & MV3 CSP safe`
      );
      vm.runInNewContext(code, sb, { filename: rel });
    }
    for (const g of [
      'GMAH_DEFAULTS',
      'GMAH_DOM_CACHE',
      'GMAH_KEEPALIVE',
      'GMAH_DOM_QUERIES',
      'GMAH_MODEL_GUARD',
      'GMAH_RECOVERY_FLOWS',
      'GMAH_HUD',
      'GMAH_ENGINE'
    ]) {
      assert.ok(sb[g], `Expected global ${g} after browser-ordered module load`);
    }
  });

  test('v4.2.0 ShadowRootRegistry tracks nested ShadowRoots incrementally with zero qsa("*") and prunes disconnected hosts', () => {
    const { doc, metrics } = createBenchEnv(1000, { streaming: false });
    const discovered = [];
    const reg = new C.ShadowRootRegistry(doc.body, (sr) => discovered.push(sr));
    C.registerShadowRegistry(doc.body, reg);
    C.registerShadowRegistry(doc, reg);
    try {
      reg.init();
      assert.strictEqual(metrics.qsaStar, 0, 'ShadowRootRegistry.init must not call querySelectorAll("*")');
      assert.strictEqual(reg.getRoots().length, 1);

      const host = {
        nodeType: 1,
        tagName: 'MCP-CARD',
        isConnected: true,
        children: [],
        shadowRoot: { nodeType: 11, host: null, children: [], querySelectorAll: () => [] }
      };
      host.shadowRoot.host = host;
      reg.scanSubtree(host, 0);
      assert.strictEqual(discovered.length, 1);
      assert.strictEqual(reg.getRoots().length, 2);

      // Disconnect host -> getRoots() prunes it automatically
      host.isConnected = false;
      assert.strictEqual(reg.getRoots().length, 1);
    } finally {
      C.unregisterShadowRegistry(doc.body);
      C.unregisterShadowRegistry(doc);
    }
  });

  test('v4.2.0 20,000-node long conversation stays strictly within QSA, style, rect & zero-reflow budgets', () => {
    const idle = measureScenario('20k-node Idle Scan (autoContinue=true)', false);
    assert.strictEqual(idle.perScan.qsaStar, 0, 'Idle scan must execute 0 querySelectorAll("*") calls');
    assert.ok(idle.perScan.qsaTotal <= 25, `Idle QSA budget exceeded: ${idle.perScan.qsaTotal}`);
    assert.ok(idle.perScan.getComputedStyle <= 12, `Idle getComputedStyle budget exceeded: ${idle.perScan.getComputedStyle}`);
    assert.ok(idle.perScan.getBoundingClientRect <= 5, `Idle getBoundingClientRect budget exceeded: ${idle.perScan.getBoundingClientRect}`);
    assert.ok(idle.perScan.innerTextReads <= 4, `Idle innerText reflow budget exceeded: ${idle.perScan.innerTextReads}`);

    const streaming = measureScenario('20k-node Streaming Scan (Stop visible)', true);
    assert.strictEqual(streaming.perScan.qsaStar, 0, 'Streaming scan must execute 0 querySelectorAll("*") calls');
    assert.ok(streaming.perScan.qsaTotal <= 20, `Streaming QSA budget exceeded: ${streaming.perScan.qsaTotal}`);
    assert.ok(streaming.perScan.getComputedStyle <= 12, `Streaming getComputedStyle budget exceeded: ${streaming.perScan.getComputedStyle}`);
    assert.ok(streaming.perScan.getBoundingClientRect <= 5, `Streaming getBoundingClientRect budget exceeded: ${streaming.perScan.getBoundingClientRect}`);
    assert.ok(streaming.perScan.innerTextReads <= 4, `Streaming innerText reflow budget exceeded: ${streaming.perScan.innerTextReads}`);
  });
}

if (require.main === module) {
  console.log(measureScenario('20k-node Idle Scan (autoContinue=true)', false));
  console.log(measureScenario('20k-node Streaming Scan (Stop visible)', true));
}

module.exports = { createBenchEnv, measureScenario, runTests };
