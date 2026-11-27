# OpenSSH Web Terminal (Pure Terminal, 100% Netlify Frontend)

A distraction-free, full-screen web terminal client built with Next.js, static export, and `@xterm/xterm`, ready for deployment on Netlify with Master Password security.

---

## 1. Deploy Frontend to Netlify

### Option A: Via Netlify CLI
```bash
npm run build
npx netlify deploy --prod --dir=out
```

### Option B: Drag and Drop
1. Run `npm run build` locally.
2. Go to [app.netlify.com](https://app.netlify.com/drop).
3. Drag the generated `out/` folder directly onto the page.

### Option C: Optional Custom Password Hash
If you want to bake your master password hash into the build:
1. Generate your SHA-256 password hash:
   ```bash
   echo -n "YourSecretPassword" | sha256sum
   ```
2. In Netlify Site Settings > Environment Variables, add:
   `NEXT_PUBLIC_MASTER_PASSWORD_HASH = <your_sha256_hash>`
*(If not set in env, the website asks you to set it on first visit and saves the hash locally in your browser).*

---

## 2. On Your VM: Make Sessions Run 24/7

To allow your browser to connect and guarantee commands run permanently even when the tab is closed:

### Method 1: Ultra-lightweight `ttyd` (Recommended, 1 command)
```bash
# 1. Install ttyd and tmux on Ubuntu/Debian:
sudo apt update && sudo apt install -y tmux
sudo wget -O /usr/local/bin/ttyd https://github.com/tsl0922/ttyd/releases/latest/download/ttyd.x86_64
sudo chmod +x /usr/local/bin/ttyd

# 2. Start ttyd attached to persistent tmux session:
ttyd -p 8443 -W tmux new -A -s main
```

### Method 2: Node.js WebSocket Bridge
Copy `server/bridge.js` to your VM:
```bash
npm install ws node-pty
node bridge.js
```

---

## 3. Secure Public HTTPS/WSS (Access From Everywhere)

Because Netlify is served over HTTPS, the browser requires a secure WebSocket (`wss://`). The easiest way to get an instant, free SSL endpoint to your VM without opening firewall ports is **Cloudflare Tunnel**:

```bash
# On your VM:
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared.deb

# Expose the bridge port (8443) with an instant public HTTPS/WSS URL:
cloudflared tunnel --url http://localhost:8443
```
Cloudflare will output a public URL like:
`https://random-subdomain.trycloudflare.com`

In your web terminal, connect using:
`wss://random-subdomain.trycloudflare.com`
