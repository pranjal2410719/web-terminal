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

export default function SecureGateway() {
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

  const verifyPassword = async (): Promise<boolean> => {
    setAuthError("");
    if (!passwordInput) {
      setAuthError("Password cannot be empty.");
      return false;
    }

    const hash = await sha256(passwordInput);
    const envHash = process.env.NEXT_PUBLIC_MASTER_PASSWORD_HASH;
    const storedHash = localStorage.getItem("term_master_pwd_hash");

    if (!hasPasswordSet) {
      localStorage.setItem("term_master_pwd_hash", hash);
      setHasPasswordSet(true);
      return true;
    }

    const expectedHash = envHash || storedHash;
    if (hash === expectedHash) {
      return true;
    } else {
      setAuthError("Login incorrect.");
      setPasswordInput("");
      return false;
    }
  };

  // Action 1: Authenticate and launch directly
  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyPassword();
    if (!ok) return;

    setStatusMessage("Access granted. Launching...");
    setTimeout(() => {
      window.location.href = targetUrl;
    }, 300);
  };

  // Action 2: Authenticate and open URL editor
  const handleOpenEdit = async () => {
    const ok = await verifyPassword();
    if (!ok) return;

    setEditUrlInput(targetUrl);
    setIsEditingUrl(true);
    setAuthError("");
  };

  // Save new URL directly into persistent storage
  const handleSaveNewUrl = (andLaunch: boolean) => {
    let cleanUrl = editUrlInput.trim();
    if (!cleanUrl) return;

    if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
      cleanUrl = "https://" + cleanUrl;
    }

    // Persist permanently in browser storage
    localStorage.setItem("term_redirect_url", cleanUrl);
    setTargetUrl(cleanUrl);
    setEditUrlInput(cleanUrl);

    if (andLaunch) {
      setStatusMessage("URL saved. Launching...");
      setTimeout(() => {
        window.location.href = cleanUrl;
      }, 300);
    } else {
      setIsEditingUrl(false);
      setStatusMessage("URL saved successfully.");
      setTimeout(() => setStatusMessage(""), 2500);
    }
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
      <div style={{ maxWidth: "480px", width: "100%" }}>
        <p style={{ fontSize: "14px", marginBottom: "4px" }}>Linux 6.6.0-cloud-amd64 (tty1)</p>
        <p style={{ color: "#666666", fontSize: "13px", marginBottom: "22px" }}>
          {hasPasswordSet ? "Gateway Access Control" : "First Time Setup"}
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
          <form onSubmit={handleLaunch} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "14px" }}>
              {hasPasswordSet ? "Password: " : "Create Master Password: "}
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

            <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
              <button
                type="submit"
                style={{
                  flex: 1,
                  background: "#00ff66",
                  color: "#000000",
                  fontWeight: "bold",
                  border: "none",
                  padding: "10px 16px",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                [ ↵ Launch Terminal ]
              </button>

              <button
                type="button"
                onClick={handleOpenEdit}
                style={{
                  background: "transparent",
                  color: "#888888",
                  border: "1px solid #444444",
                  padding: "10px 16px",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                [ Edit URL ]
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "14px" }}>Direct Target URL:</label>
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

            <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => handleSaveNewUrl(true)}
                style={{
                  background: "#00ff66",
                  color: "#000000",
                  fontWeight: "bold",
                  border: "none",
                  padding: "10px 16px",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                [ Save & Launch ]
              </button>

              <button
                type="button"
                onClick={() => handleSaveNewUrl(false)}
                style={{
                  background: "transparent",
                  color: "#00ff66",
                  border: "1px solid #00ff66",
                  padding: "10px 16px",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                [ Save Only ]
              </button>

              <button
                type="button"
                onClick={() => setIsEditingUrl(false)}
                style={{
                  background: "transparent",
                  color: "#666",
                  border: "1px solid #333",
                  padding: "10px 14px",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
