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

  return {
    native: true,
    version: metadata.version,
    build: metadata.build,
    get brightness() { return metadata.brightness; },
    get guidedAccess() { return metadata.guidedAccess; },
    alarm: alarmHandler && ((message) => alarmHandler.postMessage(message)),
    adhan: adhanHandler && ((message) => adhanHandler.postMessage(message)),
    geolocation: handler && {
      getCurrentPosition(success, failure) {
        Promise.resolve(sendLocationRequest("request")).then(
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
