// PhysIQx AI Service Worker — PWA offline shell & active workout cache
// v6: data requests (RSC payloads behind client-side navigation) are no
// longer cache-first — after a deploy they served the old build's payloads.
// Bumping the name also clears every v5 entry on activate.
// v7: the offline fallback was the cached "/", which is only a redirect to
// /home; browsers refuse a redirected response for a page load, so opening
// an unvisited page offline showed the browser's error page. The fallback is
// now /home, and cached pages lose the redirect flag before they're served.
// v8: a first launch with no account goes from /home to /login, so /login is
// pre-cached (offline it still offers "Continue as guest"), and so is the
// new Settings page.
// v9: lock-screen notifications (Web Push, see lib/push/webPush.ts): the
// push and notificationclick handlers at the end of this file.
const CACHE_NAME = "physiqx-cache-v9";

const OFFLINE_FALLBACK = "/home";

// The tab roots, the launcher shortcuts (manifest.json), Settings and the
// login screen open as themselves offline; anything else falls back to /home.
const PRECACHE_ASSETS = [
  "/home",
  "/train",
  "/train/cardio",
  "/insights",
  "/compete",
  "/profile",
  "/profile/settings",
  "/login",
  "/insights/strength",
  "/insights/recovery",
  "/compete/challenges/challenge-volume-king",
  "/manifest.json",
  "/favicon.ico",
  "/icon-192.png",
  "/icon-512.png",
];

// Files that only change when their name does (or almost never): safe to
// serve from cache and refresh in the background.
const STATIC_FILE = /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|mp3|wav)$/i;

// The scripts and styles a page's HTML points at: cached with the page so a
// pre-cached screen can actually start offline, not just show its HTML.
// Route folders like "(app)" put brackets in the paths, and the page data
// lists chunks as "static/chunks/…" without the /_next/ prefix.
const BUILD_ASSET = /(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\\\s<>]+?\.(?:js|css)/g;

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE_ASSETS);
  const assets = new Set();
  for (const path of PRECACHE_ASSETS) {
    const page = await cache.match(path);
    if (!page || !(page.headers.get("content-type") || "").includes("text/html")) continue;
    for (const match of (await page.clone().text()).match(BUILD_ASSET) || []) {
      assets.add(match.startsWith("/_next/") ? match : `/_next/${match}`);
    }
  }
  // Best effort: a missing chunk shouldn't block the install.
  await Promise.all([...assets].map((url) => cache.add(url).catch(() => undefined)));
}

// Install: pre-cache the app shell and what it needs to start.
self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

// Activate: clean up deprecated cache versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function store(request, response) {
  if (response && response.status === 200) {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
  }
  return response;
}

// Cached copy now, fresh copy into the cache for next time.
function staleWhileRevalidate(request) {
  return caches.match(request).then((cached) => {
    const network = fetch(request)
      .then((response) => store(request, response))
      .catch(() => cached);
    return cached || network;
  });
}

// A response that came through a redirect can't answer a page load
// ("redirect mode is not follow"): copy it into a plain one.
function unredirected(response) {
  if (!response || !response.redirected) return response;
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

// The network when it answers; the cache only when offline.
function networkFirst(request, isPageLoad) {
  return fetch(request)
    .then((response) => store(request, response))
    .catch(async () => {
      const cached = await caches.match(request);
      if (cached) return isPageLoad ? unredirected(cached) : cached;
      if (isPageLoad) {
        const shell = await caches.match(OFFLINE_FALLBACK);
        if (shell) return unredirected(shell);
      }
      return Response.error();
    });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only same-origin GETs. Supabase and other origins go straight through.
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Video and audio players ask for byte ranges; a cached 200 answering a
  // Range request makes Safari refuse to play. Let the browser handle them.
  if (request.headers.has("range") || /\.(?:mp4|webm)$/i.test(url.pathname)) {
    return;
  }

  // Auth hops must always reach the server.
  if (url.pathname.startsWith("/auth/")) {
    return;
  }

  // Next.js build output is content-hashed: a new deploy means new URLs.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Page loads.
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, true));
    return;
  }

  // Images, icons, sounds, optimised images.
  if (url.pathname.startsWith("/_next/image") || STATIC_FILE.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Everything else — RSC payloads, the manifest, JSON — follows the server
  // while online, so a deploy takes effect immediately.
  event.respondWith(networkFirst(request, false));
});

// --- Lock-screen notifications ------------------------------------------------
// Payload from the send-push Edge Function: { title, body, url, tag }.

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "PhysIQx";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || "",
      icon: "/icon-192.png",
      badge: "/notification-badge.png",
      tag: payload.tag || undefined,
      renotify: Boolean(payload.tag),
      data: { url: typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/home" },
    }),
  );
});

// A tap opens the screen it's about: an open PhysIQx window goes there,
// otherwise the app opens on it.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/home", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if ("navigate" in open) await open.navigate(target);
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});
