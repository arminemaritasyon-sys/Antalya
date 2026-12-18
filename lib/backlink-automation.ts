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

async function submitOne(_target: any, _settings: any) {
  return { status: "manual_required", detail: "Otomatik form gönderimi devre dışı. Backlink fırsatları bulunur ve listelenir; yayıncı izni, CAPTCHA veya zorunlu üyelik atlanmaz." };
}
export async function runBacklinkCycle() {
  const found = await discoverBacklinkOpportunities("adult directory escort directory Antalya");
  return { ok: true, discovered: found.total, saved: found.saved, message: "Backlink fırsatları tarandı ve yeni kaynaklar listeye kaydedildi. Formlara izinsiz otomatik gönderim yapılmadı." };
}
async function log(sql: any, target: string, status: string, detail: string) {
  await sql`INSERT INTO backlink_auto_logs(target,status,detail) VALUES(${target},${status},${detail.slice(0,800)})`;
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
      const detail=String(e).slice(0,800)||"Tarama hatası";
      await sql`UPDATE backlink_auto_targets SET status='error',detail=${detail.slice(0,800)},last_checked=NOW() WHERE id=${t.id}`;
      await log(sql,t.name,"error",detail);
    }
  }
  return {ok:true};
}
