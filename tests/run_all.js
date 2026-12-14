'use strict';

const suites = [
  { name: 'Manifest & Assets', mod: require('./test_manifest_and_assets.js') },
  { name: 'Defaults & Keyword Matching', mod: require('./test_defaults.js') },
  { name: 'Engine, Breakers, Background Mode, HUD & Popup', mod: require('./test_engine_and_background.js') },
  { name: 'v0.3 Background Persistence, Click Retries, E2E Sandbox & UI Reliability', mod: require('./test_v03_background_and_reliability.js') },
  { name: 'v0.3 Stress Marathon, Adversarial Safety, i18n Parity & Multi-Tab Audit', mod: require('./test_v03_stress_and_adversarial.js') },
  { name: 'v1.0 Deep Boundary Stress, Adversarial Fuzzing & Multi-Tab Lifecycle', mod: require('./test_v10_boundary_fuzz.js') },
  { name: 'v1.1 Per-Chat Overrides, Isolated Emergency Stop, MAIN-World BG & Notion UI', mod: require('./test_v11_per_chat_and_notion_ui.js') },
  { name: 'Default Model Lock, Responsive Auto-Switch & Error Stop Guard', mod: require('./test_model_lock.js') },
  { name: 'v3.0.0 True BG MAIN-World Fill, Missing-Chip Auto-Continue, Anti-Garbled Presets & Detailed Settings Popup', mod: require('./test_v23_bg_missing_chip_and_presets.js') },
  { name: 'v4.1.0 Anti-Bot Human Pacing, Silent Audio Keepalive, Per-Chat Isolation, GitHub & Quick Guide', mod: require('./test_v40_silent_audio_and_onboarding.js') },
  { name: 'v4.2.0 Modular Architecture, Incremental ShadowRoot Registry & 20k-Node Performance Budgets', mod: require('./test_performance_benchmark.js') }
];

let passed = 0;
let failed = 0;

for (const suite of suites) {
  console.log(`\n=== ${suite.name} ===`);
  suite.mod.runTests((name, fn) => {
    try {
      fn();
      passed += 1;
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      failed += 1;
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err && err.stack ? err.stack : err}`);
    }
  });
}

console.log(`\nSummary: ${passed} passed, ${failed} failed (total ${passed + failed})`);
process.exit(failed > 0 ? 1 : 0);
