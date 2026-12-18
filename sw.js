// D:\CreativeTrainer\sw.js
// Service Worker для 100% автономной офлайн-работы приложения CreativeTrainer

const CACHE_PREFIX = "idea-forge-";
const CACHE_NAME = `${CACHE_PREFIX}v13`;

const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/idea-forge-lab.png",
  "./assets/idea-forge-avatar.png",
  "./assets/idea-forge-icon-180.png",
  "./assets/idea-forge-icon-192.png",
  "./assets/idea-forge-icon-512.png",
  "./manifest-island.webmanifest",
  "./forge-prototype.html",
  "./island.html",
  "./css/island.css",
  "./js/island.js",
  "./assets/3d/base_balloon.png",
  "./assets/3d/base_bucket.png",
  "./assets/3d/base_drum.png",
  "./assets/3d/base_dryer.png",
  "./assets/3d/base_freezer.png",
  "./assets/3d/base_magnet.png",
  "./assets/3d/base_pillow.png",
  "./assets/3d/base_spring.png",
  "./assets/3d/base_sprinkler.png",
  "./assets/3d/base_torch.png",
  "./assets/3d/base_umbrella.png",
  "./assets/3d/fx_star.png",
  "./assets/3d/ground_beach.png",
  "./assets/3d/ground_hill.png",
  "./assets/3d/ground_pier.png",
  "./assets/3d/base_boat.png",
  "./assets/3d/base_kite.png",
  "./assets/3d/base_fan.png",
  "./assets/3d/base_candle.png",
  "./assets/3d/base_basket.png",
  "./assets/3d/base_plunger.png",
  "./assets/3d/base_bell.png",
  "./assets/3d/base_ladder.png",
  "./assets/3d/mod_loud.png",
  "./assets/3d/mod_long.png",
  "./assets/3d/mod_sweet.png",
  "./assets/3d/mod_sea.png",
  "./assets/3d/mod_rubber.png",
  "./assets/3d/base_mirror.png",
  "./assets/3d/base_parachute.png",
  "./assets/3d/base_rocket.png",
  "./assets/3d/ground_moon.png",
  "./assets/3d/mod_hot.png",
  "./assets/3d/mod_shiny.png",
  "./assets/3d/mod_wet.png",
  "./assets/3d/prop_cake.png",
  "./assets/3d/prop_station.png",
  "./assets/3d/res_elephant.png",
  "./assets/3d/res_rabbit.png",
  "./assets/3d/res_snail.png",
  "./assets/3d/base_musicbox.png",
  "./assets/3d/base_rope.png",
  "./assets/3d/base_sponge.png",
  "./assets/3d/base_tent.png",
  "./assets/3d/base_trampoline.png",
  "./assets/3d/ground_floe.png",
  "./assets/3d/mod_floating.png",
  "./assets/3d/mod_fluffy.png",
  "./assets/3d/mod_magnetic.png",
  "./assets/3d/mod_quiet.png",
  "./assets/3d/prop_cloud.png",
  "./assets/3d/prop_igloo.png",
  "./assets/3d/prop_moon.png",
  "./assets/3d/res_bear.png",
  "./assets/3d/res_mole.png",
  "./assets/3d/res_penguin.png",
  "./assets/3d/mod_bouncy.png",
  "./assets/3d/mod_glowing.png",
  "./assets/3d/mod_growing.png",
  "./assets/3d/mod_icy.png",
  "./assets/3d/mod_inflatable.png",
  "./assets/3d/mod_singing.png",
  "./assets/3d/mod_sticky.png",
  "./assets/3d/mod_whirling.png",
  "./assets/3d/prop_apple.png",
  "./assets/3d/prop_boat_red.png",
  "./assets/3d/prop_boat_yellow.png",
  "./assets/3d/prop_sun.png",
  "./assets/3d/prop_tree.png",
  "./assets/3d/res_hedgehog.png",
  "./assets/3d/res_seal.png",
  "./assets/3d/res_snowman.png",
  "./css/theme.css",
  "./css/forge-prototype.css",
  "./css/main.css",
  "./css/components.css",
  "./js/app.js",
  "./js/forge-prototype.js",
  "./js/db.js",
  "./js/exercises.js",
  "./js/gamification.js",
  "./js/ui.js",
  "./data/exercises.js"
];

// Установка: предварительное кэширование всех оболочек и ресурсов
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        console.log("[Service Worker] Кэширование всех ресурсов приложения");
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => self.skipWaiting())
  );
});

// Активация: очистка устаревших кэшей
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Перехват запросов. Сначала сеть (чтобы после обновления игры сразу видеть новую версию),
// без сети — копия из кэша IDEA FORGE.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === "basic") {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      })
      .catch(() =>
        caches.open(CACHE_NAME).then(async (cache) => {
          const hit = await cache.match(event.request, { ignoreSearch: true });
          if (hit) return hit;
          if ((event.request.headers.get("accept") || "").includes("text/html")) {
            return cache.match("./index.html");
          }
          return Response.error();
        })
      )
  );
});
