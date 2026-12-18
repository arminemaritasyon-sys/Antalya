import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

function authorized(req: Request) {
  const expected = process.env.ADMIN_PASSWORD || "";
  const supplied = req.headers.get("x-blog-panel-password") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cleanDomain(value: unknown) {
  const raw = String(value ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  if (!raw || raw.length > 253 || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(raw)) {
    throw new Error("Geçerli bir alan adı gir: ör. example.com");
  }
  return raw;
}

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  const key = process.env.HYPESTAT_API_KEY;
  if (!key) return NextResponse.json({ error: "HYPESTAT_API_KEY bulunamadı. Vercel Production ortam değişkenini kontrol et." }, { status: 503 });
  try {
    const body = await req.json();
    const rawDomains = Array.isArray(body.domains) ? body.domains : String(body.domains || "").split(/[\n,;]+/);
    const domains: string[] = [...new Set((rawDomains as unknown[]).map((value: unknown) => cleanDomain(value)))].slice(0, 8);
    if (!domains.length) return NextResponse.json({ error: "En az bir alan adı gir." }, { status: 400 });

    const results = await Promise.all(domains.map(async (domain: string) => {
      const url = "https://api.hypestat.com/v1/domain/" + encodeURIComponent(domain) + "?fields=domain,site,rank,traffic,semrush,backlinks";
      try {
        const response = await fetch(url, {
          headers: { Authorization: "Bearer " + key, Accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(18000)
        });
        const json = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = json?.error?.message || (response.status === 404 ? "Site henüz analiz edilmemiş; HypeStat kuyruğa almış olabilir." : "HypeStat isteği başarısız (" + response.status + ").");
          return { domain, status: response.status === 404 ? "pending" : "error", error };
        }
        const d = json?.data || {};
        return {
          domain,
          status: "ok",
          updated: d.domain?.updated ?? null,
          profileUrl: d.domain?.profile_url ?? ("https://hypestat.com/info/" + domain),
          title: d.site?.title ?? null,
          category: d.site?.category ?? null,
          globalRank: d.rank?.global ?? d.rank?.hypestat ?? null,
          countryRank: d.rank?.country?.rank ?? null,
          monthlyVisits: d.traffic?.visits_monthly ?? null,
          trafficSource: d.traffic?.data_source ?? null,
          authorityScore: d.backlinks?.authority_score ?? null,
          authorityRank: d.backlinks?.authority_rank ?? null,
          backlinks: d.backlinks ?? null,
          semrush: d.semrush ?? null
        };
      } catch {
        return { domain, status: "error", error: "HypeStat bağlantısı zaman aşımına uğradı." };
      }
    }));
    return NextResponse.json({ ok: true, results }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Analiz tamamlanamadı." }, { status: 400 });
  }
}
