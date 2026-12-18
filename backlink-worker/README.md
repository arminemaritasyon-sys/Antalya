# Antalya Backlink Worker

Railway üzerinde çalışan, SQLite verisini kalıcı volume'da tutan kontrollü backlink dizin otomasyonu.

## Güvenlik ve çalışma sınırları
- Hedefler varsayılan olarak kapalıdır; her hedef yönetici panelinden ayrıca onaylanır.
- Günlük gönderim üst sınırı 2'dir.
- CAPTCHA, Cloudflare Turnstile, hCaptcha, reCAPTCHA, giriş duvarı veya ücretli yükseltme atlatılmaz.
- Sadece açık POST formları; tanınan URL, başlık, açıklama ve e-posta alanları doldurulur.
- Bilinmeyen zorunlu alanlar otomatik uydurulmaz; işlem manuel incelemeye bırakılır.
- İlk kurulumda hiçbir hedefe gönderim yapılmaz.
- Hedef listesi: Find-Escort.us, ViceHunt, WhereToPorn, TOP Adult Directory, AdultSiteRanking. Her sitenin kabul koşulları ve escort içerik uygunluğu değişebilir.

## Railway
Root directory: `/backlink-worker`
Dockerfile: `Dockerfile`
Persistent volume: `/data`
Variable: `BACKLINK_WORKER_TOKEN` (strong random secret)
Optional: `DB_PATH=/data/backlinks.sqlite3`

Health: `/health`
