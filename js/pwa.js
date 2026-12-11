(function (GTW) {
  'use strict';

  var deferredPrompt = null;
  var isInstalled = false;
  var isIOS = false;
  var isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  var listeners = [];

  function notify() {
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i]();
      } catch (_e) {}
    }
  }

  function init() {
    var standalone =
      (window.matchMedia &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
    isInstalled = standalone;

    var ua = window.navigator.userAgent || '';
    var iosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    isIOS = iosDevice && !standalone;

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      notify();
    });

    window.addEventListener('appinstalled', function () {
      isInstalled = true;
      deferredPrompt = null;
      notify();
    });

    window.addEventListener('online', function () {
      isOnline = true;
      notify();
    });

    window.addEventListener('offline', function () {
      isOnline = false;
      notify();
    });

    // Register pure native Service Worker scoped strictly to this directory (./)
    if (
      'serviceWorker' in navigator &&
      (window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1')
    ) {
      window.addEventListener('load', function () {
        navigator.serviceWorker
          .register('./sw.js', {scope: './'})
          .catch(function () {
            // Silently ignore if SW cannot register in restricted contexts
          });
      });
    }
  }

  function promptInstall() {
    if (!deferredPrompt) return Promise.resolve(false);
    return deferredPrompt
      .prompt()
      .then(function () {
        return deferredPrompt.userChoice;
      })
      .then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          deferredPrompt = null;
          notify();
          return true;
        }
        return false;
      })
      .catch(function () {
        return false;
      });
  }

  init();

  GTW.pwa = {
    canPromptInstall: function () {
      return Boolean(deferredPrompt);
    },
    isInstalled: function () {
      return isInstalled;
    },
    isIOS: function () {
      return isIOS;
    },
    isOnline: function () {
      return isOnline;
    },
    promptInstall: promptInstall,
    onChange: function (fn) {
      listeners.push(fn);
    },
  };
})((window.GTW = window.GTW || {}));
