import { randomUUID } from "node:crypto";

/**
 * Give every request its own id so request logs and error logs can be joined.
 *
 * The id is always generated server-side: trusting an inbound `x-request-id`
 * would let a client inject arbitrary values into logs.
 */
const requestId = (req, res, next) => {
  req.id = randomUUID();
  res.setHeader("x-request-id", req.id);

  return next();
};

export default requestId;
