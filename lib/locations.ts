export const TURKEY_CITIES = [
  "Adana","Adıyaman","Afyonkarahisar","Ağrı","Aksaray","Amasya","Ankara","Antalya","Ardahan","Artvin","Aydın","Balıkesir","Bartın","Batman","Bayburt","Bilecik","Bingöl","Bitlis","Bolu","Burdur","Bursa","Çanakkale","Çankırı","Çorum","Denizli","Diyarbakır","Düzce","Edirne","Elazığ","Erzincan","Erzurum","Eskişehir","Gaziantep","Giresun","Gümüşhane","Hakkari","Hatay","Iğdır","Isparta","İstanbul","İzmir","Kahramanmaraş","Karabük","Karaman","Kars","Kastamonu","Kayseri","Kırıkkale","Kırklareli","Kırşehir","Kilis","Kocaeli","Konya","Kütahya","Malatya","Manisa","Mardin","Mersin","Muğla","Muş","Nevşehir","Niğde","Ordu","Osmaniye","Rize","Sakarya","Samsun","Şanlıurfa","Siirt","Sinop","Sivas","Şırnak","Tekirdağ","Tokat","Trabzon","Tunceli","Uşak","Van","Yalova","Yozgat","Zonguldak"
] as const;

export function locationSlug(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/ı/g,"i").normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}

export function normalizeCity(value?: string) {
  const raw = (value || "Antalya").trim();
  return TURKEY_CITIES.find(city => city.toLocaleLowerCase("tr-TR") === raw.toLocaleLowerCase("tr-TR")) || "Antalya";
}

export function normalizeDistrict(value?: string) {
  return (value || "").trim().replace(/^Antalya\s+/i,"").replace(/\s+/g," ");
}

export const MIN_LISTINGS_FOR_LOCATION_INDEX = 5;

export type LocationListing = { city?: string; district?: string; area?: string };

export function getIndexedLocationPaths(listings: LocationListing[]) {
  const cityCounts = new Map<string, number>();
  const districtCounts = new Map<string, number>();
  for (const listing of listings) {
    const citySlug = locationSlug(normalizeCity(listing.city));
    cityCounts.set(citySlug, (cityCounts.get(citySlug) || 0) + 1);
    const district = normalizeDistrict(listing.district || listing.area || "");
    if (!district) continue;
    const key = citySlug + "/" + locationSlug(district);
    districtCounts.set(key, (districtCounts.get(key) || 0) + 1);
  }
  const paths = new Set<string>();
  for (const [slug, count] of cityCounts) {
    if (count >= MIN_LISTINGS_FOR_LOCATION_INDEX) paths.add("/bolge/" + slug);
  }
  for (const [path, count] of districtCounts) {
    if (count >= MIN_LISTINGS_FOR_LOCATION_INDEX) paths.add("/bolge/" + path);
  }
  return paths;
}
