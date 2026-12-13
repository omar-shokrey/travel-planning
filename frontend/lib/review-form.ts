/** REVIEW_TEXT_MAX_LENGTH in backend/src/hotel-bookings (HTL-23). */
export const REVIEW_TEXT_MAX = 1000;

/** The API removes outer spaces before it counts. */
function lengthOf(text: string): number {
  return text.trim().length;
}

/** The choices of the rating, from the lowest (HTL-23). */
export const RATING_LABELS = [
  { value: 1, label: '1 star – Poor' },
  { value: 2, label: '2 stars – Fair' },
  { value: 3, label: '3 stars – Good' },
  { value: 4, label: '4 stars – Very good' },
  { value: 5, label: '5 stars – Excellent' },
];

/** The counter under the text: "120 / 1000". */
export function reviewTextHint(text: string): string {
  return `${lengthOf(text)} / ${REVIEW_TEXT_MAX}`;
}

/** What is wrong with a review, by the API's field names (HTL-23). */
export function reviewErrors(
  rating: string,
  text: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!/^[1-5]$/.test(rating))
    errors.rating = 'Choose a rating from 1 to 5 stars.';
  if (lengthOf(text) > REVIEW_TEXT_MAX)
    errors.text = `Use at most ${REVIEW_TEXT_MAX} characters. You have ${lengthOf(text)}.`;
  return errors;
}
