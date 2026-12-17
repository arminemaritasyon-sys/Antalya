import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
function decodeXml(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
async function research(topic: string, region: string) {
  const query = encodeURIComponent(topic + " " + region);
  const response = await fetch("https://news.google.com/rss/search?q=" + query + "&hl=tr&gl=TR&ceid=TR:tr", {
    headers: { "User-Agent": "AntalyaVitrinBlogResearch/1.0" },
    signal: AbortSignal.timeout(12000),
    cache: "no-store"
  });
  if (!response.ok) return [];
  const xml = await response.text();
  return Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, 7).map((match) => {
    const title = decodeXml(match[1].match(/<title>([\s\S]*?)<\/title>/)?.[1] || "").replace(/<[^>]+>/g, "").trim();
    const link = decodeXml(match[1].match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
    return { title, link };
  }).filter((item) => item.title && /^https?:\/\//.test(item.link));
}
async function gemini(prompt: string, apiKey: string) {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      model: "gemini-3.5-flash-lite",
      input: prompt,
      store: false,
    }),
    signal: AbortSignal.timeout(50000),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "Gemini Interactions API isteği başarısız oldu.");
  }
  const output = Array.isArray(data?.steps)
    ? data.steps
        .filter((step: { type?: string }) => step.type === "model_output")
        .flatMap((step: { content?: { type?: string; text?: string }[] }) => step.content || [])
        .filter((part: { type?: string; text?: string }) => part.type === "text" && part.text)
        .map((part: { text: string }) => part.text)
        .join("\\n")
    : "";
  if (!output.trim()) {
    throw new Error("Gemini boş yanıt verdi. Lütfen tekrar dene.");
  }
  return output.trim();
}

export async function POST(request: NextRequest) {
  const configuredPassword = process.env.ADMIN_PASSWORD;
  const suppliedPassword = request.headers.get("x-blog-panel-password") || "";
  if (!configuredPassword) return NextResponse.json({ error: "Yönetici şifresi yapılandırılmamış. Vercel ADMIN_PASSWORD değişkenini kontrol et." }, { status: 503 });
  if (!suppliedPassword || !safeEqual(suppliedPassword, configuredPassword)) return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "GEMINI_API_KEY bulunamadı. Vercel Production değişkenlerini kontrol et." }, { status: 503 });

  try {
    const body = await request.json();
    const topic = String(body.topic || "").trim().slice(0, 180);
    const region = String(body.region || "Türkiye").trim().slice(0, 80);
    if (topic.length < 3) return NextResponse.json({ error: "En az 3 karakterlik bir konu gir." }, { status: 400 });

    const sources = await research(topic, region).catch(() => []);
    const sourceText = sources.length
      ? sources.map((s: { title: string; link: string }, i: number) => (i + 1) + ". " + s.title + " — " + s.link).join("\n")
      : "Bu sorguda Google News RSS kaynağı bulunamadı. Güncel haber bilgisi uydurma; genel ve zamana dayanıklı bilgi kullan.";

    const outline = await gemini(
      "Türkçe SEO içerik editörü gibi davran. Konu: " + topic + ". Bölge: " + region + ". Kaynakları yalnızca destekledikleri ölçüde kullan:\n" + sourceText + "\nHedef arama niyetini belirle ve H1, H2, H3 başlıklarından oluşan ayrıntılı, tekrar etmeyen içerik planı üret. Kaynakta olmayan güncel iddia ekleme.",
      apiKey
    );
    const draft = await gemini(
      "Türkçe uzman blog yazarı olarak aşağıdaki plana göre en az 1800 kelimelik özgün, yararlı ve doğal bir blog yazısı hazırla. Konu: " + topic + ". Bölge: " + region + ".\nPLAN:\n" + outline + "\nARAŞTIRMA KAYNAKLARI:\n" + sourceText + "\nArama niyetine doğrudan cevap ver; anahtar kelimeyi doğal kullan; giriş, açıklayıcı H2/H3 bölümleri, pratik öneriler ve sonuç ekle. Anahtar kelime doldurma yapma. Kaynakların desteklemediği tarih, fiyat, istatistik veya yerel işletme bilgisi uydurma. Markdown kullan.",
      apiKey
    );
    const finalText = await gemini(
      "Kıdemli SEO editörü ve son okuma uzmanı olarak aşağıdaki Türkçe yazıyı düzenle. Anlamı koru; tekrarları azalt; başlık hiyerarşisini düzelt; dil bilgisi ve okunabilirliği iyileştir. En üstte şu formatta SEO alanları ver: SEO_TITLE: ... ve META_DESCRIPTION: ... Sonra tam yazıyı Markdown olarak ver. Başlık 60, meta açıklaması 160 karakteri aşmasın. Yazıyı özetleyip kısaltma.\n\n" + draft,
      apiKey
    );
    const title = finalText.match(/SEO_TITLE:\s*(.+)/i)?.[1]?.trim() || topic;
    const metaDescription = finalText.match(/META_DESCRIPTION:\s*(.+)/i)?.[1]?.trim() || (topic + " hakkında kapsamlı bilgiler, öneriler ve pratik ipuçları.");
    const markdown = finalText.replace(/^SEO_TITLE:.*\n?/im, "").replace(/^META_DESCRIPTION:.*\n?/im, "").trim();
    return NextResponse.json({ title, metaDescription, markdown, sources }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Beklenmeyen bir hata oluştu.";
    return NextResponse.json({ error: message.slice(0, 400) }, { status: 502 });
  }
}
