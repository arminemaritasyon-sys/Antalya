import { neon } from "@neondatabase/serverless";

type Opportunity = { title: string; url: string; snippet: string; domain: string; query: string };

// Curated adult-directory submission pages. No comment/profile spam, paid links,
// reciprocal links, CAPTCHA bypass, or arbitrary form posting.
const SOURCES = [
  { title: "ViceHunt — submit an adult site", url: "https://vicehunt.com/submit-site/", domain: "vicehunt.com", note: "Editorial review; email submission. Publication is not guaranteed." },
  { title: "TopAdultDir — submit URL", url: "https://www.topadultdir.com/en/url/submit/16", domain: "topadultdir.com", note: "Free listing option may be available; manual review and verification." },
  { title: "Adult Site Ranking — webmaster submission", url: "https://adultsiteranking.net/webmaster.php", domain: "adultsiteranking.net", note: "Webmaster submission; review membership and listing terms." },
  { title: "Escort Directory World — submit listing", url: "https://escortdirectoryworld.com/submit", domain: "escortdirectoryworld.com", note: "Reciprocal link may be required; do not proceed unless you explicitly accept." },
  { title: "Find-Escort — submit URL", url: "https://find-escort.us/en/submit-url", domain: "find-escort.us", note: "Directory submission page; check category and listing conditions." }
] as const;

function decode(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
}

export async function discoverBacklinkOpportunities(_input = "adult directory escort directory Antalya", persist = true) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL yapılandırılmamış.");
  const sql = neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS backlink_prospects (
    id BIGSERIAL PRIMARY KEY, domain TEXT NOT NULL, page_url TEXT NOT NULL DEFAULT '',
    contact TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', method TEXT NOT NULL DEFAULT 'editorial',
    anchor_text TEXT NOT NULL DEFAULT '', link_type TEXT NOT NULL DEFAULT 'nofollow',
    status TEXT NOT NULL DEFAULT 'prospect', notes TEXT NOT NULL DEFAULT '',
    http_status INTEGER, last_checked TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;

  const checked = await Promise.all(SOURCES.map(async source => {
    try {
      const response = await fetch(source.url, {
        redirect: "follow",
        signal: AbortSignal.timeout(10000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; AntalyaDirectoryCampaign/1.0)", "Accept": "text/html" }
      });
      const html = response.ok ? (await response.text()).slice(0, 500000) : "";
      const hasSubmissionIntent = /submit|add (a |your )?(site|url|listing)|website|webmaster|directory/i.test(html);
      const accessible = response.ok && hasSubmissionIntent;
      const item: Opportunity = {
        title: source.title,
        url: source.url,
        domain: source.domain,
        query: "Doğrulanmış yetişkin dizini başvuru sayfası",
        snippet: accessible
          ? source.note + " Sayfa HTTP " + response.status + " ile açıldı; bu, başvurunun kabul edildiği anlamına gelmez."
          : "Sayfa şu anda doğrulanamadı (HTTP " + response.status + "); daha sonra tekrar kontrol et."
      };
      return { item, status: response.status, accessible };
    } catch {
      return { item: { title: source.title, url: source.url, domain: source.domain, query: "Yetişkin dizini başvuru sayfası", snippet: source.note + " Erişim kontrolü zaman aşımına uğradı." }, status: null as number | null, accessible: false };
    }
  }));

  let saved = 0;
  if (persist) {
    for (const result of checked) {
      if (!result.accessible) continue;
      const item = result.item;
      const inserted = await sql`INSERT INTO backlink_prospects(domain,page_url,category,method,link_type,status,notes,http_status,last_checked)
        SELECT ${item.domain},${item.url},'Yetişkin dizini başvurusu','directory','nofollow','prospect',${item.snippet},${result.status},NOW()
        WHERE NOT EXISTS (SELECT 1 FROM backlink_prospects WHERE lower(domain)=lower(${item.domain}))
        RETURNING id`;
      if (inserted.length) saved++;
      else await sql`UPDATE backlink_prospects SET page_url=${item.url},notes=${item.snippet},http_status=${result.status},last_checked=NOW(),updated_at=NOW()
        WHERE lower(domain)=lower(${item.domain}) AND status <> 'live'`;
    }
  }
  return { results: checked.map(x => x.item), saved, total: checked.length, checked: checked.filter(x => x.accessible).length };
}
