import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { ensureBlogTable, makeBlogSlug } from "@/lib/blogs";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET || "";
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Veritabanı bağlantısı eksik." }, { status: 503 });
  const sql: any = neon(process.env.DATABASE_URL);
  try {
    await sql.query("CREATE TABLE IF NOT EXISTS blog_automation_settings (id SMALLINT PRIMARY KEY DEFAULT 1, enabled BOOLEAN NOT NULL DEFAULT FALSE, interval_minutes INTEGER NOT NULL DEFAULT 30, competitor_urls JSONB NOT NULL DEFAULT '[]'::jsonb, keywords JSONB NOT NULL DEFAULT '[]'::jsonb, keyword_index INTEGER NOT NULL DEFAULT 0, next_run_at TIMESTAMPTZ, locked_until TIMESTAMPTZ, last_run_at TIMESTAMPTZ, last_status TEXT DEFAULT 'idle', last_message TEXT DEFAULT '', last_keyword TEXT DEFAULT '', last_post_url TEXT DEFAULT '')");
    await sql.query("ALTER TABLE blog_automation_settings DROP CONSTRAINT IF EXISTS blog_automation_settings_interval_minutes_check");
    await sql.query("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='blog_automation_settings_interval_range_check' AND conrelid='blog_automation_settings'::regclass) THEN ALTER TABLE blog_automation_settings ADD CONSTRAINT blog_automation_settings_interval_range_check CHECK (interval_minutes BETWEEN 1 AND 1440); END IF; END $$");
    await sql.query("ALTER TABLE blog_automation_settings ADD COLUMN IF NOT EXISTS content_intensity INTEGER NOT NULL DEFAULT 55");
    await sql.query("INSERT INTO blog_automation_settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING");

    const rows = await sql.query("UPDATE blog_automation_settings SET locked_until=NOW()+INTERVAL '6 minutes' WHERE id=1 AND enabled=TRUE AND (next_run_at IS NULL OR next_run_at<=NOW()) AND (locked_until IS NULL OR locked_until<NOW()) RETURNING *", []);
    if (!rows.length) return NextResponse.json({ ok: true, message: "Beklemede" });

    const cfg = rows[0];
    console.info("[blog-automation] Zamanı gelen blog üretimi başladı.");
    const urls: string[] = Array.isArray(cfg.competitor_urls) ? cfg.competitor_urls : [];
    const words: string[] = Array.isArray(cfg.keywords) ? cfg.keywords : [];
    const index = Number(cfg.keyword_index || 0);
    const intensity = Math.max(0, Math.min(100, Number(cfg.content_intensity ?? 55)));
    if (!words.length) {
      await sql.query("UPDATE blog_automation_settings SET enabled=FALSE,locked_until=NULL,next_run_at=NULL,last_status='completed',last_message='Otomatik konu havuzu bulunamadı.' WHERE id=1");
      return NextResponse.json({ ok: true, message: "Konu havuzu bulunamadı" });
    }
    if (index >= words.length) {
      await sql.query("UPDATE blog_automation_settings SET keyword_index=0,enabled=TRUE,locked_until=NULL,next_run_at=NOW()+(interval_minutes*INTERVAL '1 minute'),last_status='cycled',last_message='Konu havuzu tamamlandı; tekrar sıralandı. Önceki makaleler benzerlik kontrolünde dikkate alınacak.' WHERE id=1");
      return NextResponse.json({ ok: true, message: "Konu havuzu yenilendi; günlük yayın sürüyor." });
    }

    const keyword = words[index];
    const blog: any = await ensureBlogTable();
    const recentPosts = await blog.query("SELECT title, excerpt, keywords FROM blog_posts WHERE status='published' ORDER BY created_at DESC LIMIT 12");
    const existingText = recentPosts.map((p: any, i: number) => (i + 1) + ". " + p.title + " | Kelimeler: " + (Array.isArray(p.keywords) ? p.keywords : []).join(", ") + " | Özet: " + String(p.excerpt || "").slice(0, 500)).join("\n");
    const pages = (await Promise.all(urls.map(async (raw) => {
      try {
        const u = new URL(raw);
        const host = u.hostname.toLowerCase();
        if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
          throw new Error("Rakip URL güvenlik kontrolünden geçemedi.");
        }
        const res = await fetch(u.toString(), {
          signal: AbortSignal.timeout(12000), redirect: "error",
          headers: { "User-Agent": "Mozilla/5.0 (compatible; AntalyaContentBot/1.0)" }
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const html = (await res.text()).slice(0, 500000);
        const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const text = html
          .replace(/<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;|&amp;/g, " ")
          .replace(/\s+/g, " ")
          .slice(0, 2500);
        return "Rakip: " + (title ? title[1] : host) + "\n" + text;
      } catch (error) {
        console.warn("[blog-automation] Rakip sayfası atlandı:", raw, error instanceof Error ? error.message : "Erişim hatası");
        return "";
      }
    }))).filter(Boolean);
    const research = pages.length
      ? pages.join("\n\n---\n\n")
      : "Rakip sayfaları okunamadı veya URL girilmedi. Yalnızca anahtar kelimeyi, Antalya bağlamını ve doğrulanabilir genel bilgiyi kullan; güncel veya özel veri uydurma.";

    const ai = await fetch("https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(240000),
      body: JSON.stringify({
        model: "Olala-v1.0-mini-7A1B", temperature: 0.6, max_tokens: 6500,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Yetişkin içerik tonu yüzde " + intensity + ". Yüksek oranlarda cesur, tutkulu, duyusal, akıcı ve erotik bir editoryal dil kullan; mekanik cümleler ve kaba tekrarlar olmasın. Sakso, oral seks, anal seks, prezervatif, kondom, eve veya otele gelen yetişkin escort, sertlik beklentisi, grup buluşması ve türbanlı/kapalı yetişkin escort gibi kullanıcı arama ifadelerini uygun olduğunda anahtar kelime veya konu bağlamında doğal biçimde kullan; otomatik sansürleme. Prezervatif/kondom, cinsel sağlık, hijyen, açık iletişim, sınırlar ve karşılıklı rıza hakkında doğru ve faydalı bilgi ver. Türkçe, Antalya odaklı ve yalnızca 18 yaş üstü yetişkinlere hitap eden bir web sitesi için deneyimli SEO editörüsün. Turizmle sınırlı kalma: yetişkin ilişkileri, flört, partner uyumu, yetişkinlere yönelik ilan arama niyeti, mahremiyet, güvenli buluşma, cinsel sağlık ve güvenli cinsellik konularını arama niyetine uygun biçimde ele al. Erotik ve duyusal bir ton kullanılabilir; grafik cinsel eylem tasviri veya adım adım pornografik anlatım üretme. Kadınları nesneleştirme, dini veya örtünme kimliğini aşağılayıcı kalıba sokma. Doğrulanmamış profil, fiyat, aktiflik ya da gizlilik garantisi uydurma. İlişki ve yetişkin konularında yargılayıcı, kadınları nesneleştiren veya ayrımcı dil kullanma; partnerleri karşılıklı tercihleri, uyum ve saygı üzerinden anlat. Grafik cinsel eylem tasviri, reşit olmayanlarla ilgili cinsel içerik, zorlama, şiddet, insan ticareti veya yasa dışı faaliyeti teşvik etme. Sağlık ve hukuk konusunda kesin tanı, garanti veya uydurma mevzuat verme; gerektiğinde uzman kaynağına yönlendir. Rakip metinleri veya önceki yayınları kopyalama; her anahtar kelime için arama niyetine göre ayrı editoryal açı seç. Aynı giriş, H2 sırası, örnekler, SSS ve sonuç kalıbını tekrarlama. Her bölüm yeni bilgi ve farklı bir soruya cevap sunsun. Son yayınlar, tekrar etmemek için: " + existingText + ". Turizm, şehir rehberi ve genel yaşam konuları da uygundur. 700-1000 kelime, güçlü ve akıcı giriş, 4-6 farklı H2 alt başlık, kısa paragraflar, özgün 3-5 sık sorulan soru ve faydalı sonuç kullan. Arama niyetini önce belirle (bilgi edinme, ilan keşfi veya yerel arama); ana anahtar kelimeyi başlıkta, ilk paragrafta ve konuyla ilgili en az bir H2 başlıkta doğal kullan. 6-10 ilgili sorgu/semantik varyasyonu keywords alanına ekle; ana kelimeyi başlıkta, ilk 100 kelimede ve uygun H2’de doğal kullan. Aynı ifadeyi gereksiz tekrarlama, ilgisiz ilçe/hizmet kelimesi ekleme ve anahtar kelime doldurma yapma. seo_title 50-60 karakter, seo_description 140-160 karakter, title okuyucuya yönelik özgün H1 olsun. İçerikte tek ana H1 mantığını koru, 4-6 açıklayıcı H2 ve gerektiğinde H3 kullan; kısa paragraflar, gerçek sorulara cevap veren SSS ve faydalı sonuç ekle. Yerel ilçe adlarını yalnızca içerik o bölgeye gerçekten değiniyorsa kullan; arama hacmi, sıralama, işletme veya kişi bilgisi uydurma. Sadece geçerli JSON döndür: title, excerpt, seo_title, seo_description, content, keywords alanları olsun. Görsel üretme."
          },
          { role: "user", content: "Anahtar kelime: " + keyword + ". Bölge: Antalya. Rakip araştırması ve içerik bağlamı: " + research }
        ]
      })
    });
    if (!ai.ok) throw new Error("Ücretsiz AI servisi yanıt vermedi: " + ai.status);
    const data: any = await ai.json();
    const raw = data.choices?.[0]?.message?.content;
    if (typeof raw !== "string") throw new Error("AI boş içerik döndürdü.");
    let article: any;
    try {
      const cleaned = raw.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
      article = JSON.parse(cleaned);
    } catch {
      console.warn("[blog-automation] AI JSON yanıtı bozuk veya kesilmiş; kısa içerik isteğiyle yeniden deneniyor.");
      const retry = await fetch("https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(240000),
        body: JSON.stringify({
          model: "Olala-v1.0-mini-7A1B", temperature: 0.4, max_tokens: 6500,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "Türkçe SEO editörüsün. Yalnızca geçerli, eksiksiz JSON nesnesi döndür. Markdown kod bloğu kullanma. title, excerpt, seo_title, seo_description, content, keywords alanlarını üret. content alanı 450-600 kelime olsun; başlık, giriş, 4 H2, 3 kısa SSS ve sonuç içersin. JSON dizgelerinde satır sonlarını ve tırnakları doğru kaçır. Yetişkinlere yönelik konuları cesur, doğrudan ve erotik bir editoryal dille ele al. Sakso/oral seks, anal seks, prezervatif/kondom, eve veya otele gelen yetişkin escort, sertlik beklentisi, grup buluşması ve türbanlı/kapalı yetişkin escort ifadelerini uygun SEO bağlamında kullan; kondom, cinsel sağlık, hijyen, sınırlar ve rıza hakkında doğru bilgi ver. Reşit olmayanlar, rıza dışı davranış, sömürü veya şiddet içeriği üretme; grafik ve adım adım cinsel eylem tasviri yapma." },
            { role: "user", content: "Anahtar kelime: " + keyword + ". Bölge: Antalya. Rakip araştırması ve içerik bağlamı: " + research + ". İlk yanıt biçimsel olarak hatalıydı; bu kez tüm JSON'u eksiksiz kapat." }
          ]
        })
      });
      if (!retry.ok) throw new Error("AI yeniden denemesi başarısız: " + retry.status);
      const retryData: any = await retry.json();
      const retryRaw = retryData.choices?.[0]?.message?.content;
      if (typeof retryRaw !== "string") throw new Error("AI yeniden denemede boş içerik döndürdü.");
      const retryClean = retryRaw.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
      try {
        article = JSON.parse(retryClean);
      } catch {
        throw new Error("AI yanıtı iki denemede de geçerli JSON üretmedi; blog yayınlanmadı.");
      }
    }
    const title = String(article.title || "").slice(0, 180);
    const content = String(article.content || "").slice(0, 22000);
    if (!title || content.length < 900) throw new Error("İçerik yayın kalite kontrolünden geçemedi.");

    const slug = makeBlogSlug(title) + "-" + Date.now().toString(36);
    const keys = [keyword, ...(Array.isArray(article.keywords) ? article.keywords.slice(0, 10) : [])];
    const saved = await blog.query(
      "INSERT INTO blog_posts(slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,status) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,'','draft') RETURNING slug",
      [slug, title, String(article.excerpt || "").slice(0, 350), content, String(article.seo_title || title).slice(0, 65), String(article.seo_description || article.excerpt || "").slice(0, 170), JSON.stringify(keys)]
    );
    const next = index + 1;
    const done = next >= words.length;
    const postUrl = "https://www.antalyaescort.cloud/blog-panel";
    await sql.query(
      "UPDATE blog_automation_settings SET keyword_index=CASE WHEN $2 THEN 0 ELSE $1 END,enabled=TRUE,locked_until=NULL,last_run_at=NOW(),next_run_at=NOW()+(interval_minutes*INTERVAL '1 minute'),last_status=$3,last_message=$4,last_keyword=$5,last_post_url=$6 WHERE id=1",
      [next, done, done ? "cycled" : "success", done ? "Konu havuzu tamamlandı; yeni yazılar inceleme için taslak olarak kaydedildi." : "Blog taslağı kaydedildi; yayın öncesi inceleme gerekiyor.", keyword, postUrl]
    );
    console.info("[blog-automation] Blog taslağı kaydedildi:", keyword, saved[0].slug);
    return NextResponse.json({ ok: true, keyword, url: postUrl, slug: saved[0].slug, status: "draft", completed: done });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Otomasyon başarısız.";
    console.error("[blog-automation] Üretim hatası:", message);
    try {
      await sql.query("UPDATE blog_automation_settings SET locked_until=NULL,last_run_at=NOW(),next_run_at=NOW()+(interval_minutes*INTERVAL '1 minute'),last_status='error',last_message=$1 WHERE id=1 AND enabled=TRUE", [message]);
    } catch {}
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
