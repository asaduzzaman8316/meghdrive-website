import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { config } from "./config.js";

export type UserSession = {
  sessionId: string;
  session: string;
  phone: string;
  displayName: string;
};

export type AuthToken = {
  sessionId: string;
  expiresAt: number;
};

mkdirSync(dirname(config.databasePath), { recursive: true });

const db = new DatabaseSync(config.databasePath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(`
  CREATE TABLE IF NOT EXISTS telegram_sessions (
    session_id TEXT PRIMARY KEY,
    encrypted_session TEXT NOT NULL,
    phone TEXT NOT NULL,
    display_name TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS access_tokens (
    token_hash TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES telegram_sessions(session_id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS access_tokens_session_id ON access_tokens(session_id);
`);

export function encryptSession(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", config.encryptionKey, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64");
}

export function decryptSession(value: string): string {
  const payload = Buffer.from(value, "base64");
  if (payload.length < 29) throw new Error("Encrypted session data is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", config.encryptionKey, payload.subarray(0, 12));
  decipher.setAuthTag(payload.subarray(12, 28));
  return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8");
}

export function createSession(session: string, phone: string, displayName: string) {
  const sessionId = randomBytes(24).toString("base64url");
  db.prepare(
    "INSERT INTO telegram_sessions (session_id, encrypted_session, phone, display_name, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(sessionId, encryptSession(session), phone, displayName, Date.now());
  return sessionId;
}

export function getSession(sessionId: string): UserSession | undefined {
  const row = db.prepare(
    "SELECT session_id AS sessionId, encrypted_session AS encryptedSession, phone, display_name AS displayName FROM telegram_sessions WHERE session_id = ?",
  ).get(sessionId) as { sessionId: string; encryptedSession: string; phone: string; displayName: string } | undefined;
  if (!row) return undefined;
  return {
    sessionId: row.sessionId,
    session: decryptSession(row.encryptedSession),
    phone: row.phone,
    displayName: row.displayName,
  };
}

export function issueToken(sessionId: string): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + config.tokenTtlMs;
  db.prepare("INSERT INTO access_tokens (token_hash, session_id, expires_at) VALUES (?, ?, ?)").run(
    hashToken(token),
    sessionId,
    expiresAt,
  );
  return { token, expiresAt };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function resolveToken(token: string, allowExpired = false): AuthToken | undefined {
  const row = db.prepare("SELECT token_hash, session_id, expires_at FROM access_tokens WHERE token_hash = ?")
    .get(hashToken(token)) as { token_hash: string; session_id: string; expires_at: number } | undefined;
  if (!row) return undefined;
  const actualHash = Buffer.from(row.token_hash, "hex");
  const expectedHash = Buffer.from(hashToken(token), "hex");
  if (actualHash.length !== expectedHash.length || !timingSafeEqual(actualHash, expectedHash)) return undefined;
  if (!allowExpired && row.expires_at <= Date.now()) return undefined;
  return { sessionId: row.session_id, expiresAt: row.expires_at };
}

export function rotateToken(oldToken: string, sessionId: string) {
  const remove = db.prepare("DELETE FROM access_tokens WHERE token_hash = ?");
  const insert = db.prepare("INSERT INTO access_tokens (token_hash, session_id, expires_at) VALUES (?, ?, ?)");
  db.exec("BEGIN IMMEDIATE");
  try {
    remove.run(hashToken(oldToken));
    const token = randomBytes(32).toString("base64url");
    const expiresAt = Date.now() + config.tokenTtlMs;
    insert.run(hashToken(token), sessionId, expiresAt);
    db.exec("COMMIT");
    return { token, expiresAt };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function deleteSession(sessionId: string) {
  db.prepare("DELETE FROM telegram_sessions WHERE session_id = ?").run(sessionId);
}

export function cleanupExpiredTokens() {
  db.prepare("DELETE FROM access_tokens WHERE expires_at <= ?").run(Date.now());
  db.prepare(
    "DELETE FROM telegram_sessions WHERE session_id NOT IN (SELECT session_id FROM access_tokens)",
  ).run();
}
