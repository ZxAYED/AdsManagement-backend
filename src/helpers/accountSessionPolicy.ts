type SessionClaims = { id?: unknown; exp?: unknown; sessionVersion?: unknown };
type SessionAccount = { id: string; role: string; status: string; is_verified: boolean; sessionVersion: number };

export const isActiveAccount = (account: Pick<SessionAccount, "status" | "is_verified">) =>
  account.status === "active" && account.is_verified === true;

export async function resolveAccountSession<T extends SessionAccount>(
  claims: SessionClaims,
  findAccount: (id: string) => Promise<T | null>,
  now = () => Math.floor(Date.now() / 1000),
): Promise<T | null> {
  const { id, exp, sessionVersion } = claims;
  if (typeof id !== "string" || !id || typeof exp !== "number" ||
      !Number.isSafeInteger(exp) || exp <= now() ||
      typeof sessionVersion !== "number" || !Number.isSafeInteger(sessionVersion) ||
      sessionVersion < 0) {
    return null;
  }
  const account = await findAccount(id);
  if (!account || account.id !== id || !isActiveAccount(account) ||
      account.sessionVersion !== sessionVersion || exp <= now()) {
    return null;
  }
  return account;
}

export const hasAllowedRole = (account: Pick<SessionAccount, "role">, roles: readonly string[]) =>
  roles.includes(account.role);
