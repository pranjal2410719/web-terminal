# Google Cloud VM Setup Guide & Automated Prompt

This guide details how to configure your Google Cloud Compute Engine VM so it connects seamlessly to your Netlify Web Terminal, with 24/7 persistent sessions that never stop running.

---

## Quick Setup: Run Inside Your GCP VM

Open your SSH terminal in Google Cloud Console or via `gcloud compute ssh` and run:

```bash
git clone https://github.com/pranjal2410719/web-terminal.git
cd web-terminal
chmod +x setup-gcp-vm.sh
./setup-gcp-vm.sh
```

---

## Ready-to-Use Prompt (Copy & Paste to Any AI Inside Your VM)

If you are using an AI assistant or agent inside your Google Cloud VM, you can copy and paste the prompt below directly:

> **Copy-Paste Prompt for your VM:**
>
> "Configure this Google Cloud Linux VM for persistent 24/7 web terminal access:
> 1. Install `tmux`, `curl`, and `ttyd`.
> 2. Create and enable a systemd service `/etc/systemd/system/web-terminal.service` that automatically runs `/usr/local/bin/ttyd -p 8443 -W tmux new -A -s main` on boot under the current user, so any background command or job continues running permanently even when the web browser disconnects.
> 3. Start the service immediately with `sudo systemctl enable --now web-terminal`.
> 4. Install `cloudflared` and provide the command to expose port 8443 as a secure public `wss://` WebSocket endpoint."

---

## How It Works on Google Cloud Platform

1. **Persistent Systemd Daemon:**
   - The VM runs `ttyd` managed by `systemd`. If your VM restarts or you close the browser, your processes keep executing inside tmux session `main`.
2. **Zero Inbound Firewall Risks (Cloudflare Tunnel):**
   - You **do not** even need to open port 8443 in GCP VPC Firewall rules if you use `cloudflared tunnel --url http://localhost:8443`. The tunnel creates an outbound encrypted tunnel to Cloudflare Edge.
3. **Alternative (Direct GCP Public IP):**
   - If you prefer connecting directly to your GCP External IP instead of Cloudflare Tunnel:
     - Run this in Cloud Shell / your local terminal to allow port 8443 in GCP:
       ```bash
       gcloud compute firewall-rules create allow-web-terminal \
         --allow tcp:8443 \
         --target-tags=web-terminal-node \
         --description="Allow web terminal websocket port"
       ```
     - Add network tag `web-terminal-node` to your GCP VM instance.
     - Connect using `ws://YOUR_GCP_EXTERNAL_IP:8443` (requires HTTP site or reverse proxy SSL).
