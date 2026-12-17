export type Listing = {
  slug: string;
  name: string;
  area: string;
  age: number;
  description: string;
  initials: string;
  tags: string[];
  featured?: boolean;
};

export const listings: Listing[] = [
  {
    slug: "ornek-profil-1",
    name: "Örnek Profil",
    area: "Lara",
    age: 25,
    description: "Profil sahibinin kendi onayladığı tanıtım metni burada yer alacak. Fotoğraflar ve iletişim bilgileri doğrulama ve açık rıza süreçlerinden sonra eklenecektir.",
    initials: "ÖP",
    tags: ["Lara", "Merkez"],
    featured: true
  },
  {
    slug: "ornek-profil-2",
    name: "Örnek Profil",
    area: "Konyaaltı",
    age: 27,
    description: "Bu alan profil sahibinin kendisi tarafından sağlanan kısa tanıtım bilgileri için ayrılmıştır.",
    initials: "ÖP",
    tags: ["Konyaaltı"]
  },
  {
    slug: "ornek-profil-3",
    name: "Örnek Profil",
    area: "Muratpaşa",
    age: 24,
    description: "Yayın öncesinde profil sahibinin 18 yaşından büyük olduğu, kimliği ve yayın izni doğrulanmalıdır.",
    initials: "ÖP",
    tags: ["Muratpaşa", "Merkez"]
  }
];
