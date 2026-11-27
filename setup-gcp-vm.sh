#!/usr/bin/env bash
# ==============================================================================
# OpenSSH Web Terminal - Google Cloud VM Auto Setup Script
# Fully Automated: Persistent tmux + Resurrect/Continuum + ttyd + Cloudflare
# ==============================================================================

set -e

CURRENT_USER=$(whoami)
USER_HOME=$(eval echo "~$CURRENT_USER")

echo "==> [1/5] Updating package index and installing tmux, git, and curl..."
sudo apt-get update -y
sudo apt-get install -y tmux git curl wget

echo "==> [2/5] Configuring Layer 4 Hard Crash Protection (tmux-resurrect & continuum)..."
# Set up Tmux Plugin Manager if not already installed
if [ ! -d "${USER_HOME}/.tmux/plugins/tpm" ]; then
    git clone https://github.com/tmux-plugins/tpm "${USER_HOME}/.tmux/plugins/tpm"
fi

# Configure ~/.tmux.conf with automatic save and restore
TMUX_CONF="${USER_HOME}/.tmux.conf"
if [ ! -f "$TMUX_CONF" ] || ! grep -q "tmux-continuum" "$TMUX_CONF"; then
cat << 'EOF' >> "$TMUX_CONF"

# --- Web Terminal Auto-Resurrect & Continuum Configuration ---
set -g @plugin 'tmux-plugins/tpm'
set -g @plugin 'tmux-plugins/tmux-resurrect'
set -g @plugin 'tmux-plugins/tmux-continuum'
set -g @continuum-restore 'on'
set -g @continuum-save-interval '15'
set -g @resurrect-capture-pane-contents 'on'
run '~/.tmux/plugins/tpm/tpm'
EOF
fi

# Automatically install TPM plugins non-interactively
if [ -f "${USER_HOME}/.tmux/plugins/tpm/bin/install_plugins" ]; then
    bash "${USER_HOME}/.tmux/plugins/tpm/bin/install_plugins" || true
fi

echo "==> [3/5] Installing ttyd (WebSocket terminal daemon)..."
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

echo "==> [4/5] Creating systemd service for persistent 24/7 tmux terminal..."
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

echo "==> [5/5] Installing cloudflared (for zero-open-port secure HTTPS/WSS)..."
if ! command -v cloudflared &> /dev/null; then
    wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
    sudo dpkg -i cloudflared-linux-amd64.deb || sudo apt-get install -f -y
    rm -f cloudflared-linux-amd64.deb
fi

echo ""
echo "=============================================================================="
echo " [SUCCESS] Web Terminal daemon is active with HARD CRASH PROTECTION!"
echo " • Systemd will auto-restart the bridge on boot."
echo " • tmux-continuum will auto-save your workspace every 15 minutes."
echo " • tmux-resurrect will auto-restore your panes and paths after hard reboots."
echo "=============================================================================="
echo ""
echo "To generate your instant secure public WebSocket URL, run:"
echo "   cloudflared tunnel --url http://localhost:8443"
echo ""
echo "Copy the generated 'https://xxxx.trycloudflare.com' and in your web terminal"
echo "enter: 'wss://xxxx.trycloudflare.com'"
echo "=============================================================================="
