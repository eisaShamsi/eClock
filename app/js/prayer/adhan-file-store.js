const DATABASE_NAME = "eclock-muezzin-files";
const STORE_NAME = "recordings";
const LEGACY_DATABASE_NAME = "eclock-adhan-files";

export function purgeLegacyAdhanFiles(indexedDB) {
  return new Promise((resolve) => {
    if (typeof indexedDB?.deleteDatabase !== "function") {
      resolve(false);
      return;
    }

    const request = indexedDB.deleteDatabase(LEGACY_DATABASE_NAME);
    request.onsuccess = () => resolve(true);
    request.onerror = () => resolve(false);
    // IndexedDB keeps the request queued until another tab closes its connection.
    request.onblocked = () => resolve(false);
  }).catch(() => false);
}

export function createAdhanFileStore(indexedDB) {
  let databasePromise;

  async function openDatabase() {
    if (typeof indexedDB?.open !== "function") {
      throw new Error("IndexedDB is unavailable for local Adhan recordings");
    }
    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      let blocked = false;

      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error("Local Adhan recording storage is blocked by another connection"));
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) {
          database.close();
          return;
        }
        database.onversionchange = () => {
          database.close();
          databasePromise = undefined;
        };
        database.onclose = () => { databasePromise = undefined; };
        resolve(database);
      };
    }).catch((error) => {
      databasePromise = undefined;
      throw error;
    });
    return databasePromise;
  }

  async function transact(mode, queueRequests) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      transaction.onabort = () => reject(transaction.error ?? new Error("Local Adhan recording transaction aborted"));
      const result = queueRequests(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(result?.());
    });
  }

  function validateProfileId(profileId) {
    if (typeof profileId !== "string" || profileId === "") {
      throw new TypeError("Expected an Adhan profile ID");
    }
  }

  return {
    async read(profileId) {
      validateProfileId(profileId);
      return transact("readonly", (store) => {
        const regular = store.get([profileId, "regular"]);
        const fajr = store.get([profileId, "fajr"]);
        return () => ({ regular: regular.result ?? null, fajr: fajr.result ?? null });
      });
    },
    async write(profileId, kind, blobOrNull) {
      validateProfileId(profileId);
      if (kind !== "regular" && kind !== "fajr") throw new TypeError("Expected an Adhan recording kind");
      if (blobOrNull !== null && !(blobOrNull instanceof Blob)) throw new TypeError("Expected an Adhan Blob or null");

      return transact("readwrite", (store) => {
        const key = [profileId, kind];
        if (blobOrNull === null) store.delete(key);
        else store.put(blobOrNull, key);
      });
    },
  };
}
