// Express-style middleware mounted in h3. The night proposes its guard here; the frozen copy is in fixtures/.
export function middleware(req, res, next) {
  if (res.destroyed) return next();
  if (!res.destroyed) res.end('ok');
}
