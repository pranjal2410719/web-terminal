"use client";

import { useEffect, useState } from "react";

// Native SHA-256 hash helper
async function sha256(str: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const DEFAULT_URL = "https://nwzkt-34-131-20-239.run.pinggy-free.link";

export default function RedirectorPage() {
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [targetUrl, setTargetUrl] = useState<string>(DEFAULT_URL);
  const [hasPasswordSet, setHasPasswordSet] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isEditingUrl, setIsEditingUrl] = useState<boolean>(false);
  const [editUrlInput, setEditUrlInput] = useState<string>(DEFAULT_URL);

  useEffect(() => {
    const envHash = process.env.NEXT_PUBLIC_MASTER_PASSWORD_HASH;
    const storedHash = localStorage.getItem("term_master_pwd_hash");
    const storedUrl = localStorage.getItem("term_redirect_url");

    if (storedUrl) {
      setTargetUrl(storedUrl);
      setEditUrlInput(storedUrl);
    } else {
      setTargetUrl(DEFAULT_URL);
      setEditUrlInput(DEFAULT_URL);
    }

    if (!envHash && !storedHash) {
      setHasPasswordSet(false);
    } else {
      setHasPasswordSet(true);
    }
  }, []);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    if (!passwordInput) return;
    const hash = await sha256(passwordInput);

    const envHash = process.env.NEXT_PUBLIC_MASTER_PASSWORD_HASH;
    const storedHash = localStorage.getItem("term_master_pwd_hash");

    if (!hasPasswordSet) {
      // First time set password
      localStorage.setItem("term_master_pwd_hash", hash);
      setHasPasswordSet(true);
      setStatusMessage("Password initialized. Redirecting...");
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 600);
      return;
    }

    const expectedHash = envHash || storedHash;
    if (hash === expectedHash) {
      setStatusMessage("Authenticated. Redirecting to VM...");
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 500);
    } else {
      setAuthError("Access Denied: incorrect master password.");
      setPasswordInput("");
    }
  };

  const handleSaveNewUrl = (e: React.FormEvent) => {
    e.preventDefault();
    let url = editUrlInput.trim();
    if (!url) return;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }
    localStorage.setItem("term_redirect_url", url);
    setTargetUrl(url);
    setIsEditingUrl(false);
  };

  return (
    <main
      style={{
        width: "100vw",
        height: "100vh",
        background: "#000000",
        color: "#00ff66",
        fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        padding: "24px",
      }}
    >
      <div style={{ maxWidth: "560px", width: "100%" }}>
        {/* Terminal Header */}
        <p style={{ fontSize: "16px", marginBottom: "6px" }}>
          tty1: OpenSSH Gateway [Secure Redirector]
        </p>
        <p style={{ color: "#777777", fontSize: "13px", marginBottom: "20px" }}>
          Target: <span style={{ color: "#29b8db" }}>{targetUrl}</span>
        </p>

        {statusMessage && (
          <p style={{ color: "#00ff66", marginBottom: "16px", fontWeight: "bold" }}>
            {statusMessage}
          </p>
        )}

        {authError && (
          <p style={{ color: "#ff4444", marginBottom: "16px" }}>
            {authError}
          </p>
        )}

        {!isEditingUrl ? (
          <form onSubmit={handlePasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "14px" }}>
              {hasPasswordSet ? "Enter Master Password: " : "Initialize Master Password: "}
            </label>
            <input
              type="password"
              autoFocus
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="••••••••••••"
              style={{
                background: "#0a0a0a",
                border: "1px solid #00ff66",
                color: "#00ff66",
                padding: "10px 14px",
                fontFamily: "inherit",
                fontSize: "16px",
                outline: "none",
              }}
            />

            <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
              <button
                type="submit"
                style={{
                  background: "#00ff66",
                  color: "#000000",
                  fontWeight: "bold",
                  border: "none",
                  padding: "10px 18px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                [ Unlock & Launch ]
              </button>

              <button
                type="button"
                onClick={() => setIsEditingUrl(true)}
                style={{
                  background: "transparent",
                  color: "#888888",
                  border: "1px solid #444",
                  padding: "10px 14px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                Edit URL
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSaveNewUrl} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "14px" }}>Update Target VM URL:</label>
            <input
              type="text"
              autoFocus
              value={editUrlInput}
              onChange={(e) => setEditUrlInput(e.target.value)}
              placeholder="https://..."
              style={{
                background: "#0a0a0a",
                border: "1px solid #00ff66",
                color: "#00ff66",
                padding: "10px 14px",
                fontFamily: "inherit",
                fontSize: "14px",
                outline: "none",
              }}
            />
            <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
              <button
                type="submit"
                style={{
                  background: "#00ff66",
                  color: "#000000",
                  fontWeight: "bold",
                  border: "none",
                  padding: "10px 18px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                Save URL
              </button>
              <button
                type="button"
                onClick={() => setIsEditingUrl(false)}
                style={{
                  background: "transparent",
                  color: "#888888",
                  border: "1px solid #444",
                  padding: "10px 14px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
