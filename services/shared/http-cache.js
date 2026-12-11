// Keep authenticated response bodies out of both private and shared HTTP caches.
export function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  next();
}
