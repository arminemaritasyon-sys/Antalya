import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const body = await req.json();
    const keywords = String(body.keywords ?? "").trim().slice(0, 500);
    const endpoint = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions";
    if (keywords.length < 2) return NextResponse.json({ error: "Konu kelimelerini gir." }, { status: 400 });

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "Qwen3-32B", temperature: 0.7, max_tokens: 5000,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Türkçe, Antalya odaklı ve 18 yaş üstü yetişkinlere hitap eden bir web sitesi için deneyimli SEO editörüsün. Turizmle sınırlı kalma: yetişkin sosyal yaşamı, partner uyumu, doğru kişiyi seçme, beklentileri açıkça konuşma, karşılıklı rıza, sınırlar, mahremiyet, güvenli buluşma, dolandırıcılıktan korunma, cinsel sağlık ve güvenli cinsellik hakkında saygılı, bilgilendirici ve pratik yazılar yazabilirsin. İlişki ve yetişkin konularında yargılayıcı, kadınları nesneleştiren veya ayrımcı dil kullanma; partnerleri karşılıklı tercihleri, uyum ve saygı üzerinden anlat. Açık pornografik tasvir, grafik cinsel eylem anlatımı, reşit olmayanlarla ilgili cinsel içerik, zorlama, şiddet, insan ticareti veya yasa dışı faaliyeti teşvik etme. Sağlık ve hukuk konusunda kesin tanı, garanti veya uydurma mevzuat verme; gerektiğinde uzman kaynağına yönlendir. Site ilanlarını veya hizmetleri tanıtman istenirse doğrulanmamış kişi, profil, fiyat veya hizmet bilgisi uydurma; gerçek kullanıcıların kendi tercih ve beklentilerini değerlendirmesine yardımcı ol. Turizm, şehir rehberi ve genel yaşam konuları da uygundur. İçerik faydalı, özgün, yaklaşık 700-1000 kelime olsun. Markdown kullan: giriş, 4-6 ## alt başlık, kısa paragraflar, gerektiğinde madde listeleri, 3 SSS ve sonuç. Ana hedef kelimeyi başlıkta ve girişte doğal kullan; anahtar kelime doldurma yapma. Sadece JSON döndür: title, excerpt, seo_title, seo_description, content, keywords alanları olsun. SEO başlığı 50-65, açıklama 140-170 karakter olsun. Görsel üretme ve görsel promptu hazırlama."
          },
          { role: "user", content: "Şu konu kelimelerinden okuyucuya gerçekten faydalı, Antalya bağlamına uygun bir blog hazırla: " + keywords + ". Güncel fiyat, saat, sağlık veya hukuk bilgisi uydurma." }
        ]
      }),
      signal: AbortSignal.timeout(50000)
    });
    if (!response.ok) {
      if (response.status === 429) return NextResponse.json({ error: "Ücretsiz AI servisi şu anda yoğun. Lütfen 1 dakika sonra tekrar dene." }, { status: 429 });
      return NextResponse.json({ error: "Ücretsiz AI servisi şu anda yanıt vermiyor. Biraz sonra tekrar dene." }, { status: 502 });
    }
    const data = await response.json();
    const rawResult = data.choices?.[0]?.message?.content;
    if (typeof rawResult !== "string") throw new Error("AI_EMPTY");
    const result = JSON.parse(rawResult);
    if (result.error) return NextResponse.json({ error: "Bu konu içerik aracının kapsamı dışında." }, { status: 400 });

    let contentText = String(result.content ?? "").slice(0, 30000);
    contentText = contentText.replace(/\[([^\]]+)\]\([^)]+\)/g, (match: string) => match.match(/^\[([^\]]+)\]/)?.[1] || "");
    contentText += "\n\n## İlgili sayfalar\n[Antalya ana sayfası](/) · [Blog arşivi](/blog)";

    return NextResponse.json({
      title: String(result.title ?? "").slice(0, 180),
      excerpt: String(result.excerpt ?? "").slice(0, 360),
      seo_title: String(result.seo_title ?? "").slice(0, 65),
      seo_description: String(result.seo_description ?? "").slice(0, 170),
      content: contentText,
      keywords: Array.isArray(result.keywords) ? result.keywords.map((x: unknown) => String(x).slice(0, 60)).slice(0, 12) : keywords.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 12)
    });
  } catch {
    return NextResponse.json({ error: "İçerik oluşturulamadı. Daha sonra tekrar dene." }, { status: 502 });
  }
}
