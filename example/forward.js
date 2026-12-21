// Minimal application integration with the reviewed guard applied.
// The frozen pre-repair version lives in fixtures/forward.js.
export function forward(proxy, req, res, options) {
  if (res.destroyed || res.writableEnded || res.closed) return;
  return proxy.web(req, res, options);
}
