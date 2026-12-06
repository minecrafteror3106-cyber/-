import { GameApp } from './game/GameApp.js';

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.standoffApp = new GameApp();
  } catch (err) {
    console.error(err);
    const errBox = document.getElementById('fatal-error');
    if (errBox) {
      errBox.textContent = 'Ошибка запуска WebGL 3D: ' + (err?.message || err);
      errBox.classList.remove('hidden');
    }
  }

  // Register offline Service Worker for installable mobile PWA
  if (!document.documentElement.hasAttribute('data-standalone') &&
      'serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Prevent iOS pinch-zoom / double-tap scroll during multi-touch claw play
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
});
