export function createClockController({
  nowMs,
  setTimer,
  clearTimer,
  readPreferences,
  projectClock,
  render,
}) {
  let active = false;
  let pendingTimer = null;
  let generation = 0;

  function cancelPending() {
    generation += 1;
    if (pendingTimer !== null) {
      clearTimer(pendingTimer);
      pendingTimer = null;
    }
  }

  function refresh() {
    if (!active) return;

    cancelPending();
    const currentGeneration = generation;
    const instantMs = nowMs();
    const preferences = readPreferences();
    const snapshot = projectClock(instantMs, preferences);
    render(snapshot);

    if (!active || currentGeneration !== generation) return;

    const millisecondsIntoSecond = ((instantMs % 1000) + 1000) % 1000;
    const remainingSeconds = preferences.showSeconds ? 0 : 59 - snapshot.localSecond;
    const delay = 1000 - millisecondsIntoSecond + 1000 * remainingSeconds;

    pendingTimer = setTimer(() => {
      if (!active || currentGeneration !== generation) return;
      pendingTimer = null;
      refresh();
    }, delay);
  }

  return {
    resume() {
      active = true;
      refresh();
    },
    pause() {
      active = false;
      cancelPending();
    },
    refresh,
  };
}
