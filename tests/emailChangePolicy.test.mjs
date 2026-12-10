import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEmailChangeAddress, issueEmailChangeCode, digestEmailChangeCode, EMAIL_CHANGE_TTL_MS, EMAIL_CHANGE_COOLDOWN_MS } from "../src/helpers/emailChangePolicy.ts";
test("normalizes a valid address", () => assert.equal(normalizeEmailChangeAddress(" User+tag@Example.test "), "user+tag@example.test"));
test("rejects malformed or multi-recipient addresses", () => {
  for (const address of [null, "a@example.test,b@example.test", "a@example.test\r\nCc:b@example.test", "a..b@example.test", "a@-example.test", "x".repeat(65)+"@example.test"])
    assert.equal(normalizeEmailChangeAddress(address), null);
});
test("stores a digest and produces distinct URL-safe codes", () => {
  const first = issueEmailChangeCode();
  const second = issueEmailChangeCode();
  assert.match(first.code, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first.code, second.code);
  assert.notEqual(first.digest, first.code);
  assert.equal(digestEmailChangeCode(first.code), first.digest);
  assert.equal(digestEmailChangeCode(first.code+"!"), null);
});
test("sets bounded expiration and resend cooldown", () => {
  assert.equal(EMAIL_CHANGE_TTL_MS, 900000);
  assert.equal(EMAIL_CHANGE_COOLDOWN_MS, 60000);
});
