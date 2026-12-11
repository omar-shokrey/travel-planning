import { isAxiosError } from 'axios';

/** The error body of the API ("Response conventions" in the specification). */
interface ErrorBody {
  message?: string;
  errors?: { field: string; messages: string[] }[];
}

const OFFLINE =
  'The server did not answer. Check your connection and try again.';
const SERVER_FAILED =
  'Something went wrong on our side. Try again in a few minutes.';

/** Every failed API call is one of these, so a page handles one shape. */
export class ApiError extends Error {
  /** The HTTP status, or 0 when there was no answer. */
  readonly status: number;
  /** The first message of each wrong field (GEN-02), by the name in the DTO. */
  readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!isAxiosError<ErrorBody>(error)) return new ApiError(0, SERVER_FAILED);
  if (!error.response) return new ApiError(0, OFFLINE);

  const { status, data } = error.response;
  if (status >= 500) return new ApiError(status, SERVER_FAILED);

  return new ApiError(
    status,
    data?.message ?? SERVER_FAILED,
    Object.fromEntries(
      (data?.errors ?? []).map(({ field, messages }) => [field, messages[0]]),
    ),
  );
}
