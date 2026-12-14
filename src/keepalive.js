(function (root) {
  'use strict';

  /**
   * Silent Audio Keepalive (Web Audio sub-audible anti-freeze stream).
   * Leverages Chromium's active-audio exemption so background/occluded/minimized Gemini tabs
   * are never frozen or pushed into 5-minute deep timer throttling.
   * Uses an inaudible 18Hz sine wave at ultra-low gain (~0.0008, ~-62 dBFS) with smooth 50ms
   * fade-in/fade-out ramps so there is zero audible sound, zero clicks/pops, and zero interference
   * with user music or videos. Automatically stops immediately when disabled, tripped, or closed.
   */
  class SilentAudioKeepalive {
    constructor(win, onStateChange) {
      this.win = win || (typeof window !== 'undefined' ? window : null);
      this.onStateChange = typeof onStateChange === 'function' ? onStateChange : null;
      this.ctx = null;
      this.osc = null;
      this.gainNode = null;
      this.wanted = false;
      this.opGen = 0;
      this.state = 'off'; // 'off' | 'active' | 'waiting_gesture' | 'unsupported'
    }

    getAudioContextCtor() {
      const w = this.win;
      if (!w) return null;
      return w.AudioContext || w.webkitAudioContext || null;
    }

    setState(next) {
      if (this.state === next) return;
      this.state = next;
      if (this.onStateChange) {
        try {
          this.onStateChange(next);
        } catch (_) {}
      }
    }

    sync(shouldRun) {
      this.wanted = Boolean(shouldRun);
      if (this.wanted) {
        return this.activate();
      }
      return this.deactivate();
    }

    activate() {
      this.wanted = true;
      this.opGen += 1;
      const myGen = this.opGen;
      const AudioCtx = this.getAudioContextCtor();
      if (typeof AudioCtx !== 'function') {
        this.setState('unsupported');
        return this.state;
      }

      try {
        if (!this.ctx || this.ctx.state === 'closed') {
          this.ctx = new AudioCtx();
          this.osc = null;
          this.gainNode = null;
          const boundCtx = this.ctx;
          try {
            boundCtx.onstatechange = () => {
              if (this.ctx !== boundCtx || !this.wanted) return;
              if (boundCtx.state === 'running') {
                this.setState('active');
              } else if (boundCtx.state === 'suspended' || boundCtx.state === 'interrupted') {
                this.setState('waiting_gesture');
              } else if (boundCtx.state === 'closed') {
                this.osc = null;
                this.gainNode = null;
                this.ctx = null;
                if (this.wanted) {
                  this.setState('waiting_gesture');
                }
              }
            };
          } catch (_) {}
        }
        if (!this.osc || !this.gainNode) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          if (osc.frequency && typeof osc.frequency.setValueAtTime === 'function') {
            osc.frequency.setValueAtTime(18, this.ctx.currentTime || 0);
          } else if (osc.frequency) {
            osc.frequency.value = 18;
          }
          const t0 = Number(this.ctx.currentTime) || 0;
          if (gain.gain && typeof gain.gain.setValueAtTime === 'function') {
            gain.gain.setValueAtTime(0.00001, t0);
            if (typeof gain.gain.linearRampToValueAtTime === 'function') {
              gain.gain.linearRampToValueAtTime(0.0008, t0 + 0.05);
            } else {
              gain.gain.setValueAtTime(0.0008, t0 + 0.05);
            }
          } else if (gain.gain) {
            gain.gain.value = 0.0008;
          }
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          this.osc = osc;
          this.gainNode = gain;
        }

        if (this.ctx.state === 'running') {
          this.setState('active');
          return this.state;
        }

        if (typeof this.ctx.resume === 'function') {
          const ctxRef = this.ctx;
          const resumeRes = ctxRef.resume();
          if (ctxRef.state === 'running') {
            this.setState('active');
            return this.state;
          }
          this.setState('waiting_gesture');
          if (resumeRes && typeof resumeRes.then === 'function') {
            resumeRes.then(
              () => {
                if (myGen !== this.opGen || !this.wanted || this.ctx !== ctxRef) return;
                if (ctxRef.state === 'running') {
                  this.setState('active');
                }
              },
              () => {
                if (myGen !== this.opGen || !this.wanted || this.ctx !== ctxRef) return;
                this.setState('waiting_gesture');
              }
            );
          }
          return this.state;
        }

        this.setState('active');
        return this.state;
      } catch (_) {
        this.cleanupNodes();
        this.setState('unsupported');
        return this.state;
      }
    }

    onUserGesture() {
      if (!this.wanted) return this.state;
      if (this.state === 'active' && this.ctx && this.ctx.state === 'running') {
        return this.state;
      }
      return this.activate();
    }

    cleanupNodes() {
      if (this.gainNode && this.ctx) {
        try {
          const t0 = Number(this.ctx.currentTime) || 0;
          if (this.gainNode.gain && typeof this.gainNode.gain.setValueAtTime === 'function') {
            this.gainNode.gain.setValueAtTime(0, t0);
          } else if (this.gainNode.gain) {
            this.gainNode.gain.value = 0;
          }
        } catch (_) {}
      }
      if (this.osc) {
        try { this.osc.stop(); } catch (_) {}
        try { this.osc.disconnect(); } catch (_) {}
        this.osc = null;
      }
      if (this.gainNode) {
        try { this.gainNode.disconnect(); } catch (_) {}
        this.gainNode = null;
      }
      if (this.ctx) {
        const ctxRef = this.ctx;
        this.ctx = null;
        try {
          ctxRef.onstatechange = null;
        } catch (_) {}
        try {
          if (typeof ctxRef.close === 'function') {
            const p = ctxRef.close();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } else if (typeof ctxRef.suspend === 'function') {
            const p = ctxRef.suspend();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
        } catch (_) {}
      }
    }

    deactivate() {
      this.wanted = false;
      this.opGen += 1;
      this.cleanupNodes();
      this.setState('off');
      return this.state;
    }

    destroy() {
      return this.deactivate();
    }
  }

  const exportsObj = { SilentAudioKeepalive };
  root.GMAH_KEEPALIVE = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
