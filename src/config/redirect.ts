const registeredCallback = "http://localhost:3000/auth/linkedin/callback";

export function getRedirectUri(value: string = registeredCallback): string {
  // Compare before URL normalization. Only the exact registered URI is allowed.
  if (value !== registeredCallback) {
    throw new Error(
      "LINKEDIN_REDIRECT_URI must match the registered local callback.",
    );
  }
  return value;
}
