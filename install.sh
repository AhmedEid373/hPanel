#!/bin/bash
set -e

# ─────────────────────────────────────────────
#  hPanel Installer
#  Gereksinimler: Ubuntu 22.04/24.04, root
# ─────────────────────────────────────────────

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

info()    { echo -e "${CYAN}[*]${NC} $1"; }
success() { echo -e "${GREEN}[✓]${NC} $1"; }
warn()    { echo -e "${YELLOW}[!]${NC} $1"; }
error()   { echo -e "${RED}[✗]${NC} $1"; exit 1; }
header()  { echo -e "\n${BOLD}${CYAN}━━━ $1 ━━━${NC}\n"; }

# ── Root kontrolü ──────────────────────────────
[[ $EUID -ne 0 ]] && error "Root olarak çalıştır: sudo bash install.sh"

# ── Ubuntu kontrolü ────────────────────────────
source /etc/os-release 2>/dev/null
[[ "$ID" != "ubuntu" ]] && warn "Ubuntu dışı sistem — devam ediliyor ama sorun çıkabilir"

echo -e "${BOLD}"
cat << 'BANNER'
  _     ____                  _
 | |__ |  _ \ __ _ _ __   ___| |
 | '_ \| |_) / _` | '_ \ / _ \ |
 | | | |  __/ (_| | | | |  __/ |
 |_| |_|_|   \__,_|_| |_|\___|_|

BANNER
echo -e "${NC}"
echo -e "  ${CYAN}VDS/VPS Yönetim Paneli${NC}"
echo -e "  Ubuntu 22.04 / 24.04\n"

# ── Kullanıcıdan bilgi al ──────────────────────
header "Kurulum Yapılandırması"

read -rp "Panel domain (örn: panel.example.com): " PANEL_DOMAIN
[[ -z "$PANEL_DOMAIN" ]] && error "Domain boş olamaz"

read -rp "Admin email: " ADMIN_EMAIL
[[ -z "$ADMIN_EMAIL" ]] && error "Email boş olamaz"

while true; do
    read -rsp "Admin şifre (min 10 karakter): " ADMIN_PASSWORD; echo
    [[ ${#ADMIN_PASSWORD} -ge 10 ]] && break
    warn "Şifre çok kısa, tekrar gir"
done

read -rp "SSL için email (Let's Encrypt): " SSL_EMAIL
[[ -z "$SSL_EMAIL" ]] && SSL_EMAIL="$ADMIN_EMAIL"

read -rp "Kurulum dizini [/opt/hpanel]: " INSTALL_DIR
INSTALL_DIR="${INSTALL_DIR:-/opt/hpanel}"

echo ""
info "Panel domain : $PANEL_DOMAIN"
info "Admin email  : $ADMIN_EMAIL"
info "Kurulum dizin: $INSTALL_DIR"
echo ""
read -rp "Devam edilsin mi? [e/H]: " CONFIRM
[[ "$CONFIRM" != "e" && "$CONFIRM" != "E" ]] && error "İptal edildi"

# ── Sistem güncellemesi ────────────────────────
header "Sistem Güncellemesi"
apt-get update -qq
apt-get upgrade -y -qq
success "Sistem güncellendi"

# ── Temel paketler ─────────────────────────────
header "Bağımlılıklar"
apt-get install -y -qq \
    curl wget git nginx certbot python3-certbot-nginx \
    sqlite3 ufw fail2ban \
    build-essential ca-certificates gnupg lsb-release \
    openssl unzip
success "Paketler kuruldu"

# ── Go kurulumu ────────────────────────────────
header "Go Kurulumu"
GO_VERSION="1.22.4"
if ! command -v go &>/dev/null || [[ "$(go version 2>/dev/null | grep -oP '\d+\.\d+'| head -1)" < "1.22" ]]; then
    info "Go $GO_VERSION indiriliyor..."
    wget -q "https://go.dev/dl/go${GO_VERSION}.linux-amd64.tar.gz" -O /tmp/go.tar.gz
    rm -rf /usr/local/go
    tar -C /usr/local -xzf /tmp/go.tar.gz
    rm /tmp/go.tar.gz
    export PATH=$PATH:/usr/local/go/bin
    echo 'export PATH=$PATH:/usr/local/go/bin' >> /etc/profile.d/go.sh
    success "Go $GO_VERSION kuruldu"
else
    success "Go zaten kurulu: $(go version)"
fi

# ── Node.js kurulumu ───────────────────────────
header "Node.js Kurulumu"
if ! command -v node &>/dev/null || [[ "$(node -v | grep -oP '\d+' | head -1)" -lt 18 ]]; then
    info "Node.js 20 LTS kuruluyor..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
    apt-get install -y -qq nodejs
    success "Node.js $(node -v) kuruldu"
else
    success "Node.js zaten kurulu: $(node -v)"
fi

# ── Panel dosyalarını kopyala ──────────────────
header "Panel Kurulumu"
mkdir -p "$INSTALL_DIR"
cp -r . "$INSTALL_DIR/"
cd "$INSTALL_DIR"
success "Dosyalar kopyalandı: $INSTALL_DIR"

# ── .env oluştur ───────────────────────────────
header ".env Yapılandırması"
ACCESS_SECRET=$(openssl rand -hex 32)
REFRESH_SECRET=$(openssl rand -hex 32)

cat > "$INSTALL_DIR/backend/.env" << EOF
SERVER_PORT=3030
DB_PATH=./panel.db

JWT_ACCESS_SECRET=${ACCESS_SECRET}
JWT_REFRESH_SECRET=${REFRESH_SECRET}
JWT_ACCESS_TTL_MINUTES=15
JWT_REFRESH_TTL_DAYS=7

CORS_ORIGINS=https://${PANEL_DOMAIN}

ADMIN_EMAIL=${ADMIN_EMAIL}
ADMIN_PASSWORD=${ADMIN_PASSWORD}
EOF

chmod 600 "$INSTALL_DIR/backend/.env"
success ".env oluşturuldu (JWT secretler rastgele üretildi)"

# ── Backend build ──────────────────────────────
header "Backend Derleniyor"
cd "$INSTALL_DIR/backend"
/usr/local/go/bin/go mod download
/usr/local/go/bin/go build -o panel .
chmod 600 panel.db 2>/dev/null || true
success "Backend derlendi"

# ── Frontend build ─────────────────────────────
header "Frontend Derleniyor"
cd "$INSTALL_DIR/frontend"
npm install --silent
npm run build
success "Frontend derlendi"

# ── Systemd servis ─────────────────────────────
header "Servis Kaydediliyor"
cat > /etc/systemd/system/hpanel.service << EOF
[Unit]
Description=hPanel Backend
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=${INSTALL_DIR}/backend
ExecStart=${INSTALL_DIR}/backend/panel
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable hpanel
systemctl start hpanel
sleep 2
systemctl is-active hpanel > /dev/null && success "hPanel servisi başlatıldı" || error "Servis başlatılamadı — journalctl -u hpanel ile kontrol et"

# ── Nginx yapılandırması ───────────────────────
header "Nginx Yapılandırması"

# Rate limit zone'ları nginx.conf'a ekle (yoksa)
if ! grep -q "panel_global" /etc/nginx/nginx.conf; then
    sed -i '/# Virtual Host Configs/i\\t# Rate Limiting\n\tlimit_req_zone $binary_remote_addr zone=panel_global:10m rate=20r/s;\n\tlimit_req_zone $binary_remote_addr zone=panel_login:10m rate=10r/m;\n\tlimit_req_log_level warn;\n\tlimit_req_status 429;\n\tclient_max_body_size 10m;\n\tclient_body_timeout 12s;\n\tkeepalive_timeout 15s;\n' /etc/nginx/nginx.conf
fi

# server_tokens off
sed -i 's/# server_tokens off;/server_tokens off;/' /etc/nginx/nginx.conf

# Panel site config
cat > /etc/nginx/sites-available/hpanel << EOF
map \$http_upgrade \$connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    server_name ${PANEL_DOMAIN};
    return 301 https://\$host\$request_uri;
}

server {
    listen 443 ssl;
    server_name ${PANEL_DOMAIN};

    ssl_certificate /etc/letsencrypt/live/${PANEL_DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${PANEL_DOMAIN}/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "geolocation=(), camera=(), microphone=()" always;

    limit_req zone=panel_global burst=50 nodelay;

    location / {
        proxy_pass http://127.0.0.1:3030;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
        proxy_read_timeout 3600;
        proxy_send_timeout 3600;
    }

    location = /api/auth/login {
        limit_req zone=panel_login burst=3 nodelay;
        limit_req_status 429;
        proxy_pass http://127.0.0.1:3030;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location ~ /\. { deny all; return 404; }
    location ~ \.(bak|sql|log|sh|env)$ { deny all; return 404; }
}
EOF

# Geçici HTTP config — SSL alınana kadar
cat > /etc/nginx/sites-available/hpanel-temp << EOF
server {
    listen 80;
    server_name ${PANEL_DOMAIN};
    location / {
        proxy_pass http://127.0.0.1:3030;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }
}
EOF

ln -sf /etc/nginx/sites-available/hpanel-temp /etc/nginx/sites-enabled/hpanel
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
success "Nginx yapılandırıldı"

# ── SSL sertifikası ────────────────────────────
header "SSL Sertifikası (Let's Encrypt)"
info "Domain'in bu sunucuya yönlendirilmiş olması gerekiyor!"
read -rp "SSL almayı dene? [e/H]: " GET_SSL
if [[ "$GET_SSL" == "e" || "$GET_SSL" == "E" ]]; then
    certbot --nginx -d "$PANEL_DOMAIN" --non-interactive --agree-tos -m "$SSL_EMAIL" --redirect
    # Geçici config'i kaldır, asıl config'i etkinleştir
    rm -f /etc/nginx/sites-enabled/hpanel
    ln -sf /etc/nginx/sites-available/hpanel /etc/nginx/sites-enabled/hpanel
    nginx -t && systemctl reload nginx
    success "SSL sertifikası alındı"
else
    warn "SSL atlandı — panel sadece HTTP üzerinden erişilebilir"
    warn "Sonradan almak için: certbot --nginx -d $PANEL_DOMAIN"
fi

# ── UFW Firewall ───────────────────────────────
header "Firewall (UFW)"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP'
ufw allow 443/tcp comment 'HTTPS'
ufw --force enable
success "UFW etkinleştirildi"

# ── Fail2ban ───────────────────────────────────
header "Fail2ban"
cat > /etc/fail2ban/jail.local << 'F2B'
[DEFAULT]
bantime  = 3600
findtime = 600
maxretry = 5
banaction = ufw

[sshd]
enabled  = true
port     = 22
maxretry = 5
bantime  = 7200

[nginx-limit-req]
enabled  = true
filter   = nginx-limit-req
logpath  = /var/log/nginx/error.log
maxretry = 10
findtime = 60
bantime  = 3600

[nginx-botsearch]
enabled  = true
filter   = nginx-botsearch
logpath  = /var/log/nginx/access.log
maxretry = 2
findtime = 60
bantime  = 86400
F2B

systemctl enable fail2ban
systemctl restart fail2ban
success "Fail2ban etkinleştirildi"

# ── Kurulum özeti ──────────────────────────────
header "Kurulum Tamamlandı"

echo -e "${GREEN}${BOLD}"
cat << 'DONE'
  ╔══════════════════════════════════════════╗
  ║          hPanel başarıyla kuruldu!       ║
  ╚══════════════════════════════════════════╝
DONE
echo -e "${NC}"

echo -e "  ${BOLD}Panel URL   :${NC} https://${PANEL_DOMAIN}"
echo -e "  ${BOLD}Admin Email :${NC} ${ADMIN_EMAIL}"
echo -e "  ${BOLD}Kurulum Dizin:${NC} ${INSTALL_DIR}"
echo ""
echo -e "  ${YELLOW}⚠ Güvenlik Notları:${NC}"
echo -e "  • SSH key-based auth'u etkinleştir (password auth açık)"
echo -e "  • Düzenli backup al: ${INSTALL_DIR}/backend/panel.db"
echo -e "  • Certbot auto-renewal: systemctl status certbot.timer"
echo ""
echo -e "  ${CYAN}Faydalı komutlar:${NC}"
echo -e "  • Servis durumu : systemctl status hpanel"
echo -e "  • Loglar        : journalctl -u hpanel -f"
echo -e "  • UFW durumu    : ufw status"
echo -e "  • Fail2ban      : fail2ban-client status"
echo ""
