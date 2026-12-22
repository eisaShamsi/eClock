import assert from "node:assert/strict";
import test from "node:test";
import { createAdhanFileStore, purgeLegacyAdhanFiles } from "../../app/js/prayer/adhan-file-store.js";

test("Adhan upgrade deletes only the dedicated recordings database", async () => {
  const databaseNames = [];
  const indexedDB = {
    deleteDatabase(name) {
      databaseNames.push(name);
      const request = {};
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  };

  assert.equal(await purgeLegacyAdhanFiles(indexedDB), true);
  assert.deepEqual(databaseNames, ["eclock-adhan-files"]);
});

test("new Adhan imports use a different IndexedDB database from legacy recordings", async () => {
  const openedDatabases = [];
  const indexedDB = {
    open(name, version) {
      openedDatabases.push({ name, version });
      const request = { error: new Error("open failed") };
      queueMicrotask(() => request.onerror());
      return request;
    },
  };

  await assert.rejects(createAdhanFileStore(indexedDB).read("ali-mulla"), /open failed/);
  assert.deepEqual(openedDatabases, [{ name: "eclock-muezzin-files", version: 1 }]);
});

test("Adhan cleanup leaves startup usable with absent, blocked or denied storage", async () => {
  assert.equal(await purgeLegacyAdhanFiles(undefined), false);
  assert.equal(await purgeLegacyAdhanFiles({ deleteDatabase() { throw new Error("denied"); } }), false);

  for (const event of ["onblocked", "onerror"]) {
    const request = {};
    const result = purgeLegacyAdhanFiles({ deleteDatabase: () => request });
    request[event]();
    assert.equal(await result, false);
  }
});
