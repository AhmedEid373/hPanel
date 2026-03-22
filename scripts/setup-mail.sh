#!/bin/bash
# ================================================================
# VDS Panel - Mail Server Setup (Postfix + Dovecot)
# Domain bağlandıktan sonra bu scripti çalıştırın
# Kullanım: bash setup-mail.sh mail.sizindomain.com
# ================================================================
set -e

MAIL_DOMAIN="${1:-mail.example.com}"
MAIL_USER="vmail"
MAIL_UID=5000
MAILBOX_BASE="/var/mail/panel"

echo "==> Mail sunucu kuruluyor: $MAIL_DOMAIN"

# 1. Paket kurulumu
apt-get update -q
apt-get install -y postfix dovecot-core dovecot-imapd dovecot-pop3d \
  dovecot-lmtpd certbot

# 2. vmail kullanıcısı
if ! id "$MAIL_USER" &>/dev/null; then
  groupadd -g $MAIL_UID $MAIL_USER
  useradd -u $MAIL_UID -g $MAIL_UID -d $MAILBOX_BASE -s /sbin/nologin $MAIL_USER
fi
mkdir -p $MAILBOX_BASE
chown $MAIL_USER:$MAIL_USER $MAILBOX_BASE
chmod 700 $MAILBOX_BASE

# 3. Panel config dizinleri
mkdir -p /etc/postfix/panel
mkdir -p /etc/dovecot/panel
touch /etc/postfix/panel/virtual_domains
touch /etc/postfix/panel/virtual_mailboxes
touch /etc/postfix/panel/virtual_aliases
touch /etc/dovecot/panel/passwd

# 4. Postfix ana konfigürasyon
cat > /etc/postfix/main.cf << EOF
# Temel ayarlar
myhostname = $MAIL_DOMAIN
mydomain = $(echo $MAIL_DOMAIN | cut -d. -f2-)
myorigin = \$mydomain
inet_interfaces = all
inet_protocols = ipv4

# TLS
smtpd_tls_cert_file = /etc/letsencrypt/live/$MAIL_DOMAIN/fullchain.pem
smtpd_tls_key_file  = /etc/letsencrypt/live/$MAIL_DOMAIN/privkey.pem
smtpd_use_tls = yes
smtpd_tls_auth_only = yes
smtpd_tls_security_level = may
smtp_tls_security_level = may

# SASL auth (Dovecot ile)
smtpd_sasl_type = dovecot
smtpd_sasl_path = private/auth
smtpd_sasl_auth_enable = yes
smtpd_recipient_restrictions =
  permit_sasl_authenticated,
  permit_mynetworks,
  reject_unauth_destination

# Virtual mailboxes
virtual_mailbox_domains = hash:/etc/postfix/panel/virtual_domains
virtual_mailbox_base = $MAILBOX_BASE
virtual_mailbox_maps = hash:/etc/postfix/panel/virtual_mailboxes
virtual_alias_maps = hash:/etc/postfix/panel/virtual_aliases
virtual_minimum_uid = $MAIL_UID
virtual_uid_maps = static:$MAIL_UID
virtual_gid_maps = static:$MAIL_UID

# Dovecot LMTP ile teslimat
virtual_transport = lmtp:unix:private/dovecot-lmtp
EOF

# 5. Postfix master.cf - submission port
grep -q "^submission" /etc/postfix/master.cf || cat >> /etc/postfix/master.cf << 'EOF'

submission inet n - y - - smtpd
  -o syslog_name=postfix/submission
  -o smtpd_tls_security_level=encrypt
  -o smtpd_sasl_auth_enable=yes
  -o smtpd_recipient_restrictions=permit_sasl_authenticated,reject

smtps inet n - y - - smtpd
  -o syslog_name=postfix/smtps
  -o smtpd_tls_wrappermode=yes
  -o smtpd_sasl_auth_enable=yes
  -o smtpd_recipient_restrictions=permit_sasl_authenticated,reject
EOF

# 6. Dovecot konfigürasyon
cat > /etc/dovecot/dovecot.conf << EOF
protocols = imap pop3 lmtp

# SSL
ssl = yes
ssl_cert = </etc/letsencrypt/live/$MAIL_DOMAIN/fullchain.pem
ssl_key  = </etc/letsencrypt/live/$MAIL_DOMAIN/privkey.pem

# Mailbox lokasyonu
mail_location = maildir:$MAILBOX_BASE/%d/%n/
mail_uid = $MAIL_UID
mail_gid = $MAIL_UID

# Auth - Panel passwd dosyasından
auth_mechanisms = plain login
passdb {
  driver = passwd-file
  args = /etc/dovecot/panel/passwd
}
userdb {
  driver = passwd-file
  args = /etc/dovecot/panel/passwd
  default_fields = uid=$MAIL_UID gid=$MAIL_UID home=$MAILBOX_BASE/%d/%n
}

# Postfix entegrasyonu
service auth {
  unix_listener /var/spool/postfix/private/auth {
    mode = 0666
    user = postfix
    group = postfix
  }
}

service lmtp {
  unix_listener /var/spool/postfix/private/dovecot-lmtp {
    mode = 0600
    user = postfix
    group = postfix
  }
}
EOF

# 7. SSL sertifikası (Let's Encrypt)
echo ""
echo "==> SSL sertifikası alınıyor: $MAIL_DOMAIN"
echo "    (DNS A kaydının bu sunucuya yönlendirildiğinden emin olun)"
certbot certonly --standalone -d $MAIL_DOMAIN --agree-tos --no-eff-email \
  --register-unsafely-without-email || {
    echo "UYARI: SSL sertifikası alınamadı. DNS kaydı henüz yayılmamış olabilir."
    echo "       Daha sonra şu komutla tekrar deneyin:"
    echo "       certbot certonly --standalone -d $MAIL_DOMAIN"
  }

# 8. postmap (ilk oluşturma)
postmap /etc/postfix/panel/virtual_domains   2>/dev/null || true
postmap /etc/postfix/panel/virtual_mailboxes 2>/dev/null || true
postmap /etc/postfix/panel/virtual_aliases   2>/dev/null || true

# 9. Servisleri başlat
systemctl enable postfix dovecot
systemctl restart postfix dovecot

echo ""
echo "✓ Mail sunucu kurulumu tamamlandı!"
echo ""
echo "  SMTP  : $MAIL_DOMAIN:587 (STARTTLS) / 465 (SSL)"
echo "  IMAP  : $MAIL_DOMAIN:993 (SSL)"
echo "  POP3  : $MAIL_DOMAIN:995 (SSL)"
echo ""
echo "Sonraki adımlar:"
echo "  1. DNS panelinden MX, A, SPF kayıtlarını ekleyin (Panel > E-Posta > DNS Rehberi)"
echo "  2. VDS sağlayıcınızdan PTR kaydını ayarlayın: $MAIL_DOMAIN → $(curl -s ifconfig.me)"
echo "  3. Panel üzerinden domain ve hesap ekleyin"
