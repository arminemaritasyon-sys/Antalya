"use client";
import { useEffect, useState } from "react";

type Settings = {
  enabled: boolean; interval_minutes: number; competitor_urls: string[]; keywords: string[];
  keyword_index: number; next_run_at: string | null; last_run_at: string | null;
  last_status: string; last_message: string; last_keyword: string; last_post_url: string;
};
const inputStyle: React.CSSProperties = { width:"100%", border:"1px solid #bfc4cb", borderRadius:6, padding:12, background:"#fff", color:"#222", font:"inherit", fontSize:14, resize:"vertical" };
const buttonStyle: React.CSSProperties = { border:"1px solid #a9002d", background:"#a9002d", color:"#fff", borderRadius:6, padding:"11px 15px", fontWeight:800, cursor:"pointer" };

export default function BlogAutomationPanel() {
  const [urlsText,setUrlsText]=useState("");
  const [keywordsText,setKeywordsText]=useState("");
  const [interval,setInterval]=useState(30);
  const [enabled,setEnabled]=useState(false);
  const [status,setStatus]=useState<Settings|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [loaded,setLoaded]=useState(false);

  async function load() {
    const response=await fetch("/api/admin/blog-automation",{cache:"no-store"});
    if(!response.ok) throw new Error("Otomasyon ayarları yüklenemedi. Yönetici oturumunu kontrol et.");
    const data:Settings=await response.json();
    setStatus(data); setUrlsText((data.competitor_urls||[]).join("\n"));
    setKeywordsText((data.keywords||[]).join("\n"));
    setInterval(data.interval_minutes||30); setEnabled(Boolean(data.enabled)); setLoaded(true);
  }
  useEffect(()=>{void load().catch(e=>{setMessage(e.message);setLoaded(true);});},[]);

  async function save(nextEnabled:boolean) {
    setBusy(true); setMessage("");
    try {
      const urls=urlsText.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
      const keywords=keywordsText.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
      const response=await fetch("/api/admin/blog-automation",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:nextEnabled,interval_minutes:interval,competitor_urls:urls,keywords})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Ayarlar kaydedilemedi.");
      setStatus(data); setEnabled(Boolean(data.enabled));
      setUrlsText((data.competitor_urls||[]).join("\n")); setKeywordsText((data.keywords||[]).join("\n"));
      setMessage(nextEnabled?"Ayarlar kaydedildi. Otomatik yayın sunucu zamanlayıcısına eklendi.":"Ayarlar kaydedildi.");
    } catch(e) { setMessage(e instanceof Error?e.message:"Bir hata oluştu."); }
    finally { setBusy(false); }
  }
  const statusLabel=!status?"Yükleniyor":status.last_status==="error"?"Son işlemde hata":status.enabled?"Otomasyon açık":status.last_status==="completed"?"Liste tamamlandı":"Otomasyon kapalı";

  return <section className="editor-panel" style={{marginBottom:14}}>
    <div className="panel-heading"><div><span>ARKA PLAN İÇERİK OTOMASYONU</span><h2>Otomatik blog yayınlama</h2></div><strong style={{color:enabled?"#187744":"#777",fontSize:12}}>{statusLabel}</strong></div>
    <p style={{color:"#646b74",fontSize:13,lineHeight:1.65,margin:"0 0 16px"}}>Rakip sayfalarını ve birden fazla anahtar kelimeyi kaydet. Otomasyonu açtığında her seçtiğin dakika aralığında sıradaki kelime için bir blog hazırlanıp yayınlanır. Sayfayı kapatsan da sunucu tarafında çalışır.</p>
    <label className="wide-label">Rakip siteler (isteğe bağlı, en fazla 5)
      <textarea rows={4} value={urlsText} onChange={e=>setUrlsText(e.target.value)} placeholder={"Her satıra bir rakip sayfa bağlantısı yaz.\nhttps://ornek.com/yazi\nhttps://ornek2.com/blog"} style={inputStyle}/>
    </label>
    <small style={{display:"block",color:"#777",margin:"-5px 0 14px"}}>0, 1, 2 veya istediğin kadar (en fazla 5) bağlantı ekleyebilirsin. Boş bırakırsan anahtar kelimelerden ve genel bilgiden yararlanılır.</small>
    <label className="wide-label">Anahtar kelimeler *
      <textarea rows={6} value={keywordsText} onChange={e=>setKeywordsText(e.target.value)} placeholder={"Her satıra bir anahtar kelime yaz.\nAntalya'da doğru partner seçimi\nAntalya yetişkinlere yönelik sosyal yaşam\nİlişkide uyum ve iletişim"} style={inputStyle}/>
    </label>
    <small style={{display:"block",color:"#777",margin:"-5px 0 14px"}}>Her satır veya virgül ayrı bir anahtar kelime olur. En fazla 100 kelime kaydedebilirsin.</small>
    <label className="wide-label">Blog oluşturma aralığı (dakika)
      <input type="number" min={1} max={1440} step={1} value={interval} onChange={e=>setInterval(Math.max(1,Math.min(1440,Number(e.target.value)||1)))} style={inputStyle}/>
    </label>
    <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:10}}>
      <button type="button" disabled={busy||!loaded} onClick={()=>void save(enabled)} style={buttonStyle}>{busy?"Kaydediliyor…":"Ayarları kaydet"}</button>
      {enabled
        ? <button type="button" disabled={busy||!loaded} onClick={()=>void save(false)} style={{...buttonStyle,background:"#555d66",borderColor:"#555d66"}}>Otomatiği durdur</button>
        : <button type="button" disabled={busy||!loaded} onClick={()=>void save(true)} style={{...buttonStyle,background:"#187744",borderColor:"#187744"}}>▶ Otomatiği başlat</button>}
    </div>
    <div style={{background:"#f5f6f8",border:"1px solid #d5d9de",padding:12,marginTop:14,fontSize:12,lineHeight:1.8}}>
      <strong>Çalışma durumu</strong><br/>{status?.last_message||"Henüz otomatik çalışma yapılmadı."}<br/>
      {status?.last_keyword&&<>Son anahtar kelime: <strong>{status.last_keyword}</strong><br/></>}
      {status?.last_run_at&&<>Son çalışma: {new Date(status.last_run_at).toLocaleString("tr-TR")}<br/></>}
      {status?.next_run_at&&enabled&&<>Sonraki kontrol: {new Date(status.next_run_at).toLocaleString("tr-TR")}<br/></>}
      {status?.last_post_url&&<a href={status.last_post_url} target="_blank" rel="noreferrer" style={{color:"#a9002d",fontWeight:700}}>Son yayınlanan blogu aç ↗</a>}
      {status?.enabled&&<div style={{marginTop:5,color:"#187744"}}>Sırada {Math.max(0,(status.keywords||[]).length-(status.keyword_index||0))} anahtar kelime var.</div>}
    </div>
    <p style={{fontSize:11,color:"#777",lineHeight:1.6,margin:"12px 0 0"}}>Her çalışmada bir blog hazırlanır. Liste tamamlandığında otomasyon kendiliğinden durur. Otomatik yayınlar da ana sayfa ve AMP sayfasındaki blog alanında görünür.</p>
    {message&&<p className="admin-message">{message}</p>}
  </section>;
}
