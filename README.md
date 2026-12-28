<div align="center">
  <img src="assets/bot-banner.png" alt="Rumexus Giveaway Banner" width="100%" />

  <br />
  <br />

  <img src="assets/bot-avatar.png" alt="Rumexus Giveaway Avatar" width="110" style="border-radius: 50%;" />

  <h1>Rumexus Giveaway</h1>

  <p>
    <strong>SQLite altyapılı, Discord OAuth2 web panelli, modern ve gelişmiş çekiliş botu.</strong>
  </p>

  <p>
    <a href="https://rumexus-giveaway-bot-production.up.railway.app">
      <img src="https://img.shields.io/badge/Live%20Dashboard-Railway-5865F2?style=for-the-badge&logo=railway&logoColor=white" alt="Live Dashboard" />
    </a>
    <a href="https://discord.com/oauth2/authorize?client_id=1587171057188737106&permissions=8&scope=bot%20applications.commands">
      <img src="https://img.shields.io/badge/Botu%20Davet%20Et-Discord-4E8AFF?style=for-the-badge&logo=discord&logoColor=white" alt="Invite Bot" />
    </a>
    <img src="https://img.shields.io/badge/Node.js-22.x-3BA55D?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js 22" />
    <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/SQLite-better--sqlite3-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  </p>
</div>

---

## ✨ Özellikler

### 🎉 Çekiliş Sistemi
- **Slash (`/giveaway`) ve Mesaj (`.giveaway`, `.gw`, `.çekiliş`) Komutları**
- **Zamanlanmış Çekilişler (`Schedules`)**: Gelecekteki bir tarih/saatte otomatik başlama ve bitiş
- **Çekiliş Şablonları (`Templates`)**: Sık kullanılan ayarları kaydedip tek tıkla başlatma
- **Drop Modu**: İlk belirlenen kazanan sayısı kadar kişi tıklayınca otomatik bitiş
- **Min. / Maks. Katılımcı**: Alt sınır sağlanmazsa iptal, üst sınırda otomatik bitiş
- **Gizli Katılım Kodu**: Modal ile büyük/küçük harf duyarsız şifre doğrulaması
- **4 Butonlu Captcha Doğrulaması**: Harici API gerektirmeyen Discord içi bot koruması
- **Rol ve Yaş Kuralları**: Zorunlu rol, bypass rolü, kara liste rolü, bonus giriş, min. sunucu/hesap yaşı
- **Kazanan Otomasyonu**: Kazanan rolü (+ süre sonunda kalıcı geri alma), kazanan özel/genel **Thread** açma, kazanan & host DM bildirimleri
- **Özel Mesajlar & Emoji**: Katılım onay/red/çıkış mesajları ve özel buton emojisi
- **Adil Kazanan Seçimi**: `crypto.randomInt` + Fisher-Yates karıştırma algoritması

### 🌐 Web Dashboard (Sıfır Ek Framework)
- **Discord OAuth2 Girişi**: Kullanıcının yönetebildiği tüm sunucular (`Dashboard` + bot ekli değilse doğrudan `Add Bot`)
- **Canlı Discord Embed Önizleme**: Oluşturma ve düzenleme sırasında anlık önizleme
- **Görsel Yükleme & Evrensel URL Çözümleyici**: Dosya Gezgini'nden PNG/JPG/GIF/WEBP yükleme (`attachment://` ile embed içinde) veya herhangi bir web sayfasından `og:image` çekme
- **Sunucu Ayarları**: Oluşturucu/Yönetici rol seçici (renkli chip picker), **Türkçe / English** dil değişimi, Logger kanalı, herkese açık çekilişler ve varsayılan şablon
- **Kalıcı Oturumlar**: SQLite tabanlı `dashboard_sessions` (restart sonrası oturumlar korunur)

---

## 🛠️ Komutlar

### Mesaj Komutları (Varsayılan Prefix: `.`)
| Komut | Açıklama |
| :--- | :--- |
| `.yardım` / `.help` | Tüm komutları ve web panel bağlantılarını gösterir |
| `.giveaway <süre> <kazanan> <ödül>` | Hızlı çekiliş başlatır |
| `.giveaway bitir <MesajID>` | Çekilişi erken bitirir |
| `.giveaway reroll <MesajID> [sayı]` | Bitmiş çekiliş için yeni kazanan seçer |
| `.giveaway iptal <MesajID>` | Çekilişi iptal eder |
| `.giveaway liste` | Aktif çekilişleri listeler |
| `.giveaway sil <MesajID>` | Çekiliş mesajını ve kaydını siler |

### Slash Komutları
| Komut | Açıklama |
| :--- | :--- |
| `/giveaway create` | Gelişmiş çekiliş oluşturur (görsel, roller, renkler, DM vb.) |
| `/giveaway edit` | Aktif çekilişi düzenler |
| `/giveaway end` | Çekilişi erken bitirir |
| `/giveaway reroll` | Yeni kazanan(lar) seçer |
| `/giveaway cancel` | Çekilişi iptal eder |
| `/giveaway delete` | Çekilişi siler |
| `/giveaway list` | Aktif çekilişleri listeler |

---

## 🚀 Kurulum

### Yerel Çalıştırma
```bash
git clone https://github.com/Rumexus0/rumexus-giveaway-bot.git
cd rumexus-giveaway-bot
npm install
cp .env.example .env
# .env dosyasını kendi Discord bilgilerinle doldur
npm run build
npm start
```
Windows için doğrudan `baslat.bat` dosyasına çift tıklayabilirsin.

### Railway Deploy (Tek Servis)
1. **New Project → Deploy from GitHub repo** ile bu repoyu seç.
2. **Volumes → Add Volume** → Mount Path: `/data`.
3. **Settings → Networking → Generate Domain**.
4. **Variables** sekmesine ortam değişkenlerini ekle:

| Değişken | Örnek / Açıklama |
| :--- | :--- |
| `DISCORD_TOKEN` | Discord Bot Token |
| `DISCORD_CLIENT_ID` | Discord Application / Client ID |
| `DISCORD_APPLICATION_ID` | Discord Application ID |
| `DISCORD_CLIENT_SECRET` | Discord OAuth2 Client Secret |
| `BOT_PREFIX` | Varsayılan `.` |
| `DATABASE_PATH` | `/data/giveaways.db` |
| `DASHBOARD_HOST` | `0.0.0.0` (Railway için) |
| `OAUTH_REDIRECT_URI` | `https://<domain>/auth/callback` |
| `DASHBOARD_URL` | `https://<domain>` |

5. **Discord Developer Portal → OAuth2 → Redirects** bölümüne aynı `OAUTH_REDIRECT_URI` adresini ekle.

---

## 📁 Proje Yapısı

```text
├── assets/
│   ├── bot-avatar.png          # Özel bot avatarı
│   ├── bot-banner.png          # Özel bot banner'ı
│   └── emojis/                 # 20 özel Application Emoji PNG'si
├── scripts/
│   ├── generate-branding.py    # Avatar & banner üretici
│   └── generate-emojis.py      # Özel emoji üretici
├── src/
│   ├── commands/
│   │   ├── message/Moderasyon/ # .giveaway, .yardım
│   │   └── slash/Moderasyon/   # /giveaway
│   ├── dashboard/
│   │   ├── public/             # HTML / CSS / Vanilla JS SPA
│   │   └── server.ts           # HTTP + REST API + OAuth2 + Upload
│   ├── handlers/
│   │   ├── giveawayHandler.ts  # SQLite şeması & CRUD
│   │   └── giveawayManager.ts  # Zamanlayıcı, Captcha, Embed, Thread
│   ├── utils/
│   │   ├── emojis.ts           # Dinamik getEmojis() yükleyici
│   │   └── imageResolver.ts    # SSRF korumalı evrensel görsel çözücü
│   ├── deploy-commands.ts
│   ├── upload-emojis.ts
│   └── index.ts
├── baslat.bat
├── nixpacks.toml
├── railway.json
└── tsconfig.json
```

---

<div align="center">
  <sub>Made with ❤️ by <a href="https://github.com/Rumexus0">Rumexus0</a></sub>
</div>
