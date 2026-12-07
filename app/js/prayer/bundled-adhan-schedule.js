export function createBundledAdhanSchedule(send, eventTarget, onChange) {
  let key;
  let revision = -1;
  let managed = new Set();
  let playing = false;
  let failed = false;

  function accept(state) {
    if (typeof state?.playing !== "boolean" || typeof state.failed !== "boolean") return;
    const nextRevision = state.revision;
    if (Number.isSafeInteger(nextRevision)) {
      if (nextRevision < revision) return;
      revision = nextRevision;
    }
    if (state.playing === playing && state.failed === failed) return;
    playing = state.playing;
    failed = state.failed;
    onChange();
  }

  eventTarget.addEventListener("eclockadhanscheduledchange", ({ detail }) => accept(detail));

  return {
    get playing() { return playing; },
    get failed() { return failed; },
    manages(instantMs) { return managed.has(instantMs); },
    async update(calls) {
      const nextKey = JSON.stringify(calls);
      if (nextKey === key) return;
      key = nextKey;
      managed = new Set(calls.map(({ instantMs }) => instantMs));
      const request = managed;
      try {
        const state = await send({ action: "schedule", calls });
        if (request !== managed) return;
        if (state?.ok !== true) throw new Error("Bundled adhan scheduling unavailable");
        accept(state);
      } catch {
        if (request !== managed) return;
        // A lost reply does not prove native playback was never armed.
        accept({ playing, failed: calls.length > 0 });
      }
    },
    async stop() {
      if (!playing) return;
      try {
        accept(await send({ action: "stopScheduled" }));
      } catch {
        // Keep the control available while native playback may still be running.
      }
    },
  };
}
