"use client";
import { useEffect, useState } from "react";

type Settings = {
  enabled: boolean;
  interval_minutes: number;
  competitor_urls: string[];
  keywords: string[];
  keyword_index: number;
  last_run_at: string | null;
  last_status: string;
  last_message: string;
  last_keyword: string;
  last_post_url: string;
};

const inputStyle: React.CSSProperties = {
  width: "100%", border: "1px solid #bfc4cb", borderRadius: 3, padding: 11,
  background: "#fff", color: "#222", font: "inherit", fontSize: 13, resize: "vertical"
};
const buttonStyle: React.CSSProperties = {
  border: "1px solid #a9002d", background: "#a9002d", color: "#fff",
  borderRadius: 3, padding: "11px 14px", fontWeight: 800, cursor: "pointer"
};

export default function BlogAutomationPanel() {
  const [urlsText, setUrlsText] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [interval, setInterval] = useState(10);
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function load() {
    const response = await fetch("/api/admin/blog-automation", { cache: "no-store" });
    if (!response.ok) throw new Error("Otomasyon ayarları yüklenemedi. Yönetici oturumunu kontrol et.");
    const data: Settings = await response.json();
    setStatus(data);
    setUrlsText((data.competitor_urls || []).join("\n"));
    setKeywordsText((data.keywords || []).join(", "));
    setInterval([1, 5, 10].includes(data.interval_minutes) ? data.interval_minutes : 10);
    setEnabled(Boolean(data.enabled));
    setLoaded(true);
  }

  useEffect(() => { void load().catch(error => { setMessage(error.message); setLoaded(true); }); }, []);

  async function runNow() {
    setBusy(true);
    setMessage("");
    try {
      const urls = urlsText.split(/[\\n,]+/).map(value => value.trim()).filter(Boolean);
      const keywords = keywordsText.split(/[,\\n;]+/).map(value => value.trim()).filter(Boolean);
      const saved = await fetch("/api/admin/blog-automation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, interval_minutes: interval, competitor_urls: urls, keywords })
      });
      const savedData = await saved.json();
      if (!saved.ok) throw new Error(savedData.error || "Önce ayarlar kaydedilemedi.");
      setStatus(savedData);
      const response = await fetch("/api/cron/blog-automation", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || data.message || "Blog oluşturulamadı.");
      await load();
      setMessage(data.url ? "Blog yayınlandı: " + data.url : data.message || "İşlem tamamlandı.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bir hata oluştu.");
      try { await load(); } catch {}
    } finally { setBusy(false); }
  }

  async function save(nextEnabled: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const urls = urlsText.split(/[\n,]+/).map(value => value.trim()).filter(Boolean);
      const keywords = keywordsText.split(/[,\n;]+/).map(value => value.trim()).filter(Boolean);
      const response = await fetch("/api/admin/blog-automation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled, interval_minutes: interval, competitor_urls: urls, keywords })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Ayarlar kaydedilemedi.");
      setStatus(data);
      setEnabled(Boolean(data.enabled));
      setUrlsText((data.competitor_urls || []).join("\n"));
      setKeywordsText((data.keywords || []).join(", "));
      setMessage(nextEnabled ? "Otomatik yayın açıldı. Sunucu zamanlayıcısı ilk kelimeyi işleyecek." : "Ayarlar kaydedildi; otomatik yayın durduruldu.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bir hata oluştu.");
    } finally { setBusy(false); }
  }

  const statusLabel = !status ? "Yükleniyor" : status.last_status === "error" ? "Son işlemde hata" : status.enabled ? "Otomasyon açık" : status.last_status === "completed" ? "Liste tamamlandı" : "Otomasyon kapalı";

  return (
    <section className="editor-panel" style={{ marginBottom: 14 }}>
      <div className="panel-heading">
        <div><span>ARKA PLAN İÇERİK OTOMASYONU</span><h2>Rakip analizli otomatik blog</h2></div>
        <strong style={{ color: enabled ? "#187744" : "#777", fontSize: 12 }}>{statusLabel}</strong>
      </div>
      <p style={{ color: "#646b74", fontSize: 12, lineHeight: 1.6, margin: "0 0 14px" }}>
        Beş rakip sayfası kalıcı kaydedilir. Virgülle ayırdığın her anahtar kelime için ayrı blog hazırlanır ve otomatik yayınlanır. Sayfa kapalı olsa da sunucu tarafında çalışır.
      </p>
      <label className="wide-label">Rakip sayfaların tam bağlantıları (5 adet)
        <textarea rows={5} value={urlsText} onChange={event => setUrlsText(event.target.value)} placeholder={"https://rakip1.com/ornek-yazi\nhttps://rakip2.com/ornek-yazi\nhttps://rakip3.com/ornek-yazi\nhttps://rakip4.com/ornek-yazi\nhttps://rakip5.com/ornek-yazi"} style={inputStyle} />
      </label>
      <label className="wide-label">Anahtar kelimeler (virgülle ayır)
        <textarea rows={4} value={keywordsText} onChange={event => setKeywordsText(event.target.value)} placeholder="Antalya gezi rehberi, Antalya tarihi yerler, Antalya ulaşım" style={inputStyle} />
      </label>
      <label className="wide-label">Çalışma aralığı
        <select value={interval} onChange={event => setInterval(Number(event.target.value))} style={inputStyle}>
          <option value={1}>Her 1 dakikada bir</option>
          <option value={5}>Her 5 dakikada bir</option>
          <option value={10}>Her 10 dakikada bir</option>
          <option value="20" disabled>Her 20 saniyede bir (Vercel desteklemiyor)</option>
        </select>
      </label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <button type="button" disabled={busy || !loaded} onClick={() => void runNow()} style={{ ...buttonStyle, background: "#145b83", borderColor: "#145b83" }}>{busy ? "İşlem yapılıyor…" : "⚡ Şimdi blog oluştur"}</button>
        <button type="button" disabled={busy || !loaded} onClick={() => void save(enabled)} style={buttonStyle}>{busy ? "Kaydediliyor…" : "Ayarları kaydet"}</button>
        {enabled
          ? <button type="button" disabled={busy || !loaded} onClick={() => void save(false)} style={{ ...buttonStyle, background: "#555d66", borderColor: "#555d66" }}>Otomasyonu durdur</button>
          : <button type="button" disabled={busy || !loaded} onClick={() => void save(true)} style={{ ...buttonStyle, background: "#187744", borderColor: "#187744" }}>▶ Otomatik yayınlamayı başlat</button>}
      </div>
      <div style={{ background: "#f5f6f8", border: "1px solid #d5d9de", padding: 12, marginTop: 14, fontSize: 12, lineHeight: 1.7 }}>
        <strong>Çalışma bilgisi</strong><br />
        {status?.last_message || "Henüz otomatik çalışma yapılmadı."}<br />
        {status?.last_keyword ? <>Son anahtar kelime: <strong>{status.last_keyword}</strong><br /></> : null}
        {status?.last_run_at ? <>Son çalışma: {new Date(status.last_run_at).toLocaleString("tr-TR")}<br /></> : null}
        {status?.last_post_url ? <a href={status.last_post_url} target="_blank" rel="noreferrer" style={{ color: "#a9002d", fontWeight: 700 }}>Son yayınlanan blogu aç ↗</a> : null}
        {status?.enabled ? <div style={{ marginTop: 5, color: "#187744" }}>Sırada {Math.max(0, (status.keywords || []).length - (status.keyword_index || 0))} anahtar kelime var.</div> : null}
      </div>
      <p style={{ fontSize: 11, color: "#777", lineHeight: 1.6, margin: "12px 0 0" }}>
        “Şimdi blog oluştur” beklemeden sıradaki kelimeyi işler; zamanlayıcı ayarını değiştirmez. Otomatik modda her zamanlanmış turda bir kelime işlenir; listedeki kelimeler bitince otomasyon kendiliğinden durur. Aynı anahtar kelimeyle daha önce yayınlanmış yazılar tekrar oluşturulmaz. İçerik yaklaşık 650-850 kelimedir. Vercel zamanlayıcısı 20 saniyelik aralığı desteklemez; en kısa aralık 1 dakikadır.
      </p>
      {message && <p className="admin-message">{message}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 10, fontSize: 12 }}>
        <a href="/sitemap.xml" target="_blank" rel="noreferrer" style={{ color: "#a9002d" }}>Sitemap.xml ↗</a>
        <a href="/robots.txt" target="_blank" rel="noreferrer" style={{ color: "#a9002d" }}>Robots.txt ↗</a>
        <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer" style={{ color: "#a9002d" }}>Google Search Console ↗</a>
      </div>
    </section>
  );
}
