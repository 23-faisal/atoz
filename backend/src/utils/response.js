/**
 * Shared success-response helpers.
 *
 * Every successful response follows one envelope:
 *
 *   { success: true, message: "<human message>", ...resourceFields }
 *
 * Resource fields stay at the top level (e.g. `products`, `orders`) so list and
 * detail responses stay convenient to consume, while `success` and `message`
 * remain predictable for every route.
 */

/**
 * Send the standard success envelope.
 *
 * @param {import("express").Response} res
 * @param {object} options
 * @param {number} [options.status] HTTP status, defaults to 200.
 * @param {string} options.message Human-readable result message.
 * @param {Record<string, unknown>} [options.data] Resource fields to merge.
 */
export const sendSuccess = (res, { status = 200, message, data = {} }) =>
  // The envelope is written last so a resource field can never override it.
  res.status(status).json({ ...data, success: true, message });

/**
 * Build the pagination metadata shared by every paginated list endpoint.
 *
 * @param {object} options
 * @param {number} options.total Total matching documents.
 * @param {number} options.page Current 1-based page.
 * @param {number} options.pageSize Documents per page.
 */
export const paginationMeta = ({ total, page, pageSize }) => ({
  total,
  page,
  pageSize,
  totalPages: Math.ceil(total / pageSize),
});
