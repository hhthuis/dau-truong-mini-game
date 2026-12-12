import { App } from './app.js';
import { toast } from './ui/dom.js';

function boot() {
  // show focus rings only after the keyboard is used
  window.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.dataset.kb = '1'; }, true);
  window.addEventListener('pointerdown', () => { delete document.documentElement.dataset.kb; }, true);
  const app = new App();
  window.unspool = app; // handy for debugging and for the browser tests
  app.init();
  window.addEventListener('error', (e) => { console.error(e.error || e.message); toast('Something went wrong — your progress is safe.', { kind: 'bad' }); });
  window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker not registered:', err));
    });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
