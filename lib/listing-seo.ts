import { neon } from "@neondatabase/serverless";
import type { Listing } from "@/app/data";

function clean(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/[\\u0000-\\u001f]/g, " ").replace(/\\s+/g, " ").trim().slice(0, 900);
}

export async function getOrCreateListingSeoIntro(item: Listing): Promise<string> {
  const cached = item.seoIntro?.trim() || "";
  if (cached.length >= 250) return cached;

  // Never call a slow external text-generation service during a visitor's page request.
  // Use a deterministic local fallback and persist it best-effort.
  const generated = fallbackIntro(item);
  if (process.env.DATABASE_URL) {
    try {
      const sql = neon(process.env.DATABASE_URL);
      await sql`UPDATE listings SET seo_intro=${generated} WHERE slug=${item.slug} AND (seo_intro IS NULL OR seo_intro='')`;
    } catch (error) {
      console.warn("[listing-seo] SEO intro cache write failed:", error instanceof Error ? error.message : "unknown");
    }
  }
  return generated;
}

function fallbackIntro(item: Listing): string {
  const city = clean(item.city || "Antalya");
  const district = clean(item.district || item.area || "Merkez");
  const name = clean(item.name);
  const age = item.age ? ` ${item.age} yaşındayım.` : "";
  const description = clean(item.description || "");
  const variants = [
    `Merhaba, ben ${name}. ${district} Escort arayışında profilime rastladıysan, Antalya'da sıcak bir merhaba ve keyifli bir sohbet için buradayım.${age} Kendimi aceleye gelmeyen, karşılıklı uyumun ve çekimin önemsendiği bir tanışmanın parçası olarak anlatmayı seviyorum. ${city} Escort aramalarında karşıma çıkanlarla önce sohbet ederek birbirimizi tanımak, beklentileri açıkça konuşmak isterim. ${description}`,
    `Selam, ben ${name}. ${city} ${district} Escort profilimde beni biraz daha yakından tanıyabilirsin.${age} İlk izlenimin, güzel bir sohbetin başlangıcı olmasını isterim; benim için nezaket, karşılıklı ilgi ve uyum her şeyden önce gelir. Antalya Escort ararken aradığın şey samimi bir iletişimse, merhaba demekten çekinme. ${description}`,
    `Merhaba, ben ${name}; ${district} Escort aramalarında yolun buraya düştüyse hoş geldin.${age} Bir tanışmayı özel kılanın yalnızca ilk bakış değil, sohbetin enerjisi ve karşılıklı çekim olduğuna inanıyorum. ${city} Escort profilimde kendimi doğal bir dille tanıtıyor, iletişimde açıklığa ve karşılıklı saygıya önem veriyorum. ${description}`
  ];
  const index = Array.from(item.slug).reduce((sum, char) => sum + char.charCodeAt(0), 0) % variants.length;
  return variants[index].replace(/\\s+/g, " ").trim().slice(0, 1400);
}
