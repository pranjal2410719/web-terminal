#!/usr/bin/env bash
# ==============================================================================
# OpenSSH Web Terminal - Google Cloud VM Auto Setup Script
# Configures persistent tmux + ttyd systemd service + Cloudflare Tunnel
# ==============================================================================

set -e

echo "==> [1/4] Updating package index and installing tmux and curl..."
sudo apt-get update -y
sudo apt-get install -y tmux curl wget

echo "==> [2/4] Installing ttyd (WebSocket terminal daemon)..."
TTYD_VERSION="1.7.7"
ARCH=$(uname -m)
if [ "$ARCH" = "x86_64" ]; then
    TTYD_URL="https://github.com/tsl0922/ttyd/releases/download/${TTYD_VERSION}/ttyd.x86_64"
elif [ "$ARCH" = "aarch64" ]; then
    TTYD_URL="https://github.com/tsl0922/ttyd/releases/download/${TTYD_VERSION}/ttyd.aarch64"
else
    echo "Unsupported architecture: $ARCH"
    exit 1
fi

sudo wget -q -O /usr/local/bin/ttyd "$TTYD_URL"
sudo chmod +x /usr/local/bin/ttyd

CURRENT_USER=$(whoami)
USER_HOME=$(eval echo "~$CURRENT_USER")

echo "==> [3/4] Creating systemd service for persistent 24/7 tmux terminal..."
sudo bash -c "cat <<EOF > /etc/systemd/system/web-terminal.service
[Unit]
Description=OpenSSH Web Terminal Service (Persistent tmux)
After=network.target

[Service]
Type=simple
User=${CURRENT_USER}
WorkingDirectory=${USER_HOME}
ExecStart=/usr/local/bin/ttyd -p 8443 -W tmux new -A -s main
Restart=always
RestartSec=3
Environment=HOME=${USER_HOME}
Environment=SHELL=/bin/bash
Environment=TERM=xterm-256color

[Install]
WantedBy=multi-user.target
EOF"

sudo systemctl daemon-reload
sudo systemctl enable --now web-terminal.service

echo "==> [4/4] Installing cloudflared (for zero-open-port secure HTTPS/WSS)..."
if ! command -v cloudflared &> /dev/null; then
    wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
    sudo dpkg -i cloudflared-linux-amd64.deb || sudo apt-get install -f -y
    rm -f cloudflared-linux-amd64.deb
fi

echo ""
echo "=============================================================================="
echo " [SUCCESS] Web Terminal daemon is now running permanently in the background!"
echo " Everything you run inside the session persists 24/7 across reboots."
echo "=============================================================================="
echo ""
echo "To generate your instant secure public WebSocket URL, run:"
echo "   cloudflared tunnel --url http://localhost:8443"
echo ""
echo "Copy the generated 'https://xxxx.trycloudflare.com' and in your web terminal"
echo "enter: 'wss://xxxx.trycloudflare.com'"
echo "=============================================================================="
