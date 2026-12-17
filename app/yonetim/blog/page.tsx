"use client";
import { useEffect, useState } from "react";
import "../../admin.css";

type Post = {
  id: number; slug: string; title: string; excerpt: string; content: string;
  seo_title: string; seo_description: string; keywords: string[]; cover_image: string;
  status: "draft" | "published"; created_at: string;
};
type Draft = {
  title: string; excerpt: string; content: string; seo_title: string;
  seo_description: string; keywords: string; cover_image: string;
};
const empty: Draft = { title: "", excerpt: "", content: "", seo_title: "", seo_description: "", keywords: "", cover_image: "" };

export default function BlogAdmin() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState<Draft>(empty);
  const [keywordInput, setKeywordInput] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [imageNote, setImageNote] = useState("");
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [apiKey, setApiKey] = useState("");

  async function load() {
    const response = await fetch("/api/admin/blogs", { cache: "no-store" });
    if (response.status === 401) { setAuthorized(false); return; }
    if (!response.ok) throw new Error("Blog kayıtları yüklenemedi.");
    setPosts(await response.json());
    setAuthorized(true);
  }
  useEffect(() => { void load().catch((error) => setMessage(error.message)); }, []);

  function reset() {
    setEditing(null);
    setDraft(empty);
    setKeywordInput("");
    setImageNote("");
  }
  function edit(post: Post) {
    setEditing(post.id);
    setKeywordInput((post.keywords || []).join(", "));
    setDraft({
      title: post.title, excerpt: post.excerpt, content: post.content,
      seo_title: post.seo_title || "", seo_description: post.seo_description || "",
      keywords: (post.keywords || []).join(", "), cover_image: post.cover_image || ""
    });
    setImageNote("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function generate() {
    if (!keywordInput.trim()) { setMessage("Önce hedef kelimeleri yaz."); return; }
    if (needsApiKey && !apiKey.trim()) { setMessage("Devam etmek için OpenAI API anahtarını gir."); return; }
    setGenerating(true); setMessage(""); setImageNote("");
    try {
      const response = await fetch("/api/admin/blogs/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords: keywordInput, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) })
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.needsApiKey) setNeedsApiKey(true);
        throw new Error(data.error || "AI taslağı oluşturulamadı.");
      }
      setNeedsApiKey(false);
      setApiKey("");
      setDraft({
        title: data.title || "", excerpt: data.excerpt || "", content: data.content || "",
        seo_title: data.seo_title || "", seo_description: data.seo_description || "",
        keywords: (data.keywords || []).join(", "), cover_image: data.cover_image || ""
      });
      setKeywordInput((data.keywords || []).join(", ") || keywordInput);
      setImageNote(data.image_note || "");
      setMessage("SEO taslağı hazır. İstersen metni düzenleyip yayınlayabilirsin.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "AI işlemi başarısız.");
    } finally { setGenerating(false); }
  }

  async function save(status: "draft" | "published") {
    if (!draft.title.trim() || !draft.content.trim()) { setMessage("Başlık ve içerik gerekli. Önce yapay zekâ ile taslak oluştur."); return; }
    setBusy(true); setMessage("");
    try {
      const body = {
        ...draft,
        keywords: (draft.keywords || keywordInput).split(/[,;\\n]+/).map((word) => word.trim()).filter(Boolean).slice(0, 12),
        status
      };
      const response = await fetch("/api/admin/blogs", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { ...body, id: editing } : body)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kaydedilemedi.");
      setMessage(status === "published" ? "Blog yayınlandı." : "Blog taslak olarak kaydedildi.");
      reset();
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Kayıt başarısız.");
    } finally { setBusy(false); }
  }

  async function remove(id: number) {
    if (!confirm("Bu blog yazısı kalıcı olarak silinsin mi?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/blogs", {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Silinemedi.");
      setPosts((current) => current.filter((post) => post.id !== id));
      if (editing === id) reset();
      setMessage("Blog silindi.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Silme başarısız.");
    } finally { setBusy(false); }
  }

  if (authorized === false) return <main className="admin-login"><div className="login-panel"><h1>Yönetici girişi gerekli</h1><p>Blog yönetimi için önce ana yönetim panelinden giriş yap.</p><a href="/yonetim">Yönetim paneline dön →</a></div></main>;

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <div className="admin-brand">A<span>•</span></div><strong>ANTALYA</strong><small>YÖNETİM MERKEZİ</small>
        <nav><a href="/yonetim">▦ Genel Bakış</a><a className="selected" href="/yonetim/blog">✎ Blog yönetimi</a><a href="/yonetim#editor">＋ İlan ekle</a></nav>
        <div className="sidebar-bottom"><a href="/blog" target="_blank">Blog sayfasını aç ↗</a><a href="/yonetim">Panele dön</a></div>
      </aside>
      <section className="admin-main">
        <header className="admin-top"><div><span>İÇERİK / BLOG</span><h1>Blog yönetimi</h1></div><a className="refresh-btn" href="/blog" target="_blank">Blogu görüntüle ↗</a></header>
        <div className="admin-stats">
          <div><span>TOPLAM YAZI</span><b>{posts.length}</b></div>
          <div><span>YAYINDA</span><b>{posts.filter((post) => post.status === "published").length}</b></div>
          <div><span>TASLAK</span><b>{posts.filter((post) => post.status === "draft").length}</b></div>
        </div>
        <div className="admin-columns">
          <form className="editor-panel" onSubmit={(event) => { event.preventDefault(); void save("draft"); }}>
            <div className="panel-heading"><div><span>YAPAY ZEKÂ DESTEKLİ EDİTÖR</span><h2>{editing ? "Blog yazısını düzenle" : "Yeni blog oluştur"}</h2></div>{editing && <button type="button" className="text-btn" onClick={reset}>Yeni yazı</button>}</div>
            <label className="wide-label">Hedef kelimeler *<textarea rows={3} maxLength={500} value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} placeholder="Örn: Antalya gezilecek yerler, Kaleiçi, Antalya plajları" /></label>
            <p style={{ margin: "4px 0 14px", color: "#777", fontSize: 13 }}>Virgülle veya alt alta yaz. Başlık, makale, SEO başlığı, açıklama ve anahtar kelimeler otomatik hazırlanır.</p>
            {needsApiKey && <div className="seo-box" style={{ marginBottom: 14 }}>
              <label className="wide-label">OpenAI API anahtarı *
                <input type="password" autoComplete="off" spellCheck={false} value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="sk-…" />
              </label>
              <small>Sunucu anahtarı bulunamadığı için senden isteniyor. Bu anahtar kaydedilmez; yalnızca bu blog oluşturma isteğinde kullanılır. Sayfadan ayrıldığında alan temizlenir.</small>
            </div>}
            <button type="button" disabled={generating || busy} onClick={() => void generate()}>{generating ? "Yapay zekâ yazıyı hazırlıyor…" : "✦ Yapay zekâ ile blog oluştur"}</button>
            {draft.title && <>
              <div className="seo-box" style={{ marginTop: 22 }}>
                <div className="panel-heading"><div><span>OTOMATİK HAZIRLANAN İÇERİK</span><h3>Yayın öncesi kontrol</h3></div></div>
                {draft.cover_image && <img src={draft.cover_image} alt="Blog kapak görseli" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, marginBottom: 14 }} />}
                <label className="wide-label">Blog başlığı<input required maxLength={180} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
                <label className="wide-label">Kısa özet<textarea rows={2} maxLength={360} value={draft.excerpt} onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })} /></label>
                <label className="wide-label">Makale<textarea required rows={18} maxLength={30000} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></label>
                <small>SEO başlığı, meta açıklaması ve kelimeler otomatik kaydedilir; ayrıca doldurman gerekmez.</small>
                {imageNote && <small style={{ display: "block", marginTop: 8 }}>{imageNote}</small>}
              </div>
              <div className="form-actions">
                <button type="button" disabled={busy} onClick={() => void save("published")}>{busy ? "Kaydediliyor…" : "Yayınla"}</button>
                <button type="submit" disabled={busy} className="cancel-btn">{busy ? "Kaydediliyor…" : "Taslak kaydet"}</button>
              </div>
            </>}
            {message && <p className="admin-message">{message}</p>}
          </form>
          <section className="listing-panel">
            <div className="panel-heading"><div><span>İÇERİK ARŞİVİ</span><h2>Blog yazıları</h2></div><b>{posts.length} kayıt</b></div>
            {posts.length === 0 ? <p className="empty-list">Henüz blog yazısı yok.</p> : <div className="admin-listings">{posts.map((post) => <article key={post.id}>
              <div className="list-thumb">{post.cover_image ? <img src={post.cover_image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span>✎</span>}</div>
              <div className="list-info"><strong>{post.title}</strong><small>/{post.slug}</small><em className={post.status === "published" ? "status-live" : "status-draft"}>{post.status === "published" ? "YAYINDA" : "TASLAK"}</em></div>
              <div className="list-actions"><button type="button" onClick={() => edit(post)}>Düzenle</button><button type="button" className="delete-btn" disabled={busy} onClick={() => void remove(post.id)}>Sil</button></div>
            </article>)}</div>}
          </section>
        </div>
      </section>
    </main>
  );
}
