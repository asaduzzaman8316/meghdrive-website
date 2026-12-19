import { randomBytes, createHash } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import bigInt from "big-integer";
import { Api, TelegramClient, extensions, password, sessions } from "telegram";
import { config } from "./config.js";
import { cleanupExpiredTokens, createSession, deleteSession, getSession, issueToken, resolveToken, rotateToken, } from "./session-store.js";
const app = express();
const pendingLogins = new Map();
const activeClients = new Map();
const ttlTimer = setInterval(() => {
    const now = Date.now();
    for (const [challengeId, pending] of pendingLogins) {
        if (pending.expiresAt <= now) {
            pendingLogins.delete(challengeId);
            void pending.client.disconnect();
        }
    }
    for (const [sessionId, session] of activeClients) {
        if (session.lastActivityAt < now - 60 * 60_000) {
            activeClients.delete(sessionId);
            void session.client.disconnect();
        }
    }
    cleanupExpiredTokens();
}, 60_000);
ttlTimer.unref();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({
    origin: config.webOrigin,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "Range"],
    exposedHeaders: ["Accept-Ranges", "Content-Disposition", "Content-Length", "Content-Range", "Content-Type"],
    maxAge: 600,
}));
app.use("/api", (_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Pragma", "no-cache");
    next();
});
app.use(express.json({ limit: "8kb", type: "application/json" }));
const loginIpLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => ipKeyGenerator(request.ip ?? "127.0.0.1"),
    message: { error: "Too many sign-in requests from this network. Wait 15 minutes before trying again." },
});
const loginPhoneLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => phoneDigest(request.body?.phoneNumber),
    message: { error: "Too many sign-in requests for this phone number. Wait 15 minutes before trying again." },
});
const challengeIpLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => ipKeyGenerator(request.ip ?? "127.0.0.1"),
    message: { error: "Too many sign-in attempts from this network. Wait 15 minutes before trying again." },
});
const challengePhoneLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => {
        const challenge = pendingLogins.get(String(request.body?.challengeId ?? ""));
        return challenge ? phoneDigest(challenge.phoneNumber) : `unknown:${ipKeyGenerator(request.ip ?? "127.0.0.1")}`;
    },
    message: { error: "Too many sign-in attempts for this phone number. Wait 15 minutes before trying again." },
});
function phoneDigest(phoneNumber) {
    return createHash("sha256").update(typeof phoneNumber === "string" ? phoneNumber.replace(/\D/g, "") : "").digest("hex");
}
function sendError(response, status, error) {
    response.status(status).json({ error });
}
function statusCodeFromError(error, fallback = 502) {
    return error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : fallback;
}
function safeTelegramError(error) {
    const message = error && typeof error === "object" && "errorMessage" in error
        ? String(error.errorMessage)
        : error instanceof Error ? error.message : "";
    if (message.includes("PHONE_NUMBER_INVALID"))
        return { status: 400, message: "Enter a valid phone number with country code." };
    if (message.includes("PHONE_NUMBER_BANNED"))
        return { status: 403, message: "Telegram does not allow sign-in for this number." };
    if (message.includes("PHONE_CODE_INVALID"))
        return { status: 400, message: "That verification code is incorrect. Try again." };
    if (message.includes("PHONE_CODE_EXPIRED") || message.includes("PHONE_CODE_HASH_EMPTY")) {
        return { status: 410, message: "That verification code expired. Start sign-in again." };
    }
    if (message.includes("PASSWORD_HASH_INVALID"))
        return { status: 400, message: "The two-step verification password is incorrect." };
    if (message.includes("SESSION_PASSWORD_NEEDED"))
        return { status: 202, message: "two_factor_required" };
    if (/FLOOD|RATE|TOO_MANY/i.test(message))
        return { status: 429, message: "Telegram temporarily limited sign-in. Wait before trying again." };
    return { status: 502, message: "Telegram could not complete the request. Please retry." };
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function getBearerToken(request) {
    const authorization = request.get("authorization");
    if (!authorization?.startsWith("Bearer "))
        return undefined;
    return authorization.slice(7).trim() || undefined;
}
function requireAuth(request, response, next) {
    const token = getBearerToken(request);
    const auth = token ? resolveToken(token) : undefined;
    if (!token || !auth)
        return sendError(response, 401, "Session expired. Sign in again.");
    response.locals.auth = { token, ...auth };
    next();
}
async function newTelegramClient(session = "") {
    extensions.Logger.setLevel("none");
    const client = new TelegramClient(new sessions.StringSession(session), config.apiId, config.apiHash, {
        connectionRetries: 2,
        requestRetries: 2,
        floodSleepThreshold: 0,
    });
    await client.connect();
    return client;
}
async function finishLogin(pending, response) {
    const user = await pending.client.getMe();
    if (user instanceof Api.UserEmpty)
        throw new Error("Telegram did not return a signed-in user.");
    const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username || "Telegram account";
    const phone = pending.phoneNumber.replace(/\D/g, "");
    const maskedPhone = phone.length >= 4 ? `•••• ${phone.slice(-4)}` : "Connected account";
    const sessionId = createSession(pending.client.session.save(), maskedPhone, displayName);
    const access = issueToken(sessionId);
    activeClients.set(sessionId, { client: pending.client, chats: new Map(), lastCatalogAt: 0, lastActivityAt: Date.now() });
    response.json({ accessToken: access.token, expiresAt: access.expiresAt, account: { displayName, phone: maskedPhone } });
}
async function getBrokerClient(sessionId) {
    const cached = activeClients.get(sessionId);
    if (cached) {
        cached.lastActivityAt = Date.now();
        return cached;
    }
    const stored = getSession(sessionId);
    if (!stored)
        throw new Error("Session no longer exists.");
    const client = await newTelegramClient(stored.session);
    if (!(await client.checkAuthorization())) {
        await client.disconnect();
        deleteSession(sessionId);
        const error = new Error("Telegram authorization expired.");
        Object.assign(error, { statusCode: 401 });
        throw error;
    }
    const brokerClient = { client, chats: new Map(), lastCatalogAt: 0, lastActivityAt: Date.now() };
    activeClients.set(sessionId, brokerClient);
    return brokerClient;
}
async function refreshChatCatalog(broker) {
    const chats = new Map();
    for await (const dialog of broker.client.iterDialogs({ limit: 1000 })) {
        if (!dialog.id || !dialog.entity || (!dialog.isChannel && !dialog.isGroup))
            continue;
        const id = dialog.id.toString();
        chats.set(id, {
            entity: dialog.entity,
            title: dialog.title || dialog.name || "Untitled conversation",
            isChannel: dialog.isChannel,
            isGroup: dialog.isGroup,
        });
    }
    broker.chats = chats;
    broker.lastCatalogAt = Date.now();
}
async function authorizedChat(broker, chatId) {
    if (Date.now() - broker.lastCatalogAt > 5 * 60_000)
        await refreshChatCatalog(broker);
    const chat = broker.chats.get(chatId);
    if (!chat) {
        const error = new Error("Choose a Telegram channel or group from your account's discovered conversations.");
        Object.assign(error, { statusCode: 404 });
        throw error;
    }
    return chat;
}
function metadataForMessage(message) {
    const file = message.file;
    if (!file || !message.media)
        return undefined;
    const mediaType = message.photo ? "image" : message.video || message.gif ? "video" : message.audio || message.voice ? "audio" : "document";
    const bytes = typeof file.size === "number" ? file.size : file.size?.toJSNumber();
    return {
        id: message.id,
        name: file.name || `${mediaType}-${message.id}`,
        mimeType: file.mimeType || "application/octet-stream",
        kind: mediaType,
        size: Number.isSafeInteger(bytes) && bytes >= 0 ? bytes : null,
        date: message.date * 1000,
        caption: message.message || "",
    };
}
function safeFileName(name) {
    return name.replace(/[\\/\r\n"]/g, "_").replace(/[^\x20-\x7E]/g, "_").slice(0, 180) || "telegram-file";
}
function previewableMime(mimeType) {
    return /^(image\/(jpeg|png|gif|webp|avif)|video\/(mp4|webm|ogg)|audio\/(mpeg|mp4|ogg|wav|webm)|application\/pdf)$/i.test(mimeType);
}
app.get("/health", (_request, response) => response.json({ ok: true }));
app.post("/api/auth/start", loginIpLimiter, loginPhoneLimiter, async (request, response) => {
    if (!isRecord(request.body) || typeof request.body.phoneNumber !== "string") {
        return sendError(response, 400, "A phone number with country code is required.");
    }
    const phoneNumber = request.body.phoneNumber.trim();
    if (!/^\+[1-9]\d{6,14}$/.test(phoneNumber))
        return sendError(response, 400, "Enter a phone number in international format.");
    let client;
    try {
        client = await newTelegramClient();
        const sentCode = await client.sendCode({ apiId: config.apiId, apiHash: config.apiHash }, phoneNumber);
        const challengeId = randomBytes(24).toString("base64url");
        pendingLogins.set(challengeId, {
            client,
            phoneNumber,
            phoneCodeHash: sentCode.phoneCodeHash,
            expiresAt: Date.now() + 5 * 60_000,
            ip: request.ip ?? "",
        });
        response.status(201).json({ challengeId, codeSentVia: sentCode.isCodeViaApp ? "telegram" : "sms", expiresInSeconds: 300 });
    }
    catch (error) {
        if (client)
            await client.disconnect();
        const safe = safeTelegramError(error);
        sendError(response, safe.status, safe.message === "two_factor_required" ? "Telegram sign-in could not be started." : safe.message);
    }
});
app.post("/api/auth/code", challengeIpLimiter, challengePhoneLimiter, async (request, response) => {
    if (!isRecord(request.body) || typeof request.body.challengeId !== "string" || typeof request.body.code !== "string") {
        return sendError(response, 400, "A sign-in challenge and verification code are required.");
    }
    const pending = pendingLogins.get(request.body.challengeId);
    if (!pending || pending.expiresAt <= Date.now() || pending.ip !== (request.ip ?? "")) {
        return sendError(response, 410, "That sign-in challenge expired. Start again.");
    }
    if (!/^\d{4,10}$/.test(request.body.code))
        return sendError(response, 400, "Enter the verification code from Telegram.");
    try {
        const authorization = await pending.client.invoke(new Api.auth.SignIn({
            phoneNumber: pending.phoneNumber,
            phoneCodeHash: pending.phoneCodeHash,
            phoneCode: request.body.code,
        }));
        if (authorization instanceof Api.auth.AuthorizationSignUpRequired) {
            pendingLogins.delete(request.body.challengeId);
            await pending.client.disconnect();
            return sendError(response, 403, "This Telegram account requires registration. Sign-up is not supported here.");
        }
        pendingLogins.delete(request.body.challengeId);
        try {
            await finishLogin(pending, response);
        }
        catch {
            await pending.client.disconnect();
            sendError(response, 502, "Telegram signed in, but the broker could not safely create a session. Please retry.");
        }
    }
    catch (error) {
        const safe = safeTelegramError(error);
        if (safe.message === "two_factor_required") {
            response.status(200).json({ requiresPassword: true });
        }
        else {
            if (safe.status === 410) {
                pendingLogins.delete(request.body.challengeId);
                await pending.client.disconnect();
            }
            sendError(response, safe.status, safe.message);
        }
    }
});
app.post("/api/auth/password", challengeIpLimiter, challengePhoneLimiter, async (request, response) => {
    if (!isRecord(request.body) || typeof request.body.challengeId !== "string" || typeof request.body.password !== "string") {
        return sendError(response, 400, "A sign-in challenge and two-step verification password are required.");
    }
    const pending = pendingLogins.get(request.body.challengeId);
    if (!pending || pending.expiresAt <= Date.now() || pending.ip !== (request.ip ?? "")) {
        return sendError(response, 410, "That sign-in challenge expired. Start again.");
    }
    if (request.body.password.length < 1 || request.body.password.length > 1024)
        return sendError(response, 400, "Enter your Telegram two-step verification password.");
    try {
        const passwordInfo = await pending.client.invoke(new Api.account.GetPassword());
        const check = await password.computeCheck(passwordInfo, request.body.password);
        await pending.client.invoke(new Api.auth.CheckPassword({ password: check }));
        pendingLogins.delete(request.body.challengeId);
        try {
            await finishLogin(pending, response);
        }
        catch {
            await pending.client.disconnect();
            sendError(response, 502, "Telegram signed in, but the broker could not safely create a session. Please retry.");
        }
    }
    catch (error) {
        const safe = safeTelegramError(error);
        if (safe.status === 410) {
            pendingLogins.delete(request.body.challengeId);
            await pending.client.disconnect();
        }
        sendError(response, safe.status, safe.message);
    }
});
app.post("/api/auth/refresh", async (request, response) => {
    const token = getBearerToken(request);
    const auth = token ? resolveToken(token) : undefined;
    if (!token || !auth)
        return sendError(response, 401, "Session expired. Sign in again.");
    const rotated = rotateToken(token, auth.sessionId);
    response.json({ accessToken: rotated.token, expiresAt: rotated.expiresAt });
});
app.get("/api/me", requireAuth, async (_request, response) => {
    const { sessionId } = response.locals.auth;
    const session = getSession(sessionId);
    if (!session)
        return sendError(response, 401, "Session expired. Sign in again.");
    response.json({ account: { displayName: session.displayName, phone: session.phone } });
});
app.post("/api/auth/logout", requireAuth, async (_request, response) => {
    const { sessionId } = response.locals.auth;
    const active = activeClients.get(sessionId);
    if (active) {
        activeClients.delete(sessionId);
        try {
            await active.client.disconnect();
        }
        catch {
            deleteSession(sessionId);
            return sendError(response, 502, "The broker session was deleted, but its Telegram connection did not shut down cleanly.");
        }
    }
    deleteSession(sessionId);
    response.status(204).end();
});
app.get("/api/dialogs", requireAuth, async (_request, response) => {
    const { sessionId } = response.locals.auth;
    try {
        const broker = await getBrokerClient(sessionId);
        await refreshChatCatalog(broker);
        response.json({
            dialogs: [...broker.chats.entries()].map(([id, chat]) => ({
                id,
                title: chat.title,
                type: chat.isChannel ? "channel" : "group",
            })),
        });
    }
    catch (error) {
        const status = statusCodeFromError(error);
        sendError(response, status, status === 401 ? "Telegram authorization expired. Sign in again." : "Could not load Telegram conversations. Refresh and retry.");
    }
});
app.get("/api/files", requireAuth, async (request, response) => {
    const { sessionId } = response.locals.auth;
    const query = request.query;
    const chatId = query.chatId;
    if (!chatId || chatId.length > 80)
        return sendError(response, 400, "Select a Telegram channel or group first.");
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 50));
    const offsetId = Math.max(0, Number(query.offsetId) || 0);
    if (!Number.isSafeInteger(offsetId))
        return sendError(response, 400, "Invalid page cursor.");
    try {
        const broker = await getBrokerClient(sessionId);
        const chat = await authorizedChat(broker, chatId);
        const search = query.search?.trim().slice(0, 128);
        const messages = [];
        let seenCount = 0;
        let lastSeenMessageId = null;
        for await (const message of broker.client.iterMessages(chat.entity, { limit, offsetId, search })) {
            if (!(message instanceof Api.Message))
                continue;
            seenCount += 1;
            lastSeenMessageId = message.id;
            const file = metadataForMessage(message);
            if (file)
                messages.push(file);
        }
        const nextOffsetId = seenCount === limit ? lastSeenMessageId : null;
        response.json({ files: messages, chat: { id: chatId, title: chat.title }, nextOffsetId });
    }
    catch (error) {
        const statusCode = statusCodeFromError(error);
        sendError(response, statusCode, statusCode === 404 ? "That Telegram conversation is not in your account's discovered list." : "Could not load cloud files. Refresh and retry.");
    }
});
app.get("/api/files/:messageId/content", requireAuth, async (request, response) => {
    const { sessionId } = response.locals.auth;
    const messageId = request.params.messageId;
    const chatId = request.query.chatId;
    if (typeof messageId !== "string" || !/^\d{1,15}$/.test(messageId) || typeof chatId !== "string" || chatId.length > 80) {
        return sendError(response, 400, "Invalid Telegram file reference.");
    }
    try {
        const broker = await getBrokerClient(sessionId);
        const chat = await authorizedChat(broker, chatId);
        const [message] = await broker.client.getMessages(chat.entity, { ids: Number(messageId) });
        if (!(message instanceof Api.Message) || !message.media)
            return sendError(response, 404, "This Telegram file is no longer available.");
        if (request.query.thumb === "1") {
            const thumbnail = await message.downloadMedia({ thumb: 0 });
            if (!Buffer.isBuffer(thumbnail))
                return sendError(response, 404, "A thumbnail is not available for this Telegram file.");
            response.setHeader("Content-Type", "image/jpeg");
            response.setHeader("Content-Length", String(thumbnail.length));
            response.setHeader("Cache-Control", "private, no-store");
            response.setHeader("X-Content-Type-Options", "nosniff");
            return response.end(thumbnail);
        }
        const metadata = metadataForMessage(message);
        if (!metadata || !metadata.size || !Number.isSafeInteger(metadata.size)) {
            return sendError(response, 416, "This Telegram file does not have a supported size for streaming.");
        }
        const mimeType = metadata.mimeType;
        const inline = previewableMime(mimeType);
        const disposition = request.query.download === "1" || !inline ? "attachment" : "inline";
        const filename = safeFileName(metadata.name);
        response.setHeader("Content-Type", mimeType);
        response.setHeader("Content-Disposition", `${disposition}; filename="${filename}"`);
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        response.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
        response.setHeader("Accept-Ranges", "bytes");
        response.setHeader("Cache-Control", "private, no-store");
        const range = request.get("range");
        let start = 0;
        let end = metadata.size - 1;
        let status = 200;
        if (range) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(range);
            if (!match) {
                response.setHeader("Content-Range", `bytes */${metadata.size}`);
                return response.status(416).end();
            }
            if (!match[1]) {
                const suffix = Number(match[2]);
                if (!suffix)
                    return response.status(416).end();
                start = Math.max(0, metadata.size - suffix);
            }
            else {
                start = Number(match[1]);
                if (match[2])
                    end = Math.min(metadata.size - 1, Number(match[2]));
            }
            if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= metadata.size) {
                response.setHeader("Content-Range", `bytes */${metadata.size}`);
                return response.status(416).end();
            }
            status = 206;
            response.setHeader("Content-Range", `bytes ${start}-${end}/${metadata.size}`);
        }
        response.status(status);
        response.setHeader("Content-Length", String(end - start + 1));
        const chunks = Math.ceil((end - start + 1) / (64 * 1024));
        const iterator = broker.client.iterDownload({
            file: message.media,
            requestSize: 64 * 1024,
            offset: bigInt(start),
            limit: chunks,
            fileSize: bigInt(metadata.size),
        });
        async function* exactRange() {
            let remaining = end - start + 1;
            for await (const chunk of iterator) {
                if (remaining <= 0)
                    break;
                const selected = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
                remaining -= selected.length;
                yield selected;
            }
            if (remaining > 0)
                throw new Error("Telegram ended this file stream early.");
        }
        const stream = Readable.from(exactRange());
        request.on("aborted", () => stream.destroy());
        await pipeline(stream, response);
    }
    catch (error) {
        if (!response.headersSent) {
            const status = statusCodeFromError(error);
            sendError(response, status, status === 401 ? "Telegram authorization expired. Sign in again." : "Could not stream this Telegram file.");
        }
        else
            response.destroy(error instanceof Error ? error : undefined);
    }
});
app.use((_request, response) => sendError(response, 404, "Endpoint not found."));
app.use((error, _request, response, _next) => {
    if (response.headersSent)
        return response.end();
    sendError(response, 400, "Invalid request.");
});
const server = app.listen(config.port, "0.0.0.0", () => {
    process.stdout.write(`MeghDrive Telegram broker listening on port ${config.port}\n`);
});
function shutdown() {
    clearInterval(ttlTimer);
    server.close(() => {
        for (const pending of pendingLogins.values())
            void pending.client.disconnect();
        for (const session of activeClients.values())
            void session.client.disconnect();
        process.exit(0);
    });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
