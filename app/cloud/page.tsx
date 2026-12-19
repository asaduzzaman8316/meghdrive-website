"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CloudScene from "@/components/CloudScene";
import FlaticonIcon, { type FlaticonName } from "@/components/FlaticonIcon";

type Dialog = { id: string; title: string; type: "channel" | "group" };
type CloudFile = {
  id: number;
  name: string;
  mimeType: string;
  kind: "image" | "video" | "audio" | "document";
  size: number | null;
  date: number;
  caption: string;
};
type Account = { displayName: string; phone: string };
type SortMode = "newest" | "oldest" | "name" | "size" | "type";
type LoginStep = "phone" | "code" | "password";
type DialogFilter = "all" | "channel" | "group";

const brokerUrl = (process.env.NEXT_PUBLIC_TELEGRAM_BROKER_URL ?? "").replace(/\/+$/, "");
const collections: { label: string; icon: FlaticonName; filter: DialogFilter }[] = [
  { label: "All conversations", icon: "cloud", filter: "all" },
  { label: "Channels", icon: "cloud-check", filter: "channel" },
  { label: "Groups", icon: "users", filter: "group" },
];

async function brokerRequest<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  if (!brokerUrl) throw new Error("Set NEXT_PUBLIC_TELEGRAM_BROKER_URL in .env.local, then restart the website.");
  let response: Response;
  try {
    response = await fetch(`${brokerUrl}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new Error("Could not reach the Telegram broker. Check the broker URL and connection.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error || `Broker request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function contentUrl(chatId: string, messageId: number, thumb = false, download = false) {
  const params = new URLSearchParams({ chatId });
  if (thumb) params.set("thumb", "1");
  if (download) params.set("download", "1");
  return `${brokerUrl}/api/files/${messageId}/content?${params}`;
}

function formatSize(bytes: number | null) {
  if (bytes === null) return "Size unavailable";
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
}

function blobFromChunks(chunks: Uint8Array[], mimeType: string) {
  const content = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.byteLength, 0));
  let offset = 0;
  for (const chunk of chunks) {
    content.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Blob([content.buffer], { type: mimeType });
}

function fileKindLabel(file: CloudFile) {
  if (file.kind === "document") return file.mimeType === "application/pdf" ? "PDF document" : "Document";
  return { image: "Image", video: "Video", audio: "Audio" }[file.kind];
}

function fileIcon(file: CloudFile): FlaticonName {
  if (file.kind === "image") return "file-image";
  if (file.kind === "video") return "video-camera";
  if (file.kind === "audio") return "file-audio";
  if (file.mimeType === "application/pdf") return "file-pdf";
  return "file";
}

function FileThumbnail({ file, chatId, token }: { file: CloudFile; chatId: string; token: string }) {
  const [thumbnail, setThumbnail] = useState("");

  useEffect(() => {
    if (file.kind !== "image" && file.kind !== "video") return;
    const controller = new AbortController();
    let objectUrl = "";
    fetch(contentUrl(chatId, file.id, true), {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.blob() : null)
      .then((blob) => {
        if (!blob || controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setThumbnail(objectUrl);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [chatId, file.id, file.kind, token]);

  return (
    <span className={`cloud-media-thumb cloud-live-thumb kind-${file.kind}`}>
      {thumbnail ? <img src={thumbnail} alt="" /> : <FlaticonIcon name={fileIcon(file)} />}
      {file.kind === "video" && <span className="cloud-video-play"><FlaticonIcon name="play" /></span>}
    </span>
  );
}

function MediaPreview({
  file,
  chatId,
  token,
  onProgress,
  onExpired,
}: {
  file: CloudFile;
  chatId: string;
  token: string;
  onProgress: (progress: number | null) => void;
  onExpired: () => void;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const canPreview = file.kind !== "document" || file.mimeType === "application/pdf";

  useEffect(() => {
    if (!canPreview) return;
    const controller = new AbortController();
    let objectUrl = "";
    async function load() {
      try {
        const response = await fetch(contentUrl(chatId, file.id), {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null) as { error?: string } | null;
          if (response.status === 401) onExpired();
          throw new Error(body?.error || "Could not load this file.");
        }
        const total = Number(response.headers.get("content-length")) || file.size || 0;
        const reader = response.body?.getReader();
        if (!reader) throw new Error("This browser cannot stream the preview.");
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          onProgress(total ? Math.min(100, Math.round((received / total) * 100)) : null);
        }
        const blob = blobFromChunks(chunks, response.headers.get("content-type") || file.mimeType);
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        onProgress(100);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load this file.");
      }
    }
    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [canPreview, chatId, file.id, file.mimeType, file.size, onExpired, onProgress, token]);

  if (!canPreview) return <div className="cloud-preview-placeholder"><FlaticonIcon name={fileIcon(file)} /><b>No safe in-browser preview</b><small>Download the original file to open it.</small></div>;
  if (error) return <div className="cloud-preview-placeholder" role="alert"><FlaticonIcon name="info" /><b>Preview unavailable</b><small>{error}</small></div>;
  if (!url) return <div className="cloud-preview-placeholder"><span className="cloud-spinner" /><b>Loading from Telegram…</b></div>;
  if (file.kind === "image") return <img className="cloud-preview-image" src={url} alt={file.name} />;
  if (file.kind === "video") return <video className="cloud-preview-video" src={url} controls playsInline preload="metadata" />;
  if (file.kind === "audio") return <div className="cloud-preview-audio"><FlaticonIcon name="music" /><audio src={url} controls preload="metadata" /></div>;
  if (file.mimeType === "application/pdf") return <iframe className="cloud-preview-pdf" src={url} title={file.name} />;
  return <div className="cloud-preview-placeholder"><FlaticonIcon name={fileIcon(file)} /><b>No safe in-browser preview</b><small>Download the original file to open it.</small></div>;
}

export default function CloudPage() {
  const [token, setToken] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [account, setAccount] = useState<Account | null>(null);
  const [dialogs, setDialogs] = useState<Dialog[]>([]);
  const [dialogFilter, setDialogFilter] = useState<DialogFilter>("all");
  const [chatId, setChatId] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [files, setFiles] = useState<CloudFile[]>([]);
  const [nextOffsetId, setNextOffsetId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<"connect" | "preview" | null>(null);
  const [loginStep, setLoginStep] = useState<LoginStep>("phone");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [previewFile, setPreviewFile] = useState<CloudFile | null>(null);
  const [previewProgress, setPreviewProgress] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const phoneInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3500);
  }, []);

  const clearLogin = useCallback((message?: string) => {
    sessionStorage.removeItem("meghdrive.accessToken");
    sessionStorage.removeItem("meghdrive.tokenExpiresAt");
    sessionStorage.removeItem("meghdrive.account");
    setToken("");
    setExpiresAt(0);
    setAccount(null);
    setDialogs([]);
    setChatId("");
    setFiles([]);
    setSelected([]);
    setPhoneNumber("");
    setChallengeId("");
    setCode("");
    setPassword("");
    setModal(null);
    if (message) notify(message);
  }, [notify]);

  const expireSession = useCallback(() => {
    clearLogin("Telegram session expired. Connect again to continue.");
  }, [clearLogin]);

  const rememberLogin = useCallback((accessToken: string, expiry: number, profile: Account) => {
    sessionStorage.setItem("meghdrive.accessToken", accessToken);
    sessionStorage.setItem("meghdrive.tokenExpiresAt", String(expiry));
    sessionStorage.setItem("meghdrive.account", JSON.stringify(profile));
    setToken(accessToken);
    setExpiresAt(expiry);
    setAccount(profile);
    setModal(null);
    setChallengeId("");
    setCode("");
    setPassword("");
    setError("");
  }, []);

  const loadDialogs = useCallback(async (accessToken: string) => {
    setDialogLoading(true);
    try {
      const result = await brokerRequest<{ dialogs: Dialog[] }>("/api/dialogs", accessToken);
      setDialogs(result.dialogs);
      setError("");
    } catch (reason) {
      if (reason instanceof Error && reason.message.includes("Session expired")) clearLogin(reason.message);
      else setError(reason instanceof Error ? reason.message : "Could not load Telegram conversations.");
    } finally {
      setDialogLoading(false);
    }
  }, [clearLogin]);

  const fetchFiles = useCallback(async (accessToken: string, selectedChat: string, term: string, offset?: number) => {
    const params = new URLSearchParams({ chatId: selectedChat, limit: "50" });
    if (term.trim()) params.set("search", term.trim().slice(0, 128));
    if (offset) params.set("offsetId", String(offset));
    const result = await brokerRequest<{ files: CloudFile[]; nextOffsetId: number | null }>(`/api/files?${params}`, accessToken);
    return result;
  }, []);

  useEffect(() => {
    const savedToken = sessionStorage.getItem("meghdrive.accessToken");
    const savedExpiry = Number(sessionStorage.getItem("meghdrive.tokenExpiresAt") || 0);
    const savedAccount = sessionStorage.getItem("meghdrive.account");
    if (!savedToken || savedExpiry <= Date.now() || !savedAccount) {
      clearLogin();
      setReady(true);
      return;
    }
    try {
      const profile = JSON.parse(savedAccount) as Account;
      void brokerRequest<{ account: Account }>("/api/me", savedToken)
        .then((result) => {
          setAccount(result.account);
          setToken(savedToken);
          setExpiresAt(savedExpiry);
          sessionStorage.setItem("meghdrive.account", JSON.stringify(result.account));
        })
        .catch(() => clearLogin("Your Telegram session expired. Connect again to continue."))
        .finally(() => setReady(true));
      setAccount(profile);
    } catch {
      clearLogin();
      setReady(true);
    }
  }, [clearLogin]);

  useEffect(() => {
    if (token) void loadDialogs(token);
  }, [loadDialogs, token]);

  useEffect(() => {
    if (!token || !chatId) {
      setFiles([]);
      setNextOffsetId(null);
      setLoading(false);
      return;
    }
    let current = true;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFiles([]);
      setSelected([]);
      setError("");
      try {
        const params = new URLSearchParams({ chatId, limit: "50" });
        if (search.trim()) params.set("search", search.trim().slice(0, 128));
        const result = await brokerRequest<{ files: CloudFile[]; nextOffsetId: number | null }>(
          `/api/files?${params}`,
          token,
          { signal: controller.signal },
        );
        if (!current) return;
        setFiles(result.files);
        setNextOffsetId(result.nextOffsetId);
      } catch (reason) {
        if (!current || controller.signal.aborted) return;
        if (reason instanceof Error && reason.message.includes("Session expired")) clearLogin(reason.message);
        else setError(reason instanceof Error ? reason.message : "Could not load cloud files.");
      } finally {
        if (current) setLoading(false);
      }
    }, search.trim() ? 350 : 0);
    return () => {
      current = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [chatId, clearLogin, search, token]);

  useEffect(() => {
    if (!token || !expiresAt) return;
    const delay = Math.max(1000, expiresAt - Date.now() - 2 * 60_000);
    const timer = window.setTimeout(async () => {
      try {
        const result = await brokerRequest<{ accessToken: string; expiresAt: number }>("/api/auth/refresh", token, { method: "POST" });
        sessionStorage.setItem("meghdrive.accessToken", result.accessToken);
        sessionStorage.setItem("meghdrive.tokenExpiresAt", String(result.expiresAt));
        setToken(result.accessToken);
        setExpiresAt(result.expiresAt);
      } catch {
        clearLogin("Your Telegram session expired. Connect again to continue.");
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [clearLogin, expiresAt, token]);

  useEffect(() => {
    if (!modal) return;
    const target = loginStep === "phone" ? phoneInput.current : loginStep === "code" ? codeInput.current : null;
    target?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loginStep, modal]);

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
  }, []);

  const visibleDialogs = useMemo(() => {
    const term = chatSearch.trim().toLocaleLowerCase();
    return dialogs.filter((dialog) => (dialogFilter === "all" || dialog.type === dialogFilter)
      && (!term || dialog.title.toLocaleLowerCase().includes(term)));
  }, [chatSearch, dialogFilter, dialogs]);

  const visibleFiles = useMemo(() => files.slice().sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "oldest") return a.date - b.date;
    if (sort === "size") return (b.size ?? -1) - (a.size ?? -1);
    if (sort === "type") return a.kind.localeCompare(b.kind);
    return b.date - a.date;
  }), [files, sort]);
  const selectedChat = dialogs.find((dialog) => dialog.id === chatId);
  const pageTitle = selectedChat?.title ?? "Telegram Cloud";

  async function beginLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const result = await brokerRequest<{ challengeId: string; codeSentVia: string }>("/api/auth/start", undefined, {
        method: "POST",
        body: JSON.stringify({ phoneNumber: phoneNumber.trim() }),
      });
      setChallengeId(result.challengeId);
      setLoginStep("code");
      notify(result.codeSentVia === "telegram" ? "Telegram sent a sign-in code to an active session." : "Telegram sent a sign-in code.");
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : "Could not start Telegram sign-in.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function submitCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const result = await brokerRequest<{ requiresPassword?: boolean; accessToken?: string; expiresAt?: number; account?: Account }>(
        "/api/auth/code",
        undefined,
        { method: "POST", body: JSON.stringify({ challengeId, code: code.trim() }) },
      );
      setCode("");
      if (result.requiresPassword) {
        setLoginStep("password");
        return;
      }
      if (!result.accessToken || !result.expiresAt || !result.account) throw new Error("Broker returned an incomplete sign-in response.");
      rememberLogin(result.accessToken, result.expiresAt, result.account);
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : "Could not verify the code.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function submitPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const result = await brokerRequest<{ accessToken: string; expiresAt: number; account: Account }>(
        "/api/auth/password",
        undefined,
        { method: "POST", body: JSON.stringify({ challengeId, password }) },
      );
      rememberLogin(result.accessToken, result.expiresAt, result.account);
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : "Could not verify the two-step password.");
    } finally {
      setPassword("");
      setLoginBusy(false);
    }
  }

  function openConnect() {
    setLoginStep("phone");
    setLoginError("");
    setModal("connect");
  }

  async function logout() {
    const accessToken = token;
    try {
      await brokerRequest("/api/auth/logout", accessToken, { method: "POST" });
      clearLogin("Telegram session removed from the broker.");
    } catch (reason) {
      clearLogin(`Signed out in this browser, but the broker did not confirm revocation: ${reason instanceof Error ? reason.message : "please retry logout."}`);
    }
  }

  async function loadMore() {
    if (!token || !chatId || nextOffsetId === null || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchFiles(token, chatId, search, nextOffsetId);
      setFiles((current) => [...current, ...page.files]);
      setNextOffsetId(page.nextOffsetId);
    } catch (reason) {
      if (reason instanceof Error && reason.message.includes("Session expired")) clearLogin(reason.message);
      else setError(reason instanceof Error ? reason.message : "Could not load more Telegram files.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function refreshCloud() {
    if (!token || !chatId) return;
    await loadDialogs(token);
    try {
      const result = await fetchFiles(token, chatId, search);
      setFiles(result.files);
      setNextOffsetId(result.nextOffsetId);
      setError("");
    } catch (reason) {
      if (reason instanceof Error && reason.message.includes("Session expired")) clearLogin(reason.message);
      else setError(reason instanceof Error ? reason.message : "Could not refresh Telegram files.");
    }
  }

  function toggleSelected(id: number) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function downloadFiles(items: CloudFile[]) {
    if (!token || !chatId || items.length === 0 || downloading) return;
    setDownloading(true);
    setDownloadProgress(0);
    setError("");
    try {
      for (const [index, file] of items.entries()) {
        const response = await fetch(contentUrl(chatId, file.id, false, true), { headers: { Authorization: `Bearer ${token}` } });
        if (response.status === 401) clearLogin("Telegram session expired. Connect again to continue.");
        if (!response.ok) throw new Error(`Could not download ${file.name}.`);
        const total = Number(response.headers.get("content-length")) || file.size || 0;
        const reader = response.body?.getReader();
        if (!reader) throw new Error(`This browser cannot stream ${file.name}.`);
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          const currentProgress = total ? (received / total) * 100 : 0;
          setDownloadProgress(Math.min(99, Math.floor(((index + currentProgress / 100) / items.length) * 100)));
        }
        const blob = blobFromChunks(chunks, response.headers.get("content-type") || file.mimeType);
        const anchor = document.createElement("a");
        const url = URL.createObjectURL(blob);
        anchor.href = url;
        anchor.download = file.name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
      setDownloadProgress(100);
      notify(`Downloaded ${items.length} file${items.length === 1 ? "" : "s"}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "A download failed.");
    } finally {
      setDownloading(false);
      setDownloadProgress(null);
    }
  }

  function openPreview(file: CloudFile) {
    setPreviewFile(file);
    setPreviewProgress(null);
    setModal("preview");
  }

  const toggleAll = () => {
    setSelected(selected.length === visibleFiles.length ? [] : visibleFiles.map((file) => file.id));
  };

  return (
    <main className="cloud-app">
      <header className="cloud-topbar">
        <a className="cloud-brand" href="/" aria-label="MeghDrive home">
          <span className="cloud-brand-mark">m</span>
          <span>Megh<span>Drive</span></span>
          <span className="cloud-brand-divider" />
          <span className="cloud-brand-product">Cloud</span>
        </a>
        <div className="cloud-topbar-right">
          <span className={`cloud-readonly-tag ${token ? "is-connected" : ""}`}><i /> {token ? "Read-only connection" : "Secure Telegram access"}</span>
          {token && account ? (
            <div className="cloud-account">
              <span className="cloud-avatar"><FlaticonIcon name="user" /></span>
              <span className="cloud-account-label"><b>{account.displayName}</b><small>{account.phone}</small></span>
              <button className="cloud-account-logout" onClick={() => void logout()}>Sign out</button>
            </div>
          ) : (
            <button className="cloud-connect-button" onClick={openConnect} disabled={!ready}>
              <FlaticonIcon name="lock" /> Connect Telegram
            </button>
          )}
        </div>
      </header>

      <div className="cloud-layout">
        <aside className="cloud-sidebar">
          <div className="cloud-nav-label">CLOUD BROWSER</div>
          <nav className="cloud-nav" aria-label="Telegram conversations">
            {collections.map((item, index) => (
              <button key={item.label} type="button" aria-pressed={dialogFilter === item.filter} className={`cloud-nav-item ${dialogFilter === item.filter ? "is-active" : ""} ${index === 1 ? "nav-divider" : ""}`} onClick={() => setDialogFilter(item.filter)}>
                <span className="cloud-nav-icon"><FlaticonIcon name={item.icon} /></span><span>{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="cloud-folder-heading"><span>YOUR CONVERSATIONS</span></div>
          <label className="cloud-search cloud-chat-search">
            <FlaticonIcon name="search" />
            <input value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} placeholder="Find a channel or group" aria-label="Search conversations" />
          </label>
          <div className="cloud-folder-list cloud-dialog-list" aria-label="Discovered Telegram channels and groups">
            {!token && <p className="cloud-sidebar-hint">Connect Telegram to discover conversations available to your account.</p>}
            {token && dialogLoading && <p className="cloud-sidebar-hint"><span className="cloud-spinner small" /> Discovering conversations…</p>}
            {token && !dialogLoading && visibleDialogs.length === 0 && <p className="cloud-sidebar-hint">{dialogs.length ? "No conversations match that search." : "No channels or groups were found in this Telegram account."}</p>}
            {visibleDialogs.map((dialog) => (
              <button
                key={dialog.id}
                className={`cloud-folder-item cloud-dialog-item ${chatId === dialog.id ? "is-active" : ""}`}
                title={dialog.title}
                onClick={() => { setChatId(dialog.id); setSelected([]); }}
              >
                <span className="cloud-folder-dot"><FlaticonIcon name={dialog.type === "channel" ? "cloud" : "users"} /></span>
                <span>{dialog.title}</span>
                <small>{dialog.type}</small>
              </button>
            ))}
          </div>
          <div className="cloud-sidebar-bottom">
            <div className="cloud-storage-row"><span>Access mode</span><span>Read-only</span></div>
            <p>Files are read directly from Telegram. No file content is stored by this broker.</p>
            <span className="cloud-privacy-note"><FlaticonIcon name="lock" /> Session encrypted on server</span>
          </div>
        </aside>

        <section className="cloud-main">
          <div className="cloud-content">
            <div className="cloud-breadcrumb"><a href="/">MeghDrive</a><span>/</span><b>{selectedChat ? selectedChat.type : "Telegram Cloud"}</b></div>
            <div className="cloud-heading-row">
              <div>
                <div className="cloud-heading-title"><h1>{pageTitle}</h1><span className="cloud-readonly-tag small-tag">READ ONLY</span></div>
                <p>{selectedChat ? "Telegram messages with files, listed directly from the selected conversation." : "Connect your Telegram account and choose a discovered channel or group to browse its files."}</p>
              </div>
              <CloudScene />
              <div className="cloud-heading-actions">
                <button className="cloud-button cloud-button-secondary" disabled={!token || !chatId || loading} onClick={() => void refreshCloud()}><FlaticonIcon name="refresh" /> Refresh</button>
                <button className="cloud-button cloud-button-primary" disabled={!token} onClick={token ? () => void logout() : openConnect}><FlaticonIcon name={token ? "sign-out-alt" : "lock"} /> {token ? "Disconnect" : "Connect"}</button>
              </div>
            </div>

            <div className="cloud-demo-notice cloud-live-notice">
              <FlaticonIcon name="info" className="cloud-notice-icon" />
              <p><b>Live Telegram data · read only.</b> Only conversations visible to this signed-in account are listed. Folder parsing and all cloud mutations stay disabled until MeghDrive’s Android storage schema is provided.</p>
              {!token && <button onClick={openConnect}>Connect account <FlaticonIcon name="arrow-right" /></button>}
            </div>

            {!brokerUrl && <div role="alert" className="cloud-error-notice"><FlaticonIcon name="info" /><p>Broker URL is not configured. Copy the root <code>.env.example</code> to <code>.env.local</code>, set <code>NEXT_PUBLIC_TELEGRAM_BROKER_URL</code>, and restart Next.js.</p></div>}
            {error && <div role="alert" className="cloud-error-notice"><FlaticonIcon name="info" /><p>{error}</p><button onClick={() => setError("")} aria-label="Dismiss error"><FlaticonIcon name="cross" /></button></div>}

            <div className="cloud-toolbar">
              <label className="cloud-search">
                <FlaticonIcon name="search" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Telegram file names and captions" aria-label="Search Telegram files" disabled={!token || !chatId} />
                {search && <button onClick={() => setSearch("")} aria-label="Clear search"><FlaticonIcon name="cross" /></button>}
              </label>
              <div className="cloud-toolbar-right">
                <label className="cloud-sort"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} aria-label="Sort Telegram files"><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">Name</option><option value="size">Size</option><option value="type">Type</option></select></label>
                <span className="cloud-readonly-tag small-tag"><FlaticonIcon name="lock" /> No mutations</span>
              </div>
            </div>

            {downloading && <div className="cloud-download-progress" role="status"><span>Streaming download</span><progress max="100" value={downloadProgress ?? 0} /><b>{downloadProgress ?? 0}%</b></div>}

            {selected.length > 0 && (
              <div className="cloud-selection-bar">
                <button className="cloud-selection-check checked" aria-label="Clear selection" onClick={() => setSelected([])}><FlaticonIcon name="check" /></button>
                <b>{selected.length} selected</b><span className="cloud-selection-spacer" />
                <button disabled={downloading} onClick={() => void downloadFiles(visibleFiles.filter((file) => selected.includes(file.id)))}><FlaticonIcon name="download" /> {downloading ? "Downloading…" : "Download"}</button>
              </div>
            )}

            <div className="cloud-table-wrap">
              <table className="cloud-table">
                <thead><tr>
                  <th className="cloud-check-cell"><button className={`cloud-selection-check ${visibleFiles.length > 0 && selected.length === visibleFiles.length ? "checked" : ""}`} aria-label="Select all files" onClick={toggleAll} disabled={!visibleFiles.length}>{visibleFiles.length > 0 && selected.length === visibleFiles.length && <FlaticonIcon name="check" />}</button></th>
                  <th>Name</th><th>Telegram message</th><th>File size</th><th>Date sent</th><th className="cloud-actions-heading">Actions</th>
                </tr></thead>
                <tbody>
                  {visibleFiles.map((file) => (
                    <tr key={file.id} className={selected.includes(file.id) ? "row-selected" : ""}>
                      <td className="cloud-check-cell"><button className={`cloud-selection-check ${selected.includes(file.id) ? "checked" : ""}`} aria-label={`Select ${file.name}`} onClick={() => toggleSelected(file.id)}>{selected.includes(file.id) && <FlaticonIcon name="check" />}</button></td>
                      <td><button className="cloud-file-name" onClick={() => openPreview(file)}><FileThumbnail file={file} chatId={chatId} token={token} /><span><b>{file.name}</b><small>{fileKindLabel(file)}{file.caption ? ` · ${file.caption.slice(0, 45)}` : ""}</small></span></button></td>
                      <td><span className="cloud-file-folder"><i />Message {file.id}</span></td>
                      <td className="cloud-file-size">{formatSize(file.size)}</td>
                      <td className="cloud-file-date">{formatDate(file.date)}</td>
                      <td><div className="cloud-row-actions">
                        <button title="Preview" aria-label={`Preview ${file.name}`} onClick={() => openPreview(file)}><FlaticonIcon name="eye" /></button>
                        <button title="Download" aria-label={`Download ${file.name}`} disabled={downloading} onClick={() => void downloadFiles([file])}><FlaticonIcon name="download" /></button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {loading && <div className="cloud-empty"><span className="cloud-spinner" /><b>Loading from Telegram…</b><p>Fetching recent files from the selected conversation.</p></div>}
              {!loading && !token && <div className="cloud-empty"><FlaticonIcon name="lock" /><b>Connect your Telegram account</b><p>Sign-in happens through your private Railway broker. The website never receives Telegram API credentials.</p><button className="cloud-button cloud-button-primary" onClick={openConnect}>Connect Telegram</button></div>}
              {!loading && token && !chatId && <div className="cloud-empty"><FlaticonIcon name="cloud" /><b>Choose a Telegram conversation</b><p>Select one of the channels or groups discovered from your signed-in account.</p></div>}
              {!loading && token && chatId && !visibleFiles.length && <div className="cloud-empty"><FlaticonIcon name={search ? "search" : "file"} /><b>{search ? "No files match your search" : "No files in this conversation"}</b><p>{search ? "Try another filename or caption." : "Only Telegram messages with media files appear here."}</p></div>}
            </div>

            {token && chatId && <div className="cloud-table-footer"><span>Showing <b>{visibleFiles.length}</b> {visibleFiles.length === 1 ? "file" : "files"} from this conversation</span><span><i /> Read directly from Telegram</span></div>}
            {token && chatId && nextOffsetId !== null && !loading && <div className="cloud-load-more"><button className="cloud-button cloud-button-secondary" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? <><span className="cloud-spinner tiny" /> Loading…</> : "Load older files"}</button></div>}

            <footer className="cloud-footer"><span>MeghDrive Cloud · Telegram-backed read-only browser</span><div><a href="https://www.flaticon.com/uicons" target="_blank" rel="noreferrer">Icons by Flaticon</a><a href="/">Back to MeghDrive website <FlaticonIcon name="arrow-up-right" /></a></div></footer>
          </div>
        </section>
      </div>

      {modal && <div className="cloud-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section className={`cloud-modal ${modal === "preview" ? "cloud-preview-modal" : ""}`} role="dialog" aria-modal="true" aria-labelledby="cloud-modal-title">
          <button className="cloud-modal-close" onClick={() => setModal(null)} aria-label="Close dialog"><FlaticonIcon name="cross" /></button>
          {modal === "connect" && <>
            <span className="cloud-modal-icon cloud-modal-lock"><FlaticonIcon name="lock" /></span>
            <h2 id="cloud-modal-title">{loginStep === "phone" ? "Connect Telegram" : loginStep === "code" ? "Enter the Telegram code" : "Two-step verification"}</h2>
            <p>{loginStep === "phone"
              ? "Your Telegram API credentials and authorization stay on the Railway broker. Enter your phone number to receive a sign-in code."
              : loginStep === "code"
                ? `Enter the verification code Telegram sent to ${phoneNumber}.`
                : "Telegram requires the two-step verification password for this account."}</p>
            {loginStep === "phone" && <form onSubmit={beginLogin}>
              <label className="cloud-modal-label" htmlFor="telegram-phone">Phone number with country code</label>
              <input ref={phoneInput} id="telegram-phone" className="cloud-modal-input" type="tel" autoComplete="tel" inputMode="tel" required maxLength={16} value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="+8801XXXXXXXXX" />
              <div className="cloud-login-security"><FlaticonIcon name="lock" /> Never enter your Telegram code or password outside this trusted sign-in dialog.</div>
              {loginError && <p className="cloud-login-error" role="alert">{loginError}</p>}
              <div className="cloud-modal-actions"><button type="button" className="cloud-button cloud-button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="cloud-button cloud-button-primary" disabled={loginBusy}>{loginBusy ? "Sending code…" : "Send code"}</button></div>
            </form>}
            {loginStep === "code" && <form onSubmit={submitCode}>
              <label className="cloud-modal-label" htmlFor="telegram-code">Verification code</label>
              <input ref={codeInput} id="telegram-code" className="cloud-modal-input" type="text" autoComplete="one-time-code" inputMode="numeric" required maxLength={10} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="12345" />
              {loginError && <p className="cloud-login-error" role="alert">{loginError}</p>}
              <div className="cloud-modal-actions"><button type="button" className="cloud-button cloud-button-secondary" onClick={() => { setLoginStep("phone"); setLoginError(""); }}>Change number</button><button className="cloud-button cloud-button-primary" disabled={loginBusy}>{loginBusy ? "Verifying…" : "Verify code"}</button></div>
            </form>}
            {loginStep === "password" && <form onSubmit={submitPassword}>
              <label className="cloud-modal-label" htmlFor="telegram-password">Two-step verification password</label>
              <input id="telegram-password" className="cloud-modal-input" type="password" autoComplete="current-password" required maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} />
              {loginError && <p className="cloud-login-error" role="alert">{loginError}</p>}
              <div className="cloud-modal-actions"><button type="button" className="cloud-button cloud-button-secondary" onClick={() => { setLoginStep("code"); setLoginError(""); }}>Back</button><button className="cloud-button cloud-button-primary" disabled={loginBusy}>{loginBusy ? "Verifying…" : "Connect account"}</button></div>
            </form>}
            <div className="cloud-connection-checklist"><b>Read-only access only</b><span><FlaticonIcon name="check" /> Session encrypted with AES-256-GCM on the broker</span><span><FlaticonIcon name="check" /> Sign out revokes and deletes the broker session</span><span><FlaticonIcon name="check" /> Uploads and cloud mutations are disabled</span></div>
          </>}
          {modal === "preview" && previewFile && chatId && token && <>
            <span className={`cloud-modal-icon cloud-modal-media-icon kind-${previewFile.kind}`}><FlaticonIcon name={fileIcon(previewFile)} /></span>
            <h2 id="cloud-modal-title">{previewFile.name}</h2>
            <p>{fileKindLabel(previewFile)} · {formatSize(previewFile.size)} · Telegram message {previewFile.id}</p>
            {previewProgress !== null && previewProgress < 100 && <div className="cloud-preview-progress" aria-live="polite">Streaming preview… {previewProgress}%</div>}
            <MediaPreview key={`${chatId}-${previewFile.id}`} file={previewFile} chatId={chatId} token={token} onProgress={setPreviewProgress} onExpired={expireSession} />
            <div className="cloud-modal-actions"><button className="cloud-button cloud-button-secondary" onClick={() => setModal(null)}>Close</button><button className="cloud-button cloud-button-primary" disabled={downloading} onClick={() => void downloadFiles([previewFile])}><FlaticonIcon name="download" /> {downloading ? "Downloading…" : "Download"}</button></div>
          </>}
        </section>
      </div>}

      {toast && <div role="status" className="cloud-toast">{toast}</div>}
    </main>
  );
}
