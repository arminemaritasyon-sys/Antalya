import { neon } from "@neondatabase/serverless";
import { discoverBacklinkOpportunities } from "@/lib/backlink-discovery";

export const TARGETS = [
  { name: "Find-Escort.us", url: "https://find-escort.us/en/submit-url", note: "Dizin başvuru formu; kabul koşulları manuel kontrol edilmeli." },
  { name: "ViceHunt", url: "https://vicehunt.com/submit-site/", note: "Yetişkin dizini; yayın ve uygunluk koşullarını kontrol et." },
  { name: "WhereToPorn", url: "https://wheretoporn.com/submit", note: "Escort sitesi kabulü editör kararına bağlı olabilir." },
  { name: "TOP Adult Directory", url: "https://www.topadultdir.com/en/url/submit/16", note: "Ücretsiz seçenek dışında ücretli yükseltme seçilmez." },
  { name: "AdultSiteRanking", url: "https://adultsiteranking.net/webmaster.php", note: "Üyelik veya ek zorunlu alan varsa manuel incelemeye bırakılır." }
] as const;

export function sqlClient() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL yapılandırılmamış.");
  return neon(process.env.DATABASE_URL);
}

export async function ensureBacklinkTables(sql: any) {
  await sql`CREATE TABLE IF NOT EXISTS backlink_auto_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1,
    domain TEXT NOT NULL DEFAULT 'https://antalyaescort.cloud',
    title TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    daily_limit INTEGER NOT NULL DEFAULT 2,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS backlink_auto_targets (
    id BIGSERIAL PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    submit_url TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'not_scanned',
    detail TEXT NOT NULL DEFAULT '',
    last_checked TIMESTAMPTZ,
    last_submitted TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS backlink_auto_logs (
    id BIGSERIAL PRIMARY KEY,
    target TEXT NOT NULL,
    status TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`INSERT INTO backlink_auto_settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING`;
  for (const t of TARGETS) {
    await sql`INSERT INTO backlink_auto_targets(name,submit_url,note) VALUES(${t.name},${t.url},${t.note}) ON CONFLICT(name) DO NOTHING`;
  }
}

export function checkDomain(raw: string) {
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error("Geçerli bir domain gir."); }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || !u.hostname || u.hostname === "localhost" || u.hostname.endsWith(".local") || u.hostname.endsWith(".internal")) throw new Error("Yalnızca herkese açık HTTP/HTTPS domain kullanılabilir.");
  return u.origin;
}

function attrs(tag: string) {
  const out: Record<string,string> = {};
  const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  for (const key of ["required","disabled","multiple","checked"]) {
    if (new RegExp("\\b" + key + "\\b", "i").test(tag)) out[key] = "";
  }
  return out;
}

async function inspect(url: string) {
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0 (compatible; AntalyaDirectoryReview/1.0)" } });
  if (response.status >= 300 && response.status < 400) return { status: "manual_required", detail: "Sayfa yönlendirme döndürdü; manuel kontrol gerekli." };
  if (!response.ok) return { status: "error", detail: "Sayfa HTTP " + response.status + " döndürdü." };
  const html = (await response.text()).slice(0, 900000);
  if (/recaptcha|hcaptcha|turnstile|captcha|cloudflare challenge/i.test(html)) return { status: "manual_required", detail: "CAPTCHA veya güvenlik doğrulaması tespit edildi; otomatik işlem yapılmaz." };
  const formRe = /<form\b[^>]*>[\s\S]*?<\/form>/gi;
  const forms = [...html.matchAll(formRe)];
  for (const match of forms) {
    const open = match[0].match(/^<form\b[^>]*>/i)?.[0] || "";
    const a = attrs(open);
    if ((a.method || "get").toLowerCase() !== "post") continue;
    let action: URL;
    try { action = new URL(a.action || url, url); } catch { continue; }
    if (action.hostname !== new URL(url).hostname || !["http:", "https:"].includes(action.protocol)) continue;
    const inputs = [...match[0].matchAll(/<(input|textarea|select)\b[^>]*>/gi)].map(x => attrs(x[0]));
    const usable = inputs.some(x => ["url","website","site","homepage","link"].some(k => ((x.name||"")+" "+(x.id||"")+" "+(x.placeholder||"")).toLowerCase().includes(k)));
    if (!usable) continue;
    return { status: "form_found", detail: "Aynı domainde POST formu bulundu; gönderim için alanlar eşleştirilebilir." };
  }
  return { status: "manual_required", detail: "Güvenli ve tanınan bir POST formu bulunamadı." };
}

function valueFor(field: Record<string,string>, s: any) {
  const key = ((field.name||"")+" "+(field.id||"")+" "+(field.placeholder||"")).toLowerCase();
  const type = (field.type||"").toLowerCase();
  if (["submit","button","checkbox","radio","file","password"].includes(type)) return null;
  if (type === "hidden") return field.value || "";
  if (key.includes("email")) return s.email || null;
  if (["url","website","homepage","link"].some(k=>key.includes(k))) return s.domain;
  if (["description","about","summary"].some(k=>key.includes(k))) return s.description || null;
  if (["title","site_name","company","name"].some(k=>key.includes(k))) return s.title || null;
  return null;
}

async function submitOne(target: any, settings: any) {
  return { status: "manual_required", detail: "Otomatik form gönderimi güvenli doğrulama ve açık yayıncı izni olmadan devre dışı. Bu hedef backlink bulucu listesinde takip edilir; CAPTCHA veya form gönderimi otomatik yapılmaz." };
  const response = await fetch(target.submit_url, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0 (compatible; AntalyaDirectoryReview/1.0)" } });
  if (response.status >= 300 && response.status < 400) return { status: "manual_required", detail: "Form sayfası yönlendirdi; otomatik gönderim durduruldu." };
  if (!response.ok) return { status: "error", detail: "Form sayfası HTTP " + response.status + " döndürdü." };
  const html = (await response.text()).slice(0, 900000);
  if (/recaptcha|hcaptcha|turnstile|captcha|cloudflare challenge/i.test(html)) return { status: "manual_required", detail: "CAPTCHA/güvenlik doğrulaması bulundu; aşılmadı." };
  const formRe = /<form\b[^>]*>[\s\S]*?<\/form>/gi;
  for (const match of html.matchAll(formRe)) {
    const open = match[0].match(/^<form\b[^>]*>/i)?.[0] || "";
    const fa = attrs(open);
    if ((fa.method || "get").toLowerCase() !== "post") continue;
    let action: URL;
    try { action = new URL(fa.action || target.submit_url, target.submit_url); } catch { continue; }
    if (action.hostname !== new URL(target.submit_url).hostname) continue;
    const pairs: [string,string][] = [];
    let filled = 0, missing: string[] = [];
    const fieldRe = /<(input|textarea|select)\b[^>]*>/gi;
    for (const fm of match[0].matchAll(fieldRe)) {
      const f = attrs(fm[0]);
      if (f.disabled !== undefined) continue;
      const name = f.name || f.id;
      if (!name) continue;
      const val = valueFor(f, settings);
      if (val !== null && val !== undefined) { pairs.push([name,val]); if (f.type !== "hidden") filled++; }
      else if (f.required !== undefined && !["submit","button","hidden"].includes((f.type||"").toLowerCase())) missing.push(name);
    }
    if (missing.length) return { status: "needs_input", detail: "Eksik zorunlu alanlar: " + missing.slice(0,6).join(", ") };
    if (!filled) return { status: "manual_required", detail: "Eşleştirilebilen alan bulunamadı." };
    const body = new URLSearchParams(pairs);
    const result = await fetch(action, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0 (compatible; AntalyaDirectoryReview/1.0)", "Content-Type": "application/x-www-form-urlencoded" }, body });
    if (result.status >= 300 && result.status < 400) return { status: "submitted_unconfirmed", detail: "Form gönderildi; yönlendirme nedeniyle yayın onayı doğrulanamadı." };
    if (result.ok) return { status: "submitted_unconfirmed", detail: "Form POST edildi; dizin tarafından kabul/yayın onayı doğrulanamadı." };
    return { status: "error", detail: "Gönderim HTTP " + result.status + " döndürdü." };
  }
  return { status: "manual_required", detail: "Güvenli POST formu bulunamadı." };
}

async function log(sql: any, target: string, status: string, detail: string) {
  await sql`INSERT INTO backlink_auto_logs(target,status,detail) VALUES(${target},${status},${detail.slice(0,800)})`;
}

export async function runBacklinkCycle() {
  const found = await discoverBacklinkOpportunities("adult directory escort directory Antalya");
  return { ok: true, discovered: found.total, saved: found.saved, message: "Backlink fırsatları tarandı ve yeni kaynaklar listeye kaydedildi. Formlara izinsiz otomatik gönderim yapılmadı." };
  const sql = sqlClient();
  await ensureBacklinkTables(sql);
  const cfgRows = await sql`SELECT * FROM backlink_auto_settings WHERE id=1`;
  const s = cfgRows[0];
  if (!s.title || !s.description) {
    await log(sql, "Sistem", "blocked", "Site başlığı ve açıklaması girilmeden otomatik gönderim yapılmadı.");
    return { ok: true, message: "Site bilgileri eksik; beklemede." };
  }
  const rows = await sql`SELECT * FROM backlink_auto_targets WHERE enabled=TRUE ORDER BY id`;
  const today = await sql`SELECT COUNT(*)::int AS n FROM backlink_auto_targets WHERE last_submitted::date=CURRENT_DATE`;
  let remaining = Math.max(0, Number(s.daily_limit || 2) - Number(today[0]?.n || 0));
  let attempted = 0;
  for (const t of rows) {
    if (remaining <= 0) break;
    const recent = t.last_submitted && new Date(t.last_submitted).toDateString() === new Date().toDateString();
    if (recent) continue;
    try {
      const result = await submitOne(t,s);
      await sql`UPDATE backlink_auto_targets SET status=${result.status},detail=${result.detail},last_checked=NOW(),last_submitted=CASE WHEN ${result.status} LIKE 'submitted%' THEN NOW() ELSE last_submitted END WHERE id=${t.id}`;
      await log(sql,t.name,result.status,result.detail);
      if (result.status.startsWith("submitted")) { remaining--; attempted++; }
    } catch (e) {
      const detail = e instanceof Error ? e.message : "Gönderim hatası";
      await sql`UPDATE backlink_auto_targets SET status='error',detail=${detail.slice(0,800)},last_checked=NOW() WHERE id=${t.id}`;
      await log(sql,t.name,"error",detail);
    }
  }
  return { ok: true, attempted, remaining };
}

export async function scanBacklinkTargets() {
  const sql=sqlClient(); await ensureBacklinkTables(sql);
  const rows=await sql`SELECT * FROM backlink_auto_targets ORDER BY id`;
  for (const t of rows) {
    try {
      const r=await inspect(t.submit_url);
      await sql`UPDATE backlink_auto_targets SET status=${r.status},detail=${r.detail},last_checked=NOW() WHERE id=${t.id}`;
      await log(sql,t.name,r.status,r.detail);
    } catch(e) {
      const detail=e instanceof Error?e.message:"Tarama hatası";
      await sql`UPDATE backlink_auto_targets SET status='error',detail=${detail.slice(0,800)},last_checked=NOW() WHERE id=${t.id}`;
      await log(sql,t.name,"error",detail);
    }
  }
  return {ok:true};
}
