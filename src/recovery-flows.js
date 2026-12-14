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
    throw new Error('GMAH_DEFAULTS, GMAH_DOM_CACHE and GMAH_DOM_QUERIES must be loaded before src/recovery-flows.js');
  }

  const {
    getActiveScanContext,
    getTurnTextSnapshot,
    readNodeTextFast,
    isIgnoredAncestor,
    isBackgroundOrUnfocused,
    isElementVisible,
    collectSearchRoots,
    queryAllFromRoots,
    isNodeBefore
  } = C;

  const {
    CONNECTING_KEYWORDS,
    LOADING_COMBINED_SELECTOR,
    ALERT_COMBINED_SELECTOR,
    CONNECTING_STATUS_COMBINED_SELECTOR,
    MISSING_CHIP_CONTINUE_CUES,
    MISSING_CHIP_CONTINUE_RE,
    POLITE_CLOSING_EXCLUSION_CUES,
    STALL_STOP_RETRY_MS,
    STALL_STOP_GIVEUP_MS,
    STALL_CONFIRM_RETRY_MS,
    STALL_SEND_FALLBACK_MS,
    CANCEL_GENERATION_DIALOG_COMBINED,
    TRANSIENT_ERROR_CONTAINER_COMBINED,
    SHORT_ERROR_SIGNALS,
    NON_ERROR_RESOLUTION_RE,
    isNonChatGeminiUrl,
    hasActiveToolOrThinking,
    getAssistantTurns,
    isInsideOlderTurn,
    getUserQueries,
    hasPendingUserQueryAfterLatestTurn,
    isBeforeLatestUserQuery,
    hasUserStoppedResponseNotice,
    computeResponseFingerprint,
    computeContentFingerprint,
    getLatestResponseText,
    findCancelGenerationDialog,
    findStopButton,
    findPromptInput,
    findSendButton,
    readPromptInputText,
    dispatchEnterKey,
    stripIconGlyphsAndLigatures,
    findRetryButtonNear,
    findDismissButtonInside,
    findStandaloneErrorWithReload,
    findNativeBranchButton,
    findLatestUserQueryEditButton,
    findEditSubmitButton
  } = Q;

  class RecoveryFlowsMixin {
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
        if (!n || isIgnoredAncestor(n)) continue;
        if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(n, turns)) continue;
        if (queries.length > 0 && isBeforeLatestUserQuery(n, queries)) continue;
        // Zero-reflow text pre-filter BEFORE getComputedStyle / getBoundingClientRect
        const txt = readNodeTextFast(n).replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 140) continue;
        if (!D.containsKeyword(txt, CONNECTING_KEYWORDS)) continue;
        if (!isElementVisible(n, this.win, this.doc)) continue;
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
      // so MCP tool connection cards (e.g. "正在连接 Desktop Commander...") are caught even without role="status".
      // Pre-filter latestTurn's cached raw textContent first so normal streaming turns pay 0 QSA & 0 style calcs!
      if (this.isGenerating && Array.isArray(turns) && turns.length > 0) {
        const latestTurn = turns[turns.length - 1];
        if (latestTurn && typeof latestTurn.querySelectorAll === 'function') {
          const snap = getTurnTextSnapshot(latestTurn, false);
          if (snap.rawText && D.containsKeyword(snap.rawText, CONNECTING_KEYWORDS)) {
            const turnRoots = collectSearchRoots(latestTurn, []);
            const candidates = queryAllFromRoots(turnRoots, 'span,div,button,mat-expansion-panel-header', []);
            let best = null;
            for (const el of candidates) {
              if (!el || isIgnoredAncestor(el)) continue;
              const txt = readNodeTextFast(el).replace(/\s+/g, ' ').trim();
              if (!txt || txt.length > 100) continue;
              if (!D.containsKeyword(txt, CONNECTING_KEYWORDS)) continue;
              if (!isElementVisible(el, this.win, this.doc)) continue;
              if (!best || txt.length < best.length) {
                best = txt;
              }
            }
            if (best) return best;
          }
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
          if (!el || isIgnoredAncestor(el)) continue;
          if (Array.isArray(turns) && turns.length > 0 && isInsideOlderTurn(el, turns)) continue;
          if (!isNodeBefore(latestQuery, el)) continue;
          const txt = readNodeTextFast(el).replace(/\s+/g, ' ').trim();
          if (!txt || txt.length > 100) continue;
          if (!D.containsKeyword(txt, CONNECTING_KEYWORDS)) continue;
          if (!isElementVisible(el, this.win, this.doc)) continue;
          if (!best || txt.length < best.length) {
            best = txt;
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
        const snap = getTurnTextSnapshot(latest, true);
        let text = D.normalizeText(snap.innerText || snap.rawText || '');
        let rawContent = D.normalizeText(snap.rawText || '');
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
        const txt = readNodeTextFast(n).trim();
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
        const txt = stripIconGlyphsAndLigatures(readNodeTextFast(n));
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
  }

  function installRecoveryMethods(proto) {
    for (const name of Object.getOwnPropertyNames(RecoveryFlowsMixin.prototype)) {
      if (name !== 'constructor') {
        proto[name] = RecoveryFlowsMixin.prototype[name];
      }
    }
  }

  const exportsObj = {
    installRecoveryMethods
  };

  root.GMAH_RECOVERY_FLOWS = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
