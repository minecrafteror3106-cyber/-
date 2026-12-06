const CACHE_NAME = 'standoff3d-fable-v1';
const ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './js/main.js',
  './js/config/weapons.js',
  './js/config/skins.js',
  './js/config/modes.js',
  './js/engine/math3d.js',
  './js/engine/geometry.js',
  './js/engine/textures.js',
  './js/engine/renderer.js',
  './js/audio/SoundEngine.js',
  './js/world/SandstoneMap.js',
  './js/weapons/WeaponModels.js',
  './js/entities/CharacterModel.js',
  './js/entities/Fighter.js',
  './js/entities/Projectiles.js',
  './js/entities/BotAI.js',
  './js/game/ProfileStore.js',
  './js/game/MatchManager.js',
  './js/game/GameApp.js',
  './js/ui/TouchControls.js',
  './js/ui/HUD.js',
  './js/ui/LobbyUI.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});
