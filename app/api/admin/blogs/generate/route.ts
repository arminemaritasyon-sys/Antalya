import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const maxDuration = 60;
const blocked = /\\b(escort|fuhuş|seks|sex|cinsel hizmet|yetişkin ilan)\\b/i;

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const body = await req.json();
    const keywords = String(body.keywords ?? "").trim().slice(0, 500);
    // Anonymous OVHcloud AI Endpoints free lane; no account or API key required.
    const endpoint = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions";
    if (keywords.length < 2) return NextResponse.json({ error: "Konu kelimelerini gir." }, { status: 400 });
    if (blocked.test(keywords)) return NextResponse.json({ error: "Yalnızca genel yaşam, kültür, gezi, yemek, doğa ve şehir rehberi konuları kullanılabilir." }, { status: 400 });

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "Qwen3-32B",
        temperature: 0.7,
        max_tokens: 5000,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `Türkçe bağımsız bir şehir ve günlük yaşam rehberinin deneyimli SEO editörüsün. Yalnızca genel yaşam, kültür, gezi, yemek, doğa, tarih, ulaşım ve şehir rehberi konularında blog taslağı üret. Yetişkin hizmetleri, eskort, cinsel hizmet, flört/partner bulma, ilan tanıtımı veya bunlara yönlendirme içeren içerik üretme; böyle bir talep varsa {"error":"Bu konu desteklenmiyor"} döndür. Site ilanlarını veya ticari hizmetleri tanıtma, hiçbir ilana bağlantı verme, satış/rezervasyon çağrısı yazma. Güncel fiyat, saat veya mevzuat uydurma. SEO doğal olsun, anahtar kelime doldurma yapma. İçerik faydalı, özgün, en az 5 bölümden ve yaklaşık 700-1000 kelimeden oluşsun. Markdown kullan: giriş, ## alt başlıklar, kısa paragraflar, gerektiğinde madde listeleri ve sonuç. Ana hedef kelimeyi başlıkta ve girişte doğal kullan. Sadece JSON döndür: {"title":"","excerpt":"","seo_title":"","seo_description":"","content":"","keywords":[]}. SEO başlığı 50-65, açıklama 140-170 karakter olsun. Görsel üretme ve görsel promptu hazırlama.`
          },
          { role: "user", content: `Şu konu kelimelerinden okuyucuya gerçekten faydalı bir blog hazırla: ${keywords}. Makalenin sonunda yalnızca uygun olduğunda ana sayfa veya blog arşivine doğal bir iç bağlantı ekle; başka URL uydurma.` }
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
    if (blocked.test(`${result.title ?? ""} ${result.content ?? ""}`)) return NextResponse.json({ error: "Taslak içerik yayın kurallarına uymadığı için gösterilmedi." }, { status: 400 });

    let contentText = String(result.content ?? "").slice(0, 30000);
    contentText = contentText.replace(/\\[[^\\]]+\\]\\([^)]+\\)/g, (match) => match.match(/^\\[([^\\]]+)\\]/)?.[1] || "");
    contentText += "\\n\\n## İlgili sayfalar\\n[Antalya ana sayfası](/) · [Blog arşivi](/blog)";

    return NextResponse.json({
      title: String(result.title ?? "").slice(0, 180),
      excerpt: String(result.excerpt ?? "").slice(0, 360),
      seo_title: String(result.seo_title ?? "").slice(0, 65),
      seo_description: String(result.seo_description ?? "").slice(0, 170),
      content: contentText,
      keywords: Array.isArray(result.keywords) ? result.keywords.map((x: unknown) => String(x).slice(0, 60)).slice(0, 12) : keywords.split(/[,;]+/).map((x) => x.trim()).filter(Boolean).slice(0, 12),
    });
  } catch {
    return NextResponse.json({ error: "İçerik oluşturulamadı. Daha sonra tekrar dene." }, { status: 502 });
  }
}
