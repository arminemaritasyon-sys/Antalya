import { neon } from "@neondatabase/serverless";
import type { Listing } from "@/app/data";

function clean(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 900);
}

export async function getOrCreateListingSeoIntro(item: Listing): Promise<string> {
  const expectedGreeting = `Merhaba, ben ${clean(item.name)}.`;
  const alternateGreeting = `Selam, ben ${clean(item.name)}.`;
  const isValidIntro = (value: string) => (value.startsWith(expectedGreeting) || value.startsWith(alternateGreeting)) && value.length >= 250;
  const cachedIntro = item.seoIntro?.trim() || "";
  if (isValidIntro(cachedIntro)) return cachedIntro;
  if (!process.env.DATABASE_URL) return fallbackIntro(item);
  const sql = neon(process.env.DATABASE_URL);
  await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_intro TEXT NOT NULL DEFAULT ''`;
  const city = clean(item.city || "Antalya");
  const district = clean(item.district || item.area || "Merkez");
  const name = clean(item.name);
  const facts = clean(item.description || "");
  const prompt = `Türkçe yazan deneyimli bir SEO metin yazarısın. 18 yaşından büyük yetişkin bir profil için birinci tekil şahıs ağzından, doğal, cesur, flörtöz, baştan çıkarıcı ama grafik olmayan tanıtım yazısı üret. İlk cümle mutlaka "Merhaba, ben ${name}." olsun. Sonraki cümlede "${district} Escort" ve "${city} Escort" arama ifadelerinden uygun olanları doğal kullan. Yaklaşık 110-150 kelime yaz. Bu profil için farklı bir anlatım açısı ve özgün cümle yapısı seç; klişe SEO şablonu, liste, başlık, madde işareti, teknik site dili, "ilan sahibi", "fotoğraf sayısı", "profil ayrıntıları" ifadeleri kullanma. Duyusal ve iddialı bir ton kullan; yakınlık, çekim, merak, özel bir sohbet ve uyum hissi verebilirsin, ancak açık/grafik cinsel eylem anlatma. Yalnızca verilen gerçekleri kullan; hizmet, fiziksel özellik, konumda bulunma, fiyat, müsaitlik veya garanti uydurma. Yaş: ${item.age || "belirtilmemiş"}. İlan açıklamasından doğrulanmış bilgi: ${facts || "Ek bilgi verilmedi."}. Profil adı: ${name}. Şehir: ${city}. İlçe: ${district}. Bu metin başka ilanların metinlerinden farklı olmalı. Sadece tanıtım metnini döndür.`;
  let generated = "";
  try {
    const response = await fetch("https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(22000),
      body: JSON.stringify({
        model: "Olala-v1.0-mini-7A1B",
        temperature: 0.95,
        max_tokens: 420,
        messages: [
          { role: "system", content: "Yalnızca istenen özgün Türkçe tanıtım metnini üret. 18+ yetişkinler dışında cinsel içerik yok. Grafik tasvir yok. Tekrarlanan şablonlardan kaçın." },
          { role: "user", content: prompt }
        ]
      })
    });
    if (response.ok) {
      const data = await response.json();
      generated = clean(String(data.choices?.[0]?.message?.content || ""));
    } else {
      console.warn("[listing-seo] AI sağlayıcısı yanıt vermedi:", response.status);
    }
  } catch (error) {
    console.warn("[listing-seo] AI üretimi başarısız:", error instanceof Error ? error.message : "unknown");
  }
  if (!generated || generated.length < 250 || !isValidIntro(generated)) generated = fallbackIntro(item);
  const saved = await sql`UPDATE listings SET seo_intro=${generated} WHERE slug=${item.slug} AND (seo_intro IS NULL OR seo_intro='' OR seo_intro=${cachedIntro}) RETURNING seo_intro`;
  if (saved.length) return String(saved[0].seo_intro);
  const existing = await sql`SELECT seo_intro FROM listings WHERE slug=${item.slug} LIMIT 1`;
  const stored = String(existing[0]?.seo_intro || "");
  return isValidIntro(stored) ? stored : generated;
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
