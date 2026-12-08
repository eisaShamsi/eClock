const RETRY_DELAYS = [1_000, 5_000, 15_000];

export function createBundledAdhanSchedule(send, eventTarget, onChange) {
  let revision = -1;
  let plan;
  let retryTimer;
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

  async function submit(request) {
    request.retry = false;
    try {
      const state = await send({ action: "schedule", calls: request.calls,
        ...(request.attempts > 0 ? { retrySinceMs: request.submittedAt } : {}) });
      if (request !== plan) return;
      if (state?.ok !== true) throw new Error("Bundled adhan scheduling unavailable");
      request.attempts = 0;
      accept(state);
    } catch {
      if (request !== plan) return;
      // Keep the instants under native ownership: a lost reply does not prove the plan was rejected.
      request.retry = true;
      const delay = RETRY_DELAYS[Math.min(request.attempts++, RETRY_DELAYS.length - 1)];
      retryTimer = setTimeout(retry, delay);
      accept({ playing, failed: request.calls.length > 0 });
    }
  }

  function retry() {
    clearTimeout(retryTimer);
    if (plan?.retry && !eventTarget.document?.hidden) void submit(plan);
  }

  eventTarget.addEventListener("eclockforegroundactive", retry);
  eventTarget.document?.addEventListener("visibilitychange", retry);

  return {
    get playing() { return playing; },
    get failed() { return failed; },
    manages(instantMs) { return plan?.managed.has(instantMs) ?? false; },
    async update(calls) {
      const key = JSON.stringify(calls);
      if (key === plan?.key) return;
      clearTimeout(retryTimer);
      plan = { key, calls, managed: new Set(calls.map(({ instantMs }) => instantMs)),
        submittedAt: Date.now(), attempts: 0, retry: false };
      await submit(plan);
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
