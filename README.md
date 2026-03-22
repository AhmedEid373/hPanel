<div align="center">

<img src="https://raw.githubusercontent.com/zynordev/hPanel/main/frontend/public/favicon.svg" width="80" height="80" alt="hPanel Logo" />

# hPanel

**Modern, açık kaynak VDS/VPS yönetim paneli**

[![Go](https://img.shields.io/badge/Go-1.22-00ADD8?style=flat-square&logo=go&logoColor=white)](https://go.dev)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)
[![Ubuntu](https://img.shields.io/badge/Ubuntu-22.04%2F24.04-E95420?style=flat-square&logo=ubuntu&logoColor=white)](https://ubuntu.com)

[Kurulum](#-kurulum) · [Özellikler](#-özellikler) · [Ekran Görüntüleri](#-ekran-görüntüleri) · [Katkı](#-katkı)

</div>

---

## ✨ Özellikler

<table>
<tr>
<td width="50%">

**🖥 Sistem Yönetimi**
- Gerçek zamanlı CPU, RAM, disk, ağ izleme
- Servis başlatma/durdurma/yeniden başlatma
- Web tabanlı terminal (xterm.js)
- Dosya yöneticisi (upload/download/düzenleme)
- Yazılım kurulum merkezi

</td>
<td width="50%">

**🌐 Web & Nginx**
- Nginx site yönetimi (static/PHP/proxy/redirect)
- Let's Encrypt SSL (tek tıkla)
- Canlı config düzenleyici + nginx -t doğrulaması
- **Web Site Sihirbazı** — 6 şablon, canlı önizleme
- Access/error log görüntüleme

</td>
</tr>
<tr>
<td width="50%">

**📧 Mail Sunucusu**
- Postfix + Dovecot + OpenDKIM entegrasyonu
- Domain ve hesap yönetimi
- Forwarder yönetimi
- SPF/DKIM/DMARC yapılandırması
- Roundcube webmail desteği

</td>
<td width="50%">

**🔒 Güvenlik**
- UFW firewall yönetimi
- Fail2ban izleme ve yönetimi
- Login logları ve başarısız giriş takibi
- IP bazlı rate limiting
- Brute force koruması

</td>
</tr>
<tr>
<td width="50%">

**🎮 Oyun Sunucuları**
- Minecraft sunucu yönetimi
- Pterodactyl panel entegrasyonu
- Canlı konsol (WebSocket)
- Otomatik backup ve plugin yönetimi

</td>
<td width="50%">

**🎨 Arayüz**
- 10 farklı tema (Cyber, Neon, Mor, vb.)
- Font ve köşe yarıçapı seçimi
- Kompakt mod ve animasyon kontrolü
- Tamamen responsive tasarım
- Dark-first, CSS custom properties

</td>
</tr>
</table>

---

## 🚀 Kurulum

### Gereksinimler
- Ubuntu 22.04 veya 24.04
- Root erişimi
- Domain (SSL için A kaydı sunucuya yönlendirilmiş)

### Tek Komutla Kur

```bash
git clone https://github.com/zynordev/hPanel.git
cd hPanel
bash install.sh
```

Installer senden şunları soracak:
- Panel domain (örn: `panel.example.com`)
- Admin email ve şifre
- SSL email (Let's Encrypt)

Gerisi otomatik:
- Go + Node.js kurulumu
- Backend derleme + frontend build
- Nginx + SSL yapılandırması
- UFW firewall + Fail2ban kurulumu
- Systemd servis kaydı

---

## 🛠 Manuel Kurulum

<details>
<summary>Adım adım göster</summary>

**1. Bağımlılıklar**
```bash
apt-get install -y curl wget git nginx certbot python3-certbot-nginx sqlite3 ufw fail2ban
```

**2. Go kurulumu**
```bash
wget https://go.dev/dl/go1.22.4.linux-amd64.tar.gz
tar -C /usr/local -xzf go1.22.4.linux-amd64.tar.gz
export PATH=$PATH:/usr/local/go/bin
```

**3. Node.js kurulumu**
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
```

**4. .env oluştur**
```bash
cp backend/.env.example backend/.env
nano backend/.env  # secretleri doldur
```

**5. Backend derle**
```bash
cd backend
go build -o panel .
```

**6. Frontend derle**
```bash
cd frontend
npm install
npm run build
```

**7. Servisi başlat**
```bash
systemctl start hpanel
```

</details>

---

## 🏗 Mimari

```
hPanel/
├── backend/                 # Go (Fiber framework)
│   ├── handlers/            # HTTP endpoint handlers
│   ├── middleware/          # Auth, rate limit, security
│   ├── models/              # GORM modelleri (SQLite)
│   ├── routes/              # Route tanımları
│   ├── services/            # İş mantığı
│   └── utils/               # JWT, bcrypt yardımcıları
│
├── frontend/                # React + TypeScript + Vite
│   └── src/
│       ├── components/      # UI bileşenleri
│       ├── pages/           # Sayfa bileşenleri
│       ├── store/           # Zustand state
│       └── hooks/           # Custom hooks
│
└── install.sh               # Otomatik kurulum scripti
```

**Backend:** Go · Fiber · GORM · SQLite · JWT · WebSocket
**Frontend:** React 18 · TypeScript · Vite · Tailwind CSS · Zustand · Recharts · xterm.js

---

## 🔐 Güvenlik

- JWT access token (15 dk) + refresh token (7 gün)
- bcrypt şifre hashleme
- IP bazlı login rate limiting + lockout
- Nginx rate limiting (global + login endpoint)
- UFW firewall — sadece gerekli portlar açık
- Fail2ban — SSH + nginx brute force koruması
- HSTS, CSP, X-Frame-Options, X-Content-Type-Options
- TLS 1.2/1.3 only
- Forbidden path listesi (dosya yöneticisinde .env, DB koruması)

---

## 🤝 Katkı

PR ve issue'lar açık. Geliştirmek istediğin bir özellik varsa önce issue aç, konuşalım.

```bash
# Fork'la, klonla, branch aç
git checkout -b feature/yeni-ozellik

# Değişikliklerini yap, commit et
git commit -m "feat: yeni özellik"

# PR aç
git push origin feature/yeni-ozellik
```

---

## 📄 Lisans

MIT — dilediğin gibi kullan, değiştir, dağıt.

---

<div align="center">
<sub>Made with ☕ by <a href="https://github.com/zynordev">zynordev</a></sub>
</div>
