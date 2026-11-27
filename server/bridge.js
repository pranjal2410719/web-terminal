#!/usr/bin/env node
/**
 * Lightweight WebSocket-to-tmux Bridge for your VM
 * Automatically connects to a persistent tmux session so your programs run 24/7.
 *
 * Install dependencies on your VM:
 *   npm install ws node-pty
 *
 * Run on your VM:
 *   node bridge.js
 */

const WebSocket = require('ws');
const os = require('os');
const pty = require('node-pty');

const PORT = process.env.PORT || 8443;
const shell = process.env.SHELL || (os.platform() === 'win32' ? 'powershell.exe' : 'bash');

const wss = new WebSocket.Server({ port: PORT });
console.log(`[VM Bridge] Listening on port ${PORT}...`);
console.log(`[VM Bridge] Spawning persistent tmux session...`);

wss.on('connection', (ws) => {
  console.log('[VM Bridge] Client connected');

  // Launch bash with tmux auto-attach (fallback to raw bash if tmux not installed)
  // 'tmux new -A -s main' attaches to 'main' or creates it if not existing
  let ptyProcess;
  try {
    ptyProcess = pty.spawn('tmux', ['new', '-A', '-s', 'main'], {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: process.env.HOME || '/root',
      env: process.env,
    });
  } catch (err) {
    console.warn('[VM Bridge] tmux not available, falling back to shell:', shell);
    ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: process.env.HOME || '/root',
      env: process.env,
    });
  }

  // Stream PTY output to WebSocket
  ptyProcess.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  });

  // Receive WebSocket input from browser terminal
  ws.on('message', (message) => {
    const str = message.toString();
    // Handle terminal resize events
    if (str.startsWith('{') && str.endsWith('}')) {
      try {
        const parsed = JSON.parse(str);
        if (parsed.type === 'resize' && parsed.cols && parsed.rows) {
          ptyProcess.resize(parsed.cols, parsed.rows);
          return;
        }
      } catch (e) {
        // Not JSON, write directly
      }
    }
    ptyProcess.write(str);
  });

  ws.on('close', () => {
    console.log('[VM Bridge] Client disconnected. (tmux session remains active 24/7)');
    // We intentionally do NOT kill the tmux session, so your work stays running!
    try {
      ptyProcess.kill();
    } catch (e) {}
  });

  ws.on('error', (err) => {
    console.error('[VM Bridge] WebSocket error:', err.message);
  });
});
