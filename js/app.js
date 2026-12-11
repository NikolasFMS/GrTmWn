(function (GTW) {
  'use strict';

  var MAX_UNDO_HISTORY = 5;
  var ROUND_COUNT_OPTIONS = [9, 15, 21, 30];
  var TIMER_DURATIONS = [15, 30, 45, 60];

  var DECK_ORDER = [
    {
      type: 'BEST_OF_THREE',
      dotClass: 'bg-[#2FA8DF]',
      barClass: 'bg-[#2FA8DF]',
      badgeClass:
        'bg-sky-100 text-sky-800 dark:bg-sky-900/45 dark:text-sky-200',
    },
    {
      type: 'THIS_OR_THAT',
      dotClass: 'bg-[#7D429E]',
      barClass: 'bg-[#7D429E]',
      badgeClass:
        'bg-purple-100 text-purple-800 dark:bg-purple-900/45 dark:text-purple-200',
    },
    {
      type: 'FILL_IN_THE_BLANK',
      dotClass: 'bg-[#EAB308]',
      barClass: 'bg-[#EAB308]',
      badgeClass:
        'bg-amber-100 text-amber-900 dark:bg-amber-900/45 dark:text-amber-200',
    },
    {
      type: 'MEDIUM_MASHUP',
      dotClass: 'bg-[#0D9488]',
      barClass: 'bg-[#0D9488]',
      badgeClass:
        'bg-teal-100 text-teal-800 dark:bg-teal-900/45 dark:text-teal-200',
    },
  ];

  /* ================= HELPERS ================= */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function icon(name, cls) {
    return GTW.icon(name, cls);
  }

  function getT() {
    return GTW.TRANSLATIONS[settings.lang];
  }

  function playTap() {
    GTW.sound.play('tap');
    GTW.haptics.trigger('light');
  }

  function playToggle() {
    GTW.sound.play('toggle');
    GTW.haptics.trigger('light');
  }

  function createInitialGameState(lang) {
    return {
      version: 1,
      phase: 'home',
      mode: 'phone',
      gameVariant: 'classic',
      roundCount: 15,
      trackScoresInBoardsMode: true,
      players: GTW.logic.createDefaultPlayers(4, lang),
      deck: [],
      currentRound: 0,
      cardFlipped: false,
      activePlayerIndex: 0,
      answers: {},
      answerGroups: [],
      lastRoundSummary: null,
      playerStats: {},
      matchStats: GTW.storage.createEmptyMatchStats(),
      undoStack: [],
      recentCardIds: [],
      updatedAt: Date.now(),
    };
  }

  /* ================= STATE ================= */
  var settings = GTW.storage.loadSettings();
  var state = (function () {
    var saved = GTW.storage.loadGameState();
    if (!saved) return createInitialGameState(settings.lang);
    if (
      saved.phase !== 'home' &&
      saved.phase !== 'setup' &&
      saved.phase !== 'final_results' &&
      (!saved.deck.length || !saved.deck[saved.currentRound])
    ) {
      return Object.assign({}, saved, {phase: 'home'});
    }
    return saved;
  })();

  var usedCards = GTW.storage.loadUsedCardsMemory();
  var skippedInRound = new Set();

  var ui = {
    homeConfirmDelete: false,
    setupNewName: '',
    answerSelectedIndex: null,
    answerText: '',
    revealMergeSourceId: null,
    boardsTab: 'round',
    boardsOutcomeMode: 'winner',
    boardsSelectedIds: new Set(),
    roundResultsEditMode: false,
    finalActiveTab: 'standings',

    deckModalOpen: false,
    scoreboardOpen: false,
    settingsOpen: false,
    settingsTab: 'prefs',
    settingsReinstalling: false,
    settingsConfirmReset: false,

    lastScreenKey: '',
    lastRenderedPhase: '',
    lastRoundForSkipped: state.currentRound,
    lastAnswerKey: '',
    lastFlippedBadgeId: null,
    confettiRunning: false,
    focusTimerId: null,
  };

  /* ================= PERSISTENCE & SYSTEM SYNC ================= */
  function persistState() {
    state.updatedAt = Date.now();
    GTW.storage.saveGameState(state);
  }

  function persistSettings() {
    GTW.sound.setEnabled(settings.soundEnabled);
    GTW.haptics.setEnabled(settings.hapticsEnabled);
    GTW.wakeLock.setEnabled(settings.wakeLockEnabled);
    GTW.storage.saveSettings(settings);
  }

  function persistUsedCards() {
    GTW.storage.saveUsedCardsMemory(usedCards);
  }

  function applyTheme() {
    var prefersDark =
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0B1926' : '#34B3E0');
    }
  }

  function syncDocumentMeta() {
    document.documentElement.lang = settings.lang;
    document.title = getT().appTitle;
  }

  /* ================= DERIVED GETTERS ================= */
  function getTotalRounds() {
    return state.deck.length || state.roundCount || GTW.logic.TOTAL_ROUNDS;
  }

  function getCurrentCard() {
    return state.deck[state.currentRound];
  }

  function getActivePlayer() {
    return state.players[state.activePlayerIndex];
  }

  function getTeamCounts() {
    var green = 0;
    for (var i = 0; i < state.players.length; i++) {
      if (state.players[i].team === 'green') green += 1;
    }
    return {green: green, orange: state.players.length - green};
  }

  function hasInProgressGame() {
    return (
      state.deck.length > 0 &&
      state.phase !== 'home' &&
      state.phase !== 'setup' &&
      state.phase !== 'final_results'
    );
  }

  function hasResumableGame() {
    return (
      state.deck.length > 0 &&
      state.currentRound < state.deck.length &&
      state.phase === 'home'
    );
  }

  function getSetupDeckStats() {
    var totals = GTW.deck.getTotalCardCounts();
    if (state.gameVariant === 'mashup') {
      return {
        used: Math.min(usedCards.MEDIUM_MASHUP.length, totals.MEDIUM_MASHUP),
        total: totals.MEDIUM_MASHUP,
      };
    }
    var used =
      Math.min(usedCards.BEST_OF_THREE.length, totals.BEST_OF_THREE) +
      Math.min(usedCards.THIS_OR_THAT.length, totals.THIS_OR_THAT) +
      Math.min(usedCards.FILL_IN_THE_BLANK.length, totals.FILL_IN_THE_BLANK);
    var total =
      totals.BEST_OF_THREE + totals.THIS_OR_THAT + totals.FILL_IN_THE_BLANK;
    return {used: used, total: total};
  }

  /* ================= LIVE ROUND TIMER ================= */
  var timerState = {
    intervalId: null,
    duration: 30,
    remaining: 30,
    running: false,
    autoStart: false,
    finished: false,
    resetKey: '',
  };

  function stopTimerInterval() {
    if (timerState.intervalId !== null) {
      window.clearInterval(timerState.intervalId);
      timerState.intervalId = null;
    }
  }

  function startTimerInterval() {
    stopTimerInterval();
    if (!timerState.running || timerState.remaining <= 0) return;
    timerState.intervalId = window.setInterval(function () {
      timerState.remaining = Math.max(0, timerState.remaining - 1);
      if (timerState.remaining > 0 && timerState.remaining <= 5) {
        GTW.sound.play('timerTick');
        GTW.haptics.trigger('light');
      }
      if (timerState.remaining === 0 && !timerState.finished) {
        timerState.finished = true;
        timerState.running = false;
        stopTimerInterval();
        GTW.sound.play('timerEnd');
        GTW.haptics.trigger('warning');
      }
      updateTimerDom();
    }, 1000);
  }

  function syncTimer(duration, autoStart, resetKey) {
    if (
      timerState.resetKey !== resetKey ||
      timerState.duration !== duration ||
      timerState.autoStart !== autoStart
    ) {
      stopTimerInterval();
      timerState.duration = duration;
      timerState.remaining = duration;
      timerState.autoStart = autoStart;
      timerState.running = autoStart;
      timerState.finished = false;
      timerState.resetKey = resetKey;
      if (timerState.running) {
        startTimerInterval();
      }
    }
  }

  function renderTimerMarkup() {
    var t = getT();
    var remaining = timerState.remaining;
    var duration = timerState.duration;
    var running = timerState.running;
    var autoStart = timerState.autoStart;
    var progress = Math.max(0, Math.min(100, (remaining / duration) * 100));
    var isLow = remaining > 0 && remaining <= 5;
    var isExpired = remaining === 0;
    var formatted = '0:' + String(remaining).padStart(2, '0');

    var boxCls = isExpired
      ? 'bg-red-500 text-white border-white'
      : isLow
        ? 'bg-amber-50 dark:bg-slate-900 border-[#F58C1B] text-slate-900 dark:text-white'
        : 'bg-white/95 dark:bg-slate-900/95 border-white/80 dark:border-slate-700/80 text-slate-900 dark:text-white';

    var iconWrapCls = isExpired
      ? 'bg-white/20 text-white'
      : isLow
        ? 'bg-[#F58C1B] text-white'
        : 'bg-sky-100 dark:bg-sky-950/60 text-[#2FA8DF]';

    var statusCls = isExpired
      ? 'text-white'
      : isLow
        ? 'text-[#D96B06] dark:text-[#FFA63B]'
        : 'text-slate-500 dark:text-slate-400';

    var statusText = isExpired
      ? t.timerTimeUp
      : !autoStart && !running
        ? t.timerReady
        : '';

    var durBtnCls = isExpired
      ? 'bg-white/20 text-white'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200';

    var toggleBtnCls = isExpired
      ? 'bg-white text-red-600'
      : running
        ? 'bg-[#F58C1B] text-white'
        : 'bg-[#6DBE1E] text-white';

    var resetBtnCls = isExpired
      ? 'bg-white/20 text-white'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';

    var trackCls = isExpired ? 'bg-white/25' : 'bg-slate-200 dark:bg-slate-800';
    var barCls = isExpired
      ? 'bg-white'
      : isLow
        ? 'bg-[#F58C1B]'
        : 'bg-[#6DBE1E]';

    return (
      '<div id="gtw-round-timer" class="w-full max-w-[380px] mx-auto rounded-2xl border-2 px-3 py-2 gtw-card-shadow transition-colors ' +
      boxCls +
      '">' +
      '<div class="flex items-center justify-between gap-2">' +
      '<div class="flex items-center gap-2 min-w-0">' +
      '<div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ' +
      iconWrapCls +
      '">' +
      icon('Timer', 'w-4 h-4') +
      '</div>' +
      '<div class="min-w-0">' +
      '<div class="flex items-baseline gap-2">' +
      '<span class="font-display font-black text-lg leading-none tabular-nums">' +
      escapeHtml(formatted) +
      '</span>' +
      '<span class="text-[11px] font-extrabold truncate ' +
      statusCls +
      '">' +
      escapeHtml(statusText) +
      '</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="flex items-center gap-1.5 shrink-0">' +
      '<button type="button" data-action="timer-cycle" class="h-9 px-2.5 rounded-xl font-display font-extrabold text-xs tabular-nums active:scale-95 transition-transform ' +
      durBtnCls +
      '">' +
      escapeHtml(t.timerSecondsShort(duration)) +
      '</button>' +
      '<button type="button" data-action="timer-toggle" aria-label="' +
      escapeHtml(running ? t.timerPauseAria : t.timerResumeAria) +
      '" class="w-9 h-9 rounded-xl flex items-center justify-center active:scale-95 transition-transform ' +
      toggleBtnCls +
      '">' +
      (running
        ? icon('Pause', 'w-4 h-4 fill-current')
        : icon('Play', 'w-4 h-4 fill-current ml-0.5')) +
      '</button>' +
      '<button type="button" data-action="timer-reset" aria-label="' +
      escapeHtml(t.timerResetAria) +
      '" class="w-9 h-9 rounded-xl flex items-center justify-center active:scale-95 transition-transform ' +
      resetBtnCls +
      '">' +
      icon('RotateCcw', 'w-4 h-4') +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="mt-1.5 h-1.5 w-full rounded-full overflow-hidden ' +
      trackCls +
      '">' +
      '<div class="h-full rounded-full transition-[width] duration-500 ease-linear ' +
      barCls +
      '" style="width: ' +
      progress +
      '%"></div>' +
      '</div>' +
      '</div>'
    );
  }

  function updateTimerDom() {
    var el = document.getElementById('gtw-round-timer');
    if (!el) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = renderTimerMarkup();
    var nextEl = tmp.firstElementChild;
    if (nextEl) {
      el.replaceWith(nextEl);
    }
  }

  /* ================= SHARED UI COMPONENTS ================= */
  function renderMemphisDecor() {
    return (
      '<div aria-hidden="true" class="pointer-events-none fixed inset-0 overflow-hidden z-0">' +
      '<svg class="absolute -top-2 left-3 w-20 h-20 opacity-35 dark:opacity-20" viewBox="0 0 80 80" fill="none">' +
      '<path d="M12 52 C 18 32, 32 32, 38 48 C 44 64, 58 64, 66 36" stroke="#9BE03B" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="64" cy="18" r="6" fill="#FFD400"/>' +
      '</svg>' +
      '<svg class="absolute top-12 right-2 w-20 h-24 opacity-35 dark:opacity-20" viewBox="0 0 80 96" fill="none">' +
      '<polygon points="58,8 74,34 44,36" fill="#FF6B9D"/>' +
      '<path d="M28 46 L16 68 L30 68 L22 88" stroke="#FFD400" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>' +
      '<svg class="absolute bottom-14 -left-3 w-24 h-24 opacity-30 dark:opacity-15" viewBox="0 0 96 96" fill="none">' +
      '<circle cx="28" cy="60" r="14" stroke="#FFFFFF" stroke-width="5"/>' +
      '<rect x="52" y="20" width="24" height="7" rx="3.5" transform="rotate(-24 64 23)" fill="#8B5CF6"/>' +
      '</svg>' +
      '<svg class="absolute bottom-8 right-2 w-24 h-24 opacity-30 dark:opacity-15" viewBox="0 0 96 96" fill="none">' +
      '<path d="M24 74 Q 52 46 78 66" stroke="#F58C1B" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="68" cy="28" r="5" fill="#9BE03B"/>' +
      '<circle cx="80" cy="40" r="3.5" fill="#FFFFFF"/>' +
      '</svg>' +
      '</div>'
    );
  }

  function renderTopBar(opts) {
    var t = getT();
    var hasLeft = Boolean(opts.backAction || opts.homeAction || opts.undoAction);
    var leftHtml = '';
    if (opts.backAction) {
      leftHtml +=
        '<button type="button" data-action="' +
        opts.backAction +
        '" aria-label="' +
        escapeHtml(t.backAria) +
        '" class="w-11 h-11 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-md text-slate-800 dark:text-slate-100 border border-white/60 dark:border-slate-700/80 flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
        icon('ChevronLeft', 'w-6 h-6 stroke-[2.5]') +
        '</button>';
    }
    if (opts.homeAction) {
      leftHtml +=
        '<button type="button" data-action="' +
        opts.homeAction +
        '" aria-label="' +
        escapeHtml(t.homeAria) +
        '" title="' +
        escapeHtml(t.homeAria) +
        '" class="w-11 h-11 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-md text-slate-800 dark:text-slate-100 border border-white/60 dark:border-slate-700/80 flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
        icon('Home', 'w-5 h-5 stroke-[2.3]') +
        '</button>';
    }
    if (opts.undoAction) {
      leftHtml +=
        '<button type="button" data-action="' +
        opts.undoAction +
        '" aria-label="' +
        escapeHtml(t.undoRoundAria) +
        '" title="' +
        escapeHtml(t.undoRoundBtn) +
        '" class="w-11 h-11 rounded-2xl bg-[#FFD400] text-slate-900 border-2 border-white flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
        icon('Undo2', 'w-5 h-5 stroke-[2.5]') +
        '</button>';
    }
    if (!hasLeft) {
      leftHtml = '<div class="w-11"></div>';
    }

    var rightHtml = '';
    if (opts.showLang !== false) {
      rightHtml +=
        '<button type="button" data-action="toggle-lang" aria-label="' +
        escapeHtml(t.switchLanguageAria) +
        '" title="' +
        escapeHtml(t.switchLanguageAria) +
        '" class="w-11 h-11 rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md text-[#1B7CA8] dark:text-[#6AD1F7] border border-white/70 dark:border-slate-700/80 font-display font-black text-xs tracking-wide flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
        (settings.lang === 'ru' ? 'RU' : 'EN') +
        '</button>';
    }
    rightHtml +=
      '<button type="button" data-action="open-settings" data-tab="prefs" aria-label="' +
      escapeHtml(t.openSettingsAria) +
      '" class="w-11 h-11 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-md text-slate-800 dark:text-slate-100 border border-white/60 dark:border-slate-700/80 flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
      icon('Settings', 'w-5 h-5 stroke-[2.2]') +
      '</button>';

    return (
      '<header class="relative z-20 shrink-0 pt-safe px-safe pb-2">' +
      '<div class="max-w-2xl mx-auto flex items-center justify-between gap-1.5 min-h-[44px]">' +
      '<div class="flex items-center justify-start gap-1.5 shrink-0">' +
      leftHtml +
      '</div>' +
      '<div class="flex-1 min-w-0 text-center">' +
      '<h1 class="font-display font-extrabold text-base sm:text-lg text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.22)] truncate leading-tight">' +
      escapeHtml(opts.title) +
      '</h1>' +
      (opts.subtitle
        ? '<p class="text-xs font-bold text-white/90 truncate tabular-nums">' +
          escapeHtml(opts.subtitle) +
          '</p>'
        : '') +
      '</div>' +
      '<div class="flex items-center justify-end gap-1.5 shrink-0">' +
      rightHtml +
      '</div>' +
      '</div>' +
      '</header>'
    );
  }

  function renderScoreboardBar(greenCount, orangeCount) {
    var t = getT();
    return (
      '<div class="shrink-0 px-safe pb-1.5">' +
      '<div class="max-w-2xl mx-auto">' +
      '<button type="button" data-action="open-scoreboard" aria-label="' +
      escapeHtml(t.openScoreboardAria) +
      '" class="w-full h-10 px-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-white/80 dark:border-slate-700 flex items-center justify-between gap-2 active:scale-[0.98] transition-transform shadow-sm">' +
      '<span class="flex items-center gap-1.5 font-display font-extrabold text-xs sm:text-sm text-slate-800 dark:text-slate-100">' +
      icon('Trophy', 'w-4 h-4 text-[#E08A00] dark:text-[#FFD400] shrink-0') +
      '<span>' +
      escapeHtml(t.scoreboardTitle) +
      '</span>' +
      '</span>' +
      '<span class="font-display font-black text-xs sm:text-sm tabular-nums flex items-center gap-1.5">' +
      '<span class="text-[#4F980E] dark:text-[#9BE03B]">' +
      escapeHtml(t.teamGreen) +
      ': ' +
      greenCount +
      '</span>' +
      '<span class="text-slate-300 dark:text-slate-600">·</span>' +
      '<span class="text-[#D96B06] dark:text-[#FFA63B]">' +
      escapeHtml(t.teamOrange) +
      ': ' +
      orangeCount +
      '</span>' +
      '</span>' +
      '</button>' +
      '</div>' +
      '</div>'
    );
  }

  function renderTeamBadge(team, size, interactive, showHint, playerId) {
    var t = getT();
    var isGreen = team === 'green';
    var teamLabel = isGreen ? t.teamGreen : t.teamOrange;
    var sz = size || 'md';

    var sizeClasses =
      sz === 'sm'
        ? 'h-8 px-2.5 text-[11px] gap-1 rounded-xl'
        : sz === 'lg'
          ? 'h-12 px-4 text-sm gap-2 rounded-2xl'
          : 'h-10 px-3 text-xs gap-1.5 rounded-xl';

    var colorClasses = isGreen
      ? 'bg-[#6DBE1E] text-white border-2 border-[#3C7609] shadow-[0_3px_0_0_#3C7609] dark:bg-[#5FAE16] dark:border-[#9BE03B] dark:shadow-[0_3px_0_0_#244905]'
      : 'bg-[#F58C1B] text-white border-2 border-[#A65005] shadow-[0_3px_0_0_#A65005] dark:bg-[#E07A0E] dark:border-[#FFB457] dark:shadow-[0_3px_0_0_#6B3203]';

    var flipAnim =
      playerId && ui.lastFlippedBadgeId === playerId
        ? ' gtw-anim-badge-flip'
        : '';

    var badgeIcon = isGreen
      ? icon(
          'Check',
          sz === 'sm' ? 'w-3.5 h-3.5 stroke-[3]' : 'w-4 h-4 stroke-[3]',
        )
      : icon(
          'Flame',
          sz === 'sm' ? 'w-3.5 h-3.5 stroke-[2.5]' : 'w-4 h-4 stroke-[2.5]',
        );

    var inner =
      '<div class="inline-flex items-center justify-center font-display font-extrabold uppercase tracking-wide whitespace-nowrap ' +
      sizeClasses +
      ' ' +
      colorClasses +
      flipAnim +
      '">' +
      badgeIcon +
      '<span>' +
      escapeHtml(teamLabel) +
      '</span>' +
      (showHint
        ? '<span class="text-[10px] opacity-85 font-sans normal-case font-bold">↻</span>'
        : '') +
      '</div>';

    if (interactive && playerId) {
      return (
        '<button type="button" data-action="toggle-team" data-player-id="' +
        escapeHtml(playerId) +
        '" aria-label="' +
        escapeHtml(t.teamToggleAria(teamLabel)) +
        '" class="min-h-[44px] inline-flex items-center justify-center active:scale-95 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-xl">' +
        inner +
        '</button>'
      );
    }
    return inner;
  }

  function renderQuestionCardFront(card, roundNumber, totalRounds, flipped, hasTimer) {
    var t = getT();
    var typeLabel = GTW.logic.getCardTypeLabel(card.type, settings.lang);

    function replaceBtn(darkText) {
      if (!flipped) return '';
      var cls = darkText
        ? 'bg-slate-900/12 hover:bg-slate-900/20 text-slate-900 border border-slate-900/15'
        : 'bg-white/20 hover:bg-white/30 text-white border border-white/25';
      return (
        '<button type="button" data-action="replace-card" aria-label="' +
        escapeHtml(t.replaceCardAria) +
        '" title="' +
        escapeHtml(t.replaceCardAria) +
        '" class="w-8 h-8 rounded-xl flex items-center justify-center active:scale-90 active:rotate-90 transition-transform shrink-0 ' +
        cls +
        '">' +
        icon('RefreshCw', 'w-4 h-4 stroke-[2.5]') +
        '</button>'
      );
    }

    if (card.type === 'BEST_OF_THREE') {
      var optsHtml = card.options
        .map(function (opt, idx) {
          return (
            '<div class="flex items-center gap-3 rounded-2xl bg-sky-50 dark:bg-slate-800/90 border border-sky-200/80 dark:border-slate-700 ' +
            (hasTimer ? 'px-3 py-2' : 'px-3.5 py-3') +
            '">' +
            '<span class="w-7 h-7 shrink-0 rounded-full bg-[#2FA8DF] text-white font-display font-extrabold text-sm flex items-center justify-center tabular-nums">' +
            (idx + 1) +
            '</span>' +
            '<span class="font-bold text-slate-800 dark:text-slate-100 leading-tight ' +
            (hasTimer ? 'text-sm' : 'text-base') +
            '">' +
            escapeHtml(opt) +
            '</span>' +
            '</div>'
          );
        })
        .join('');

      return (
        '<div class="w-full h-full rounded-3xl bg-white dark:bg-slate-900 border-[3px] border-slate-900/15 dark:border-sky-400/30 gtw-card-shadow flex flex-col overflow-hidden">' +
        '<div class="bg-[#2FA8DF] dark:bg-[#1E7EAE] px-3.5 py-2 text-white flex items-center justify-between gap-2">' +
        '<span class="font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider truncate">' +
        escapeHtml(typeLabel) +
        '</span>' +
        '<div class="flex items-center gap-2 shrink-0">' +
        '<span class="font-display font-bold text-xs opacity-90 tabular-nums">' +
        roundNumber +
        ' / ' +
        totalRounds +
        '</span>' +
        replaceBtn(false) +
        '</div>' +
        '</div>' +
        '<div class="flex-1 flex flex-col justify-between p-4 sm:p-5 gap-3">' +
        '<h2 class="font-display font-extrabold text-slate-900 dark:text-white leading-snug text-center ' +
        (hasTimer ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl') +
        '">' +
        escapeHtml(card.question) +
        '</h2>' +
        '<div class="' +
        (hasTimer ? 'space-y-1.5' : 'space-y-2.5') +
        '">' +
        optsHtml +
        '</div>' +
        '</div>' +
        '</div>'
      );
    }

    if (card.type === 'THIS_OR_THAT') {
      var textSize = hasTimer ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl';
      return (
        '<div class="w-full h-full rounded-3xl bg-[#7D429E] dark:bg-[#5E2F7A] border-[3px] border-white/80 dark:border-purple-300/30 gtw-card-shadow flex flex-col overflow-hidden text-white">' +
        '<div class="px-3.5 py-2 bg-black/15 flex items-center justify-between gap-2">' +
        '<span class="font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider truncate">' +
        escapeHtml(typeLabel) +
        '</span>' +
        '<div class="flex items-center gap-2 shrink-0">' +
        '<span class="font-display font-bold text-xs opacity-90 tabular-nums">' +
        roundNumber +
        ' / ' +
        totalRounds +
        '</span>' +
        replaceBtn(false) +
        '</div>' +
        '</div>' +
        '<div class="flex-1 flex flex-col items-center justify-center relative ' +
        (hasTimer ? 'p-3.5 gap-2' : 'p-5 gap-3') +
        '">' +
        '<div class="w-full flex-1 flex items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs px-4 py-2.5 text-center">' +
        '<p class="font-display font-extrabold leading-snug ' +
        textSize +
        '">' +
        escapeHtml(card.options[0]) +
        '</p>' +
        '</div>' +
        '<div class="shrink-0 -my-1 z-10 w-14 h-9 rounded-full bg-[#FFD400] text-slate-900 font-display font-black text-sm uppercase flex items-center justify-center shadow-md -rotate-6 border-2 border-white">' +
        escapeHtml(t.cardOrWord) +
        '</div>' +
        '<div class="w-full flex-1 flex items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs px-4 py-2.5 text-center">' +
        '<p class="font-display font-extrabold leading-snug ' +
        textSize +
        '">' +
        escapeHtml(card.options[1]) +
        '</p>' +
        '</div>' +
        '</div>' +
        '</div>'
      );
    }

    if (card.type === 'MEDIUM_MASHUP') {
      return (
        '<div class="w-full h-full rounded-3xl bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#0E7490] dark:from-[#115E59] dark:via-[#0F766E] dark:to-[#155E75] border-[3px] border-white/85 dark:border-teal-300/40 gtw-card-shadow flex flex-col overflow-hidden text-white">' +
        '<div class="px-3.5 py-2 bg-black/15 flex items-center justify-between gap-2">' +
        '<span class="font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider truncate">' +
        escapeHtml(typeLabel) +
        '</span>' +
        '<div class="flex items-center gap-2 shrink-0">' +
        '<span class="font-display font-bold text-xs opacity-90 tabular-nums">' +
        roundNumber +
        ' / ' +
        totalRounds +
        '</span>' +
        replaceBtn(false) +
        '</div>' +
        '</div>' +
        '<div class="flex-1 flex flex-col items-center justify-between ' +
        (hasTimer ? 'p-3 gap-2' : 'p-4 sm:p-5 gap-3') +
        '">' +
        '<div class="w-full flex-1 rounded-2xl bg-[#FF6B4A] dark:bg-[#E05336] border-2 border-white/85 px-4 py-2.5 flex flex-col items-center justify-center text-center shadow-md">' +
        '<span class="text-[10px] font-display font-black uppercase tracking-widest text-white/85">' +
        escapeHtml(t.mashupCategoryLabel) +
        '</span>' +
        '<p class="font-display font-black leading-tight mt-0.5 drop-shadow-xs ' +
        (hasTimer ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl') +
        '">' +
        escapeHtml(card.category) +
        '</p>' +
        '</div>' +
        '<div class="shrink-0 -my-3 z-10 w-10 h-10 rounded-full bg-[#FFD400] text-slate-900 font-display font-black text-2xl leading-none flex items-center justify-center shadow-md border-[3px] border-white">+</div>' +
        '<div class="w-full flex-1 rounded-2xl bg-white dark:bg-slate-900 border-2 border-white/90 dark:border-teal-300/40 px-4 py-2.5 flex flex-col items-center justify-center text-center shadow-md">' +
        '<span class="text-[10px] font-display font-black uppercase tracking-widest text-teal-600 dark:text-teal-400">' +
        escapeHtml(t.mashupDescriptorLabel) +
        '</span>' +
        '<p class="font-display font-black uppercase tracking-tight text-slate-900 dark:text-white mt-0.5 ' +
        (hasTimer ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl') +
        '">' +
        escapeHtml(card.descriptor) +
        '</p>' +
        '</div>' +
        '<div class="w-full flex items-center justify-between gap-2 pt-0.5">' +
        '<p class="text-[11px] font-bold text-white/90 leading-snug text-left flex-1">' +
        escapeHtml(t.mashupCardHint(card.descriptor)) +
        '</p>' +
        (flipped
          ? '<button type="button" data-action="swap-mashup-word" class="shrink-0 h-9 px-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-display font-extrabold text-[11px] flex items-center gap-1 active:scale-95 transition-transform border border-white/30">' +
            icon('RefreshCw', 'w-3.5 h-3.5') +
            '<span>' +
            escapeHtml(t.mashupSwapWordBtn) +
            '</span>' +
            '</button>'
          : '') +
        '</div>' +
        '</div>' +
        '</div>'
      );
    }

    // FILL_IN_THE_BLANK
    var parts = card.prompt.split('______');
    var p0 = parts[0] ? parts[0].trim() : '';
    var p1 = parts[1] ? parts[1].trim() : '';
    var wordCls = hasTimer ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl';

    return (
      '<div class="w-full h-full rounded-3xl bg-[#FFD400] dark:bg-[#D9B100] border-[3px] border-slate-900/15 dark:border-yellow-200/40 gtw-card-shadow flex flex-col overflow-hidden text-slate-900">' +
      '<div class="px-3.5 py-2 bg-black/10 flex items-center justify-between gap-2">' +
      '<span class="font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider truncate">' +
      escapeHtml(typeLabel) +
      '</span>' +
      '<div class="flex items-center gap-2 shrink-0">' +
      '<span class="font-display font-bold text-xs tabular-nums">' +
      roundNumber +
      ' / ' +
      totalRounds +
      '</span>' +
      replaceBtn(true) +
      '</div>' +
      '</div>' +
      '<div class="flex-1 flex flex-col items-center justify-center text-center ' +
      (hasTimer ? 'p-4 gap-3' : 'p-6 gap-5') +
      '">' +
      '<p class="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-900/75">' +
      escapeHtml(t.fillBlankHint) +
      '</p>' +
      '<div class="w-full rounded-2xl bg-white/90 px-4 py-5 shadow-inner border-2 border-slate-900/10 flex flex-wrap items-center justify-center gap-2.5">' +
      (p0
        ? '<span class="font-display font-black uppercase tracking-tight text-slate-900 ' +
          wordCls +
          '">' +
          escapeHtml(p0) +
          '</span>'
        : '') +
      '<span class="inline-block min-w-[100px] sm:min-w-[130px] border-b-[4px] border-dashed border-[#6DBE1E] h-8 translate-y-1"></span>' +
      (p1
        ? '<span class="font-display font-black uppercase tracking-tight text-slate-900 ' +
          wordCls +
          '">' +
          escapeHtml(p1) +
          '</span>'
        : '') +
      '</div>' +
      '<p class="text-xs font-bold text-slate-900/75 max-w-[260px]">' +
      escapeHtml(t.fillBlankSubhint) +
      '</p>' +
      '</div>' +
      '</div>'
    );
  }

  /* ================= SCREENS ================= */

  function renderHomeScreen() {
    var t = getT();
    var canInstallPWA = !GTW.pwa.isInstalled() && GTW.pwa.canPromptInstall();
    var isIOSInstallable = !GTW.pwa.isInstalled() && GTW.pwa.isIOS();
    var hasSaved = hasResumableGame();
    var totalRounds = getTotalRounds();

    var resumeHtml = '';
    if (hasSaved) {
      if (!ui.homeConfirmDelete) {
        resumeHtml =
          '<div class="w-full gtw-anim-pop">' +
          '<div class="w-full rounded-3xl bg-[#FFD400] text-slate-900 border-[3px] border-white p-2.5 gtw-card-shadow flex items-center gap-2">' +
          '<button type="button" data-action="resume-game" class="flex-1 min-w-0 flex items-center justify-between gap-3 pl-2 pr-1 py-1 text-left active:scale-[0.99] transition-transform">' +
          '<div class="min-w-0">' +
          '<p class="font-display font-black text-base sm:text-lg leading-tight">' +
          escapeHtml(t.resumeGameTitle) +
          '</p>' +
          '<p class="text-xs font-extrabold text-slate-900/75 mt-0.5 tabular-nums truncate">' +
          escapeHtml(
            t.resumeGameSub(
              state.currentRound + 1,
              totalRounds,
              state.mode,
              state.gameVariant,
            ),
          ) +
          '</p>' +
          '</div>' +
          '<div class="w-11 h-11 rounded-2xl bg-slate-900 text-[#FFD400] flex items-center justify-center shrink-0">' +
          icon('Play', 'w-5 h-5 fill-current ml-0.5') +
          '</div>' +
          '</button>' +
          '<button type="button" data-action="home-ask-delete" aria-label="' +
          escapeHtml(t.deleteSavedGameAria) +
          '" class="w-11 h-11 rounded-2xl bg-slate-900/12 hover:bg-red-600 hover:text-white text-slate-900 flex items-center justify-center shrink-0 active:scale-95 transition-colors">' +
          icon('Trash2', 'w-5 h-5') +
          '</button>' +
          '</div>' +
          '</div>';
      } else {
        resumeHtml =
          '<div class="w-full">' +
          '<div class="w-full rounded-3xl bg-white dark:bg-slate-900 border-[3px] border-red-400 p-3.5 gtw-card-shadow space-y-2.5">' +
          '<p class="font-display font-extrabold text-sm text-center text-slate-900 dark:text-white">' +
          escapeHtml(t.deleteSavedGameConfirm) +
          '</p>' +
          '<div class="grid grid-cols-2 gap-2">' +
          '<button type="button" data-action="home-cancel-delete" class="h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-display font-bold text-sm active:scale-95 transition-transform">' +
          escapeHtml(t.cancelBtn) +
          '</button>' +
          '<button type="button" data-action="home-confirm-delete" class="h-11 rounded-xl bg-red-600 text-white font-display font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-transform">' +
          icon('Trash2', 'w-4 h-4') +
          '<span>' +
          escapeHtml(t.deleteBtn) +
          '</span>' +
          '</button>' +
          '</div>' +
          '</div>' +
          '</div>';
      }
    }

    return (
      '<div class="relative z-10 h-full w-full flex flex-col pt-safe pb-safe px-safe">' +
      '<div class="max-w-lg mx-auto w-full flex items-center justify-between pt-1 pb-2">' +
      '<button type="button" data-action="open-settings" data-tab="rules" class="h-11 px-3.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-md text-slate-800 dark:text-slate-100 border border-white/60 dark:border-slate-700/80 font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm">' +
      icon('BookOpen', 'w-4 h-4 text-[#2FA8DF]') +
      '<span>' +
      escapeHtml(t.rulesBtn) +
      '</span>' +
      '</button>' +
      '<div class="flex items-center gap-2">' +
      (canInstallPWA || isIOSInstallable
        ? '<button type="button" data-action="trigger-install" class="h-11 px-3.5 rounded-2xl bg-[#FFD400] text-slate-900 border-2 border-white font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm">' +
          icon('Download', 'w-4 h-4 stroke-[2.6]') +
          '<span>' +
          escapeHtml(t.installBtn) +
          '</span>' +
          '</button>'
        : '') +
      '<button type="button" data-action="toggle-lang" aria-label="' +
      escapeHtml(t.switchLanguageAria) +
      '" title="' +
      escapeHtml(t.switchLanguageAria) +
      '" class="w-11 h-11 rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md text-[#1B7CA8] dark:text-[#6AD1F7] border border-white/70 dark:border-slate-700/80 font-display font-black text-xs tracking-wide flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
      (settings.lang === 'ru' ? 'RU' : 'EN') +
      '</button>' +
      '<button type="button" data-action="open-settings" data-tab="prefs" aria-label="' +
      escapeHtml(t.settingsAria) +
      '" class="w-11 h-11 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-md text-slate-800 dark:text-slate-100 border border-white/60 dark:border-slate-700/80 flex items-center justify-center active:scale-95 transition-transform shadow-sm">' +
      icon('Settings', 'w-5 h-5') +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="flex-1 min-h-0 max-w-lg mx-auto w-full flex flex-col justify-center gap-4 sm:gap-5">' +
      '<div class="text-center select-none gtw-anim-title">' +
      '<div class="inline-flex flex-col items-center">' +
      '<div class="px-5 py-2.5 rounded-3xl bg-gradient-to-b from-[#96DC36] to-[#65B318] border-[4px] border-white dark:border-lime-200/80 shadow-[0_8px_0_0_rgba(14,55,20,0.28)] -rotate-2">' +
      '<span class="font-display font-black text-3xl sm:text-4xl tracking-tight text-white uppercase drop-shadow-[0_2px_0_rgba(27,77,8,0.6)]">' +
      escapeHtml(t.brandTop) +
      '</span>' +
      '</div>' +
      '<div class="-mt-2 px-4 py-1.5 rounded-2xl bg-[#F58C1B] border-[3px] border-white dark:border-orange-200/80 shadow-[0_5px_0_0_rgba(105,46,4,0.28)] rotate-1">' +
      '<span class="font-display font-extrabold text-sm sm:text-base tracking-wider text-white uppercase">' +
      escapeHtml(t.brandBottom) +
      '</span>' +
      '</div>' +
      '</div>' +
      '<p class="mt-3 text-xs sm:text-sm font-extrabold text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]">' +
      escapeHtml(t.homeTagline) +
      '</p>' +
      '</div>' +
      resumeHtml +
      '<div class="space-y-3">' +
      '<p class="text-center font-display font-extrabold text-xs uppercase tracking-widest text-white/90">' +
      escapeHtml(t.chooseModeHeading) +
      '</p>' +
      '<button type="button" data-action="select-mode" data-mode="phone" class="w-full rounded-3xl bg-white dark:bg-slate-900/95 border-[3px] border-white dark:border-lime-400/40 p-4 gtw-card-shadow gtw-btn-press flex items-center gap-3.5 text-left gtw-anim-card-up" style="animation-delay:50ms">' +
      '<div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#8CD62E] to-[#5EA814] text-white flex items-center justify-center shrink-0 shadow-inner">' +
      icon('Smartphone', 'w-7 h-7') +
      '</div>' +
      '<div class="flex-1 min-w-0">' +
      '<h2 class="font-display font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">' +
      escapeHtml(t.modePhoneTitle) +
      '</h2>' +
      '<p class="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">' +
      escapeHtml(t.modePhoneDesc) +
      '</p>' +
      '</div>' +
      '</button>' +
      '<button type="button" data-action="select-mode" data-mode="boards" class="w-full rounded-3xl bg-white dark:bg-slate-900/95 border-[3px] border-white dark:border-orange-400/40 p-4 gtw-card-shadow gtw-btn-press flex items-center gap-3.5 text-left gtw-anim-card-up" style="animation-delay:100ms">' +
      '<div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FFA834] to-[#E57A0C] text-white flex items-center justify-center shrink-0 shadow-inner">' +
      icon('Tablet', 'w-7 h-7') +
      '</div>' +
      '<div class="flex-1 min-w-0">' +
      '<h2 class="font-display font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">' +
      escapeHtml(t.modeBoardsTitle) +
      '</h2>' +
      '<p class="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">' +
      escapeHtml(t.modeBoardsDesc) +
      '</p>' +
      '</div>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function renderSetupScreen() {
    var t = getT();
    var needsPlayers = state.mode === 'phone' || state.trackScoresInBoardsMode;
    var canStart = !needsPlayers || state.players.length >= 3;
    var deckStats = getSetupDeckStats();

    var roundBtns = ROUND_COUNT_OPTIONS.map(function (count) {
      var active = state.roundCount === count;
      return (
        '<button type="button" data-action="change-round-count" data-count="' +
        count +
        '" class="h-8 rounded-lg font-display font-extrabold text-xs tabular-nums border transition-all active:scale-95 ' +
        (active
          ? 'bg-[#2FA8DF] text-white border-[#1B7CA8] shadow-xs'
          : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700') +
        '">' +
        count +
        '</button>'
      );
    }).join('');

    var boardsToggleHtml = '';
    if (state.mode === 'boards') {
      boardsToggleHtml =
        '<div class="shrink-0 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 px-3 py-2 gtw-card-shadow">' +
        '<button type="button" data-action="toggle-track-scores" class="w-full flex items-center justify-between gap-3 text-left min-h-[44px]">' +
        '<div>' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white leading-tight">' +
        escapeHtml(t.trackScoresTitle) +
        '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400">' +
        escapeHtml(t.trackScoresDesc) +
        '</p>' +
        '</div>' +
        '<span class="w-12 h-7 rounded-full p-1 transition-colors shrink-0 flex items-center ' +
        (state.trackScoresInBoardsMode
          ? 'bg-[#6DBE1E] justify-end'
          : 'bg-slate-300 dark:bg-slate-600 justify-start') +
        '"><span class="w-5 h-5 rounded-full bg-white shadow-xs"></span></span>' +
        '</button>' +
        '</div>';
    }

    var playersSectionHtml = '';
    if (needsPlayers) {
      var rowsHtml = state.players
        .map(function (player, index) {
          return (
            '<div class="flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 pl-3 pr-1.5 py-1">' +
            '<span class="w-6 h-6 rounded-full bg-[#F58C1B] text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 tabular-nums">' +
            (index + 1) +
            '</span>' +
            '<input type="text" data-player-rename="' +
            escapeHtml(player.id) +
            '" value="' +
            escapeHtml(player.name) +
            '" maxlength="18" placeholder="' +
            escapeHtml(t.playerDefaultName(index + 1)) +
            '" aria-label="' +
            escapeHtml(t.playerNameAria(index + 1)) +
            '" class="flex-1 min-w-0 bg-transparent font-display font-bold text-base text-slate-900 dark:text-white focus:outline-none py-1.5" />' +
            '<button type="button" data-action="remove-player" data-player-id="' +
            escapeHtml(player.id) +
            '" ' +
            (state.players.length <= 3 ? 'disabled' : '') +
            ' aria-label="' +
            escapeHtml(t.removePlayerAria(player.name)) +
            '" class="w-10 h-10 rounded-xl text-slate-400 hover:text-red-500 active:scale-95 flex items-center justify-center disabled:opacity-25 transition-colors">' +
            icon('Trash2', 'w-4 h-4') +
            '</button>' +
            '</div>'
          );
        })
        .join('');

      var addBarHtml =
        state.players.length < 12
          ? '<div class="p-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2">' +
            '<input id="gtw-new-player-input" type="text" value="' +
            escapeHtml(ui.setupNewName) +
            '" maxlength="18" placeholder="' +
            escapeHtml(t.newPlayerPlaceholder) +
            '" class="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-base focus:outline-none focus:ring-2 focus:ring-[#6DBE1E]" />' +
            '<button type="button" data-action="add-player" class="h-11 px-4 rounded-xl bg-[#2FA8DF] text-white font-display font-extrabold text-sm flex items-center gap-1 active:scale-95 transition-transform shrink-0">' +
            icon('Plus', 'w-4 h-4 stroke-[3]') +
            '<span>' +
            escapeHtml(t.addPlayerBtn) +
            '</span>' +
            '</button>' +
            '</div>'
          : '';

      playersSectionHtml =
        '<div class="flex-1 min-h-0 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 gtw-card-shadow flex flex-col overflow-hidden">' +
        '<div class="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">' +
        '<div class="flex items-center gap-2">' +
        icon('Users', 'w-4 h-4 text-[#6DBE1E]') +
        '<span class="font-display font-extrabold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.playersHeading(state.players.length)) +
        '</span>' +
        '</div>' +
        '<span class="text-xs font-bold text-slate-500 dark:text-slate-400">' +
        escapeHtml(t.minPlayersNote) +
        '</span>' +
        '</div>' +
        '<div class="flex-1 min-h-0 gtw-scroll p-2.5 space-y-2">' +
        rowsHtml +
        '</div>' +
        addBarHtml +
        '</div>';
    } else {
      playersSectionHtml =
        '<div class="flex-1 min-h-0 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 gtw-card-shadow p-6 flex flex-col items-center justify-center text-center gap-3">' +
        '<div class="w-14 h-14 rounded-2xl bg-orange-100 dark:bg-orange-950/50 text-[#F58C1B] flex items-center justify-center">' +
        icon('Users', 'w-7 h-7') +
        '</div>' +
        '<h2 class="font-display font-extrabold text-lg text-slate-900 dark:text-white">' +
        escapeHtml(t.deckOnlyTitle) +
        '</h2>' +
        '<p class="text-sm font-semibold text-slate-600 dark:text-slate-300 max-w-xs leading-relaxed">' +
        escapeHtml(t.deckOnlyDesc(state.roundCount)) +
        '</p>' +
        '</div>';
    }

    var isClassic = state.gameVariant === 'classic';
    var isMashup = state.gameVariant === 'mashup';

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: state.mode === 'phone' ? t.setupPhoneTitle : t.setupBoardsTitle,
        subtitle: t.setupSubtitle(state.roundCount),
        backAction: 'go-home',
      }) +
      '<main class="flex-1 min-h-0 px-safe py-1.5 flex flex-col max-w-2xl mx-auto w-full gap-2.5">' +
      '<div class="shrink-0 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 p-2 gtw-card-shadow space-y-2">' +
      '<div class="grid grid-cols-2 gap-1.5">' +
      '<button type="button" data-action="change-variant" data-variant="classic" class="min-h-[52px] rounded-xl px-2.5 py-2 text-left flex items-center gap-2 border-2 transition-all active:scale-[0.98] ' +
      (isClassic
        ? 'bg-[#6DBE1E] text-white border-[#3F7A0A]'
        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border-transparent') +
      '">' +
      icon(
        'Layers',
        'w-4 h-4 shrink-0 ' + (isClassic ? 'text-white' : 'text-[#6DBE1E]'),
      ) +
      '<div class="min-w-0">' +
      '<p class="font-display font-extrabold text-xs sm:text-sm leading-tight truncate">' +
      escapeHtml(t.variantClassicTitle) +
      '</p>' +
      '<p class="text-[10px] font-bold leading-tight truncate ' +
      (isClassic ? 'text-white/90' : 'text-slate-500 dark:text-slate-400') +
      '">' +
      escapeHtml(t.variantClassicSub(state.roundCount)) +
      '</p>' +
      '</div>' +
      '</button>' +
      '<button type="button" data-action="change-variant" data-variant="mashup" class="min-h-[52px] rounded-xl px-2.5 py-2 text-left flex items-center gap-2 border-2 transition-all active:scale-[0.98] ' +
      (isMashup
        ? 'bg-[#0D9488] text-white border-[#0F524C]'
        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border-transparent') +
      '">' +
      icon(
        'Sparkles',
        'w-4 h-4 shrink-0 ' + (isMashup ? 'text-[#FFD400]' : 'text-[#0D9488]'),
      ) +
      '<div class="min-w-0">' +
      '<p class="font-display font-extrabold text-xs sm:text-sm leading-tight truncate">' +
      escapeHtml(t.variantMashupTitle) +
      '</p>' +
      '<p class="text-[10px] font-bold leading-tight truncate ' +
      (isMashup ? 'text-white/90' : 'text-slate-500 dark:text-slate-400') +
      '">' +
      escapeHtml(t.variantMashupSub) +
      '</p>' +
      '</div>' +
      '</button>' +
      '</div>' +
      '<div class="pt-1.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2">' +
      '<span class="text-[11px] font-display font-extrabold text-slate-500 dark:text-slate-400 pl-1 shrink-0">' +
      escapeHtml(t.roundLengthLabel) +
      '</span>' +
      '<div class="flex-1 grid grid-cols-4 gap-1">' +
      roundBtns +
      '</div>' +
      '</div>' +
      '</div>' +
      boardsToggleHtml +
      playersSectionHtml +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-2xl mx-auto space-y-2">' +
      '<button type="button" data-action="open-deck-modal" class="w-full h-11 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/80 dark:border-slate-700/80 text-slate-900 dark:text-white px-3.5 font-display font-extrabold text-sm flex items-center justify-between gap-2 gtw-card-shadow active:scale-[0.98] transition-transform">' +
      '<span class="flex items-center gap-2 min-w-0">' +
      icon('Layers', 'w-4 h-4 text-[#2FA8DF] shrink-0') +
      '<span class="truncate">' +
      escapeHtml(t.deckSettingsBtn) +
      '</span>' +
      '</span>' +
      '<span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">' +
      deckStats.used +
      ' / ' +
      deckStats.total +
      '</span>' +
      '</button>' +
      '<button type="button" data-action="start-game" ' +
      (!canStart ? 'disabled' : '') +
      ' class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base sm:text-lg uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press disabled:opacity-50">' +
      icon('Play', 'w-5 h-5 fill-current') +
      '<span>' +
      escapeHtml(t.startGameBtn) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function renderQuestionFooterCta(roundNumber, totalRounds) {
    var t = getT();
    if (!state.cardFlipped) {
      return (
        '<button type="button" data-action="flip-card" class="w-full h-14 rounded-2xl bg-[#FFD400] border-2 border-white text-slate-900 font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
        '<span>' +
        escapeHtml(t.flipCardBtn) +
        '</span>' +
        '</button>'
      );
    }

    var isLastRound = roundNumber >= totalRounds;
    var ctaLabel = t.ctaPhoneAnswer;
    var ctaIcon = icon('Users', 'w-5 h-5');
    if (state.mode === 'boards') {
      if (state.trackScoresInBoardsMode) {
        ctaLabel = t.ctaBoardsScoring;
        ctaIcon = icon('Calculator', 'w-5 h-5');
      } else {
        ctaLabel = isLastRound ? t.ctaBoardsFinish : t.ctaBoardsNext;
        ctaIcon = icon('ArrowRight', 'w-5 h-5');
      }
    }

    return (
      '<button type="button" data-action="proceed-question" class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
      ctaIcon +
      '<span>' +
      escapeHtml(ctaLabel) +
      '</span>' +
      '</button>'
    );
  }

  function renderQuestionScreen() {
    var t = getT();
    var card = getCurrentCard();
    if (!card) return '';
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var counts = getTeamCounts();
    var showScoreboard =
      state.mode === 'phone' || state.trackScoresInBoardsMode;
    var hasTimer = settings.timerEnabled || showScoreboard;

    if (settings.timerEnabled) {
      syncTimer(
        settings.timerSeconds,
        state.cardFlipped,
        roundNumber + '-' + card.id + '-' + (state.cardFlipped ? 'open' : 'closed'),
      );
    } else {
      stopTimerInterval();
    }

    var coverBg =
      card.type === 'MEDIUM_MASHUP'
        ? 'bg-gradient-to-br from-[#14B8A6] via-[#0D9488] to-[#0E7490]'
        : 'bg-gradient-to-br from-[#8CD62E] via-[#6DBE1E] to-[#4F980E]';

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: t.questionTitle(roundNumber, totalRounds),
        homeAction: 'go-home',
      }) +
      (showScoreboard ? renderScoreboardBar(counts.green, counts.orange) : '') +
      '<main class="flex-1 min-h-0 px-safe flex flex-col items-center justify-center gap-2">' +
      (settings.timerEnabled ? renderTimerMarkup() : '') +
      '<div class="perspective-1000 w-full max-w-[380px] mx-auto ' +
      (hasTimer
        ? 'aspect-[3/3.05] max-h-[42dvh]'
        : 'aspect-[3/3.45] max-h-[52dvh]') +
      '">' +
      '<div id="gtw-card-inner" class="relative w-full h-full preserve-3d gtw-card-inner' +
      (state.cardFlipped ? ' is-flipped' : '') +
      '">' +
      '<div id="gtw-card-front" class="absolute inset-0 backface-hidden">' +
      renderQuestionCardFront(
        card,
        roundNumber,
        totalRounds,
        state.cardFlipped,
        hasTimer,
      ) +
      '</div>' +
      '<button type="button" data-action="flip-card" class="absolute inset-0 backface-hidden rotate-y-180 w-full h-full rounded-3xl border-[4px] border-white dark:border-lime-200/80 gtw-card-shadow flex flex-col items-center justify-center p-6 text-white text-center active:scale-[0.98] transition-transform cursor-pointer ' +
      coverBg +
      '">' +
      '<div class="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center mb-4">' +
      icon('Sparkles', 'w-9 h-9 text-[#FFD400]') +
      '</div>' +
      '<span class="font-display font-black text-xs uppercase tracking-widest opacity-90 mb-1">' +
      escapeHtml(t.cardCoverCount(roundNumber, totalRounds)) +
      '</span>' +
      '<span class="font-display font-black text-3xl uppercase leading-none drop-shadow-sm">' +
      escapeHtml(t.brandTop) +
      '</span>' +
      '<span class="font-display font-extrabold text-sm uppercase tracking-wider text-[#FFD400] mt-1">' +
      escapeHtml(
        card.type === 'MEDIUM_MASHUP' ? t.mashupShortLabel : t.brandBottom,
      ) +
      '</span>' +
      '<span class="mt-6 px-5 py-2.5 rounded-2xl bg-white text-slate-900 font-display font-extrabold text-sm uppercase shadow-md">' +
      escapeHtml(t.cardCoverOpen) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="w-full max-w-[380px] mx-auto rounded-2xl bg-slate-950/20 dark:bg-slate-900/70 backdrop-blur-xs border border-white/25 dark:border-slate-700/70 px-3.5 py-2 text-center">' +
      '<p id="gtw-question-hint" class="font-display font-extrabold text-xs sm:text-sm text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)] leading-snug">' +
      escapeHtml(state.cardFlipped ? t.questionReadAloud : t.questionTapToOpen) +
      '</p>' +
      '</div>' +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div id="gtw-question-cta" class="max-w-lg mx-auto">' +
      renderQuestionFooterCta(roundNumber, totalRounds) +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function renderPassDeviceScreen() {
    var t = getT();
    var player = getActivePlayer();
    if (!player) return '';
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var counts = getTeamCounts();

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: t.questionTitle(roundNumber, totalRounds),
        subtitle: t.turnProgress(
          state.activePlayerIndex + 1,
          state.players.length,
        ),
        homeAction: 'go-home',
      }) +
      renderScoreboardBar(counts.green, counts.orange) +
      '<main class="flex-1 min-h-0 px-safe flex flex-col items-center justify-center">' +
      '<div class="w-full max-w-md rounded-3xl bg-white/95 dark:bg-slate-900/95 border-[3px] border-white dark:border-slate-700/80 gtw-card-shadow p-6 text-center flex flex-col items-center gap-4 gtw-anim-pop">' +
      '<div class="w-16 h-16 rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-[#2FA8DF] flex items-center justify-center">' +
      icon('ShieldCheck', 'w-9 h-9') +
      '</div>' +
      '<div class="space-y-1">' +
      '<p class="font-display font-bold text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">' +
      escapeHtml(t.passDeviceHeading) +
      '</p>' +
      '<h2 class="font-display font-black text-3xl sm:text-4xl text-slate-900 dark:text-white break-words">' +
      escapeHtml(player.name) +
      '</h2>' +
      '</div>' +
      '<div class="flex flex-col items-center gap-2 py-2">' +
      '<span class="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">' +
      escapeHtml(t.yourCurrentTeam(player.score)) +
      '</span>' +
      renderTeamBadge(player.team, 'lg', false, false) +
      '</div>' +
      '<p class="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">' +
      escapeHtml(t.passDevicePrivacyNote) +
      '</p>' +
      '</div>' +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-md mx-auto">' +
      '<button type="button" data-action="player-ready" class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
      icon('Eye', 'w-5 h-5') +
      '<span>' +
      escapeHtml(t.passDeviceReadyBtn(player.name)) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function computeAnswerSubmitState(card) {
    var isTextCard =
      card.type === 'FILL_IN_THE_BLANK' || card.type === 'MEDIUM_MASHUP';
    var selectedValue = isTextCard
      ? ui.answerText
      : ui.answerSelectedIndex !== null
        ? card.options[ui.answerSelectedIndex] || ''
        : '';
    var containsForbidden =
      card.type === 'MEDIUM_MASHUP' &&
      ui.answerText.trim().length > 0 &&
      GTW.logic
        .normalizeAnswer(ui.answerText)
        .indexOf(GTW.logic.normalizeAnswer(card.descriptor)) !== -1;
    var canSubmit = selectedValue.trim().length > 0 && !containsForbidden;
    return {
      isTextCard: isTextCard,
      selectedValue: selectedValue,
      containsForbidden: containsForbidden,
      canSubmit: canSubmit,
    };
  }

  function renderPlayerAnswerScreen() {
    var t = getT();
    var player = getActivePlayer();
    var card = getCurrentCard();
    if (!player || !card) return '';
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var playerPosition = state.activePlayerIndex + 1;
    var totalPlayers = state.players.length;

    var answerKey = player.id + '-' + card.id + '-' + state.currentRound;
    if (ui.lastAnswerKey !== answerKey) {
      ui.lastAnswerKey = answerKey;
      ui.answerSelectedIndex = null;
      ui.answerText = '';
    }

    if (settings.timerEnabled) {
      syncTimer(
        settings.timerSeconds,
        true,
        'turn-' + roundNumber + '-' + card.id + '-' + player.id,
      );
    } else {
      stopTimerInterval();
    }

    var ansState = computeAnswerSubmitState(card);
    var bodyHtml = '';

    if (card.type === 'BEST_OF_THREE') {
      var opts = card.options
        .map(function (opt, idx) {
          var active = ui.answerSelectedIndex === idx;
          return (
            '<button type="button" data-action="select-answer-opt" data-idx="' +
            idx +
            '" class="w-full min-h-[50px] px-3 py-2.5 rounded-2xl border-2 flex items-center gap-3 text-left transition-all active:scale-[0.98] ' +
            (active
              ? 'bg-[#6DBE1E] text-white border-[#3C7609] shadow-[0_3px_0_0_#3C7609]'
              : 'bg-sky-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-sky-200 dark:border-slate-700') +
            '">' +
            '<span class="w-7 h-7 rounded-full font-display font-black text-sm flex items-center justify-center shrink-0 tabular-nums ' +
            (active ? 'bg-white text-[#4F980E]' : 'bg-[#2FA8DF] text-white') +
            '">' +
            (idx + 1) +
            '</span>' +
            '<span class="font-display font-bold text-sm sm:text-base leading-tight flex-1">' +
            escapeHtml(opt) +
            '</span>' +
            (active ? icon('Check', 'w-5 h-5 stroke-[3] shrink-0') : '') +
            '</button>'
          );
        })
        .join('');

      bodyHtml =
        '<div class="rounded-3xl bg-white dark:bg-slate-900 border-[3px] border-white dark:border-sky-400/30 gtw-card-shadow p-3.5 space-y-2.5">' +
        '<h2 class="font-display font-extrabold text-base sm:text-lg text-slate-900 dark:text-white text-center leading-snug">' +
        escapeHtml(card.question) +
        '</h2>' +
        '<div class="space-y-2">' +
        opts +
        '</div>' +
        '</div>';
    } else if (card.type === 'THIS_OR_THAT') {
      var totOpts = card.options
        .map(function (opt, idx) {
          var active = ui.answerSelectedIndex === idx;
          return (
            '<div class="flex flex-col gap-2.5">' +
            (idx === 1
              ? '<div class="mx-auto -my-1.5 z-10 w-14 h-8 rounded-full bg-[#FFD400] text-slate-900 font-display font-black text-xs uppercase flex items-center justify-center shadow-md -rotate-6 border-2 border-white">' +
                escapeHtml(t.cardOrWord) +
                '</div>'
              : '') +
            '<button type="button" data-action="select-answer-opt" data-idx="' +
            idx +
            '" class="w-full min-h-[72px] px-4 py-3.5 rounded-2xl border-2 font-display font-extrabold text-base sm:text-lg leading-snug text-center transition-all active:scale-[0.98] flex items-center justify-center gap-2 ' +
            (active
              ? 'bg-[#6DBE1E] text-white border-white shadow-[0_4px_0_0_rgba(20,58,6,0.45)]'
              : 'bg-white/15 text-white border-white/30') +
            '">' +
            '<span>' +
            escapeHtml(opt) +
            '</span>' +
            (active ? icon('Check', 'w-5 h-5 stroke-[3] shrink-0') : '') +
            '</button>' +
            '</div>'
          );
        })
        .join('');

      bodyHtml =
        '<div class="rounded-3xl bg-[#7D429E] dark:bg-[#5E2F7A] border-[3px] border-white/80 dark:border-purple-300/30 gtw-card-shadow p-3.5 flex flex-col gap-2.5">' +
        totOpts +
        '</div>';
    } else if (card.type === 'FILL_IN_THE_BLANK') {
      var previewPrompt = card.prompt.replace(
        '______',
        ui.answerText.trim()
          ? ' ' + ui.answerText.trim().toUpperCase() + ' '
          : ' ______ ',
      );
      bodyHtml =
        '<div class="rounded-3xl bg-[#FFD400] dark:bg-[#D9B100] border-[3px] border-white dark:border-yellow-200/40 gtw-card-shadow p-4 text-slate-900 space-y-3">' +
        '<div class="text-center space-y-1">' +
        '<p class="text-xs font-extrabold uppercase tracking-wider text-slate-900/75">' +
        escapeHtml(t.writeOneWordLabel) +
        '</p>' +
        '<p id="gtw-fillblank-preview" class="font-display font-black text-xl sm:text-2xl uppercase tracking-tight">' +
        escapeHtml(previewPrompt) +
        '</p>' +
        '</div>' +
        '<input id="gtw-answer-input" type="text" value="' +
        escapeHtml(ui.answerText) +
        '" maxlength="28" autocomplete="off" autocorrect="off" placeholder="' +
        escapeHtml(t.yourWordPlaceholder) +
        '" class="w-full h-13 px-4 rounded-2xl bg-white text-slate-900 font-display font-extrabold text-lg text-center border-2 border-slate-900/15 focus:outline-none focus:border-[#4F980E] shadow-inner" />' +
        '</div>';
    } else {
      bodyHtml =
        '<div class="rounded-3xl bg-gradient-to-br from-[#0F766E] to-[#0E7490] border-[3px] border-white/85 gtw-card-shadow p-3.5 text-white space-y-2.5">' +
        '<p class="text-center text-xs font-extrabold uppercase tracking-wider text-white/90">' +
        escapeHtml(t.mashupAnswerLabel) +
        '</p>' +
        '<div class="flex flex-col items-center gap-1.5">' +
        '<div class="w-full rounded-2xl bg-[#FF6B4A] border-2 border-white/80 px-3 py-2 text-center">' +
        '<span class="text-[10px] font-display font-black uppercase tracking-widest text-white/85">' +
        escapeHtml(t.mashupCategoryLabel) +
        '</span>' +
        '<p class="font-display font-black text-base sm:text-lg leading-tight">' +
        escapeHtml(card.category) +
        '</p>' +
        '</div>' +
        '<div class="-my-3 z-10 w-7 h-7 rounded-full bg-[#FFD400] text-slate-900 font-display font-black text-base flex items-center justify-center border-2 border-white shadow-sm">+</div>' +
        '<div class="w-full rounded-2xl bg-white dark:bg-slate-900 px-3 py-2 text-center">' +
        '<span class="text-[10px] font-display font-black uppercase tracking-widest text-teal-600 dark:text-teal-400">' +
        escapeHtml(t.mashupDescriptorLabel) +
        '</span>' +
        '<p class="font-display font-black text-lg sm:text-xl uppercase text-slate-900 dark:text-white leading-tight">' +
        escapeHtml(card.descriptor) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<div class="space-y-1">' +
        '<input id="gtw-answer-input" type="text" value="' +
        escapeHtml(ui.answerText) +
        '" maxlength="34" autocomplete="off" autocorrect="off" placeholder="' +
        escapeHtml(t.mashupAnswerPlaceholder) +
        '" class="w-full h-13 px-4 rounded-2xl bg-white text-slate-900 font-display font-extrabold text-lg text-center border-2 border-white focus:outline-none focus:border-[#FFD400] shadow-inner" />' +
        '<p id="gtw-mashup-warning" class="text-xs font-extrabold text-[#FFD400] flex items-center justify-center gap-1.5' +
        (ansState.containsForbidden ? '' : ' gtw-hidden') +
        '">' +
        icon('AlertCircle', 'w-4 h-4 shrink-0') +
        '<span>' +
        escapeHtml(t.mashupNoDescriptorWarning(card.descriptor)) +
        '</span>' +
        '</p>' +
        '</div>' +
        '</div>';
    }

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: player.name,
        subtitle: t.playerAnswerSubtitle(
          playerPosition,
          totalPlayers,
          roundNumber,
          totalRounds,
        ),
        homeAction: 'go-home',
      }) +
      '<main class="flex-1 min-h-0 px-safe py-1.5 flex flex-col justify-between max-w-lg mx-auto w-full gap-2">' +
      '<div class="shrink-0 space-y-2">' +
      '<div class="flex items-center justify-between px-3.5 py-1.5 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-white/70 dark:border-slate-700/80 shadow-xs">' +
      '<span class="text-xs font-extrabold text-slate-600 dark:text-slate-300">' +
      escapeHtml(GTW.logic.getCardTypeLabel(card.type, settings.lang)) +
      '</span>' +
      renderTeamBadge(player.team, 'sm', false, false) +
      '</div>' +
      (settings.timerEnabled ? renderTimerMarkup() : '') +
      '</div>' +
      '<div class="flex-1 min-h-0 flex flex-col justify-center">' +
      bodyHtml +
      '</div>' +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-lg mx-auto">' +
      '<button id="gtw-submit-answer-btn" type="button" data-action="submit-answer" ' +
      (!ansState.canSubmit ? 'disabled' : '') +
      ' class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press disabled:opacity-45">' +
      icon('Check', 'w-5 h-5 stroke-[3]') +
      '<span>' +
      escapeHtml(
        playerPosition < totalPlayers ? t.saveAndPassBtn : t.saveAndRevealBtn,
      ) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function renderRevealAnswersScreen() {
    var t = getT();
    var card = getCurrentCard();
    if (!card) return '';
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var counts = getTeamCounts();
    var playerMap = new Map();
    for (var i = 0; i < state.players.length; i++) {
      playerMap.set(state.players[i].id, state.players[i]);
    }
    var evaluation = GTW.logic.evaluateAnswerGroups(state.answerGroups);
    var topSet = new Set(evaluation.topGroupIds);
    var allowMerge =
      (card.type === 'FILL_IN_THE_BLANK' || card.type === 'MEDIUM_MASHUP') &&
      state.answerGroups.length > 1;

    var bannerTitle = t.revealWinnerTitle;
    var bannerSub = t.revealWinnerSub;
    var bannerStyle =
      'bg-[#6DBE1E] text-white border-[#3C7609] dark:border-lime-300/50';

    if (evaluation.outcome === 'all_same') {
      bannerTitle = t.revealAllSameTitle;
      bannerSub = t.revealAllSameSub;
    } else if (evaluation.outcome === 'tie_green_only') {
      bannerTitle = t.revealTieTitle;
      bannerSub = t.revealTieSub;
      bannerStyle =
        'bg-[#FFD400] text-slate-900 border-amber-500/80 dark:border-yellow-200/60';
    } else if (evaluation.outcome === 'all_different') {
      bannerTitle = t.revealAllDiffTitle;
      bannerSub = t.revealAllDiffSub;
      bannerStyle =
        'bg-[#F58C1B] text-white border-[#A65005] dark:border-orange-300/50';
    }

    var mergeBarHtml = '';
    if (allowMerge) {
      mergeBarHtml =
        '<div class="shrink-0 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-sky-200 dark:border-slate-700 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs shadow-xs">' +
        '<div class="flex items-start gap-2 text-slate-800 dark:text-slate-100 font-bold leading-snug min-w-0">' +
        icon('Combine', 'w-4 h-4 text-[#2FA8DF] shrink-0 mt-0.5') +
        '<span class="whitespace-normal break-words">' +
        escapeHtml(ui.revealMergeSourceId ? t.mergeSelectTarget : t.mergeHint) +
        '</span>' +
        '</div>' +
        '<button type="button" data-action="reset-groups" aria-label="' +
        escapeHtml(t.resetMergeAria) +
        '" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 active:scale-95 transition-transform">' +
        icon('RotateCcw', 'w-4 h-4') +
        '</button>' +
        '</div>';
    }

    var groupsHtml = state.answerGroups
      .map(function (group, idx) {
        var isTop = topSet.has(group.id);
        var isSelected = ui.revealMergeSourceId === group.id;
        var cardCls = isSelected
          ? 'bg-sky-50 dark:bg-sky-950/60 border-[#2FA8DF] ring-2 ring-[#2FA8DF]/40'
          : isTop
            ? 'bg-white dark:bg-slate-900 border-[#6DBE1E]'
            : 'bg-white/90 dark:bg-slate-900/85 border-white/70 dark:border-slate-700/80';

        var chipsHtml = group.playerIds
          .map(function (pid) {
            var p = playerMap.get(pid);
            if (!p) return '';
            return (
              '<div class="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 pl-2.5 pr-1 py-1">' +
              '<span class="text-xs font-extrabold text-slate-800 dark:text-slate-100">' +
              escapeHtml(p.name) +
              '</span>' +
              renderTeamBadge(p.team, 'sm', false, false) +
              '</div>'
            );
          })
          .join('');

        return (
          '<div ' +
          (allowMerge
            ? 'data-action="tap-answer-group" data-group-id="' +
              escapeHtml(group.id) +
              '" '
            : '') +
          'class="rounded-2xl p-3.5 border-2 transition-all gtw-card-shadow gtw-anim-card-up ' +
          (allowMerge ? 'cursor-pointer active:scale-[0.99] ' : '') +
          cardCls +
          '" style="animation-delay:' +
          idx * 40 +
          'ms">' +
          '<div class="flex items-center justify-between gap-2 mb-2">' +
          '<span class="font-display font-black text-base sm:text-lg text-slate-900 dark:text-white leading-tight break-words">' +
          escapeHtml(group.label) +
          '</span>' +
          '<span class="shrink-0 h-8 px-2.5 rounded-xl font-display font-black text-sm flex items-center gap-1 tabular-nums ' +
          (isTop
            ? 'bg-[#6DBE1E] text-white'
            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300') +
          '">' +
          (isTop ? icon('Check', 'w-4 h-4 stroke-[3]') : '') +
          '<span>' +
          group.playerIds.length +
          '</span>' +
          '</span>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1.5">' +
          chipsHtml +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: t.revealTitle,
        subtitle: t.questionTitle(roundNumber, totalRounds),
        homeAction: 'go-home',
      }) +
      renderScoreboardBar(counts.green, counts.orange) +
      '<main class="flex-1 min-h-0 px-safe pb-1.5 flex flex-col max-w-2xl mx-auto w-full gap-2">' +
      '<div class="shrink-0 rounded-2xl px-3.5 py-2.5 border-2 shadow-sm gtw-anim-banner ' +
      bannerStyle +
      '">' +
      '<div class="flex items-center gap-1.5">' +
      icon('Sparkles', 'w-4 h-4 shrink-0') +
      '<h2 class="font-display font-black text-sm sm:text-base leading-tight">' +
      escapeHtml(bannerTitle) +
      '</h2>' +
      '</div>' +
      '<p class="text-xs font-bold opacity-90 mt-0.5 leading-snug">' +
      escapeHtml(bannerSub) +
      '</p>' +
      '</div>' +
      mergeBarHtml +
      '<div class="flex-1 min-h-0 gtw-scroll space-y-2 pr-0.5">' +
      groupsHtml +
      '</div>' +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-2xl mx-auto">' +
      '<button type="button" data-action="confirm-phone-scoring" class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
      icon('Check', 'w-5 h-5 stroke-[3]') +
      '<span>' +
      escapeHtml(t.applyScoringBtn) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function renderBoardsScoringScreen() {
    var t = getT();
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var counts = getTeamCounts();
    var isLastRound = roundNumber >= totalRounds;
    var tab = ui.boardsTab;
    var outcomeMode = ui.boardsOutcomeMode;

    function getPreview(player) {
      var selected = ui.boardsSelectedIds.has(player.id);
      if (outcomeMode === 'all_different') {
        return {label: t.previewToOrange, positive: false};
      }
      if (outcomeMode === 'tie_green_only') {
        if (selected && player.team === 'green') {
          return {label: t.previewStayGreen, positive: true};
        }
        return {label: t.previewToOrange, positive: false};
      }
      if (selected) {
        return player.team === 'green'
          ? {label: t.previewStayGreen, positive: true}
          : {label: t.previewJoinGreen, positive: true};
      }
      return {label: t.previewToOrange, positive: false};
    }

    var outcomeSelectorHtml = '';
    if (tab === 'round') {
      var outcomeOpts = [
        {id: 'winner', label: t.outcomeWinner},
        {id: 'tie_green_only', label: t.outcomeTie},
        {id: 'all_different', label: t.outcomeAllDiff},
      ];
      outcomeSelectorHtml =
        '<div class="shrink-0 grid grid-cols-3 gap-1.5">' +
        outcomeOpts
          .map(function (opt) {
            var active = outcomeMode === opt.id;
            var cls = active
              ? opt.id === 'winner'
                ? 'bg-[#6DBE1E] text-white border-white'
                : opt.id === 'tie_green_only'
                  ? 'bg-[#FFD400] text-slate-900 border-white'
                  : 'bg-[#F58C1B] text-white border-white'
              : 'bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border-white/60 dark:border-slate-700';
            return (
              '<button type="button" data-action="boards-outcome" data-outcome="' +
              opt.id +
              '" class="h-10 px-2 rounded-xl font-display font-extrabold text-xs border-2 transition-colors ' +
              cls +
              '">' +
              escapeHtml(opt.label) +
              '</button>'
            );
          })
          .join('') +
        '</div>';
    }

    var helperText =
      tab === 'manual'
        ? t.manualHelper
        : outcomeMode === 'all_different'
          ? t.allDiffHelper
          : outcomeMode === 'tie_green_only'
            ? t.tieHelper
            : t.winnerHelper;

    var listHtml = state.players
      .map(function (player) {
        var isGreen = player.team === 'green';
        if (tab === 'manual') {
          return (
            '<div class="rounded-2xl p-3 border-2 flex items-center justify-between gap-2 gtw-card-shadow ' +
            (isGreen
              ? 'bg-lime-50 dark:bg-slate-900 border-[#6DBE1E]'
              : 'bg-orange-50 dark:bg-slate-900 border-[#F58C1B]') +
            '">' +
            '<div class="min-w-0 flex-1">' +
            '<p class="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">' +
            escapeHtml(player.name) +
            '</p>' +
            '<div class="mt-1">' +
            renderTeamBadge(player.team, 'sm', true, true, player.id) +
            '</div>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 shrink-0">' +
            '<button type="button" data-action="adjust-score" data-player-id="' +
            escapeHtml(player.id) +
            '" data-delta="-1" ' +
            (player.score <= 0 ? 'disabled' : '') +
            ' aria-label="' +
            escapeHtml(t.scoreMinusAria(player.name)) +
            '" class="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-35">' +
            icon('Minus', 'w-5 h-5 stroke-[2.8]') +
            '</button>' +
            '<span class="w-10 text-center font-display font-black text-2xl text-slate-900 dark:text-white tabular-nums">' +
            player.score +
            '</span>' +
            '<button type="button" data-action="adjust-score" data-player-id="' +
            escapeHtml(player.id) +
            '" data-delta="1" aria-label="' +
            escapeHtml(t.scorePlusAria(player.name)) +
            '" class="w-11 h-11 rounded-xl bg-[#6DBE1E] text-white flex items-center justify-center active:scale-95 transition-transform shadow-xs">' +
            icon('Plus', 'w-5 h-5 stroke-[2.8]') +
            '</button>' +
            '</div>' +
            '</div>'
          );
        }

        var selected = ui.boardsSelectedIds.has(player.id);
        var preview = getPreview(player);
        var rowCls = selected
          ? 'bg-lime-50 dark:bg-lime-950/50 border-[#6DBE1E] ring-2 ring-[#6DBE1E]/40'
          : isGreen
            ? 'bg-white/95 dark:bg-slate-900/95 border-[#6DBE1E]/60'
            : 'bg-white/95 dark:bg-slate-900/95 border-[#F58C1B]/60';

        return (
          '<button type="button" data-action="boards-toggle-player" data-player-id="' +
          escapeHtml(player.id) +
          '" ' +
          (outcomeMode === 'all_different' ? 'disabled' : '') +
          ' class="w-full rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 text-left transition-all active:scale-[0.99] gtw-card-shadow ' +
          rowCls +
          '">' +
          '<div class="flex items-center gap-2.5 min-w-0 flex-1">' +
          '<div class="w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 transition-colors ' +
          (selected
            ? 'bg-[#6DBE1E] border-[#3C7609] text-white'
            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600') +
          '">' +
          (selected ? icon('Check', 'w-5 h-5 stroke-[3]') : '') +
          '</div>' +
          '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-2">' +
          '<span class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">' +
          escapeHtml(player.name) +
          '</span>' +
          '<span class="text-xs font-display font-black text-slate-500 dark:text-slate-400 tabular-nums">' +
          escapeHtml(t.pointsCount(player.score)) +
          '</span>' +
          '</div>' +
          '<p class="text-xs font-extrabold mt-0.5 ' +
          (preview.positive
            ? 'text-[#44860A] dark:text-[#9BE03B]'
            : 'text-slate-500 dark:text-slate-400') +
          '">' +
          escapeHtml(preview.label) +
          '</p>' +
          '</div>' +
          '</div>' +
          '<div class="shrink-0">' +
          renderTeamBadge(player.team, 'sm', false, false) +
          '</div>' +
          '</button>'
        );
      })
      .join('');

    var footerBtn =
      tab === 'round'
        ? '<button type="button" data-action="boards-apply-scoring" class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
          icon('Check', 'w-5 h-5 stroke-[3]') +
          '<span>' +
          escapeHtml(t.applyRoundScoresBtn) +
          '</span>' +
          '</button>'
        : '<button type="button" data-action="boards-next-direct" class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
          '<span>' +
          escapeHtml(
            isLastRound
              ? t.showFinalResultsBtn
              : t.nextQuestionBtn(roundNumber + 1, totalRounds),
          ) +
          '</span>' +
          icon('ArrowRight', 'w-5 h-5 stroke-[2.8]') +
          '</button>';

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: t.boardsScoringTitle(roundNumber, totalRounds),
        subtitle: t.teamsSummarySub(counts.green, counts.orange),
        backAction: 'back-to-question',
        homeAction: 'go-home',
      }) +
      '<main class="flex-1 min-h-0 px-safe py-2 flex flex-col max-w-2xl mx-auto w-full gap-2.5">' +
      '<div class="shrink-0 grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/85 dark:bg-slate-900/90 border border-white/70 dark:border-slate-700/80 shadow-xs">' +
      '<button type="button" data-action="boards-tab" data-tab="round" class="h-10 rounded-xl font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ' +
      (tab === 'round'
        ? 'bg-[#6DBE1E] text-white shadow-xs'
        : 'text-slate-700 dark:text-slate-300') +
      '">' +
      icon('Sparkles', 'w-4 h-4') +
      '<span>' +
      escapeHtml(t.tabByRules) +
      '</span>' +
      '</button>' +
      '<button type="button" data-action="boards-tab" data-tab="manual" class="h-10 rounded-xl font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ' +
      (tab === 'manual'
        ? 'bg-[#2FA8DF] text-white shadow-xs'
        : 'text-slate-700 dark:text-slate-300') +
      '">' +
      icon('SlidersHorizontal', 'w-4 h-4') +
      '<span>' +
      escapeHtml(t.tabManual) +
      '</span>' +
      '</button>' +
      '</div>' +
      outcomeSelectorHtml +
      '<p class="shrink-0 text-center text-xs font-extrabold text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]">' +
      escapeHtml(helperText) +
      '</p>' +
      '<div class="flex-1 min-h-0 gtw-scroll space-y-2 pr-0.5">' +
      listHtml +
      '</div>' +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-2xl mx-auto">' +
      footerBtn +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function renderRoundResultsScreen() {
    var t = getT();
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var counts = getTeamCounts();
    var standings = GTW.logic.getSortedStandings(state.players, settings.lang);
    var isLastRound = roundNumber >= totalRounds;
    var summary = state.lastRoundSummary;
    var editMode = ui.roundResultsEditMode;
    var canUndo = state.undoStack.length > 0;

    var headline = t.roundResultsDefaultTitle;
    if (summary && summary.outcome === 'all_same')
      headline = t.roundResultsAllSame;
    else if (summary && summary.outcome === 'tie_green_only')
      headline = t.roundResultsTie;
    else if (summary && summary.outcome === 'all_different')
      headline = t.roundResultsAllDiff;
    else if (summary && summary.winningLabels && summary.winningLabels.length) {
      headline = t.roundResultsWinningAnswer(summary.winningLabels[0]);
    }

    var rowsHtml = standings
      .map(function (player, idx) {
        var isGreen = player.team === 'green';
        var roundOutcome =
          summary && summary.playerOutcomes
            ? summary.playerOutcomes[player.id]
            : null;
        var delta = roundOutcome ? roundOutcome.delta : player.lastDelta;

        var rightHtml = editMode
          ? '<div class="flex items-center gap-1 shrink-0">' +
            '<button type="button" data-action="adjust-score" data-player-id="' +
            escapeHtml(player.id) +
            '" data-delta="-1" ' +
            (player.score <= 0 ? 'disabled' : '') +
            ' aria-label="' +
            escapeHtml(t.scoreMinusAria(player.name)) +
            '" class="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center active:scale-95 disabled:opacity-35">' +
            icon('Minus', 'w-4 h-4 stroke-[2.8]') +
            '</button>' +
            '<span class="w-8 text-center font-display font-black text-xl text-slate-900 dark:text-white tabular-nums">' +
            player.score +
            '</span>' +
            '<button type="button" data-action="adjust-score" data-player-id="' +
            escapeHtml(player.id) +
            '" data-delta="1" aria-label="' +
            escapeHtml(t.scorePlusAria(player.name)) +
            '" class="w-10 h-10 rounded-xl bg-[#6DBE1E] text-white flex items-center justify-center active:scale-95">' +
            icon('Plus', 'w-4 h-4 stroke-[2.8]') +
            '</button>' +
            '</div>'
          : '<div class="text-right shrink-0 pr-1">' +
            '<span class="font-display font-black text-2xl text-slate-900 dark:text-white tabular-nums leading-none">' +
            player.score +
            '</span>' +
            '<span class="block text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500">' +
            escapeHtml(t.pointsShort) +
            '</span>' +
            '</div>';

        var answerQuote = '';
        if (roundOutcome && roundOutcome.answerText && !editMode) {
          answerQuote =
            '<span class="text-xs font-bold text-slate-500 dark:text-slate-400 truncate max-w-[140px]">' +
            escapeHtml(
              settings.lang === 'ru'
                ? '«' + roundOutcome.answerText + '»'
                : '“' + roundOutcome.answerText + '”',
            ) +
            '</span>';
        }

        return (
          '<div class="rounded-2xl p-3 border-2 gtw-card-shadow flex items-center justify-between gap-2 gtw-anim-card-up ' +
          (isGreen
            ? 'bg-lime-50/95 dark:bg-slate-900 border-[#6DBE1E]'
            : 'bg-orange-50/95 dark:bg-slate-900 border-[#F58C1B]') +
          '" style="animation-delay:' +
          idx * 30 +
          'ms">' +
          '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-2">' +
          '<span class="w-5 text-xs font-display font-black text-slate-400 dark:text-slate-500 tabular-nums">#' +
          (idx + 1) +
          '</span>' +
          '<span class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">' +
          escapeHtml(player.name) +
          '</span>' +
          (delta > 0 && !editMode
            ? '<span class="font-display font-black text-xs px-1.5 py-0.5 rounded-lg bg-[#6DBE1E] text-white tabular-nums">+' +
              delta +
              '</span>'
            : '') +
          '</div>' +
          '<div class="mt-1 pl-7 flex items-center gap-2 flex-wrap">' +
          renderTeamBadge(
            player.team,
            'sm',
            editMode,
            editMode,
            editMode ? player.id : null,
          ) +
          answerQuote +
          '</div>' +
          '</div>' +
          rightHtml +
          '</div>'
        );
      })
      .join('');

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: t.afterQuestionTitle(roundNumber, totalRounds),
        subtitle: t.teamsSummarySub(counts.green, counts.orange),
        homeAction: 'go-home',
        undoAction: canUndo ? 'undo-round' : null,
      }) +
      '<main class="flex-1 min-h-0 px-safe py-2 flex flex-col max-w-2xl mx-auto w-full gap-2.5">' +
      '<div class="shrink-0 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 px-3.5 py-2.5 gtw-card-shadow flex items-center justify-between gap-2">' +
      '<div class="min-w-0 flex-1">' +
      '<p class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-snug break-words">' +
      escapeHtml(headline) +
      '</p>' +
      '<p class="text-xs font-semibold text-slate-500 dark:text-slate-400">' +
      escapeHtml(editMode ? t.roundResultsEditSub : t.roundResultsViewSub) +
      '</p>' +
      '</div>' +
      '<button type="button" data-action="toggle-results-edit" class="h-10 px-3 rounded-xl font-display font-extrabold text-xs flex items-center gap-1.5 shrink-0 transition-colors ' +
      (editMode
        ? 'bg-[#2FA8DF] text-white'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200') +
      '">' +
      icon('SlidersHorizontal', 'w-3.5 h-3.5') +
      '<span>' +
      escapeHtml(editMode ? t.doneBtn : t.editScoresToggle) +
      '</span>' +
      '</button>' +
      '</div>' +
      '<div class="flex-1 min-h-0 gtw-scroll space-y-2 pr-0.5">' +
      rowsHtml +
      '</div>' +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-2xl mx-auto">' +
      '<button type="button" data-action="advance-round" class="w-full h-14 rounded-2xl bg-gradient-to-b from-[#8CD62E] to-[#63AF17] border-2 border-white dark:border-lime-200/70 text-white font-display font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 gtw-btn-press">' +
      (isLastRound
        ? icon('Trophy', 'w-5 h-5') +
          '<span>' +
          escapeHtml(t.showWinnerBtn) +
          '</span>'
        : '<span>' +
          escapeHtml(t.nextRoundCta(roundNumber + 1, totalRounds)) +
          '</span>' +
          icon('ArrowRight', 'w-5 h-5 stroke-[2.8]')) +
      '</button>' +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  function renderFinalResultsScreen() {
    var t = getT();
    var totalRounds = getTotalRounds();
    var showScores = state.mode === 'phone' || state.trackScoresInBoardsMode;
    var standings = GTW.logic.getSortedStandings(state.players, settings.lang);
    var topScore = standings[0] ? standings[0].score : 0;
    var winners = standings.filter(function (p) {
      return p.score === topScore;
    });
    var awards = showScores
      ? GTW.logic.computeFinalAwards(state.players, state.playerStats)
      : [];

    var bannerInner = showScores
      ? '<p class="font-display font-extrabold text-[11px] uppercase tracking-widest opacity-90">' +
        escapeHtml(winners.length > 1 ? t.winnerPlural : t.winnerSingular) +
        '</p>' +
        '<h2 class="font-display font-black text-xl sm:text-2xl mt-0.5 leading-tight truncate">' +
        escapeHtml(
          winners
            .map(function (w) {
              return w.name;
            })
            .join(' & '),
        ) +
        '</h2>' +
        '<p class="font-display font-black text-base text-[#FFD400] mt-0.5 tabular-nums">' +
        escapeHtml(t.pointsCount(topScore)) +
        '</p>'
      : '<h2 class="font-display font-black text-2xl sm:text-3xl leading-tight">' +
        escapeHtml(t.deckFinishedTitle) +
        '</h2>' +
        '<p class="text-sm font-bold text-white/90 mt-1">' +
        escapeHtml(t.deckFinishedSub) +
        '</p>';

    var tabsHtml = '';
    var contentHtml = '';
    if (showScores) {
      tabsHtml =
        '<div class="shrink-0 grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/85 dark:bg-slate-900/85 border border-white/70 dark:border-slate-700/80 shadow-xs">' +
        '<button type="button" data-action="final-tab" data-tab="standings" class="h-10 rounded-xl font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ' +
        (ui.finalActiveTab === 'standings'
          ? 'bg-[#6DBE1E] text-white shadow-xs'
          : 'text-slate-600 dark:text-slate-300') +
        '">' +
        icon('Trophy', 'w-4 h-4') +
        '<span>' +
        escapeHtml(t.finalTabStandings) +
        '</span>' +
        '</button>' +
        '<button type="button" data-action="final-tab" data-tab="stats" class="h-10 rounded-xl font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ' +
        (ui.finalActiveTab === 'stats'
          ? 'bg-[#2FA8DF] text-white shadow-xs'
          : 'text-slate-600 dark:text-slate-300') +
        '">' +
        icon('BarChart3', 'w-4 h-4') +
        '<span>' +
        escapeHtml(t.finalTabStats) +
        '</span>' +
        '</button>' +
        '</div>';

      if (ui.finalActiveTab === 'standings') {
        contentHtml =
          '<div class="flex-1 min-h-0 gtw-scroll space-y-2 pr-0.5">' +
          standings
            .map(function (player, idx) {
              var isWinner = player.score === topScore;
              return (
                '<div class="rounded-2xl p-3 border-2 gtw-card-shadow flex items-center justify-between gap-2 gtw-anim-card-up ' +
                (isWinner
                  ? 'bg-[#FFFBEA] dark:bg-amber-950/35 border-[#FFD400]'
                  : 'bg-white/95 dark:bg-slate-900/95 border-white/70 dark:border-slate-700/80') +
                '" style="animation-delay:' +
                idx * 40 +
                'ms">' +
                '<div class="flex items-center gap-2.5 min-w-0">' +
                '<span class="w-7 h-7 rounded-xl font-display font-black text-sm flex items-center justify-center shrink-0 tabular-nums ' +
                (isWinner
                  ? 'bg-[#FFD400] text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400') +
                '">' +
                (idx + 1) +
                '</span>' +
                '<div class="min-w-0">' +
                '<p class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">' +
                escapeHtml(player.name) +
                '</p>' +
                '<div class="mt-1">' +
                renderTeamBadge(player.team, 'sm', false, false) +
                '</div>' +
                '</div>' +
                '</div>' +
                '<span class="font-display font-black text-2xl text-slate-900 dark:text-white tabular-nums pr-1">' +
                player.score +
                '</span>' +
                '</div>'
              );
            })
            .join('') +
          '</div>';
      } else {
        var kpis = [
          {label: t.statRoundsPlayed, value: state.matchStats.totalRoundsScored},
          {
            label: t.statDoubleBonuses,
            value: state.matchStats.totalDoubleBonuses,
          },
          {label: t.statUnanimous, value: state.matchStats.allSameRounds},
          {label: t.statTies, value: state.matchStats.tieRounds},
        ];

        var awardMetaMap = {
          streak: {
            title: t.awardStreakTitle,
            valFn: t.awardStreakValue,
            iconName: 'Flame',
            accent:
              'bg-lime-100 dark:bg-lime-950/60 text-[#4F980E] dark:text-[#9BE03B]',
          },
          greenKing: {
            title: t.awardGreenKingTitle,
            valFn: t.awardGreenKingValue,
            iconName: 'Award',
            accent:
              'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
          },
          orangeRebel: {
            title: t.awardOrangeRebelTitle,
            valFn: t.awardOrangeRebelValue,
            iconName: 'Zap',
            accent:
              'bg-orange-100 dark:bg-orange-950/60 text-[#D96B06] dark:text-[#FFA63B]',
          },
          flipMaster: {
            title: t.awardFlipMasterTitle,
            valFn: t.awardFlipMasterValue,
            iconName: 'Repeat',
            accent:
              'bg-purple-100 dark:bg-purple-950/60 text-[#7D429E] dark:text-purple-300',
          },
        };

        var awardsHtml =
          awards.length > 0
            ? '<div class="space-y-2">' +
              awards
                .map(function (item, idx) {
                  var meta = awardMetaMap[item.id];
                  return (
                    '<div class="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 p-3 gtw-card-shadow flex items-center justify-between gap-2.5 gtw-anim-card-up" style="animation-delay:' +
                    idx * 40 +
                    'ms">' +
                    '<div class="flex items-center gap-2.5 min-w-0">' +
                    '<div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ' +
                    meta.accent +
                    '">' +
                    icon(meta.iconName, 'w-5 h-5') +
                    '</div>' +
                    '<div class="min-w-0">' +
                    '<p class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">' +
                    escapeHtml(meta.title) +
                    '</p>' +
                    '<p class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">' +
                    escapeHtml(item.playerNames.join(', ')) +
                    '</p>' +
                    '</div>' +
                    '</div>' +
                    '<span class="shrink-0 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-display font-extrabold text-xs tabular-nums">' +
                    escapeHtml(meta.valFn(item.value)) +
                    '</span>' +
                    '</div>'
                  );
                })
                .join('') +
              '</div>'
            : '<div class="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 p-4 text-center space-y-1.5">' +
              icon('Sparkles', 'w-6 h-6 mx-auto text-[#F58C1B]') +
              '<p class="text-xs font-bold text-slate-600 dark:text-slate-300">' +
              escapeHtml(t.statsEmptyNote) +
              '</p>' +
              '</div>';

        contentHtml =
          '<div class="flex-1 min-h-0 gtw-scroll space-y-2.5 pr-0.5">' +
          '<div class="grid grid-cols-4 gap-1.5">' +
          kpis
            .map(function (kpi) {
              return (
                '<div class="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-white/70 dark:border-slate-700/80 px-2 py-2.5 text-center gtw-card-shadow">' +
                '<p class="font-display font-black text-xl text-slate-900 dark:text-white tabular-nums leading-none">' +
                kpi.value +
                '</p>' +
                '<p class="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-1 leading-tight truncate">' +
                escapeHtml(kpi.label) +
                '</p>' +
                '</div>'
              );
            })
            .join('') +
          '</div>' +
          awardsHtml +
          '</div>';
      }
    }

    return (
      '<div class="relative z-10 h-full w-full flex flex-col">' +
      renderTopBar({
        title: t.finalTitle,
        subtitle: t.finalSubtitle(totalRounds),
        homeAction: 'final-back-home',
      }) +
      '<main class="flex-1 min-h-0 px-safe py-1.5 flex flex-col max-w-2xl mx-auto w-full gap-2.5">' +
      '<div class="shrink-0 rounded-3xl bg-gradient-to-b from-[#96DC36] to-[#5EA814] border-[3px] border-white dark:border-lime-200/80 px-4 py-3.5 text-center text-white gtw-card-shadow gtw-anim-victory">' +
      '<div class="w-12 h-12 mx-auto rounded-2xl bg-[#FFD400] text-slate-900 flex items-center justify-center shadow-md mb-1.5">' +
      icon('Trophy', 'w-7 h-7') +
      '</div>' +
      bannerInner +
      '</div>' +
      tabsHtml +
      contentHtml +
      '</main>' +
      '<footer class="shrink-0 px-safe pt-2 pb-safe">' +
      '<div class="max-w-2xl mx-auto grid grid-cols-2 gap-2.5">' +
      '<button type="button" data-action="final-back-home" class="h-14 rounded-2xl bg-white/95 dark:bg-slate-900 border-2 border-white dark:border-slate-700 text-slate-800 dark:text-white font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 gtw-btn-press">' +
      icon('Home', 'w-5 h-5') +
      '<span>' +
      escapeHtml(t.backToMenuBtn) +
      '</span>' +
      '</button>' +
      '<button type="button" data-action="play-again" class="h-14 rounded-2xl bg-[#FFD400] border-2 border-white text-slate-900 font-display font-black text-sm sm:text-base flex items-center justify-center gap-2 gtw-btn-press">' +
      icon('RotateCcw', 'w-5 h-5 stroke-[2.6]') +
      '<span>' +
      escapeHtml(t.playAgainBtn) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</footer>' +
      '</div>'
    );
  }

  /* ================= MODALS ================= */

  function renderDeckSettingsModal() {
    var t = getT();
    var totals = GTW.deck.getTotalCardCounts();
    var totalUsedAll = DECK_ORDER.reduce(function (sum, item) {
      return sum + Math.min(usedCards[item.type].length, totals[item.type]);
    }, 0);

    var itemsHtml = DECK_ORDER.map(function (item) {
      var total = totals[item.type];
      var used = Math.min(usedCards[item.type].length, total);
      var left = Math.max(0, total - used);
      var pct = total > 0 ? Math.round((used / total) * 100) : 0;
      var completed = left === 0 && total > 0;

      return (
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/70 p-3.5 space-y-2.5">' +
        '<div class="flex items-center justify-between gap-2">' +
        '<div class="flex items-center gap-2.5 min-w-0">' +
        '<span class="w-3.5 h-3.5 rounded-full shrink-0 ' +
        item.dotClass +
        '"></span>' +
        '<div class="min-w-0">' +
        '<p class="font-display font-extrabold text-sm text-slate-900 dark:text-white truncate">' +
        escapeHtml(t.cardTypes[item.type]) +
        '</p>' +
        '<div class="flex items-center gap-2 mt-0.5 flex-wrap">' +
        '<span class="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">' +
        escapeHtml(t.deckPlayedCount(used, total)) +
        '</span>' +
        (completed
          ? '<span class="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#4F980E] dark:text-[#9BE03B]">' +
            icon('CheckCircle2', 'w-3.5 h-3.5') +
            escapeHtml(t.deckCompletedBadge) +
            '</span>'
          : '<span class="text-[11px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums ' +
            item.badgeClass +
            '">' +
            escapeHtml(t.deckRemainingCount(left)) +
            '</span>') +
        '</div>' +
        '</div>' +
        '</div>' +
        '<button type="button" data-action="reset-deck" data-deck-type="' +
        item.type +
        '" ' +
        (used === 0 ? 'disabled' : '') +
        ' class="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-display font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-transform disabled:opacity-35 shrink-0">' +
        icon('RotateCcw', 'w-3.5 h-3.5') +
        '<span>' +
        escapeHtml(t.resetDeckBtn) +
        '</span>' +
        '</button>' +
        '</div>' +
        '<div class="h-2 rounded-full bg-slate-200/90 dark:bg-slate-700/80 overflow-hidden">' +
        '<div class="h-full rounded-full transition-all duration-300 ' +
        item.barClass +
        '" style="width:' +
        pct +
        '%"></div>' +
        '</div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div data-action="close-modal-backdrop" class="gtw-modal-backdrop fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">' +
      '<div data-stop-prop="1" class="gtw-modal-sheet w-full sm:max-w-lg max-h-[86dvh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-2xl flex flex-col overflow-hidden pb-safe">' +
      '<div class="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5"></div>' +
      '<div class="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">' +
      '<div class="flex items-center gap-2.5 min-w-0">' +
      '<div class="w-10 h-10 rounded-xl bg-lime-100 dark:bg-lime-900/40 text-[#4F980E] dark:text-[#9BE03B] flex items-center justify-center shrink-0">' +
      icon('Layers', 'w-5 h-5') +
      '</div>' +
      '<div class="min-w-0">' +
      '<h2 class="font-display font-extrabold text-lg text-slate-900 dark:text-white leading-tight truncate">' +
      escapeHtml(t.deckSettingsTitle) +
      '</h2>' +
      '<p class="text-xs font-semibold text-slate-500 dark:text-slate-400 leading-snug mt-0.5">' +
      escapeHtml(t.deckSettingsSub) +
      '</p>' +
      '</div>' +
      '</div>' +
      '<button type="button" data-action="close-modal" aria-label="' +
      escapeHtml(t.closeAria) +
      '" class="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-transform shrink-0">' +
      icon('X', 'w-5 h-5') +
      '</button>' +
      '</div>' +
      '<div class="flex-1 min-h-0 gtw-scroll px-4 py-3.5 space-y-2.5">' +
      itemsHtml +
      '</div>' +
      '<div class="px-4 pt-2 pb-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2">' +
      '<button type="button" data-action="reset-all-decks" ' +
      (totalUsedAll === 0 ? 'disabled' : '') +
      ' class="flex-1 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-[#C86406] dark:text-[#FFA63B] border border-orange-200 dark:border-orange-800/70 font-display font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform disabled:opacity-40">' +
      icon('RotateCcw', 'w-4 h-4') +
      '<span>' +
      escapeHtml(t.resetAllDecksBtn) +
      '</span>' +
      '</button>' +
      '<button type="button" data-action="close-modal" class="h-12 px-5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-display font-extrabold text-sm active:scale-[0.98] transition-transform shrink-0">' +
      escapeHtml(t.doneBtn) +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function renderScoreboardModal() {
    var t = getT();
    var sorted = GTW.logic.getSortedStandings(state.players, settings.lang);
    var totalRounds = getTotalRounds();
    var roundNumber = state.currentRound + 1;

    var rowsHtml = sorted
      .map(function (player, idx) {
        var isGreen = player.team === 'green';
        return (
          '<div class="rounded-2xl p-3 border-2 transition-colors flex items-center justify-between gap-2 ' +
          (isGreen
            ? 'bg-lime-50/90 dark:bg-lime-950/35 border-[#7EC829]/70 dark:border-[#7EC829]/50'
            : 'bg-orange-50/90 dark:bg-orange-950/30 border-[#F58C1B]/65 dark:border-[#F58C1B]/45') +
          '">' +
          '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-2">' +
          '<span class="text-xs font-display font-extrabold text-slate-400 dark:text-slate-500 w-4 tabular-nums">' +
          (idx + 1) +
          '</span>' +
          '<span class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">' +
          escapeHtml(player.name) +
          '</span>' +
          '</div>' +
          '<div class="mt-1 pl-6">' +
          renderTeamBadge(player.team, 'sm', true, true, player.id) +
          '</div>' +
          '</div>' +
          '<div class="flex items-center gap-1.5 shrink-0">' +
          '<button type="button" data-action="adjust-score" data-player-id="' +
          escapeHtml(player.id) +
          '" data-delta="-1" ' +
          (player.score <= 0 ? 'disabled' : '') +
          ' aria-label="' +
          escapeHtml(t.scoreMinusAria(player.name)) +
          '" class="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40">' +
          icon('Minus', 'w-4 h-4 stroke-[2.8]') +
          '</button>' +
          '<span class="w-9 text-center font-display font-black text-xl text-slate-900 dark:text-white tabular-nums">' +
          player.score +
          '</span>' +
          '<button type="button" data-action="adjust-score" data-player-id="' +
          escapeHtml(player.id) +
          '" data-delta="1" aria-label="' +
          escapeHtml(t.scorePlusAria(player.name)) +
          '" class="w-11 h-11 rounded-xl bg-[#6DBE1E] text-white flex items-center justify-center active:scale-95 transition-transform shadow-xs">' +
          icon('Plus', 'w-4 h-4 stroke-[2.8]') +
          '</button>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<div data-action="close-modal-backdrop" class="gtw-modal-backdrop fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">' +
      '<div data-stop-prop="1" class="gtw-modal-sheet w-full sm:max-w-lg max-h-[86dvh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-2xl flex flex-col overflow-hidden pb-safe">' +
      '<div class="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5"></div>' +
      '<div class="px-5 pt-3.5 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">' +
      '<div>' +
      '<h2 class="font-display font-extrabold text-lg text-slate-900 dark:text-white">' +
      escapeHtml(t.scoreboardTitle) +
      '</h2>' +
      '<p class="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">' +
      escapeHtml(t.scoreboardSub(Math.min(roundNumber, totalRounds), totalRounds)) +
      '</p>' +
      '</div>' +
      '<button type="button" data-action="close-modal" aria-label="' +
      escapeHtml(t.closeAria) +
      '" class="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-transform">' +
      icon('X', 'w-5 h-5') +
      '</button>' +
      '</div>' +
      '<div class="flex-1 min-h-0 gtw-scroll px-4 py-3 space-y-2.5">' +
      rowsHtml +
      '</div>' +
      '<div class="px-4 pt-2 pb-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">' +
      '<span class="flex items-center gap-1.5 font-semibold">' +
      icon('RotateCcw', 'w-3.5 h-3.5') +
      escapeHtml(t.maxTrackNote) +
      '</span>' +
      '<button type="button" data-action="close-modal" class="h-11 px-5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-display font-extrabold text-sm active:scale-95 transition-transform">' +
      escapeHtml(t.doneBtn) +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function renderTogglePill(on) {
    return (
      '<span class="w-12 h-7 rounded-full p-1 transition-colors shrink-0 flex items-center ' +
      (on
        ? 'bg-[#6DBE1E] justify-end'
        : 'bg-slate-300 dark:bg-slate-600 justify-start') +
      '"><span class="w-5 h-5 rounded-full bg-white shadow-xs"></span></span>'
    );
  }

  function renderSettingsModal() {
    var t = getT();
    var tab = ui.settingsTab;
    var hasActive = hasInProgressGame() || hasResumableGame();
    var wakeSupported = GTW.wakeLock.isSupported();
    var wakeActive = GTW.wakeLock.isActive();
    var isOnline = GTW.pwa.isOnline();
    var isInstalled = GTW.pwa.isInstalled();
    var canPrompt = GTW.pwa.canPromptInstall();
    var isIOS = GTW.pwa.isIOS();

    var tabsBar = [
      {id: 'prefs', label: t.tabPrefs, iconName: 'Sliders'},
      {id: 'rules', label: t.tabRules, iconName: 'BookOpen'},
      {id: 'app', label: t.tabOffline, iconName: 'Smartphone'},
    ]
      .map(function (item) {
        var active = tab === item.id;
        return (
          '<button type="button" data-action="settings-tab" data-tab="' +
          item.id +
          '" class="h-10 rounded-xl font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all ' +
          (active
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400') +
          '">' +
          icon(item.iconName, 'w-4 h-4') +
          '<span>' +
          escapeHtml(item.label) +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    var bodyHtml = '';
    if (tab === 'prefs') {
      var themeBtns = [
        {value: 'light', label: t.themeLight, iconName: 'Sun'},
        {value: 'dark', label: t.themeDark, iconName: 'Moon'},
        {value: 'system', label: t.themeSystem, iconName: 'Monitor'},
      ]
        .map(function (opt) {
          var active = settings.theme === opt.value;
          return (
            '<button type="button" data-action="set-theme" data-theme="' +
            opt.value +
            '" class="h-11 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border-2 transition-colors ' +
            (active
              ? 'bg-[#6DBE1E] text-white border-[#4F980E]'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700') +
            '">' +
            icon(opt.iconName, 'w-4 h-4') +
            '<span>' +
            escapeHtml(opt.label) +
            '</span>' +
            '</button>'
          );
        })
        .join('');

      var timerDurBtns = settings.timerEnabled
        ? '<div class="grid grid-cols-4 gap-1.5 pt-1">' +
          TIMER_DURATIONS.map(function (sec) {
            var active = settings.timerSeconds === sec;
            return (
              '<button type="button" data-action="set-timer-sec" data-sec="' +
              sec +
              '" class="h-10 rounded-xl font-display font-extrabold text-xs tabular-nums border-2 transition-colors ' +
              (active
                ? 'bg-[#6DBE1E] text-white border-[#4F980E]'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700') +
              '">' +
              escapeHtml(t.timerSecondsShort(sec)) +
              '</button>'
            );
          }).join('') +
          '</div>'
        : '';

      bodyHtml =
        '<div class="space-y-4">' +
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-3">' +
        '<div class="flex items-center gap-3 min-w-0">' +
        '<div class="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-[#2FA8DF] flex items-center justify-center shrink-0">' +
        icon('Globe', 'w-5 h-5') +
        '</div>' +
        '<div class="min-w-0">' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.languageLabel) +
        '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400 leading-snug">' +
        escapeHtml(t.languageDesc) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<button type="button" data-action="toggle-lang" aria-label="' +
        escapeHtml(t.languageLabel) +
        '" class="h-11 px-4 rounded-xl bg-[#2FA8DF] text-white border-2 border-[#1B7CA8] font-display font-black text-sm tracking-wide shrink-0 active:scale-95 transition-transform shadow-xs">' +
        (settings.lang === 'ru' ? 'RU (EN)' : 'EN (RU)') +
        '</button>' +
        '</div>' +
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/80 dark:border-slate-700/60">' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white mb-2.5">' +
        escapeHtml(t.themeLabel) +
        '</p>' +
        '<div class="grid grid-cols-3 gap-2">' +
        themeBtns +
        '</div>' +
        '</div>' +
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-200/80 dark:divide-slate-700/60">' +
        '<button type="button" data-action="toggle-sound" class="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left">' +
        '<div class="flex items-center gap-3 min-w-0">' +
        '<div class="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">' +
        icon(settings.soundEnabled ? 'Volume2' : 'VolumeX', 'w-5 h-5') +
        '</div>' +
        '<div class="min-w-0">' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.soundLabel) +
        '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400">' +
        escapeHtml(t.soundDesc) +
        '</p>' +
        '</div>' +
        '</div>' +
        renderTogglePill(settings.soundEnabled) +
        '</button>' +
        '<button type="button" data-action="toggle-haptics" class="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left">' +
        '<div class="flex items-center gap-3 min-w-0">' +
        '<div class="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">' +
        icon('Vibrate', 'w-5 h-5') +
        '</div>' +
        '<div class="min-w-0">' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.hapticsLabel) +
        '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400">' +
        escapeHtml(t.hapticsDesc) +
        '</p>' +
        '</div>' +
        '</div>' +
        renderTogglePill(settings.hapticsEnabled) +
        '</button>' +
        '<button type="button" data-action="toggle-wakelock" class="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left">' +
        '<div class="flex items-center gap-3 min-w-0">' +
        '<div class="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">' +
        icon('Sun', 'w-5 h-5') +
        '</div>' +
        '<div class="min-w-0">' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.wakeLockLabel) +
        '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400">' +
        escapeHtml(
          wakeSupported
            ? wakeActive
              ? t.wakeLockActiveDesc
              : t.wakeLockIdleDesc
            : t.wakeLockUnsupportedDesc,
        ) +
        '</p>' +
        '</div>' +
        '</div>' +
        renderTogglePill(settings.wakeLockEnabled) +
        '</button>' +
        '<div class="px-3.5 py-3 space-y-2.5">' +
        '<button type="button" data-action="toggle-timer" class="w-full min-h-[48px] flex items-center justify-between gap-3 text-left">' +
        '<div class="flex items-center gap-3 min-w-0">' +
        '<div class="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">' +
        icon('Timer', 'w-5 h-5') +
        '</div>' +
        '<div class="min-w-0">' +
        '<p class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.timerLabel) +
        '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400">' +
        escapeHtml(t.timerDesc) +
        '</p>' +
        '</div>' +
        '</div>' +
        renderTogglePill(settings.timerEnabled) +
        '</button>' +
        timerDurBtns +
        '</div>' +
        '</div>' +
        '</div>';
    } else if (tab === 'rules') {
      bodyHtml =
        '<div class="space-y-3.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">' +
        '<div class="rounded-2xl bg-lime-50 dark:bg-lime-950/35 border border-lime-200 dark:border-lime-800/60 p-3.5">' +
        '<h3 class="font-display font-extrabold text-base text-[#3D7A09] dark:text-[#9BE03B] mb-1">' +
        escapeHtml(t.rulesGoalTitle) +
        '</h3>' +
        '<p>' +
        escapeHtml(t.rulesGoalBeforeOrange) +
        '<strong class="text-[#C86406] dark:text-[#FFA63B]">' +
        escapeHtml(t.rulesGoalOrange) +
        '</strong>' +
        escapeHtml(t.rulesGoalBetween) +
        '<strong class="text-[#3D7A09] dark:text-[#9BE03B]">' +
        escapeHtml(t.rulesGoalGreen) +
        '</strong>' +
        escapeHtml(t.rulesGoalAfter) +
        '</p>' +
        '</div>' +
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 p-3.5 space-y-2">' +
        '<h3 class="font-display font-extrabold text-base text-slate-900 dark:text-white">' +
        escapeHtml(t.rulesCardTypesTitle) +
        '</h3>' +
        '<p><strong class="text-[#1F87B8] dark:text-sky-400">' +
        escapeHtml(t.cardTypes.BEST_OF_THREE) +
        ':</strong> ' +
        escapeHtml(t.rulesBestOfThreeDesc) +
        '</p>' +
        '<p><strong class="text-[#7D429E] dark:text-purple-400">' +
        escapeHtml(t.cardTypes.THIS_OR_THAT) +
        ':</strong> ' +
        escapeHtml(t.rulesThisOrThatDesc) +
        '</p>' +
        '<p><strong class="text-[#B88C00] dark:text-[#FFD400]">' +
        escapeHtml(t.cardTypes.FILL_IN_THE_BLANK) +
        ':</strong> ' +
        escapeHtml(t.rulesFillBlankDesc) +
        '</p>' +
        '</div>' +
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 p-3.5 space-y-2">' +
        '<h3 class="font-display font-extrabold text-base text-slate-900 dark:text-white">' +
        escapeHtml(t.rulesScoringTitle) +
        '</h3>' +
        '<p>• <strong class="text-[#4F980E] dark:text-[#9BE03B]">' +
        escapeHtml(t.rulesJoinGreenLabel) +
        '</strong> ' +
        escapeHtml(t.rulesJoinGreenDesc) +
        '</p>' +
        '<p>• <strong class="text-[#4F980E] dark:text-[#9BE03B]">' +
        escapeHtml(t.rulesStayGreenLabel) +
        '</strong> ' +
        escapeHtml(t.rulesStayGreenDesc) +
        '</p>' +
        '<p>• <strong class="text-[#D96B06] dark:text-[#FFA63B]">' +
        escapeHtml(t.rulesOrangeLabel) +
        '</strong> ' +
        escapeHtml(t.rulesOrangeDesc) +
        '</p>' +
        '</div>' +
        '<div class="rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/60 p-3.5 space-y-2">' +
        '<h3 class="font-display font-extrabold text-base text-[#B95906] dark:text-[#FFB457]">' +
        escapeHtml(t.rulesSpecialTitle) +
        '</h3>' +
        '<p><strong>' +
        escapeHtml(t.rulesAllSameLabel) +
        '</strong> ' +
        escapeHtml(t.rulesAllSameDesc) +
        '</p>' +
        '<p><strong>' +
        escapeHtml(t.rulesAllDiffLabel) +
        '</strong> ' +
        escapeHtml(t.rulesAllDiffDesc) +
        '</p>' +
        '<p><strong>' +
        escapeHtml(t.rulesTieLabel) +
        '</strong> ' +
        escapeHtml(t.rulesTiePrefix) +
        '<strong>' +
        escapeHtml(t.rulesTieHighlight) +
        '</strong>' +
        escapeHtml(t.rulesTieSuffix) +
        '</p>' +
        '</div>' +
        '<div class="rounded-2xl bg-teal-50 dark:bg-teal-950/35 border border-teal-200 dark:border-teal-800/60 p-3.5 space-y-1.5">' +
        '<h3 class="font-display font-extrabold text-base text-[#0F766E] dark:text-teal-300">' +
        escapeHtml(t.rulesMashupTitle) +
        '</h3>' +
        '<p>' +
        escapeHtml(t.rulesMashupDesc) +
        '</p>' +
        '<p class="text-xs font-extrabold text-[#0F766E] dark:text-teal-300 pt-0.5">' +
        escapeHtml(t.rulesMashupExample) +
        '</p>' +
        '</div>' +
        '</div>';
    } else {
      var installBlock = '';
      if (!isInstalled && canPrompt) {
        installBlock =
          '<button type="button" data-action="pwa-prompt-install" class="w-full h-12 rounded-xl bg-[#6DBE1E] text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 gtw-btn-press">' +
          icon('Download', 'w-4 h-4') +
          escapeHtml(t.pwaInstallCta) +
          '</button>';
      } else if (!isInstalled && isIOS) {
        installBlock =
          '<div class="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 p-3 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">' +
          '<p class="font-display font-extrabold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">' +
          icon('Share', 'w-4 h-4') +
          escapeHtml(t.iosInstallTitle) +
          '</p>' +
          '<p>' +
          escapeHtml(t.iosInstallStep1) +
          '</p>' +
          '<p>' +
          escapeHtml(t.iosInstallStep2) +
          '</p>' +
          '<p>' +
          escapeHtml(t.iosInstallStep3) +
          '</p>' +
          '</div>';
      } else if (!isInstalled) {
        installBlock =
          '<p class="text-xs text-slate-500 dark:text-slate-400">' +
          escapeHtml(t.browserInstallHint) +
          '</p>';
      }

      var resetGameBlock = '';
      if (hasActive) {
        resetGameBlock =
          '<div class="rounded-2xl bg-red-50/80 dark:bg-red-950/30 p-4 border border-red-200/80 dark:border-red-900/60 space-y-2.5">' +
          '<p class="text-xs font-bold text-red-700 dark:text-red-300">' +
          escapeHtml(t.resetGamePrompt) +
          '</p>' +
          (!ui.settingsConfirmReset
            ? '<button type="button" data-action="settings-ask-reset" class="w-full h-11 rounded-xl bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-800 font-display font-bold text-sm flex items-center justify-center gap-2">' +
              icon('Trash2', 'w-4 h-4') +
              escapeHtml(t.resetGameBtn) +
              '</button>'
            : '<div class="grid grid-cols-2 gap-2">' +
              '<button type="button" data-action="settings-cancel-reset" class="h-11 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm border border-slate-200 dark:border-slate-700">' +
              escapeHtml(t.cancelBtn) +
              '</button>' +
              '<button type="button" data-action="settings-confirm-reset" class="h-11 rounded-xl bg-red-600 text-white font-display font-extrabold text-sm">' +
              escapeHtml(t.resetGameConfirmBtn) +
              '</button>' +
              '</div>') +
          '</div>';
      }

      bodyHtml =
        '<div class="space-y-4">' +
        '<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200/80 dark:border-slate-700/60 space-y-3">' +
        '<div class="flex items-center justify-between gap-2">' +
        '<div class="flex items-center gap-2.5">' +
        (isOnline
          ? icon('Wifi', 'w-5 h-5 text-[#6DBE1E]')
          : icon('WifiOff', 'w-5 h-5 text-[#F58C1B]')) +
        '<span class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(isOnline ? t.networkOnline : t.networkOffline) +
        '</span>' +
        '</div>' +
        (isInstalled
          ? '<span class="inline-flex items-center gap-1 text-xs font-extrabold text-[#4F980E] dark:text-[#9BE03B]">' +
            icon('CheckCircle2', 'w-4 h-4') +
            escapeHtml(t.pwaInstalledBadge) +
            '</span>'
          : '') +
        '</div>' +
        installBlock +
        '</div>' +
        '<div class="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 p-4 border border-emerald-200/90 dark:border-emerald-800/60 space-y-2.5">' +
        '<div class="flex items-center justify-between gap-2 flex-wrap">' +
        '<h3 class="font-display font-bold text-sm text-slate-900 dark:text-white">' +
        escapeHtml(t.reinstallTitle) +
        '</h3>' +
        '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-[11px] font-extrabold text-emerald-800 dark:text-emerald-200">' +
        icon('ShieldCheck', 'w-3.5 h-3.5') +
        escapeHtml(t.reinstallPreserveBadge) +
        '</span>' +
        '</div>' +
        '<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">' +
        escapeHtml(t.reinstallDescPrefix) +
        '<strong>' +
        escapeHtml(t.reinstallDescBold) +
        '</strong>' +
        escapeHtml(t.reinstallDescSuffix) +
        '</p>' +
        '<button type="button" data-action="reinstall-app" ' +
        (ui.settingsReinstalling || !isOnline ? 'disabled' : '') +
        ' class="w-full min-h-[48px] px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50">' +
        icon(
          'RefreshCw',
          'w-4 h-4 shrink-0' + (ui.settingsReinstalling ? ' animate-spin' : ''),
        ) +
        '<span>' +
        escapeHtml(
          ui.settingsReinstalling
            ? t.reinstallBusyBtn
            : !isOnline
              ? t.networkOffline
              : t.reinstallPreserveBtn,
        ) +
        '</span>' +
        '</button>' +
        '</div>' +
        resetGameBlock +
        '</div>';
    }

    return (
      '<div data-action="close-modal-backdrop" class="gtw-modal-backdrop fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">' +
      '<div data-stop-prop="1" class="gtw-modal-sheet w-full sm:max-w-lg h-[88dvh] sm:h-[82dvh] max-h-[700px] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-2xl flex flex-col overflow-hidden pb-safe">' +
      '<div class="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5"></div>' +
      '<div class="px-5 pt-3 pb-2.5 flex items-center justify-between gap-2">' +
      '<h2 class="font-display font-extrabold text-xl text-slate-900 dark:text-white">' +
      escapeHtml(t.settingsModalTitle) +
      '</h2>' +
      '<button type="button" data-action="close-modal" aria-label="' +
      escapeHtml(t.closeAria) +
      '" class="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-transform">' +
      icon('X', 'w-5 h-5') +
      '</button>' +
      '</div>' +
      '<div class="px-4 pb-3 border-b border-slate-200/80 dark:border-slate-800">' +
      '<div class="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">' +
      tabsBar +
      '</div>' +
      '</div>' +
      '<div class="flex-1 min-h-0 gtw-scroll px-4 py-4">' +
      bodyHtml +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  /* ================= RENDER ENGINE ================= */
  var screenContainer = null;
  var modalContainer = null;
  var confettiCanvas = null;

  function renderModals() {
    if (!modalContainer) return;
    var html = '';
    if (ui.deckModalOpen) {
      html = renderDeckSettingsModal();
    } else if (ui.scoreboardOpen) {
      html = renderScoreboardModal();
    } else if (ui.settingsOpen) {
      html = renderSettingsModal();
    }
    modalContainer.innerHTML = html;
  }

  function closeAllModalsAnimated(immediate) {
    var hasOpen = ui.deckModalOpen || ui.scoreboardOpen || ui.settingsOpen;
    if (!hasOpen) return;
    ui.deckModalOpen = false;
    ui.scoreboardOpen = false;
    ui.settingsOpen = false;
    ui.settingsConfirmReset = false;

    if (immediate || !modalContainer) {
      renderModals();
      return;
    }
    var backdrop = modalContainer.querySelector('.gtw-modal-backdrop');
    if (!backdrop) {
      renderModals();
      return;
    }
    backdrop.classList.add('is-closing');
    window.setTimeout(function () {
      if (!ui.deckModalOpen && !ui.scoreboardOpen && !ui.settingsOpen) {
        renderModals();
      }
    }, 150);
  }

  function renderScreen() {
    if (!screenContainer) return;

    if (ui.lastRoundForSkipped !== state.currentRound) {
      ui.lastRoundForSkipped = state.currentRound;
      skippedInRound.clear();
    }

    var screenKey =
      state.phase + '-' + state.currentRound + '-' + state.activePlayerIndex;
    var phaseChanged = ui.lastScreenKey !== screenKey;

    if (state.phase !== 'question' && state.phase !== 'player_answer') {
      stopTimerInterval();
    }

    if (state.phase !== 'final_results' && ui.confettiRunning) {
      GTW.confetti.stop();
      ui.confettiRunning = false;
      if (confettiCanvas) confettiCanvas.classList.add('gtw-hidden');
    }

    var html = '';
    switch (state.phase) {
      case 'home':
        html = renderHomeScreen();
        break;
      case 'setup':
        html = renderSetupScreen();
        break;
      case 'question':
        html = renderQuestionScreen();
        break;
      case 'pass_device':
        html = renderPassDeviceScreen();
        break;
      case 'player_answer':
        html = renderPlayerAnswerScreen();
        break;
      case 'reveal_answers':
        html = renderRevealAnswersScreen();
        break;
      case 'boards_scoring':
        html = renderBoardsScoringScreen();
        break;
      case 'round_results':
        html = renderRoundResultsScreen();
        break;
      case 'final_results':
        html = renderFinalResultsScreen();
        break;
    }

    screenContainer.innerHTML = html;

    if (phaseChanged) {
      ui.lastScreenKey = screenKey;
      screenContainer.classList.remove('gtw-anim-screen');
      void screenContainer.offsetWidth;
      screenContainer.classList.add('gtw-anim-screen');
    }

    // Start confetti once on entering final_results
    if (state.phase === 'final_results' && !ui.confettiRunning && confettiCanvas) {
      confettiCanvas.classList.remove('gtw-hidden');
      GTW.confetti.start(confettiCanvas);
      ui.confettiRunning = true;
    }

    // Auto-focus text input on PlayerAnswerScreen (150ms delay matching React)
    if (ui.focusTimerId) {
      window.clearTimeout(ui.focusTimerId);
      ui.focusTimerId = null;
    }
    if (state.phase === 'player_answer' && phaseChanged) {
      var curCard = getCurrentCard();
      if (
        curCard &&
        (curCard.type === 'FILL_IN_THE_BLANK' ||
          curCard.type === 'MEDIUM_MASHUP')
      ) {
        ui.focusTimerId = window.setTimeout(function () {
          var inp = document.getElementById('gtw-answer-input');
          if (inp) inp.focus();
        }, 150);
      }
    }

    ui.lastFlippedBadgeId = null;
  }

  function renderAll() {
    renderScreen();
    renderModals();
  }

  /* ================= GAME ACTIONS ================= */
  function recordPlayedCard(card) {
    if (!card) return;
    usedCards = GTW.logic.markCardAsPlayed(usedCards, card);
    persistUsedCards();
  }

  function startNewGameWithPlayers(
    playersList,
    mode,
    variant,
    roundCount,
    trackScores,
  ) {
    var t = getT();
    var sanitizedPlayers = playersList.map(function (p, idx) {
      return Object.assign({}, p, {
        name: p.name.trim() || t.playerDefaultName(idx + 1),
        team: 'orange',
        prevTeam: 'orange',
        score: 0,
        lastDelta: 0,
      });
    });
    var deck = GTW.logic.buildOfficialDeck(
      settings.lang,
      usedCards,
      variant,
      roundCount,
    );
    skippedInRound.clear();
    GTW.sound.play('cardFlip');
    GTW.haptics.trigger('flip');

    state = Object.assign({}, state, {
      mode: mode,
      gameVariant: variant,
      roundCount: roundCount,
      trackScoresInBoardsMode: trackScores,
      players: sanitizedPlayers,
      deck: deck,
      currentRound: 0,
      cardFlipped: false,
      activePlayerIndex: 0,
      answers: {},
      answerGroups: [],
      lastRoundSummary: null,
      playerStats: {},
      matchStats: GTW.storage.createEmptyMatchStats(),
      undoStack: [],
      phase: 'question',
    });
    ui.finalActiveTab = 'standings';
    persistState();
    renderAll();
  }

  function handleFlipCardInPlace() {
    if (state.cardFlipped) return;
    GTW.sound.play('cardFlip');
    GTW.haptics.trigger('flip');
    state.cardFlipped = true;
    persistState();

    var card = getCurrentCard();
    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var showScoreboard =
      state.mode === 'phone' || state.trackScoresInBoardsMode;
    var hasTimer = settings.timerEnabled || showScoreboard;

    var inner = document.getElementById('gtw-card-inner');
    var front = document.getElementById('gtw-card-front');
    var hint = document.getElementById('gtw-question-hint');
    var cta = document.getElementById('gtw-question-cta');

    if (inner && front && card) {
      front.innerHTML = renderQuestionCardFront(
        card,
        roundNumber,
        totalRounds,
        true,
        hasTimer,
      );
      inner.classList.add('is-flipped');
      if (hint) hint.textContent = getT().questionReadAloud;
      if (cta) cta.innerHTML = renderQuestionFooterCta(roundNumber, totalRounds);
      if (settings.timerEnabled) {
        syncTimer(
          settings.timerSeconds,
          true,
          roundNumber + '-' + card.id + '-open',
        );
        updateTimerDom();
      }
    } else {
      renderScreen();
    }
  }

  function handleReplaceCardInPlace() {
    var card = getCurrentCard();
    if (!card) return;
    GTW.sound.play('cardFlip');
    GTW.haptics.trigger('flip');

    var skipKey =
      card.type === 'MEDIUM_MASHUP'
        ? GTW.deck.extractMashupCategoryId(card.id)
        : card.id;
    skippedInRound.add(skipKey);

    var replacement = GTW.logic.drawReplacementCardOfSameType(
      card,
      state.deck,
      settings.lang,
      usedCards,
      skippedInRound,
    );
    state.deck = state.deck.map(function (c, idx) {
      return idx === state.currentRound ? replacement : c;
    });
    persistState();

    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var showScoreboard =
      state.mode === 'phone' || state.trackScoresInBoardsMode;
    var hasTimer = settings.timerEnabled || showScoreboard;
    var front = document.getElementById('gtw-card-front');

    if (front) {
      front.innerHTML = renderQuestionCardFront(
        replacement,
        roundNumber,
        totalRounds,
        state.cardFlipped,
        hasTimer,
      );
      if (settings.timerEnabled) {
        syncTimer(
          settings.timerSeconds,
          state.cardFlipped,
          roundNumber + '-' + replacement.id + '-open',
        );
        updateTimerDom();
      }
    } else {
      renderScreen();
    }
  }

  function handleSwapMashupWordInPlace() {
    var card = getCurrentCard();
    if (!card || card.type !== 'MEDIUM_MASHUP') return;
    GTW.sound.play('toggle');
    GTW.haptics.trigger('light');

    var swapped = GTW.deck.swapMashupDescriptor(card, settings.lang);
    state.deck = state.deck.map(function (c, idx) {
      return idx === state.currentRound ? swapped : c;
    });
    persistState();

    var roundNumber = state.currentRound + 1;
    var totalRounds = getTotalRounds();
    var showScoreboard =
      state.mode === 'phone' || state.trackScoresInBoardsMode;
    var hasTimer = settings.timerEnabled || showScoreboard;
    var front = document.getElementById('gtw-card-front');

    if (front) {
      front.innerHTML = renderQuestionCardFront(
        swapped,
        roundNumber,
        totalRounds,
        state.cardFlipped,
        hasTimer,
      );
      if (settings.timerEnabled) {
        syncTimer(
          settings.timerSeconds,
          state.cardFlipped,
          roundNumber + '-' + swapped.id + '-open',
        );
        updateTimerDom();
      }
    } else {
      renderScreen();
    }
  }

  function handleToggleLanguage() {
    playToggle();
    var nextLang = settings.lang === 'ru' ? 'en' : 'ru';
    settings = Object.assign({}, settings, {lang: nextLang});
    persistSettings();
    syncDocumentMeta();

    var nextPlayers = GTW.logic.translateDefaultPlayerNames(
      state.players,
      nextLang,
    );
    var nextDeck = GTW.logic.replaceDeckCardsForLanguage(
      state.deck,
      nextLang,
      state.recentCardIds,
    );
    var prevCard = state.deck[state.currentRound];
    var nextCard = nextDeck[state.currentRound];
    var translatedRound = GTW.logic.translateRoundAnswersForCard(
      state.answers,
      state.answerGroups,
      state.lastRoundSummary,
      prevCard,
      nextCard,
    );
    var nextUndoStack = state.undoStack.map(function (snap) {
      return Object.assign({}, snap, {
        players: GTW.logic.translateDefaultPlayerNames(snap.players, nextLang),
      });
    });

    state = Object.assign({}, state, {
      players: nextPlayers,
      deck: nextDeck,
      answers: translatedRound.answers,
      answerGroups: translatedRound.groups,
      lastRoundSummary: translatedRound.summary,
      undoStack: nextUndoStack,
    });
    persistState();
    renderAll();
  }

  function handleProceedFromQuestion() {
    var totalRounds = getTotalRounds();
    if (state.mode === 'phone') {
      GTW.sound.play('passDevice');
      GTW.haptics.trigger('light');
      state = Object.assign({}, state, {
        activePlayerIndex: 0,
        answers: {},
        answerGroups: [],
        phase: 'pass_device',
      });
      persistState();
      renderScreen();
      return;
    }

    if (state.trackScoresInBoardsMode) {
      playTap();
      ui.boardsTab = 'round';
      ui.boardsOutcomeMode = 'winner';
      ui.boardsSelectedIds = new Set();
      state = Object.assign({}, state, {phase: 'boards_scoring'});
      persistState();
      renderScreen();
      return;
    }

    // Deck-only mode
    recordPlayedCard(state.deck[state.currentRound]);
    var snapshot = {
      roundIndex: state.currentRound,
      phaseToRestore: 'question',
      players: state.players,
      answers: {},
      answerGroups: [],
      lastRoundSummary: state.lastRoundSummary,
      playerStats: state.playerStats,
      matchStats: state.matchStats,
    };

    if (state.currentRound + 1 >= totalRounds) {
      GTW.sound.play('victory');
      GTW.haptics.trigger('victory');
      state = Object.assign({}, state, {
        undoStack: state.undoStack.concat([snapshot]).slice(-MAX_UNDO_HISTORY),
        phase: 'final_results',
      });
    } else {
      GTW.sound.play('cardFlip');
      GTW.haptics.trigger('flip');
      state = Object.assign({}, state, {
        undoStack: state.undoStack.concat([snapshot]).slice(-MAX_UNDO_HISTORY),
        currentRound: state.currentRound + 1,
        cardFlipped: false,
        phase: 'question',
      });
    }
    persistState();
    renderScreen();
  }

  function handleSubmitAnswer() {
    var card = getCurrentCard();
    var activePlayer = getActivePlayer();
    if (!card || !activePlayer) return;
    var ansState = computeAnswerSubmitState(card);
    if (!ansState.canSubmit) return;

    var nextAnswers = Object.assign({}, state.answers);
    nextAnswers[activePlayer.id] = ansState.selectedValue.trim();
    var nextIndex = state.activePlayerIndex + 1;

    if (nextIndex < state.players.length) {
      GTW.sound.play('answerSubmit');
      GTW.haptics.trigger('light');
      state = Object.assign({}, state, {
        answers: nextAnswers,
        activePlayerIndex: nextIndex,
        phase: 'pass_device',
      });
    } else {
      GTW.sound.play('reveal');
      GTW.haptics.trigger('success');
      var groups = GTW.logic.buildAnswerGroups(state.players, nextAnswers);
      ui.revealMergeSourceId = null;
      state = Object.assign({}, state, {
        answers: nextAnswers,
        answerGroups: groups,
        phase: 'reveal_answers',
      });
    }
    persistState();
    renderScreen();
  }

  function handleConfirmPhoneScoring() {
    var snapshot = {
      roundIndex: state.currentRound,
      phaseToRestore: 'reveal_answers',
      players: state.players,
      answers: state.answers,
      answerGroups: state.answerGroups,
      lastRoundSummary: state.lastRoundSummary,
      playerStats: state.playerStats,
      matchStats: state.matchStats,
    };

    var scored = GTW.logic.applyPhoneRoundScoring(
      state.players,
      state.answerGroups,
      state.answers,
      state.currentRound,
    );
    var statsRes = GTW.logic.computeUpdatedStats(
      state.playerStats,
      state.matchStats,
      scored.updatedPlayers,
      scored.summary,
    );

    if (scored.summary.outcome === 'all_different') {
      GTW.sound.play('allDifferent');
      GTW.haptics.trigger('warning');
    } else if (scored.summary.outcome === 'tie_green_only') {
      GTW.sound.play('tie');
      GTW.haptics.trigger('flip');
    } else if (
      scored.updatedPlayers.some(function (p) {
        return p.lastDelta === 2;
      })
    ) {
      GTW.sound.play('stayGreen');
      GTW.haptics.trigger('success');
    } else {
      GTW.sound.play('joinGreen');
      GTW.haptics.trigger('success');
    }

    recordPlayedCard(state.deck[state.currentRound]);
    ui.roundResultsEditMode = false;

    state = Object.assign({}, state, {
      players: scored.updatedPlayers,
      lastRoundSummary: scored.summary,
      playerStats: statsRes.playerStats,
      matchStats: statsRes.matchStats,
      undoStack: state.undoStack.concat([snapshot]).slice(-MAX_UNDO_HISTORY),
      phase: 'round_results',
    });
    persistState();
    renderScreen();
  }

  function handleApplyBoardsScoring() {
    var snapshot = {
      roundIndex: state.currentRound,
      phaseToRestore: 'boards_scoring',
      players: state.players,
      answers: {},
      answerGroups: [],
      lastRoundSummary: state.lastRoundSummary,
      playerStats: state.playerStats,
      matchStats: state.matchStats,
    };

    var outcome = ui.boardsOutcomeMode;
    var scored = GTW.logic.applyBoardsRoundScoring(
      state.players,
      ui.boardsSelectedIds,
      outcome,
      state.currentRound,
    );
    var statsRes = GTW.logic.computeUpdatedStats(
      state.playerStats,
      state.matchStats,
      scored.updatedPlayers,
      scored.summary,
    );

    if (outcome === 'all_different') {
      GTW.sound.play('allDifferent');
      GTW.haptics.trigger('warning');
    } else if (outcome === 'tie_green_only') {
      GTW.sound.play('tie');
      GTW.haptics.trigger('flip');
    } else if (
      scored.updatedPlayers.some(function (p) {
        return p.lastDelta === 2;
      })
    ) {
      GTW.sound.play('stayGreen');
      GTW.haptics.trigger('success');
    } else {
      GTW.sound.play('joinGreen');
      GTW.haptics.trigger('success');
    }

    recordPlayedCard(state.deck[state.currentRound]);
    ui.roundResultsEditMode = false;

    state = Object.assign({}, state, {
      players: scored.updatedPlayers,
      lastRoundSummary: scored.summary,
      playerStats: statsRes.playerStats,
      matchStats: statsRes.matchStats,
      undoStack: state.undoStack.concat([snapshot]).slice(-MAX_UNDO_HISTORY),
      phase: 'round_results',
    });
    persistState();
    renderScreen();
  }

  function handleUndoLastRound() {
    if (!state.undoStack.length) return;
    var last = state.undoStack[state.undoStack.length - 1];
    GTW.sound.play('undo');
    GTW.haptics.trigger('medium');
    ui.revealMergeSourceId = null;
    ui.boardsSelectedIds = new Set();

    state = Object.assign({}, state, {
      currentRound: last.roundIndex,
      cardFlipped: true,
      players: last.players,
      answers: last.answers,
      answerGroups: last.answerGroups,
      lastRoundSummary: last.lastRoundSummary,
      playerStats: last.playerStats,
      matchStats: last.matchStats,
      undoStack: state.undoStack.slice(0, -1),
      phase: last.phaseToRestore,
    });
    persistState();
    renderScreen();
  }

  function handleAdvanceRound() {
    var totalRounds = getTotalRounds();
    if (state.currentRound + 1 >= totalRounds) {
      GTW.sound.play('victory');
      GTW.haptics.trigger('victory');
      ui.finalActiveTab = 'standings';
      state = Object.assign({}, state, {phase: 'final_results'});
    } else {
      GTW.sound.play('cardFlip');
      GTW.haptics.trigger('flip');
      state = Object.assign({}, state, {
        currentRound: state.currentRound + 1,
        cardFlipped: false,
        activePlayerIndex: 0,
        answers: {},
        answerGroups: [],
        phase: 'question',
      });
    }
    persistState();
    renderScreen();
  }

  function handleResetGame() {
    GTW.sound.play('dropOrange');
    GTW.haptics.trigger('warning');
    GTW.storage.clearGameState();
    var initial = createInitialGameState(settings.lang);
    state = Object.assign({}, initial, {
      gameVariant: state.gameVariant,
      roundCount: state.roundCount,
      players: state.players.map(function (p) {
        return Object.assign({}, p, {
          team: 'orange',
          prevTeam: 'orange',
          score: 0,
          lastDelta: 0,
        });
      }),
      recentCardIds: state.recentCardIds,
    });
    ui.homeConfirmDelete = false;
    persistState();
    renderAll();
  }

  function handleAddPlayer() {
    if (state.players.length >= 12) return;
    playTap();
    var trimmed = ui.setupNewName.trim();
    var fallbackName = getT().playerDefaultName(state.players.length + 1);
    state.players = state.players.concat([
      {
        id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name: trimmed || fallbackName,
        team: 'orange',
        score: 0,
        prevTeam: 'orange',
        lastDelta: 0,
      },
    ]);
    ui.setupNewName = '';
    persistState();
    renderScreen();
  }

  /* ================= EVENT DELEGATION ================= */
  function handleClick(e) {
    var target = e.target;
    if (!target || !target.closest) return;

    var actionEl = target.closest('[data-action]');
    if (!actionEl) return;

    var action = actionEl.getAttribute('data-action');

    // Clicking inside modal sheet should not close backdrop
    if (action === 'close-modal-backdrop' && target !== actionEl) {
      return;
    }

    switch (action) {
      case 'go-home':
        playTap();
        ui.homeConfirmDelete = false;
        state = Object.assign({}, state, {phase: 'home'});
        persistState();
        renderScreen();
        break;

      case 'final-back-home':
        playTap();
        ui.homeConfirmDelete = false;
        state = Object.assign({}, state, {
          deck: [],
          undoStack: [],
          phase: 'home',
        });
        persistState();
        renderScreen();
        break;

      case 'toggle-lang':
        handleToggleLanguage();
        break;

      case 'open-settings':
        playTap();
        ui.settingsTab = actionEl.getAttribute('data-tab') || 'prefs';
        ui.settingsConfirmReset = false;
        ui.settingsOpen = true;
        ui.scoreboardOpen = false;
        ui.deckModalOpen = false;
        renderModals();
        break;

      case 'open-scoreboard':
        playTap();
        ui.scoreboardOpen = true;
        ui.settingsOpen = false;
        ui.deckModalOpen = false;
        renderModals();
        break;

      case 'open-deck-modal':
        playTap();
        ui.deckModalOpen = true;
        ui.settingsOpen = false;
        ui.scoreboardOpen = false;
        renderModals();
        break;

      case 'close-modal':
      case 'close-modal-backdrop':
        GTW.sound.play('tap');
        closeAllModalsAnimated(false);
        break;

      case 'trigger-install':
        playTap();
        if (GTW.pwa.canPromptInstall()) {
          GTW.pwa.promptInstall();
        } else {
          ui.settingsTab = 'app';
          ui.settingsOpen = true;
          renderModals();
        }
        break;

      case 'pwa-prompt-install':
        GTW.pwa.promptInstall();
        break;

      case 'resume-game':
        GTW.sound.play('cardFlip');
        GTW.haptics.trigger('medium');
        state = Object.assign({}, state, {phase: 'question'});
        persistState();
        renderScreen();
        break;

      case 'home-ask-delete':
        playTap();
        ui.homeConfirmDelete = true;
        renderScreen();
        break;

      case 'home-cancel-delete':
        playTap();
        ui.homeConfirmDelete = false;
        renderScreen();
        break;

      case 'home-confirm-delete':
        handleResetGame();
        break;

      case 'select-mode': {
        playTap();
        var mode = actionEl.getAttribute('data-mode');
        if (mode === 'phone' || mode === 'boards') {
          ui.setupNewName = '';
          state = Object.assign({}, state, {mode: mode, phase: 'setup'});
          persistState();
          renderScreen();
        }
        break;
      }

      case 'change-variant': {
        playTap();
        var variant = actionEl.getAttribute('data-variant');
        if (variant === 'classic' || variant === 'mashup') {
          state = Object.assign({}, state, {gameVariant: variant});
          persistState();
          renderScreen();
        }
        break;
      }

      case 'change-round-count': {
        playTap();
        var rc = Number(actionEl.getAttribute('data-count'));
        if (ROUND_COUNT_OPTIONS.indexOf(rc) !== -1) {
          state = Object.assign({}, state, {roundCount: rc});
          persistState();
          renderScreen();
        }
        break;
      }

      case 'toggle-track-scores':
        playTap();
        state = Object.assign({}, state, {
          trackScoresInBoardsMode: !state.trackScoresInBoardsMode,
        });
        persistState();
        renderScreen();
        break;

      case 'add-player':
        handleAddPlayer();
        break;

      case 'remove-player': {
        if (state.players.length <= 3) break;
        playTap();
        var rmId = actionEl.getAttribute('data-player-id');
        state = Object.assign({}, state, {
          players: state.players.filter(function (p) {
            return p.id !== rmId;
          }),
        });
        persistState();
        renderScreen();
        break;
      }

      case 'start-game':
        startNewGameWithPlayers(
          state.players,
          state.mode,
          state.gameVariant,
          state.roundCount,
          state.trackScoresInBoardsMode,
        );
        break;

      case 'play-again':
        startNewGameWithPlayers(
          state.players,
          state.mode,
          state.gameVariant,
          state.roundCount,
          state.trackScoresInBoardsMode,
        );
        break;

      case 'flip-card':
        handleFlipCardInPlace();
        break;

      case 'replace-card':
        e.stopPropagation();
        handleReplaceCardInPlace();
        break;

      case 'swap-mashup-word':
        e.stopPropagation();
        handleSwapMashupWordInPlace();
        break;

      case 'proceed-question':
        handleProceedFromQuestion();
        break;

      case 'player-ready':
        playTap();
        state = Object.assign({}, state, {phase: 'player_answer'});
        persistState();
        renderScreen();
        break;

      case 'select-answer-opt': {
        playTap();
        var idx = Number(actionEl.getAttribute('data-idx'));
        ui.answerSelectedIndex = idx;
        renderScreen();
        break;
      }

      case 'submit-answer':
        handleSubmitAnswer();
        break;

      case 'tap-answer-group': {
        var groupId = actionEl.getAttribute('data-group-id');
        if (!groupId) break;
        playTap();
        if (!ui.revealMergeSourceId) {
          ui.revealMergeSourceId = groupId;
          renderScreen();
        } else if (ui.revealMergeSourceId === groupId) {
          ui.revealMergeSourceId = null;
          renderScreen();
        } else {
          playToggle();
          state = Object.assign({}, state, {
            answerGroups: GTW.logic.mergeAnswerGroups(
              state.answerGroups,
              ui.revealMergeSourceId,
              groupId,
            ),
          });
          ui.revealMergeSourceId = null;
          persistState();
          renderScreen();
        }
        break;
      }

      case 'reset-groups':
        playTap();
        ui.revealMergeSourceId = null;
        state = Object.assign({}, state, {
          answerGroups: GTW.logic.buildAnswerGroups(
            state.players,
            state.answers,
          ),
        });
        persistState();
        renderScreen();
        break;

      case 'confirm-phone-scoring':
        handleConfirmPhoneScoring();
        break;

      case 'back-to-question':
        GTW.sound.play('tap');
        state = Object.assign({}, state, {phase: 'question'});
        persistState();
        renderScreen();
        break;

      case 'boards-tab': {
        playTap();
        var bTab = actionEl.getAttribute('data-tab');
        if (bTab === 'round' || bTab === 'manual') {
          ui.boardsTab = bTab;
          renderScreen();
        }
        break;
      }

      case 'boards-outcome': {
        playTap();
        var out = actionEl.getAttribute('data-outcome');
        if (
          out === 'winner' ||
          out === 'tie_green_only' ||
          out === 'all_different'
        ) {
          ui.boardsOutcomeMode = out;
          if (out === 'all_different') {
            ui.boardsSelectedIds = new Set();
          }
          renderScreen();
        }
        break;
      }

      case 'boards-toggle-player': {
        if (ui.boardsOutcomeMode === 'all_different') break;
        playTap();
        var pid = actionEl.getAttribute('data-player-id');
        if (pid) {
          if (ui.boardsSelectedIds.has(pid)) ui.boardsSelectedIds.delete(pid);
          else ui.boardsSelectedIds.add(pid);
          renderScreen();
        }
        break;
      }

      case 'boards-apply-scoring':
        handleApplyBoardsScoring();
        break;

      case 'boards-next-direct':
        recordPlayedCard(state.deck[state.currentRound]);
        handleAdvanceRound();
        break;

      case 'toggle-results-edit':
        playTap();
        ui.roundResultsEditMode = !ui.roundResultsEditMode;
        renderScreen();
        break;

      case 'undo-round':
        handleUndoLastRound();
        break;

      case 'advance-round':
        handleAdvanceRound();
        break;

      case 'final-tab': {
        playTap();
        var fTab = actionEl.getAttribute('data-tab');
        if (fTab === 'standings' || fTab === 'stats') {
          ui.finalActiveTab = fTab;
          renderScreen();
        }
        break;
      }

      case 'adjust-score': {
        var sPid = actionEl.getAttribute('data-player-id');
        var delta = Number(actionEl.getAttribute('data-delta'));
        if (!sPid || !delta) break;
        GTW.sound.play(delta > 0 ? 'scoreUp' : 'scoreDown');
        GTW.haptics.trigger('light');
        state = Object.assign({}, state, {
          players: state.players.map(function (p) {
            return p.id === sPid
              ? Object.assign({}, p, {score: Math.max(0, p.score + delta)})
              : p;
          }),
        });
        persistState();
        renderAll();
        break;
      }

      case 'toggle-team': {
        var tPid = actionEl.getAttribute('data-player-id');
        if (!tPid) break;
        var targetPlayer = state.players.find(function (p) {
          return p.id === tPid;
        });
        var nextTeam =
          targetPlayer && targetPlayer.team === 'green' ? 'orange' : 'green';
        GTW.sound.play(nextTeam === 'green' ? 'joinGreen' : 'dropOrange');
        GTW.haptics.trigger('flip');
        ui.lastFlippedBadgeId = tPid;
        state = Object.assign({}, state, {
          players: state.players.map(function (p) {
            return p.id === tPid ? Object.assign({}, p, {team: nextTeam}) : p;
          }),
        });
        persistState();
        renderAll();
        break;
      }

      case 'timer-cycle': {
        playToggle();
        var curIdx = TIMER_DURATIONS.indexOf(settings.timerSeconds);
        var nextSec = TIMER_DURATIONS[(curIdx + 1) % TIMER_DURATIONS.length];
        settings = Object.assign({}, settings, {timerSeconds: nextSec});
        persistSettings();
        syncTimer(nextSec, timerState.autoStart, timerState.resetKey);
        updateTimerDom();
        break;
      }

      case 'timer-toggle':
        playTap();
        if (timerState.remaining === 0) {
          timerState.finished = false;
          timerState.remaining = timerState.duration;
          timerState.running = true;
          startTimerInterval();
        } else {
          timerState.running = !timerState.running;
          if (timerState.running) startTimerInterval();
          else stopTimerInterval();
        }
        updateTimerDom();
        break;

      case 'timer-reset':
        playTap();
        timerState.finished = false;
        timerState.remaining = timerState.duration;
        timerState.running = timerState.autoStart;
        if (timerState.running) startTimerInterval();
        else stopTimerInterval();
        updateTimerDom();
        break;

      case 'reset-deck': {
        var dType = actionEl.getAttribute('data-deck-type');
        if (!dType) break;
        playToggle();
        usedCards = Object.assign({}, usedCards);
        usedCards[dType] = [];
        persistUsedCards();
        renderAll();
        break;
      }

      case 'reset-all-decks':
        GTW.sound.play('undo');
        GTW.haptics.trigger('medium');
        usedCards = GTW.storage.createEmptyUsedCardsMemory();
        persistUsedCards();
        renderAll();
        break;

      case 'settings-tab': {
        var sTab = actionEl.getAttribute('data-tab');
        if (sTab === 'prefs' || sTab === 'rules' || sTab === 'app') {
          playToggle();
          ui.settingsTab = sTab;
          ui.settingsConfirmReset = false;
          renderModals();
        }
        break;
      }

      case 'set-theme': {
        var th = actionEl.getAttribute('data-theme');
        if (th === 'light' || th === 'dark' || th === 'system') {
          playToggle();
          settings = Object.assign({}, settings, {theme: th});
          persistSettings();
          applyTheme();
          renderModals();
        }
        break;
      }

      case 'toggle-sound': {
        var nextSound = !settings.soundEnabled;
        settings = Object.assign({}, settings, {soundEnabled: nextSound});
        persistSettings();
        if (nextSound) GTW.sound.play('toggle');
        renderModals();
        break;
      }

      case 'toggle-haptics':
        playToggle();
        settings = Object.assign({}, settings, {
          hapticsEnabled: !settings.hapticsEnabled,
        });
        persistSettings();
        renderModals();
        break;

      case 'toggle-wakelock':
        playToggle();
        settings = Object.assign({}, settings, {
          wakeLockEnabled: !settings.wakeLockEnabled,
        });
        persistSettings();
        renderModals();
        break;

      case 'toggle-timer':
        playToggle();
        settings = Object.assign({}, settings, {
          timerEnabled: !settings.timerEnabled,
        });
        persistSettings();
        renderAll();
        break;

      case 'set-timer-sec': {
        var secVal = Number(actionEl.getAttribute('data-sec'));
        if (TIMER_DURATIONS.indexOf(secVal) !== -1) {
          playToggle();
          settings = Object.assign({}, settings, {timerSeconds: secVal});
          persistSettings();
          renderAll();
        }
        break;
      }

      case 'reinstall-app':
        if (ui.settingsReinstalling || !GTW.pwa.isOnline()) break;
        ui.settingsReinstalling = true;
        renderModals();
        GTW.sound.play('toggle');
        GTW.storage.reinstallAppPreservingState(state, settings, usedCards);
        break;

      case 'settings-ask-reset':
        playToggle();
        ui.settingsConfirmReset = true;
        renderModals();
        break;

      case 'settings-cancel-reset':
        ui.settingsConfirmReset = false;
        renderModals();
        break;

      case 'settings-confirm-reset':
        ui.settingsConfirmReset = false;
        closeAllModalsAnimated(true);
        handleResetGame();
        break;
    }
  }

  function handleInput(e) {
    var el = e.target;
    if (!el) return;

    if (el.hasAttribute('data-player-rename')) {
      var pid = el.getAttribute('data-player-rename');
      var val = el.value;
      state.players = state.players.map(function (p) {
        return p.id === pid ? Object.assign({}, p, {name: val}) : p;
      });
      persistState();
      return;
    }

    if (el.id === 'gtw-new-player-input') {
      ui.setupNewName = el.value;
      return;
    }

    if (el.id === 'gtw-answer-input') {
      ui.answerText = el.value;
      var card = getCurrentCard();
      if (!card) return;
      var ansState = computeAnswerSubmitState(card);

      if (card.type === 'FILL_IN_THE_BLANK') {
        var previewEl = document.getElementById('gtw-fillblank-preview');
        if (previewEl) {
          previewEl.textContent = card.prompt.replace(
            '______',
            ui.answerText.trim()
              ? ' ' + ui.answerText.trim().toUpperCase() + ' '
              : ' ______ ',
          );
        }
      } else if (card.type === 'MEDIUM_MASHUP') {
        var warnEl = document.getElementById('gtw-mashup-warning');
        if (warnEl) {
          warnEl.classList.toggle('gtw-hidden', !ansState.containsForbidden);
        }
      }

      var submitBtn = document.getElementById('gtw-submit-answer-btn');
      if (submitBtn) {
        submitBtn.disabled = !ansState.canSubmit;
      }
    }
  }

  function handleKeyDown(e) {
    if (e.key !== 'Enter') return;
    var el = e.target;
    if (!el) return;

    if (el.id === 'gtw-new-player-input') {
      e.preventDefault();
      handleAddPlayer();
      return;
    }

    if (el.id === 'gtw-answer-input') {
      var card = getCurrentCard();
      if (card && computeAnswerSubmitState(card).canSubmit) {
        e.preventDefault();
        handleSubmitAnswer();
      }
    }
  }

  /* ================= BOOTSTRAP ================= */
  function init() {
    // Clean ?_reinstall=... query param after safe reinstall reload
    try {
      var url = new URL(window.location.href);
      if (url.searchParams.has('_reinstall')) {
        url.searchParams.delete('_reinstall');
        window.history.replaceState({}, '', url.toString());
      }
    } catch (_e) {}

    persistSettings();
    applyTheme();
    syncDocumentMeta();

    if (window.matchMedia) {
      var mql = window.matchMedia('(prefers-color-scheme: dark)');
      if (mql.addEventListener) {
        mql.addEventListener('change', applyTheme);
      } else if (mql.addListener) {
        mql.addListener(applyTheme);
      }
    }

    GTW.pwa.onChange(function () {
      if (state.phase === 'home') renderScreen();
      if (ui.settingsOpen) renderModals();
    });

    GTW.wakeLock.onChange(function () {
      if (ui.settingsOpen && ui.settingsTab === 'prefs') renderModals();
    });

    var root = document.getElementById('root');
    if (!root) return;

    root.innerHTML =
      '<div class="gtw-backdrop fixed inset-0 w-full h-full overflow-hidden">' +
      renderMemphisDecor() +
      '<canvas id="gtw-confetti-canvas" aria-hidden="true" class="pointer-events-none fixed inset-0 z-30 h-full w-full gtw-hidden"></canvas>' +
      '<div id="gtw-screen" class="h-full w-full"></div>' +
      '<div id="gtw-modal-layer"></div>' +
      '</div>';

    screenContainer = document.getElementById('gtw-screen');
    modalContainer = document.getElementById('gtw-modal-layer');
    confettiCanvas = document.getElementById('gtw-confetti-canvas');

    root.addEventListener('click', handleClick);
    root.addEventListener('input', handleInput);
    root.addEventListener('keydown', handleKeyDown);

    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})((window.GTW = window.GTW || {}));
