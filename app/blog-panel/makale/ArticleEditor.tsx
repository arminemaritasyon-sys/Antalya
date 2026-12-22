"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Bold, Check, ChevronDown, ImagePlus, Italic, Link2, List, Pencil, Eye, Sparkles, LoaderCircle } from "lucide-react";
import type { BlogPost } from "@/lib/blogs";
import { makeBlogSlug } from "@/lib/blog-format";
import { articleContent } from "@/app/blog/ArticleBody";
import { analyze, compare, indexPosts, type Fields } from "./analysis";

type Props = { current?: BlogPost; posts: BlogPost[]; password: string; comparisonReady?: boolean; comparisonError?: string; retryComparison?: () => void };

function initial(post?: BlogPost): Fields {
  return {
    title: post?.title ?? "", excerpt: post?.excerpt ?? "", content: post?.content ?? "",
    seo_title: post?.seo_title ?? "", seo_description: post?.seo_description ?? "",
    cover_image: post?.cover_image ?? "", cover_alt: post?.cover_alt ?? "",
    focus: post?.focus_keyword ?? "", tags: post?.keywords.join(", ") ?? "", slug: post?.slug ?? "",
  };
}

function Count({ value, limit }: { value: string; limit: number }) {
  return <small className="ed-count">{value.length} / {limit}</small>;
}


/** Editorial warnings only. They do not certify originality or factual accuracy. */
function editorialWarnings(content: string, title: string, posts: BlogPost[], allowed: Set<string>): string[] {
  if (!content.trim()) return [];
  const warnings: string[] = [];
  const cleaned = content.replace(/\]\([^)]+\)/g, "]");
  const tokens = cleaned.match(/[\p{L}\p{N}]+/gu) || [];
  if (tokens.length < 300) warnings.push("Metin kısa (" + tokens.length + " kelime). Okurun sorusuna yeterli, somut yanıt verildiğini kontrol edin; tek başına uzunluk kalite ölçütü değildir.");

  const stop = new Set(["ve","ile","bir","için","olan","olarak","nasıl","neden","nedir","önemi","sonuç","temel","göre","daha","gibi","konusunda"]);
  const themes = (t: string, body: string) => new Set(
    (t + " " + body.split(/\r?\n/).filter(line => /^(?:#{1,3}\s|H[123]\s*:)/i.test(line.trim())).join(" "))
      .normalize("NFC").toLocaleLowerCase("tr-TR").match(/[\p{L}]+/gu)
      ?.filter(term => term.length >= 5 && !stop.has(term)).map(term => term.slice(0,5)) || []
  );
  const current = themes(title, content);
  let related = 0;
  for (const post of posts) {
    const previous = themes(post.title, post.content);
    const shared = [...current].filter(term => previous.has(term)).length;
    if (shared >= 5 && shared / Math.max(1, Math.min(current.size, previous.size)) >= 0.35) related++;
  }
  if (related) warnings.push(related + " önceki yazının başlıklarıyla konu örtüşmesi olabilir. Aynı bilgilerin yeniden anlatılıp anlatılmadığını kontrol edin.");

  const markdownLinks = Array.from(content.matchAll(/\[([^\]\n]+)\]\(([^)\n]+)\)/g), match => match[2].trim());
  if (markdownLinks.some(url => !allowed.has(url)) || /\b(?:https?:\/\/|www\.)?(?:www\.)?example\.(?:com|org|net)\b/i.test(content)) {
    warnings.push("Geçersiz veya desteklenmeyen bağlantı var. Önizlemede gerçekten açılabildiğini kontrol edin.");
  }
  if (!markdownLinks.some(url => allowed.has(url)) && /(?:yazımızı|içeriğimizi|rehberimizi|makalemizi|rehberimize|içeriğimize)\s+(?:incele|göz at)/iu.test(content)) {
    warnings.push("Başka bir yazıya atıf yapılmış ancak geçerli bağlantısı yok.");
  }

  const normalized = content.normalize("NFC").toLocaleLowerCase("tr-TR");
  if (/(?:kalabalıktan uzak|tenha yer|ıssız yer|risklerin önüne geçer|riski tamamen ortadan|kesin güven|%100 güven|garanti eder|sorunsuz bir deneyim|sorunsuz bir hale)/u.test(normalized)) {
    warnings.push("Güvenlik açısından riskli öneri veya kesin güvenlik vaadi olabilir. İddiaları doğrulayın, riskli ve garantili ifadeleri yayınlamayın.");
  }
  if (/(?:vpn|şifreleme|anonim|sağlık kontrol|cinsel sağlık|hijyen|doğrulanmış profil)/u.test(normalized)) {
    warnings.push("Mahremiyet, sağlık veya doğrulama iddiaları içeriyor. Güvenilir ve güncel kaynaklarla elle doğrulayın; teknolojiler ve platformlar güvenliği garanti etmez.");
  }
  return warnings;
}

export default function ArticleEditor({ current, posts, password, comparisonReady=true, comparisonError="", retryComparison }: Props) {
  const [f, set] = useState(() => initial(current));
  const [preview, setPreview] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"image" | "draft" | "published" | "">("");
  const dirty = useRef(false);
  const body = useRef<HTMLTextAreaElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const selection = useRef([0, 0]);
  const published = current?.status === "published";
  const slug = current?.slug || makeBlogSlug(f.slug.trim() || f.title);
  const taken = posts.some(post => post.id !== current?.id && post.slug === slug);
  const otherPosts = useMemo(() => posts.filter(post => post.id !== current?.id), [posts, current]);
  const index = useMemo(() => indexPosts(otherPosts), [otherPosts]);
  const links = useMemo(() => [
    { title:"Ana sayfa", url:"/" }, { title:"Blog arşivi", url:"/blog" },
    ...otherPosts.filter(p => p.status === "published").map(p => ({ title:p.title, url:"/blog/" + p.slug }))
  ], [otherPosts]);
  const allowed = useMemo(() => new Set(links.map(item => item.url)), [links]);
  const comparison = useMemo(() => compare(f.content, index), [f.content, index]);
  const { checks, score, sameTitle } = analyze(f, index, comparison, allowed);
  const issues = checks.filter(c => !c.ok);
  const reviewWarnings = useMemo(() => editorialWarnings(f.content, f.title, otherPosts, allowed), [f.content, f.title, otherPosts, allowed]);
  const level = score >= 85 ? "Güçlü" : score >= 60 ? "İyi" : score ? "Geliştirilebilir" : "Başlangıç";
  const stage = score >= 85 ? "good" : score >= 60 ? "medium" : "start";

  useEffect(() => {
    setExpanded(window.matchMedia("(min-width: 781px)").matches);
    function warn(e: BeforeUnloadEvent) {
      if (dirty.current) { e.preventDefault(); e.returnValue = true; }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  function update(changes: Partial<Fields>) {
    dirty.current = true;
    setError("");
    set(prev => ({ ...prev, ...changes }));
  }

  function goTo(id: string) {
    setPreview(false);
    setExpanded(false);
    requestAnimationFrame(() => {
      const field = document.getElementById(id);
      field?.focus({ preventScroll:true });
      field?.scrollIntoView({ block:"center", behavior:"smooth" });
    });
  }

  function format(before: string, after: string, placeholder: string, line = false) {
    const [start,end] = selection.current;
    const prefix = line && start > 0 && f.content[start-1] !== "\n" ? "\n" + before : before;
    const selected = f.content.slice(start,end) || placeholder;
    const value = f.content.slice(0,start) + prefix + selected + after + f.content.slice(end);
    if (value.length > 30000) { setError("Metin 30.000 karakteri geçemez."); return; }
    update({ content:value });
    setShowLinks(false);
    requestAnimationFrame(() => {
      const a = start + prefix.length;
      body.current?.focus();
      body.current?.setSelectionRange(a, a + selected.length);
    });
  }

  async function setCover(file?: File) {
    if (!file || busy) return;
    if (file.size > 8388608 || !["image/png","image/jpeg","image/webp"].includes(file.type)) {
      setError("8 MB veya daha küçük bir JPEG, PNG ya da WebP görseli seçin.");
      return;
    }
    setBusy("image"); setError("");
    try {
      const data = new FormData();
      data.append("cover",file);
      const response = await fetch("/api/blog-panel/cover", { method:"POST", headers:{ "x-blog-panel-password":password }, body:data });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error || "Yükleme başarısız.");
      update({ cover_image:result.url, cover_alt:"" });
    } catch (e) { setError(e instanceof Error ? e.message : "Görsel yüklenemedi."); }
    finally { setBusy(""); }
  }

  async function generateArticle() {
    if (busy || generating) return;
    setGenerating(true);
    setGenerationStep("Önceki makaleler ve anahtar kelimeler inceleniyor…");
    setError("");
    try {
      const response = await fetch("/api/blog-panel/generate", {
        method:"POST",
        headers:{"Content-Type":"application/json","x-blog-panel-password":password},
        body:JSON.stringify({focus:f.focus || "Antalya escort", existing:otherPosts.map(p=>({title:p.title,excerpt:p.excerpt,content:p.content.slice(0,800),slug:p.slug})), links:links.filter(l=>l.url!=="/blog")})
      });
      setGenerationStep("SEO alanları ve özgünlük denetimi tamamlanıyor…");
      const result = await response.json();
      if (!response.ok || !result.article) throw new Error(result.error || "Makale oluşturulamadı.");
      const article = result.article as Partial<Fields>;
      update({title:article.title || "",excerpt:article.excerpt || "",content:article.content || "",
        seo_title:article.seo_title || "",seo_description:article.seo_description || "",
        focus:article.focus || "Antalya escort",tags:article.tags || "",slug:article.slug || "",
        cover_image:f.cover_image,cover_alt:f.cover_alt});
      setPreview(false);
      setExpanded(true);
      setGenerationStep("");
    } catch(e) {setError(e instanceof Error ? e.message : "Makale oluşturulamadı.");}
    finally {setGenerating(false);}
  }

  async function save(status: BlogPost["status"]) {
    if (busy) return;
    setError("");
    if (!f.title.trim()) { setError("Makale başlığını girin."); goTo("title"); return; }
    if (status === "published" && !f.content.trim()) { setError("Yayınlamak için yazı metnini girin."); goTo("content"); return; }
    if (taken) { setError("Bu yazı adresi kullanılıyor."); goTo("slug"); return; }
    if (published && status === "draft" && !window.confirm("Yazı yayından kaldırılıp taslağa alınsın mı?")) return;
    if (status === "published") {
      const warnings = [...reviewWarnings];
      if (!comparisonReady) warnings.unshift("Tam arşiv henüz karşılaştırılmadı. Emin değilseniz taslağı kaydedin.");
      if (sameTitle || comparison.similarity >= 70) warnings.unshift("Başlık veya metin mevcut bir yazıyla örtüşüyor.");
      if (warnings.length && !window.confirm("Yayın öncesi kalite uyarıları:\n\n" + warnings.join("\n\n") + "\n\nBilgileri gözden geçirdiniz mi? Emin değilseniz taslağı kaydedin.")) return;
    }
    const keywords = Array.from(new Set(f.tags.split(/[,;\n]+/).map(t => t.trim()).filter(Boolean)));
    if (keywords.length > 15 || keywords.some(tag => tag.length > 80)) {
      setError("En fazla 15 etiket girin. Her biri 80 karakteri geçmemeli."); goTo("tags"); return;
    }
    setBusy(status);
    try {
      const response = await fetch("/api/blog-panel/posts", {
        method:current ? "PATCH" : "POST",
        headers:{ "Content-Type":"application/json", "x-blog-panel-password":password },
        body:JSON.stringify({ id:current?.id, title:f.title, excerpt:f.excerpt, content:f.content,
          seo_title:f.seo_title, seo_description:f.seo_description, focus_keyword:f.focus, keywords, cover_image:f.cover_image, cover_alt:f.cover_alt, slug, status })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Kayıt başarısız.");
      dirty.current = false;
      try { sessionStorage.setItem("antalya_editor_notice", status === "draft" ? "Taslak kaydedildi." : published ? "Yazı güncellendi." : "Yazı yayınlandı."); } catch {}
      window.location.replace("/blog-panel");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kayıt başarısız.");
      setBusy("");
    }
  }

  return <main className="ed" data-stage={stage}>
    <header className="ed-head">
      <a href="/blog-panel" aria-label="Yazılara dön"><ArrowLeft size={21}/></a>
      <h1>{current ? "Makaleyi düzenle" : "Yeni makale"}</h1>
      <button type="button" onClick={() => {setPreview(!preview); setExpanded(false); window.scrollTo(0,0);}}>
        {preview ? <Pencil size={17}/> : <Eye size={18}/>}{preview ? "Düzenle" : "Önizle"}
      </button>
    </header>
    {!current && <div style={{padding:"14px 20px 0"}}><button type="button" disabled={!!busy || generating} onClick={()=>void generateArticle()} style={{display:"flex",alignItems:"center",gap:9,padding:"12px 18px",background:"#161616",color:"#fff",border:0,borderRadius:10,fontWeight:650,cursor:"pointer"}}><Sparkles size={18}/> AI ile Makale Oluştur</button></div>}
    {generating && <div role="dialog" aria-modal="true" aria-label="Makale oluşturuluyor" style={{position:"fixed",inset:0,zIndex:9999,background:"rgba(0,0,0,.55)",display:"grid",placeItems:"center",padding:20}}><div style={{background:"#fff",color:"#171717",borderRadius:18,padding:30,maxWidth:420,width:"100%",textAlign:"center",boxShadow:"0 18px 70px #0003"}}><LoaderCircle size={35} style={{margin:"0 auto 18px",animation:"spin 1s linear infinite"}}/><h2 style={{fontSize:21,margin:"0 0 10px"}}>Makale oluşturuluyor</h2><p style={{lineHeight:1.6,margin:0}}>{generationStep}</p><small style={{display:"block",marginTop:16,color:"#666"}}>Görseli daha sonra ekleyebilirsiniz. Makale otomatik yayınlanmaz.</small></div></div>}
    <div className="ed-layout">
      <aside className="ed-seo">
        <button type="button" className="ed-toggle" aria-expanded={expanded} aria-controls="checks" onClick={()=>setExpanded(!expanded)}>
          <span className="ed-scoreline"><b>SEO uyumu</b><strong>%{score} · {level}</strong><ChevronDown size={18}/></span>
          <span role="progressbar" aria-label="SEO uyumu" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} className="ed-track">
            <span style={{ width:score + "%" }}/>
          </span>
          <span className="ed-toggle-caption">{issues.length ? issues.length + " öneri" : "Tüm kontroller tamam"} · {expanded ? "Gizle" : "Kontrolleri gör"}</span>
        </button>
        <div className="ed-checks" id="checks" hidden={!expanded}>
          <p>Puan, aşağıdaki editör kontrollerine dayanır. Google sıralamasını tahmin etmez. Öneriler yayınlamaya engel olmaz.</p>
          {[...issues, ...checks.filter(c => c.ok)].map(c => <button key={c.label} type="button" onClick={()=>goTo(c.field)}>
            <span><b>{c.label}</b><span>{c.ok ? <Check size={16} aria-label="Tamam"/> : null}{c.ok ? c.points : 0}/{c.points}</span></span>
            {!c.ok && <small>{c.hint}</small>}
          </button>)}
        </div>
      </aside>

      {preview ? <article className="ed-preview">
        <span className="ed-eyebrow">Makale önizlemesi</span>
        <h1>{f.title || "Başlıksız makale"}</h1>
        {f.cover_image && <img src={f.cover_image} alt={f.cover_alt || f.title}/>}
        {f.excerpt && <p className="ed-lead">{f.excerpt}</p>}
        <div onClick={e => { if ((e.target as HTMLElement).closest("a")) e.preventDefault(); }}>
          {articleContent(f.content, allowed)}
        </div>
      </article> : <fieldset className="ed-fields" disabled={!!busy}>
        <section>
          <label className="ed-label" htmlFor="title">Makale başlığı <Count value={f.title} limit={180}/></label>
          <textarea className="ed-title" id="title" name="title" rows={2} value={f.title} onChange={e=>update({title:e.target.value.replace(/[\r\n]+/g," ")})} maxLength={180} placeholder="Başlığınızı yazın"/>
          {sameTitle && <p className="ed-warning">Bu başlık arşivde zaten var.</p>}
          <label className="ed-label" htmlFor="focus">Odak ifade</label>
          <input id="focus" name="focus" value={f.focus} maxLength={80} onChange={e=>update({focus:e.target.value})} placeholder="Ör. Antalya’da ulaşım"/>
          <small>Yalnızca editörde görünür. Başlık ve metindeki kullanımı kontrol edilir.</small>
          <label className="ed-label" htmlFor="excerpt">Kısa özet <Count value={f.excerpt} limit={360}/></label>
          <textarea id="excerpt" name="excerpt" rows={3} value={f.excerpt} maxLength={360} onChange={e=>update({excerpt:e.target.value})} placeholder="Bu yazı hangi soruyu yanıtlıyor?"/>
        </section>

        <section>
          <label className="ed-label" htmlFor="content">Yazı metni <small>{comparison.count} kelime{comparison.count ? " · " + Math.ceil(comparison.count/200) + " dk" : ""}</small></label>
          <div className="ed-tools">
            <button type="button" aria-label="Bölüm başlığı" onClick={()=>format("## ","","Bölüm başlığı",true)}>H2</button>
            <button type="button" aria-label="Alt başlık" onClick={()=>format("### ","","Alt başlık",true)}>H3</button>
            <button type="button" aria-label="Kalın" onClick={()=>format("**","**","Kalın metin")}><Bold size={17}/></button>
            <button type="button" aria-label="İtalik" onClick={()=>format("*","*","Vurgulu metin")}><Italic size={17}/></button>
            <button type="button" aria-label="Madde ekle" onClick={()=>format("- ","","Liste öğesi",true)}><List size={18}/></button>
            <button type="button" aria-label="İç bağlantı ekle" aria-expanded={showLinks} onClick={()=>setShowLinks(!showLinks)}><Link2 size={18}/></button>
          </div>
          {showLinks && <select aria-label="Bağlantı hedefi" defaultValue="" onChange={e=>{
            const item=links.find(l=>l.url===e.target.value);
            if (item) format("[","]("+item.url+")",item.title);
          }}>
            <option value="" disabled>Bağlantı hedefi seçin</option>
            {links.map(l=><option key={l.url} value={l.url}>{l.title}</option>)}
          </select>}
          <textarea id="content" ref={body} name="content" rows={14} maxLength={30000} value={f.content}
            onSelect={e=>{selection.current=[e.currentTarget.selectionStart,e.currentTarget.selectionEnd];}}
            onChange={e=>{selection.current=[e.target.selectionStart,e.target.selectionEnd];update({content:e.target.value});}}
            placeholder="Yazınıza somut bir yanıtla başlayın. Kendi deneyiminizi ve örneklerinizi ekleyin."/>
          {f.content.trim() && <div className="ed-match" aria-label="Yayın öncesi kalite kontrolü">
            <strong>Yayın öncesi kalite kontrolü</strong>
            <span>{reviewWarnings.length ? reviewWarnings.length + " uyarı" : "Otomatik uyarı bulunmadı"}</span>
            <small>Bu kontrol doğruluk veya özgünlük garantisi değildir. Bilgileri ve kaynakları yayınlamadan önce elle doğrulayın.</small>
            {reviewWarnings.length > 0 && <ul style={{width:"100%",margin:"8px 0 0",paddingLeft:18,lineHeight:1.5}}>
              {reviewWarnings.map(warning => <li key={warning} className="ed-warning">{warning}</li>)}
            </ul>}
          </div>}
          <div className="ed-match">
            <strong>Site içi benzerlik</strong>
            <span>{!comparisonReady ? "Ön kontrol" : comparison.count < 30 && !comparison.similarity ? "En az 30 kelime" : "%"+comparison.similarity}</span>
            <small>{comparison.match && comparison.similarity >= 10 ? "En çok örtüşen yazı · " + comparison.match + ". " : ""}
              {otherPosts.length} kayıtla karşılaştırılır. Yalnızca bu sitedeki kelime dizilerini kontrol eder.</small>
            {!comparisonReady && <small role="status">{comparisonError || "Tam arşiv arka planda yükleniyor; mevcut sonuç kısmi."}{comparisonError && retryComparison && <button type="button" onClick={retryComparison}> Yeniden dene</button>}</small>}
          </div>
        </section>

        <section>
          <h2>Kapak görseli</h2>
          <input type="file" hidden ref={upload} accept="image/jpeg,image/png,image/webp" onChange={e=>{
            void setCover(e.target.files?.[0]);e.target.value="";
          }}/>
          {f.cover_image && <img className="ed-cover" src={f.cover_image} alt={f.cover_alt || "Kapak"}/>}
          <div className="ed-cover-actions">
            <button type="button" id="cover" onClick={()=>upload.current?.click()}>
              <ImagePlus size={20}/>{busy==="image" ? "Yükleniyor…" : f.cover_image ? "Değiştir" : "Görsel yükle"}
            </button>
            {f.cover_image && <button type="button" onClick={()=>update({cover_image:"",cover_alt:""})}>Kaldır</button>}
          </div>
          {f.cover_image ? <>
            <label className="ed-label" htmlFor="cover_alt">Alternatif metin <Count value={f.cover_alt} limit={180}/></label>
            <input id="cover_alt" value={f.cover_alt} maxLength={180} onChange={e=>update({cover_alt:e.target.value})} placeholder="Görseli kısaca tarif edin"/>
          </> : <small>JPEG, PNG veya WebP · En fazla 8 MB. Yüklenen görsele bağlantısı olan herkes erişebilir.</small>}
        </section>

        <section>
          <h2>Arama görünümü</h2>
          <label className="ed-label" htmlFor="seo_title">SEO başlığı <Count value={f.seo_title} limit={65}/></label>
          <input name="seo_title" id="seo_title" value={f.seo_title} maxLength={65} placeholder={f.title || "Makale başlığı kullanılır"} onChange={e=>update({seo_title:e.target.value})}/>
          <label className="ed-label" htmlFor="seo_description">Meta açıklaması <Count value={f.seo_description} limit={170}/></label>
          <textarea name="seo_description" id="seo_description" rows={4} maxLength={170} value={f.seo_description} placeholder="Boşsa kısa özet kullanılır" onChange={e=>update({seo_description:e.target.value})}/>
          <label className="ed-label" htmlFor="slug">Yazı adresi</label>
          <input id="slug" name="slug" readOnly={!!current} maxLength={100} value={f.slug} placeholder={f.title ? slug : "Başlıktan oluşturulur"} onChange={e=>update({slug:e.target.value})}/>
          {taken && <p className="ed-warning">Bu adres daha önce kullanılmış.</p>}
          <label className="ed-label" htmlFor="tags">Yazı etiketleri</label>
          <input name="keywords" id="tags" value={f.tags} placeholder="Virgülle ayırın" onChange={e=>update({tags:e.target.value})}/>
          <small>Etiketler yazının altında görünür.</small>
          <div className="ed-result">
            <span className="ed-eyebrow">Google önizlemesi</span>
            <div>www.antalyaescort.cloud › blog › {slug}</div>
            <strong>{f.seo_title.trim() || f.title.trim() || "Makale başlığı"} | Antalya</strong>
            <p>{f.seo_description.trim() || f.excerpt.trim() || "Özet veya meta açıklaması burada görünür."}</p>
          </div>
          <small>Google, sorguya göre farklı bir başlık veya açıklama gösterebilir.</small>
        </section>
      </fieldset>}
    </div>
    <footer className="ed-footer">
      {error && <p role="alert">{error}</p>}
      <div>
        <button type="button" disabled={!!busy} onClick={()=>void save("draft")}>
          {busy === "draft" ? "Kaydediliyor…" : published ? "Taslağa al" : "Taslağı kaydet"}
        </button>
        <button type="button" disabled={!!busy} className="ed-publish" onClick={()=>void save("published")}>
          {busy === "published" ? "Kaydediliyor…" : published ? "Güncelle" : "Yayınla"} <ArrowUpRight size={17}/>
        </button>
      </div>
    </footer>
  </main>;
}
