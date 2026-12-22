const CACHE_NAME = "solar-clean-staging-20261222-unificada-01";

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

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(FILES_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

