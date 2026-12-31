/**
 * Express 4 does not catch errors thrown inside `async` route handlers. An
 * unhandled rejection can crash the whole API (Node 15+). This wraps every
 * handler so that any thrown or rejected error is passed to Express's error
 * handler instead. Use it in place of `Router` from 'express'.
 */
import express from 'express';

const wrap = (fn) => function wrapped(req, res, next, ...rest) {
  const result = fn(req, res, next, ...rest);
  if (result && typeof result.then === 'function') result.catch(next);
  return result;
};

export function Router() {
  const router = express.Router();
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    const original = router[method].bind(router);
    router[method] = (path, ...handlers) =>
      original(path, ...handlers.map((h) => (typeof h === 'function' ? wrap(h) : h)));
  }
  return router;
}
