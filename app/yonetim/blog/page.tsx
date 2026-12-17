"use client";
import { useEffect, useState } from "react";
import "../../admin.css";
import BlogAutomationPanel from "./AutomationPanel";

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
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  async function load() {
    const response = await fetch("/api/admin/blogs", { cache: "no-store" });
    if (response.status === 401) { setAuthorized(false); return; }
    if (!response.ok) throw new Error("Blog kayıtları yüklenemedi.");
    setPosts(await response.json());
    setAuthorized(true);
  }
  useEffect(() => { void load().catch(error => setMessage(error.message)); }, []);

  function edit(post: Post) {
    setEditing(post.id);
    setDraft({
      title: post.title, excerpt: post.excerpt, content: post.content,
      seo_title: post.seo_title || "", seo_description: post.seo_description || "",
      keywords: (post.keywords || []).join(", "), cover_image: post.cover_image || ""
    });
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() { setEditing(null); setDraft(empty); setMessage(""); }

  async function save(status: "draft" | "published") {
    if (!editing) return;
    if (!draft.title.trim() || !draft.content.trim()) { setMessage("Başlık ve içerik boş bırakılamaz."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/blogs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing, ...draft,
          keywords: draft.keywords.split(/[,;\\n]+/).map(word => word.trim()).filter(Boolean).slice(0, 12),
          status
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Blog güncellenemedi.");
      reset();
      await load();
      setMessage(status === "published" ? "Blog güncellendi ve yayında." : "Blog taslak olarak kaydedildi.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Kaydetme başarısız.");
    } finally { setBusy(false); }
  }

  async function remove(id: number) {
    if (!confirm("Bu blog yazısı kalıcı olarak silinsin mi?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/blogs", {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Silinemedi.");
      setPosts(current => current.filter(post => post.id !== id));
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
        <nav><a href="/yonetim">Genel Bakış</a><a className="selected" href="/yonetim/blog">Blog yönetimi</a><a href="/yonetim#editor">İlan ekle</a></nav>
        <div className="sidebar-bottom"><a href="/blog" target="_blank" rel="noreferrer">Blog sayfasını aç ↗</a><a href="/yonetim">Panele dön</a></div>
      </aside>
      <section className="admin-main">
        <header className="admin-top"><div><span>İÇERİK YÖNETİMİ</span><h1>Blog yönetimi</h1></div><a className="refresh-btn" href="/blog" target="_blank" rel="noreferrer">Blogu görüntüle ↗</a></header>

        <BlogAutomationPanel />

        <div className="admin-stats">
          <div><span>TOPLAM YAZI</span><b>{posts.length}</b></div>
          <div><span>YAYINDA</span><b>{posts.filter(post => post.status === "published").length}</b></div>
          <div><span>TASLAK</span><b>{posts.filter(post => post.status === "draft").length}</b></div>
        </div>

        {editing !== null && <section className="editor-panel" style={{ marginBottom: 14 }}>
          <div className="panel-heading"><div><span>YAZI DÜZENLEME</span><h2>Blog içeriğini düzenle</h2></div><button type="button" className="text-btn" onClick={reset}>Kapat</button></div>
          <label className="wide-label">Başlık<input value={draft.title} maxLength={180} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
          <label className="wide-label">Kısa açıklama<textarea rows={2} value={draft.excerpt} maxLength={360} onChange={event => setDraft({ ...draft, excerpt: event.target.value })} /></label>
          <label className="wide-label">Makale içeriği<textarea rows={16} value={draft.content} maxLength={30000} onChange={event => setDraft({ ...draft, content: event.target.value })} /></label>
          <label className="wide-label">SEO başlığı<input value={draft.seo_title} maxLength={65} onChange={event => setDraft({ ...draft, seo_title: event.target.value })} /></label>
          <label className="wide-label">SEO açıklaması<textarea rows={2} value={draft.seo_description} maxLength={170} onChange={event => setDraft({ ...draft, seo_description: event.target.value })} /></label>
          <label className="wide-label">Anahtar kelimeler<input value={draft.keywords} onChange={event => setDraft({ ...draft, keywords: event.target.value })} /></label>
          <label className="wide-label">Kapak görseli bağlantısı<input value={draft.cover_image} onChange={event => setDraft({ ...draft, cover_image: event.target.value })} /></label>
          <div className="form-actions">
            <button type="button" disabled={busy} onClick={() => void save("published")}>{busy ? "Kaydediliyor…" : "Kaydet ve yayında tut"}</button>
            <button type="button" disabled={busy} className="cancel-btn" onClick={() => void save("draft")}>Taslağa al</button>
          </div>
        </section>}

        <section className="listing-panel">
          <div className="panel-heading"><div><span>YAYIN VE TASLAKLAR</span><h2>Blog yazıları</h2></div><b>{posts.length} kayıt</b></div>
          {posts.length === 0 ? <p className="empty-list">Henüz blog yazısı yok.</p> : <div className="admin-listings">{posts.map(post => <article key={post.id}>
            <div className="list-thumb">{post.cover_image ? <img src={post.cover_image} alt="" /> : <span>✎</span>}</div>
            <div className="list-info"><strong>{post.title}</strong><small>/{post.slug}</small><em className={post.status === "published" ? "status-live" : "status-draft"}>{post.status === "published" ? "YAYINDA" : "TASLAK"}</em></div>
            <div className="list-actions"><button type="button" disabled={busy} onClick={() => edit(post)}>Düzenle</button><button type="button" className="delete-btn" disabled={busy} onClick={() => void remove(post.id)}>Sil</button>{post.status === "published" && <a href={"/blog/" + post.slug} target="_blank" rel="noreferrer">Görüntüle ↗</a>}</div>
          </article>)}</div>}
        </section>
        {message && <p className="admin-message">{message}</p>}
      </section>
    </main>
  );
}
