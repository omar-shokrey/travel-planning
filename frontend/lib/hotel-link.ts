/** The stay a hotel page opens with, under the hotel search's names. */
export interface HotelLinkStay {
  checkIn?: string;
  checkOut?: string;
  guests?: string | number;
  rooms?: string | number;
}

/**
 * The hotel page (HTL-02) with the stay of the search that found it, so its
 * free rooms show at once. Empty values are left out.
 */
export function hotelHref(hotelId: string, stay: HotelLinkStay = {}): string {
  const params = new URLSearchParams();
  for (const name of ['checkIn', 'checkOut', 'guests', 'rooms'] as const) {
    const value = stay[name];
    if (value !== undefined && String(value).trim() !== '')
      params.set(name, String(value).trim());
  }
  const search = params.toString();
  const path = `/hotels/${encodeURIComponent(hotelId)}`;
  return search ? `${path}?${search}` : path;
}
