// Minimal application integration before the repair.
export function forward(proxy, req, res, options) {
  if (res.destroyed || res.closed || res.writableEnded) return;
  return proxy.web(req, res, options);
}
