// Express-style middleware mounted in h3: it answers only while the client is still there.
export function middleware(req, res, next) {
  if (!res.destroyed) res.end('ok');
}
