// Minimal application integration before the repair.
export function forward(proxy, req, res, options) {
  return proxy.web(req, res, options);
}
