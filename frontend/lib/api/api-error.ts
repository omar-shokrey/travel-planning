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
      (data?.errors ?? []).map(({ field, messages }) => [
        field,
        readable(field, messages[0]),
      ]),
    ),
  );
}

/**
 * Many messages of the API start with the name of the field in the code:
 * "newPassword must be ..." becomes "New password must be ...". A field in a
 * list has a path, such as "passengers.0.fullName": only its end is shown.
 */
function readable(field: string, message: string): string {
  const name = field.slice(field.lastIndexOf('.') + 1);
  const start = [field, name].find((text) => message.startsWith(`${text} `));
  if (!start) return message;
  const words = name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return words[0].toUpperCase() + words.slice(1) + message.slice(start.length);
}
