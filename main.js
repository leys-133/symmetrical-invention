document.addEventListener('DOMContentLoaded', () => {
    try {
      Logger.info('DOM loaded, initializing components...');

      // Initialize modules in correct order with safety checks
      if (typeof Settings.init === 'function') {
        Settings.init();
        Logger.debug('Settings initialized');
      }

      if (typeof Chat.init === 'function') {
        Chat.init();
        Logger.debug('Chat initialized');
      }

      if (typeof Modes.init === 'function') {
        Modes.init();
        Logger.debug('Modes initialized');
      }

      // Initialize other modules if their init methods exist
      if (typeof Lab.init === 'function') {
        Lab.init();
        Logger.debug('Lab initialized');
      }

      if (typeof Library.init === 'function') {
        Library.init();
        Logger.debug('Library initialized');
      }

      if (typeof Challenges.init === 'function') {
        Challenges.init();
        Logger.debug('Challenges initialized');
      }

      if (typeof Analytics.init === 'function') {
        Analytics.init();
        Logger.debug('Analytics initialized');
      }

      // Performance monitoring
      if ('performance' in window && 'PerformanceObserver' in window) {
        try {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.entryType === 'measure') {
                Logger.debug(`Performance: ${entry.name} - ${entry.duration}ms`);
              }
            }
          });
          observer.observe({ entryTypes: ['measure'] });
          Logger.debug('Performance monitoring initialized');
        } catch (perfErr) {
          Logger.warn('Performance monitoring failed:', perfErr);
        }
      }

      Logger.info('Nebras application initialized successfully');

      // Hide loading screen after successful initialization
      const loadingScreen = document.getElementById('loadingScreen');
      if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
          loadingScreen.style.display = 'none';
          Logger.debug('Loading screen hidden');
        }, 500); // Smooth fade out
      }

      if (typeof Notification !== 'undefined' && Notification.show) {
        Notification.show('تم تحميل نبراس بنجاح', 'success');
      }

    } catch (err) {
      Logger.error('Error during initialization:', err);
      console.error('Critical error during Nebras initialization:', err);

      // Hide loading screen even on error
      const loadingScreen = document.getElementById('loadingScreen');
      if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
          loadingScreen.style.display = 'none';
        }, 500);
      }

      // Fallback notification using console
      console.log('⚠️ تحذير: فشل في تهيئة بعض مكونات نبراس. قد لا تعمل بعض الميزات بشكل صحيح.');
    }
  }// Bind theme toggle button click
document.addEventListener('DOMContentLoaded', () => {
  const themeBtn = document.getElementById('themeBtn');
  if (themeBtn && typeof Settings?.toggleTheme === 'function') {
    themeBtn.addEventListener('click', () => Settings.toggleTheme());
  }
  // Ensure loading overlay disappears even if modules fail early
  const hideLoader = () => {
    const el = document.getElementById('loadingScreen');
    if (el) el.classList.add('hidden');
  };
  window.addEventListener('load', hideLoader, { once: true });
  setTimeout(hideLoader, 3000);
});

// Global error guards
window.addEventListener('error', (e) => { try { console.error('Global error:', e.message); } catch(_) {} });
window.addEventListener('unhandledrejection', (e) => { try { console.error('Unhandled rejection:', e.reason); } catch(_) {} });

(function enhanceTechnicalSecurity() {
  'use strict';
  // جعل الكائنات العامة غير قابلة للكتابة
  [
    'Utils', 'Storage', 'Modes', 'AI', 'Lab', 'Library', 'Challenges', 'Analytics', 'Settings', 'Chat'
  ].forEach(function(name) {
    if (window[name] && typeof window[name] === 'object') {
      Object.freeze(window[name]);
      Object.defineProperty(window, name, { writable: false, configurable: false });
    }
  });
  // تحسين إضافي: منع تكرار مراقبة الأخطاء
  if (!window._nebrasErrorHandlerInjected) {
    window._nebrasErrorHandlerInjected = true;
    window.onerror = function(message, source, lineno, colno, error) {
      try {
        const errorLog = Storage.get(CONFIG.storage.keys.errorLogs, []);
        errorLog.push({
          message, source, lineno, colno, error: error ? error.stack : '', timestamp: new Date().toISOString()
        });
        Storage.set(CONFIG.storage.keys.errorLogs, errorLog);
      } catch(e) {}
    };
  }
  // تحسين إضافي: حماية الكائنات العامة عبر Object.seal
  [
    'Utils', 'Storage', 'Modes', 'AI', 'Lab', 'Library', 'Challenges', 'Analytics', 'Settings', 'Chat'
  ].forEach(function(name) {
    if (window[name] && typeof window[name] === 'object') {
      Object.seal(window[name]);
    }
  });
  // تحسين إضافي: منع تكرار مراقبة الذاكرة
  if (!window._nebrasMemoryMonitorInjected && window.performance && window.performance.memory && document.getElementById('analyticsMemory')) {
    window._nebrasMemoryMonitorInjected = true;
    setInterval(function() {
      const mem = window.performance.memory;
      document.getElementById('analyticsMemory').textContent =
        `Memory: ${(mem.usedJSHeapSize/1048576).toFixed(1)}MB / ${(mem.totalJSHeapSize/1048576).toFixed(1)}MB`;
    }, 2000);
  }
  // نهاية دالة الحماية التقنية
})();
