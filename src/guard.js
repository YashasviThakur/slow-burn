// A local middleware mitigation for unjs/httpxy#199, based on the reporter's suggestion.
export function forward(proxy, req, res, options) {
  if (res.destroyed || res.writableEnded) return;
  return proxy.web(req, res, options);
}
