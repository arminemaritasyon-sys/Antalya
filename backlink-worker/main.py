import asyncio, ipaddress, json, os, socket, sqlite3, time
from datetime import datetime, timezone, date
from urllib.parse import urlparse
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from playwright.async_api import async_playwright

DB_PATH = os.getenv("DB_PATH", "/data/backlinks.sqlite3")
TOKEN = os.getenv("BACKLINK_WORKER_TOKEN", "")
DOMAIN_DEFAULT = "https://antalyaescort.cloud"
app = FastAPI(title="Antalya Backlink Worker")
TARGETS = [
    ("Find-Escort.us", "https://find-escort.us/en/submit-url", "Escort directory", "Ücretsiz gönderim formu; form ve kabul koşulları otomatik kontrol edilir."),
    ("ViceHunt", "https://vicehunt.com/submit-site/", "Adult directory", "Yetişkin/escort siteleri için başvuru; editoryal inceleme olabilir."),
    ("WhereToPorn", "https://wheretoporn.com/submit", "Adult directory", "Yetişkin içerik listesi; escort platformu uygunluğu editör kararına bağlı."),
    ("TOP Adult Directory", "https://www.topadultdir.com/en/url/submit/16", "Adult directory", "Ücretsiz listeleme seçeneği; ücretli yükseltme otomatik seçilmez."),
    ("AdultSiteRanking", "https://adultsiteranking.net/webmaster.php", "Adult directory", "Ücretsiz site gönderimi; iletişim ve üyelik gereksinimleri kontrol edilir.")
]

def conn():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    c=sqlite3.connect(DB_PATH, timeout=30)
    c.row_factory=sqlite3.Row
    return c

def init_db():
    with conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS settings(
          id INTEGER PRIMARY KEY CHECK(id=1), domain TEXT NOT NULL, title TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 0,
          daily_limit INTEGER NOT NULL DEFAULT 2)""")
        c.execute("""CREATE TABLE IF NOT EXISTS targets(
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, submit_url TEXT NOT NULL,
          category TEXT NOT NULL, notes TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'review_required', last_checked TEXT, last_submitted TEXT,
          detail TEXT NOT NULL DEFAULT '', form_fields TEXT NOT NULL DEFAULT '[]')""")
        c.execute("""CREATE TABLE IF NOT EXISTS logs(
          id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, target TEXT NOT NULL,
          status TEXT NOT NULL, detail TEXT NOT NULL)""")
        c.execute("INSERT OR IGNORE INTO settings(id,domain) VALUES(1,?)",(DOMAIN_DEFAULT,))
        for row in TARGETS:
            c.execute("INSERT OR IGNORE INTO targets(name,submit_url,category,notes) VALUES(?,?,?,?)",row)

def auth(req: Request):
    if not TOKEN:
        raise HTTPException(503, "BACKLINK_WORKER_TOKEN yapılandırılmamış.")
    supplied=req.headers.get("x-admin-token","")
    if supplied != TOKEN:
        raise HTTPException(401, "Oturum anahtarı geçersiz.")

def safe_public_url(raw):
    u=urlparse(raw.strip())
    if u.scheme not in ("http","https") or not u.hostname or u.username or u.password:
        raise ValueError("Yalnızca geçerli herkese açık HTTP/HTTPS adresi gir.")
    host=u.hostname.lower()
    if host in ("localhost","localhost.localdomain") or host.endswith((".local",".internal")):
        raise ValueError("Yerel adreslere izin verilmiyor.")
    try:
        ips={x[4][0] for x in socket.getaddrinfo(host,None)}
        if not ips or any(not ipaddress.ip_address(x).is_global for x in ips):
            raise ValueError("Özel veya yerel IP adreslerine izin verilmiyor.")
    except socket.gaierror:
        raise ValueError("Domain çözümlenemedi; adresi kontrol et.")
    return u.geturl().rstrip("/")

def log(target,status,detail):
    with conn() as c:
        c.execute("INSERT INTO logs(created_at,target,status,detail) VALUES(?,?,?,?)",
          (datetime.now(timezone.utc).isoformat(),target,status,detail[:1000]))

def state():
    with conn() as c:
        s=dict(c.execute("SELECT * FROM settings WHERE id=1").fetchone())
        ts=[dict(x) for x in c.execute("SELECT * FROM targets ORDER BY id")]
        logs=[dict(x) for x in c.execute("SELECT * FROM logs ORDER BY id DESC LIMIT 30")]
    for t in ts:
        t["enabled"]=bool(t["enabled"])
        try:t["form_fields"]=json.loads(t["form_fields"])
        except:t["form_fields"]=[]
    s["enabled"]=bool(s["enabled"])
    return {"settings":s,"targets":ts,"logs":logs}

async def inspect_target(target):
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        page=await browser.new_page()
        try:
            await page.goto(target["submit_url"],wait_until="domcontentloaded",timeout=30000)
            await page.wait_for_timeout(1200)
            body=(await page.locator("body").inner_text())[:12000]
            captcha=any(x in (body+" "+(await page.content())[:30000]).lower()
                        for x in ["recaptcha","hcaptcha","turnstile","captcha"])
            forms=await page.locator("form").count()
            fields=[]
            for fi in range(min(forms,4)):
                form=page.locator("form").nth(fi)
                inputs=await form.locator("input,textarea,select").all()
                for el in inputs[:35]:
                    try:
                        fields.append(await el.evaluate("""e => ({tag:e.tagName.toLowerCase(),type:e.type||'',name:e.name||'',id:e.id||'',placeholder:e.placeholder||'',required:!!e.required,disabled:!!e.disabled})"""))
                    except: pass
            await browser.close()
            return {"captcha":captcha,"forms":forms,"fields":fields,"title":await page.title() if not page.is_closed() else ""}
        except Exception:
            await browser.close()
            raise

def field_value(f, settings):
    key=" ".join([f.get("name",""),f.get("id",""),f.get("placeholder","")]).lower()
    typ=f.get("type","").lower()
    if typ in ("submit","button","hidden","checkbox","radio","file","password"): return None
    if any(x in key for x in ("email","e-mail")): return settings["email"] or None
    if any(x in key for x in ("url","website","site","homepage","link")): return settings["domain"]
    if any(x in key for x in ("description","about","detail","bio","summary")): return settings["description"] or None
    if any(x in key for x in ("title","name","company","site_name")): return settings["title"] or None
    return None

async def submit_target(target, settings):
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        page=await browser.new_page()
        try:
            await page.goto(target["submit_url"],wait_until="domcontentloaded",timeout=30000)
            await page.wait_for_timeout(1000)
            content=(await page.content())[:50000].lower()
            if any(x in content for x in ["recaptcha","hcaptcha","turnstile","captcha"]):
                return "manual_required","CAPTCHA bulundu; otomatik çözülmedi."
            forms=page.locator("form")
            count=await forms.count()
            if not count:return "manual_required","Gönderim formu bulunamadı; manuel inceleme gerekli."
            form=None
            for i in range(min(count,4)):
                f=forms.nth(i)
                method=(await f.get_attribute("method") or "get").lower()
                if method=="post" and await f.locator("input,textarea").count()>0:
                    form=f;break
            if form is None:return "manual_required","Güvenli POST formu bulunamadı."
            elements=await form.locator("input,textarea").all()
            filled=0; missing=[]
            for el in elements:
                meta=await el.evaluate("""e => ({tag:e.tagName.toLowerCase(),type:e.type||'',name:e.name||'',id:e.id||'',placeholder:e.placeholder||'',required:!!e.required,disabled:!!e.disabled})""")
                if meta["disabled"]:continue
                value=field_value(meta,settings)
                if value:
                    await el.fill(value);filled+=1
                elif meta["required"] and meta["type"] not in ("submit","button","hidden"):
                    missing.append(meta["name"] or meta["id"] or meta["type"] or "zorunlu alan")
            if missing:
                return "needs_input","Eksik zorunlu alanlar: "+", ".join(missing[:8])
            if filled==0:return "manual_required","Otomatik eşleştirilebilen alan bulunamadı."
            # A human must explicitly enable each target. We submit only ordinary POST forms,
            # never solve CAPTCHAs, bypass logins, or choose paid options.
            button=form.locator('button[type="submit"],input[type="submit"]')
            if await button.count()==0:return "manual_required","Gönder düğmesi güvenli biçimde tespit edilemedi."
            await button.first.click(timeout=8000)
            await page.wait_for_timeout(2500)
            text=(await page.locator("body").inner_text())[:6000].lower()
            if any(x in text for x in ["thank you","success","submitted","received","başarılı","teşekkür","review"]):
                return "submitted","Form gönderildi; yayın onayı bekleniyor."
            return "submitted_unconfirmed","Form gönderim denendi; sayfada açık onay mesajı bulunamadı."
        except Exception as e:
            return "error",str(e)[:500]
        finally:
            await browser.close()

async def run_cycle():
    with conn() as c:
        s=dict(c.execute("SELECT * FROM settings WHERE id=1").fetchone())
        targets=[dict(x) for x in c.execute("SELECT * FROM targets WHERE enabled=1")]
    if not s["enabled"]: return
    if not s["title"] or not s["description"]:
        log("Sistem","blocked","Site başlığı ve açıklaması girilmeden gönderim yapılmadı.")
        return
    today=date.today().isoformat()
    with conn() as c:
        done=c.execute("SELECT COUNT(*) FROM targets WHERE date(last_submitted)=?",(today,)).fetchone()[0]
    remaining=max(0,int(s["daily_limit"])-done)
    for t in targets:
        if remaining<=0:break
        if t["last_submitted"] and t["last_submitted"][:10]==today:continue
        try:
            result,detail=await submit_target(t,s)
            checked=datetime.now(timezone.utc).isoformat()
            with conn() as c:
                c.execute("UPDATE targets SET status=?,last_checked=?,last_submitted=?,detail=? WHERE id=?",
                    (result,checked,checked if result.startswith("submitted") else t["last_submitted"],detail,t["id"]))
            log(t["name"],result,detail)
            if result.startswith("submitted"):remaining-=1
        except Exception as e:
            log(t["name"],"error",str(e))

async def scheduler():
    while True:
        try: await run_cycle()
        except Exception as e: log("Sistem","error",str(e))
        await asyncio.sleep(1800)

@app.on_event("startup")
async def startup():
    init_db()
    asyncio.create_task(scheduler())

@app.get("/",response_class=HTMLResponse)
async def home():
    return HTMLResponse(PAGE)

@app.get("/health")
async def health():
    return {"ok":True,"service":"antalya-backlink-worker"}

@app.get("/api/state")
async def api_state(req:Request):
    auth(req);return JSONResponse(state())

@app.post("/api/settings")
async def save_settings(req:Request):
    auth(req);b=await req.json()
    try: domain=safe_public_url(str(b.get("domain","")))
    except Exception as e: raise HTTPException(400,str(e))
    title=str(b.get("title","")).strip()[:180]
    description=str(b.get("description","")).strip()[:1200]
    email=str(b.get("email","")).strip()[:240]
    if email and ("@" not in email or " " in email):raise HTTPException(400,"E-posta biçimini kontrol et.")
    with conn() as c:
        c.execute("UPDATE settings SET domain=?,title=?,description=?,email=? WHERE id=1",(domain,title,description,email))
    return {"ok":True}

@app.post("/api/targets/{target_id}/toggle")
async def toggle_target(target_id:int,req:Request):
    auth(req)
    with conn() as c:
        row=c.execute("SELECT enabled,name FROM targets WHERE id=?",(target_id,)).fetchone()
        if not row:raise HTTPException(404,"Hedef bulunamadı.")
        new=0 if row["enabled"] else 1
        c.execute("UPDATE targets SET enabled=?,status=CASE WHEN ?=1 THEN 'approved' ELSE 'paused' END WHERE id=?",(new,new,target_id))
    log(row["name"],"approved" if new else "paused","Kullanıcı hedef için otomatik gönderimi "+("açtı." if new else "durdurdu."))
    return {"ok":True,"enabled":bool(new)}

@app.post("/api/run")
async def run_now(req:Request):
    auth(req)
    asyncio.create_task(run_cycle())
    return {"ok":True,"message":"Otomasyon döngüsü başlatıldı."}

@app.post("/api/scan")
async def scan(req:Request):
    auth(req)
    with conn() as c: targets=[dict(x) for x in c.execute("SELECT * FROM targets")]
    for t in targets:
        try:
            result=await inspect_target(t)
            status="manual_required" if result["captcha"] or result["forms"]==0 else "form_found"
            detail=("CAPTCHA tespit edildi." if result["captcha"] else str(result["forms"])+" form bulundu.")
            with conn() as c:
                c.execute("UPDATE targets SET status=?,last_checked=?,detail=?,form_fields=? WHERE id=?",
                    (status,datetime.now(timezone.utc).isoformat(),detail,json.dumps(result["fields"],ensure_ascii=False),t["id"]))
            log(t["name"],status,detail)
        except Exception as e:log(t["name"],"scan_error",str(e))
    return {"ok":True,"state":state()}

PAGE = """<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Antalya Backlink Otomasyonu</title><style>
*{box-sizing:border-box}body{margin:0;background:#f5f3f2;color:#24201f;font:15px system-ui,-apple-system,sans-serif}.wrap{max-width:900px;margin:auto;padding:20px}.card{background:#fff;border:1px solid #e8e1de;border-radius:14px;padding:17px;margin:14px 0}h1{font-size:23px;margin:8px 0}h2{font-size:18px;margin:0 0 12px}.muted{color:#746b68;font-size:13px}label{display:block;font-weight:650;margin:10px 0 5px}input,textarea{width:100%;padding:12px;border:1px solid #d9d1ce;border-radius:9px;font:inherit}textarea{min-height:82px}button{border:0;border-radius:9px;padding:11px 14px;background:#79263e;color:#fff;font-weight:700;font-size:14px;margin:6px 6px 0 0}button.secondary{background:#4d4644}.row{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.pill{font-size:12px;background:#f1e8eb;border-radius:20px;padding:5px 9px}.target{border-top:1px solid #eee;padding:13px 0}.target:first-child{border:0}.hidden{display:none}.notice{background:#fff6e5;padding:12px;border-radius:10px;font-size:13px}.log{font-size:13px;padding:8px 0;border-top:1px solid #eee;overflow-wrap:anywhere}@media(max-width:600px){.wrap{padding:12px}.card{padding:14px}}
</style></head><body><div class="wrap"><h1>Antalya Backlink Otomasyonu</h1><p class="muted">Hedef siteleri kontrol eder, yalnızca onayladığın ücretsiz ve uygun formlara sınırlı gönderim yapar.</p>
<div id="login" class="card"><h2>Yönetici girişi</h2><label>Güvenlik anahtarı</label><input id="token" type="password" placeholder="Railway BACKLINK_WORKER_TOKEN"><button onclick="login()">Giriş yap</button><p class="muted">Anahtar Railway servisinin değişkenlerinde bulunur.</p></div>
<div id="app" class="hidden">
<div class="notice">Otomatik gönderim varsayılan olarak kapalıdır. Her hedefi ayrı ayrı onaylaman gerekir. CAPTCHA, giriş duvarı, ücretli seçenek veya eşleşmeyen zorunlu alanlar aşılmaz.</div>
<div class="card"><h2>Site bilgileri</h2><label>Domain</label><input id="domain"><label>Site başlığı</label><input id="title"><label>Site açıklaması</label><textarea id="description"></textarea><label>İletişim e-postası (isteğe bağlı)</label><input id="email" type="email"><button onclick="save()">Kaydet</button></div>
<div class="card"><div class="row"><h2>Hedef dizinler</h2><span class="pill">Günlük üst sınır: 2</span></div><p class="muted">Önce formları tara. Uygun olmayan veya doğrulama isteyen siteler manuel incelemeye bırakılır.</p><button class="secondary" onclick="scan()">Siteleri tara</button><button onclick="run()">Onaylı hedefleri çalıştır</button><div id="targets"></div></div>
<div class="card"><h2>Son işlemler</h2><div id="logs"></div></div></div></div>
<script>
let token=localStorage.getItem("backlinkToken")||"";
async function api(path,body){let r=await fetch(path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json","x-admin-token":token},body:body?JSON.stringify(body):undefined});let d=await r.json();if(!r.ok)throw Error(d.detail||"İşlem başarısız");return d}
async function login(){token=document.getElementById("token").value;try{await load();localStorage.setItem("backlinkToken",token)}catch(e){alert(e.message)}}
async function load(){let d=await api("/api/state");document.getElementById("login").classList.add("hidden");document.getElementById("app").classList.remove("hidden");let s=d.settings;["domain","title","description","email"].forEach(k=>document.getElementById(k).value=s[k]||"");document.getElementById("targets").innerHTML=d.targets.map(t=>'<div class="target"><div class="row"><strong>'+esc(t.name)+'</strong><span class="pill">'+esc(t.status)+'</span></div><p class="muted">'+esc(t.notes)+'</p><p class="muted">'+esc(t.submit_url)+'<br>'+esc(t.detail||"Henüz taranmadı")+'</p><button onclick="toggle('+t.id+')">'+(t.enabled?"Otomatik gönderimi durdur":"Bu hedefi onayla")+'</button></div>').join("");document.getElementById("logs").innerHTML=d.logs.map(l=>'<div class="log"><b>'+esc(l.target)+'</b> · '+esc(l.status)+'<br>'+esc(l.detail)+'<br><span class="muted">'+esc(l.created_at)+'</span></div>').join("")||"Henüz işlem yok."}
function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function save(){try{await api("/api/settings",Object.fromEntries(["domain","title","description","email"].map(k=>[k,document.getElementById(k).value])));alert("Kaydedildi.")}catch(e){alert(e.message)}}
async function toggle(id){try{await api("/api/targets/"+id+"/toggle",{});await load()}catch(e){alert(e.message)}}
async function scan(){try{await api("/api/scan",{});await load();alert("Tarama tamamlandı.")}catch(e){alert(e.message)}}
async function run(){try{let d=await api("/api/run",{});alert(d.message);await load()}catch(e){alert(e.message)}}
if(token){document.getElementById("token").value=token;login()}
</script></body></html>"""
