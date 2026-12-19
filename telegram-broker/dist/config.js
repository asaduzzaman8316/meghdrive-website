import "dotenv/config";
import { Buffer } from "node:buffer";
function required(name) {
    const value = process.env[name]?.trim();
    if (!value)
        throw new Error(`Missing required environment variable: ${name}`);
    return value;
}
const apiId = Number(required("TELEGRAM_API_ID"));
if (!Number.isSafeInteger(apiId) || apiId <= 0) {
    throw new Error("TELEGRAM_API_ID must be a positive integer.");
}
const encryptionKeyValue = required("SESSION_ENCRYPTION_KEY");
const encryptionKey = Buffer.from(encryptionKeyValue, "base64");
if (encryptionKey.length !== 32 || encryptionKey.toString("base64") !== encryptionKeyValue) {
    throw new Error("SESSION_ENCRYPTION_KEY must be base64 for exactly 32 random bytes.");
}
const webOriginValue = required("WEB_ORIGIN").replace(/\/+$/, "");
const parsedWebOrigin = new URL(webOriginValue);
if (parsedWebOrigin.origin !== webOriginValue || !["http:", "https:"].includes(parsedWebOrigin.protocol)) {
    throw new Error("WEB_ORIGIN must be an exact website origin without a path.");
}
const tokenTtlMinutes = Number(process.env.AUTH_TOKEN_TTL_MINUTES ?? "60");
if (!Number.isSafeInteger(tokenTtlMinutes) || tokenTtlMinutes < 5 || tokenTtlMinutes > 1440) {
    throw new Error("AUTH_TOKEN_TTL_MINUTES must be an integer from 5 to 1440.");
}
const port = Number(process.env.PORT ?? "8787");
if (!Number.isSafeInteger(port) || port < 1 || port > 65535)
    throw new Error("PORT must be a valid TCP port.");
export const config = {
    apiId,
    apiHash: required("TELEGRAM_API_HASH"),
    encryptionKey,
    databasePath: required("SESSION_DB_PATH"),
    webOrigin: parsedWebOrigin.origin,
    tokenTtlMs: tokenTtlMinutes * 60_000,
    port,
};
