/**
 * Keyboard shortcut past the repeated navigation.
 *
 * Hidden until focused, then shown at the top-left of the viewport. Both
 * layouts render a `<main id="main-content">` target.
 */
const SkipLink = () => (
  <a
    href="#main-content"
    className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-card focus:px-4 focus:py-2 focus:text-foreground focus:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  >
    Skip to main content
  </a>
);

export default SkipLink;
