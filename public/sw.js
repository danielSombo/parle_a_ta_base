// Service worker de ParleÀTaBase : si Internet coupe pendant la navigation, on affiche la page « hors connexion » (F21).
// Les questions et les données ne sont jamais mises en cache : l'agent a besoin d'Internet.
const CACHE = "parleatabase-v1";
const PAGE_HORS_LIGNE = "/hors-ligne";

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(caches.open(CACHE).then((cache) => cache.add(PAGE_HORS_LIGNE)));
  self.skipWaiting();
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches.keys().then((cles) => Promise.all(cles.filter((cle) => cle !== CACHE).map((cle) => caches.delete(cle)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (evenement) => {
  // Seulement les changements de page : en cas d'échec du réseau, la page hors connexion
  if (evenement.request.mode === "navigate") {
    evenement.respondWith(fetch(evenement.request).catch(() => caches.match(PAGE_HORS_LIGNE)));
  }
});
