importScripts("./offline-assets.js");

const scope = new URL(self.registration.scope);
const entry = new URL("index.html", scope);
const { revision, assets } = self.eClockOfflineAssets;
const assetHashes = new Map(Object.entries(assets).map(([path, hash]) => [new URL(path, scope).href, hash]));
const cachePrefix = `eclock-offline:${scope.pathname}:`;
const releaseCache = cachePrefix + revision;
const controlCache = `${cachePrefix}control`;
const activeReleaseKey = new URL("sw.js", scope).href;
const obsoleteAdhanAssets = [
  "adhan.mp3", "adhan-makkah.mp3", "adhan-madinah.mp3", "adhan-fajr.mp3",
  ...["008", "010", "017", "019", "024", "031", "033", "034", "035", "038"]
    .map((number) => `adhan-islamhouse-${number}.mp3`),
].map((file) => new URL(`assets/audio/${file}`, scope).href).filter((url) => !assetHashes.has(url));

async function fetchVerifiedAsset(url, expectedHash) {
  const response = await fetch(url, { cache: "reload", redirect: "error" });
  if (!response.ok || response.type !== "basic") {
    throw new Error(`eClock could not cache ${url}`);
  }

  const bytes = await response.clone().arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (hash !== expectedHash) throw new Error(`eClock cache integrity check failed for ${url}`);
  return response;
}

async function precacheRelease() {
  const verifiedAssets = await Promise.all(Array.from(assetHashes, async ([url, hash]) => (
    [url, await fetchVerifiedAsset(url, hash)]
  )));
  const cache = await caches.open(releaseCache);
  const writes = await Promise.allSettled(verifiedAssets.map(([url, response]) => cache.put(url, response)));
  const failedWrite = writes.find(({ status }) => status === "rejected");
  if (failedWrite) {
    await caches.delete(releaseCache);
    throw failedWrite.reason;
  }
}

async function activateRelease() {
  const metadata = await caches.open(controlCache);
  const previous = await metadata.match(activeReleaseKey);
  const previousRevision = previous ? await previous.text() : null;
  await metadata.put(activeReleaseKey, new Response(revision));

  // Another candidate may already be installing. Only clean up the former active release.
  if (previousRevision && previousRevision !== revision && /^[a-f0-9]{64}$/.test(previousRevision)) {
    await caches.delete(cachePrefix + previousRevision);
  }

  // Older interrupted installs may have left retired recordings in other release caches.
  const otherReleaseCaches = (await caches.keys()).filter((key) => key !== releaseCache
    && key.startsWith(cachePrefix) && /^[a-f0-9]{64}$/.test(key.slice(cachePrefix.length)));
  await Promise.all(otherReleaseCaches.map(async (key) => {
    const cache = await caches.open(key);
    await Promise.all(obsoleteAdhanAssets.map((url) => cache.delete(url)));
  }));

  if (!previousRevision) await self.clients.claim();
}

async function loadReleaseAsset(url) {
  const cache = await caches.open(releaseCache);
  const cached = await cache.match(url);
  if (cached) return cached;

  const fresh = await fetchVerifiedAsset(url, assetHashes.get(url));
  await cache.put(url, fresh.clone());
  return fresh;
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheRelease());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activateRelease());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  const appEntry = request.mode === "navigate" && (url.pathname === scope.pathname || url.pathname === entry.pathname);
  if (appEntry) event.respondWith(loadReleaseAsset(entry.href));
  else if (assetHashes.has(url.href)) event.respondWith(loadReleaseAsset(url.href));
});
