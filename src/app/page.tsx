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
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isEditingUrl, setIsEditingUrl] = useState<boolean>(false);
  const [newUrlInput, setNewUrlInput] = useState<string>("");

  useEffect(() => {
    const envHash = process.env.NEXT_PUBLIC_MASTER_PASSWORD_HASH;
    const storedHash = localStorage.getItem("term_master_pwd_hash");
    const storedUrl = localStorage.getItem("term_redirect_url");

    if (storedUrl) {
      setTargetUrl(storedUrl);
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
      // First time password setup
      localStorage.setItem("term_master_pwd_hash", hash);
      setHasPasswordSet(true);
      setStatusMessage("Password initialized. Redirecting...");
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 500);
      return;
    }

    const expectedHash = envHash || storedHash;
    if (hash === expectedHash) {
      setIsAuthenticated(true);
      setStatusMessage("Authenticated. Redirecting...");
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 400);
    } else {
      setAuthError("Login incorrect.");
      setPasswordInput("");
    }
  };

  const handleSaveNewUrl = (e: React.FormEvent) => {
    e.preventDefault();
    let url = newUrlInput.trim();
    if (!url) return;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }
    localStorage.setItem("term_redirect_url", url);
    setTargetUrl(url);
    setIsEditingUrl(false);
    setStatusMessage("Target updated. Redirecting...");
    setTimeout(() => {
      window.location.href = url;
    }, 400);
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
        {/* Completely zero info leakage - looks like standard Linux tty login */}
        <p style={{ fontSize: "14px", marginBottom: "4px" }}>Linux 6.6.0-cloud-amd64 (tty1)</p>
        <p style={{ color: "#666666", fontSize: "13px", marginBottom: "20px" }}>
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
          <form onSubmit={handlePasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <label style={{ fontSize: "14px" }}>
              {hasPasswordSet ? "Password: " : "Set Master Password: "}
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
                marginTop: "6px",
              }}
            >
              [ Authenticate ]
            </button>

            {/* Hidden config trigger only visible after entering password or authenticated */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setNewUrlInput(targetUrl);
                  setIsEditingUrl(true);
                }}
                style={{
                  background: "transparent",
                  color: "#666666",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  marginTop: "8px",
                  textAlign: "left",
                  textDecoration: "underline",
                }}
              >
                Change destination URL
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={handleSaveNewUrl} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <label style={{ fontSize: "14px" }}>New Target URL:</label>
            <input
              type="text"
              autoFocus
              value={newUrlInput}
              onChange={(e) => setNewUrlInput(e.target.value)}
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
                type="submit"
                style={{
                  background: "#00ff66",
                  color: "#000000",
                  fontWeight: "bold",
                  border: "none",
                  padding: "8px 16px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                Save & Redirect
              </button>
              <button
                type="button"
                onClick={() => setIsEditingUrl(false)}
                style={{
                  background: "transparent",
                  color: "#666",
                  border: "1px solid #333",
                  padding: "8px 14px",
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
