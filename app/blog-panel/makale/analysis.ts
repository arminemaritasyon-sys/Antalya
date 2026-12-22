import type { BlogPost } from "@/lib/blogs";

export type Fields = Pick<BlogPost, "title" | "content" | "excerpt" | "seo_title" | "seo_description" | "cover_image" | "cover_alt" | "slug"> & {
  focus: string; tags: string;
};

function words(value: string) {
  return value.normalize("NFC").toLocaleLowerCase("tr-TR")
    .replace(/\]\(\/[^)]*\)/g, "]").match(/[\p{L}\p{N}]+/gu) || [];
}

const normalized = (text: string) => words(text).join(" ");

// Compare contiguous seven-word sequences, not just topic keywords.
function phrases(tokens: string[]) {
  const set = new Set<string>();
  for (let i = 0; i + 7 <= tokens.length; i++) set.add(tokens.slice(i, i + 7).join(" "));
  return set;
}

export function indexPosts(posts: BlogPost[]) {
  return posts.map(post => {
    const tokens = words(post.content);
    return {
      title: post.title, titleKey: normalized(post.title), text: tokens.join(" "),
      phrases: phrases(tokens), meta: normalized(post.seo_description || post.excerpt),
    };
  });
}

export function compare(content: string, index: ReturnType<typeof indexPosts>) {
  const tokens = words(content);
  const text = tokens.join(" ");
  const samples = phrases(tokens);
  let match = "", similarity = 0;
  if (text) for (const article of index) {
    if (article.text === text) return { similarity: 100, match: article.title, count: tokens.length };
    if (tokens.length < 30) continue;
    let shared = 0;
    for (const key of samples) if (article.phrases.has(key)) shared++;
    const pct = Math.round(100 * shared / samples.size);
    if (pct > similarity) {
      similarity = pct;
      match = article.title;
    }
  }
  return { similarity, match, count: tokens.length };
}

export function analyze(f: Fields, index: ReturnType<typeof indexPosts>, comparison: ReturnType<typeof compare>, allowed: Set<string>) {
  const title = normalized(f.title), focus = normalized(f.focus);
  const seo = (f.seo_title.trim() || f.title.trim());
  const description = f.seo_description.trim() || f.excerpt.trim();
  const sameTitle = !!title && index.some(p => p.titleKey === title);
  const meta = normalized(description), summary = normalized(f.excerpt), content = normalized(f.content);
  const sameMeta = !!meta && index.some(p => p.meta === meta);
  const hasFocus = (value: string) => !!focus && (" " + value + " ").includes(" " + focus + " ");
  const rows = f.content.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const paragraphs = rows.filter(line => !/^(?:#{1,3}\s|H[123]\s*:|[-*]\s|\d+\.\s)/i.test(line) && words(line).length > 0);
  const firstH2 = rows.findIndex(line => /^(?:##\s+|H2\s*:\s*)\S/i.test(line));
  const badHeading = rows.some((line,i) => /^(?:#\s|H1\s*:)/i.test(line) ||
    (i < firstH2 && /^(?:###\s|H3\s*:)/i.test(line)));
  const links = Array.from(f.content.matchAll(/\[([^\]\n]+)\]\((\/[^)\n]*)\)/g), m => m[2]);
  const invalidLink = links.some(url => !allowed.has(url));
  const checks = [
    { field:"title", points:10, label:"Başlık", ok:!!title && !sameTitle,
      hint:sameTitle ? "Bu başlık başka bir yazıda var. Konuyu ayırt eden bir başlık seçin." : "Okurun hangi sorusunu yanıtladığınızı başlıkta belirtin." },
    { field:"focus", points:10, label:"Odak ifade", ok:(hasFocus(normalized(seo)) || hasFocus(title)) && hasFocus(content),
      hint:"Ana konuyu seçin. İfadeyi başlıkta ve yazıda doğal biçimde kullanın." },
    { field:"excerpt", points:10, label:"Giriş özeti", ok:!!summary && f.excerpt.trim().length >= 50 && (!title || !summary.startsWith(title)) && !content.startsWith(summary),
      hint:"Başlığı veya ilk paragrafı kopyalamadan en az 50 karakterlik bir özet yazın." },
    { field:"content", points:10, label:"Başlık düzeni", ok:firstH2 >= 0 && !badHeading,
      hint:"Metni H2 ile bölümlere ayırın. H3’ü H2’den sonra kullanın. Ana başlık zaten H1." },
    { field:"content", points:10, label:"Okunabilirlik", ok:paragraphs.length >= 2 && paragraphs.every(p => words(p).length <= 100),
      hint:"En az iki paragraf yazın. 100 kelimeyi geçen paragrafları bölmeyi deneyin." },
    { field:"content", points:15, label:"Site içi benzerlik", ok:comparison.count >= 30 && comparison.similarity < 25,
      hint:comparison.similarity >= 25 ? "Örtüşen bölümleri kendi gözlemleriniz ve örneklerinizle yenileyin." : "Karşılaştırma için en az 30 kelime girin." },
    { field:"content", points:5, label:"İç bağlantı", ok:links.length > 0 && !invalidLink,
      hint:invalidLink ? "Listede bulunmayan iç bağlantıyı kontrol edin." : "İlgili bir yazı varsa metne bağlantı ekleyin." },
    { field:"seo_title", points:10, label:"Arama başlığı", ok:seo.length >= 20 && (seo + " | Antalya").length <= 65,
      hint:"Site adıyla birlikte kısa ve açıklayıcı bir başlık deneyin. Öneri 30–65 karakter." },
    { field:"seo_description", points:10, label:"Arama açıklaması", ok:!!meta && !sameMeta && description.length >= 90 && description.length <= 160,
      hint:sameMeta ? "Bu açıklama başka bir yazıda var. Makaleyi ayıran detayı ekleyin." : "Bu yazıya özgü 90–160 karakterlik bir açıklama deneyin." },
    { field:f.cover_image ? "cover_alt" : "cover", points:10, label:"Görsel ve alt metin", ok:!!f.cover_image && f.cover_alt.trim().length >= 5,
      hint:f.cover_image ? "Görselde ne olduğunu kısaca tarif edin." : "Yazıyla ilgili bir kapak görseli ve açıklayıcı alt metin ekleyin." },
  ];
  return { checks, score:checks.reduce((sum,c) => sum + (c.ok ? c.points : 0), 0), sameTitle, sameMeta };
}
