/** EMAIL_NOT_VERIFIED_MESSAGE in backend/src/auth/auth.constants.ts */
const EMAIL_NOT_VERIFIED = 'Verify your email address before booking';

/**
 * Whether a booking was refused because the email is not verified (ACC-02).
 * The API has no error codes, so its message is compared as it sends it.
 */
export function isEmailNotVerified(status: number, message: string): boolean {
  return status === 403 && message === EMAIL_NOT_VERIFIED;
}

/** Some messages of the API end in a full stop and some do not. */
export function asSentence(message: string): string {
  return message.endsWith('.') ? message : `${message}.`;
}
