export interface UserInfo {
  sub: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  locale?: string;
  email?: string;
  email_verified?: boolean;
}

type Field = keyof UserInfo | "response" | "locale.language" | "locale.country";

// Never interpolate a response-supplied key, value or parser exception.
function mismatch(field: Field, expected: string, received: unknown) {
  const type =
    received === undefined
      ? "missing"
      : received === null
        ? "null"
        : Array.isArray(received)
          ? "array"
          : typeof received;
  return {
    issue: field + " expected " + expected + ", received " + type + ".",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeText(value: unknown, token: string): value is string {
  return (
    typeof value === "string" &&
    !value.includes(token) &&
    !/\p{Cc}/u.test(value)
  );
}

// LinkedIn's v2 Locale object is a compatibility input. Expose one text claim.
function parseLocale(value: unknown, token: string) {
  if (typeof value === "string") {
    if (!safeText(value, token) || !value.trim())
      return { issue: "locale requires nonblank safe text." };
    return { locale: value, shape: "string" as const };
  }
  if (!isRecord(value)) return mismatch("locale", "string or object", value);
  const { language, country } = value;
  if (typeof language !== "string")
    return mismatch("locale.language", "string", language);
  if (!/^[a-z]{2}$/.test(language))
    return { issue: "locale.language requires two lowercase letters." };
  if (country !== undefined) {
    if (typeof country !== "string")
      return mismatch("locale.country", "string", country);
    if (!/^[A-Z]{2}$/.test(country))
      return { issue: "locale.country requires two uppercase letters." };
  }
  const locale = country === undefined ? language : language + "-" + country;
  if (!safeText(locale, token))
    return { issue: "locale failed safe text validation." };
  return { locale, shape: "object" as const };
}

type Validation =
  | { profile: UserInfo; localeShape: "object" | "string" | "absent" }
  | { issue: string };

export function parseUserInfo(value: unknown, token: string): Validation {
  if (!isRecord(value)) return mismatch("response", "object", value);
  if (Object.hasOwn(value, "error"))
    return { issue: "Unexpected error envelope." };
  if (typeof value.sub !== "string")
    return mismatch("sub", "string", value.sub);
  if (
    !safeText(value.sub, token) ||
    !value.sub.trim() ||
    !/^[ -~]{1,255}$/.test(value.sub)
  )
    return {
      issue: "sub requires nonblank safe ASCII text up to 255 characters.",
    };
  const profile: UserInfo = { sub: value.sub };
  for (const key of [
    "name",
    "given_name",
    "family_name",
    "picture",
    "email",
  ] as const) {
    if (!Object.hasOwn(value, key)) continue;
    const text = value[key];
    if (typeof text !== "string") return mismatch(key, "string", text);
    if (!safeText(text, token))
      return { issue: key + " failed safe text validation." };
    if (key === "picture") {
      const url = URL.parse(text);
      if (!url || url.protocol !== "https:" || url.username || url.password)
        return {
          issue: "picture requires an HTTPS URL without embedded credentials.",
        };
    }
    profile[key] = text;
  }
  if (Object.hasOwn(value, "email_verified")) {
    if (typeof value.email_verified !== "boolean")
      return mismatch("email_verified", "boolean", value.email_verified);
    profile.email_verified = value.email_verified;
  }
  if (!Object.hasOwn(value, "locale"))
    return { profile, localeShape: "absent" };
  const parsed = parseLocale(value.locale, token);
  if ("issue" in parsed) return parsed;
  profile.locale = parsed.locale;
  return { profile, localeShape: parsed.shape };
}
