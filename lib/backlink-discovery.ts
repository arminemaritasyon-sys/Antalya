import { neon } from "@neondatabase/serverless";

type Opportunity = { title: string; url: string; snippet: string; domain: string; query: string };

function decodeHtml(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function parseResults(html: string, query: string): Opportunity[] {
  const found = new Map<string, Opportunity>();
  const excluded = /duckduckgo|google\.|bing\.|facebook|instagram|youtube|tiktok|linkedin|pinterest|x\.com|reddit\.com|wikipedia\.org/i;
  const re = /<div[^>]*class=["'][^"']*result[^"']*["'][^>]*>[\s\S]*?<a[^>]*class=["'][^"']*result__a[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>|<div[^>]*class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>)?/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) && found.size < 30) {
    try {
      let href = decodeHtml(match[1]);
      const wrapped = new URL(href, "https://html.duckduckgo.com");
      href = wrapped.searchParams.get("uddg") || href;
      const url = new URL(decodeURIComponent(href));
      const domain = url.hostname.toLowerCase().replace(/^www\./, "");
      if (!["http:", "https:"].includes(url.protocol) || excluded.test(domain) || domain.includes("duck.co")) continue;
      if (domain === "antalyaescort.cloud" || domain.endsWith(".antalyaescort.cloud")) continue;
      const title = decodeHtml(match[2].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
      const snippet = decodeHtml((match[3] || match[4] || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 260);
      if (!title || found.has(domain)) continue;
      found.set(domain, { title, url: url.toString(), snippet: snippet || "Arama sonucunda bulundu; başvuru ve yayın koşulları kontrol edilmeli.", domain, query });
    } catch {}
  }
  return [...found.values()];
}

export async function discoverBacklinkOpportunities(input = "adult directory escort directory Antalya", persist = true) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL yapılandırılmamış.");
  const sql = neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS backlink_prospects (
    id BIGSERIAL PRIMARY KEY, domain TEXT NOT NULL, page_url TEXT NOT NULL DEFAULT '',
    contact TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', method TEXT NOT NULL DEFAULT 'editorial',
    anchor_text TEXT NOT NULL DEFAULT '', link_type TEXT NOT NULL DEFAULT 'nofollow',
    status TEXT NOT NULL DEFAULT 'prospect', notes TEXT NOT NULL DEFAULT '',
    http_status INTEGER, last_checked TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  const q = input.toLowerCase().includes("escort") || input.toLowerCase().includes("adult")
    ? [
      '"adult directory" "submit site" free',
      '"escort directory" "add listing" OR "submit"',
      '"adult websites" "add url" directory',
      '"adult webmaster" directory submit website',
      'Antalya escort directory submit site'
    ]
    : [
      input + ' guest post contribute write for us',
      input + ' business directory add website',
      input + ' local magazine contact editorial',
      'Antalya lifestyle blog guest article submit',
      'Antalya tourism directory add listing'
    ];
  const batches = await Promise.all(q.map(async query => {
    try {
      const response = await fetch("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query), {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; AntalyaBacklinkFinder/1.0)", "Accept": "text/html" },
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) return [];
      return parseResults((await response.text()).slice(0, 700000), query);
    } catch { return []; }
  }));
  const unique = new Map<string, Opportunity>();
  for (const item of batches.flat()) if (!unique.has(item.domain)) unique.set(item.domain, item);
  const results = [...unique.values()].slice(0, 25);
  let saved = 0;
  if (persist) for (const item of results) {
    const notes = "Arama sorgusu: " + item.query + (item.snippet ? " | " + item.snippet : "");
    const inserted = await sql`INSERT INTO backlink_prospects(domain,page_url,category,method,link_type,status,notes)
      SELECT ${item.domain},${item.url},'Otomatik bulunan backlink fırsatı','editorial','nofollow','prospect',${notes}
      WHERE NOT EXISTS (SELECT 1 FROM backlink_prospects WHERE lower(domain)=lower(${item.domain}))
      RETURNING id`;
    if (inserted.length) saved++;
  }
  return { results, saved, total: results.length };
}
