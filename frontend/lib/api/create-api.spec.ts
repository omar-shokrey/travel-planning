import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_TIMEOUT_MS } from '../api-url.ts';
import { ApiError } from './api-error.ts';
import { createApi, type SessionEvent } from './create-api.ts';

type Answer = [status: number, body?: unknown];

const USER = { id: '1', name: 'Sara', mustChangePassword: false };

/** An API whose answers come from `routes`. Keeps the calls and the events. */
function setup(
  routes: Record<string, (call: number) => Answer>,
  bodies: unknown[] = [],
) {
  const calls: string[] = [];
  const events: SessionEvent[] = [];
  const api = createApi({
    adapter: async (config: InternalAxiosRequestConfig) => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      const route = `${config.method} ${config.url}`;
      calls.push(route);
      bodies.push(config.data);
      const count = calls.filter((call) => call === route).length;
      const [status, data] = routes[route]?.(count) ?? [204];
      const response = { status, data, statusText: '', headers: {}, config };
      if (status >= 400) {
        throw new AxiosError('failed', undefined, config, null, response);
      }
      return response;
    },
  });
  api.onSessionEvent((event) => events.push(event));
  return { ...api, calls, events };
}

const rejectsWith = (status: number) => (error: unknown) =>
  error instanceof ApiError && error.status === status;

test('requests that fail together share one refresh, then retry once', async () => {
  const { http, calls, events } = setup({
    'get /trips': (call) => (call <= 3 ? [401] : [200, 'trips']),
    'post /auth/refresh': () => [200, USER],
  });

  const answers = await Promise.all([
    http.get('/trips'),
    http.get('/trips'),
    http.get('/trips'),
  ]);

  assert.deepEqual(
    answers.map(({ data }) => data as string),
    ['trips', 'trips', 'trips'],
  );
  assert.equal(calls.filter((c) => c === 'post /auth/refresh').length, 1);
  assert.deepEqual(events, []);
});

test('a retried form keeps its data', async () => {
  const bodies: unknown[] = [];
  const { http } = setup(
    {
      'post /posts': (call) => (call === 1 ? [401] : [201]),
      'post /auth/refresh': () => [200, USER],
    },
    bodies,
  );

  await http.post('/posts', { title: 'Cairo' });

  assert.deepEqual(bodies, [
    '{"title":"Cairo"}',
    undefined,
    '{"title":"Cairo"}',
  ]);
});

test('a retry that gets 401 again ends the session and is not repeated', async () => {
  const { http, calls, events } = setup({
    'get /trips': () => [401],
    'post /auth/refresh': () => [200, USER],
  });

  await assert.rejects(http.get('/trips'), rejectsWith(401));

  assert.deepEqual(calls, ['get /trips', 'post /auth/refresh', 'get /trips']);
  assert.deepEqual(events, ['expired']);
});

test('a refused refresh ends the session without a retry', async () => {
  const { http, calls, events } = setup({
    'get /trips': () => [401],
    'post /auth/refresh': () => [401],
  });

  await assert.rejects(http.get('/trips'), rejectsWith(401));

  assert.deepEqual(calls, ['get /trips', 'post /auth/refresh']);
  assert.deepEqual(events, ['expired']);
});

test('a background request never asks for a login, only a click does', async () => {
  for (const refresh of [[401], [200, USER]] satisfies Answer[]) {
    const { http, events } = setup({
      'get /unread': () => [401],
      'get /trips': () => [401],
      'post /auth/refresh': () => refresh,
    });

    await assert.rejects(
      http.get('/unread', { background: true }),
      rejectsWith(401),
    );
    assert.deepEqual(events, ['guest']);

    await assert.rejects(http.get('/trips'), rejectsWith(401));
    assert.deepEqual(events, ['guest', 'expired']);
  }
});

test('a wrong password does not start a refresh', async () => {
  const { auth, calls, events } = setup({
    'post /auth/login': () => [401, { message: 'Invalid email or password' }],
  });

  await assert.rejects(
    auth.login({ email: 'a@b.co', password: 'x' }),
    (error: unknown) =>
      error instanceof ApiError &&
      error.message === 'Invalid email or password',
  );

  assert.deepEqual(calls, ['post /auth/login']);
  assert.deepEqual(events, []);
});

test('403: a suspended account is logged out and told why', async () => {
  const { http, calls, events } = setup({
    'get /trips': () => [403],
    'get /auth/me': () => [403],
  });

  await assert.rejects(http.get('/trips'), rejectsWith(403));

  assert.equal(calls.at(-1), 'post /auth/logout');
  assert.deepEqual(events, ['suspended']);
});

test('403: a temporary password must be changed first', async () => {
  const { http, events } = setup({
    'get /trips': () => [403],
    'get /auth/me': () => [200, { ...USER, mustChangePassword: true }],
  });

  await assert.rejects(http.get('/trips'), rejectsWith(403));

  assert.deepEqual(events, ['password-change']);
});

test('403: any other reason stays on the page, with its message', async () => {
  const { http, events } = setup({
    'post /bookings': () => [403, { message: 'Verify your email first' }],
    'get /auth/me': () => [200, USER],
  });

  await assert.rejects(http.post('/bookings'), {
    message: 'Verify your email first',
  });

  assert.deepEqual(events, []);
});

test('load: renews an expired token, and a guest is not an error', async () => {
  const renewed = setup({
    'get /auth/me': () => [401],
    'post /auth/refresh': () => [200, USER],
  });
  const [first, second] = await Promise.all([
    renewed.auth.load(),
    renewed.auth.load(),
  ]);
  assert.equal(first?.name, 'Sara');
  assert.equal(second, first);
  assert.deepEqual(renewed.calls, ['get /auth/me', 'post /auth/refresh']);

  const guest = setup({
    'get /auth/me': () => [401],
    'post /auth/refresh': () => [401],
  });
  assert.equal(await guest.auth.load(), null);
  assert.deepEqual(guest.events, []);
});

test('errors: field messages, and no server details', async () => {
  const { http } = setup({
    'post /a': () => [
      400,
      {
        message: 'Validation failed',
        errors: [
          { field: 'email', messages: ['Not an email', 'Too long'] },
          { field: 'passengers.0.fullName', messages: ['fullName is empty'] },
          { field: 'newPassword', messages: ['newPassword must have a digit'] },
        ],
      },
    ],
    'post /b': () => [500, { message: 'E11000 duplicate key' }],
  });

  await assert.rejects(http.post('/a'), {
    fieldErrors: {
      email: 'Not an email',
      'passengers.0.fullName': 'Full name is empty',
      newPassword: 'New password must have a digit',
    },
  });
  await assert.rejects(http.post('/b'), { message: /^Something went wrong/ });
});

test('no request waits for ever, the login and refresh routes included', async () => {
  const timeouts: Record<string, number | undefined> = {};
  const { http, auth } = createApi({
    adapter: async (config: InternalAxiosRequestConfig) => {
      await Promise.resolve();
      timeouts[config.url ?? ''] = config.timeout;
      const status = config.url === '/trips' ? 401 : 200;
      const response = {
        status,
        data: USER,
        statusText: '',
        headers: {},
        config,
      };
      if (status === 401) {
        throw new AxiosError('failed', undefined, config, null, response);
      }
      return response;
    },
  });

  await assert.rejects(http.get('/trips'), rejectsWith(401));
  await auth.load();

  assert.deepEqual(timeouts, {
    '/trips': API_TIMEOUT_MS,
    '/auth/refresh': API_TIMEOUT_MS,
    '/auth/me': API_TIMEOUT_MS,
  });
});
