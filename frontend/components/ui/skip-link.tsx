/** The first Tab stop: jumps over the navigation to `<main id="content">`. */
export function SkipLink() {
  return (
    <a
      href="#content"
      className="sr-only rounded-field bg-ink px-4 py-3 font-semibold text-on-ink focus:not-sr-only focus:fixed focus:top-4 focus:left-gutter focus:z-50"
    >
      Skip to content
    </a>
  );
}
