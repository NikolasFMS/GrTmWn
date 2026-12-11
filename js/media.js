(function (GTW) {
  'use strict';

  /* ================= SOUND ENGINE (Web Audio API) ================= */
  var audioCtx = null;
  var soundEnabled = true;

  function setSoundEnabled(enabled) {
    soundEnabled = Boolean(enabled);
  }

  function getAudioContext() {
    if (!soundEnabled || typeof window === 'undefined') return null;
    try {
      if (!audioCtx) {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        audioCtx = new AudioCtx();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (_e) {
      return null;
    }
  }

  function playTone(ctx, opts) {
    var osc = ctx.createOscillator();
    var amp = ctx.createGain();
    osc.type = opts.type || 'triangle';
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.endFreq),
        opts.startTime + opts.duration,
      );
    }

    var peak = opts.gain !== undefined ? opts.gain : 0.16;
    amp.gain.setValueAtTime(0.0001, opts.startTime);
    amp.gain.linearRampToValueAtTime(peak, opts.startTime + 0.012);
    amp.gain.exponentialRampToValueAtTime(
      0.0001,
      opts.startTime + opts.duration,
    );

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.02);
  }

  function playSound(effect) {
    var ctx = getAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;

    switch (effect) {
      case 'tap':
        playTone(ctx, {
          freq: 520,
          endFreq: 680,
          startTime: now,
          duration: 0.06,
          type: 'sine',
          gain: 0.11,
        });
        break;

      case 'toggle':
        playTone(ctx, {
          freq: 440,
          endFreq: 660,
          startTime: now,
          duration: 0.075,
          type: 'triangle',
          gain: 0.11,
        });
        break;

      case 'cardFlip':
        playTone(ctx, {
          freq: 260,
          endFreq: 760,
          startTime: now,
          duration: 0.13,
          type: 'triangle',
          gain: 0.14,
        });
        playTone(ctx, {
          freq: 880,
          endFreq: 1046,
          startTime: now + 0.08,
          duration: 0.09,
          type: 'sine',
          gain: 0.1,
        });
        break;

      case 'passDevice':
        playTone(ctx, {
          freq: 523.25,
          startTime: now,
          duration: 0.11,
          type: 'sine',
          gain: 0.13,
        });
        playTone(ctx, {
          freq: 659.25,
          startTime: now + 0.09,
          duration: 0.14,
          type: 'sine',
          gain: 0.13,
        });
        break;

      case 'answerSubmit':
        playTone(ctx, {
          freq: 440,
          startTime: now,
          duration: 0.08,
          type: 'triangle',
          gain: 0.14,
        });
        playTone(ctx, {
          freq: 587.33,
          startTime: now + 0.07,
          duration: 0.12,
          type: 'triangle',
          gain: 0.15,
        });
        break;

      case 'reveal':
        [392, 493.88, 587.33, 783.99].forEach(function (freq, idx) {
          playTone(ctx, {
            freq: freq,
            startTime: now + idx * 0.06,
            duration: 0.18,
            type: 'triangle',
            gain: 0.14,
          });
        });
        break;

      case 'joinGreen':
        playTone(ctx, {
          freq: 523.25,
          startTime: now,
          duration: 0.11,
          type: 'triangle',
          gain: 0.15,
        });
        playTone(ctx, {
          freq: 783.99,
          startTime: now + 0.09,
          duration: 0.18,
          type: 'sine',
          gain: 0.16,
        });
        break;

      case 'stayGreen':
        [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, idx) {
          playTone(ctx, {
            freq: freq,
            startTime: now + idx * 0.055,
            duration: 0.22,
            type: 'sine',
            gain: 0.15,
          });
        });
        break;

      case 'dropOrange':
        playTone(ctx, {
          freq: 420,
          endFreq: 250,
          startTime: now,
          duration: 0.18,
          type: 'triangle',
          gain: 0.14,
        });
        break;

      case 'tie':
        playTone(ctx, {
          freq: 587.33,
          startTime: now,
          duration: 0.12,
          type: 'square',
          gain: 0.07,
        });
        playTone(ctx, {
          freq: 587.33,
          startTime: now + 0.15,
          duration: 0.16,
          type: 'triangle',
          gain: 0.14,
        });
        playTone(ctx, {
          freq: 880,
          startTime: now + 0.28,
          duration: 0.22,
          type: 'sine',
          gain: 0.14,
        });
        break;

      case 'allDifferent':
        playTone(ctx, {
          freq: 330,
          endFreq: 277,
          startTime: now,
          duration: 0.16,
          type: 'sawtooth',
          gain: 0.07,
        });
        playTone(ctx, {
          freq: 261,
          endFreq: 196,
          startTime: now + 0.17,
          duration: 0.24,
          type: 'sawtooth',
          gain: 0.07,
        });
        break;

      case 'scoreUp':
        playTone(ctx, {
          freq: 620,
          endFreq: 880,
          startTime: now,
          duration: 0.09,
          type: 'sine',
          gain: 0.13,
        });
        break;

      case 'scoreDown':
        playTone(ctx, {
          freq: 460,
          endFreq: 310,
          startTime: now,
          duration: 0.09,
          type: 'sine',
          gain: 0.12,
        });
        break;

      case 'victory':
        [
          {f: 523.25, t: 0, d: 0.13},
          {f: 659.25, t: 0.11, d: 0.13},
          {f: 783.99, t: 0.22, d: 0.14},
          {f: 1046.5, t: 0.36, d: 0.38},
          {f: 783.99, t: 0.36, d: 0.38},
          {f: 659.25, t: 0.36, d: 0.38},
        ].forEach(function (n) {
          playTone(ctx, {
            freq: n.f,
            startTime: now + n.t,
            duration: n.d,
            type: 'triangle',
            gain: 0.13,
          });
        });
        break;

      case 'timerTick':
        playTone(ctx, {
          freq: 760,
          endFreq: 680,
          startTime: now,
          duration: 0.045,
          type: 'sine',
          gain: 0.09,
        });
        break;

      case 'timerEnd':
        playTone(ctx, {
          freq: 523.25,
          startTime: now,
          duration: 0.12,
          type: 'triangle',
          gain: 0.16,
        });
        playTone(ctx, {
          freq: 392,
          startTime: now + 0.12,
          duration: 0.12,
          type: 'triangle',
          gain: 0.16,
        });
        playTone(ctx, {
          freq: 329.63,
          startTime: now + 0.24,
          duration: 0.26,
          type: 'triangle',
          gain: 0.16,
        });
        break;

      case 'undo':
        playTone(ctx, {
          freq: 620,
          endFreq: 420,
          startTime: now,
          duration: 0.09,
          type: 'triangle',
          gain: 0.13,
        });
        playTone(ctx, {
          freq: 460,
          endFreq: 340,
          startTime: now + 0.08,
          duration: 0.11,
          type: 'sine',
          gain: 0.12,
        });
        break;

      case 'error':
        playTone(ctx, {
          freq: 220,
          endFreq: 170,
          startTime: now,
          duration: 0.14,
          type: 'square',
          gain: 0.06,
        });
        break;
    }
  }

  /* ================= HAPTICS ================= */
  var hapticsEnabled = true;

  function setHapticsEnabled(enabled) {
    hapticsEnabled = Boolean(enabled);
  }

  function triggerHaptic(pattern) {
    if (!hapticsEnabled) return;
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return;
    }
    try {
      switch (pattern) {
        case 'light':
          navigator.vibrate(12);
          break;
        case 'medium':
          navigator.vibrate(22);
          break;
        case 'flip':
          navigator.vibrate([14, 24, 18]);
          break;
        case 'success':
          navigator.vibrate([18, 30, 32]);
          break;
        case 'warning':
          navigator.vibrate([25, 40, 25]);
          break;
        case 'victory':
          navigator.vibrate([30, 45, 30, 45, 70]);
          break;
      }
    } catch (_e) {
      // Ignore unsupported devices
    }
  }

  /* ================= WAKE LOCK ================= */
  var wakeSentinel = null;
  var wakeEnabled = false;
  var wakeActive = false;
  var wakeSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  var wakeListeners = [];

  function notifyWakeListeners() {
    for (var i = 0; i < wakeListeners.length; i++) {
      try {
        wakeListeners[i](wakeActive);
      } catch (_e) {}
    }
  }

  function releaseWakeLock() {
    if (wakeSentinel) {
      var s = wakeSentinel;
      wakeSentinel = null;
      try {
        s.release().catch(function () {});
      } catch (_e) {}
    }
    if (wakeActive) {
      wakeActive = false;
      notifyWakeListeners();
    }
  }

  function requestWakeLock() {
    if (
      !wakeEnabled ||
      !wakeSupported ||
      document.visibilityState !== 'visible'
    ) {
      releaseWakeLock();
      return;
    }
    if (!navigator.wakeLock) return;
    navigator.wakeLock
      .request('screen')
      .then(function (sentinel) {
        if (!wakeEnabled) {
          sentinel.release().catch(function () {});
          return;
        }
        wakeSentinel = sentinel;
        wakeActive = true;
        notifyWakeListeners();
        if (sentinel.addEventListener) {
          sentinel.addEventListener('release', function () {
            wakeActive = false;
            notifyWakeListeners();
          });
        }
      })
      .catch(function () {
        wakeActive = false;
        notifyWakeListeners();
      });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && wakeEnabled) {
      requestWakeLock();
    }
  });

  function setWakeLockEnabled(enabled) {
    wakeEnabled = Boolean(enabled);
    if (wakeEnabled) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }
  }

  /* ================= CONFETTI BURST ================= */
  var CONFETTI_COLORS = [
    '#7EC829',
    '#FFD400',
    '#F58C1B',
    '#34B3E0',
    '#7D429E',
    '#FFFFFF',
  ];

  var activeConfettiCleanup = null;

  function stopConfetti() {
    if (activeConfettiCleanup) {
      activeConfettiCleanup();
      activeConfettiCleanup = null;
    }
  }

  function startConfetti(canvas) {
    stopConfetti();
    if (!canvas) return;
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    var width = window.innerWidth;
    var height = window.innerHeight;
    var particles = [];
    for (var idx = 0; idx < 95; idx++) {
      var fromSide = idx < 55;
      var leftSide = idx % 2 === 0;
      var x = fromSide
        ? leftSide
          ? width * 0.15 + Math.random() * width * 0.15
          : width * 0.7 + Math.random() * width * 0.15
        : Math.random() * width;
      var y = fromSide
        ? height * 0.22 + Math.random() * 40
        : -20 - Math.random() * height * 0.45;
      var vx = fromSide
        ? (leftSide ? 1 : -1) * (1.5 + Math.random() * 4.5) +
          (Math.random() - 0.5) * 2
        : (Math.random() - 0.5) * 2.2;
      var vy = fromSide
        ? -(4 + Math.random() * 6.5)
        : 1.5 + Math.random() * 3.2;

      particles.push({
        x: x,
        y: y,
        vx: vx,
        vy: vy,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 8,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.22,
        opacity: 1,
        isCircle: idx % 5 === 0,
      });
    }

    var rafId = 0;
    var startTime = performance.now();
    var durationMs = 4600;

    function frame(now) {
      var elapsed = now - startTime;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      var alive = 0;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.vy += 0.14;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;

        if (elapsed > durationMs - 1100) {
          p.opacity = Math.max(0, (durationMs - elapsed) / 1100);
        }

        if (p.opacity > 0.01 && p.y < window.innerHeight + 30) {
          alive += 1;
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          if (p.isCircle) {
            ctx.beginPath();
            ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          ctx.restore();
        }
      }

      if (alive > 0 && elapsed < durationMs) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }

    rafId = window.requestAnimationFrame(frame);

    activeConfettiCleanup = function () {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }

  GTW.sound = {
    setEnabled: setSoundEnabled,
    play: playSound,
  };

  GTW.haptics = {
    setEnabled: setHapticsEnabled,
    trigger: triggerHaptic,
  };

  GTW.wakeLock = {
    isSupported: function () {
      return wakeSupported;
    },
    isActive: function () {
      return wakeActive;
    },
    setEnabled: setWakeLockEnabled,
    onChange: function (fn) {
      wakeListeners.push(fn);
    },
  };

  GTW.confetti = {
    start: startConfetti,
    stop: stopConfetti,
  };
})((window.GTW = window.GTW || {}));
