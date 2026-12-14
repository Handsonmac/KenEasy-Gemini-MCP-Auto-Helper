(function (root) {
  'use strict';

  const D =
    root.GMAH_DEFAULTS ||
    (typeof require === 'function' ? require('./defaults.js') : null);

  function createPopupController(doc, chromeApi) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
    let toastTimer = null;
    let autoSaveTimer = null;
    let currentSettings = D.mergeSettings(D.DEFAULT_SETTINGS);
    let currentTabState = null;
    let currentTabMeta = null;
    let activeKeywordGroupId =
      (Array.isArray(D.KEYWORD_GROUPS) && D.KEYWORD_GROUPS[0] && D.KEYWORD_GROUPS[0].id) ||
      'continueKeywords';
    let keywordFilterQuery = '';
    let popupGuideMode = null; // null | 'guide' | 'skip_audio'
    let popupGuideStep = 0;

    let preferredTabId = null;
    let isStandaloneWindow = false;
    try {
      const search =
        (typeof window !== 'undefined' && window.location && window.location.search) ||
        (d && d.defaultView && d.defaultView.location && d.defaultView.location.search) ||
        '';
      if (search && typeof URLSearchParams === 'function') {
        const params = new URLSearchParams(search);
        isStandaloneWindow = params.get('standalone') === '1';
        const rawTabId = Number(params.get('tabId'));
        if (Number.isFinite(rawTabId) && rawTabId > 0) {
          preferredTabId = rawTabId;
        }
      }
    } catch (_) {}
    if (isStandaloneWindow && d && d.body) {
      if (d.body.classList && typeof d.body.classList.add === 'function') {
        d.body.classList.add('standalone-mode');
      } else {
        d.body.className = `${String(d.body.className || '')} standalone-mode`.trim();
      }
    }

    const CHAT_TOGGLE_BINDINGS = [
      { id: 'chatEnabled', key: 'enabled' },
      { id: 'chatAutoAllow', key: 'autoAllow' },
      { id: 'chatAutoContinue', key: 'autoContinue' },
      { id: 'chatBackgroundMode', key: 'backgroundMode' },
      { id: 'chatSilentAudioKeepalive', key: 'silentAudioKeepalive' },
      { id: 'chatStallAlertEnabled', key: 'stallAlertEnabled' },
      { id: 'chatStallAutoRecoverEnabled', key: 'stallAutoRecoverEnabled' },
      { id: 'chatModelLockEnabled', key: 'modelLockEnabled' },
      { id: 'chatAutoBranchOnRepeatedError', key: 'autoBranchOnRepeatedError' }
    ];

    function byId(id) {
      return d ? d.getElementById(id) : null;
    }

    function tr(key, vars) {
      return D.t(currentSettings.language, key, vars);
    }

    function applyTheme(theme) {
      if (!d || !d.body) return;
      const isLight = theme === 'light';
      if (d.documentElement && d.documentElement.classList && typeof d.documentElement.classList.add === 'function') {
        if (isLight) d.documentElement.classList.add('theme-light');
        else d.documentElement.classList.remove('theme-light');
      }
      if (d.body.classList && typeof d.body.classList.add === 'function') {
        if (isLight) d.body.classList.add('theme-light');
        else d.body.classList.remove('theme-light');
      } else {
        const parts = String(d.body.className || '').split(/\s+/).filter((c) => c && c !== 'theme-light');
        if (isLight) parts.push('theme-light');
        d.body.className = parts.join(' ');
      }
    }

    function applyI18n(lang) {
      if (!d || typeof d.querySelectorAll !== 'function') return;
      if (d.documentElement && typeof d.documentElement.setAttribute === 'function') {
        d.documentElement.setAttribute('lang', lang);
      }
      const textNodes = d.querySelectorAll('[data-i18n]');
      for (let i = 0; i < textNodes.length; i++) {
        const node = textNodes[i];
        const key = node.getAttribute && node.getAttribute('data-i18n');
        if (key) node.textContent = D.t(lang, key);
      }
      const phNodes = d.querySelectorAll('[data-i18n-placeholder]');
      for (let i = 0; i < phNodes.length; i++) {
        const node = phNodes[i];
        const key = node.getAttribute && node.getAttribute('data-i18n-placeholder');
        if (key && typeof node.setAttribute === 'function') {
          node.setAttribute('placeholder', D.t(lang, key));
        }
      }
      const titleNodes = d.querySelectorAll('[data-i18n-title]');
      for (let i = 0; i < titleNodes.length; i++) {
        const node = titleNodes[i];
        const key = node.getAttribute && node.getAttribute('data-i18n-title');
        if (key && typeof node.setAttribute === 'function') {
          node.setAttribute('title', D.t(lang, key));
        }
      }
    }

    function showToast(msg, isError) {
      const el = byId('toast');
      if (!el) return;
      el.textContent = msg;
      const isLight = currentSettings && currentSettings.theme === 'light';
      el.style.color = isError ? (isLight ? '#d44c47' : '#f08080') : (isLight ? '#0f7b6c' : '#6bc9a4');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.textContent = '';
      }, 2400);
    }

    function renderSettings(settings, opts) {
      const s = D.mergeSettings(settings);
      const preserveActiveInput = Boolean(opts && opts.preserveActiveInput);
      currentSettings = s;
      applyTheme(s.theme);
      applyI18n(s.language);

      const boolIds = [
        'enabled',
        'autoAllow',
        'preferAlwaysAllow',
        'fallbackSingleAllow',
        'autoContinue',
        'autoTypeContinueWhenNoChip',
        'autoErrorRecoverEnabled',
        'autoBranchOnRepeatedError',
        'backgroundMode',
        'preventTabDiscard',
        'silentAudioKeepalive',
        'showHud',
        'stopOnCompletionCues',
        'stopOnStagnantOutput',
        'stopOnQuotaOrError',
        'humanPacingEnabled',
        'stallAlertEnabled',
        'stallAutoRecoverEnabled',
        'modelLockEnabled',
        'stopOnModelUnavailable'
      ];
      for (const id of boolIds) {
        const el = byId(id);
        if (el) el.checked = Boolean(s[id]);
      }

      const setVal = (id, val) => {
        const el = byId(id);
        if (!el) return;
        if (preserveActiveInput && d && d.activeElement === el) return;
        el.value = String(val);
      };
      setVal('language', s.language);
      setVal('maxContinuesPerTask', s.maxContinuesPerTask);
      setVal('dailyContinueLimit', s.dailyContinueLimit);
      setVal('continueCooldownSec', Number((s.continueCooldownMs / 1000).toFixed(1)));
      setVal('idleSettleSec', Number((s.idleSettleMs / 1000).toFixed(1)));
      setVal('stallAlertMinutes', s.stallAlertMinutes);
      setVal('stallAutoRecoverMinutes', s.stallAutoRecoverMinutes);
      setVal('maxStallRecoveriesPerTask', s.maxStallRecoveriesPerTask);
      setVal('stallAutoRecoverPrompt', s.stallAutoRecoverPrompt);
      setVal('missingChipContinueDelaySec', Math.round((s.missingChipContinueDelayMs || 4000) / 1000));
      setVal('missingChipContinuePrompt', s.missingChipContinuePrompt || '继续');
      setVal('errorBranchThreshold', s.errorBranchThreshold || 10);
      setVal('maxErrorBranchesPerTask', s.maxErrorBranchesPerTask || 2);
      setVal('preferredModel', s.preferredModel || '');
      setVal('maxModelSwitchRetries', s.maxModelSwitchRetries);
      setVal('customAlwaysAllowKeywords', (s.customAlwaysAllowKeywords || []).join('\n'));
      setVal('customContinueKeywords', (s.customContinueKeywords || []).join('\n'));

      renderModelChips(s, currentTabState);
      renderThinkingLevelChips(s);
      renderKeywordManager(s);
      renderPopupGuide(s);

      const btnToggleNotif = byId('btnToggleNotif');
      if (btnToggleNotif) {
        btnToggleNotif.textContent = s.stallAlertEnabled ? tr('btnNotifOn') : tr('btnNotifOff');
        btnToggleNotif.className = s.stallAlertEnabled ? 'btn primary btn-sm' : 'btn secondary btn-sm';
      }

      const btnToggleTheme = byId('btnToggleTheme');
      if (btnToggleTheme) {
        btnToggleTheme.textContent = s.theme === 'light' ? tr('popupThemeLight') : tr('popupThemeDark');
      }

      if (currentTabState) {
        renderChatControl(currentTabState);
      }
    }

    function renderChatControl(tabState) {
      const card = byId('chatControlCard');
      if (!card) return;
      if (!tabState || tabState.isNonChatPage || !tabState.settings) {
        card.style.display = 'none';
        return;
      }

      card.style.display = 'flex';
      const lang = currentSettings.language;
      const eff = tabState.settings;
      const override = tabState.chatOverride && typeof tabState.chatOverride === 'object' ? tabState.chatOverride : {};
      const hasOverride = Boolean(
        tabState.hasChatOverride ||
          (typeof D.hasChatOverrideChanges === 'function' && D.hasChatOverrideChanges(override))
      );
      const isTripped = Boolean(tabState.circuitBreaker && tabState.circuitBreaker.tripped);

      const chatLabelEl = byId('chatLabel');
      if (chatLabelEl) {
        chatLabelEl.textContent =
          typeof D.formatConversationLabel === 'function'
            ? D.formatConversationLabel(tabState.conversationKey, lang)
            : tr('chatLabelNew');
      }

      const badgeEl = byId('chatOverrideBadge');
      if (badgeEl) {
        badgeEl.textContent = hasOverride ? tr('scopeChatCustom') : tr('scopeFollowGlobal');
        badgeEl.className = hasOverride ? 'chat-mode-tag custom' : 'chat-mode-tag';
      }

      const resetBtn = byId('btnResetChatOverride');
      if (resetBtn) {
        resetBtn.style.display = hasOverride ? 'inline-block' : 'none';
        resetBtn.textContent = tr('scopeResetBtn');
      }

      for (const item of CHAT_TOGGLE_BINDINGS) {
        const input = byId(item.id);
        if (!input) continue;
        input.checked = Boolean(eff[item.key]);
        const wrap = input.parentNode;
        if (wrap && wrap.nodeType === 1) {
          const isCustom = typeof override[item.key] === 'boolean';
          wrap.className = isCustom ? 'chat-toggle-item overridden' : 'chat-toggle-item';
        }
      }

      const btnChatEmergency = byId('btnChatEmergency');
      if (btnChatEmergency) {
        if (isTripped) {
          btnChatEmergency.textContent = tr('chatResumeBtn');
          btnChatEmergency.className = 'btn primary btn-sm';
        } else {
          btnChatEmergency.textContent = tr('chatEmergencyBtn');
          btnChatEmergency.className = 'btn danger btn-sm';
        }
      }
    }

    function renderModelChips(settings) {
      const wrap = byId('modelPresetChips');
      if (!wrap || !d || typeof d.createElement !== 'function') return;
      wrap.textContent = '';
      const s = settings || currentSettings || D.DEFAULT_SETTINGS;
      const pref = (s.preferredModel || '').trim().toLowerCase();
      // Strictly use curated preset models (no scraped/garbled DOM labels)
      const presets = Array.isArray(D.MODEL_PRESETS)
        ? D.MODEL_PRESETS
        : ['Auto', '4 Hydrogen', '4 Neon', '4 Carbon', '4 Argon'];
      for (const name of presets) {
        if (typeof name !== 'string' || !name.trim()) continue;
        const clean = name.trim();
        const chip = d.createElement('button');
        chip.type = 'button';
        chip.className = pref && clean.toLowerCase() === pref ? 'model-chip active' : 'model-chip';
        chip.textContent = clean;
        chip.addEventListener('click', () => {
          const inp = byId('preferredModel');
          if (inp) inp.value = clean;
          const prevLevel = currentSettings && currentSettings.preferredThinkingLevel ? currentSettings.preferredThinkingLevel : '';
          const nextLevel =
            typeof D.normalizeThinkingLevelForModel === 'function'
              ? D.normalizeThinkingLevelForModel(clean, prevLevel)
              : prevLevel;
          const wasClamped = Boolean(prevLevel && nextLevel && prevLevel.toLowerCase() !== nextLevel.toLowerCase());
          const toastMsg = wasClamped
            ? tr('toastThinkingLevelClamped', { model: clean, level: nextLevel })
            : tr('toastModelSetCurrent', { model: clean });
          saveSettings(
            Object.assign({}, readSettingsFromForm(), {
              preferredModel: clean,
              preferredThinkingLevel: nextLevel
            }),
            toastMsg
          );
        });
        wrap.appendChild(chip);
      }
    }

    function renderThinkingLevelChips(settings) {
      const wrap = byId('thinkingLevelChips');
      if (!wrap || !d || typeof d.createElement !== 'function') return;
      wrap.textContent = '';
      const s = settings || currentSettings || D.DEFAULT_SETTINGS;
      const supported =
        typeof D.getSupportedThinkingLevels === 'function'
          ? D.getSupportedThinkingLevels(s.preferredModel)
          : (Array.isArray(D.THINKING_LEVEL_PRESETS) ? D.THINKING_LEVEL_PRESETS : ['Low', 'Medium', 'High', 'XHigh']);

      if (supported.length === 0) {
        const hint = d.createElement('span');
        hint.className = 'hint-text thinking-unsupported-hint';
        hint.textContent = tr('thinkingLevelUnsupportedHint');
        wrap.appendChild(hint);
        return;
      }

      const pref = (s.preferredThinkingLevel || '').trim().toLowerCase();

      const anyChip = d.createElement('button');
      anyChip.type = 'button';
      anyChip.className = !pref ? 'thinking-chip active' : 'thinking-chip';
      anyChip.textContent = tr('thinkingLevelAuto');
      anyChip.addEventListener('click', () => {
        saveSettings(
          Object.assign({}, readSettingsFromForm(), { preferredThinkingLevel: '' }),
          tr('toastThinkingLevelAuto')
        );
      });
      wrap.appendChild(anyChip);

      for (const lvl of supported) {
        if (typeof lvl !== 'string' || !lvl.trim()) continue;
        const clean = lvl.trim();
        const chip = d.createElement('button');
        chip.type = 'button';
        chip.className = pref && clean.toLowerCase() === pref ? 'thinking-chip active' : 'thinking-chip';
        chip.textContent = clean;
        chip.addEventListener('click', () => {
          saveSettings(
            Object.assign({}, readSettingsFromForm(), { preferredThinkingLevel: clean }),
            tr('toastThinkingLevelSet', { level: clean })
          );
        });
        wrap.appendChild(chip);
      }
    }

    function getActiveKeywordGroup() {
      const groups = Array.isArray(D.KEYWORD_GROUPS) ? D.KEYWORD_GROUPS : [];
      return groups.find((g) => g.id === activeKeywordGroupId) || groups[0] || null;
    }

    function removeTokenForGroupKeyword(list, groupId, keyword) {
      const targetNorm = D.normalizeText(keyword);
      const prefix = `${String(groupId || '').toLowerCase()}::`;
      return (Array.isArray(list) ? list : []).filter((entry) => {
        const norm = D.normalizeText(entry);
        if (!norm) return false;
        if (norm === targetNorm) return false;
        if (norm === `${prefix}${targetNorm}`) return false;
        return true;
      });
    }

    function toggleDefaultKeyword(groupId, keyword) {
      const s = readSettingsFromForm();
      const disabled = Array.isArray(s.disabledDefaultKeywords) ? s.disabledDefaultKeywords.slice() : [];
      const wasDisabled =
        typeof D.isKeywordExcluded === 'function'
          ? D.isKeywordExcluded(keyword, disabled, groupId)
          : false;
      let nextDisabled;
      if (wasDisabled) {
        nextDisabled = removeTokenForGroupKeyword(disabled, groupId, keyword);
      } else {
        const tok =
          typeof D.makeScopedKeywordToken === 'function'
            ? D.makeScopedKeywordToken(groupId, keyword)
            : `${groupId}::${keyword}`;
        nextDisabled = disabled.concat([tok]);
      }
      saveSettings(
        Object.assign({}, s, { disabledDefaultKeywords: nextDisabled }),
        tr(wasDisabled ? 'toastKeywordEnabled' : 'toastKeywordDisabled', { kw: keyword })
      );
    }

    function deleteDefaultKeyword(groupId, keyword) {
      const s = readSettingsFromForm();
      const nextDisabled = removeTokenForGroupKeyword(s.disabledDefaultKeywords, groupId, keyword);
      const deleted = Array.isArray(s.deletedDefaultKeywords) ? s.deletedDefaultKeywords.slice() : [];
      const tok =
        typeof D.makeScopedKeywordToken === 'function'
          ? D.makeScopedKeywordToken(groupId, keyword)
          : `${groupId}::${keyword}`;
      const nextDeleted = removeTokenForGroupKeyword(deleted, groupId, keyword).concat([tok]);
      saveSettings(
        Object.assign({}, s, {
          disabledDefaultKeywords: nextDisabled,
          deletedDefaultKeywords: nextDeleted
        }),
        tr('toastKeywordDeleted', { kw: keyword })
      );
    }

    function deleteCustomKeyword(group, keyword) {
      if (!group || !group.customKey) return;
      const s = readSettingsFromForm();
      const targetNorm = D.normalizeText(keyword);
      const cur = Array.isArray(s[group.customKey]) ? s[group.customKey] : [];
      const nextList = cur.filter((k) => D.normalizeText(k) !== targetNorm);
      saveSettings(
        Object.assign({}, s, { [group.customKey]: nextList }),
        tr('toastKeywordDeleted', { kw: keyword })
      );
    }

    function addKeywordToActiveGroup(rawVal) {
      const group = getActiveKeywordGroup();
      if (!group) return;
      const parsed = D.parseKeywordInput(String(rawVal || ''));
      if (parsed.length === 0) return;

      const s = readSettingsFromForm();
      const baseDefaults = Array.isArray(D.DEFAULT_SETTINGS[group.id]) ? D.DEFAULT_SETTINGS[group.id] : [];
      const baseNormSet = new Set(baseDefaults.map((k) => D.normalizeText(k)));
      let nextDisabled = Array.isArray(s.disabledDefaultKeywords) ? s.disabledDefaultKeywords.slice() : [];
      let nextDeleted = Array.isArray(s.deletedDefaultKeywords) ? s.deletedDefaultKeywords.slice() : [];
      const curCustom = Array.isArray(s[group.customKey]) ? s[group.customKey].slice() : [];
      const curCustomNorm = new Set(curCustom.map((k) => D.normalizeText(k)));

      let addedWord = '';
      let restoredWord = '';
      for (const kw of parsed) {
        const norm = D.normalizeText(kw);
        if (!norm) continue;
        if (baseNormSet.has(norm)) {
          const isDis = typeof D.isKeywordExcluded === 'function' && D.isKeywordExcluded(kw, nextDisabled, group.id);
          const isDel = typeof D.isKeywordExcluded === 'function' && D.isKeywordExcluded(kw, nextDeleted, group.id);
          if (isDis || isDel) {
            nextDisabled = removeTokenForGroupKeyword(nextDisabled, group.id, kw);
            nextDeleted = removeTokenForGroupKeyword(nextDeleted, group.id, kw);
            restoredWord = kw;
          }
          continue;
        }
        if (!curCustomNorm.has(norm)) {
          curCustomNorm.add(norm);
          curCustom.push(kw);
          addedWord = kw;
        }
      }

      const addInput = byId('keywordAddInput');
      if (addInput) addInput.value = '';

      if (!addedWord && !restoredWord) {
        showToast(tr('toastKeywordDuplicate', { kw: parsed[0] }), true);
        return;
      }

      saveSettings(
        Object.assign({}, s, {
          disabledDefaultKeywords: nextDisabled,
          deletedDefaultKeywords: nextDeleted,
          [group.customKey]: curCustom
        }),
        addedWord
          ? tr('toastKeywordAdded', { kw: addedWord })
          : tr('toastKeywordEnabled', { kw: restoredWord })
      );
    }

    function restoreDefaultsForActiveGroup() {
      const group = getActiveKeywordGroup();
      if (!group) return;
      const s = readSettingsFromForm();
      const baseDefaults = Array.isArray(D.DEFAULT_SETTINGS[group.id]) ? D.DEFAULT_SETTINGS[group.id] : [];
      let nextDisabled = Array.isArray(s.disabledDefaultKeywords) ? s.disabledDefaultKeywords.slice() : [];
      let nextDeleted = Array.isArray(s.deletedDefaultKeywords) ? s.deletedDefaultKeywords.slice() : [];
      for (const kw of baseDefaults) {
        nextDisabled = removeTokenForGroupKeyword(nextDisabled, group.id, kw);
        nextDeleted = removeTokenForGroupKeyword(nextDeleted, group.id, kw);
      }
      const prefix = `${group.id.toLowerCase()}::`;
      nextDisabled = nextDisabled.filter((entry) => !D.normalizeText(entry).startsWith(prefix));
      nextDeleted = nextDeleted.filter((entry) => !D.normalizeText(entry).startsWith(prefix));
      saveSettings(
        Object.assign({}, s, {
          disabledDefaultKeywords: nextDisabled,
          deletedDefaultKeywords: nextDeleted
        }),
        tr('toastKeywordsRestored')
      );
    }

    function renderKeywordManager(settings) {
      const tabsEl = byId('keywordGroupTabs');
      const listEl = byId('keywordChipList');
      if (!tabsEl || !listEl || !d || typeof d.createElement !== 'function') return;

      const s = settings || currentSettings || D.DEFAULT_SETTINGS;
      const groups = Array.isArray(D.KEYWORD_GROUPS) ? D.KEYWORD_GROUPS : [];
      const activeGroup = getActiveKeywordGroup();
      if (!activeGroup) return;

      tabsEl.textContent = '';
      for (const g of groups) {
        const tab = d.createElement('button');
        tab.type = 'button';
        tab.className = g.id === activeGroup.id ? 'kw-tab active' : 'kw-tab';
        tab.textContent = tr(g.labelKey);
        tab.addEventListener('click', () => {
          activeKeywordGroupId = g.id;
          renderKeywordManager(currentSettings);
        });
        tabsEl.appendChild(tab);
      }

      const descEl = byId('keywordGroupDesc');
      if (descEl) {
        descEl.textContent = tr(activeGroup.descKey);
      }

      const addInput = byId('keywordAddInput');
      if (addInput && typeof addInput.setAttribute === 'function') {
        addInput.setAttribute('placeholder', tr(activeGroup.placeholderKey || 'kwAddPlaceholder'));
      }

      const baseDefaults = Array.isArray(D.DEFAULT_SETTINGS[activeGroup.id])
        ? D.DEFAULT_SETTINGS[activeGroup.id]
        : [];
      const customList = Array.isArray(s[activeGroup.customKey]) ? s[activeGroup.customKey] : [];
      const disabledSet =
        typeof D.buildKeywordExclusionSet === 'function'
          ? D.buildKeywordExclusionSet(s.disabledDefaultKeywords, activeGroup.id)
          : new Set();
      const deletedSet =
        typeof D.buildKeywordExclusionSet === 'function'
          ? D.buildKeywordExclusionSet(s.deletedDefaultKeywords, activeGroup.id)
          : new Set();

      let activeCount = 0;
      let disabledCount = 0;
      let deletedCount = 0;
      const visibleDefaults = [];
      for (const kw of baseDefaults) {
        const norm = D.normalizeText(kw);
        if (deletedSet.has(norm)) {
          deletedCount += 1;
          continue;
        }
        const isDisabled = disabledSet.has(norm);
        if (isDisabled) disabledCount += 1;
        else activeCount += 1;
        visibleDefaults.push({ kw, isDisabled });
      }

      const summaryEl = byId('keywordCountSummary');
      if (summaryEl) {
        summaryEl.textContent = tr('kwCountSummary', {
          active: activeCount + customList.length,
          disabled: disabledCount,
          deleted: deletedCount,
          custom: customList.length
        });
      }

      const q = D.normalizeText(keywordFilterQuery);
      listEl.textContent = '';
      let renderedCount = 0;

      for (const kw of customList) {
        if (q && !D.normalizeText(kw).includes(q)) continue;
        renderedCount += 1;
        const chip = d.createElement('span');
        chip.className = 'kw-chip custom';
        const txt = d.createElement('span');
        txt.textContent = kw;
        const del = d.createElement('button');
        del.type = 'button';
        del.className = 'kw-chip-del';
        del.textContent = '×';
        del.title = tr('kwChipDeleteTip');
        del.addEventListener('click', () => deleteCustomKeyword(activeGroup, kw));
        chip.appendChild(txt);
        chip.appendChild(del);
        listEl.appendChild(chip);
      }

      for (const item of visibleDefaults) {
        if (q && !D.normalizeText(item.kw).includes(q)) continue;
        renderedCount += 1;
        const chip = d.createElement('span');
        chip.className = item.isDisabled ? 'kw-chip disabled' : 'kw-chip';
        const toggleBtn = d.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'kw-chip-toggle';
        toggleBtn.textContent = item.kw;
        toggleBtn.title = item.isDisabled ? tr('kwChipEnableTip') : tr('kwChipDisableTip');
        toggleBtn.addEventListener('click', () => toggleDefaultKeyword(activeGroup.id, item.kw));

        const delBtn = d.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'kw-chip-del';
        delBtn.textContent = '×';
        delBtn.title = tr('kwChipDeleteTip');
        delBtn.addEventListener('click', () => deleteDefaultKeyword(activeGroup.id, item.kw));

        chip.appendChild(toggleBtn);
        chip.appendChild(delBtn);
        listEl.appendChild(chip);
      }

      if (renderedCount === 0) {
        const empty = d.createElement('span');
        empty.className = 'kw-empty';
        empty.textContent = tr('kwEmptyList');
        listEl.appendChild(empty);
      }
    }

    function renderStats(stats, settings) {
      const st = D.normalizeStats(stats);
      const s = D.mergeSettings(settings);
      const allowEl = byId('statAllow');
      const contEl = byId('statContinue');
      const dailyCapLabel = s.dailyContinueLimit > 0 ? String(s.dailyContinueLimit) : '∞';
      if (allowEl) allowEl.textContent = String(st.allowCount);
      if (contEl) contEl.textContent = `${st.continueCount} / ${dailyCapLabel}`;
    }

    function renderLiveStatus(tabState, meta) {
      currentTabState = tabState || null;
      currentTabMeta = meta || null;
      renderChatControl(tabState);
      renderModelChips(currentSettings);

      const liveEl = byId('statLive');
      if (!liveEl) return;
      if (!tabState) {
        if (meta && meta.reason === 'needs_reload') {
          liveEl.textContent = tr('liveNeedsReload');
          liveEl.className = 'badge-warn';
        } else {
          liveEl.textContent = tr('liveNoTab');
          liveEl.className = '';
        }
        return;
      }
      if (tabState.isNonChatPage) {
        liveEl.textContent = tr('liveStandby');
        liveEl.className = '';
        return;
      }
      if (tabState.circuitBreaker && tabState.circuitBreaker.tripped) {
        liveEl.textContent =
          tabState.circuitBreaker.reasonCode === 'model_unavailable'
            ? tr('liveModelError')
            : tr('liveTripped');
        liveEl.className = 'badge-stop';
      } else if (!tabState.settings || !tabState.settings.enabled) {
        liveEl.textContent = tr('livePaused');
        liveEl.className = 'badge-warn';
      } else if (tabState.stallAlertActive) {
        liveEl.textContent = tr('liveStall');
        liveEl.className = 'badge-warn';
      } else if (tabState.stallElapsedMs >= 1000) {
        const elapsed =
          typeof D.formatWaitDuration === 'function'
            ? D.formatWaitDuration(tabState.stallElapsedMs, currentSettings.language)
            : `${Math.floor(tabState.stallElapsedMs / 1000)}s`;
        liveEl.textContent = tr('liveWaiting', { elapsed });
        liveEl.className = 'badge-warn';
      } else {
        liveEl.textContent = tabState.settings.backgroundMode ? tr('liveBgReady') : tr('liveMonitoring');
        liveEl.className = 'badge-ok';
      }
    }

    function readSettingsFromForm() {
      const getBool = (id, fallback) => {
        const el = byId(id);
        return el ? Boolean(el.checked) : fallback;
      };
      const getNum = (id, fallback) => {
        const el = byId(id);
        if (!el) return fallback;
        const n = Number(el.value);
        return Number.isFinite(n) ? n : fallback;
      };
      const getStr = (id) => {
        const el = byId(id);
        return el ? String(el.value || '') : '';
      };

      const langEl = byId('language');
      const selectedLang =
        langEl && langEl.value ? D.resolveLanguage(langEl.value) : currentSettings.language;

      const cooldownSec = getNum('continueCooldownSec', D.DEFAULT_SETTINGS.continueCooldownMs / 1000);
      const settleSec = getNum('idleSettleSec', D.DEFAULT_SETTINGS.idleSettleMs / 1000);
      const missingChipDelaySec = getNum(
        'missingChipContinueDelaySec',
        (D.DEFAULT_SETTINGS.missingChipContinueDelayMs || 4000) / 1000
      );

      return D.mergeSettings(
        Object.assign({}, currentSettings, {
          language: selectedLang,
          enabled: getBool('enabled', D.DEFAULT_SETTINGS.enabled),
          autoAllow: getBool('autoAllow', D.DEFAULT_SETTINGS.autoAllow),
          preferAlwaysAllow: getBool('preferAlwaysAllow', D.DEFAULT_SETTINGS.preferAlwaysAllow),
          fallbackSingleAllow: getBool('fallbackSingleAllow', D.DEFAULT_SETTINGS.fallbackSingleAllow),
          autoContinue: getBool('autoContinue', D.DEFAULT_SETTINGS.autoContinue),
          autoTypeContinueWhenNoChip: getBool(
            'autoTypeContinueWhenNoChip',
            D.DEFAULT_SETTINGS.autoTypeContinueWhenNoChip
          ),
          missingChipContinueDelayMs: Math.round(missingChipDelaySec * 1000),
          missingChipContinuePrompt:
            byId('missingChipContinuePrompt')
              ? getStr('missingChipContinuePrompt')
              : currentSettings.missingChipContinuePrompt,
          autoErrorRecoverEnabled: getBool(
            'autoErrorRecoverEnabled',
            D.DEFAULT_SETTINGS.autoErrorRecoverEnabled
          ),
          autoBranchOnRepeatedError: getBool(
            'autoBranchOnRepeatedError',
            D.DEFAULT_SETTINGS.autoBranchOnRepeatedError
          ),
          errorBranchThreshold: getNum(
            'errorBranchThreshold',
            D.DEFAULT_SETTINGS.errorBranchThreshold
          ),
          maxErrorBranchesPerTask: getNum(
            'maxErrorBranchesPerTask',
            D.DEFAULT_SETTINGS.maxErrorBranchesPerTask
          ),
          backgroundMode: getBool('backgroundMode', D.DEFAULT_SETTINGS.backgroundMode),
          preventTabDiscard: getBool('preventTabDiscard', D.DEFAULT_SETTINGS.preventTabDiscard),
          silentAudioKeepalive: getBool('silentAudioKeepalive', D.DEFAULT_SETTINGS.silentAudioKeepalive),
          showHud: getBool('showHud', D.DEFAULT_SETTINGS.showHud),
          maxContinuesPerTask: getNum('maxContinuesPerTask', D.DEFAULT_SETTINGS.maxContinuesPerTask),
          dailyContinueLimit: getNum('dailyContinueLimit', D.DEFAULT_SETTINGS.dailyContinueLimit),
          continueCooldownMs: Math.round(cooldownSec * 1000),
          idleSettleMs: Math.round(settleSec * 1000),
          stopOnCompletionCues: getBool('stopOnCompletionCues', D.DEFAULT_SETTINGS.stopOnCompletionCues),
          stopOnStagnantOutput: getBool('stopOnStagnantOutput', D.DEFAULT_SETTINGS.stopOnStagnantOutput),
          stopOnQuotaOrError: getBool('stopOnQuotaOrError', D.DEFAULT_SETTINGS.stopOnQuotaOrError),
          humanPacingEnabled: getBool('humanPacingEnabled', D.DEFAULT_SETTINGS.humanPacingEnabled),
          stallAlertEnabled: getBool('stallAlertEnabled', D.DEFAULT_SETTINGS.stallAlertEnabled),
          stallAlertMinutes: getNum('stallAlertMinutes', D.DEFAULT_SETTINGS.stallAlertMinutes),
          stallAutoRecoverEnabled: getBool(
            'stallAutoRecoverEnabled',
            D.DEFAULT_SETTINGS.stallAutoRecoverEnabled
          ),
          stallAutoRecoverMinutes: getNum(
            'stallAutoRecoverMinutes',
            D.DEFAULT_SETTINGS.stallAutoRecoverMinutes
          ),
          maxStallRecoveriesPerTask: getNum(
            'maxStallRecoveriesPerTask',
            D.DEFAULT_SETTINGS.maxStallRecoveriesPerTask
          ),
          stallAutoRecoverPrompt:
            byId('stallAutoRecoverPrompt')
              ? getStr('stallAutoRecoverPrompt')
              : currentSettings.stallAutoRecoverPrompt,
          modelLockEnabled: getBool('modelLockEnabled', D.DEFAULT_SETTINGS.modelLockEnabled),
          preferredModel:
            byId('preferredModel')
              ? D.sanitizeModelName(getStr('preferredModel'), '')
              : currentSettings.preferredModel,
          maxModelSwitchRetries: getNum(
            'maxModelSwitchRetries',
            D.DEFAULT_SETTINGS.maxModelSwitchRetries
          ),
          stopOnModelUnavailable: getBool(
            'stopOnModelUnavailable',
            D.DEFAULT_SETTINGS.stopOnModelUnavailable
          ),
          customAlwaysAllowKeywords: byId('customAlwaysAllowKeywords')
            ? D.parseKeywordInput(getStr('customAlwaysAllowKeywords'))
            : currentSettings.customAlwaysAllowKeywords,
          customContinueKeywords: byId('customContinueKeywords')
            ? D.parseKeywordInput(getStr('customContinueKeywords'))
            : currentSettings.customContinueKeywords
        })
      );
    }

    function injectIntoTabs(tabs, done) {
      if (!api || !api.scripting || typeof api.scripting.executeScript !== 'function') {
        done(false);
        return;
      }
      const targets = tabs.filter((t) => t && typeof t.id === 'number' && !t.discarded);
      if (targets.length === 0) {
        done(false);
        return;
      }
      let remaining = targets.length;
      let anySuccess = false;
      for (const tab of targets) {
        try {
          if (typeof api.scripting.insertCSS === 'function') {
            const cssRes = api.scripting.insertCSS(
              { target: { tabId: tab.id }, files: ['hud.css'] },
              () => {
                void (api.runtime && api.runtime.lastError);
              }
            );
            if (cssRes && typeof cssRes.catch === 'function') cssRes.catch(() => {});
          }
          const jsRes = api.scripting.executeScript(
            {
              target: { tabId: tab.id },
              files: [
                'defaults.js',
                'src/dom-cache.js',
                'src/keepalive.js',
                'src/dom-queries.js',
                'src/model-guard.js',
                'src/recovery-flows.js',
                'hud.js',
                'content.js'
              ]
            },
            () => {
              const hadErr = Boolean(api.runtime && api.runtime.lastError);
              if (!hadErr) anySuccess = true;
              remaining -= 1;
              if (remaining === 0) done(anySuccess);
            }
          );
          if (jsRes && typeof jsRes.catch === 'function') {
            jsRes.catch(() => {
              remaining -= 1;
              if (remaining === 0) done(anySuccess);
            });
          }
        } catch (_) {
          remaining -= 1;
          if (remaining === 0) done(anySuccess);
        }
      }
    }

    function queryTabsAndSend(ordered, message, onDone) {
      const results = new Array(ordered.length).fill(null);
      const responses = new Array(ordered.length).fill(null);
      let pending = ordered.length;
      ordered.forEach((tab, idx) => {
        api.tabs.sendMessage(tab.id, message, (resp) => {
          void (api.runtime && api.runtime.lastError);
          if (resp && resp.ok) {
            results[idx] = resp.state || null;
            responses[idx] = resp;
          }
          pending -= 1;
          if (pending === 0) {
            const bestIdx = results.findIndex((s) => s !== null);
            const best = bestIdx >= 0 ? results[bestIdx] : null;
            const bestResp = bestIdx >= 0 ? responses[bestIdx] : null;
            onDone(best, bestResp);
          }
        });
      });
    }

    function withFocusedWindowId(cb) {
      if (api && api.windows && typeof api.windows.getLastFocused === 'function') {
        try {
          api.windows.getLastFocused((win) => {
            void (api.runtime && api.runtime.lastError);
            cb(win && typeof win.id === 'number' ? win.id : null);
          });
          return;
        } catch (_) {}
      }
      cb(null);
    }

    function sendToGeminiTabs(message, cb, opts) {
      const activeOnly = Boolean(opts && opts.activeOnly);
      if (!api || !api.tabs || typeof api.tabs.query !== 'function') {
        if (cb) cb(null, { reason: 'no_tab', tabCount: 0 });
        return;
      }
      withFocusedWindowId((focusedWinId) => {
        api.tabs.query({ url: 'https://gemini.google.com/*' }, (tabs) => {
          if (!Array.isArray(tabs) || tabs.length === 0) {
            if (cb) cb(null, { reason: 'no_tab', tabCount: 0 });
            return;
          }
          // Prefer explicit sender tabId (from HUD "Detailed Settings"), else currently focused window & active tab
          const ordered = tabs.slice().sort((a, b) => {
            const aPref = preferredTabId !== null && a && a.id === preferredTabId ? 8 : 0;
            const bPref = preferredTabId !== null && b && b.id === preferredTabId ? 8 : 0;
            const aWin = focusedWinId !== null && a && a.windowId === focusedWinId ? 4 : 0;
            const bWin = focusedWinId !== null && b && b.windowId === focusedWinId ? 4 : 0;
            const aScore = aPref + aWin + (a && a.active ? 2 : 0) + (a && a.highlighted ? 1 : 0);
            const bScore = bPref + bWin + (b && b.active ? 2 : 0) + (b && b.highlighted ? 1 : 0);
            return bScore - aScore;
          });
          const targets = activeOnly ? ordered.slice(0, 1) : ordered;

          queryTabsAndSend(targets, message, (best, bestResp) => {
            if (best) {
              if (cb) cb(best, { reason: 'ok', tabCount: ordered.length, result: bestResp && bestResp.result });
              return;
            }
            // Gemini tab is open but content script isn't injected yet (e.g., tab was open before install/reload)
            injectIntoTabs(targets, (injected) => {
              if (!injected) {
                if (cb) cb(null, { reason: 'needs_reload', tabCount: ordered.length });
                return;
              }
              queryTabsAndSend(targets, message, (retryBest, retryResp) => {
                if (retryBest) {
                  if (cb) cb(retryBest, { reason: 'ok', injected: true, tabCount: ordered.length, result: retryResp && retryResp.result });
                } else if (cb) {
                  cb(null, { reason: 'needs_reload', tabCount: ordered.length });
                }
              });
            });
          });
        });
      });
    }

    function sendToActiveGeminiTab(message, cb) {
      return sendToGeminiTabs(message, cb, { activeOnly: true });
    }

    function saveSettings(customSettings, msg, opts) {
      if (autoSaveTimer) {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = null;
      }
      const next = customSettings ? D.mergeSettings(customSettings) : readSettingsFromForm();
      renderSettings(next, opts);
      if (!next.stallAlertEnabled && api && api.runtime && typeof api.runtime.sendMessage === 'function') {
        try {
          api.runtime.sendMessage({ type: 'GMAH_CLEAR_ALL_STALL_NOTIFICATIONS' }, () => {
            void (api.runtime && api.runtime.lastError);
          });
        } catch (_) {}
      }
      if (api && api.storage && api.storage.local) {
        api.storage.local.set({ [D.STORAGE_KEY]: next }, () => {
          if (!(opts && opts.silent)) {
            showToast(msg || tr('toastSaved'));
          }
          api.storage.local.get([D.STATS_KEY], (res) => {
            renderStats(res && res[D.STATS_KEY], next);
          });
          // Push settings directly to open Gemini tabs so breaker reconciliation & live status never race storage.onChanged
          sendToGeminiTabs({ type: 'GMAH_APPLY_SETTINGS', settings: next }, (state, meta) => {
            if (state) {
              const effSettings =
                typeof D.resolveEffectiveSettings === 'function'
                  ? D.resolveEffectiveSettings(next, state.chatOverride)
                  : next;
              renderLiveStatus(Object.assign({}, state, { settings: effSettings, globalSettings: next }), meta);
            } else {
              renderLiveStatus(null, meta);
            }
          });
        });
      }
      return next;
    }

    function scheduleAutoSave() {
      if (autoSaveTimer) clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        autoSaveTimer = null;
        saveSettings(null, tr('toastSynced'), { preserveActiveInput: true });
      }, 450);
    }

    function loadInitial() {
      if (api && api.storage && api.storage.local) {
        api.storage.local.get([D.STORAGE_KEY, D.STATS_KEY], (res) => {
          const migratedRes = D.migrateStoredSettings(res && res[D.STORAGE_KEY]);
          const settings = migratedRes.settings;
          const stats = D.normalizeStats(res && res[D.STATS_KEY]);
          if (migratedRes.migrated && typeof api.storage.local.set === 'function') {
            api.storage.local.set({ [D.STORAGE_KEY]: settings });
          }
          if (!settings.onboardingCompleted && popupGuideMode === null && byId('popupGuideCard')) {
            popupGuideMode = 'guide';
            popupGuideStep = 0;
          }
          renderSettings(settings);
          renderStats(stats, settings);
          sendToGeminiTabs({ type: 'GMAH_GET_STATE' }, (state, meta) => {
            renderLiveStatus(state, meta);
          });
        });
      } else {
        renderSettings(D.DEFAULT_SETTINGS);
        renderStats(D.createEmptyStats(), D.DEFAULT_SETTINGS);
        sendToGeminiTabs({ type: 'GMAH_GET_STATE' }, (state, meta) => {
          renderLiveStatus(state, meta);
        });
      }
    }

    function bindEvents() {
      const btnSave = byId('btnSave');
      if (btnSave) {
        btnSave.addEventListener('click', () => {
          saveSettings(null, tr('toastSavedBtn'));
        });
      }

      const enabledEl = byId('enabled');
      if (enabledEl) {
        enabledEl.addEventListener('change', () => {
          const turningOff = !enabledEl.checked;
          if (turningOff && api && api.storage && api.storage.local && typeof api.storage.local.get === 'function') {
            const ovKey = D.CHAT_OVERRIDES_KEY || 'gmah_chat_overrides_v1';
            api.storage.local.get([ovKey], (res) => {
              const map =
                typeof D.sanitizeChatOverridesMap === 'function'
                  ? D.sanitizeChatOverridesMap(res && res[ovKey])
                  : Object.assign({}, (res && res[ovKey]) || {});
              let changed = false;
              for (const k of Object.keys(map)) {
                if (map[k] && map[k].enabled === true) {
                  delete map[k].enabled;
                  if (typeof D.hasChatOverrideChanges === 'function' && !D.hasChatOverrideChanges(map[k])) {
                    delete map[k];
                  }
                  changed = true;
                }
              }
              if (changed) {
                api.storage.local.set({ [ovKey]: map });
              }
            });
          }
          saveSettings(null, enabledEl.checked ? tr('toastEnabledOn') : tr('toastEnabledOff'));
        });
      }

      const langEl = byId('language');
      if (langEl) {
        langEl.addEventListener('change', () => {
          const nextLang = D.resolveLanguage(langEl.value);
          saveSettings(
            Object.assign({}, readSettingsFromForm(), { language: nextLang }),
            D.t(nextLang, 'toastLangChanged')
          );
        });
      }

      const btnToggleTheme = byId('btnToggleTheme');
      if (btnToggleTheme) {
        btnToggleTheme.addEventListener('click', () => {
          const nextTheme = currentSettings.theme === 'light' ? 'dark' : 'light';
          saveSettings(
            Object.assign({}, readSettingsFromForm(), { theme: nextTheme }),
            nextTheme === 'light' ? tr('toastThemeLight') : tr('toastThemeDark')
          );
        });
      }

      const btnOpenGitHub = byId('btnOpenGitHub');
      if (btnOpenGitHub) {
        btnOpenGitHub.addEventListener('click', () => {
          const repoUrl = (D && D.GITHUB_REPO_URL) || 'https://github.com/ngiken/KenEasy-Gemini-MCP-Auto-Helper';
          if (api && api.tabs && typeof api.tabs.create === 'function') {
            try {
              api.tabs.create({ url: repoUrl });
              return;
            } catch (_) {}
          }
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            try {
              window.open(repoUrl, '_blank', 'noopener,noreferrer');
            } catch (_) {}
          }
        });
      }

      const btnOpenGuide = byId('btnOpenGuide');
      if (btnOpenGuide) {
        btnOpenGuide.addEventListener('click', () => {
          if (popupGuideMode === 'guide') {
            popupGuideMode = null;
          } else {
            popupGuideStep = 0;
            popupGuideMode = 'guide';
          }
          renderPopupGuide(currentSettings);
        });
      }

      const btnSilentAudioWhyPopup = byId('btnSilentAudioWhyPopup');
      if (btnSilentAudioWhyPopup) {
        btnSilentAudioWhyPopup.addEventListener('click', () => {
          const whyCard = byId('silentAudioWhyCard');
          if (!whyCard) return;
          whyCard.style.display = whyCard.style.display === 'none' || !whyCard.style.display ? 'flex' : 'none';
        });
      }

      const autoSyncToggleIds = [
        'autoAllow',
        'preferAlwaysAllow',
        'fallbackSingleAllow',
        'autoContinue',
        'autoTypeContinueWhenNoChip',
        'autoErrorRecoverEnabled',
        'autoBranchOnRepeatedError',
        'backgroundMode',
        'preventTabDiscard',
        'silentAudioKeepalive',
        'showHud',
        'stopOnCompletionCues',
        'stopOnStagnantOutput',
        'stopOnQuotaOrError',
        'humanPacingEnabled',
        'stallAlertEnabled',
        'stallAutoRecoverEnabled',
        'modelLockEnabled',
        'stopOnModelUnavailable'
      ];
      for (const id of autoSyncToggleIds) {
        const el = byId(id);
        if (el) {
          el.addEventListener('change', () => {
            const next = readSettingsFromForm();
            if (id === 'modelLockEnabled' && next.modelLockEnabled && !next.preferredModel) {
              const fallbackPreset = (Array.isArray(D.MODEL_PRESETS) && D.MODEL_PRESETS[0]) || 'Auto';
              next.preferredModel = fallbackPreset;
              const inp = byId('preferredModel');
              if (inp) inp.value = fallbackPreset;
            }
            if (id === 'silentAudioKeepalive' && next.silentAudioKeepalive && !next.backgroundMode) {
              next.backgroundMode = true;
              const bgEl = byId('backgroundMode');
              if (bgEl) bgEl.checked = true;
            }
            saveSettings(
              next,
              id === 'silentAudioKeepalive'
                ? tr(next.silentAudioKeepalive ? 'hudToastSilentAudioOnTitle' : 'hudToastSilentAudioOffTitle')
                : tr('toastSynced')
            );
          });
        }
      }

      const autoSyncFieldIds = [
        'maxContinuesPerTask',
        'dailyContinueLimit',
        'continueCooldownSec',
        'idleSettleSec',
        'missingChipContinueDelaySec',
        'missingChipContinuePrompt',
        'errorBranchThreshold',
        'maxErrorBranchesPerTask',
        'stallAlertMinutes',
        'stallAutoRecoverMinutes',
        'maxStallRecoveriesPerTask',
        'stallAutoRecoverPrompt',
        'preferredModel',
        'maxModelSwitchRetries',
        'customAlwaysAllowKeywords',
        'customContinueKeywords'
      ];
      for (const id of autoSyncFieldIds) {
        const el = byId(id);
        if (el) {
          el.addEventListener('change', () => {
            saveSettings(null, tr('toastSynced'));
          });
          el.addEventListener('input', () => {
            scheduleAutoSave();
          });
        }
      }

      const kwFilterInput = byId('keywordFilterInput');
      if (kwFilterInput) {
        kwFilterInput.addEventListener('input', () => {
          keywordFilterQuery = String(kwFilterInput.value || '');
          renderKeywordManager(currentSettings);
        });
      }

      const kwAddInput = byId('keywordAddInput');
      const btnAddKeyword = byId('btnAddKeyword');
      if (btnAddKeyword) {
        btnAddKeyword.addEventListener('click', () => {
          addKeywordToActiveGroup(kwAddInput ? kwAddInput.value : '');
        });
      }
      if (kwAddInput) {
        kwAddInput.addEventListener('keydown', (ev) => {
          if (ev && ev.key === 'Enter') {
            if (typeof ev.preventDefault === 'function') ev.preventDefault();
            addKeywordToActiveGroup(kwAddInput.value);
          }
        });
      }

      const btnRestoreGroupKeywords = byId('btnRestoreGroupKeywords');
      if (btnRestoreGroupKeywords) {
        btnRestoreGroupKeywords.addEventListener('click', () => {
          restoreDefaultsForActiveGroup();
        });
      }

      const btnSwitchModelNow = byId('btnSwitchModelNow');
      if (btnSwitchModelNow) {
        btnSwitchModelNow.addEventListener('click', () => {
          const target = D.sanitizeModelName(
            byId('preferredModel') ? byId('preferredModel').value : currentSettings.preferredModel,
            ''
          );
          if (!target) {
            showToast(tr('toastModelNoTarget'), true);
            return;
          }
          sendToActiveGeminiTab({ type: 'GMAH_FORCE_MODEL_SWITCH', model: target }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              if (
                (meta && meta.result && meta.result.reason === 'model_switcher_hidden_narrow') ||
                state.modelDeferredNarrow
              ) {
                showToast(tr('toastModelNarrowHidden'), true);
              } else {
                showToast(tr('toastModelSwitchTriggered', { model: target }));
              }
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnToggleNotif = byId('btnToggleNotif');
      if (btnToggleNotif) {
        btnToggleNotif.addEventListener('click', () => {
          const nextVal = !currentSettings.stallAlertEnabled;
          const check = byId('stallAlertEnabled');
          if (check) check.checked = nextVal;
          saveSettings(
            Object.assign({}, currentSettings, { stallAlertEnabled: nextVal }),
            nextVal ? tr('toastNotifOn') : tr('toastNotifOff')
          );
        });
      }

      const btnTestNotif = byId('btnTestNotif');
      if (btnTestNotif) {
        btnTestNotif.addEventListener('click', () => {
          if (!api || !api.runtime || typeof api.runtime.sendMessage !== 'function') {
            showToast(tr('toastTestNotifUnsupported'), true);
            return;
          }
          api.runtime.sendMessage({ type: 'GMAH_TEST_NOTIFICATION' }, (resp) => {
            const err = api.runtime && api.runtime.lastError;
            if (err || !resp || !resp.ok) {
              showToast(tr('toastTestNotifFailed'), true);
            } else {
              showToast(tr('toastTestNotifSent'));
            }
          });
        });
      }

      const btnDefaults = byId('btnDefaults');
      if (btnDefaults) {
        btnDefaults.addEventListener('click', () => {
          const restored = Object.assign({}, D.DEFAULT_SETTINGS, {
            language: currentSettings.language,
            theme: currentSettings.theme,
            onboardingCompleted: Boolean(currentSettings.onboardingCompleted)
          });
          saveSettings(restored, D.t(restored.language, 'toastDefaultsRestored'));
        });
      }

      for (const item of CHAT_TOGGLE_BINDINGS) {
        const el = byId(item.id);
        if (!el) continue;
        el.addEventListener('change', () => {
          sendToActiveGeminiTab(
            { type: 'GMAH_UPDATE_CHAT_OVERRIDE', override: { [item.key]: Boolean(el.checked) } },
            (state, meta) => {
              renderLiveStatus(state, meta);
              if (state) {
                showToast(tr('toastChatUpdated'));
              } else if (meta && meta.reason === 'needs_reload') {
                showToast(tr('toastNeedsReload'), true);
              } else {
                showToast(tr('toastNoGeminiTab'), true);
              }
            }
          );
        });
      }

      const btnResetChatOverride = byId('btnResetChatOverride');
      if (btnResetChatOverride) {
        btnResetChatOverride.addEventListener('click', () => {
          sendToActiveGeminiTab({ type: 'GMAH_RESET_CHAT_OVERRIDE' }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              showToast(tr('toastChatReset'));
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnChatEmergency = byId('btnChatEmergency');
      if (btnChatEmergency) {
        btnChatEmergency.addEventListener('click', () => {
          const isTripped = Boolean(
            currentTabState && currentTabState.circuitBreaker && currentTabState.circuitBreaker.tripped
          );
          const msgType = isTripped ? 'GMAH_RESET_BREAKER' : 'GMAH_EMERGENCY_STOP';
          sendToActiveGeminiTab({ type: msgType }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              showToast(isTripped ? tr('toastBreakerReset') : tr('toastEmergencyChatSent'), !isTripped);
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnEmergency = byId('btnEmergency');
      if (btnEmergency) {
        btnEmergency.addEventListener('click', () => {
          sendToActiveGeminiTab({ type: 'GMAH_EMERGENCY_STOP' }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              showToast(tr('toastEmergencyChatSent'), true);
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnEmergencyAll = byId('btnEmergencyAll');
      if (btnEmergencyAll) {
        btnEmergencyAll.addEventListener('click', () => {
          sendToGeminiTabs({ type: 'GMAH_EMERGENCY_STOP' }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              showToast(tr('toastEmergencyAllSent'), true);
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnForceRecover = byId('btnForceRecover');
      if (btnForceRecover) {
        btnForceRecover.addEventListener('click', () => {
          sendToActiveGeminiTab({ type: 'GMAH_FORCE_STALL_RECOVER' }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              showToast(tr('toastForceRecoverSent'));
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnResetBreaker = byId('btnResetBreaker');
      if (btnResetBreaker) {
        btnResetBreaker.addEventListener('click', () => {
          sendToActiveGeminiTab({ type: 'GMAH_RESET_BREAKER' }, (state, meta) => {
            renderLiveStatus(state, meta);
            if (state) {
              showToast(tr('toastBreakerReset'));
            } else if (meta && meta.reason === 'needs_reload') {
              showToast(tr('toastNeedsReload'), true);
            } else {
              showToast(tr('toastNoGeminiTab'), true);
            }
          });
        });
      }

      const btnResetStats = byId('btnResetStats');
      if (btnResetStats) {
        btnResetStats.addEventListener('click', () => {
          const fresh = D.createEmptyStats();
          if (api && api.storage && api.storage.local) {
            api.storage.local.set({ [D.STATS_KEY]: fresh }, () => {
              renderStats(fresh, readSettingsFromForm());
              showToast(tr('toastStatsReset'));
              sendToGeminiTabs({ type: 'GMAH_GET_STATE' }, (state, meta) => {
                renderLiveStatus(state, meta);
              });
            });
          }
        });
      }

      const btnResetHudPos = byId('btnResetHudPos');
      if (btnResetHudPos) {
        btnResetHudPos.addEventListener('click', () => {
          if (api && api.storage && api.storage.local && typeof api.storage.local.remove === 'function') {
            api.storage.local.remove(['gmah_hud_position']);
          }
          sendToGeminiTabs({ type: 'GMAH_RESET_HUD_POS' }, () => {
            showToast(tr('toastHudPosReset'));
          });
        });
      }
    }

    function renderPopupGuide(settings) {
      const card = byId('popupGuideCard');
      if (!card || !d || typeof d.createElement !== 'function') return;
      if (!popupGuideMode) {
        card.style.display = 'none';
        card.textContent = '';
        return;
      }

      const s = settings || currentSettings || D.DEFAULT_SETTINGS;
      const audioOn = Boolean(s.silentAudioKeepalive);
      card.style.display = 'flex';
      card.textContent = '';
      card.className = popupGuideMode === 'skip_audio' ? 'card popup-guide-card skip-spotlight' : 'card popup-guide-card';

      const mk = (tag, cls, txt) => {
        const node = d.createElement(tag);
        if (cls) node.className = cls;
        if (txt !== undefined && txt !== null) node.textContent = txt;
        return node;
      };

      if (popupGuideMode === 'skip_audio') {
        card.appendChild(mk('div', 'popup-guide-title', tr('guideSkipAudioBannerTitle')));
        card.appendChild(mk('p', 'popup-guide-body', tr('guideSkipAudioBannerBody')));
        const actions = mk('div', 'popup-guide-actions');
        const enableBtn = mk(
          'button',
          audioOn ? 'btn secondary btn-sm' : 'btn primary btn-sm',
          audioOn ? tr('guideSkipAudioAlreadyOnBtn') : tr('guideSkipAudioEnableBtn')
        );
        enableBtn.type = 'button';
        enableBtn.addEventListener('click', () => {
          popupGuideMode = null;
          if (!audioOn) {
            const next = Object.assign({}, readSettingsFromForm(), {
              silentAudioKeepalive: true,
              backgroundMode: true,
              onboardingCompleted: true
            });
            saveSettings(next, tr('hudToastSilentAudioOnTitle'));
          } else {
            renderPopupGuide(currentSettings);
          }
        });
        const whyBtn = mk('button', 'btn secondary btn-sm', tr('silentAudioWhyBtn'));
        whyBtn.type = 'button';
        whyBtn.addEventListener('click', () => {
          const whyCard = byId('silentAudioWhyCard');
          if (whyCard) whyCard.style.display = 'flex';
          popupGuideMode = null;
          renderPopupGuide(currentSettings);
        });
        const dismissBtn = mk('button', 'btn ghost btn-sm', tr('guideSkipAudioDismissBtn'));
        dismissBtn.type = 'button';
        dismissBtn.addEventListener('click', () => {
          popupGuideMode = null;
          renderPopupGuide(currentSettings);
        });
        actions.appendChild(enableBtn);
        actions.appendChild(whyBtn);
        if (!audioOn) {
          actions.appendChild(dismissBtn);
        }
        card.appendChild(actions);
        return;
      }

      const steps = [
        { title: tr('guideStep1Title'), body: tr('guideStep1Body') },
        { title: tr('guideStep2Title'), body: tr('guideStep2Body') },
        { title: tr('guideStep3Title'), body: tr('guideStep3Body'), isAudioStep: true },
        { title: tr('guideStep4Title'), body: tr('guideStep4Body') }
      ];
      const safeStep = Math.max(0, Math.min(steps.length - 1, popupGuideStep));
      popupGuideStep = safeStep;
      const cur = steps[safeStep];

      const topBar = mk('div', 'popup-guide-top');
      const topLeft = mk('div', 'popup-guide-top-left');
      topLeft.appendChild(mk('strong', 'popup-guide-title', tr('guideHeaderTitle')));
      topLeft.appendChild(
        mk('span', 'popup-guide-badge', tr('guideStepIndicator', { step: safeStep + 1, total: steps.length }))
      );
      const skipBtn = mk('button', 'btn ghost btn-xs', tr('guideSkipBtn'));
      skipBtn.type = 'button';
      skipBtn.addEventListener('click', () => {
        popupGuideMode = 'skip_audio';
        if (!currentSettings.onboardingCompleted) {
          saveSettings(Object.assign({}, readSettingsFromForm(), { onboardingCompleted: true }), null, { silent: true });
        } else {
          renderPopupGuide(currentSettings);
        }
      });
      topBar.appendChild(topLeft);
      topBar.appendChild(skipBtn);
      card.appendChild(topBar);

      card.appendChild(mk('div', 'popup-guide-title', cur.title));
      card.appendChild(mk('p', 'popup-guide-body', cur.body));

      const actions = mk('div', 'popup-guide-actions');
      if (cur.isAudioStep) {
        const audioBtn = mk(
          'button',
          audioOn ? 'btn secondary btn-sm' : 'btn primary btn-sm',
          audioOn ? tr('silentAudioToggleOffBtn') : tr('silentAudioToggleOnBtn')
        );
        audioBtn.type = 'button';
        audioBtn.addEventListener('click', () => {
          const next = Object.assign({}, readSettingsFromForm(), {
            silentAudioKeepalive: !audioOn,
            backgroundMode: !audioOn ? true : readSettingsFromForm().backgroundMode
          });
          saveSettings(next, tr(!audioOn ? 'hudToastSilentAudioOnTitle' : 'hudToastSilentAudioOffTitle'));
        });
        actions.appendChild(audioBtn);
      }

      const isLast = safeStep >= steps.length - 1;
      const nextBtn = mk('button', 'btn primary btn-sm', isLast ? tr('guideDoneBtn') : tr('guideNextBtn'));
      nextBtn.type = 'button';
      nextBtn.addEventListener('click', () => {
        if (isLast) {
          popupGuideMode = null;
          if (!currentSettings.onboardingCompleted) {
            saveSettings(Object.assign({}, readSettingsFromForm(), { onboardingCompleted: true }), null, { silent: true });
          } else {
            renderPopupGuide(currentSettings);
          }
        } else {
          popupGuideStep = safeStep + 1;
          renderPopupGuide(currentSettings);
        }
      });
      actions.appendChild(nextBtn);
      card.appendChild(actions);
    }

    function init() {
      bindEvents();
      loadInitial();
    }

    return {
      init,
      loadInitial,
      renderSettings,
      renderChatControl,
      renderStats,
      renderLiveStatus,
      readSettingsFromForm,
      saveSettings
    };
  }

  root.GMAH_POPUP = { createPopupController };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.GMAH_POPUP;
  }

  if (typeof document !== 'undefined' && document.getElementById('btnSave')) {
    const controller = createPopupController(document, typeof chrome !== 'undefined' ? chrome : null);
    controller.init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
