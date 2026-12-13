/**
 * HTL-23: whether a review counts and is shown (data model: "visible or
 * hidden"). Every review starts visible; an admin hides it or shows it again
 * (GEN-10). Only visible reviews make the hotel's rating.
 */
export enum ReviewModeration {
  Visible = 'visible',
  Hidden = 'hidden',
}
