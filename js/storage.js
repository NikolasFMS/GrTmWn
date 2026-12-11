(function (GTW) {
  'use strict';

  var STORAGE_PREFIX = 'gtw_v1_';
  var GAME_STATE_KEY = STORAGE_PREFIX + 'game_state';
  var SETTINGS_KEY = STORAGE_PREFIX + 'settings';
  var USED_CARDS_KEY = STORAGE_PREFIX + 'used_cards';

  var DEFAULT_SETTINGS = {
    soundEnabled: true,
    hapticsEnabled: true,
    wakeLockEnabled: true,
    timerEnabled: true,
    timerSeconds: 30,
    theme: 'system',
    lang: 'ru',
  };

  var VALID_TIMER_DURATIONS = [15, 30, 45, 60];
  var VALID_ROUND_COUNTS = [9, 15, 21, 30];

  function createEmptyMatchStats() {
    return {
      totalRoundsScored: 0,
      totalGreenAwards: 0,
      totalDoubleBonuses: 0,
      tieRounds: 0,
      allSameRounds: 0,
      allDiffRounds: 0,
    };
  }

  function createEmptyUsedCardsMemory() {
    return {
      BEST_OF_THREE: [],
      THIS_OR_THAT: [],
      FILL_IN_THE_BLANK: [],
      MEDIUM_MASHUP: [],
    };
  }

  function filterStrings(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (x) {
      return typeof x === 'string';
    });
  }

  function loadUsedCardsMemory() {
    try {
      var raw = window.localStorage.getItem(USED_CARDS_KEY);
      if (!raw) return createEmptyUsedCardsMemory();
      var parsed = JSON.parse(raw);
      return {
        BEST_OF_THREE: filterStrings(parsed && parsed.BEST_OF_THREE),
        THIS_OR_THAT: filterStrings(parsed && parsed.THIS_OR_THAT),
        FILL_IN_THE_BLANK: filterStrings(parsed && parsed.FILL_IN_THE_BLANK),
        MEDIUM_MASHUP: filterStrings(parsed && parsed.MEDIUM_MASHUP),
      };
    } catch (_e) {
      return createEmptyUsedCardsMemory();
    }
  }

  function saveUsedCardsMemory(memory) {
    try {
      window.localStorage.setItem(USED_CARDS_KEY, JSON.stringify(memory));
    } catch (_e) {
      // Ignore storage quota errors gracefully
    }
  }

  function loadSettings() {
    try {
      var raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
      var parsed = JSON.parse(raw) || {};
      var storedLang = parsed.lang !== undefined ? parsed.lang : parsed.cardLang;
      var storedSeconds = parsed.timerSeconds;
      return {
        soundEnabled:
          typeof parsed.soundEnabled === 'boolean'
            ? parsed.soundEnabled
            : DEFAULT_SETTINGS.soundEnabled,
        hapticsEnabled:
          typeof parsed.hapticsEnabled === 'boolean'
            ? parsed.hapticsEnabled
            : DEFAULT_SETTINGS.hapticsEnabled,
        wakeLockEnabled:
          typeof parsed.wakeLockEnabled === 'boolean'
            ? parsed.wakeLockEnabled
            : DEFAULT_SETTINGS.wakeLockEnabled,
        timerEnabled:
          typeof parsed.timerEnabled === 'boolean'
            ? parsed.timerEnabled
            : DEFAULT_SETTINGS.timerEnabled,
        timerSeconds:
          typeof storedSeconds === 'number' &&
          VALID_TIMER_DURATIONS.indexOf(storedSeconds) !== -1
            ? storedSeconds
            : DEFAULT_SETTINGS.timerSeconds,
        theme:
          parsed.theme === 'light' ||
          parsed.theme === 'dark' ||
          parsed.theme === 'system'
            ? parsed.theme
            : DEFAULT_SETTINGS.theme,
        lang:
          storedLang === 'ru' || storedLang === 'en'
            ? storedLang
            : DEFAULT_SETTINGS.lang,
      };
    } catch (_e) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings(settings) {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_e) {
      // Ignore storage quota or private mode errors gracefully
    }
  }

  function loadGameState() {
    try {
      var raw = window.localStorage.getItem(GAME_STATE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
        return null;
      }
      if (!Array.isArray(parsed.players) || !Array.isArray(parsed.deck)) {
        return null;
      }
      var rawRoundCount = parsed.roundCount;
      var validRoundCount =
        typeof rawRoundCount === 'number' &&
        VALID_ROUND_COUNTS.indexOf(rawRoundCount) !== -1
          ? rawRoundCount
          : 15;
      return Object.assign({}, parsed, {
        gameVariant: parsed.gameVariant === 'mashup' ? 'mashup' : 'classic',
        roundCount: validRoundCount,
        playerStats:
          parsed.playerStats && typeof parsed.playerStats === 'object'
            ? parsed.playerStats
            : {},
        matchStats:
          parsed.matchStats && typeof parsed.matchStats === 'object'
            ? Object.assign(createEmptyMatchStats(), parsed.matchStats)
            : createEmptyMatchStats(),
        undoStack: Array.isArray(parsed.undoStack) ? parsed.undoStack : [],
      });
    } catch (_e) {
      return null;
    }
  }

  function saveGameState(state) {
    try {
      window.localStorage.setItem(GAME_STATE_KEY, JSON.stringify(state));
    } catch (_e) {
      // Ignore storage quota errors gracefully
    }
  }

  function clearGameState() {
    try {
      window.localStorage.removeItem(GAME_STATE_KEY);
    } catch (_e) {
      // Ignore
    }
  }

  function getExactAppDirectoryUrl() {
    var origin = window.location.origin;
    var pathname = window.location.pathname;
    if (pathname.endsWith('/')) {
      return origin + pathname;
    }
    var lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
    if (lastSegment.indexOf('.') !== -1) {
      return new URL('./', window.location.href).href;
    }
    return origin + pathname + '/';
  }

  function reinstallAppPreservingState(currentState, currentSettings, usedCards) {
    saveGameState(Object.assign({}, currentState, {updatedAt: Date.now()}));
    saveSettings(currentSettings);
    if (usedCards) {
      saveUsedCardsMemory(usedCards);
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.resolve();
    }

    var appScopeUrl = getExactAppDirectoryUrl();
    var swPromise = Promise.resolve();

    if ('serviceWorker' in navigator) {
      swPromise = navigator.serviceWorker
        .getRegistrations()
        .then(function (registrations) {
          return Promise.all(
            registrations
              .filter(function (reg) {
                var scriptUrl =
                  (reg.active && reg.active.scriptURL) ||
                  (reg.waiting && reg.waiting.scriptURL) ||
                  (reg.installing && reg.installing.scriptURL) ||
                  '';
                return (
                  reg.scope === appScopeUrl && scriptUrl.indexOf(appScopeUrl) === 0
                );
              })
              .map(function (reg) {
                return reg.unregister();
              }),
          );
        })
        .catch(function () {});
    }

    var cachePromise = Promise.resolve();
    if ('caches' in window) {
      cachePromise = caches
        .keys()
        .then(function (cacheKeys) {
          var ownCaches = cacheKeys.filter(function (key) {
            return key === 'gtw-v1' || key.indexOf('gtw-v1-') === 0;
          });
          return Promise.all(
            ownCaches.map(function (key) {
              return caches.delete(key);
            }),
          );
        })
        .catch(function () {});
    }

    return Promise.all([swPromise, cachePromise]).then(function () {
      var reloadUrl = new URL(window.location.href);
      reloadUrl.searchParams.set('_reinstall', String(Date.now()));
      window.location.replace(reloadUrl.toString());
    });
  }

  GTW.storage = {
    GAME_STATE_KEY: GAME_STATE_KEY,
    SETTINGS_KEY: SETTINGS_KEY,
    USED_CARDS_KEY: USED_CARDS_KEY,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    createEmptyMatchStats: createEmptyMatchStats,
    createEmptyUsedCardsMemory: createEmptyUsedCardsMemory,
    loadUsedCardsMemory: loadUsedCardsMemory,
    saveUsedCardsMemory: saveUsedCardsMemory,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    loadGameState: loadGameState,
    saveGameState: saveGameState,
    clearGameState: clearGameState,
    reinstallAppPreservingState: reinstallAppPreservingState,
  };
})((window.GTW = window.GTW || {}));
