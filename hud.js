(function (root) {
  'use strict';

  const D =
    root.GMAH_DEFAULTS ||
    (typeof require === 'function' ? require('./defaults.js') : null);

  function createHud(callbacks) {
    const cb = callbacks || {};
    let container = null;
    let toastStack = null;
    const toastTimers = new Set();
    let els = {};
    let activePanel = null; // null | 'logs' | 'inspect' | 'model' | 'guide' | 'audio_why' | 'skip_audio'
    let guideStep = 0; // 0..3 (4-step quick guide, <=5 clicks)
    let editScope = 'chat'; // 'chat' | 'global'
    let currentState = null;
    let lastLogSignature = '';
    let lastRenderSignature = '';
    let lastMinimized = null;
    let lastLang = null;
    let docCleanup = null;

    const STORAGE_POS_KEY = 'gmah_hud_position';

    function getLang() {
      const lang = currentState && currentState.settings && currentState.settings.language;
      if (D && typeof D.resolveLanguage === 'function') {
        return D.resolveLanguage(lang);
      }
      return lang || 'zh-CN';
    }

    function tr(key, vars) {
      if (D && typeof D.t === 'function') {
        return D.t(getLang(), key, vars);
      }
      return key;
    }

    function getWindow() {
      if (typeof window !== 'undefined') return window;
      if (typeof globalThis !== 'undefined' && globalThis.window) return globalThis.window;
      return null;
    }

    function getLocalStorage() {
      try {
        if (typeof localStorage !== 'undefined') return localStorage;
        const win = getWindow();
        if (win && win.localStorage) return win.localStorage;
      } catch (_) {}
      return null;
    }

    function addClass(node, cls) {
      if (!node) return;
      if (node.classList && typeof node.classList.add === 'function') {
        node.classList.add(cls);
      } else {
        const cur = String(node.className || '');
        if (!cur.split(/\s+/).includes(cls)) {
          node.className = (cur + ' ' + cls).trim();
        }
      }
    }

    function removeClass(node, cls) {
      if (!node) return;
      if (node.classList && typeof node.classList.remove === 'function') {
        node.classList.remove(cls);
      } else {
        const cur = String(node.className || '');
        node.className = cur.split(/\s+/).filter((c) => c !== cls).join(' ');
      }
    }

    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (typeof text === 'string') node.textContent = text;
      return node;
    }

    function loadSavedPosition() {
      const ls = getLocalStorage();
      if (ls && typeof ls.getItem === 'function') {
        try {
          const raw = ls.getItem(STORAGE_POS_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.left === 'number' && typeof parsed.top === 'number') {
              return parsed;
            }
          }
        } catch (_) {}
      }
      return null;
    }

    function savePosition(pos) {
      if (!pos || typeof pos.left !== 'number' || typeof pos.top !== 'number') return;
      const ls = getLocalStorage();
      if (ls && typeof ls.setItem === 'function') {
        try {
          ls.setItem(STORAGE_POS_KEY, JSON.stringify(pos));
        } catch (_) {}
      }
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.set({ [STORAGE_POS_KEY]: pos });
        } catch (_) {}
      }
      if (cb && typeof cb.onPositionChange === 'function') {
        try {
          cb.onPositionChange(pos);
        } catch (_) {}
      }
    }

    function applyPosition(left, top) {
      if (!container) return { left: 0, top: 0 };
      const win = getWindow();
      const vv = win && win.visualViewport;
      const rawVw =
        vv && typeof vv.width === 'number' && vv.width > 0
          ? vv.width
          : win && typeof win.innerWidth === 'number'
            ? win.innerWidth
            : 1024;
      const rawVh =
        vv && typeof vv.height === 'number' && vv.height > 0
          ? vv.height
          : win && typeof win.innerHeight === 'number'
            ? win.innerHeight
            : 768;
      const vw = Math.round(rawVw);
      const vh = Math.round(rawVh);
      // Guard against Windows minimized viewport (0x0) snapping the HUD to top-left (0, 0)
      if (vw < 120 || vh < 120) {
        const curLeft = container.style.left ? parseFloat(container.style.left) : Math.round(Number(left) || 0);
        const curTop = container.style.top ? parseFloat(container.style.top) : Math.round(Number(top) || 0);
        return {
          left: Number.isFinite(curLeft) ? curLeft : 0,
          top: Number.isFinite(curTop) ? curTop : 0
        };
      }
      let r = null;
      try {
        if (container.getBoundingClientRect) r = container.getBoundingClientRect();
      } catch (_) {}
      if (!r) r = { width: 262, height: 290 };
      const width = Math.min(vw, (r && typeof r.width === 'number' && r.width > 0) ? r.width : 262);
      const height = Math.min(vh, (r && typeof r.height === 'number' && r.height > 0) ? r.height : 290);

      const maxLeft = Math.max(0, vw - width);
      const maxTop = Math.max(0, vh - height);

      const clampedLeft = Math.max(0, Math.min(maxLeft, Math.round(Number(left) || 0)));
      const clampedTop = Math.max(0, Math.min(maxTop, Math.round(Number(top) || 0)));

      container.style.left = clampedLeft + 'px';
      container.style.top = clampedTop + 'px';
      container.style.right = 'auto';
      container.style.bottom = 'auto';
      return { left: clampedLeft, top: clampedTop };
    }

    function ensureInViewport() {
      if (!container || !container.style.left || container.style.left === 'auto') return;
      if (!container.style.top || container.style.top === 'auto') return;
      const curLeft = parseFloat(container.style.left);
      const curTop = parseFloat(container.style.top);
      if (Number.isFinite(curLeft) && Number.isFinite(curTop)) {
        applyPosition(curLeft, curTop);
      }
    }

    let winListenersAttached = false;
    let cancelActiveDrag = () => {};

    function handleWinResize() {
      const w = getWindow();
      const vv = w && w.visualViewport;
      const vw = vv && typeof vv.width === 'number' ? vv.width : (w && w.innerWidth);
      const vh = vv && typeof vv.height === 'number' ? vv.height : (w && w.innerHeight);
      if (typeof vw === 'number' && typeof vh === 'number' && (vw < 120 || vh < 120)) return;
      ensureInViewport();
    }

    function handleWinBlur() {
      if (typeof cancelActiveDrag === 'function') {
        cancelActiveDrag();
      }
    }

    function attachWinListeners() {
      if (winListenersAttached) return;
      const win = getWindow();
      if (win && typeof win.addEventListener === 'function') {
        win.addEventListener('resize', handleWinResize);
        win.addEventListener('blur', handleWinBlur);
        win.addEventListener('pagehide', handleWinBlur);
        win.addEventListener('beforeunload', handleWinBlur);
        if (win.visualViewport && typeof win.visualViewport.addEventListener === 'function') {
          win.visualViewport.addEventListener('resize', handleWinResize);
        }
        winListenersAttached = true;
      }
    }

    function detachWinListeners() {
      if (!winListenersAttached) return;
      const win = getWindow();
      if (win && typeof win.removeEventListener === 'function') {
        win.removeEventListener('resize', handleWinResize);
        win.removeEventListener('blur', handleWinBlur);
        win.removeEventListener('pagehide', handleWinBlur);
        win.removeEventListener('beforeunload', handleWinBlur);
        if (win.visualViewport && typeof win.visualViewport.removeEventListener === 'function') {
          win.visualViewport.removeEventListener('resize', handleWinResize);
        }
      }
      winListenersAttached = false;
    }

    function mount() {
      if (container && container.isConnected) return container;
      if (docCleanup) {
        try { docCleanup(); } catch (_) {}
        docCleanup = null;
      }
      attachWinListeners();
      lastRenderSignature = '';
      lastLogSignature = '';
      lastMinimized = null;
      const existing = document.getElementById('gmah-hud');
      if (existing) existing.remove();

      container = el('div');
      container.id = 'gmah-hud';
      container.setAttribute('data-gmah-ignore', 'true');

      const card = el('div', 'gmah-card');

      // Header (Acts as draggable handle when left mouse button is pressed)
      const header = el('div', 'gmah-header');
      const title = el('div', 'gmah-title');
      const dot = el('span', 'gmah-dot');
      const titleText = el('span', '', tr('hudTitle'));
      const betaBadge = el('span', 'gmah-badge-beta', tr('betaBadge'));
      betaBadge.title = tr('betaBadgeTitle');
      title.appendChild(dot);
      title.appendChild(titleText);
      title.appendChild(betaBadge);
      title.title = tr('hudTitleTip');

      const headerActions = el('div', 'gmah-header-actions');

      const githubBtn = el('button', 'gmah-icon-btn gmah-github-btn', tr('githubBtnShort'));
      githubBtn.type = 'button';
      githubBtn.title = tr('githubBtnTitle');

      const guideBtn = el('button', 'gmah-icon-btn gmah-guide-btn', '📖');
      guideBtn.type = 'button';
      guideBtn.title = tr('guideBtnTitle');

      const langBtn = el('button', 'gmah-icon-btn gmah-lang-btn', tr('langLabel'));
      langBtn.type = 'button';
      langBtn.title = tr('langCycleTip');

      const themeBtn = el('button', 'gmah-icon-btn gmah-theme-btn', '☀');
      themeBtn.type = 'button';
      themeBtn.title = tr('themeToggleToLight');

      const minBtn = el('button', 'gmah-icon-btn', '−');
      minBtn.type = 'button';
      minBtn.title = tr('minBtnTitle');

      headerActions.appendChild(githubBtn);
      headerActions.appendChild(guideBtn);
      headerActions.appendChild(langBtn);
      headerActions.appendChild(themeBtn);
      headerActions.appendChild(minBtn);

      header.appendChild(title);
      header.appendChild(headerActions);

      // Body
      const body = el('div', 'gmah-body');

      // Scope Bar: Notion-style segmented switcher (This Chat vs Global) + Chat Label + Reset
      const scopeBar = el('div', 'gmah-scope-bar');
      const scopeTabs = el('div', 'gmah-scope-tabs');
      const btnScopeChat = el('button', 'gmah-scope-tab active', tr('scopeChat'));
      btnScopeChat.type = 'button';
      btnScopeChat.title = tr('scopeChatTip');
      const btnScopeGlobal = el('button', 'gmah-scope-tab', tr('scopeGlobal'));
      btnScopeGlobal.type = 'button';
      btnScopeGlobal.title = tr('scopeGlobalTip');
      scopeTabs.appendChild(btnScopeChat);
      scopeTabs.appendChild(btnScopeGlobal);

      const scopeMeta = el('div', 'gmah-scope-meta');
      const chatChip = el('span', 'gmah-chat-chip', tr('chatLabelNew'));
      const btnScopeReset = el('button', 'gmah-scope-reset', tr('scopeResetBtn'));
      btnScopeReset.type = 'button';
      btnScopeReset.title = tr('scopeResetTip');
      btnScopeReset.style.display = 'none';
      scopeMeta.appendChild(chatChip);
      scopeMeta.appendChild(btnScopeReset);

      scopeBar.appendChild(scopeTabs);
      scopeBar.appendChild(scopeMeta);

      // Row 1: Master toggle
      const rowMaster = el('div', 'gmah-row');
      const lblMasterWrap = el('span', 'gmah-row-label');
      const lblMaster = el('span', '', tr('hudRowMaster'));
      const dotMasterCustom = el('span', 'gmah-override-dot');
      lblMasterWrap.appendChild(lblMaster);
      lblMasterWrap.appendChild(dotMasterCustom);
      rowMaster.appendChild(lblMasterWrap);
      const btnMaster = el('button', 'gmah-pill');
      btnMaster.type = 'button';
      rowMaster.appendChild(btnMaster);

      // Row 2: Auto Allow
      const rowAllow = el('div', 'gmah-row');
      const lblAllowWrap = el('span', 'gmah-row-label');
      const lblAllow = el('span', '', tr('hudRowAllow'));
      const dotAllowCustom = el('span', 'gmah-override-dot');
      lblAllowWrap.appendChild(lblAllow);
      lblAllowWrap.appendChild(dotAllowCustom);
      rowAllow.appendChild(lblAllowWrap);
      const btnAllow = el('button', 'gmah-pill');
      btnAllow.type = 'button';
      rowAllow.appendChild(btnAllow);

      // Row 3: Auto Continue
      const rowContinue = el('div', 'gmah-row');
      const lblContinueWrap = el('span', 'gmah-row-label');
      const lblContinue = el('span', '', tr('hudRowContinue'));
      const dotContinueCustom = el('span', 'gmah-override-dot');
      lblContinueWrap.appendChild(lblContinue);
      lblContinueWrap.appendChild(dotContinueCustom);
      rowContinue.appendChild(lblContinueWrap);
      const btnContinue = el('button', 'gmah-pill');
      btnContinue.type = 'button';
      rowContinue.appendChild(btnContinue);

      // Row 4: Background Mode
      const rowBackground = el('div', 'gmah-row');
      const lblBackgroundWrap = el('span', 'gmah-row-label');
      const lblBackground = el('span', '', tr('hudRowBackground'));
      const dotBackgroundCustom = el('span', 'gmah-override-dot');
      lblBackgroundWrap.appendChild(lblBackground);
      lblBackgroundWrap.appendChild(dotBackgroundCustom);
      rowBackground.appendChild(lblBackgroundWrap);
      const btnBackground = el('button', 'gmah-pill');
      btnBackground.type = 'button';
      rowBackground.appendChild(btnBackground);

      // Row 5: Silent Audio Anti-Freeze Keepalive + "?" Why Audio Explainer Button
      const rowSilentAudio = el('div', 'gmah-row');
      const lblSilentAudioWrap = el('span', 'gmah-row-label');
      const lblSilentAudio = el('span', '', tr('hudRowSilentAudio'));
      const dotSilentAudioCustom = el('span', 'gmah-override-dot');
      lblSilentAudioWrap.appendChild(lblSilentAudio);
      lblSilentAudioWrap.appendChild(dotSilentAudioCustom);
      rowSilentAudio.appendChild(lblSilentAudioWrap);
      const silentAudioControls = el('div', 'gmah-row-controls');
      const btnSilentAudioWhy = el('button', 'gmah-pill gmah-audio-why-btn', tr('silentAudioWhyBtnShort'));
      btnSilentAudioWhy.type = 'button';
      btnSilentAudioWhy.title = tr('silentAudioWhyTip');
      const btnSilentAudio = el('button', 'gmah-pill');
      btnSilentAudio.type = 'button';
      silentAudioControls.appendChild(btnSilentAudioWhy);
      silentAudioControls.appendChild(btnSilentAudio);
      rowSilentAudio.appendChild(silentAudioControls);

      // Row 5: Default Model Lock Toggle + Preset Model Picker Trigger
      const rowModelLock = el('div', 'gmah-row');
      const lblModelLockWrap = el('span', 'gmah-row-label');
      const lblModelLock = el('span', '', tr('hudRowModelLock'));
      const dotModelLockCustom = el('span', 'gmah-override-dot');
      lblModelLockWrap.appendChild(lblModelLock);
      lblModelLockWrap.appendChild(dotModelLockCustom);
      rowModelLock.appendChild(lblModelLockWrap);
      const modelLockControls = el('div', 'gmah-row-controls');
      const btnModelPick = el('button', 'gmah-pill gmah-pill-action gmah-model-pick', tr('modelUnset'));
      btnModelPick.type = 'button';
      btnModelPick.title = tr('modelPickTip');
      const btnModelLock = el('button', 'gmah-pill');
      btnModelLock.type = 'button';
      modelLockControls.appendChild(btnModelPick);
      modelLockControls.appendChild(btnModelLock);
      rowModelLock.appendChild(modelLockControls);

      // Row 6: Auto-Branch on >10 Consecutive Errors Toggle (opt-in, default OFF)
      const rowErrorBranch = el('div', 'gmah-row');
      const lblErrorBranchWrap = el('span', 'gmah-row-label');
      const lblErrorBranch = el('span', '', tr('hudRowErrorBranch'));
      const dotErrorBranchCustom = el('span', 'gmah-override-dot');
      lblErrorBranchWrap.appendChild(lblErrorBranch);
      lblErrorBranchWrap.appendChild(dotErrorBranchCustom);
      rowErrorBranch.appendChild(lblErrorBranchWrap);
      const btnErrorBranch = el('button', 'gmah-pill');
      btnErrorBranch.type = 'button';
      rowErrorBranch.appendChild(btnErrorBranch);

      // Live connection / wait elapsed timer bar (shown when waiting/connecting, with inline Resume Now action)
      const waitBar = el('div', 'gmah-wait-bar');
      waitBar.style.display = 'none';
      const waitText = el('span', 'gmah-wait-text', '');
      const btnForceRecover = el('button', 'gmah-pill gmah-pill-action gmah-wait-recover', tr('btnForceRecover'));
      btnForceRecover.type = 'button';
      btnForceRecover.title = tr('btnForceRecoverTip', {
        prompt: (D && D.DEFAULT_SETTINGS && D.DEFAULT_SETTINGS.stallAutoRecoverPrompt) || '继续，刚才mcp连接断开了'
      });
      waitBar.appendChild(waitText);
      waitBar.appendChild(btnForceRecover);

      // Status box
      const statusBox = el('div', 'gmah-status', tr('hudInit'));
      statusBox.style.whiteSpace = 'pre-line';

      // Action buttons: Emergency Stop · Detailed Settings (opens top-right popup) · Logs
      const actions = el('div', 'gmah-actions');
      const btnEmergency = el('button', 'gmah-action-stop', tr('btnEmergency'));
      btnEmergency.type = 'button';
      const btnDetailedSettings = el('button', 'gmah-action-settings', `⚙ ${tr('btnDetailedSettings')}`);
      btnDetailedSettings.type = 'button';
      btnDetailedSettings.title = tr('btnDetailedSettingsTip');
      const btnLogs = el('button', '', tr('btnLogs'));
      btnLogs.type = 'button';
      actions.appendChild(btnEmergency);
      actions.appendChild(btnDetailedSettings);
      actions.appendChild(btnLogs);

      // Collapsible Panel
      const panel = el('div', 'gmah-panel');

      body.appendChild(scopeBar);
      body.appendChild(rowMaster);
      body.appendChild(rowAllow);
      body.appendChild(rowContinue);
      body.appendChild(rowBackground);
      body.appendChild(rowSilentAudio);
      body.appendChild(rowModelLock);
      body.appendChild(rowErrorBranch);
      body.appendChild(waitBar);
      body.appendChild(statusBox);
      body.appendChild(actions);
      body.appendChild(panel);

      card.appendChild(header);
      card.appendChild(body);
      container.appendChild(card);

      // Dragging logic: strictly requires pressing left mouse button on header
      let isPointerDown = false;
      let isDragging = false;
      let hasDragged = false;
      let activeInputMode = null; // null | 'pointer' | 'mouse'
      let activePointerId = null;
      let hasDraggedResetTimer = null;
      let startPointerX = 0;
      let startPointerY = 0;
      let startElemLeft = 0;
      let startElemTop = 0;
      let lastHandledDragEvent = null;

      function isDuplicateEvent(e) {
        if (!e) return false;
        if (lastHandledDragEvent === e) return true;
        lastHandledDragEvent = e;
        return false;
      }

      function getEventCoords(e) {
        const clientX = e && e.clientX !== undefined ? e.clientX : (e && e.pageX !== undefined ? e.pageX : 0);
        const clientY = e && e.clientY !== undefined ? e.clientY : (e && e.pageY !== undefined ? e.pageY : 0);
        return { x: clientX, y: clientY };
      }

      function isInteractiveControl(target) {
        let cur = target;
        while (cur && cur !== header) {
          const tag = cur.tagName ? String(cur.tagName).toUpperCase() : '';
          if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'A') {
            return true;
          }
          cur = cur.parentNode || cur.parentElement || null;
        }
        return false;
      }

      function releaseCaptureSafe(pointerId) {
        if (pointerId !== null && typeof header.releasePointerCapture === 'function') {
          try {
            header.releasePointerCapture(pointerId);
          } catch (_) {}
        }
      }

      function onDragStart(mode, e) {
        if (!e) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (activeInputMode && activeInputMode !== mode) return;
        if (isInteractiveControl(e.target)) return;

        if (hasDraggedResetTimer) {
          clearTimeout(hasDraggedResetTimer);
          hasDraggedResetTimer = null;
        }

        const coords = getEventCoords(e);
        startPointerX = coords.x;
        startPointerY = coords.y;
        isPointerDown = true;
        isDragging = false;
        hasDragged = false;
        activeInputMode = mode;
        activePointerId = e.pointerId !== undefined ? e.pointerId : null;

        let rect = null;
        try {
          if (container.getBoundingClientRect) rect = container.getBoundingClientRect();
        } catch (_) {}
        if (!rect) rect = { width: 262, height: 290 };
        const win = getWindow();
        const vw = (win && typeof win.innerWidth === 'number') ? win.innerWidth : 1024;
        const vh = (win && typeof win.innerHeight === 'number') ? win.innerHeight : 768;
        const w = (rect && rect.width) || 262;
        const h = (rect && rect.height) || 290;

        if (container.style.left && container.style.left !== 'auto') {
          startElemLeft = parseFloat(container.style.left) || 0;
        } else if (rect.left !== undefined) {
          startElemLeft = rect.left;
        } else {
          startElemLeft = vw - w - 18;
        }

        if (container.style.top && container.style.top !== 'auto') {
          startElemTop = parseFloat(container.style.top) || 0;
        } else if (rect.top !== undefined) {
          startElemTop = rect.top;
        } else {
          startElemTop = vh - h - 84;
        }
      }

      function onDragMove(mode, e) {
        if (!isPointerDown || !e || isDuplicateEvent(e)) return;
        if (activeInputMode && activeInputMode !== mode) return;
        if (typeof e.buttons === 'number' && (e.buttons & 1) === 0) {
          // Left button was released off-screen: finalize at current HUD coordinates without jumping
          const capturedId = activePointerId;
          const wasDragging = isDragging;
          isPointerDown = false;
          isDragging = false;
          activeInputMode = null;
          activePointerId = null;
          if (wasDragging) {
            const curLeft = parseFloat(container.style.left);
            const curTop = parseFloat(container.style.top);
            if (Number.isFinite(curLeft) && Number.isFinite(curTop)) {
              savePosition({ left: curLeft, top: curTop });
            }
            removeClass(container, 'gmah-dragging');
            hasDragged = true;
            hasDraggedResetTimer = setTimeout(() => {
              hasDragged = false;
              hasDraggedResetTimer = null;
            }, 250);
          }
          releaseCaptureSafe(capturedId);
          return;
        }

        const coords = getEventCoords(e);
        const dx = coords.x - startPointerX;
        const dy = coords.y - startPointerY;

        if (!isDragging) {
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            isDragging = true;
            hasDragged = true;
            addClass(container, 'gmah-dragging');
            // Capture pointer ONLY once drag threshold is exceeded so regular clicks hit title/buttons normally
            if (mode === 'pointer' && activePointerId !== null && typeof header.setPointerCapture === 'function') {
              try {
                header.setPointerCapture(activePointerId);
              } catch (_) {}
            }
          }
        }

        if (isDragging) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          applyPosition(startElemLeft + dx, startElemTop + dy);
        }
      }

      function onDragEnd(mode, e) {
        if (isDuplicateEvent(e)) return;
        if (activeInputMode && activeInputMode !== mode) return;
        if (!isPointerDown && !isDragging) return;

        const wasDragging = isDragging;
        const capturedId = activePointerId;
        isPointerDown = false;
        isDragging = false;
        activeInputMode = null;
        activePointerId = null;

        if (wasDragging) {
          const coords = getEventCoords(e);
          const dx = coords.x - startPointerX;
          const dy = coords.y - startPointerY;
          const finalPos = applyPosition(startElemLeft + dx, startElemTop + dy);
          savePosition(finalPos);
          removeClass(container, 'gmah-dragging');
          hasDragged = true;
          hasDraggedResetTimer = setTimeout(() => {
            hasDragged = false;
            hasDraggedResetTimer = null;
          }, 250);
        }
        releaseCaptureSafe(capturedId);
      }

      cancelActiveDrag = function() {
        if (!isPointerDown && !isDragging) return;
        const capturedId = activePointerId;
        const wasDragging = isDragging;
        isPointerDown = false;
        isDragging = false;
        hasDragged = false;
        activeInputMode = null;
        activePointerId = null;
        if (wasDragging && container && container.style) {
          const curLeft = parseFloat(container.style.left);
          const curTop = parseFloat(container.style.top);
          if (Number.isFinite(curLeft) && Number.isFinite(curTop)) {
            savePosition({ left: curLeft, top: curTop });
          }
        }
        removeClass(container, 'gmah-dragging');
        releaseCaptureSafe(capturedId);
        ensureInViewport();
      };

      const onHeaderPointerDown = (e) => onDragStart('pointer', e);
      const onHeaderPointerMove = (e) => onDragMove('pointer', e);
      const onHeaderPointerUp = (e) => onDragEnd('pointer', e);
      const onHeaderPointerCancel = () => cancelActiveDrag();
      const onHeaderMouseDown = (e) => onDragStart('mouse', e);
      const onHeaderMouseMove = (e) => onDragMove('mouse', e);
      const onHeaderMouseUp = (e) => onDragEnd('mouse', e);

      header.addEventListener('pointerdown', onHeaderPointerDown);
      header.addEventListener('pointermove', onHeaderPointerMove);
      header.addEventListener('pointerup', onHeaderPointerUp);
      header.addEventListener('pointercancel', onHeaderPointerCancel);
      header.addEventListener('mousedown', onHeaderMouseDown);
      header.addEventListener('mousemove', onHeaderMouseMove);
      header.addEventListener('mouseup', onHeaderMouseUp);

      function handleDocPointerMove(e) {
        if (isPointerDown) onDragMove('pointer', e);
      }
      function handleDocPointerUp(e) {
        if (isPointerDown || isDragging) onDragEnd('pointer', e);
      }
      function handleDocMouseMove(e) {
        if (isPointerDown) onDragMove('mouse', e);
      }
      function handleDocMouseUp(e) {
        if (isPointerDown || isDragging) onDragEnd('mouse', e);
      }
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('pointermove', handleDocPointerMove);
        document.addEventListener('pointerup', handleDocPointerUp);
        document.addEventListener('pointercancel', cancelActiveDrag);
        document.addEventListener('mousemove', handleDocMouseMove);
        document.addEventListener('mouseup', handleDocMouseUp);
      }

      docCleanup = () => {
        if (hasDraggedResetTimer) {
          clearTimeout(hasDraggedResetTimer);
          hasDraggedResetTimer = null;
        }
        if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
          document.removeEventListener('pointermove', handleDocPointerMove);
          document.removeEventListener('pointerup', handleDocPointerUp);
          document.removeEventListener('pointercancel', cancelActiveDrag);
          document.removeEventListener('mousemove', handleDocMouseMove);
          document.removeEventListener('mouseup', handleDocMouseUp);
        }
      };

      // Event bindings
      function handleToggleMin(e) {
        if (hasDragged || isDragging) {
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          return;
        }
        if (cb.onToggleMinimize) cb.onToggleMinimize();
      }
      title.addEventListener('click', handleToggleMin);
      minBtn.addEventListener('click', handleToggleMin);

      themeBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (cb.onToggleTheme) cb.onToggleTheme();
      });
      langBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (cb.onCycleLanguage) cb.onCycleLanguage();
      });
      githubBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (cb.onOpenGitHub) {
          cb.onOpenGitHub();
        } else {
          const url = (D && D.GITHUB_REPO_URL) || 'https://github.com/ngiken/KenEasy-Gemini-MCP-Auto-Helper';
          const win = getWindow();
          if (win && typeof win.open === 'function') {
            try { win.open(url, '_blank', 'noopener,noreferrer'); } catch (_) {}
          }
        }
      });
      guideBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (currentState && currentState.settings && currentState.settings.hudMinimized && cb.onToggleMinimize) {
          cb.onToggleMinimize();
        }
        if (activePanel === 'guide') {
          activePanel = null;
        } else {
          guideStep = 0;
          activePanel = 'guide';
        }
        renderPanel();
      });

      btnScopeChat.addEventListener('click', () => {
        if (editScope === 'chat') return;
        editScope = 'chat';
        lastRenderSignature = '';
        if (currentState) update(currentState);
      });
      btnScopeGlobal.addEventListener('click', () => {
        if (editScope === 'global') return;
        editScope = 'global';
        lastRenderSignature = '';
        if (currentState) update(currentState);
      });
      btnScopeReset.addEventListener('click', () => {
        if (cb.onResetChatOverride) cb.onResetChatOverride();
      });

      btnMaster.addEventListener('click', () => {
        if (cb.onToggleEnabled) cb.onToggleEnabled(editScope);
      });
      btnAllow.addEventListener('click', () => {
        if (cb.onToggleAllow) cb.onToggleAllow(editScope);
      });
      btnContinue.addEventListener('click', () => {
        if (cb.onToggleContinue) cb.onToggleContinue(editScope);
      });
      btnBackground.addEventListener('click', () => {
        if (cb.onToggleBackground) cb.onToggleBackground(editScope);
      });
      btnSilentAudio.addEventListener('click', () => {
        if (cb.onToggleSilentAudio) cb.onToggleSilentAudio(undefined, editScope);
      });
      btnSilentAudioWhy.addEventListener('click', () => {
        activePanel = activePanel === 'audio_why' ? null : 'audio_why';
        renderPanel();
      });
      btnForceRecover.addEventListener('click', () => {
        if (cb.onForceStallRecover) cb.onForceStallRecover();
      });
      btnModelLock.addEventListener('click', () => {
        if (cb.onToggleModelLock) cb.onToggleModelLock(editScope);
      });
      btnModelPick.addEventListener('click', () => {
        activePanel = activePanel === 'model' ? null : 'model';
        renderPanel();
      });
      btnErrorBranch.addEventListener('click', () => {
        if (cb.onToggleErrorBranch) cb.onToggleErrorBranch(editScope);
      });
      btnEmergency.addEventListener('click', () => {
        if (currentState && currentState.circuitBreaker && currentState.circuitBreaker.tripped) {
          if (cb.onResetBreaker) cb.onResetBreaker();
        } else if (cb.onEmergencyStop) {
          cb.onEmergencyStop();
        }
      });
      btnDetailedSettings.addEventListener('click', () => {
        if (cb.onOpenDetailedSettings) cb.onOpenDetailedSettings();
      });
      btnLogs.addEventListener('click', () => {
        activePanel = activePanel === 'logs' ? null : 'logs';
        renderPanel();
      });

      els = {
        card,
        header,
        dot,
        title,
        titleText,
        betaBadge,
        githubBtn,
        guideBtn,
        langBtn,
        themeBtn,
        minBtn,
        body,
        scopeBar,
        btnScopeChat,
        btnScopeGlobal,
        chatChip,
        btnScopeReset,
        rowMaster,
        lblMaster,
        dotMasterCustom,
        btnMaster,
        rowAllow,
        lblAllow,
        dotAllowCustom,
        btnAllow,
        rowContinue,
        lblContinue,
        dotContinueCustom,
        btnContinue,
        rowBackground,
        lblBackground,
        dotBackgroundCustom,
        btnBackground,
        rowSilentAudio,
        lblSilentAudio,
        dotSilentAudioCustom,
        btnSilentAudioWhy,
        btnSilentAudio,
        btnForceRecover,
        rowModelLock,
        lblModelLock,
        dotModelLockCustom,
        btnModelPick,
        btnModelLock,
        rowErrorBranch,
        lblErrorBranch,
        dotErrorBranchCustom,
        btnErrorBranch,
        waitBar,
        waitText,
        statusBox,
        btnEmergency,
        btnDetailedSettings,
        btnLogs,
        panel
      };

      (document.body || document.documentElement).appendChild(container);

      // Restore saved position
      const savedPos = (cb && cb.initialPosition) || loadSavedPosition();
      if (savedPos && typeof savedPos.left === 'number' && typeof savedPos.top === 'number') {
        applyPosition(savedPos.left, savedPos.top);
      }
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.get([STORAGE_POS_KEY], (res) => {
            if (isDragging || isPointerDown) return;
            if (res && res[STORAGE_POS_KEY] && typeof res[STORAGE_POS_KEY].left === 'number') {
              applyPosition(res[STORAGE_POS_KEY].left, res[STORAGE_POS_KEY].top);
            }
          });
        } catch (_) {}
      }

      if (currentState) update(currentState);
      return container;
    }

    function renderPanel() {
      if (els.btnLogs) {
        els.btnLogs.className = activePanel === 'logs' ? 'gmah-action-active' : '';
      }
      if (els.btnInspect) {
        els.btnInspect.className = activePanel === 'inspect' ? 'gmah-action-active' : '';
      }
      if (!els.panel) return;
      if (!activePanel) {
        els.panel.className = 'gmah-panel';
        els.panel.textContent = '';
        return;
      }

      els.panel.className = 'gmah-panel open';
      els.panel.textContent = '';

      if (activePanel === 'logs') {
        const logs = (currentState && currentState.logs) || [];
        if (logs.length > 0 && cb.onClearLogs) {
          const toolbar = el('div', 'gmah-panel-toolbar');
          const countLabel = el('span', 'gmah-panel-meta', `${tr('btnLogs')} (${logs.length})`);
          const clearBtn = el('button', 'gmah-panel-mini-btn', tr('logsClearBtn'));
          clearBtn.type = 'button';
          clearBtn.addEventListener('click', () => {
            if (cb.onClearLogs) cb.onClearLogs();
          });
          toolbar.appendChild(countLabel);
          toolbar.appendChild(clearBtn);
          els.panel.appendChild(toolbar);
        }
        if (logs.length === 0) {
          els.panel.appendChild(el('div', 'gmah-log-item', tr('logsEmpty')));
        } else {
          for (const item of logs) {
            els.panel.appendChild(el('div', 'gmah-log-item', `[${item.time}] ${item.message}`));
          }
        }
        ensureInViewport();
        return;
      }

      if (activePanel === 'inspect') {
        const candidates = cb.onInspectButtons ? cb.onInspectButtons() : [];
        const toolbar = el('div', 'gmah-panel-toolbar');
        const hint = el(
          'span',
          'gmah-panel-meta',
          candidates.length > 0
            ? tr('inspectFound', { count: candidates.length })
            : tr('inspectNone')
        );
        const refreshBtn = el('button', 'gmah-panel-mini-btn', tr('inspectRefreshBtn'));
        refreshBtn.type = 'button';
        refreshBtn.addEventListener('click', () => renderPanel());
        toolbar.appendChild(hint);
        toolbar.appendChild(refreshBtn);
        els.panel.appendChild(toolbar);

        for (const item of candidates) {
          const wrap = el('div', 'gmah-log-item');
          const labelSpan = el('span', '', `「${item.text}」 `);
          wrap.appendChild(labelSpan);

          const addAllow = el('button', 'gmah-inspect-btn', tr('inspectAddAllow'));
          addAllow.type = 'button';
          addAllow.addEventListener('click', () => {
            if (cb.onAddKeyword) cb.onAddKeyword('allow', item.text);
            addAllow.textContent = tr('inspectAddedAllow');
            addAllow.disabled = true;
          });

          const addCont = el('button', 'gmah-inspect-btn', tr('inspectAddCont'));
          addCont.type = 'button';
          addCont.addEventListener('click', () => {
            if (cb.onAddKeyword) cb.onAddKeyword('continue', item.text);
            addCont.textContent = tr('inspectAddedCont');
            addCont.disabled = true;
          });

          wrap.appendChild(addAllow);
          wrap.appendChild(addCont);
          els.panel.appendChild(wrap);
        }
        ensureInViewport();
        return;
      }

      if (activePanel === 'model') {
        const s = (currentState && currentState.settings) || {};
        const g = (currentState && currentState.globalSettings) || s;
        const effectiveScope = currentState && currentState.isNonChatPage ? 'global' : editScope;
        const view = effectiveScope === 'global' ? g : s;
        const prefModel = view.preferredModel || '';
        const prefLevel = view.preferredThinkingLevel || '';
        const effectivePrefLevel =
          prefModel && prefLevel && D && typeof D.normalizeThinkingLevelForModel === 'function'
            ? D.normalizeThinkingLevelForModel(prefModel, prefLevel)
            : prefLevel;
        const targetDisplay = prefModel
          ? (effectivePrefLevel ? `${prefModel} · ${effectivePrefLevel}` : prefModel)
          : '';
        const detected = (currentState && currentState.detectedModel) || '';
        const detectedLevel = (currentState && currentState.detectedThinkingLevel) || '';
        const detectedHasLevel = Boolean(
          detected &&
            detectedLevel &&
            D &&
            typeof D.isThinkingLevelMatch === 'function' &&
            D.isThinkingLevelMatch(detected, detectedLevel)
        );
        const currentDisplay = detected
          ? (detectedLevel && !detectedHasLevel ? `${detected} · ${detectedLevel}` : detected)
          : targetDisplay;
        const isNarrowPaused = Boolean(currentState && currentState.modelDeferredNarrow);
        const isMismatch = Boolean(view.modelLockEnabled && currentState && currentState.modelMismatchActive);
        const presets = (D && Array.isArray(D.MODEL_PRESETS) ? D.MODEL_PRESETS : ['Auto', '4 Hydrogen', '4 Neon', '4 Carbon', '4 Argon']);
        const supportedLevels =
          D && typeof D.getSupportedThinkingLevels === 'function'
            ? D.getSupportedThinkingLevels(prefModel)
            : (D && Array.isArray(D.THINKING_LEVEL_PRESETS) ? D.THINKING_LEVEL_PRESETS : ['Low', 'Medium', 'High', 'XHigh']);

        // Clear status summary bar at top of model panel (locked target + thinking level vs active detected model)
        const stateText = !prefModel
          ? tr('hudModelStateUnset')
          : isNarrowPaused
            ? tr('hudModelStateNarrow', { target: targetDisplay })
            : isMismatch
              ? tr('hudModelStateLockedMismatch', { target: targetDisplay, current: currentDisplay || '?' })
              : tr('hudModelStateLockedMatch', { target: targetDisplay, current: currentDisplay || targetDisplay });
        const stateBar = el(
          'div',
          !prefModel
            ? 'gmah-model-state'
            : (isMismatch || isNarrowPaused ? 'gmah-model-state warn' : 'gmah-model-state ok'),
          stateText
        );
        els.panel.appendChild(stateBar);

        const toolbar = el('div', 'gmah-panel-toolbar');
        const hintLabel = el('span', 'gmah-panel-meta', tr('modelPanelPresetsLabel'));
        const switchNowBtn = el('button', 'gmah-panel-mini-btn gmah-model-save', tr('modelPanelSwitchNowBtn'));
        switchNowBtn.type = 'button';
        switchNowBtn.addEventListener('click', () => {
          if (cb.onForceModelSwitch) cb.onForceModelSwitch();
        });
        toolbar.appendChild(hintLabel);
        toolbar.appendChild(switchNowBtn);
        els.panel.appendChild(toolbar);

        const chipWrap = el('div', 'gmah-model-chips');
        for (const name of presets) {
          const isSelected = Boolean(prefModel && name.toLowerCase() === prefModel.toLowerCase());
          const chip = el('button', isSelected ? 'gmah-model-chip active' : 'gmah-model-chip', name);
          chip.type = 'button';
          chip.addEventListener('click', () => {
            if (cb.onSetPreferredModel) cb.onSetPreferredModel(name, effectiveScope);
          });
          chipWrap.appendChild(chip);
        }
        els.panel.appendChild(chipWrap);

        if (supportedLevels.length > 0) {
          const levelLabel = el('div', 'gmah-panel-meta gmah-model-chips-label', tr('lblThinkingLevel'));
          els.panel.appendChild(levelLabel);
          const levelWrap = el('div', 'gmah-thinking-chips');
          const anyBtn = el('button', !prefLevel ? 'gmah-thinking-chip active' : 'gmah-thinking-chip', tr('thinkingLevelAuto'));
          anyBtn.type = 'button';
          anyBtn.addEventListener('click', () => {
            if (cb.onSetPreferredThinkingLevel) cb.onSetPreferredThinkingLevel('', effectiveScope);
          });
          levelWrap.appendChild(anyBtn);
          for (const lvl of supportedLevels) {
            const isLvlSelected = Boolean(prefLevel && lvl.toLowerCase() === prefLevel.toLowerCase());
            const lvlChip = el('button', isLvlSelected ? 'gmah-thinking-chip active' : 'gmah-thinking-chip', lvl);
            lvlChip.type = 'button';
            lvlChip.addEventListener('click', () => {
              if (cb.onSetPreferredThinkingLevel) cb.onSetPreferredThinkingLevel(lvl, effectiveScope);
            });
            levelWrap.appendChild(lvlChip);
          }
          els.panel.appendChild(levelWrap);
        } else {
          const autoHint = el('div', 'gmah-panel-meta gmah-model-hint', tr('thinkingLevelUnsupportedHint'));
          els.panel.appendChild(autoHint);
        }

        const note = el('div', 'gmah-panel-meta gmah-model-hint', tr('modelPresetHint'));
        els.panel.appendChild(note);
        ensureInViewport();
        return;
      }

      if (activePanel === 'audio_why') {
        const s = (currentState && currentState.settings) || {};
        const g = (currentState && currentState.globalSettings) || s;
        const effectiveScope = currentState && currentState.isNonChatPage ? 'global' : editScope;
        const view = effectiveScope === 'global' ? g : s;
        const audioOn = Boolean(view.silentAudioKeepalive);
        const box = el('div', 'gmah-audio-why-card');
        box.appendChild(el('div', 'gmah-audio-why-title', tr('silentAudioWhyTitle')));
        box.appendChild(el('div', 'gmah-audio-why-lead', tr('silentAudioWhyLead')));
        box.appendChild(el('div', 'gmah-audio-why-body', tr('silentAudioWhyBody1')));
        box.appendChild(el('div', 'gmah-audio-why-body', tr('silentAudioWhyBody2')));

        const btnRow = el('div', 'gmah-guide-actions');
        const toggleBtn = el(
          'button',
          audioOn ? 'gmah-panel-mini-btn' : 'gmah-panel-mini-btn gmah-guide-primary-btn',
          audioOn ? tr('silentAudioToggleOffBtn') : tr('silentAudioToggleOnBtn')
        );
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', () => {
          if (cb.onToggleSilentAudio) cb.onToggleSilentAudio(!audioOn, effectiveScope);
        });
        const okBtn = el('button', 'gmah-panel-mini-btn', tr('silentAudioGotItBtn'));
        okBtn.type = 'button';
        okBtn.addEventListener('click', () => {
          activePanel = null;
          renderPanel();
        });
        btnRow.appendChild(toggleBtn);
        btnRow.appendChild(okBtn);
        box.appendChild(btnRow);
        els.panel.appendChild(box);
        ensureInViewport();
        return;
      }

      if (activePanel === 'guide') {
        const s = (currentState && currentState.settings) || {};
        const g = (currentState && currentState.globalSettings) || s;
        const effectiveScope = currentState && currentState.isNonChatPage ? 'global' : editScope;
        const view = effectiveScope === 'global' ? g : s;
        const audioOn = Boolean(view.silentAudioKeepalive);
        const steps = [
          { title: tr('guideStep1Title'), body: tr('guideStep1Body') },
          { title: tr('guideStep2Title'), body: tr('guideStep2Body') },
          { title: tr('guideStep3Title'), body: tr('guideStep3Body'), isAudioStep: true },
          { title: tr('guideStep4Title'), body: tr('guideStep4Body') }
        ];
        const safeStep = Math.max(0, Math.min(steps.length - 1, guideStep));
        guideStep = safeStep;
        const cur = steps[safeStep];

        const card = el('div', 'gmah-guide-card');
        const topBar = el('div', 'gmah-guide-top');
        const topLeft = el('div', 'gmah-guide-top-left');
        topLeft.appendChild(el('span', 'gmah-guide-heading', tr('guideHeaderTitle')));
        topLeft.appendChild(
          el('span', 'gmah-guide-step-badge', tr('guideStepIndicator', { step: safeStep + 1, total: steps.length }))
        );
        const skipBtn = el('button', 'gmah-panel-mini-btn gmah-guide-skip-btn', tr('guideSkipBtn'));
        skipBtn.type = 'button';
        skipBtn.addEventListener('click', () => {
          if (cb.onSkipOnboarding) cb.onSkipOnboarding();
          activePanel = 'skip_audio';
          renderPanel();
        });
        topBar.appendChild(topLeft);
        topBar.appendChild(skipBtn);
        card.appendChild(topBar);

        const dots = el('div', 'gmah-guide-dots');
        for (let i = 0; i < steps.length; i++) {
          const d = el('button', i === safeStep ? 'gmah-guide-dot active' : 'gmah-guide-dot');
          d.type = 'button';
          d.setAttribute('aria-label', String(i + 1));
          const targetIdx = i;
          d.addEventListener('click', () => {
            guideStep = targetIdx;
            renderPanel();
          });
          dots.appendChild(d);
        }
        card.appendChild(dots);

        card.appendChild(el('div', 'gmah-guide-step-title', cur.title));
        card.appendChild(el('div', 'gmah-guide-step-body', cur.body));

        if (cur.isAudioStep) {
          const inlineAudioRow = el('div', 'gmah-guide-inline-actions');
          const enableAudioBtn = el(
            'button',
            audioOn ? 'gmah-panel-mini-btn gmah-guide-audio-on' : 'gmah-panel-mini-btn gmah-guide-primary-btn',
            audioOn ? tr('silentAudioToggleOffBtn') : tr('silentAudioToggleOnBtn')
          );
          enableAudioBtn.type = 'button';
          enableAudioBtn.addEventListener('click', () => {
            if (cb.onToggleSilentAudio) cb.onToggleSilentAudio(!audioOn, effectiveScope);
          });
          const whyBtn = el('button', 'gmah-panel-mini-btn', tr('silentAudioWhyBtn'));
          whyBtn.type = 'button';
          whyBtn.addEventListener('click', () => {
            activePanel = 'audio_why';
            renderPanel();
          });
          inlineAudioRow.appendChild(enableAudioBtn);
          inlineAudioRow.appendChild(whyBtn);
          card.appendChild(inlineAudioRow);
        }

        const footer = el('div', 'gmah-guide-actions');
        const isLast = safeStep >= steps.length - 1;
        const nextBtn = el(
          'button',
          'gmah-panel-mini-btn gmah-guide-primary-btn gmah-guide-next-btn',
          isLast ? tr('guideDoneBtn') : tr('guideNextBtn')
        );
        nextBtn.type = 'button';
        nextBtn.addEventListener('click', () => {
          if (isLast) {
            if (cb.onCompleteOnboarding) cb.onCompleteOnboarding();
            activePanel = null;
          } else {
            guideStep = safeStep + 1;
          }
          renderPanel();
        });
        footer.appendChild(nextBtn);
        card.appendChild(footer);
        els.panel.appendChild(card);
        ensureInViewport();
        return;
      }

      if (activePanel === 'skip_audio') {
        const s = (currentState && currentState.settings) || {};
        const g = (currentState && currentState.globalSettings) || s;
        const effectiveScope = currentState && currentState.isNonChatPage ? 'global' : editScope;
        const view = effectiveScope === 'global' ? g : s;
        const audioOn = Boolean(view.silentAudioKeepalive);
        const card = el('div', 'gmah-skip-audio-card');
        card.appendChild(el('div', 'gmah-skip-audio-title', tr('guideSkipAudioBannerTitle')));
        card.appendChild(el('div', 'gmah-skip-audio-body', tr('guideSkipAudioBannerBody')));

        const btnRow = el('div', 'gmah-guide-actions');
        const enableBtn = el(
          'button',
          audioOn
            ? 'gmah-panel-mini-btn gmah-guide-audio-on gmah-skip-enable-audio-btn'
            : 'gmah-panel-mini-btn gmah-guide-primary-btn gmah-skip-enable-audio-btn',
          audioOn ? tr('guideSkipAudioAlreadyOnBtn') : tr('guideSkipAudioEnableBtn')
        );
        enableBtn.type = 'button';
        enableBtn.addEventListener('click', () => {
          if (!audioOn && cb.onToggleSilentAudio) {
            cb.onToggleSilentAudio(true, effectiveScope);
          }
          activePanel = null;
          renderPanel();
        });
        const whyBtn = el('button', 'gmah-panel-mini-btn', tr('silentAudioWhyBtn'));
        whyBtn.type = 'button';
        whyBtn.addEventListener('click', () => {
          activePanel = 'audio_why';
          renderPanel();
        });
        const dismissBtn = el('button', 'gmah-panel-mini-btn gmah-skip-dismiss-btn', tr('guideSkipAudioDismissBtn'));
        dismissBtn.type = 'button';
        dismissBtn.addEventListener('click', () => {
          activePanel = null;
          renderPanel();
        });
        btnRow.appendChild(enableBtn);
        btnRow.appendChild(whyBtn);
        if (!audioOn) {
          btnRow.appendChild(dismissBtn);
        }
        card.appendChild(btnRow);
        els.panel.appendChild(card);
        ensureInViewport();
      }
    }

    function update(state) {
      currentState = state;
      if (!container || !els.card) return;

      const s = state.settings;
      const g = state.globalSettings || s;
      const chatOverride = state.chatOverride && typeof state.chatOverride === 'object' ? state.chatOverride : {};
      const hasChatOverride = Boolean(
        state.hasChatOverride ||
          (D && typeof D.hasChatOverrideChanges === 'function' && D.hasChatOverrideChanges(chatOverride))
      );
      const effectiveScope = state.isNonChatPage ? 'global' : editScope;
      const view = effectiveScope === 'global' ? g : s;
      const stats = state.stats;
      const pageAllowCount =
        typeof state.pageAllowCount === 'number' ? state.pageAllowCount : (stats ? stats.allowCount : 0);
      const pageContinueCount =
        typeof state.pageContinueCount === 'number' ? state.pageContinueCount : (stats ? stats.continueCount : 0);
      const cbState = state.circuitBreaker;
      const lang = getLang();

      const logs = (state && state.logs) || [];
      const logSig = logs.length > 0 ? `${logs.length}|${logs[0].time}|${logs[0].message}` : '0';
      const waitSec = Math.floor((state.stallElapsedMs || 0) / 1000);
      const waitLabel = state.stallConnectingLabel || '';
      const overrideSig = [
        chatOverride.enabled === true ? '1' : chatOverride.enabled === false ? '0' : '-',
        chatOverride.autoAllow === true ? '1' : chatOverride.autoAllow === false ? '0' : '-',
        chatOverride.autoContinue === true ? '1' : chatOverride.autoContinue === false ? '0' : '-',
        chatOverride.backgroundMode === true ? '1' : chatOverride.backgroundMode === false ? '0' : '-',
        chatOverride.silentAudioKeepalive === true ? '1' : chatOverride.silentAudioKeepalive === false ? '0' : '-',
        chatOverride.stallAlertEnabled === true ? '1' : chatOverride.stallAlertEnabled === false ? '0' : '-',
        chatOverride.stallAutoRecoverEnabled === true ? '1' : chatOverride.stallAutoRecoverEnabled === false ? '0' : '-',
        chatOverride.modelLockEnabled === true ? '1' : chatOverride.modelLockEnabled === false ? '0' : '-',
        chatOverride.autoBranchOnRepeatedError === true ? '1' : chatOverride.autoBranchOnRepeatedError === false ? '0' : '-',
        typeof chatOverride.preferredModel === 'string' ? chatOverride.preferredModel : '-',
        typeof chatOverride.preferredThinkingLevel === 'string' ? chatOverride.preferredThinkingLevel : '-',
        chatOverride.emergencyStopped ? 'E' : '-'
      ].join('');
      const availModelsSig = Array.isArray(state.availableModels) ? state.availableModels.join(',') : '';
      const renderSig = [
        effectiveScope,
        state.conversationKey || '',
        hasChatOverride ? 1 : 0,
        overrideSig,
        s.showHud ? 1 : 0,
        s.theme,
        lang,
        s.hudMinimized ? 1 : 0,
        s.enabled ? 1 : 0,
        s.autoAllow ? 1 : 0,
        s.autoContinue ? 1 : 0,
        s.backgroundMode ? 1 : 0,
        s.silentAudioKeepalive ? 1 : 0,
        g.silentAudioKeepalive ? 1 : 0,
        state.silentAudioState || 'off',
        g.onboardingCompleted ? 1 : 0,
        s.stallAlertEnabled ? 1 : 0,
        s.stallAutoRecoverEnabled ? 1 : 0,
        s.modelLockEnabled ? 1 : 0,
        s.autoBranchOnRepeatedError ? 1 : 0,
        s.preferredModel || '',
        s.preferredThinkingLevel || '',
        g.preferredModel || '',
        g.preferredThinkingLevel || '',
        g.enabled ? 1 : 0,
        g.autoAllow ? 1 : 0,
        g.autoContinue ? 1 : 0,
        g.backgroundMode ? 1 : 0,
        g.stallAlertEnabled ? 1 : 0,
        g.stallAutoRecoverEnabled ? 1 : 0,
        g.modelLockEnabled ? 1 : 0,
        g.autoBranchOnRepeatedError ? 1 : 0,
        s.stallAutoRecoverMinutes || 5,
        s.stallAutoRecoverPrompt || '',
        s.maxContinuesPerTask,
        s.dailyContinueLimit,
        pageAllowCount,
        pageContinueCount,
        state.taskContinueCount,
        state.isGenerating ? 1 : 0,
        state.isNonChatPage ? 1 : 0,
        state.stallAlertActive ? 1 : 0,
        state.stallRecoveryActive ? 1 : 0,
        state.stallRecoveryCount || 0,
        state.detectedModel || '',
        state.detectedThinkingLevel || '',
        availModelsSig,
        state.modelMismatchActive ? 1 : 0,
        state.modelSwitchingActive ? 1 : 0,
        state.modelDeferredNarrow ? 1 : 0,
        waitSec,
        waitLabel,
        cbState.tripped ? 1 : 0,
        cbState.reasonCode || '',
        cbState.reason || '',
        state.lastStatusText || '',
        logSig
      ].join('|');

      if (renderSig === lastRenderSignature) {
        return;
      }
      lastRenderSignature = renderSig;

      container.style.display = s.showHud ? 'block' : 'none';
      if (!s.showHud) return;

      // Apply Light/Dark theme
      if (s.theme === 'light') {
        addClass(container, 'gmah-theme-light');
        if (toastStack) addClass(toastStack, 'gmah-theme-light');
      } else {
        removeClass(container, 'gmah-theme-light');
        if (toastStack) removeClass(toastStack, 'gmah-theme-light');
      }

      // Update localized labels
      els.titleText.textContent = tr('hudTitle');
      els.betaBadge.textContent = tr('betaBadge');
      els.betaBadge.title = tr('betaBadgeTitle');
      els.title.title = tr('hudTitleTip');
      els.minBtn.title = tr('minBtnTitle');
      if (els.langBtn) {
        els.langBtn.textContent = tr('langLabel');
        els.langBtn.title = tr('langCycleTip');
      }
      if (els.themeBtn) {
        els.themeBtn.textContent = s.theme === 'light' ? '☾' : '☀';
        els.themeBtn.title = s.theme === 'light' ? tr('themeToggleToDark') : tr('themeToggleToLight');
      }

      // Scope Bar update
      if (els.scopeBar) {
        els.scopeBar.style.display = state.isNonChatPage ? 'none' : 'flex';
      }
      if (els.btnScopeChat) {
        els.btnScopeChat.textContent = tr('scopeChat');
        els.btnScopeChat.title = tr('scopeChatTip');
        els.btnScopeChat.className = effectiveScope === 'chat' ? 'gmah-scope-tab active' : 'gmah-scope-tab';
      }
      if (els.btnScopeGlobal) {
        els.btnScopeGlobal.textContent = tr('scopeGlobal');
        els.btnScopeGlobal.title = tr('scopeGlobalTip');
        els.btnScopeGlobal.className = effectiveScope === 'global' ? 'gmah-scope-tab active' : 'gmah-scope-tab';
      }
      if (els.chatChip) {
        const chatLabel =
          D && typeof D.formatConversationLabel === 'function'
            ? D.formatConversationLabel(state.conversationKey, lang)
            : tr('chatLabelNew');
        els.chatChip.textContent = chatLabel;
        els.chatChip.className = hasChatOverride ? 'gmah-chat-chip custom' : 'gmah-chat-chip';
        els.chatChip.title = hasChatOverride ? tr('scopeChatCustom') : tr('scopeFollowGlobal');
      }
      if (els.btnScopeReset) {
        els.btnScopeReset.textContent = tr('scopeResetBtn');
        els.btnScopeReset.title = tr('scopeResetTip');
        els.btnScopeReset.style.display = hasChatOverride ? 'inline-flex' : 'none';
      }

      els.lblMaster.textContent = tr('hudRowMaster');
      els.lblAllow.textContent = tr('hudRowAllow');
      els.lblContinue.textContent = tr('hudRowContinue');
      els.lblBackground.textContent = tr('hudRowBackground');
      if (els.lblSilentAudio) {
        els.lblSilentAudio.textContent = tr('hudRowSilentAudio');
      }
      if (els.githubBtn) {
        els.githubBtn.textContent = tr('githubBtnShort');
        els.githubBtn.title = tr('githubBtnTitle');
      }
      if (els.guideBtn) {
        els.guideBtn.title = tr('guideBtnTitle');
      }
      if (els.btnSilentAudioWhy) {
        els.btnSilentAudioWhy.textContent = tr('silentAudioWhyBtnShort');
        els.btnSilentAudioWhy.title = tr('silentAudioWhyTip');
      }
      if (els.lblModelLock) {
        els.lblModelLock.textContent = tr('hudRowModelLock');
      }
      if (els.lblErrorBranch) {
        els.lblErrorBranch.textContent = tr('hudRowErrorBranch');
      }
      if (els.btnDetailedSettings) {
        els.btnDetailedSettings.textContent = `⚙ ${tr('btnDetailedSettings')}`;
        els.btnDetailedSettings.title = tr('btnDetailedSettingsTip');
      }
      els.btnLogs.textContent = tr('btnLogs');

      const markOverride = (rowNode, dotNode, key, extraKeys) => {
        let isOverridden = effectiveScope === 'chat' && typeof chatOverride[key] === 'boolean';
        if (!isOverridden && effectiveScope === 'chat' && Array.isArray(extraKeys)) {
          isOverridden = extraKeys.some((ek) => typeof chatOverride[ek] === 'string');
        }
        if (rowNode) {
          rowNode.className = isOverridden ? 'gmah-row gmah-row-custom' : 'gmah-row';
        }
        if (dotNode) {
          dotNode.style.display = isOverridden ? 'inline-block' : 'none';
          dotNode.title = isOverridden ? tr('scopeChatCustom') : '';
        }
      };
      markOverride(els.rowMaster, els.dotMasterCustom, 'enabled');
      markOverride(els.rowAllow, els.dotAllowCustom, 'autoAllow');
      markOverride(els.rowContinue, els.dotContinueCustom, 'autoContinue');
      markOverride(els.rowBackground, els.dotBackgroundCustom, 'backgroundMode');
      markOverride(els.rowSilentAudio, els.dotSilentAudioCustom, 'silentAudioKeepalive');
      markOverride(els.rowModelLock, els.dotModelLockCustom, 'modelLockEnabled', ['preferredModel', 'preferredThinkingLevel']);
      markOverride(els.rowErrorBranch, els.dotErrorBranchCustom, 'autoBranchOnRepeatedError');

      // Minimized state
      const wasMinimized = lastMinimized;
      lastMinimized = Boolean(s.hudMinimized);
      if (s.hudMinimized) {
        els.card.className = 'gmah-card minimized';
        els.body.style.display = 'none';
        els.minBtn.textContent = '+';
      } else {
        els.card.className = 'gmah-card';
        els.body.style.display = 'flex';
        els.minBtn.textContent = '−';
        if (wasMinimized === true) {
          ensureInViewport();
        }
      }

      // Status dot (always reflects effective state of current conversation)
      let dotClass = 'gmah-dot';
      if (cbState.tripped) {
        dotClass +=
          cbState.reasonCode === 'emergency_stop' || cbState.reasonCode === 'model_unavailable'
            ? ' stopped'
            : ' warn';
      } else if (state.stallAlertActive || state.stallRecoveryActive || state.modelSwitchingActive) {
        dotClass += ' warn';
      } else if (s.enabled && (s.autoAllow || s.autoContinue || s.modelLockEnabled)) {
        dotClass += ' active';
      }
      els.dot.className = dotClass;

      // Master pill
      els.btnMaster.textContent = view.enabled ? tr('stateRunning') : tr('statePaused');
      els.btnMaster.className = view.enabled ? 'gmah-pill on' : 'gmah-pill';

      // Auto Allow pill
      els.btnAllow.textContent = view.autoAllow ? tr('stateOn') : tr('stateOff');
      els.btnAllow.className = view.autoAllow ? 'gmah-pill on' : 'gmah-pill';

      // Auto Continue pill
      els.btnContinue.textContent = view.autoContinue ? tr('stateOn') : tr('stateOff');
      els.btnContinue.className = view.autoContinue ? 'gmah-pill on' : 'gmah-pill';

      // Background Mode pill
      if (els.btnBackground) {
        els.btnBackground.textContent = view.backgroundMode ? tr('stateOn') : tr('stateForeground');
        els.btnBackground.className = view.backgroundMode ? 'gmah-pill on' : 'gmah-pill';
      }

      // Silent Audio Keepalive pill (respects active scope: chat vs global)
      if (els.btnSilentAudio) {
        const audioWanted = Boolean(view.silentAudioKeepalive);
        const audioSt = state.silentAudioState || 'off';
        if (!audioWanted) {
          els.btnSilentAudio.textContent = tr('silentAudioStateOff');
          els.btnSilentAudio.className = 'gmah-pill';
          els.btnSilentAudio.title = tr('silentAudioPillEnableTip');
        } else if (effectiveScope === 'global') {
          els.btnSilentAudio.textContent = tr('stateOn');
          els.btnSilentAudio.className = 'gmah-pill on';
          els.btnSilentAudio.title = tr('silentAudioPillDisableTip');
        } else if (!s.enabled || cbState.tripped || state.isNonChatPage || !s.backgroundMode) {
          els.btnSilentAudio.textContent = tr('statePaused');
          els.btnSilentAudio.className = 'gmah-pill';
          els.btnSilentAudio.title = tr('silentAudioPillDisableTip');
        } else if (audioSt === 'active') {
          els.btnSilentAudio.textContent = tr('silentAudioStateActive');
          els.btnSilentAudio.className = 'gmah-pill on';
          els.btnSilentAudio.title = tr('silentAudioPillDisableTip');
        } else if (audioSt === 'waiting_gesture') {
          els.btnSilentAudio.textContent = tr('silentAudioStateWaiting');
          els.btnSilentAudio.className = 'gmah-pill warn';
          els.btnSilentAudio.title = tr('silentAudioPillDisableTip');
        } else if (audioSt === 'unsupported') {
          els.btnSilentAudio.textContent = tr('silentAudioStateUnsupported');
          els.btnSilentAudio.className = 'gmah-pill';
          els.btnSilentAudio.title = tr('silentAudioPillDisableTip');
        } else {
          els.btnSilentAudio.textContent = tr('stateOn');
          els.btnSilentAudio.className = 'gmah-pill on';
          els.btnSilentAudio.title = tr('silentAudioPillDisableTip');
        }
      }

      // Desktop Notification pill
      if (els.btnNotification) {
        const notifOn = Boolean(view.stallAlertEnabled);
        els.btnNotification.textContent = notifOn ? tr('stateOn') : tr('stateOff');
        els.btnNotification.className = notifOn ? 'gmah-pill on' : 'gmah-pill';
        els.btnNotification.title = notifOn ? tr('notifPillDisableTip') : tr('notifPillEnableTip');
      }

      // Stall Auto-Recovery pill & immediate action button
      if (els.btnStallRecover) {
        const recOn = Boolean(view.stallAutoRecoverEnabled);
        els.btnStallRecover.textContent = recOn ? tr('stateOn') : tr('stateOff');
        els.btnStallRecover.className = recOn ? 'gmah-pill on' : 'gmah-pill';
        els.btnStallRecover.title = recOn ? tr('stallRecoverPillDisableTip') : tr('stallRecoverPillEnableTip');
      }
      if (els.btnForceRecover) {
        const promptText =
          s.stallAutoRecoverPrompt ||
          (D && D.DEFAULT_SETTINGS && D.DEFAULT_SETTINGS.stallAutoRecoverPrompt) ||
          '继续，刚才mcp连接断开了';
        els.btnForceRecover.textContent = tr('btnForceRecover');
        els.btnForceRecover.title = tr('btnForceRecoverTip', { prompt: promptText });
        els.btnForceRecover.disabled = Boolean(
          state.isNonChatPage ||
            (cbState.tripped &&
              (cbState.reasonCode === 'emergency_stop' || cbState.reasonCode === 'model_unavailable'))
        );
      }

      // Default Model Lock pill & model picker button
      if (els.btnModelLock) {
        const lockOn = Boolean(view.modelLockEnabled);
        els.btnModelLock.textContent = lockOn ? tr('stateOn') : tr('stateOff');
        els.btnModelLock.className = lockOn ? 'gmah-pill on' : 'gmah-pill';
        els.btnModelLock.title = lockOn ? tr('modelLockPillDisableTip') : tr('modelLockPillEnableTip');
      }
      if (els.btnModelPick) {
        const prefModelStr = view.preferredModel ? String(view.preferredModel) : '';
        const effLevelStr =
          prefModelStr && view.preferredThinkingLevel && D && typeof D.normalizeThinkingLevelForModel === 'function'
            ? D.normalizeThinkingLevelForModel(prefModelStr, view.preferredThinkingLevel)
            : (prefModelStr && view.preferredThinkingLevel ? String(view.preferredThinkingLevel) : '');
        const fullPrefLabel = prefModelStr
          ? (effLevelStr ? `${prefModelStr} · ${effLevelStr}` : prefModelStr)
          : tr('modelUnset');
        // Keep both model name and thinking level visible in the pill (CSS handles graceful ellipsis if very long)
        let compactPillLabel = fullPrefLabel;
        if (prefModelStr && effLevelStr && fullPrefLabel.length > 16) {
          const shortModel = prefModelStr.replace(/^Gemini\s+/i, '').replace(/^4\s+/i, '');
          compactPillLabel = `${shortModel} · ${effLevelStr}`;
        }
        els.btnModelPick.textContent = compactPillLabel;
        els.btnModelPick.title = prefModelStr ? `${fullPrefLabel} · ${tr('modelPickTip')}` : tr('modelPickTip');
        const isMismatchWarn = Boolean(s.modelLockEnabled && state.modelMismatchActive);
        els.btnModelPick.className = isMismatchWarn
          ? 'gmah-pill danger gmah-model-pick'
          : 'gmah-pill gmah-pill-action gmah-model-pick';
      }

      // Auto-branch on repeated errors (>10) pill
      if (els.btnErrorBranch) {
        const branchOn = Boolean(view.autoBranchOnRepeatedError);
        els.btnErrorBranch.textContent = branchOn ? tr('stateOn') : tr('stateOff');
        els.btnErrorBranch.className = branchOn ? 'gmah-pill on' : 'gmah-pill';
        els.btnErrorBranch.title = branchOn ? tr('errorBranchPillDisableTip') : tr('errorBranchPillEnableTip');
      }

      // Live connection / wait elapsed duration bar (with inline Resume Now action button)
      if (els.waitBar) {
        const elapsedMs = Number(state.stallElapsedMs) || 0;
        const showWaitBar = Boolean(
          s.enabled &&
            !state.isNonChatPage &&
            !cbState.tripped &&
            !state.stallRecoveryActive &&
            (elapsedMs >= 1000 || Boolean(waitLabel))
        );
        if (showWaitBar) {
          const elapsedStr =
            D && typeof D.formatWaitDuration === 'function'
              ? D.formatWaitDuration(elapsedMs, lang)
              : `${Math.floor(elapsedMs / 1000)}s`;
          const limitMins = Math.max(1, Number(s.stallAutoRecoverMinutes) || 5);
          const msg = s.stallAutoRecoverEnabled
            ? (waitLabel
                ? tr('hudWaitConnecting', { label: waitLabel, elapsed: elapsedStr, limit: limitMins })
                : tr('hudWaitElapsed', { elapsed: elapsedStr, limit: limitMins }))
            : (waitLabel
                ? tr('hudWaitConnectingNoLimit', { label: waitLabel, elapsed: elapsedStr })
                : tr('hudWaitElapsedNoLimit', { elapsed: elapsedStr }));
          if (els.waitText) {
            els.waitText.textContent = msg;
          } else {
            els.waitBar.textContent = msg;
          }
          const nearThreshold = s.stallAutoRecoverEnabled && elapsedMs >= limitMins * 60 * 1000 * 0.6;
          els.waitBar.className = nearThreshold || state.stallAlertActive ? 'gmah-wait-bar warn' : 'gmah-wait-bar';
          els.waitBar.style.display = 'flex';
        } else {
          els.waitBar.style.display = 'none';
          if (els.waitText) els.waitText.textContent = '';
        }
      }

      // Emergency / Reset button (scoped to current conversation)
      if (cbState.tripped) {
        els.btnEmergency.textContent = tr('btnResetBreaker');
        els.btnEmergency.className = 'gmah-pill danger';
        els.btnEmergency.title = tr('chatResumeBtn');
      } else {
        els.btnEmergency.textContent = tr('btnEmergency');
        els.btnEmergency.className = 'gmah-action-stop';
        els.btnEmergency.title = tr('chatEmergencyBtn');
      }

      // Status text (strictly scoped to THIS current page/conversation, never other tabs)
      const dailyCapLabel = s.dailyContinueLimit > 0 ? String(s.dailyContinueLimit) : '∞';
      const countsText = tr('hudCounts', {
        allow: pageAllowCount,
        task: state.taskContinueCount,
        max: s.maxContinuesPerTask,
        daily: pageContinueCount,
        cap: dailyCapLabel
      });
      if (cbState.tripped) {
        els.statusBox.className = 'gmah-status alert';
        els.statusBox.textContent = `${tr('hudStatusBreaker', { reason: cbState.reason })}\n${countsText}`;
      } else if (!s.enabled) {
        els.statusBox.className = 'gmah-status';
        els.statusBox.textContent = `${tr('hudStatusPaused')}\n${countsText}`;
      } else if (state.stallRecoveryActive) {
        els.statusBox.className = 'gmah-status alert';
        els.statusBox.textContent = `${state.lastStatusText || tr('hudStatusStallFallback')}\n${countsText}`;
      } else if (state.stallAlertActive) {
        els.statusBox.className = 'gmah-status alert';
        els.statusBox.textContent = `${state.lastStatusText || tr('hudStatusStallFallback')}\n${countsText}`;
      } else if (state.isGenerating) {
        els.statusBox.className = 'gmah-status';
        els.statusBox.textContent = `${tr('hudStatusGenerating')}\n${countsText}`;
      } else if (state.isNonChatPage) {
        els.statusBox.className = 'gmah-status';
        els.statusBox.textContent = `${tr('hudStatusNonChat')}\n${countsText}`;
      } else {
        const statusLine = state.lastStatusText || tr('hudStatusMonitoring');
        els.statusBox.className = 'gmah-status';
        els.statusBox.textContent = `${statusLine}\n${countsText}`;
      }

      const langChanged = lastLang !== null && lastLang !== lang;
      lastLang = lang;
      if (activePanel && langChanged) {
        renderPanel();
      } else if (activePanel === 'logs') {
        const logs = (state && state.logs) || [];
        const sig = logs.length > 0 ? `${logs.length}|${logs[0].time}|${logs[0].message}` : '0';
        if (sig !== lastLogSignature) {
          lastLogSignature = sig;
          renderPanel();
        }
      } else if (activePanel === 'model') {
        const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
        const isTypingInModelInput = Boolean(
          activeEl &&
            activeEl.className &&
            String(activeEl.className).includes('gmah-model-input')
        );
        if (!isTypingInModelInput) {
          renderPanel();
        }
      } else if (activePanel === 'guide' || activePanel === 'audio_why' || activePanel === 'skip_audio') {
        renderPanel();
      }
    }

    function ensureToastStack() {
      if (typeof document === 'undefined' || !document.body) return null;
      if (toastStack && toastStack.parentNode) return toastStack;
      const existing = document.getElementById('gmah-toast-stack');
      if (existing) {
        toastStack = existing;
      } else {
        toastStack = el('div', 'gmah-toast-stack');
        toastStack.id = 'gmah-toast-stack';
        toastStack.setAttribute('data-gmah-ignore', 'true');
        toastStack.setAttribute('role', 'status');
        toastStack.setAttribute('aria-live', 'polite');
        document.body.appendChild(toastStack);
      }
      const theme = currentState && currentState.settings && currentState.settings.theme;
      if (theme === 'light') {
        addClass(toastStack, 'gmah-theme-light');
      } else {
        removeClass(toastStack, 'gmah-theme-light');
      }
      return toastStack;
    }

    function showToast(opts) {
      if (!opts) return null;
      const title = typeof opts === 'string' ? opts : String(opts.title || '');
      const detail = typeof opts === 'object' && opts.detail ? String(opts.detail) : '';
      if (!title && !detail) return null;
      const stack = ensureToastStack();
      if (!stack) return null;

      const tone =
        typeof opts === 'object' && ['info', 'success', 'warn', 'danger'].includes(opts.tone)
          ? opts.tone
          : 'info';
      const durationMs =
        typeof opts === 'object' && typeof opts.durationMs === 'number' && opts.durationMs >= 1000
          ? Math.min(10000, opts.durationMs)
          : 3600;

      const item = el('div', `gmah-toast gmah-toast-${tone}`);
      item.setAttribute('data-gmah-ignore', 'true');
      if (title) {
        item.appendChild(el('div', 'gmah-toast-title', title));
      }
      if (detail) {
        item.appendChild(el('div', 'gmah-toast-detail', detail));
      }
      stack.appendChild(item);

      // Keep at most 3 stacked toasts visible at once so the page stays uncluttered
      while (stack.children && stack.children.length > 3) {
        const oldest = stack.children[0];
        if (oldest && oldest.parentNode) oldest.parentNode.removeChild(oldest);
        else break;
      }

      const timer = setTimeout(() => {
        toastTimers.delete(timer);
        if (item && item.parentNode) {
          addClass(item, 'gmah-toast-leaving');
          const removeTimer = setTimeout(() => {
            toastTimers.delete(removeTimer);
            if (item && item.parentNode) {
              item.parentNode.removeChild(item);
            }
          }, 220);
          toastTimers.add(removeTimer);
        }
      }, durationMs);
      toastTimers.add(timer);
      return item;
    }

    function unmount() {
      detachWinListeners();
      for (const t of Array.from(toastTimers)) {
        clearTimeout(t);
      }
      toastTimers.clear();
      if (toastStack && toastStack.parentNode) {
        toastStack.parentNode.removeChild(toastStack);
      }
      toastStack = null;
      if (docCleanup) {
        try { docCleanup(); } catch (_) {}
        docCleanup = null;
      }
      if (container && container.parentNode) {
        container.parentNode.removeChild(container);
      }
      container = null;
      els = {};
    }

    return {
      mount,
      unmount,
      update,
      showToast,
      getScope: () => editScope,
      setScope: (scope) => {
        editScope = scope === 'global' ? 'global' : 'chat';
        lastRenderSignature = '';
        if (currentState) update(currentState);
      },
      getActivePanel: () => activePanel,
      setActivePanel: (mode) => {
        activePanel = mode;
        renderPanel();
      },
      openGuide: (stepIdx) => {
        guideStep = typeof stepIdx === 'number' && Number.isFinite(stepIdx) ? Math.max(0, Math.min(3, Math.floor(stepIdx))) : 0;
        activePanel = 'guide';
        renderPanel();
      },
      openAudioWhy: () => {
        activePanel = 'audio_why';
        renderPanel();
      },
      getGuideStep: () => guideStep,
      getPosition: () => ({
        left: container && container.style.left ? parseFloat(container.style.left) : null,
        top: container && container.style.top ? parseFloat(container.style.top) : null
      }),
      setPosition: (pos) => (pos ? applyPosition(pos.left, pos.top) : null),
      resetPosition: () => {
        const ls = getLocalStorage();
        if (ls && typeof ls.removeItem === 'function') {
          try { ls.removeItem(STORAGE_POS_KEY); } catch (_) {}
        }
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.remove === 'function') {
          try { chrome.storage.local.remove([STORAGE_POS_KEY]); } catch (_) {}
        }
        if (!container) return;
        container.style.left = '';
        container.style.top = '';
        container.style.right = '18px';
        container.style.bottom = '84px';
      }
    };
  }

  root.GMAH_HUD = { createHud };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createHud };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
