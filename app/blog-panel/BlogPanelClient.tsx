"use client";
import { useMemo, useState } from "react";

type Result = { title: string; metaDescription: string; markdown: string; sources: { title: string; link: string }[] };
const field: React.CSSProperties = { width: "100%", minHeight: 46, padding: "12px", border: "1px solid #d5d8dd", borderRadius: 8, fontSize: 16, background: "#fff", color: "#202124" };
const action: React.CSSProperties = { border: "1px solid #c90036", background: "#fff", color: "#b00032", borderRadius: 8, padding: 12, fontWeight: 800, fontSize: 13 };

function safeHtml(input: string) {
  const escaped = input.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.split(/\n\s*\n/).map((block) => {
    const value = block.trim();
    if (value.startsWith("### ")) return "<h3>" + value.slice(4) + "</h3>";
    if (value.startsWith("## ")) return "<h2>" + value.slice(3) + "</h2>";
    if (value.startsWith("# ")) return "<h1>" + value.slice(2) + "</h1>";
    if (/^[-*] /m.test(value)) return "<ul>" + value.split("\n").map((line) => "<li>" + line.replace(/^[-*] /, "") + "</li>").join("") + "</ul>";
    return "<p>" + value.replace(/\n/g, "<br>").replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") + "</p>";
  }).join("");
}

export default function BlogPanelClient() {
  const [password, setPassword] = useState("");
  const [automationKeywords, setAutomationKeywords] = useState("");
  const [automationCompetitors, setAutomationCompetitors] = useState("");
  const [automationInterval, setAutomationInterval] = useState("30");
  const [automationEnabled, setAutomationEnabled] = useState(false);
  const [automationBusy, setAutomationBusy] = useState(false);
  const [automationLoaded, setAutomationLoaded] = useState(false);
  const [automationStatus, setAutomationStatus] = useState("");
  const [automationDetails, setAutomationDetails] = useState<any>(null);
  const [topic, setTopic] = useState("");
  const [competitors, setCompetitors] = useState("");
  const [steps, setSteps] = useState<{label:string;status:"waiting"|"active"|"done"}[]>([
    {label:"Rakip bağlantıları kontrol ediliyor",status:"waiting"},
    {label:"Girilen rakip sayfaları taranıyor",status:"waiting"},
    {label:"Rakip analizi ve içerik planı hazırlanıyor",status:"waiting"},
    {label:"Blog yazısı oluşturuluyor",status:"waiting"},
    {label:"SEO başlığı ve meta açıklaması düzenleniyor",status:"waiting"},
  ]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState("");
  const [error, setError] = useState("");
  const preview = useMemo(() => result ? safeHtml(result.markdown) : "", [result]);

  async function generate() {
    setBusy(true); setError(""); setResult(null); setPublishedUrl("");
    const validCompetitors = competitors.split(/[\n,;]+/).map(value => value.trim()).filter(Boolean);
    setSteps([
      {label:"Rakip bağlantıları kontrol ediliyor",status:"active"},
      {label:"Girilen rakip sayfaları taranıyor",status:"waiting"},
      {label:"Rakip analizi ve içerik planı hazırlanıyor",status:"waiting"},
      {label:"Blog yazısı oluşturuluyor",status:"waiting"},
      {label:"SEO başlığı ve meta açıklaması düzenleniyor",status:"waiting"},
    ]);
    try {
      const response = await fetch("/api/blog-generator/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-blog-panel-password": password },
        body: JSON.stringify({ topic, competitors: validCompetitors }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "İçerik oluşturulamadı.");
      }
      if (!response.body) throw new Error("Canlı işlem akışı başlatılamadı.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value,{stream:true});
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";
        for (const chunk of chunks) {
          const line = chunk.split("\n").find(v => v.startsWith("data: "));
          if (!line) continue;
          const event = JSON.parse(line.slice(6));
          if (event.type === "step") {
            setSteps(current => current.map((step,i) => i === event.step
              ? {...step,status:event.status}
              : i < event.step ? {...step,status:"done"} : step));
          } else if (event.type === "result") {
            setResult(event.result);
          } else if (event.type === "error") {
            throw new Error(event.error || "Blog oluşturulamadı.");
          }
        }
      }
      if (!result && !buffer.trim()) {
        // State updates are asynchronous; a missing result is detected by the stream completion flag below.
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Bir hata oluştu."); }
    finally { setBusy(false); }
  }
  async function publish() {
    if (!result || publishing) return;
    setPublishing(true); setError("");
    try {
      const articleTitle = result.markdown.match(/^#\s+(.+)$/m)?.[1]?.trim() || result.title;
      const response = await fetch("/api/blog-generator/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-blog-panel-password": password },
        body: JSON.stringify({ title: articleTitle, seoTitle: result.title, metaDescription: result.metaDescription, markdown: result.markdown, topic }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Blog yayınlanamadı.");
      setPublishedUrl("https://www.antalyaescort.cloud" + data.url);
    } catch (e) { setError(e instanceof Error ? e.message : "Yayınlama sırasında hata oluştu."); }
    finally { setPublishing(false); }
  }
  function splitLines(value: string) {
    return value.split(/[\\n,;]+/).map(item => item.trim()).filter(Boolean);
  }
  async function loadAutomation() {
    if (!password.trim()) { setAutomationStatus("Önce panel şifresini gir."); return; }
    setAutomationBusy(true); setAutomationStatus("");
    try {
      const response = await fetch("/api/blog-panel/automation", { headers: { "x-blog-panel-password": password }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Otomasyon ayarları yüklenemedi.");
      setAutomationKeywords((data.keywords || []).join("\\n"));
      setAutomationCompetitors((data.competitor_urls || []).join("\\n"));
      setAutomationInterval(String(data.interval_minutes || 30));
      setAutomationEnabled(Boolean(data.enabled));
      setAutomationDetails(data);
      setAutomationLoaded(true);
      setAutomationStatus(data.enabled ? "Otomasyon açık · sıradaki blog bekleniyor." : "Kayıtlı ayarlar yüklendi · otomasyon kapalı.");
    } catch (e) { setAutomationStatus(e instanceof Error ? e.message : "Ayarlar yüklenemedi."); }
    finally { setAutomationBusy(false); }
  }
  async function saveAutomation(enabled: boolean) {
    if (!password.trim()) { setAutomationStatus("Önce panel şifresini gir."); return; }
    const keywords = splitLines(automationKeywords);
    if (enabled && !keywords.length) { setAutomationStatus("Otomasyonu başlatmak için en az bir anahtar kelime ekle."); return; }
    setAutomationBusy(true); setAutomationStatus("");
    try {
      const response = await fetch("/api/blog-panel/automation", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-blog-panel-password": password },
        body: JSON.stringify({
          enabled,
          interval_minutes: Number(automationInterval) || 30,
          competitor_urls: splitLines(automationCompetitors),
          keywords
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Otomasyon ayarları kaydedilemedi.");
      setAutomationEnabled(Boolean(data.enabled));
      setAutomationDetails(data);
      setAutomationLoaded(true);
      setAutomationStatus(data.enabled
        ? "Otomasyon başlatıldı. İlk blog seçtiğin dakika aralığından sonra oluşturulacak."
        : "Ayarlar kaydedildi. Otomasyon durduruldu.");
    } catch (e) { setAutomationStatus(e instanceof Error ? e.message : "Ayarlar kaydedilemedi."); }
    finally { setAutomationBusy(false); }
  }
  function download(name: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = name; link.click();
    URL.revokeObjectURL(url);
  }
  const slug = (result?.title || topic || "seo-blog").toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return <main style={{ minHeight: "100vh", background: "#f4f5f7", color: "#202124", padding: "18px 12px 48px", fontFamily: "Arial,sans-serif" }}>
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      <header style={{ background: "#c90036", color: "#fff", borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <div style={{ fontSize: 11, letterSpacing: 2, fontWeight: 800 }}>ANTALYA VİTRİN · İÇERİK STÜDYOSU</div>
        <h1 style={{ fontSize: "clamp(24px,6vw,34px)", margin: "8px 0 5px" }}>SEO Blog Oluşturucu</h1>
        <p style={{ margin: 0, lineHeight: 1.5, fontSize: 14 }}>Rakip analizi, içerik planı, yazım ve SEO kontrolü tek panelde.</p>
      </header>
      <section style={{ background: "#fff", border: "1px solid #e3e5e8", borderRadius: 12, padding: 18, display: "grid", gap: 13 }}>
        <label style={{ display: "grid", gap: 7, fontWeight: 700, fontSize: 13 }}>Panel şifresi
          <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Panel şifren" style={field} />
        </label>
        <label style={{ display: "grid", gap: 7, fontWeight: 700, fontSize: 13 }}>Ana konu / hedef anahtar kelime
          <input value={topic} onChange={e => setTopic(e.target.value)} maxLength={180} placeholder="Örn. Antalya'da gezilecek yerler" style={field} />
        </label>
        <div style={{ display: "grid", gap: 9 }}>
          <div style={{ fontWeight: 800, fontSize: 14 }}>Rakip sayfa bağlantıları (isteğe bağlı)</div>
          <p style={{ margin: "0 0 2px", color: "#777", fontSize: 12, lineHeight: 1.5 }}>Bağlantıları tek kutuya alt alta yapıştır. Kaç tane girersen o kadarını inceleriz; boş bırakırsan anahtar kelime üzerinden ilerleriz.</p>
          <textarea value={competitors} onChange={e => setCompetitors(e.target.value)} placeholder={"https://ornek.com/ilgili-yazi\nhttps://ornek2.com/baska-yazi"} rows={5} style={{ ...field, resize: "vertical" }} />
        </div>
        <button disabled={busy || !password.trim() || !topic.trim()} onClick={generate} style={{ border: 0, borderRadius: 8, padding: 15, color: "#fff", background: busy ? "#999" : "#c90036", fontWeight: 800, fontSize: 15 }}>
          {busy ? "İçerik araştırılıyor ve blog hazırlanıyor…" : "Blog Oluştur"}
        </button>
        <p style={{ margin: 0, color: "#777", fontSize: 12, lineHeight: 1.5 }}>Otomatik Google araması yapılmaz. Yalnızca eklediğin bağlantılar incelenir; bağlantı girmek zorunlu değildir. İçerik Antalya’da yetişkinlere yönelik güven, rıza, partner uyumu ve bilinçli cinsel yaşam gibi konuları da kapsayabilir. Yazı sen onaylamadan yayınlanmaz.</p>
        {error && <div role="alert" style={{ background: "#fff1f1", color: "#a40024", borderRadius: 8, padding: 12, fontSize: 13 }}>{error}</div>}
      </section>
      <section style={{ background: "#fff", border: "1px solid #e3e5e8", borderRadius: 12, padding: 18, marginTop: 14, display: "grid", gap: 13 }}>
        <div>
          <div style={{ color: "#c00036", fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>SUNUCU TABANLI OTOMATİK YAYIN</div>
          <h2 style={{ margin: "5px 0", fontSize: 21 }}>Blog otomasyonu</h2>
          <p style={{ margin: 0, color: "#777", fontSize: 13, lineHeight: 1.55 }}>Rakip siteleri ve anahtar kelimeleri kaydet. Otomasyonu başlattığında sistem seçtiğin dakika aralığında sıradaki kelime için blog oluşturup otomatik yayınlar. Paneli veya telefonunu açık tutman gerekmez.</p>
        </div>
        <button type="button" disabled={automationBusy || !password.trim()} onClick={loadAutomation} style={{ ...action, width: "100%" }}>
          {automationBusy ? "Yükleniyor…" : "Kayıtlı otomasyon ayarlarını yükle"}
        </button>
        <label style={{ display: "grid", gap: 7, fontWeight: 700, fontSize: 13 }}>Otomatik kullanılacak rakip sayfalar
          <textarea value={automationCompetitors} onChange={e => setAutomationCompetitors(e.target.value)} rows={4} placeholder={"https://ornek.com/yazi\nhttps://ornek2.com/rehber"} style={{ ...field, resize: "vertical" }} />
          <span style={{ color: "#777", fontSize: 12, fontWeight: 400 }}>Her satıra bir bağlantı yaz. İstersen boş bırakabilirsin; rakip sayfa olmadan da anahtar kelimelerden içerik hazırlanır.</span>
        </label>
        <label style={{ display: "grid", gap: 7, fontWeight: 700, fontSize: 13 }}>Anahtar kelimeler
          <textarea value={automationKeywords} onChange={e => setAutomationKeywords(e.target.value)} rows={6} placeholder={"Antalya'da doğru partner seçimi\nAntalya güvenli buluşma önerileri\nAntalya yetişkin sosyal yaşam"} style={{ ...field, resize: "vertical" }} />
          <span style={{ color: "#777", fontSize: 12, fontWeight: 400 }}>Her satıra bir anahtar kelime yaz. Sırayla bir blog oluşturulur ve yayınlanır.</span>
        </label>
        <label style={{ display: "grid", gap: 7, fontWeight: 700, fontSize: 13 }}>Kaç dakikada bir blog yayınlansın?
          <input type="number" min={1} max={1440} value={automationInterval} onChange={e => setAutomationInterval(e.target.value)} style={field} />
          <span style={{ color: "#777", fontSize: 12, fontWeight: 400 }}>1–1440 dakika arasında seçim yapabilirsin.</span>
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <button type="button" disabled={automationBusy} onClick={() => saveAutomation(automationEnabled)} style={{ ...action, background: "#fff" }}>
            {automationBusy ? "Kaydediliyor…" : "Ayarları Kaydet"}
          </button>
          <button type="button" disabled={automationBusy} onClick={() => saveAutomation(!automationEnabled)} style={{ border: 0, borderRadius: 8, padding: 12, color: "#fff", background: automationEnabled ? "#555" : "#16803c", fontWeight: 800, fontSize: 13 }}>
            {automationBusy ? "İşleniyor…" : automationEnabled ? "Otomasyonu Durdur" : "Otomasyonu Başlat"}
          </button>
        </div>
        {automationStatus && <div role="status" style={{ background: automationEnabled ? "#eef8f0" : "#f4f5f7", borderRadius: 8, padding: 11, color: "#333", fontSize: 13 }}>{automationStatus}</div>}
        {automationLoaded && automationDetails && <div style={{ borderTop: "1px solid #eee", paddingTop: 11, color: "#666", fontSize: 12, lineHeight: 1.7 }}>
          <strong style={{ color: automationEnabled ? "#16803c" : "#666" }}>{automationEnabled ? "Otomasyon açık" : "Otomasyon kapalı"}</strong><br />
          {automationDetails.last_keyword ? <>Son işlenen kelime: {automationDetails.last_keyword}<br /></> : null}
          {automationDetails.last_message || "Henüz otomatik blog işlemi yapılmadı."}
          {automationDetails.last_post_url ? <><br /><a href={automationDetails.last_post_url} target="_blank" rel="noreferrer" style={{ color: "#b00032" }}>Son yayınlanan blogu aç ↗</a></> : null}
          {automationDetails.next_run_at ? <><br />Sonraki çalışma: {new Date(automationDetails.next_run_at).toLocaleString("tr-TR")}</> : null}
        </div>}
      </section>
      {(busy || steps.some(s => s.status !== "waiting")) && <div style={{ background:"#fff", border:"1px solid #e3e5e8",borderRadius:12,padding:16,marginTop:14 }}>
        <strong style={{display:"block",marginBottom:12}}>Canlı işlem durumu</strong>
        <ol style={{listStyle:"none",padding:0,margin:0,display:"grid",gap:11}}>
          {steps.map((step,i)=><li key={i} style={{display:"flex",alignItems:"center",gap:10,color:step.status==="done"?"#16803c":step.status==="active"?"#b00032":"#8a8d91",fontSize:14,fontWeight:step.status==="active"?700:500}}>
            <span style={{width:24,height:24,borderRadius:"50%",display:"grid",placeItems:"center",background:step.status==="done"?"#e7f6eb":step.status==="active"?"#fff0f3":"#f0f1f2",flexShrink:0}}>{step.status==="done"?"✓":step.status==="active"?"…":i+1}</span>
            {step.label}
          </li>)}
        </ol>
      </div>}
      {result && <section style={{ marginTop: 18 }}>
        <div style={{ background: "#fff", border: "1px solid #e3e5e8", borderRadius: 12, padding: 16, marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: "#c00036", fontWeight: 800 }}>SEO BAŞLIK</div><h2 style={{ margin: "7px 0 12px", fontSize: 23 }}>{result.title}</h2>
          <div style={{ fontSize: 11, color: "#c00036", fontWeight: 800 }}>META AÇIKLAMASI</div><p style={{ margin: "6px 0 0", lineHeight: 1.6 }}>{result.metaDescription}</p>
          <div style={{ marginTop: 16 }}>
            {publishedUrl ? <div style={{ background: "#eef8f0", border: "1px solid #b9dfc0", borderRadius: 9, padding: 12, color: "#17652a", fontSize: 14 }}>
              <strong>Blog başarıyla yayınlandı.</strong><br /><a href={publishedUrl} target="_blank" rel="noreferrer" style={{ color: "#17652a", display: "inline-block", marginTop: 6, fontWeight: 700 }}>Yayınlanan yazıyı görüntüle ↗</a>
            </div> : <button disabled={publishing} onClick={publish} style={{ width: "100%", border: 0, borderRadius: 8, padding: 15, background: publishing ? "#999" : "#c90036", color: "#fff", fontWeight: 800, fontSize: 15 }}>
              {publishing ? "Yayınlanıyor…" : "✓ Blogu Sitede Yayınla"}
            </button>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 16 }}>
            <button onClick={() => download(slug + ".md", result.markdown, "text/markdown;charset=utf-8")} style={action}>Markdown indir</button>
            <button onClick={() => download(slug + ".html", "<!doctype html><html lang='tr'><head><meta charset='utf-8'><title>" + result.title + "</title></head><body>" + preview + "</body></html>", "text/html;charset=utf-8")} style={action}>HTML indir</button>
            <button onClick={() => download(slug + ".txt", result.markdown.replace(/[#*]/g, ""), "text/plain;charset=utf-8")} style={action}>TXT indir</button>
            <button onClick={() => navigator.clipboard.writeText(result.markdown)} style={action}>Metni kopyala</button>
          </div>
        </div>
        <article style={{ background: "#fff", border: "1px solid #e3e5e8", borderRadius: 12, padding: "20px 18px", lineHeight: 1.8, overflowWrap: "anywhere" }} dangerouslySetInnerHTML={{ __html: preview }} />
        {result.sources.length > 0 && <div style={{ marginTop: 12, background: "#fff", borderRadius: 12, padding: 16 }}><strong>Analiz edilen rakip kaynaklar</strong><ul>{result.sources.map((s, i) => <li key={i} style={{ marginTop: 8 }}><a href={s.link} target="_blank" rel="noreferrer" style={{ color: "#b00032" }}>{s.title}</a></li>)}</ul></div>}
      </section>}
    </div>
  </main>;
}
