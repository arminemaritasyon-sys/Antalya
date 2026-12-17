import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
export const runtime = "nodejs";
export const maxDuration = 60;
const blocked = /\b(escort|fuhuş|seks|sex|cinsel hizmet|yetişkin ilan)\b/i;

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ error: "AI bağlantısı için Vercel ortam değişkenlerine OPENAI_API_KEY eklenmeli." }, { status: 503 });
  try {
    const { keywords: raw } = await req.json();
    const keywords = String(raw ?? "").trim().slice(0, 500);
    if (keywords.length < 2) return NextResponse.json({ error: "Konu kelimelerini gir." }, { status: 400 });
    if (blocked.test(keywords)) return NextResponse.json({ error: "Yalnızca genel yaşam, kültür, gezi, yemek, doğa ve şehir rehberi konuları kullanılabilir." }, { status: 400 });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini", temperature: 0.7, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `Türkçe bağımsız bir şehir ve günlük yaşam rehberinin editörüsün. Yalnızca genel yaşam, kültür, gezi, yemek, doğa, tarih, ulaşım ve şehir rehberi konularında blog taslağı üret. Yetişkin hizmetleri, eskort, cinsel hizmet, flört/partner bulma, ilan tanıtımı veya bunlara yönlendirme içeren içerik üretme; böyle bir talep varsa {"error":"Bu konu desteklenmiyor"} döndür. Site ilanlarını veya ticari hizmetleri tanıtma, hiçbir ilana bağlantı verme, satış/rezervasyon çağrısı yazma. Güncel fiyat, saat veya mevzuat uydurma. SEO doğal olsun, anahtar kelime doldurma yapma. İçerik faydalı, özgün, en az 5 bölümden ve yaklaşık 700 kelimeden oluşsun. Markdown kullan. Sadece JSON döndür: {"title":"","excerpt":"","seo_title":"","seo_description":"","content":"","keywords":[]}. SEO başlığı en fazla 65, açıklama 170 karakter.` },
          { role: "user", content: `Şu konu kelimelerinden bilgilendirici bir blog hazırla: ${keywords}` }
        ]
      }),
      signal: AbortSignal.timeout(50000)
    });
    if (!response.ok) return NextResponse.json({ error: "AI servisi yanıt vermedi. API anahtarını ve kullanım limitini kontrol et." }, { status: 502 });
    const data = await response.json();
    const rawResult = data.choices?.[0]?.message?.content;
    if (typeof rawResult !== "string") throw new Error("AI_EMPTY");
    const result = JSON.parse(rawResult);
    if (result.error) return NextResponse.json({ error: "Bu konu içerik aracının kapsamı dışında." }, { status: 400 });
    if (blocked.test(`${result.title ?? ""} ${result.content ?? ""}`)) return NextResponse.json({ error: "Taslak içerik yayın kurallarına uymadığı için gösterilmedi." }, { status: 400 });
    return NextResponse.json({
      title: String(result.title ?? "").slice(0, 180),
      excerpt: String(result.excerpt ?? "").slice(0, 360),
      seo_title: String(result.seo_title ?? "").slice(0, 65),
      seo_description: String(result.seo_description ?? "").slice(0, 170),
      content: String(result.content ?? "").slice(0, 30000),
      keywords: Array.isArray(result.keywords) ? result.keywords.map((x: unknown) => String(x).slice(0, 60)).slice(0, 12) : []
    });
  } catch {
    return NextResponse.json({ error: "İçerik oluşturulamadı. Daha sonra tekrar dene." }, { status: 502 });
  }
}
