import assert from "node:assert/strict";
import { test } from "node:test";
process.env.TELEGRAM_API_ID = "12345678";
process.env.TELEGRAM_API_HASH = "test-api-hash";
process.env.SESSION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.SESSION_DB_PATH = ":memory:";
process.env.WEB_ORIGIN = "http://localhost:3000";
await import("./config.js");
const { createSession, decryptSession, deleteSession, encryptSession, getSession, issueToken, resolveToken, rotateToken } = await import("./session-store.js");
test("Telegram session is decryptable only through the session repository", () => {
    const first = encryptSession("test-session-secret");
    assert.notEqual(first, "test-session-secret");
    assert.notEqual(first, encryptSession("test-session-secret"));
    assert.equal(decryptSession(first), "test-session-secret");
    assert.throws(() => decryptSession(`${first.slice(0, -2)}AA`));
    const sessionId = createSession("test-session-secret", "+15550000000", "Test User");
    assert.equal(getSession(sessionId)?.session, "test-session-secret");
    deleteSession(sessionId);
    assert.equal(getSession(sessionId), undefined);
});
test("access token repository stores only a lookup hash and rejects unknown tokens", () => {
    const sessionId = createSession("another-test-session", "+15550000001", "Test User");
    const { token, expiresAt } = issueToken(sessionId);
    assert.equal(resolveToken(token)?.sessionId, sessionId);
    assert.ok(expiresAt > Date.now());
    assert.equal(resolveToken(`${token}x`), undefined);
    deleteSession(sessionId);
});
test("token rotation atomically invalidates the previous token", () => {
    const sessionId = createSession("rotating-session", "+15550000002", "Test User");
    const previous = issueToken(sessionId);
    const replacement = rotateToken(previous.token, sessionId);
    assert.equal(resolveToken(previous.token), undefined);
    assert.equal(resolveToken(replacement.token)?.sessionId, sessionId);
    assert.ok(replacement.expiresAt > Date.now());
    deleteSession(sessionId);
});
