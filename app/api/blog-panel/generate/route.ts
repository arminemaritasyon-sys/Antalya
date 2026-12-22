import { authorized } from "@/lib/blog-access";
import { makeBlogSlug } from "@/lib/blog-format";
import { getPublishedBlogs } from "@/lib/blogs";

export const runtime = "nodejs";
export const maxDuration = 60;

const reply = (error: string, status: number) => Response.json({error},{status});
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0,max);


// Never trust a model-generated destination. Invalid links become plain text;
// do not guess a replacement URL from a slug on an unrelated domain.
function sanitizeGeneratedLinks(content: string, allowed: Set<string>): string {
  return content
    .replace(/!?\[([^\]\n]+)\]\(\s*(?:<([^>\n]+)>|([^\s)\n]+))(?:\s+["'][^"'\n]*["'])?\s*\)/g,
      (_match, label: string, wrapped: string | undefined, bare: string | undefined) => {
        const target = wrapped || bare || "";
        return allowed.has(target) ? "[" + label + "](" + target + ")" : label;
      })
    .replace(/<https?:\/\/[^>\s]+>/gi, "")
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>\]\)]+/gi, "");
}

export async function POST(req: Request) {
  if (!authorized(req)) return reply("Panel oturumu geçersiz.",401);
  const key = process.env.OPENAI_API_KEY;
  if (!key) return reply("AI makale oluşturucu için OPENAI_API_KEY sunucu ortam değişkeni tanımlanmalı.",503);
  try {
    const input = await req.json();
    const focus = text(input.focus || "Antalya escort",80);
    const existing = Array.isArray(input.existing) ? input.existing.slice(0,80).map((p:Record<string,unknown>)=>({
      title:text(p.title,180),excerpt:text(p.excerpt,360),content:text(p.content,800)
    })) : [];
    const published = await getPublishedBlogs();
    const validPaths = new Set(["/", "/blog", ...published.map(post => "/blog/" + post.slug)]);
    const links = Array.isArray(input.links) ? input.links.slice(0,20).filter((l:Record<string,unknown>)=>l && typeof l.url==="string" && validPaths.has(l.url)).map((l:Record<string,unknown>)=>({title:text(l.title,180),url:l.url})) : [];
    const response = await fetch("https://api.openai.com/v1/chat/completions",{
      method:"POST",signal:AbortSignal.timeout(50000),
      headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({
        model:process.env.OPENAI_ARTICLE_MODEL || "gpt-4.1-mini",
        temperature:0.85,
        response_format:{type:"json_object"},
        messages:[
          {role:"system",content:`Türkçe yazan profesyonel editörsün. Yalnızca geçerli JSON nesnesi döndür. Yetişkin okurlara yönelik dikkat çekici ancak açık cinsel eylem anlatımı, pornografik betimleme ve uydurma profil/ilan içermeyen özgün, bilgilendirici içerik yaz. SEO puanını uydurma, sıralama garantisi verme. Önceki yazıların başlıklarını, paragraflarını, açılışlarını ve yapılarını kopyalama. Anahtar kelimeleri doğal kullan, tekrarlarla doldurma. Tek bir özgün konu seç ve somut fayda sağla. Makale metni Markdown olsun: H1 yazma (editör başlığı H1), en az 3 adet ## H2, uygun ### H3 ve 2+ kısa paragraf kullan. Paragraflar 100 kelimeyi geçmesin. İçerik yaklaşık 650-900 kelime olsun. Yalnızca sağlanan gerçek iç bağlantılardan en az birini Markdown olarak ekle. Görsel üretme, cover_image ve cover_alt boş olsun. JSON anahtarları: title,excerpt,content,seo_title,seo_description,focus,tags,slug. Başlık benzersiz; excerpt 70-220 karakter ve ilk paragrafla aynı değil; seo_title 20-50 karakter (site şablonu " | Antalya" ekliyor); seo_description 100-155 karakter; tags virgülle ayrılmış en fazla 8 ifade; slug Türkçe ASCII kısa ve benzersiz. Anahtar ifade başlık veya seo_title içinde ve içerikte doğal geçsin.`},
          {role:"user",content:JSON.stringify({focus,relatedKeywords:["Antalya eskort","Konyaaltı escort","Lara escort","Kepez escort","Alanya escort","Manavgat escort"],existing,availableLinks:links,request:"Öncekilerden farklı, özgün, arama niyetine uygun yeni makale hazırla."})}
        ]
      })
    });
    if (!response.ok) return reply("AI hizmeti yanıt vermedi ("+response.status+").",502);
    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return reply("AI yanıtı boş geldi.",502);
    const parsed = JSON.parse(raw);
    const title = text(parsed.title,180), content = sanitizeGeneratedLinks(text(parsed.content,30000), new Set<string>(links.map((link: {url: string}) => link.url)));
    if (!title || content.length < 1000) return reply("Oluşturulan makale yetersiz. Tekrar deneyin.",502);
    let slug = makeBlogSlug(text(parsed.slug,100) || title);
    const existingSlugs = new Set(Array.isArray(input.existing) ? input.existing.map((p:Record<string,unknown>)=>String(p.slug)) : []);
    if (existingSlugs.has(slug)) slug = makeBlogSlug(slug+"-"+Date.now().toString(36));
    return Response.json({article:{
      title,content,slug,excerpt:text(parsed.excerpt,360),
      seo_title:text(parsed.seo_title,65),seo_description:text(parsed.seo_description,170),
      focus,tags:text(parsed.tags,650),cover_image:"",cover_alt:""
    }},{headers:{"Cache-Control":"no-store"}});
  } catch(e) {
    return reply(e instanceof Error && e.name==="TimeoutError" ? "AI isteği zaman aşımına uğradı." : "Makale oluşturulamadı. Tekrar deneyin.",502);
  }
}
