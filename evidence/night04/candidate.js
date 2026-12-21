// Minimal application integration before the repair.
export function forward(proxy, req, res, options) {
  if (res.destroyed || res.writableEnded || res.closed) return;
  return proxy.web(req, res, options);
}
