// No awaited step: the request is dispatched before any client can disconnect.
export function handler(proxy, req, res, options) {
  return proxy.web(req, res, options);
}
