import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { put } from "@vercel/blob";

export const runtime = "nodejs";
export const maxDuration = 60;
const blocked = /\b(escort|fuhuş|seks|sex|cinsel hizmet|yetişkin ilan)\b/i;

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ error: "AI bağlantısı için sunucuya OPENAI_API_KEY eklenmeli." }, { status: 503 });
  try {
    const { keywords: raw } = await req.json();
    const keywords = String(raw ?? "").trim().slice(0, 500);
    if (keywords.length < 2) return NextResponse.json({ error: "Konu kelimelerini gir." }, { status: 400 });
    if (blocked.test(keywords)) return NextResponse.json({ error: "Yalnızca genel yaşam, kültür, gezi, yemek, doğa ve şehir rehberi konuları kullanılabilir." }, { status: 400 });

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `Türkçe bağımsız bir şehir ve günlük yaşam rehberinin deneyimli SEO editörüsün. Yalnızca genel yaşam, kültür, gezi, yemek, doğa, tarih, ulaşım ve şehir rehberi konularında blog taslağı üret. Yetişkin hizmetleri, eskort, cinsel hizmet, flört/partner bulma, ilan tanıtımı veya bunlara yönlendirme içeren içerik üretme; böyle bir talep varsa {"error":"Bu konu desteklenmiyor"} döndür. Site ilanlarını veya ticari hizmetleri tanıtma, hiçbir ilana bağlantı verme, satış/rezervasyon çağrısı yazma. Güncel fiyat, saat veya mevzuat uydurma. SEO doğal olsun, anahtar kelime doldurma yapma. İçerik faydalı, özgün, en az 5 bölümden ve yaklaşık 700-1000 kelimeden oluşsun. Markdown kullan: giriş, ## alt başlıklar, kısa paragraflar, gerektiğinde madde listeleri ve sonuç. Ana hedef kelimeyi başlıkta ve girişte doğal kullan. Sadece JSON döndür: {"title":"","excerpt":"","seo_title":"","seo_description":"","content":"","keywords":[],"image_prompt":""}. SEO başlığı 50-65, açıklama 140-170 karakter olsun. image_prompt yazısız/logosuz, yatay kadrajda, Antalya ile ilgili kaliteli foto-gerçekçi editoryal kapak görselini tarif etsin.`
          },
          { role: "user", content: `Şu konu kelimelerinden okuyucuya gerçekten faydalı bir blog hazırla: ${keywords}. Makalenin sonunda yalnızca uygun olduğunda ana sayfa veya blog arşivine doğal bir iç bağlantı ekle; başka URL uydurma.` }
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

    let contentText = String(result.content ?? "").slice(0, 30000);
    // Remove model-provided URLs; append only verified first-party navigation targets.
    contentText = contentText.replace(/\[[^\]]+\]\([^)]+\)/g, (match) => match.match(/^\[([^\]]+)\]/)?.[1] || "");
    contentText += "\n\n## İlgili sayfalar\n[Antalya ana sayfası](/) · [Blog arşivi](/blog)";

    let coverImage = "";
    if (process.env.BLOB_READ_WRITE_TOKEN && result.image_prompt) {
      try {
        const imageResponse = await fetch("https://api.openai.com/v1/images/generations", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
            prompt: String(result.image_prompt).slice(0, 900),
            size: "1536x1024",
            quality: "medium",
            output_format: "png"
          }),
          signal: AbortSignal.timeout(50000)
        });
        if (imageResponse.ok) {
          const imageData = await imageResponse.json();
          const encoded = imageData.data?.[0]?.b64_json;
          if (encoded) {
            const uploaded = await put(`blog-covers/${Date.now()}-antalya.png`, new Blob([new Uint8Array(Buffer.from(encoded, "base64"))], { type: "image/png" }), {
              access: "public",
              token: process.env.BLOB_READ_WRITE_TOKEN
            });
            coverImage = uploaded.url;
          }
        } else {
          console.error("AI cover image failed:", imageResponse.status);
        }
      } catch (imageError) {
        console.error("AI cover image upload failed:", imageError);
      }
    }

    return NextResponse.json({
      title: String(result.title ?? "").slice(0, 180),
      excerpt: String(result.excerpt ?? "").slice(0, 360),
      seo_title: String(result.seo_title ?? "").slice(0, 65),
      seo_description: String(result.seo_description ?? "").slice(0, 170),
      content: contentText,
      keywords: Array.isArray(result.keywords) ? result.keywords.map((x: unknown) => String(x).slice(0, 60)).slice(0, 12) : keywords.split(/[,;]+/).map((x) => x.trim()).filter(Boolean).slice(0, 12),
      cover_image: coverImage,
      image_note: coverImage ? "" : "Kapak görseli oluşturulamadı. BLOB_READ_WRITE_TOKEN ve görsel üretim API erişimini kontrol et."
    });
  } catch {
    return NextResponse.json({ error: "İçerik oluşturulamadı. Daha sonra tekrar dene." }, { status: 502 });
  }
}
