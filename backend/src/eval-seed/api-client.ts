import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

/** One logged-in account, as the deployed API sees it. */
export interface Actor {
  label: string;
  email: string;
  password: string;
  id?: string;
  cookie?: string;
}

export class ApiError extends Error {
  constructor(
    readonly method: string,
    readonly path: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(
      `${method} ${path} answered ${status}: ${JSON.stringify(body).slice(0, 600)}`,
    );
  }
}

interface CallOptions {
  /** Status codes that are not an error (default: any 2xx). */
  expect?: number[];
}

/**
 * Calls the deployed API like the browser does: JSON bodies, httpOnly
 * cookies sent back in the Cookie header. A 401 logs the actor in again
 * once (the access cookie lives 10 minutes) and repeats the call.
 */
export class ApiClient {
  constructor(private readonly baseUrl: string) {}

  async login(actor: Actor, expect: number[] = [200]): Promise<Response> {
    const response = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: actor.email, password: actor.password }),
    });
    const body = await readBody(response);
    if (!expect.includes(response.status)) {
      throw new ApiError('POST', '/auth/login', response.status, body);
    }
    if (response.ok) {
      actor.cookie = cookiesOf(response);
      const id = (body as { id?: string; user?: { id?: string } })?.id;
      actor.id = id ?? (body as { user?: { id?: string } })?.user?.id;
    }
    return response;
  }

  get<T>(actor: Actor | null, path: string, options?: CallOptions) {
    return this.call<T>(actor, 'GET', path, undefined, options);
  }

  post<T>(
    actor: Actor | null,
    path: string,
    body?: unknown,
    options?: CallOptions,
  ) {
    return this.call<T>(actor, 'POST', path, body, options);
  }

  patch<T>(
    actor: Actor | null,
    path: string,
    body?: unknown,
    options?: CallOptions,
  ) {
    return this.call<T>(actor, 'PATCH', path, body, options);
  }

  put<T>(
    actor: Actor | null,
    path: string,
    body?: unknown,
    options?: CallOptions,
  ) {
    return this.call<T>(actor, 'PUT', path, body, options);
  }

  delete<T>(actor: Actor, path: string, options?: CallOptions) {
    return this.call<T>(actor, 'DELETE', path, undefined, options);
  }

  /** multipart/form-data: text fields plus files under one field name. */
  upload<T>(
    actor: Actor,
    path: string,
    fileField: string,
    files: string[],
    fields: Record<string, string> = {},
    method: 'POST' | 'PATCH' = 'POST',
  ): Promise<T> {
    const form = (): FormData => {
      const data = new FormData();
      for (const [name, value] of Object.entries(fields)) {
        data.append(name, value);
      }
      for (const file of files) {
        const type = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
        data.append(
          fileField,
          new Blob([readFileSync(file)], { type }),
          basename(file),
        );
      }
      return data;
    };
    return this.call<T>(actor, method, path, form);
  }

  private async call<T>(
    actor: Actor | null,
    method: string,
    path: string,
    body: unknown,
    options: CallOptions = {},
    retried = false,
  ): Promise<T> {
    if (actor && !actor.cookie) await this.login(actor);
    const isForm = typeof body === 'function';
    const headers: Record<string, string> = {};
    if (actor?.cookie) headers.cookie = actor.cookie;
    if (body !== undefined && !isForm)
      headers['content-type'] = 'application/json';

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: isForm
        ? (body as () => FormData)()
        : body === undefined
          ? undefined
          : JSON.stringify(body),
    });
    const parsed = await readBody(response);

    if (response.status === 401 && actor && !retried) {
      await this.login(actor);
      return this.call<T>(actor, method, path, body, options, true);
    }
    const ok = options.expect
      ? options.expect.includes(response.status)
      : response.ok;
    if (!ok) throw new ApiError(method, path, response.status, parsed);
    return parsed as T;
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** `name=value` pairs of every Set-Cookie, joined for a Cookie header. */
function cookiesOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}
