/** Joins class names and skips the empty ones: `cn('p-4', active && 'bg-ink')`. */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}
