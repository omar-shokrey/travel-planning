/** The window event sent after notifications were marked as read (GEN-01). */
export const UNREAD_CHANGED = 'notifications:unread-changed';

/** Tells the header bell to read its count again. */
export function announceUnreadChanged(): void {
  window.dispatchEvent(new Event(UNREAD_CHANGED));
}
