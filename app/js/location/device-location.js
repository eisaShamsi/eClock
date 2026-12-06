const REQUEST_OPTIONS = { enableHighAccuracy: false, timeout: 15_000, maximumAge: 0 };

function readPosition(coordinates) {
  const { latitude, longitude, altitude } = coordinates ?? {};
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90
      || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  return { latitude, longitude, elevation: Number.isFinite(altitude) ? Math.max(0, altitude) : 0 };
}

export function createDeviceLocation(geolocation, onChange) {
  let state = { enabled: false, status: "idle", position: null };
  let requestId = 0;

  function report(status, position = null) {
    state = { ...state, status, position };
    onChange();
  }

  function reset(enabled) {
    requestId += 1;
    state = { enabled, status: "idle", position: null };
  }

  return {
    get state() { return state; },
    setEnabled(enabled) {
      if (state.enabled !== enabled) reset(enabled);
    },
    clear() { reset(state.enabled); },
    request({ allowPrompt = true } = {}) {
      if (!state.enabled || state.status === "locating") return;
      if (!geolocation) {
        report("locationUnavailable");
        return;
      }

      const activeId = ++requestId;
      function settle(status, position) {
        if (activeId === requestId && state.status === "locating") report(status, position);
      }

      report("locating");
      try {
        geolocation.getCurrentPosition((result) => {
          const position = readPosition(result?.coords);
          settle(position ? "ready" : "locationUnavailable", position);
        }, (error) => {
          settle(error?.code === 1 ? "locationDenied" : "locationUnavailable");
        }, allowPrompt ? REQUEST_OPTIONS : { ...REQUEST_OPTIONS, allowPrompt: false });
      } catch {
        settle("locationUnavailable");
      }
    },
  };
}
