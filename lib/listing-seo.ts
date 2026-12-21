import type { Listing } from "@/app/data";

function clean(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);
}

/**
 * Prefer copy actually supplied for the profile. Do not invent a first-person
 * persona or repeat location keywords just to lengthen the page.
 */
export async function getOrCreateListingSeoIntro(item: Listing): Promise<string> {
  const savedIntro = clean(item.seoIntro || "");
  if (savedIntro.length >= 80) return savedIntro;

  const description = clean(item.description || "");
  if (description.length >= 40) return description;

  const city = clean(item.city || "Antalya");
  const district = clean(item.district || item.area || "Merkez");
  const name = clean(item.name || "Profil");

  return `${name} adlı profil kaydı ${district}, ${city} konum bilgisiyle yayınlanmıştır. Bu sayfada ilan sahibinin sağladığı temel profil bilgileri ve görseller yer alır. Bilgilerin güncelliğini ve doğruluğunu doğrudan ilan sahibiyle teyit edin.`;
}
