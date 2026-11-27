"use client";

import { useEffect, useRef, useState } from "react";

// Cryptographic SHA-256 helper using browser SubtleCrypto
async function sha256(str: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function TerminalPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [hasPasswordSet, setHasPasswordSet] = useState<boolean>(true);
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [vmHost, setVmHost] = useState<string>("");
  const [inputHost, setInputHost] = useState<string>("");
  const [authError, setAuthError] = useState<string>("");
  const [showConfig, setShowConfig] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const terminalRef = useRef<HTMLDivElement | null>(null);
  const xtermInstance = useRef<any>(null);
  const fitAddonInstance = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Check stored credentials and password on mount
  useEffect(() => {
    const envHash = process.env.NEXT_PUBLIC_MASTER_PASSWORD_HASH;
    const storedHash = localStorage.getItem("term_master_pwd_hash");
    const storedHost = localStorage.getItem("term_vm_host") || "";

    setVmHost(storedHost);
    setInputHost(storedHost);

    if (!envHash && !storedHash) {
      setHasPasswordSet(false);
    } else {
      setHasPasswordSet(true);
    }
  }, []);

  // Handle password submission
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    if (!passwordInput) return;
    const hash = await sha256(passwordInput);

    const envHash = process.env.NEXT_PUBLIC_MASTER_PASSWORD_HASH;
    const storedHash = localStorage.getItem("term_master_pwd_hash");

    if (!hasPasswordSet) {
      // First time initialization
      localStorage.setItem("term_master_pwd_hash", hash);
      setHasPasswordSet(true);
      setIsAuthenticated(true);
      if (!vmHost) setShowConfig(true);
      return;
    }

    const expectedHash = envHash || storedHash;
    if (hash === expectedHash) {
      setIsAuthenticated(true);
      if (!vmHost) {
        setShowConfig(true);
      }
    } else {
      setAuthError("Permission denied: incorrect master password.");
      setPasswordInput("");
    }
  };

  const handleSaveHost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputHost.trim()) return;
    const cleanHost = inputHost.trim();
    localStorage.setItem("term_vm_host", cleanHost);
    setVmHost(cleanHost);
    setShowConfig(false);
  };

  // Mount xterm once authenticated and VM host is configured
  useEffect(() => {
    if (!isAuthenticated || showConfig || !vmHost || !terminalRef.current) return;

    let isDisposed = false;

    async function initTerminal() {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");
      const { WebLinksAddon } = await import("@xterm/addon-web-links");

      if (isDisposed || !terminalRef.current) return;

      // Clean previous instance if any
      if (xtermInstance.current) {
        xtermInstance.current.dispose();
      }

      const term = new Terminal({
        cursorBlink: true,
        cursorStyle: "block",
        fontSize: 14,
        fontFamily: 'ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, monospace',
        theme: {
          background: "#000000",
          foreground: "#d4d4d4",
          cursor: "#00ff66",
          black: "#000000",
          red: "#cd3131",
          green: "#0dbc79",
          yellow: "#e5e510",
          blue: "#2472c8",
          magenta: "#bc3fbc",
          cyan: "#11a8cd",
          white: "#e5e5e5",
          brightBlack: "#666666",
          brightRed: "#f14c4c",
          brightGreen: "#23d18b",
          brightYellow: "#f5f543",
          brightBlue: "#3b8eea",
          brightMagenta: "#d670d6",
          brightCyan: "#29b8db",
          brightWhite: "#ffffff",
        },
        convertEol: true,
        allowProposedApi: true,
      });

      const fitAddon = new FitAddon();
      const webLinksAddon = new WebLinksAddon();

      term.loadAddon(fitAddon);
      term.loadAddon(webLinksAddon);
      term.open(terminalRef.current);

      try {
        fitAddon.fit();
      } catch (err) {
        // ignore initial render calculation
      }

      xtermInstance.current = term;
      fitAddonInstance.current = fitAddon;

      term.writeln("\x1b[32m[OpenSSH Web Terminal Client v1.0]\x1b[0m");
      term.writeln(`\x1b[33mConnecting to: ${vmHost}...\x1b[0m\r\n`);

      // WebSocket Connection
      connectWebSocket(term, fitAddon);

      // Handle window resize
      const handleResize = () => {
        try {
          fitAddon.fit();
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: "resize",
                cols: term.cols,
                rows: term.rows,
              })
            );
          }
        } catch (e) {
          // ignore
        }
      };

      window.addEventListener("resize", handleResize);

      // Terminal user input to WebSocket
      const onDataDisposable = term.onData((data) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(data);
        }
      });

      return () => {
        window.removeEventListener("resize", handleResize);
        onDataDisposable.dispose();
      };
    }

    function connectWebSocket(term: any, fitAddon: any) {
      if (wsRef.current) {
        wsRef.current.close();
      }

      let socket: WebSocket;
      try {
        socket = new WebSocket(vmHost);
        socket.binaryType = "arraybuffer";
        wsRef.current = socket;
      } catch (err: any) {
        term.writeln(`\r\n\x1b[31m[WebSocket Init Error: ${err.message}]\x1b[0m`);
        return;
      }

      socket.onopen = () => {
        term.writeln("\x1b[32m[Connected to VM bridge]\x1b[0m\r\n");
        setStatusMessage("CONNECTED");
        try {
          fitAddon.fit();
          socket.send(
            JSON.stringify({
              type: "resize",
              cols: term.cols,
              rows: term.rows,
            })
          );
        } catch (err) {
          // ignore
        }
      };

      socket.onmessage = (event) => {
        if (typeof event.data === "string") {
          // Check for JSON control messages
          if (event.data.startsWith("{") && event.data.endsWith("}")) {
            try {
              const parsed = JSON.parse(event.data);
              if (parsed.type === "stdout") {
                term.write(parsed.data);
                return;
              }
            } catch (e) {
              // Not JSON control, write raw
            }
          }
          term.write(event.data);
        } else if (event.data instanceof ArrayBuffer) {
          const uint8 = new Uint8Array(event.data);
          term.write(uint8);
        }
      };

      socket.onerror = () => {
        term.writeln("\r\n\x1b[31m[WebSocket Connection Error]\x1b[0m");
      };

      socket.onclose = () => {
        term.writeln("\r\n\x1b[33m[Connection closed by remote host. Press Enter to reconnect]\x1b[0m\r\n");
        setStatusMessage("DISCONNECTED");
      };
    }

    initTerminal();

    return () => {
      isDisposed = true;
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (xtermInstance.current) {
        xtermInstance.current.dispose();
      }
    };
  }, [isAuthenticated, showConfig, vmHost]);

  // Screen 1: Master Password Lock Screen (Pure Terminal Aesthetic)
  if (!isAuthenticated) {
    return (
      <main style={{ padding: "32px", height: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start" }}>
        <div style={{ maxWidth: "560px", width: "100%", margin: "0 auto", color: "#00ff66" }}>
          <p style={{ marginBottom: "8px" }}>OpenSSH Web Terminal v1.0 [Netlify Edition]</p>
          <p style={{ color: "#888888", marginBottom: "24px" }}>
            {hasPasswordSet ? "Security Checkpoint: Master Password Required" : "First Time Setup: Set Your Master Password"}
          </p>

          {authError && (
            <p style={{ color: "#ff4444", marginBottom: "16px" }}>
              {authError}
            </p>
          )}

          <form onSubmit={handlePasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "14px" }}>
              {hasPasswordSet ? "root@web-client password: " : "Create Master Password: "}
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
                borderRadius: "0",
              }}
            />
            <button
              type="submit"
              style={{
                background: "#00ff66",
                color: "#000000",
                fontWeight: "bold",
                border: "none",
                padding: "10px 16px",
                fontFamily: "inherit",
                cursor: "pointer",
                marginTop: "4px",
              }}
            >
              [ Authenticate ]
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Screen 2: VM Host Configuration (if host not set or explicitly modifying)
  if (showConfig || !vmHost) {
    return (
      <main style={{ padding: "32px", height: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start" }}>
        <div style={{ maxWidth: "560px", width: "100%", margin: "0 auto", color: "#00ff66" }}>
          <p style={{ marginBottom: "8px" }}>OpenSSH Target Configuration</p>
          <p style={{ color: "#888888", marginBottom: "20px" }}>
            Enter your VM WebSocket bridge URL (e.g. wss://your-vm.domain.com or ws://YOUR_IP:8443)
          </p>

          <form onSubmit={handleSaveHost} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "14px" }}>VM Bridge WebSocket URL:</label>
            <input
              type="text"
              autoFocus
              value={inputHost}
              onChange={(e) => setInputHost(e.target.value)}
              placeholder="wss://your-vm-domain.com"
              style={{
                background: "#0a0a0a",
                border: "1px solid #00ff66",
                color: "#00ff66",
                padding: "10px 14px",
                fontFamily: "inherit",
                fontSize: "14px",
                outline: "none",
                borderRadius: "0",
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
                  padding: "10px 16px",
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                [ Connect ]
              </button>
              {vmHost && (
                <button
                  type="button"
                  onClick={() => setShowConfig(false)}
                  style={{
                    background: "transparent",
                    color: "#888888",
                    border: "1px solid #444",
                    padding: "10px 16px",
                    fontFamily: "inherit",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    );
  }

  // Screen 3: Pure Full-Screen Terminal
  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative", overflow: "hidden", background: "#000000" }}>
      {/* Top micro-bar: Minimalist status, no clutter */}
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          zIndex: 10,
          padding: "4px 8px",
          background: "rgba(0,0,0,0.7)",
          fontSize: "11px",
          color: statusMessage === "CONNECTED" ? "#00ff66" : "#ffaa00",
          display: "flex",
          gap: "12px",
          alignItems: "center",
        }}
      >
        <span>{statusMessage}</span>
        <button
          onClick={() => setShowConfig(true)}
          style={{
            background: "none",
            border: "none",
            color: "#666",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: "11px",
            textDecoration: "underline",
          }}
        >
          [change host]
        </button>
      </div>

      {/* Raw xterm container taking 100% of the viewport */}
      <div ref={terminalRef} className="terminal-container" />
    </div>
  );
}
