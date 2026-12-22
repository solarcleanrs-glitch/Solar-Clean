const CACHE_NAME = "solar-clean-staging-20261222-unificada-02";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./logo.png",
  "./icon-192.svg",
  "./icon-512.svg",
  "./contact-export.js",
  "./lib/contact-export-ui.js",
  "./lib/smart-schedule.js",
  "./lib/smart-schedule-ui.js",
  "./lib/partner-requests.js",
  "./lib/partner-requests-ui.js",
  "./lib/partner-requests-integration.js",
  "./lib/settlement-browser.js",
  "./lib/settlement-ui.js",
  "./lib/field-agenda-api.js",
  "./lib/field-agenda-ui.js",
  "./lib/agenda-ledger-status.js",
  "./lib/backup-recovery.js",
  "./lib/scoped-vistoria-store.js",
  "./lib/scoped-local-runtime.js",
  "./lib/account-draft-vault.js",
  "./lib/account-draft-session.js",
  "./lib/form-draft-adapter.js",
  "./lib/draft-save-lock.js",
  "./lib/scoped-vistoria-migration-ui.js",
  "./lib/legacy-local-review.js",
  "./lib/legacy-local-review-ui.js",
  "./lib/operational-access.js",
  "./lib/operational-access-ui.js",
  "./lib/field-inspection-api.js",
  "./lib/field-inspection-ui.js",
  "./lib/google-history-review.js",
  "./lib/client-history-import-plan.js",
  "./lib/client-history-import-api.js",
  "./lib/client-history-ui.js",
  "./lib/client-history-batch.js",
  "./lib/imported-clients-crm.js"
];

// Keep one coherent release per controlled client. No account/API data in CacheStorage.
const STATIC_URLS = new Set(FILES_TO_CACHE.map(file => new URL(file, self.registration.scope).href));
const ENTRY_URL = new URL("./index.html", self.registration.scope).href;
const CACHE_PREFIX = "solar-clean-staging-";

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll([...STATIC_URLS].map(url => new Request(url, {cache: "reload", redirect: "error"})))
  ));
  // An update stays waiting until every old controlled tab is closed.
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  let url = request.url;
  if (request.mode === "navigate") {
    const page = new URL(url);
    page.search = "";
    page.hash = "";
    if (page.href === new URL("./", self.registration.scope).href || page.href === ENTRY_URL) url = ENTRY_URL;
  }
  if (!STATIC_URLS.has(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const response = await cache.match(url);
    // Never mix a missing asset from a newer deploy with the pinned shell.
    return response || new Response("Versão local incompleta. Feche as abas do aplicativo e abra novamente com conexão.", {status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}});
  })());
});
