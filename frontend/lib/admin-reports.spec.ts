import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reportStatusValues, reportTargetTypeValues } from './api-types.ts';
import {
  adminReportParams,
  adminReportsHref,
  contentActions,
  contentHref,
  excerptOf,
  findReport,
  noReportsTitle,
  readAdminReportFilters,
  type AdminReport,
  REPORT_STATUS_LABELS,
  REPORT_TYPE_LABELS,
  reportActions,
  resolverText,
  waitingTime,
} from './admin-reports.ts';

const ID = '6740f1c2a4b5c6d7e8f90123';

test('every status and type of the API has its own label', () => {
  for (const [values, labels] of [
    [reportStatusValues, REPORT_STATUS_LABELS],
    [reportTargetTypeValues, REPORT_TYPE_LABELS],
  ] as const) {
    assert.deepEqual(Object.keys(labels).sort(), [...values].sort());
    assert.equal(new Set(Object.values(labels)).size, values.length);
  }
});

test('the address starts at the open reports, every type, page 1', () => {
  assert.deepEqual(readAdminReportFilters({}), {
    filters: { status: 'open', targetType: '' },
    page: 1,
  });
});

test('known filters are read and combine', () => {
  assert.deepEqual(
    readAdminReportFilters({
      status: 'hidden',
      targetType: 'review',
      page: '3',
    }),
    { filters: { status: 'hidden', targetType: 'review' }, page: 3 },
  );
});

test('unknown values are ignored', () => {
  for (const page of ['0', '-1', '1.5', 'two', ''])
    assert.deepEqual(
      readAdminReportFilters({ status: 'closed', targetType: 'hotel', page }),
      { filters: { status: 'open', targetType: '' }, page: 1 },
    );
});

test('the API gets the status always, the rest only when set', () => {
  assert.deepEqual(adminReportParams({ status: 'open', targetType: '' }), {
    status: 'open',
  });
  assert.deepEqual(
    adminReportParams({ status: 'deleted', targetType: 'post' }, 2),
    { status: 'deleted', targetType: 'post', page: 2 },
  );
});

test('the address leaves out the defaults and keeps the filters of a page', () => {
  assert.equal(
    adminReportsHref({ status: 'open', targetType: '' }),
    '/admin/reports',
  );
  assert.equal(
    adminReportsHref({ status: 'hidden', targetType: 'review' }, 2),
    '/admin/reports?status=hidden&targetType=review&page=2',
  );
});

test('an empty list names its tab and its type', () => {
  assert.equal(
    noReportsTitle({ status: 'open', targetType: '' }),
    'No open reports',
  );
  assert.equal(
    noReportsTitle({ status: 'hidden', targetType: 'itinerary' }),
    'No hidden reports of itineraries',
  );
});

test('the waiting time is the largest whole unit', () => {
  const from = '2026-12-10T12:00:00.000Z';
  const after = (minutes: number) =>
    waitingTime(from, new Date(Date.parse(from) + minutes * 60_000));
  assert.equal(after(0), 'Less than an hour');
  assert.equal(after(59), 'Less than an hour');
  assert.equal(after(60), '1 hour');
  assert.equal(after(23 * 60 + 59), '23 hours');
  assert.equal(after(24 * 60), '1 day');
  assert.equal(after(3 * 24 * 60 + 5), '3 days');
  // The clock of the API may be a little ahead of ours.
  assert.equal(after(-2), 'Less than an hour');
});

test('an open report can be dismissed or deleted; hidden only while the content exists', () => {
  assert.deepEqual(reportActions('open', 'visible'), [
    'dismiss',
    'hide',
    'delete',
  ]);
  assert.deepEqual(reportActions('open', 'hidden'), [
    'dismiss',
    'hide',
    'delete',
  ]);
  assert.deepEqual(reportActions('open', null), ['dismiss', 'delete']);
});

test('a resolved report has no actions', () => {
  for (const status of ['dismissed', 'hidden', 'deleted'] as const)
    for (const moderation of ['visible', 'hidden', null] as const)
      assert.deepEqual(reportActions(status, moderation), []);
});

test('content is hidden or shown again, whichever it is not, and deleted while it exists', () => {
  assert.deepEqual(contentActions('visible'), ['hide', 'delete']);
  assert.deepEqual(contentActions('hidden'), ['show', 'delete']);
  assert.deepEqual(contentActions(null), []);
});

test('the resolver is "you" only for the admin who looks', () => {
  assert.equal(resolverText('me', 'me'), 'you');
  assert.equal(resolverText('other', 'me'), 'an admin');
  assert.equal(resolverText(undefined, 'me'), 'an admin');
});

test('only content that others can open has a public page', () => {
  const post = { type: 'post', id: ID, moderation: 'visible' } as const;
  assert.equal(
    contentHref({ ...post, post: { status: 'published' } }),
    `/blog/${ID}`,
  );
  assert.equal(contentHref({ ...post, post: { status: 'draft' } }), null);
  assert.equal(
    contentHref({
      ...post,
      moderation: 'hidden',
      post: { status: 'published' },
    }),
    null,
  );

  const trip = { type: 'itinerary', id: ID, moderation: 'visible' } as const;
  assert.equal(
    contentHref({ ...trip, itinerary: { visibility: 'public' } }),
    `/itineraries/${ID}`,
  );
  assert.equal(
    contentHref({ ...trip, itinerary: { visibility: 'private' } }),
    null,
  );
  assert.equal(
    contentHref({
      ...trip,
      moderation: 'hidden',
      itinerary: { visibility: 'public' },
    }),
    null,
  );
});

test('an excerpt is cut between words; a short text stays whole', () => {
  assert.equal(excerptOf('A short text', 20), 'A short text');
  assert.equal(excerptOf('one two three four', 10), 'one two…');
  assert.equal(excerptOf('abcdefghijkl', 5), 'abcde…');
});

/** A fake list route: the pages of each status, and the calls it got. */
function fakeList(pages: Record<string, string[][]>) {
  const calls: string[] = [];
  return {
    calls,
    load(status: string, page: number) {
      calls.push(`${status} ${page}`);
      const all = pages[status] ?? [];
      return Promise.resolve({
        items: (all[page - 1] ?? []).map((id) => ({ id }) as AdminReport),
        meta: { page, limit: 1, total: all.length, totalPages: all.length },
      });
    },
  };
}

test('a report is found on a later page, the open ones first', async () => {
  const list = fakeList({ open: [['a'], [ID], ['b']] });
  assert.equal((await findReport(ID, list.load))?.id, ID);
  assert.deepEqual(list.calls, ['open 1', 'open 2']);
});

test('a resolved report is found too', async () => {
  const list = fakeList({ open: [['a']], deleted: [['b'], [ID]] });
  assert.equal((await findReport(ID, list.load))?.id, ID);
});

test('an unknown report is null after the last page', async () => {
  const list = fakeList({ open: [['a']], hidden: [['b']] });
  assert.equal(await findReport(ID, list.load), null);
});

test('an id that is not one asks the API nothing', async () => {
  const list = fakeList({});
  assert.equal(await findReport('abc', list.load), null);
  assert.deepEqual(list.calls, []);
});
