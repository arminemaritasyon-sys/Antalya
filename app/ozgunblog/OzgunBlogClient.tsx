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
type Automation = {
  enabled: boolean;
  interval_minutes: number;
  keyword_index: number;
  keywords: string[];
  next_run_at: string | null;
  last_run_at: string | null;
  last_status: string;
  last_message: string;
  last_keyword: string;
  last_post_url: string;
  last_manual_at: string | null;
};

const AUTO_TOPICS = [
  "Antalya escort ilanları: profil bilgilerini değerlendirirken dikkat edilecek noktalar",
  "Antalya escort bayan aramalarında mahremiyet ve dijital güvenlik",
  "Antalya eskort aramalarında doğru bilgi ve açık iletişim",
  "Antalya escort rehberi: beklentileri netleştirme ve karşılıklı rıza",
  "Antalya escort ilanları: fotoğraf, açıklama ve güncellik kontrolü",
  "Antalya Lara bölgesi için yetişkinlere yönelik şehir ve ulaşım rehberi",
  "Muratpaşa Antalya yetişkin yaşam rehberi ve güvenli iletişim",
  "Konyaaltı bölgesinde ulaşım, konaklama ve kişisel güvenlik önerileri",
  "Antalya escort aramalarında sahte profil ve dolandırıcılık işaretleri",
  "Yetişkinler için çevrim içi mahremiyet: kişisel verileri koruma yolları",
  "Antalya escort ilanlarında şeffaf profil bilgisi neden önemlidir",
  "Yetişkin ilişkilerinde açık iletişim, sınırlar ve karşılıklı rıza",
  "Antalya'da güvenli buluşma planlarken dikkat edilecek pratik noktalar",
  "Dijital ortamda kişisel fotoğraf ve telefon numarası güvenliği",
  "Antalya escort aramalarında doğru beklenti yönetimi",
  "Yetişkinler için cinsel sağlık, korunma ve güvenilir bilgi kaynakları",
  "Antalya Lara, Muratpaşa ve Konyaaltı ulaşım karşılaştırması",
  "Antalya escort ilanları hakkında sık sorulan sorular ve yanıtları",
  "Çevrim içi tanışmalarda kimlik doğrulama ve güvenlik kontrol listesi",
  "Yetişkinler arasında saygılı iletişim ve kişisel sınırlar",
  "Antalya'da konaklama bölgeleri ve şehir içi ulaşım rehberi",
  "Antalya escort bayan aramalarında yanıltıcı vaatleri ayırt etme",
  "Dijital dolandırıcılığa karşı yetişkin kullanıcılar için güvenlik rehberi",
  "Mahremiyet odaklı çevrim içi iletişim için temel öneriler",
  "Antalya'da gece ulaşımı ve kişisel güvenlik hakkında bilmeniz gerekenler",
  "Yetişkin ilişkilerinde rıza, iletişim ve güven kavramları",
  "Antalya escort profillerinde açıklama ve iletişim bilgilerinin önemi",
  "İnternette yetişkinlere yönelik ilanları değerlendirirken kontrol listesi",
  "Antalya şehir rehberi: Lara, Kaleiçi, Muratpaşa ve Konyaaltı",
  "Yetişkinler için güvenli internet kullanımı ve hesap gizliliği",
  "Antalya escort aramalarında arama niyetine uygun bilgiye ulaşma",
  "Cinsel sağlık konusunda doğru bilgiye ulaşmak ve yanlış bilgiyi tanımak",
  "Antalya'da ziyaretçiler için ulaşım, konaklama ve bölge seçimi",
  "Antalya escort ilanlarında gerçekçi bilgi ve şeffaflık beklentisi",
  "Çevrim içi iletişimde dolandırıcılık şüphesinde atılacak adımlar",
  "Yetişkin kullanıcılar için güvenli buluşma öncesi kontrol listesi",
  "Antalya escort, eskort ve profil ilanı aramalarının farkları",
  "Antalya'da Lara ve Muratpaşa çevresinde şehir yaşamı rehberi",
  "Kişisel sınırlar ve mahremiyet: yetişkin iletişiminde temel ilkeler",
  "Antalya escort ilanları için sık sorulan güvenlik ve gizlilik soruları"
];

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

export default function OzgunBlogClient() {
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [automation, setAutomation] = useState<Automation | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [message, setMessage] = useState("");
  const [manualKeyword, setManualKeyword] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const [manualAvailableAt, setManualAvailableAt] = useState<number | null>(null);
  const [clock, setClock] = useState(Date.now());

  async function api(path: string, init: RequestInit = {}, secret = password) {
    return fetch(path, {
      ...init,
      headers: { ...(init.headers || {}), "x-blog-panel-password": secret },
      cache: "no-store",
    });
  }

  async function load(secret = password) {
    const [settingsResponse, postsResponse] = await Promise.all([
      api("/api/blog-panel/automation", {}, secret),
      api("/api/blog-panel/posts", {}, secret),
    ]);
    const settings = await settingsResponse.json();
    const articles = await postsResponse.json();
    if (!settingsResponse.ok) throw new Error(settings.error || "Otomasyon durumu alınamadı.");
    if (!postsResponse.ok) throw new Error(articles.error || "Blog listesi alınamadı.");

    const needsSetup = !settings.enabled ||
      !(settings.keywords || []).length ||
      Number(settings.interval_minutes) !== 144;

    if (needsSetup) {
      const startResponse = await api("/api/blog-panel/automation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          interval_minutes: 144,
          competitor_urls: [],
          keywords: AUTO_TOPICS,
          content_intensity: 35,
        }),
      }, secret);
      const started = await startResponse.json();
      if (!startResponse.ok) throw new Error(started.error || "Otomatik yayın başlatılamadı.");
      setAutomation(started);
      setMessage("Otomatik yayın sistemi etkinleştirildi. Bundan sonra günlük içerik üretimi sunucuda devam eder.");
    } else {
      setAutomation(settings);
      setMessage(settings.last_message || "Otomatik yayın sistemi çalışır durumda. Günde 10 makale, yaklaşık 2 saat 24 dakikalık aralıklarla planlanır.");
    }
    setManualAvailableAt(settings.last_manual_at ? new Date(settings.last_manual_at).getTime() + 10 * 60 * 1000 : null);
    setPosts(articles);
  }

  useEffect(() => {
    const saved = sessionStorage.getItem("antalya_blog_panel_session");
    if (saved) {
      setPassword(saved);
      load(saved).then(() => setUnlocked(true)).catch(() => {
        sessionStorage.removeItem("antalya_blog_panel_session");
      });
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      await load(password);
      sessionStorage.setItem("antalya_blog_panel_session", password);
      setUnlocked(true);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Giriş yapılamadı.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function createManual() {
    const keyword = manualKeyword.trim();
    if (keyword.length < 2 || manualBusy) return;
    setManualBusy(true);
    setMessage("“" + keyword + "” konusu için makale şimdi oluşturuluyor…");
    try {
      const response = await api("/api/blog-panel/manual-article", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword }),
      });
      const result = await response.json();
      if (result.nextAvailableAt) setManualAvailableAt(new Date(result.nextAvailableAt).getTime());
      if (!response.ok || !result.ok) throw new Error(result.error || "Makale oluşturulamadı.");
      setManualKeyword("");
      setMessage("Makale hemen oluşturuldu ve yayınlandı: " + result.url);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Manuel makale oluşturulamadı.");
    } finally {
      setManualBusy(false);
    }
  }

  async function refresh() {
    try {
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Yenileme başarısız.");
    }
  }

  if (!unlocked) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "#f4f0ed", fontFamily: "Arial,sans-serif" }}>
        <form onSubmit={login} style={{ width: "min(100%,390px)", background: "#fff", border: "1px solid #eee8e4", borderRadius: 18, padding: 26, boxShadow: "0 8px 24px rgba(45,25,25,.04)" }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 2, color: "#8b3149" }}>ANTALYA · OTOMATİK YAYIN</div>
          <h1 style={{ fontSize: 26, color: "#282321", margin: "10px 0 7px" }}>Özgün Blog Merkezi</h1>
          <p style={{ fontSize: 14, color: "#777", lineHeight: 1.5, margin: "0 0 18px" }}>Yönetici şifrenle giriş yap. Konu ve anahtar kelimeler sistem tarafından otomatik seçilir.</p>
          <input autoFocus type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Yönetici şifresi" style={input} />
          {loginError && <p role="alert" style={{ color: "#a52b42", fontSize: 13 }}>{loginError}</p>}
          <button disabled={loginBusy || !password} style={{ ...button, width: "100%", marginTop: 13 }}>{loginBusy ? "Kontrol ediliyor…" : "Panele gir"}</button>
        </form>
      </main>
    );
  }

  const published = posts.filter(post => post.status === "published");
  const completed = automation ? Math.min(automation.keyword_index, AUTO_TOPICS.length) : 0;
  const manualWait = manualAvailableAt ? Math.max(0, Math.ceil((manualAvailableAt - clock) / 1000)) : 0;
  const manualWaitLabel = manualWait > 0 ? `${Math.floor(manualWait / 60)} dk ${manualWait % 60} sn` : "";

  return (
    <main style={{ minHeight: "100vh", background: "#f4f0ed", color: "#282321", padding: "18px 12px 50px", fontFamily: "Arial,sans-serif" }}>
      <div style={{ maxWidth: 780, margin: "0 auto", display: "grid", gap: 14 }}>
        <header style={{ background: "#38262a", color: "#fff", borderRadius: 15, padding: "22px 20px" }}>
          <div style={{ fontSize: 10, letterSpacing: 2, fontWeight: 800, color: "#e6b9c4" }}>ANTALYA · İÇERİK YAYIN MOTORU</div>
          <h1 style={{ fontSize: 26, margin: "7px 0 5px" }}>Otomatik Özgün Blog</h1>
          <p style={{ margin: 0, fontSize: 13, color: "#e4d8d9", lineHeight: 1.55 }}>Konu araştırması, makale üretimi ve yayın takvimi arka planda otomatik yönetilir.</p>
        </header>

        <section style={{ background: "#fff", border: "1px solid #eee8e4", borderRadius: 14, padding: 18, display: "grid", gap: 13 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div>
              <div style={{ fontSize: 10, letterSpacing: 1.5, fontWeight: 800, color: "#8b3149" }}>YAYIN DURUMU</div>
              <h2 style={{ fontSize: 20, margin: "5px 0" }}>Günlük otomatik yayın</h2>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, borderRadius: 20, padding: "7px 11px", background: automation?.enabled ? "#e8f5ec" : "#f9e9e9", color: automation?.enabled ? "#26764a" : "#a52b42", fontSize: 12, fontWeight: 800 }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: "50%", background: automation?.enabled ? "#20a45a" : "#d43b45" }} />{automation?.enabled ? "AKTİF" : "PASİF"}</span>
          </div>
          <p style={{ color: "#716568", fontSize: 13, lineHeight: 1.6, margin: 0 }}>{message}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 9 }}>
            <div style={{ background: "#f7f3f1", borderRadius: 10, padding: 13 }}>
              <div style={{ color: "#887c79", fontSize: 11 }}>YAYINLANAN MAKALE</div>
              <strong style={{ fontSize: 24 }}>{published.length}</strong>
            </div>
            <div style={{ background: "#f7f3f1", borderRadius: 10, padding: 13 }}>
              <div style={{ color: "#887c79", fontSize: 11 }}>KONU HAVUZU</div>
              <strong style={{ fontSize: 24 }}>{completed}/{AUTO_TOPICS.length}</strong>
            </div>
          </div>
          <div style={{ background: "#eee8e4", borderRadius: 20, height: 7, overflow: "hidden" }}>
            <div style={{ height: "100%", width: (completed / AUTO_TOPICS.length * 100) + "%", background: "#7b263d", transition: "width .25s" }} />
          </div>
          <div style={{ fontSize: 12, color: "#716568", lineHeight: 1.6 }}>
            <div>Yayın hedefi: Günde 10 makale · yaklaşık 2 sa 24 dk arayla</div>
            <div>Son çalışma: {automation?.last_run_at ? new Date(automation.last_run_at).toLocaleString("tr-TR") : "Henüz çalışmadı"}</div>
            <div>Son konu: {automation?.last_keyword || "İlk yayın bekleniyor"}</div>
            <div>Sonraki yayın: {automation?.next_run_at ? new Date(automation.next_run_at).toLocaleString("tr-TR") : "Zamanlanıyor"}</div>
            {automation?.last_message && <div style={{ marginTop: 5 }}>Sistem notu: {automation.last_message}</div>}
          </div>
          <button onClick={() => void refresh()} style={{ ...button, background: "#fff", color: "#6b5558", border: "1px solid #e6deda" }}>Durumu yenile</button>
        </section>

        <section style={{ background: "#fff", border: "1px solid #eee8e4", borderRadius: 14, padding: 18, display: "grid", gap: 11 }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>Manuel makale oluştur</h2>
          <p style={{ color: "#777", fontSize: 13, lineHeight: 1.55, margin: 0 }}>Kendi anahtar kelimeni veya makale konunu yaz. Her manuel makaleden sonra 10 dakika bekleme süresi vardır. Sayaç, yeni manuel makale oluşturabileceğin zamanı gösterir.</p>
          <input value={manualKeyword} onChange={(event) => setManualKeyword(event.target.value)} maxLength={120} placeholder="Örn. Antalya escort otel buluşmalarında mahremiyet" style={input} />
          <button disabled={manualBusy || manualKeyword.trim().length < 2 || manualWait > 0} onClick={() => void createManual()} style={{ ...button, opacity: manualBusy || manualKeyword.trim().length < 2 || manualWait > 0 ? .55 : 1 }}>{manualBusy ? "Makale oluşturuluyor…" : manualWait > 0 ? `Tekrar oluştur: ${manualWaitLabel} sonra` : "Hemen makale oluştur"}</button>
          <div aria-live="polite" style={{ color: manualWait > 0 ? "#9a5a24" : "#26764a", fontSize: 12, fontWeight: 700 }}>{manualWait > 0 ? `Sonraki manuel makaleyi ${manualWaitLabel} sonra oluşturabilirsin.` : "Manuel makale oluşturma hakkın şu anda açık."}</div>
          <p style={{ color: "#8a7d79", fontSize: 11, lineHeight: 1.5, margin: 0 }}>Manuel istek doğrudan içerik üretimini başlatır; günlük otomatik yayın takviminden bağımsız çalışır. İçerikler yetişkinlere yönelik olabilir ancak grafik cinsel eylem tasviri içermez.</p>
        </section>

        <section style={{ background: "#fff", border: "1px solid #eee8e4", borderRadius: 14, padding: 18, display: "grid", gap: 9 }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>Otomatik konu stratejisi</h2>
          <p style={{ color: "#777", fontSize: 13, lineHeight: 1.55, margin: 0 }}>Antalya escort, Antalya escort bayan, Antalya eskort ve Antalya escort ilanları ana temaları; Lara, Muratpaşa ve Konyaaltı gibi bölgesel aramalarla desteklenir. Ek kelime girmen gerekmez.</p>
          <p style={{ color: "#777", fontSize: 12, lineHeight: 1.55, margin: 0 }}>Makaleler; mahremiyet, dijital güvenlik, açık iletişim, yetişkin sağlığı, bölgesel rehberler ve ilanları değerlendirirken dikkat edilecek noktalar gibi farklı açılardan hazırlanır. Grafik cinsel tasvir kullanılmaz.</p>
        </section>

        <section style={{ background: "#fff", border: "1px solid #eee8e4", borderRadius: 14, padding: 18, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div><h2 style={{ fontSize: 18, margin: 0 }}>Yayınlanan makaleler</h2><p style={{ fontSize: 12, color: "#888", margin: "4px 0 0" }}>{published.length} yazı yayında</p></div>
            <button onClick={() => void refresh()} style={{ ...button, padding: "9px 12px", background: "#fff", color: "#6b5558", border: "1px solid #e6deda" }}>Yenile</button>
          </div>
          {published.slice(0, 20).map(post => (
            <article key={post.id} style={{ borderTop: "1px solid #eee8e4", paddingTop: 10 }}>
              <a href={"/blog/" + post.slug} style={{ color: "#7b263d", fontWeight: 700, fontSize: 14, lineHeight: 1.45, textDecoration: "none" }}>{post.title}</a>
              <div style={{ color: "#8b817e", fontSize: 11, marginTop: 4 }}>{new Date(post.created_at).toLocaleDateString("tr-TR")} · {post.keywords?.slice(0, 3).join(", ")}</div>
            </article>
          ))}
          {!published.length && <p style={{ color: "#888", fontSize: 13 }}>İlk makale otomatik yayın takviminde hazırlanacak.</p>}
        </section>
      </div>
    </main>
  );
}
