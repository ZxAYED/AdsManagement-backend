import test from "node:test";
import assert from "node:assert/strict";
import { hasAllowedRole, resolveAccountSession } from "../src/helpers/accountSessionPolicy.ts";

const active = { id: "account", status: "active", role: "admin", is_verified: true, sessionVersion: 2 };
const claims = { id: "account", exp: 200, sessionVersion: 2, role: "admin" };
const resolve = (account = active, input = claims) =>
  resolveAccountSession(input, async () => account, () => 100);

test("active administrator keeps directory access", async () => {
  const account = await resolve();
  assert.ok(account);
  assert.equal(hasAllowedRole(account, ["admin"]), true);
});
test("demotion overrides the token role while preserving ordinary access", async () => {
  const account = await resolve({ ...active, role: "customer" });
  assert.ok(account);
  assert.equal(hasAllowedRole(account, ["admin"]), false);
  assert.equal(hasAllowedRole(account, ["admin", "customer"]), true);
});
test("current administrator role is authoritative after a role change", async () => {
  const account = await resolve(active, { ...claims, role: "customer" });
  assert.ok(account);
  assert.equal(hasAllowedRole(account, ["admin"]), true);
});
for (const status of ["blocked", "disabled", "suspended", "revoked"]) {
  test(`denies a non-active account (${status})`, async () => {
    assert.equal(await resolve({ ...active, status }), null);
  });
}
test("denies an unverified account", async () => {
  assert.equal(await resolve({ ...active, is_verified: false }), null);
});
test("denies a revoked session after the account version increases", async () => {
  assert.equal(await resolve({ ...active, sessionVersion: 3 }), null);
});
test("denies a deleted account or identity mismatch", async () => {
  assert.equal(await resolveAccountSession(claims, async () => null, () => 100), null);
  assert.equal(await resolve({ ...active, id: "different-account" }), null);
});
test("rejects missing, legacy and expired claims before looking up an account", async () => {
  const unexpectedLookup = async () => assert.fail("unexpected account lookup");
  for (const input of [{}, { id: "account", exp: 200 }, { ...claims, exp: 100 }]) {
    assert.equal(await resolveAccountSession(input, unexpectedLookup, () => 100), null);
  }
});
test("rejects a session that expired while the account lookup was in flight", async () => {
  let now = 199;
  const result = await resolveAccountSession(claims, async () => {
    now = 200;
    return active;
  }, () => now);
  assert.equal(result, null);
});
test("propagates database failures so request boundaries can deny access", async () => {
  await assert.rejects(resolveAccountSession(claims, async () => { throw new Error("offline"); }, () => 100), /offline/);
});
test("a missing role policy denies access", () => {
  assert.equal(hasAllowedRole(active, []), false);
});
