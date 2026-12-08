export function createPlatform(host) {
  const metadata = host.eClockNative;
  if (!metadata) {
    return {
      native: false,
      geolocation: host.navigator.geolocation,
      async locationPermission() {
        const permission = await host.navigator.permissions?.query({ name: "geolocation" });
        return permission?.state;
      },
    };
  }

  const handler = host.webkit?.messageHandlers?.eClockLocation;
  const sendLocationRequest = (action) => handler?.postMessage({ action });
  const alarmHandler = host.webkit?.messageHandlers?.eClockAlarm;
  const adhanHandler = host.webkit?.messageHandlers?.eClockAdhan;
  const appLockHandler = host.webkit?.messageHandlers?.eClockAppLock;
  const clockTickHandler = host.webkit?.messageHandlers?.eClockClockTick;

  return {
    native: true,
    version: metadata.version,
    build: metadata.build,
    get brightness() { return metadata.brightness; },
    get guidedAccess() { return metadata.guidedAccess; },
    get appLockEnabled() { return metadata.appLockEnabled; },
    alarm: alarmHandler && ((message) => alarmHandler.postMessage(message)),
    adhan: adhanHandler && ((message) => adhanHandler.postMessage(message)),
    bundledAdhanScheduler: metadata.bundledAdhanScheduler === true,
    appLock: appLockHandler && ((message) => appLockHandler.postMessage(message)),
    clockTick: clockTickHandler && (() => clockTickHandler.postMessage(null)),
    geolocation: handler && {
      getCurrentPosition(success, failure, { allowPrompt = true } = {}) {
        Promise.resolve(sendLocationRequest(allowPrompt ? "request" : "restore")).then(
          (result) => result?.coords ? success(result) : failure({ code: result?.code ?? 2 }),
          () => failure({ code: 2 }),
        );
      },
    },
    async locationPermission() {
      return (await sendLocationRequest("status"))?.state;
    },
  };
}
