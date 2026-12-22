/**
 * Format a price for display across the storefront.
 *
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
export const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;
