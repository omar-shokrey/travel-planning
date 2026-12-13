const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The `createdAt` range of the admin booking list (ACC-17) and the provider
 * analytics (BON-01): `from` and `to` are `YYYY-MM-DD` days in UTC, both
 * included, so the range is [from 00:00 UTC, the day after `to` 00:00 UTC).
 * Either end may be missing; with neither there is no range (`undefined`).
 */
export function createdAtRange(
  from?: string,
  to?: string,
): { $gte?: Date; $lt?: Date } | undefined {
  const range: { $gte?: Date; $lt?: Date } = {};
  if (from !== undefined) {
    range.$gte = new Date(`${from}T00:00:00.000Z`);
  }
  if (to !== undefined) {
    range.$lt = new Date(
      new Date(`${to}T00:00:00.000Z`).getTime() + ONE_DAY_MS,
    );
  }
  return Object.keys(range).length > 0 ? range : undefined;
}
