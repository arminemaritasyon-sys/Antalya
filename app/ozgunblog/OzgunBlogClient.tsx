"use client";

import { useEffect, useState } from "react";

type Post = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  keywords: string[];
  status: "draft" | "published";
  created_at: string;
};

const input: React.CSSProperties = {
  width: "100%", border: "1px solid #ded8d4", borderRadius: 10,
  padding: "13px 14px", fontSize: 15, color: "#272321",
  background: "#fff", outline: "none",
};
const button: React.CSSProperties = {
  border: 0, borderRadius: 10, padding: "13px 16px",
  background: "#7b263d", color: "#fff", fontWeight: 700,
  fontSize: 14, cursor: "pointer",
};
const lines = (value: string) =>
  Array.from(new Set(value.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)));

export default function OzgunBlogClient() {
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [keywords, setKeywords] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [publishedCount, setPublishedCount] = useState(0);

  async function api(path: string, init: RequestInit = {}, secret = password) {
    return fetch(path, {
      ...init,
      headers: { ...(init.headers || {}), "x-blog-panel-password": secret },
      cache: "no-store",
    });
  }

  async function loadPosts(secret = password) {
    const response = await api("/api/blog-panel/posts", {}, secret);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Blog listesi alınamadı.");
    setPosts(data);
  }

  useEffect(() => {
    const saved = sessionStorage.getItem("antalya_blog_panel_session");
    if (saved) {
      setPassword(saved);
      loadPosts(saved).then(() => setUnlocked(true)).catch(() => {
        sessionStorage.removeItem("antalya_blog_panel_session");
      });
    }
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      await loadPosts(password);
      sessionStorage.setItem("antalya_blog_panel_session", password);
      setUnlocked(true);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Giriş yapılamadı.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function generateAndPublish() {
    const topics = lines(keywords);
    if (!topics.length) {
      setMessage("Lütfen en az bir anahtar kelime gir.");
      return;
    }
    if (topics.length > 12) {
      setMessage("Tek seferde en fazla 12 anahtar kelime kullanabilirsin.");
      return;
    }

    setRunning(true);
    setMessage("");
    setPublishedCount(0);
    let published = 0;
    const history = posts
      .filter((post) => post.status === "published")
      .slice(0, 15)
      .map((post) => ({
        title: post.title,
        keywords: post.keywords || [],
        excerpt: post.excerpt || "",
      }));

    try {
      for (let index = 0; index < topics.length; index++) {
        const topic = topics[index];
        setProgress((index + 1) + "/" + topics.length + " · “" + topic + "” için özgün konu planı ve makale hazırlanıyor…");

        const response = await api("/api/blog-generator/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic,
            intensity: 55,
            competitors: [],
            existingArticles: history,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Yapay zekâ makale oluşturamadı.");
        }
        const reader = response.body?.getReader();
        if (!reader) throw new Error("Yapay zekâ yanıt akışı alınamadı.");

        const decoder = new TextDecoder();
        let buffer = "";
        let generated: any = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";
          for (const eventText of events) {
            const dataLine = eventText.split("\n").find((line) => line.startsWith("data: "));
            if (!dataLine) continue;
            const event = JSON.parse(dataLine.slice(6));
            if (event.type === "step" && event.message) {
              setProgress((index + 1) + "/" + topics.length + " · " + event.message);
            }
            if (event.type === "error") throw new Error(event.error || "Makale üretilemedi.");
            if (event.type === "result") generated = event.result;
          }
        }

        if (!generated?.title || !generated?.markdown) {
          throw new Error("“" + topic + "” için tamamlanmış makale alınamadı.");
        }

        setProgress((index + 1) + "/" + topics.length + " · Makale kaydediliyor ve yayına alınıyor…");
        const articleContent = generated.markdown + "\n\n## İlgili sayfalar\n[Antalya ana sayfası](/) · [Diğer rehber yazıları](/blog)";
        const save = await api("/api/blog-panel/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: generated.title,
            excerpt: generated.excerpt || generated.markdown.replace(/^#+.*$/gm, "").slice(0, 320),
            content: articleContent,
            seo_title: generated.seoTitle || generated.title,
            seo_description: generated.metaDescription || "",
            keywords: Array.isArray(generated.keywords) ? generated.keywords : [topic],
            status: "published",
          }),
        });
        const saved = await save.json();
        if (!save.ok) throw new Error(saved.error || "Makale veritabanına kaydedilemedi.");

        published++;
        setPublishedCount(published);
        history.unshift({
          title: generated.title,
          keywords: Array.isArray(generated.keywords) ? generated.keywords : [topic],
          excerpt: generated.excerpt || generated.markdown.slice(0, 500),
        });
      }

      setMessage(topics.length + " makale özgün şekilde oluşturuldu ve yayınlandı. Ana sayfadaki ilanların altında listelenecek.");
      setKeywords("");
      await loadPosts();
    } catch (error) {
      setMessage((published ? published + " makale yayınlandı. " : "") +
        (error instanceof Error ? error.message : "İşlem tamamlanamadı."));
      await loadPosts().catch(() => undefined);
    } finally {
      setRunning(false);
      setProgress("");
    }
  }

  if (!unlocked) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "#f4f0ed", fontFamily: "Arial,sans-serif" }}>
        <form onSubmit={login} style={{ width: "min(100%,390px)", background: "#fff", border: "1px solid #eee8e4", borderRadius: 18, padding: 26, boxShadow: "0 8px 24px rgba(45,25,25,.04)" }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 2, color: "#8b3149" }}>ANTALYA · ÖZGÜN İÇERİK</div>
          <h1 style={{ fontSize: 26, color: "#282321", margin: "10px 0 7px" }}>Özgün Blog Paneli</h1>
          <p style={{ fontSize: 14, color: "#777", lineHeight: 1.5, margin: "0 0 18px" }}>Yönetici şifrenle giriş yap.</p>
          <input autoFocus type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Yönetici şifresi" style={input} />
          {loginError && <p role="alert" style={{ color: "#a52b42", fontSize: 13 }}>{loginError}</p>}
          <button disabled={loginBusy || !password} style={{ ...button, width: "100%", marginTop: 13 }}>{loginBusy ? "Kontrol ediliyor…" : "Panele gir"}</button>
        </form>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f4f0ed", color: "#282321", padding: "18px 12px 50px", fontFamily: "Arial,sans-serif" }}>
      <div style={{ maxWidth: 780, margin: "0 auto", display: "grid", gap: 14 }}>
        <header style={{ background: "#38262a", color: "#fff", borderRadius: 15, padding: "22px 20px" }}>
          <div style={{ fontSize: 10, letterSpacing: 2, fontWeight: 800, color: "#e6b9c4" }}>ANTALYA · İÇERİK YAYIN MASASI</div>
          <h1 style={{ fontSize: 26, margin: "7px 0 5px" }}>Özgün Blog Üretimi</h1>
          <p style={{ margin: 0, fontSize: 13, color: "#e4d8d9", lineHeight: 1.55 }}>Her anahtar kelime için ayrı konu planı ve özgün makale oluştur.</p>
        </header>

        <section style={{ background: "#fff", border: "1px solid #eee8e4", borderRadius: 14, padding: 18, display: "grid", gap: 13 }}>
          <div>
            <h2 style={{ fontSize: 19, margin: "0 0 5px" }}>Anahtar kelimeler</h2>
            <p style={{ color: "#777", fontSize: 13, lineHeight: 1.5, margin: 0 }}>Her satıra bir anahtar kelime veya farklı makale konusu yaz. Her biri için ayrı blog hazırlanır.</p>
          </div>
          <textarea rows={7} value={keywords} onChange={(event) => setKeywords(event.target.value)} disabled={running} placeholder={"Antalya escort rehberi\nAntalya'da güvenli buluşma\nMuratpaşa yetişkin yaşam rehberi\nPartner uyumu ve iletişim"} style={{ ...input, minHeight: 150, resize: "vertical", lineHeight: 1.6 }} />
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, color: "#887c79", fontSize: 12 }}>
            <span>{lines(keywords).length} konu hazır</span>
            <span>En fazla 12 makale / işlem</span>
          </div>
          <button disabled={running || !lines(keywords).length} onClick={() => void generateAndPublish()} style={{ ...button, width: "100%", background: running ? "#8c777d" : "#26764a", padding: "15px 16px", fontSize: 15 }}>
            {running ? "Makaleler sırayla hazırlanıyor…" : "✦ Başlat ve blogları yayınla"}
          </button>
          {progress && <div role="status" style={{ background: "#f7f3f1", borderRadius: 9, padding: 12, fontSize: 13, color: "#6b5558", lineHeight: 1.5 }}>{progress}</div>}
          {message && <div role="status" style={{ background: "#f7f3f1", borderRadius: 9, padding: 12, fontSize: 13, color: "#6b5558", lineHeight: 1.5 }}>{message}</div>}
          {publishedCount > 0 && <div style={{ fontSize: 12, color: "#26764a", fontWeight: 700 }}>{publishedCount} makale yayınlandı.</div>}
          <p style={{ fontSize: 11, color: "#8a7e7a", lineHeight: 1.5, margin: 0 }}>Önceki yayınlar başlık, anahtar kelime ve özetleriyle karşılaştırılır. Aynı konu açısı ve başlık kalıbı tekrarlanmamaya çalışılır. İçerikler yayınlanmadan önce editoryal kontrol önerilir.</p>
        </section>

        <section style={{ background: "#fff", border: "1px solid #eee8e4", borderRadius: 14, padding: 18, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div><h2 style={{ fontSize: 18, margin: 0 }}>Yayınlanan makaleler</h2><p style={{ fontSize: 12, color: "#888", margin: "4px 0 0" }}>{posts.filter((post) => post.status === "published").length} yazı yayında</p></div>
            <button onClick={() => void loadPosts().catch((error) => setMessage(error.message))} style={{ ...button, padding: "9px 12px", background: "#fff", color: "#6b5558", border: "1px solid #e6deda" }}>Yenile</button>
          </div>
          {posts.filter((post) => post.status === "published").slice(0, 20).map((post) => (
            <article key={post.id} style={{ borderTop: "1px solid #eee8e4", paddingTop: 10 }}>
              <a href={"/blog/" + post.slug} style={{ color: "#7b263d", fontWeight: 700, fontSize: 14, lineHeight: 1.45, textDecoration: "none" }}>{post.title}</a>
              <div style={{ color: "#8b817e", fontSize: 11, marginTop: 4 }}>{new Date(post.created_at).toLocaleDateString("tr-TR")} · {post.keywords?.slice(0, 3).join(", ")}</div>
            </article>
          ))}
          {!posts.some((post) => post.status === "published") && <p style={{ color: "#888", fontSize: 13 }}>Henüz yayınlanmış makale yok.</p>}
        </section>
      </div>
    </main>
  );
}
