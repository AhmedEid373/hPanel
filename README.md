<div align="center">

<img src="https://raw.githubusercontent.com/zynordev/hPanel/main/logo.png" width="400" alt="hPanel Logo" />

**Modern, açık kaynak VDS/VPS yönetim paneli**

[![Go](https://img.shields.io/badge/Go-1.22-00ADD8?style=flat-square&logo=go&logoColor=white)](https://go.dev)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://sqlite.org)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)
[![Ubuntu](https://img.shields.io/badge/Ubuntu-22.04%2F24.04-E95420?style=flat-square&logo=ubuntu&logoColor=white)](https://ubuntu.com)

[Kurulum](#-kurulum) · [Özellikler](#-özellikler) · [Mimari](#-mimari) · [Güvenlik](#-güvenlik) · [Katkı](#-katkı)

</div>

---

## 📋 Özellikler

### 🖥 Dashboard & Sistem İzleme
- Gerçek zamanlı CPU, RAM, disk ve ağ kullanım grafikleri
- WebSocket tabanlı canlı metrik akışı
- Sistem özeti — uptime, yük ortalaması, process sayısı
- Servis durumu anlık görüntüsü (nginx, postfix, dovecot vb.)
- Ağ arayüzü istatistikleri (gelen/giden trafik)

### 🌐 Web Sitesi & Nginx Yönetimi
- Nginx site oluşturma: **Static / PHP / Reverse Proxy / Yönlendirme**
- Let's Encrypt SSL — tek tıkla certbot entegrasyonu
- Site etkinleştirme/devre dışı bırakma (symlink yönetimi)
- Canlı nginx config düzenleyici + `nginx -t` otomatik doğrulama
- Config kaydetmeden önce `.bak` yedeği, hata olursa otomatik geri yükleme
- Access ve error log görüntüleyici (canlı, satır bazlı)
- SSL sertifika süresi takibi ve renk kodlu uyarılar
- Site online/offline durum ping'i

### 🪄 Web Site Sihirbazı
- 4 adımlı görsel site oluşturucu: **Şablon → İçerik → Tasarım → Yayınla**
- 6 hazır şablon: Landing Page, Portfolio, Business, Coming Soon, Link Bio, Blog
- Canlı iframe önizleme (her değişiklikte anında güncellenir)
- 8 renk ön ayarı + özel renk seçici (accent, arka plan, metin)
- Bölüm ve link yönetimi (sürükle-bırak benzeri)
- Tek tıkla webroot'a deploy + isteğe bağlı nginx config oluşturma
- Bağımlılık gerektirmeyen, tamamen self-contained HTML/CSS çıktısı

### 📧 Mail Sunucusu Yönetimi
- Postfix + Dovecot + OpenDKIM tam entegrasyonu
- Mail domain ekleme/silme
- Kullanıcı hesabı oluşturma, şifre güncelleme, kota yönetimi
- E-posta yönlendirici (forwarder) yönetimi
- SPF, DKIM, DMARC kayıt yönetimi
- Roundcube webmail desteği (`mail.domain.com`)
- Otomatik sanal mailbox ve alias yapılandırması

### 🔒 Güvenlik Merkezi
- UFW firewall kural yönetimi (ekle/sil/etkinleştir)
- Fail2ban durum izleme ve aktif ban listesi
- Başarısız login denemeleri log görüntüleyici
- IP bazlı brute force koruması (in-memory lockout)
- Anlık çalışan process listesi
- Güvenlik duvarı hızlı kural şablonları

### 📁 Dosya Yöneticisi
- Tam dosya sistemi gezgini (liste/grid görünümü)
- Dosya ve klasör oluşturma, yeniden adlandırma, silme
- Kod editörü ile doğrudan düzenleme (syntax highlight)
- Tek dosya ve klasör upload/download
- Hassas dosya koruması (.env, panel.db, .ssh erişim engeli)
- Dosya izinleri ve boyut bilgisi

### 💻 Web Terminal
- Tam özellikli tarayıcı terminali (xterm.js + PTY)
- WebSocket üzerinden gerçek shell erişimi
- Renk desteği, resize, copy-paste
- Admin yetkisi gerektiren korumalı erişim

### ⚙️ Yazılım & Servis Yönetimi
- Systemd servis başlatma/durdurma/yeniden başlatma
- Servis logları görüntüleme (journalctl entegrasyonu)
- Tek tıkla yazılım kurulum merkezi
- Paket kurulum durumu takibi

### 🌍 DNS Yönetimi
- cPanel DNS ajan entegrasyonu
- Domain ve DNS kayıt listeleme
- A, AAAA, CNAME, MX, TXT kayıt ekleme/silme

### 🎮 Oyun Sunucusu Yönetimi
- **Minecraft** sunucu oluşturma ve yönetimi
  - Otomatik JAR indirme veya upload
  - `server.properties` görsel editörü
  - Plugin yükleme, listeleme, silme
  - Otomatik backup oluşturma ve indirme
  - WebSocket canlı konsol
  - Çevrimiçi oyuncu listesi
  - Dünya (world) dosyası upload
- **Pterodactyl** panel entegrasyonu
  - Kurulum ve sıfırlama
  - Canlı konsol bağlantısı

### 📊 Ağ Araçları & İstatistikler
- Ping testi (paket kaybı, min/avg/max ms)
- Hız testi (indirme/yükleme Mbps)
- Gerçek zamanlı ağ trafik grafiği

### 👤 Kullanıcı Yönetimi
- Admin ve kullanıcı rol sistemi (RBAC)
- Kullanıcı oluşturma, düzenleme, silme
- Profil ve şifre güncelleme
- Login geçmişi (IP, user-agent, tarih)

### 🎨 Arayüz & Tema Sistemi
- **10 farklı tema:** Cyber (neon), Gece, Okyanus, Orman, Şafak, Gün Batımı, Çöl, Buz, Mor, Kırmızı
- Font seçimi (3 seçenek)
- Köşe yarıçapı ayarı
- Kompakt mod
- Animasyon açma/kapama
- Sidebar collapse desteği
- CSS custom properties ile anlık tema değişimi (rebuild gerekmez)

### ⚙️ Panel Ayarları
- Panel adı, dil ve görünüm ayarları
- Sistem hostname ve timezone yönetimi
- Mail sunucu parametreleri
- Güvenlik politikaları (max login denemesi, lockout süresi)
- Yedekleme yapılandırması
- Bildirim ayarları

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
│   ├── handlers/            # HTTP endpoint handler'ları
│   ├── middleware/          # Auth, rate limit, security headers
│   ├── models/              # GORM modelleri (SQLite)
│   ├── routes/              # Route tanımları
│   ├── services/            # İş mantığı katmanı
│   └── utils/               # JWT, bcrypt, response yardımcıları
│
├── frontend/                # React + TypeScript + Vite
│   └── src/
│       ├── components/      # UI bileşenleri
│       ├── pages/           # Sayfa bileşenleri (15 sayfa)
│       ├── store/           # Zustand state (auth, theme, metrics)
│       └── hooks/           # Custom hooks
│
└── install.sh               # Otomatik kurulum scripti
```

**Backend:** Go · Fiber · GORM · SQLite · JWT · WebSocket · PTY
**Frontend:** React 18 · TypeScript · Vite · Tailwind CSS · Zustand · Recharts · xterm.js

---

## 🔐 Güvenlik

- JWT access token (15 dk) + HttpOnly refresh token cookie (7 gün)
- bcrypt şifre hashleme
- IP bazlı login rate limiting + otomatik lockout (10 hata = 15 dk ban)
- Nginx rate limiting (global 20 req/s + login endpoint 10 req/dk)
- UFW firewall — sadece gerekli portlar açık
- Fail2ban — SSH + nginx brute force koruması
- HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy
- TLS 1.2/1.3 only, TLS 1.0/1.1 devre dışı
- Trusted proxy kontrolü (sadece 127.0.0.1)
- Forbidden path listesi (dosya yöneticisinde .env, DB, .ssh koruması)
- Stack trace üretimde gizli
- CORS kısıtlı (sadece panel domain)
- `server_tokens off` (nginx versiyon bilgisi gizli)

---

## 🤝 Katkı

PR ve issue'lar açık. Geliştirmek istediğin bir özellik varsa önce issue aç, konuşalım.

```bash
git checkout -b feature/yeni-ozellik
git commit -m "feat: yeni özellik"
git push origin feature/yeni-ozellik
```

---

## 📄 Lisans

MIT — dilediğin gibi kullan, değiştir, dağıt.

---

<div align="center">
<sub>Made with ☕ by <a href="https://github.com/zynordev">zynordev</a></sub>
</div>
