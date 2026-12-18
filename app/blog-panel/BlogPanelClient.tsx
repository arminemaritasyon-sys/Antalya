"use client";
import { useEffect, useState } from "react";

type Backlink = {id:number;domain:string;page_url:string;contact:string;category:string;method:string;anchor_text:string;link_type:string;status:string;notes:string;http_status:number|null;last_checked:string|null};
type Post = { id:number; slug:string; title:string; excerpt:string; content:string; seo_title:string; seo_description:string; keywords:string[]; cover_image:string; status:"draft"|"published"; created_at:string };
const input: React.CSSProperties = { width:"100%", border:"1px solid #ded8d4", borderRadius:9, padding:"12px 13px", minHeight:45, fontSize:15, color:"#272321", background:"#fff", outline:"none" };
const button: React.CSSProperties = { border:0, borderRadius:9, padding:"12px 15px", background:"#7b263d", color:"#fff", fontWeight:700, fontSize:14, cursor:"pointer" };
const card: React.CSSProperties = { background:"#fff", border:"1px solid #eee8e4", borderRadius:14, padding:17, boxShadow:"0 8px 24px rgba(45,25,25,.035)" };
const lines = (s:string) => s.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
export default function BlogPanelClient(){
 const [password,setPassword]=useState("");
 const [unlocked,setUnlocked]=useState(false);
 const [loginBusy,setLoginBusy]=useState(false);
 const [loginError,setLoginError]=useState("");
 const [keywords,setKeywords]=useState("");
 const [competitors,setCompetitors]=useState("");
 const [minutes,setMinutes]=useState("30");
 const [intensity,setIntensity]=useState(55);
 const [enabled,setEnabled]=useState(false);
 const [settingsBusy,setSettingsBusy]=useState(false);
 const [status,setStatus]=useState("");
 const [nextRun,setNextRun]=useState("");
 const [posts,setPosts]=useState<Post[]>([]);
 const [loadingPosts,setLoadingPosts]=useState(false);
 const [topic,setTopic]=useState("");
 const [manualCompetitors,setManualCompetitors]=useState("");
 const [generated,setGenerated]=useState<any>(null);
 const [generating,setGenerating]=useState(false);
 const [instantBusy,setInstantBusy]=useState(false);
 const [savingPost,setSavingPost]=useState(false);
 const [editing,setEditing]=useState<number|null>(null);
 const [postMessage,setPostMessage]=useState("");
 const [tab,setTab]=useState<"settings"|"posts"|"backlinks">("settings");
 const [backlinks,setBacklinks]=useState<Backlink[]>([]);
 const [backlinkBusy,setBacklinkBusy]=useState(false);
 const [backlinkMessage,setBacklinkMessage]=useState("");
 const [backlinkForm,setBacklinkForm]=useState({domain:"",page_url:"",contact:"",category:"",method:"editorial",anchor_text:"",link_type:"nofollow",status:"prospect",notes:""});
 const [showEditor,setShowEditor]=useState(false);

 async function api(path:string, init:RequestInit={}) {
   return fetch(path,{...init,headers:{...(init.headers||{}),"x-blog-panel-password":password},cache:"no-store"});
 }
 async function loadAll(secret:string){
   const [s,p]=await Promise.all([
     fetch("/api/blog-panel/automation",{headers:{"x-blog-panel-password":secret},cache:"no-store"}),
     fetch("/api/blog-panel/posts",{headers:{"x-blog-panel-password":secret},cache:"no-store"})
   ]);
   if(s.status===401||p.status===401) throw new Error("Oturum doğrulanamadı. Şifreni yeniden gir.");
   const sd=await s.json(); const pd=await p.json();
   if(!s.ok) throw new Error(sd.error||"Ayarlar yüklenemedi.");
   if(!p.ok) throw new Error(pd.error||"Bloglar yüklenemedi.");
   setKeywords((sd.keywords||[]).join("\n")); setCompetitors((sd.competitor_urls||[]).join("\n"));
   setMinutes(String(sd.interval_minutes||30)); setIntensity(Number(sd.content_intensity??55));
   setEnabled(Boolean(sd.enabled)); setNextRun(sd.next_run_at||""); setPosts(pd);
 }
 useEffect(()=>{
   const saved=sessionStorage.getItem("antalya_blog_panel_session");
   if(saved){setPassword(saved);loadAll(saved).then(()=>setUnlocked(true)).catch(()=>{sessionStorage.removeItem("antalya_blog_panel_session");});}
 },[]);
 async function login(e:React.FormEvent){
   e.preventDefault(); setLoginBusy(true); setLoginError("");
   try{await loadAll(password);sessionStorage.setItem("antalya_blog_panel_session",password);setUnlocked(true);}
   catch(err){setLoginError(err instanceof Error?err.message:"Giriş yapılamadı.");}
   finally{setLoginBusy(false);}
 }
 async function refresh(){
   try{await loadAll(password);setStatus("Kaydedilmiş bilgiler yenilendi.");}
   catch(e){setStatus(e instanceof Error?e.message:"Yenileme başarısız.");}
 }
 async function saveSettings(turnOn=enabled){
   setSettingsBusy(true);setStatus("");
   try{
     const r=await api("/api/blog-panel/automation",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:turnOn,interval_minutes:Number(minutes)||30,competitor_urls:lines(competitors),keywords:lines(keywords),content_intensity:intensity})});
     const d=await r.json();if(!r.ok)throw new Error(d.error||"Ayarlar kaydedilemedi.");
     setEnabled(Boolean(d.enabled));setNextRun(d.next_run_at||"");
     setStatus(turnOn?"Otomasyon açıldı. Bloglar belirlediğin aralıkta sırayla yayınlanacak.":"Ayarların kaydedildi.");
   }catch(e){setStatus(e instanceof Error?e.message:"İşlem başarısız.");}
   finally{setSettingsBusy(false);}
 }
 async function publishImmediately(){
   const topics=lines(keywords);
   if(!topics.length){setStatus("Önce en az bir anahtar kelime yaz.");return;}
   const competitorUrls=lines(competitors);
   const previousArticles=posts.filter(p=>p.status==="published").slice(0,10).map(p=>({title:p.title,keywords:p.keywords||[],excerpt:p.excerpt||p.content?.slice(0,500)||""}));
   const batchHistory=previousArticles;
   setInstantBusy(true);setStatus("Toplu yayın hazırlanıyor…");
   let published=0;
   try{
     for(let i=0;i<topics.length;i++){
       const currentTopic=topics[i];
       setStatus((i+1)+"/"+topics.length+" · “"+currentTopic+"” konusu için rakip analizi ve blog hazırlanıyor…");
       const r=await api("/api/blog-generator/stream",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic:currentTopic,competitors:competitorUrls,intensity,existingArticles:batchHistory})});
       if(!r.ok){const d=await r.json();throw new Error(currentTopic+": "+(d.error||"Blog oluşturulamadı."));}
       const reader=r.body?.getReader();if(!reader)throw new Error("Yanıt akışı alınamadı.");
       const decoder=new TextDecoder();let buffer="";let final:any=null;
       while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const parts=buffer.split("\n\n");buffer=parts.pop()||"";
         for(const part of parts){const line=part.split("\n").find(x=>x.startsWith("data: "));if(!line)continue;const ev=JSON.parse(line.slice(6));if(ev.type==="error")throw new Error(currentTopic+": "+(ev.error||"İçerik üretilemedi."));if(ev.type==="result")final=ev.result;}
       }
       if(!final?.title||!final?.markdown)throw new Error(currentTopic+": Blog taslağı alınamadı.");
       const save=await api("/api/blog-panel/posts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:final.title,excerpt:final.excerpt||final.markdown.replace(/^#+.*$/gm,"").slice(0,320),content:final.markdown,seo_title:final.seoTitle||final.title,seo_description:final.metaDescription||"",keywords:Array.isArray(final.keywords)?final.keywords:[currentTopic],status:"published"})});
       const saved=await save.json();if(!save.ok)throw new Error(currentTopic+": "+(saved.error||"Blog yayınlanamadı."));
       published++;
       batchHistory.unshift({title:final.title,keywords:Array.isArray(final.keywords)?final.keywords:[],excerpt:final.excerpt||final.markdown.slice(0,500)});
     }
     setStatus(published+" blogun tamamı hemen yayınlandı. Tüm anahtar kelimeler, rakip bağlantıları ve seçtiğin %"+intensity+" içerik tonu kullanıldı.");
     await refreshPosts();
   }catch(e){setStatus((published?published+" blog yayınlandı; ":"")+(e instanceof Error?e.message:"Yayınlama başarısız."));await refreshPosts();}
   finally{setInstantBusy(false);}
 }
 async function generate(){
   if(!topic.trim())return;
   setGenerating(true);setPostMessage("");setGenerated(null);
   try{
     const r=await api("/api/blog-generator/stream",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic,competitors:lines(manualCompetitors),intensity,existingArticles:posts.filter(p=>p.status==="published").slice(0,10).map(p=>({title:p.title,keywords:p.keywords||[],excerpt:p.excerpt||p.content?.slice(0,500)||""}))})});
     if(!r.ok){const d=await r.json();throw new Error(d.error||"Blog oluşturulamadı.");}
     const reader=r.body?.getReader();if(!reader)throw new Error("Yanıt alınamadı.");
     const decoder=new TextDecoder();let buffer="";let final:any=null;
     while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const parts=buffer.split("\n\n");buffer=parts.pop()||"";
       for(const part of parts){const line=part.split("\n").find(x=>x.startsWith("data: "));if(!line)continue;const ev=JSON.parse(line.slice(6));if(ev.type==="result")final=ev.result;if(ev.type==="error")throw new Error(ev.error||"İçerik üretilemedi.");}
     }
     if(!final)throw new Error("Blog taslağı alınamadı.");setGenerated(final);setShowEditor(true);
   }catch(e){setPostMessage(e instanceof Error?e.message:"Blog oluşturulamadı.");}
   finally{setGenerating(false);}
 }
 async function savePost(publish:boolean){
   if(!generated?.title||!generated?.markdown)return;
   setSavingPost(true);setPostMessage("");
   try{
     const body={id:editing,title:generated.title,excerpt:generated.excerpt||generated.markdown.replace(/^#+.*$/gm,"").slice(0,320),content:generated.markdown,seo_title:generated.seoTitle||generated.title,seo_description:generated.metaDescription||"",keywords:Array.isArray(generated.keywords)?generated.keywords:[topic],status:publish?"published":"draft"};
     const r=await api("/api/blog-panel/posts",{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
     const d=await r.json();if(!r.ok)throw new Error(d.error||"Blog kaydedilemedi.");
     setPostMessage(publish?"Blog yayınlandı.":"Taslak kaydedildi.");setEditing(null);setGenerated(null);setTopic("");setShowEditor(false);await refreshPosts();
   }catch(e){setPostMessage(e instanceof Error?e.message:"Kaydetme başarısız.");}
   finally{setSavingPost(false);}
 }
 async function refreshBacklinks(){setBacklinkBusy(true);try{const r=await api("/api/blog-panel/backlinks");const d=await r.json();if(!r.ok)throw new Error(d.error||"Backlink kayıtları alınamadı.");setBacklinks(d);}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Liste alınamadı.");}finally{setBacklinkBusy(false);}}
 async function addBacklink(e:React.FormEvent){e.preventDefault();setBacklinkBusy(true);setBacklinkMessage("");try{const r=await api("/api/blog-panel/backlinks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(backlinkForm)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Kayıt eklenemedi.");setBacklinks(v=>[d.item,...v]);setBacklinkForm({domain:"",page_url:"",contact:"",category:"",method:"editorial",anchor_text:"",link_type:"nofollow",status:"prospect",notes:""});setBacklinkMessage("Fırsat kaydedildi.");}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Kayıt eklenemedi.");}finally{setBacklinkBusy(false);}}
 async function checkBacklink(item:Backlink){setBacklinkBusy(true);setBacklinkMessage(item.domain+" kontrol ediliyor…");try{const r=await api("/api/blog-panel/backlinks",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Kontrol edilemedi.");setBacklinks(v=>v.map(x=>x.id===item.id?d.item:x));setBacklinkMessage(d.detail);}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Kontrol başarısız.");}finally{setBacklinkBusy(false);}}
 async function deleteBacklink(item:Backlink){if(!window.confirm(item.domain+" kaydı silinsin mi?"))return;const r=await api("/api/blog-panel/backlinks",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});const d=await r.json();if(!r.ok){setBacklinkMessage(d.error||"Silinemedi.");return;}setBacklinks(v=>v.filter(x=>x.id!==item.id));}
 async function refreshPosts(){setLoadingPosts(true);try{const r=await api("/api/blog-panel/posts");const d=await r.json();if(!r.ok)throw new Error(d.error||"Bloglar alınamadı.");setPosts(d);}catch(e){setPostMessage(e instanceof Error?e.message:"Liste alınamadı.");}finally{setLoadingPosts(false);}}
 function editPost(post:Post){
   setEditing(post.id);setGenerated({title:post.title,seoTitle:post.seo_title||post.title,metaDescription:post.seo_description,keywords:post.keywords||[],excerpt:post.excerpt,markdown:post.content,sources:[]});setTopic((post.keywords||[])[0]||"");setShowEditor(true);setTab("posts");window.scrollTo({top:0,behavior:"smooth"});
 }
 async function deletePost(post:Post){
   if(!window.confirm('“'+post.title+'” yazısı silinsin mi?'))return;
   const r=await api("/api/blog-panel/posts",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:post.id})});const d=await r.json();
   if(!r.ok){setPostMessage(d.error||"Silinemedi.");return;}setPosts(v=>v.filter(x=>x.id!==post.id));setPostMessage("Blog silindi.");
 }
 if(!unlocked)return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:20,background:"#f3efec",fontFamily:"Arial,sans-serif"}}>
   <form onSubmit={login} style={{...card,width:"min(100%,390px)",padding:26,borderRadius:18}}>
     <div style={{fontSize:11,fontWeight:800,letterSpacing:2,color:"#8b3149"}}>ANTALYA · YAYIN MASASI</div>
     <h1 style={{fontSize:27,color:"#282321",margin:"10px 0 7px"}}>Blog paneli</h1>
     <p style={{fontSize:14,color:"#777",lineHeight:1.5,margin:"0 0 20px"}}>Devam etmek için yönetici şifreni gir.</p>
     <input autoFocus type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Yönetici şifresi" style={input}/>
     {loginError&&<p style={{color:"#a52b42",fontSize:13}}>{loginError}</p>}
     <button disabled={loginBusy||!password} style={{...button,width:"100%",marginTop:13}}>{loginBusy?"Kontrol ediliyor…":"Panele gir"}</button>
   </form>
 </main>;
 return <main style={{minHeight:"100vh",background:"#f4f0ed",color:"#282321",padding:"18px 12px 50px",fontFamily:"Arial,sans-serif"}}>
  <div style={{maxWidth:850,margin:"0 auto"}}>
   <header style={{...card,background:"#38262a",color:"#fff",border:0,padding:"22px 20px",marginBottom:13}}>
    <div style={{fontSize:10,letterSpacing:2,fontWeight:800,color:"#e6b9c4"}}>ANTALYA · İÇERİK YAYIN MASASI</div>
    <h1 style={{fontSize:26,margin:"7px 0 4px"}}>Blog stüdyosu</h1>
    <p style={{margin:0,fontSize:13,color:"#e4d8d9"}}>Ayarlarını bir kez kaydet. İçeriklerini buradan yönet.</p>
   </header>
   <nav style={{display:"flex",gap:8,marginBottom:13}}>
    <button onClick={()=>setTab("settings")} style={{...button,background:tab==="settings"?"#7b263d":"#fff",color:tab==="settings"?"#fff":"#6b5558"}}>Yayın ayarları</button>
    <button onClick={()=>{setTab("posts");void refreshPosts();}} style={{...button,background:tab==="posts"?"#7b263d":"#fff",color:tab==="posts"?"#fff":"#6b5558"}}>Bloglarım · {posts.length}</button>
    <button onClick={()=>{setTab("backlinks");void refreshBacklinks();}} style={{...button,background:tab==="backlinks"?"#7b263d":"#fff",color:tab==="backlinks"?"#fff":"#6b5558"}}>Backlink yönetimi</button>
    <button onClick={()=>void refresh()} style={{...button,marginLeft:"auto",background:"#fff",color:"#6b5558"}}>Yenile</button>
   </nav>
   {tab==="settings"?<section style={{...card,display:"grid",gap:14}}>
    <div><div style={{fontSize:10,letterSpacing:1.5,fontWeight:800,color:"#8b3149"}}>01 / İÇERİK KAYNAKLARI</div><h2 style={{fontSize:19,margin:"5px 0"}}>Konularını belirle</h2></div>
    <label style={{fontSize:13,fontWeight:700}}>Anahtar kelimeler<textarea rows={5} value={keywords} onChange={e=>setKeywords(e.target.value)} placeholder={"Her satıra bir konu yaz\nAntalya'da partner uyumu\nGüvenli buluşma önerileri"} style={{...input,marginTop:7,resize:"vertical"}}/></label>
    <label style={{fontSize:13,fontWeight:700}}>Rakip sayfalar <span style={{fontWeight:400,color:"#888"}}>(isteğe bağlı)</span><textarea rows={4} value={competitors} onChange={e=>setCompetitors(e.target.value)} placeholder={"Her satıra bir URL yapıştır\nhttps://ornek.com/yazi"} style={{...input,marginTop:7,resize:"vertical"}}/></label>
    <div style={{borderTop:"1px solid #eee5e1",paddingTop:13}}><div style={{fontSize:10,letterSpacing:1.5,fontWeight:800,color:"#8b3149"}}>02 / YAZIM TONU</div><h2 style={{fontSize:18,margin:"5px 0 8px"}}>Erotik içerik düzeyi</h2><div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:7}}><span>Bilgilendirici</span><strong style={{color:"#8b3149"}}>%{intensity}</strong><span>Daha cesur</span></div><input aria-label="Erotik içerik düzeyi" type="range" min="0" max="100" step="5" value={intensity} onChange={e=>setIntensity(Number(e.target.value))} style={{width:"100%",accentColor:"#8b3149"}}/><p style={{fontSize:12,color:"#888",margin:"6px 0 0"}}>Bu oran yetişkinlere yönelik romantik, flörtöz ve erotik anlatımın cesaretini belirler. İçerikler yetişkinler arasında karşılıklı rıza ve güven çerçevesinde hazırlanır; grafik cinsel eylem tasvirleri kullanılmaz.</p></div>
    <div style={{borderTop:"1px solid #eee5e1",paddingTop:13}}><div style={{fontSize:10,letterSpacing:1.5,fontWeight:800,color:"#8b3149"}}>03 / YAYIN TAKVİMİ</div><h2 style={{fontSize:18,margin:"5px 0 9px"}}>Otomatik yayın</h2>
     <label style={{fontSize:13,fontWeight:700}}>Kaç dakikada bir blog yayınlansın?<input type="number" min="1" max="1440" value={minutes} onChange={e=>setMinutes(e.target.value)} style={{...input,marginTop:7}}/></label>
     <p style={{fontSize:12,color:"#888",margin:"7px 0 0"}}>Panel kapalıyken de sunucuda çalışır. Kelime listesi bitince otomatik durur.</p>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
     <button disabled={settingsBusy} onClick={()=>void saveSettings(enabled)} style={{...button,background:"#fff",color:"#7b263d",border:"1px solid #7b263d"}}>{settingsBusy?"Kaydediliyor…":"Ayarları kaydet"}</button>
     <button disabled={settingsBusy} onClick={()=>void saveSettings(!enabled)} style={{...button,background:enabled?"#61575a":"#26764a"}}>{settingsBusy?"Bekle…":enabled?"Otomasyonu durdur":"Otomasyonu başlat"}</button>
    </div>
    <div style={{fontSize:12,color:"#716568",background:"#f7f3f1",padding:11,borderRadius:9}}>{enabled?"● Otomasyon açık":"○ Otomasyon kapalı"}{nextRun&&<><br/>Sonraki çalışma: {new Date(nextRun).toLocaleString("tr-TR")}</>}{status&&<><br/>{status}</>}</div>
    <button disabled={instantBusy||settingsBusy||!lines(keywords).length} onClick={()=>void publishImmediately()} style={{...button,width:"100%",background:"#26764a",padding:"15px 16px",fontSize:15}}>{instantBusy?"Bloglar sırayla hazırlanıyor ve yayınlanıyor…":"⚡ Hemen ekle ve tüm blogları yayınla"}</button>
    <p style={{fontSize:12,color:"#888",margin:"-7px 0 0",textAlign:"center"}}>Listedeki tüm anahtar kelimeler kullanılır. Her blog seçtiğin içerik yüzdesi ve eklediğin rakip sayfalar incelenerek ayrı ayrı hazırlanıp hemen yayınlanır. Zamanlayıcı beklenmez.</p>
   </section>:tab==="posts"?<section style={{display:"grid",gap:10}}>
     <div style={{...card,display:"flex",alignItems:"center",justifyContent:"space-between"}}><div><h2 style={{margin:0,fontSize:19}}>Yayınlanan bloglar</h2><p style={{margin:"4px 0 0",fontSize:12,color:"#888"}}>Yazılarını düzenle veya kaldır.</p></div><button style={button} onClick={()=>{setEditing(null);setGenerated(null);setTopic("");setShowEditor(true);}}>+ Yeni yazı</button></div>
     {showEditor&&<div style={{...card,display:"grid",gap:10}}><h3 style={{margin:0}}>{editing?"Blogu düzenle":"Yeni blog oluştur"}</h3><input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="Anahtar kelime / konu" style={input}/>{!generated&&<textarea rows={3} value={manualCompetitors} onChange={e=>setManualCompetitors(e.target.value)} placeholder="Rakip sayfa URL'leri (isteğe bağlı, alt alta)" style={{...input,resize:"vertical"}}/>}
       {!generated?<button disabled={generating||!topic.trim()} onClick={()=>void generate()} style={button}>{generating?"Blog hazırlanıyor…":"Blog taslağı oluştur"}</button>:<><label style={{fontSize:12,fontWeight:700}}>Yazı başlığı (H1)<input value={generated.title} onChange={e=>setGenerated({...generated,title:e.target.value})} style={{...input,marginTop:5}}/></label><label style={{fontSize:12,fontWeight:700}}>Google SEO başlığı<input value={generated.seoTitle||generated.title} maxLength={65} onChange={e=>setGenerated({...generated,seoTitle:e.target.value})} style={{...input,marginTop:5}}/><span style={{fontSize:11,color:"#888"}}>{(generated.seoTitle||generated.title).length}/65 karakter</span></label><label style={{fontSize:12,fontWeight:700}}>Meta açıklaması<textarea rows={3} maxLength={170} value={generated.metaDescription||""} onChange={e=>setGenerated({...generated,metaDescription:e.target.value})} placeholder="SEO açıklaması" style={{...input,marginTop:5}}/><span style={{fontSize:11,color:"#888"}}>{(generated.metaDescription||"").length}/170 karakter</span></label><label style={{fontSize:12,fontWeight:700}}>SEO anahtar kelimeleri<textarea rows={2} value={(generated.keywords||[]).join(", ")} onChange={e=>setGenerated({...generated,keywords:lines(e.target.value).slice(0,15)})} placeholder="Ana kelime ve ilişkili aramalar" style={{...input,marginTop:5}}/></label><textarea rows={16} value={generated.markdown||""} onChange={e=>setGenerated({...generated,markdown:e.target.value})} style={{...input,resize:"vertical"}}/><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}><button disabled={savingPost} onClick={()=>void savePost(false)} style={{...button,background:"#fff",color:"#7b263d",border:"1px solid #7b263d"}}>Taslak kaydet</button><button disabled={savingPost} onClick={()=>void savePost(true)} style={button}>Yayınla</button></div></>}
       <button onClick={()=>{setShowEditor(false);setGenerated(null);setEditing(null);}} style={{...button,background:"#f4f0ed",color:"#62575a"}}>Kapat</button>
     </div>}
     {loadingPosts?<div style={card}>Bloglar yükleniyor…</div>:posts.map(post=><article key={post.id} style={{...card,display:"flex",gap:12,alignItems:"center"}}><div style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:14,lineHeight:1.4}}>{post.title}</strong><span style={{fontSize:11,color:post.status==="published"?"#26764a":"#987d46"}}>{post.status==="published"?"YAYINDA":"TASLAK"} · {new Date(post.created_at).toLocaleDateString("tr-TR")}</span></div><button onClick={()=>editPost(post)} style={{...button,padding:"9px 11px",fontSize:12}}>Düzenle</button><button onClick={()=>void deletePost(post)} style={{...button,padding:"9px 11px",fontSize:12,background:"#fff",color:"#a42f43",border:"1px solid #ead3d7"}}>Sil</button></article>)}
     {!loadingPosts&&!posts.length&&<div style={card}>Henüz blog yazısı yok.</div>}
   </section>:<section style={{display:"grid",gap:12}}><div style={card}><h2 style={{margin:"0 0 6px",fontSize:20}}>Backlink fırsatları</h2><p style={{fontSize:13,color:"#766b68",lineHeight:1.5,margin:0}}>Yayıncıları kaydet, iletişim ve yayın durumunu izle. Otomatik spam gönderimi yapılmaz; yayıncı onayı gerekir.</p></div><form onSubmit={addBacklink} style={{...card,display:"grid",gap:9}}><strong>Yeni fırsat ekle</strong><input required value={backlinkForm.domain} onChange={e=>setBacklinkForm({...backlinkForm,domain:e.target.value})} placeholder="Site / alan adı" style={input}/><input value={backlinkForm.page_url} onChange={e=>setBacklinkForm({...backlinkForm,page_url:e.target.value})} placeholder="Bağlantının yayınlanacağı sayfa URLsi" style={input}/><input value={backlinkForm.contact} onChange={e=>setBacklinkForm({...backlinkForm,contact:e.target.value})} placeholder="İletişim e-postası veya sayfası" style={input}/><input value={backlinkForm.category} onChange={e=>setBacklinkForm({...backlinkForm,category:e.target.value})} placeholder="Kategori / konu uyumu" style={input}/><input value={backlinkForm.anchor_text} onChange={e=>setBacklinkForm({...backlinkForm,anchor_text:e.target.value})} placeholder="Bağlantı metni (doğal marka adı)" style={input}/><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}><select value={backlinkForm.method} onChange={e=>setBacklinkForm({...backlinkForm,method:e.target.value})} style={input}><option value="editorial">Editoryal içerik</option><option value="partnership">İş birliği</option><option value="directory">İlgili rehber / dizin</option><option value="resource">Kaynak sayfası</option></select><select value={backlinkForm.link_type} onChange={e=>setBacklinkForm({...backlinkForm,link_type:e.target.value})} style={input}><option value="nofollow">Nofollow</option><option value="sponsored">Sponsored</option><option value="ugc">UGC</option><option value="follow">Follow</option></select></div><select value={backlinkForm.status} onChange={e=>setBacklinkForm({...backlinkForm,status:e.target.value})} style={input}><option value="prospect">Fırsat bulundu</option><option value="contacted">İletişime geçildi</option><option value="approved">Onaylandı</option><option value="live">Yayında</option><option value="rejected">Reddedildi</option></select><textarea rows={2} value={backlinkForm.notes} onChange={e=>setBacklinkForm({...backlinkForm,notes:e.target.value})} placeholder="Notlar / yayıncı şartları" style={{...input,resize:"vertical"}}/><button disabled={backlinkBusy} style={button}>{backlinkBusy?"Kaydediliyor…":"Fırsatı kaydet"}</button></form>{backlinkMessage&&<div style={{...card,fontSize:13,color:"#7b263d"}}>{backlinkMessage}</div>}{backlinks.map(item=><article key={item.id} style={{...card,display:"grid",gap:7}}><div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><strong style={{fontSize:15,overflowWrap:"anywhere"}}>{item.domain}</strong><span style={{fontSize:11,color:item.status==="live"?"#26764a":"#8b3149"}}>{({prospect:"FIRSAT",contacted:"İLETİŞİMDE",approved:"ONAYLANDI",live:"YAYINDA",rejected:"REDDEDİLDİ"} as any)[item.status]||item.status}</span></div>{item.page_url&&<a href={item.page_url} target="_blank" rel="noreferrer" style={{fontSize:12,color:"#7b263d",overflowWrap:"anywhere"}}>{item.page_url}</a>}<div style={{fontSize:12,color:"#766b68"}}>{[item.category,item.method,item.link_type,item.contact].filter(Boolean).join(" · ")}</div>{item.anchor_text&&<div style={{fontSize:12}}>Bağlantı metni: {item.anchor_text}</div>}{item.notes&&<div style={{fontSize:12,color:"#766b68"}}>{item.notes}</div>}<div style={{fontSize:11,color:"#888"}}>HTTP: {item.http_status??"Kontrol edilmedi"} · Son kontrol: {item.last_checked?new Date(item.last_checked).toLocaleString("tr-TR"):"—"}</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button disabled={backlinkBusy} onClick={()=>void checkBacklink(item)} style={{...button,padding:"9px 11px",fontSize:12}}>Bağlantıyı kontrol et</button><button onClick={()=>void deleteBacklink(item)} style={{...button,padding:"9px 11px",fontSize:12,background:"#fff",color:"#a42f43",border:"1px solid #ead3d7"}}>Sil</button></div></article>) }{!backlinks.length&&!backlinkBusy&&<div style={card}>Henüz backlink fırsatı eklenmedi.</div>}{backlinkBusy&&<div style={card}>İşlem sürüyor…</div>}</section>}
   {postMessage&&<p role="status" style={{fontSize:13,color:"#8b3149",padding:"5px 3px"}}>{postMessage}</p>}
   <footer style={{textAlign:"center",fontSize:11,color:"#9a8c88",padding:20}}>ANTALYA · BLOG YAYIN MASASI</footer>
  </div>
 </main>;
}
