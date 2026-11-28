// Express 4 does not catch errors thrown in async handlers; this forwards them.
export default function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
