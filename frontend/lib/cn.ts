/**
 * Joins class names and skips the empty ones: `cn('p-4', active && 'bg-ink')`.
 *
 * It does not resolve conflicts. When two classes set the same thing, such as
 * `px-6` and `px-4`, the order of the CSS decides, not the order here. So a
 * `className` that changes what a component already sets does nothing. Use the
 * component's prop for it, or, when there is none, Tailwind's `!`: `px-4!`.
 */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}
