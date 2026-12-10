import { createHash, randomBytes } from "node:crypto";

export const EMAIL_CHANGE_TTL_MS = 15 * 60_000;
export const EMAIL_CHANGE_COOLDOWN_MS = 60_000;

export function normalizeEmailChangeAddress(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) return null;
  const [local, domain] = email.split("@");
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..") ||
      domain.split(".").some(label => label.length > 63 || label.startsWith("-") || label.endsWith("-"))) return null;
  return email;
}

export const digestEmailChangeCode = (input: unknown) =>
  typeof input === "string" && /^[A-Za-z0-9_-]{43}$/.test(input)
    ? createHash("sha256").update(input).digest("hex")
    : null;

export function issueEmailChangeCode() {
  const code = randomBytes(32).toString("base64url");
  return { code, digest: createHash("sha256").update(code).digest("hex") };
}
