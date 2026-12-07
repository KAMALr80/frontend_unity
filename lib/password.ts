/**
 * The storefront's one password rule. It matches the backend's App\Support\CustomerPassword::MIN_LENGTH, which
 * registration, password reset and password change all validate against; change both together.
 */
export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_HINT = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;

export const PASSWORD_TOO_SHORT = `The password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
