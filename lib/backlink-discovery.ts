import { neon } from "@neondatabase/serverless";

type Opportunity = { title: string; url: string; snippet: string; domain: string; query: string };

function decodeHtml(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function parseResults(html: string, query: string): Opportunity[] {
  const found = new Map<string, Opportunity>();
  const excluded = /duckduckgo|google\.|bing\.|facebook|instagram|youtube|tiktok|linkedin|pinterest|x\.com|reddit\.com|wikipedia\.org/i;
  const anchors = html.match(/<a\b[^>]*class=["'][^"']*result__a[^"']*["'][^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const anchor of anchors) {
    try {
      const hrefMatch = anchor.match(/href=["']([^"']+)["']/i);
      if (!hrefMatch) continue;
      let href = decodeHtml(hrefMatch[1]);
      const wrapped = new URL(href, "https://html.duckduckgo.com");
      href = wrapped.searchParams.get("uddg") || href;
      const url = new URL(decodeURIComponent(href));
      const domain = url.hostname.toLowerCase().replace(/^www\./, "");
      if (!["http:", "https:"].includes(url.protocol) || excluded.test(domain)) continue;
      if (domain === "antalyaescort.cloud" || domain.endsWith(".antalyaescort.cloud")) continue;
      const title = decodeHtml(anchor.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
      const opportunityIntent = /directory|submit|submission|add[- ]?(your|a|website|site|listing)|list[- ]?your|advertis|guest[- ]?post|write[- ]?for[- ]?us|contribut|partner|business[- ]?listing/i;
      const anchorIndex = html.indexOf(anchor);
      const surrounding = html.slice(Math.max(0, anchorIndex - 250), Math.min(html.length, anchorIndex + anchor.length + 1200));
      const snippet = decodeHtml((surrounding.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i)?.[1] || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
      if (!title || !opportunityIntent.test(title + " " + url.pathname + " " + snippet) || found.has(domain)) continue;
      found.set(domain, { title, url: url.toString(), snippet: snippet || "Başvuru koşulları henüz doğrulanmadı.", domain, query });
    } catch {}
  }
  if (!found.size) {
    const items = html.match(/<item>[\s\S]*?<\/item>/gi) || [];
    for (const item of items) {
      try {
        const title = decodeHtml((item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/i)?.[1] || item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<[^>]*>/g, "")).trim();
        const href = decodeHtml((item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "").trim());
        const url = new URL(href);
        const domain = url.hostname.toLowerCase().replace(/^www\./, "");
        const description = decodeHtml((item.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/i)?.[1] || item.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || "").replace(/<[^>]*>/g, " ")).trim();
        const opportunityIntent = /directory|submit|submission|add[- ]?(your|a|website|site|listing)|list[- ]?your|advertis|guest[- ]?post|write[- ]?for[- ]?us|contribut|partner|business[- ]?listing/i;
        if (!title || excluded.test(domain) || domain === "antalyaescort.cloud" || !opportunityIntent.test(title + " " + url.pathname + " " + description) || found.has(domain)) continue;
        found.set(domain, { title, url: url.toString(), snippet: description || "Başvuru koşulları henüz doğrulanmadı.", domain, query });
      } catch {}
    }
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
      '"adult directory" "submit your site"',
      '"adult directory" "add your site" OR "add listing"',
      '"escort directory" "submit listing"',
      '"escort directory" "advertise" OR "add listing"',
      'adult webmaster directory "submit" website',
      'Antalya directory "add listing" OR "submit site"'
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
      const headers = { "User-Agent": "Mozilla/5.0 (compatible; AntalyaBacklinkFinder/1.0)", "Accept": "text/html,application/rss+xml,application/xml" };
      const ddg = await fetch("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query), { headers, signal: AbortSignal.timeout(12000) });
      if (ddg.ok) {
        const parsed = parseResults((await ddg.text()).slice(0, 700000), query);
        if (parsed.length) return parsed;
      }
      const bing = await fetch("https://www.bing.com/search?format=rss&q=" + encodeURIComponent(query), { headers, signal: AbortSignal.timeout(12000) });
      if (!bing.ok) return [];
      return parseResults((await bing.text()).slice(0, 700000), query);
    } catch { return []; }
  }));
  const unique = new Map<string, Opportunity>();
  for (const item of batches.flat()) if (!unique.has(item.domain)) unique.set(item.domain, item);

  // Niche-specific fallback: search engines may throttle requests, so retain
  // known public submission pages relevant to adult/escort directories.
  // These are prospects only; each destination still requires human review.
  if (input.toLowerCase().includes("escort") || input.toLowerCase().includes("adult")) {
    const curated: Opportunity[] = [
      { title: "ViceHunt — escort sites accepted by editorial email", url: "https://vicehunt.com/submit-site/", snippet: "Accepts adult and escort sites; email submission is free, but editorial review does not guarantee publication or a backlink.", domain: "vicehunt.com", query: "Curated adult/escort submission source" },
      { title: "Escort Directory World — submit website", url: "https://escortdirectoryworld.com/submit", snippet: "Free reciprocal listing; requires a crawlable homepage link back to the directory and editor approval.", domain: "escortdirectoryworld.com", query: "Curated adult/escort submission source" },
      { title: "Adult Site Ranking — webmaster site review", url: "https://adultsiteranking.net/webmaster.php", snippet: "Offers non-member submission and free webmaster membership; manual account/review process.", domain: "adultsiteranking.net", query: "Curated adult/escort submission source" },
      { title: "TopAdultDir — escort and adult services listing", url: "https://www.topadultdir.com/en/url/submit/16", snippet: "Free listing option; manual review may take a month or more and the form includes verification.", domain: "topadultdir.com", query: "Curated adult/escort submission source" }
    ];
    for (const item of curated) if (!unique.has(item.domain)) unique.set(item.domain, item);
  }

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
