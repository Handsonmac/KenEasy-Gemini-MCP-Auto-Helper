'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  assert.strictEqual(buf.slice(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} must be valid PNG`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height, bytes: buf.length };
}

function runTests(test) {
  test('manifest.json is valid MV3 with required permissions & service worker', () => {
    const manifestPath = path.join(ROOT, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.strictEqual(manifest.manifest_version, 3);
    assert.strictEqual(manifest.version, '4.2.0', "manifest.json version must be '4.2.0'");
    assert.ok(manifest.name.length <= 45, `manifest.name exceeds CWS 45-char limit (${manifest.name.length})`);
    assert.ok(manifest.description.length <= 132, `manifest.description exceeds CWS 132-char limit (${manifest.description.length})`);
    assert.ok(manifest.permissions.includes('storage'));
    assert.ok(manifest.permissions.includes('tabs'));
    assert.ok(manifest.permissions.includes('alarms'));
    assert.ok(manifest.permissions.includes('scripting'));
    assert.ok(manifest.permissions.includes('notifications'));
    assert.ok(manifest.host_permissions.includes('https://gemini.google.com/*'));
    assert.strictEqual(manifest.background.service_worker, 'background.js');
    assert.strictEqual(manifest.action.default_popup, 'popup.html');
    assert.deepStrictEqual(manifest.content_scripts[0].js, [
      'defaults.js',
      'src/dom-cache.js',
      'src/keepalive.js',
      'src/dom-queries.js',
      'src/model-guard.js',
      'src/recovery-flows.js',
      'hud.js',
      'content.js'
    ]);
    assert.deepStrictEqual(manifest.content_scripts[0].css, ['hud.css']);
  });

  test('every file referenced by manifest.json exists and icons have exact PNG dimensions', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
    const referenced = [
      manifest.background.service_worker,
      manifest.action.default_popup,
      ...Object.values(manifest.icons),
      ...Object.values(manifest.action.default_icon),
      ...manifest.content_scripts[0].js,
      ...manifest.content_scripts[0].css
    ];
    for (const rel of referenced) {
      const abs = path.join(ROOT, rel);
      assert.ok(fs.existsSync(abs), `Missing referenced asset: ${rel}`);
      assert.ok(fs.statSync(abs).size > 0, `Empty asset: ${rel}`);
    }

    for (const [dimStr, rel] of Object.entries(manifest.icons)) {
      const dim = Number(dimStr);
      const info = readPngSize(path.join(ROOT, rel));
      assert.strictEqual(info.width, dim, `${rel} width should be ${dim}`);
      assert.strictEqual(info.height, dim, `${rel} height should be ${dim}`);
    }
  });

  test('all extension JS files parse cleanly with zero syntax errors', () => {
    const jsFiles = [
      'defaults.js',
      'src/dom-cache.js',
      'src/keepalive.js',
      'src/dom-queries.js',
      'src/model-guard.js',
      'src/recovery-flows.js',
      'hud.js',
      'content.js',
      'background.js',
      'popup.js'
    ];
    for (const f of jsFiles) {
      const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
      assert.doesNotThrow(() => new vm.Script(code, { filename: f }), `Syntax error in ${f}`);
    }
  });

  test('popup.html contains every element ID referenced by popup.js', () => {
    const html = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
    const expectedIds = [
      'enabled',
      'autoAllow',
      'preferAlwaysAllow',
      'fallbackSingleAllow',
      'autoContinue',
      'autoTypeContinueWhenNoChip',
      'missingChipContinueDelaySec',
      'missingChipContinuePrompt',
      'autoErrorRecoverEnabled',
      'autoBranchOnRepeatedError',
      'errorBranchThreshold',
      'maxErrorBranchesPerTask',
      'backgroundMode',
      'preventTabDiscard',
      'showHud',
      'advancedSettingsDetails',
      'maxContinuesPerTask',
      'dailyContinueLimit',
      'continueCooldownSec',
      'idleSettleSec',
      'stopOnCompletionCues',
      'stopOnStagnantOutput',
      'stopOnQuotaOrError',
      'humanPacingEnabled',
      'stallAlertEnabled',
      'stallAlertMinutes',
      'stallAutoRecoverEnabled',
      'stallAutoRecoverMinutes',
      'maxStallRecoveriesPerTask',
      'stallAutoRecoverPrompt',
      'btnForceRecover',
      'btnToggleNotif',
      'btnTestNotif',
      'language',
      'btnOpenGuide',
      'btnOpenGitHub',
      'popupGuideCard',
      'silentAudioKeepalive',
      'btnSilentAudioWhyPopup',
      'silentAudioWhyCard',
      'btnToggleTheme',
      'btnResetHudPos',
      'customAlwaysAllowKeywords',
      'customContinueKeywords',
      'statAllow',
      'statContinue',
      'statLive',
      'chatControlCard',
      'chatLabel',
      'chatOverrideBadge',
      'btnResetChatOverride',
      'chatEnabled',
      'chatAutoAllow',
      'chatAutoContinue',
      'chatBackgroundMode',
      'chatSilentAudioKeepalive',
      'chatStallAlertEnabled',
      'chatStallAutoRecoverEnabled',
      'chatModelLockEnabled',
      'chatAutoBranchOnRepeatedError',
      'modelLockEnabled',
      'preferredModel',
      'modelPresetChips',
      'thinkingLevelChips',
      'keywordManagerCard',
      'keywordGroupTabs',
      'keywordGroupDesc',
      'keywordFilterInput',
      'keywordAddInput',
      'btnAddKeyword',
      'btnRestoreGroupKeywords',
      'keywordCountSummary',
      'keywordChipList',
      'maxModelSwitchRetries',
      'stopOnModelUnavailable',
      'btnSwitchModelNow',
      'btnChatEmergency',
      'btnEmergency',
      'btnEmergencyAll',
      'btnResetBreaker',
      'btnResetStats',
      'btnDefaults',
      'btnSave',
      'toast'
    ];
    for (const id of expectedIds) {
      assert.ok(html.includes(`id="${id}"`), `popup.html missing id="${id}"`);
    }
  });

  test('version is 4.2.0 official release in manifest, popup, and HUD', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
    assert.strictEqual(manifest.version, '4.2.0', "manifest.json must have version '4.2.0'");

    const popupHtml = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
    assert.ok(popupHtml.includes('v4.2.0'), 'popup.html must clearly display v4.2.0 badge');
    assert.ok(/Stable Release|正式发布版|正式發布版|正式リリース版/i.test(popupHtml), 'popup.html must indicate v4.2.0 official release');

    const defaultsJs = fs.readFileSync(path.join(ROOT, 'defaults.js'), 'utf8');
    const hudJs = fs.readFileSync(path.join(ROOT, 'hud.js'), 'utf8');
    assert.ok(defaultsJs.includes("betaBadge: '4.2.0'") && hudJs.includes("tr('betaBadge')"), 'HUD must display 4.2.0 badge from defaults');
    assert.ok(/Stable Release \(4\.2\.0\)|正式发布版 \(4\.2\.0\)/i.test(defaultsJs), 'defaults.js must indicate 4.2.0 official release');
  });

  test('all asset images referenced in README.md and README.zh-CN.md exist in assets/ and have valid non-empty sizes', () => {
    const readmes = ['README.md', 'README.zh-CN.md'];
    const assetRegex = /assets\/[a-zA-Z0-9_\-\.]+\.(?:png|jpg|jpeg|gif|svg|webp)/g;
    const allReferenced = new Set();

    for (const relReadme of readmes) {
      const absPath = path.join(ROOT, relReadme);
      assert.ok(fs.existsSync(absPath), `${relReadme} must exist`);
      const content = fs.readFileSync(absPath, 'utf8');
      const matches = content.match(assetRegex) || [];
      assert.ok(matches.length > 0, `${relReadme} must reference demo/promotional graphics in assets/`);
      for (const m of matches) {
        allReferenced.add(m);
      }
    }

    assert.ok(allReferenced.size >= 4, `Expected at least 4 unique asset references, found: ${allReferenced.size}`);

    for (const relAsset of allReferenced) {
      const absAsset = path.join(ROOT, relAsset);
      assert.ok(fs.existsSync(absAsset), `Referenced asset does not exist: ${relAsset}`);
      const stat = fs.statSync(absAsset);
      assert.ok(stat.size > 1024, `Asset ${relAsset} has suspiciously small size (${stat.size} bytes)`);

      if (relAsset.toLowerCase().endsWith('.png')) {
        const info = readPngSize(absAsset);
        assert.ok(info.width > 0 && info.height > 0, `PNG dimensions must be non-zero for ${relAsset}`);
      }
    }
  });

  test('popup.css locks toolbar popup width >= 600px so Chrome narrow initial viewport never collapses it into a vertical strip', () => {
    const css = fs.readFileSync(path.join(ROOT, 'popup.css'), 'utf8');
    const htmlMatch = css.match(/html\s*\{([^}]*)\}/);
    const bodyMatch = css.match(/\nbody\s*\{([^}]*)\}/);
    assert.ok(htmlMatch, 'popup.css must define explicit html {} rule');
    assert.ok(bodyMatch, 'popup.css must define explicit body {} rule');
    assert.ok(/width\s*:\s*6\d{2}px/.test(htmlMatch[1]), 'html must lock popup width >= 600px');
    assert.ok(/min-width\s*:\s*6\d{2}px/.test(htmlMatch[1]), 'html must set min-width >= 600px');
    assert.ok(/width\s*:\s*6\d{2}px/.test(bodyMatch[1]), 'body must lock popup width >= 600px');
    assert.ok(!/max-width\s*:\s*100vw/.test(bodyMatch[1]), 'body must NOT set max-width: 100vw (breaks Chrome toolbar popup expansion)');

    const mediaBlocks = css.match(/@media\s*\([^)]*max-width[^)]*\)\s*\{[\s\S]*?\n\}/g) || [];
    for (const block of mediaBlocks) {
      assert.ok(
        !/\bbody\s*\{[^}]*width\s*:\s*100%/.test(block),
        'Narrow @media query must NOT override toolbar popup body width to 100%'
      );
      assert.ok(
        !/\n\s*\.dashboard-grid\s*\{/.test(block),
        'Narrow @media single-column fallback must be scoped to body.standalone-mode only'
      );
    }
  });

  test('Chrome Web Store listing titles (<=45) and summaries (<=132) obey hard CWS limits across all 4 locales', () => {
    for (const lf of ['LISTING_en.txt', 'LISTING_zh_CN.txt', 'LISTING_zh_TW.txt', 'LISTING_ja.txt']) {
      const lines = fs
        .readFileSync(path.join(ROOT, 'store-submission', '05-listing-texts', lf), 'utf8')
        .split(/\r?\n/);
      const title = (lines[5] || '').trim();
      const summary = (lines[10] || '').trim();
      assert.ok(title.length > 0 && title.length <= 45, `${lf} title exceeds 45 chars (${title.length})`);
      assert.ok(summary.length > 0 && summary.length <= 132, `${lf} summary exceeds 132 chars (${summary.length})`);
    }
  });
}

module.exports = { runTests };
