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
 const [tab,setTab]=useState<"settings"|"posts"|"backlinks"|"hypestat">("settings");
 const [backlinks,setBacklinks]=useState<Backlink[]>([]);
 const [backlinkBusy,setBacklinkBusy]=useState(false);
 const [backlinkMessage,setBacklinkMessage]=useState("");
 const [backlinkSearch,setBacklinkSearch]=useState("Antalya turizm yaşam");
 const [backlinkResults,setBacklinkResults]=useState<{title:string;url:string;snippet:string;domain?:string}[]>([]);
 const [backlinkForm,setBacklinkForm]=useState({domain:"",page_url:"",contact:"",category:"",method:"editorial",anchor_text:"",link_type:"nofollow",status:"prospect",notes:""});
 const [showEditor,setShowEditor]=useState(false);
 const [hypestatDomains,setHypestatDomains]=useState("antalyaescort.cloud\nantalyahatuns.xyz\nelitemodelescort.com\nturkey.escortface.com\nturkey.escortnews.com");
 const [hypestatResults,setHypestatResults]=useState<any[]>([]);
 const [hypestatBusy,setHypestatBusy]=useState(false);
 const [hypestatMessage,setHypestatMessage]=useState("");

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
 async function discoverBacklinks(){setBacklinkBusy(true);setBacklinkMessage("Yetişkin dizinlerinin başvuru sayfaları kontrol ediliyor…");setBacklinkResults([]);try{const r=await api("/api/blog-panel/backlinks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"discover",keywords:backlinkSearch})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Arama yapılamadı.");setBacklinkResults(d.results||[]);setBacklinkMessage(d.message||"Arama tamamlandı.");}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Arama başarısız.");}finally{setBacklinkBusy(false);}}
 async function saveDiscovered(item:{title:string;url:string;snippet:string;domain?:string}){setBacklinkBusy(true);try{const r=await api("/api/blog-panel/backlinks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({domain:item.domain||item.title,page_url:item.url,category:"Otomatik bulunan yayıncı",method:"editorial",anchor_text:"Antalya",link_type:"nofollow",status:"prospect",notes:item.snippet})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Kaydedilemedi.");setBacklinks(v=>[d.item,...v]);setBacklinkResults(v=>v.filter(x=>x.url!==item.url));setBacklinkMessage("Fırsat kaydedildi.");}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Kaydedilemedi.");}finally{setBacklinkBusy(false);}}
 async function addBacklink(e:React.FormEvent){e.preventDefault();setBacklinkBusy(true);setBacklinkMessage("");try{const r=await api("/api/blog-panel/backlinks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(backlinkForm)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Kayıt eklenemedi.");setBacklinks(v=>[d.item,...v]);setBacklinkForm({domain:"",page_url:"",contact:"",category:"",method:"editorial",anchor_text:"",link_type:"nofollow",status:"prospect",notes:""});setBacklinkMessage("Fırsat kaydedildi.");}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Kayıt eklenemedi.");}finally{setBacklinkBusy(false);}}
 async function checkBacklink(item:Backlink){setBacklinkBusy(true);setBacklinkMessage(item.domain+" kontrol ediliyor…");try{const r=await api("/api/blog-panel/backlinks",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Kontrol edilemedi.");setBacklinks(v=>v.map(x=>x.id===item.id?d.item:x));setBacklinkMessage(d.detail);}catch(e){setBacklinkMessage(e instanceof Error?e.message:"Kontrol başarısız.");}finally{setBacklinkBusy(false);}}
 async function deleteBacklink(item:Backlink){if(!window.confirm(item.domain+" kaydı silinsin mi?"))return;const r=await api("/api/blog-panel/backlinks",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});const d=await r.json();if(!r.ok){setBacklinkMessage(d.error||"Silinemedi.");return;}setBacklinks(v=>v.filter(x=>x.id!==item.id));}
 async function analyzeHypestat(){
   setHypestatBusy(true);setHypestatMessage("HypeStat verileri alınıyor…");setHypestatResults([]);
   try{
     const r=await api("/api/blog-panel/hypestat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({domains:lines(hypestatDomains).slice(0,8)})});
     const d=await r.json();if(!r.ok)throw new Error(d.error||"HypeStat analizi başarısız.");
     setHypestatResults(d.results||[]);
     const ok=(d.results||[]).filter((x:any)=>x.status==="ok").length;
     setHypestatMessage(ok+" alan adı için analiz verisi alındı. Yeni analiz kuyruğa alınan veya verisi bulunmayan siteler ayrıca işaretlendi.");
   }catch(e){setHypestatMessage(e instanceof Error?e.message:"HypeStat bağlantısı başarısız.");}
   finally{setHypestatBusy(false);}
 }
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
    <button onClick={()=>setTab("hypestat")} style={{...button,background:tab==="hypestat"?"#7b263d":"#fff",color:tab==="hypestat"?"#fff":"#6b5558"}}>HypeStat analizi</button>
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
   </section>:tab==="hypestat"?<section style={{display:"grid",gap:12}}>
    <div style={card}>
     <div style={{fontSize:10,letterSpacing:1.5,fontWeight:800,color:"#8b3149"}}>RAKİP VE BACKLINK İNCELEMESİ</div>
     <h2 style={{fontSize:20,margin:"5px 0 7px"}}>HypeStat alan adı analizi</h2>
     <p style={{fontSize:13,color:"#766b68",lineHeight:1.5,margin:"0 0 12px"}}>Kendi siteni ve rakiplerini alt alta yaz. Trafik tahminleri, sıralama ve HypeStat otorite/backlink özetleri tek ekranda karşılaştırılır. En fazla 8 alan adı.</p>
     <textarea rows={6} value={hypestatDomains} onChange={e=>setHypestatDomains(e.target.value)} placeholder={"antalyaescort.cloud\n rakip-site.com"} style={{...input,resize:"vertical"}}/>
     <button disabled={hypestatBusy||!lines(hypestatDomains).length} onClick={()=>void analyzeHypestat()} style={{...button,width:"100%",marginTop:9}}>{hypestatBusy?"Analiz ediliyor…":"📊 Rakipleri analiz et"}</button>
     {hypestatMessage&&<p role="status" style={{fontSize:12,color:"#7b263d",lineHeight:1.5,margin:"10px 0 0"}}>{hypestatMessage}</p>}
    </div>
    {hypestatResults.map((item:any)=>item.status==="ok"?<article key={item.domain} style={{...card,display:"grid",gap:9}}>
     <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",gap:8}}><div style={{minWidth:0}}><strong style={{fontSize:16,overflowWrap:"anywhere"}}>{item.domain}</strong><div style={{fontSize:12,color:"#766b68",marginTop:3}}>{item.title||"Site başlığı bulunamadı"}</div></div><span style={{fontSize:10,fontWeight:800,color:"#26764a",background:"#edf7f0",padding:"5px 8px",borderRadius:20}}>ANALİZ EDİLDİ</span></div>
     <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <div style={{background:"#f7f3f1",borderRadius:9,padding:11}}><div style={{fontSize:10,color:"#817471"}}>AYLIK ZİYARET (TAHMİN)</div><strong style={{fontSize:19}}>{item.monthlyVisits==null?"Veri yok":Number(item.monthlyVisits).toLocaleString("tr-TR")}</strong></div>
      <div style={{background:"#f7f3f1",borderRadius:9,padding:11}}><div style={{fontSize:10,color:"#817471"}}>HYPESTAT OTORİTE</div><strong style={{fontSize:19}}>{item.authorityScore==null?"Veri yok":item.authorityScore+"/100"}</strong></div>
      <div style={{background:"#f7f3f1",borderRadius:9,padding:11}}><div style={{fontSize:10,color:"#817471"}}>GLOBAL SIRALAMA</div><strong style={{fontSize:17}}>{item.globalRank==null?"Veri yok":Number(item.globalRank).toLocaleString("tr-TR")}</strong></div>
      <div style={{background:"#f7f3f1",borderRadius:9,padding:11}}><div style={{fontSize:10,color:"#817471"}}>ÜLKE SIRALAMASI</div><strong style={{fontSize:17}}>{item.countryRank==null?"Veri yok":Number(item.countryRank).toLocaleString("tr-TR")}</strong></div>
     </div>
     <div style={{fontSize:11,color:"#827774"}}>Veri tarihi: {item.updated?new Date(item.updated).toLocaleDateString("tr-TR"):"Belirtilmemiş"} · Trafik kaynağı: {item.trafficSource==="google_analytics"?"Doğrulanmış Google Analytics":"Tahmin"}</div>
     {item.backlinks&&<details style={{borderTop:"1px solid #eee8e4",paddingTop:8}}><summary style={{fontSize:13,fontWeight:700,cursor:"pointer"}}>Backlink ve yönlendiren domain verileri</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontSize:11,color:"#514648",background:"#f8f5f3",padding:10,borderRadius:8,marginTop:8}}>{JSON.stringify(item.backlinks,null,2)}</pre></details>}
     <a href={item.profileUrl} target="_blank" rel="noreferrer" style={{fontSize:12,color:"#7b263d"}}>HypeStat raporunu aç ↗</a>
    </article>:<article key={item.domain} style={{...card,display:"grid",gap:5}}><strong>{item.domain}</strong><span style={{fontSize:12,color:item.status==="pending"?"#987d46":"#a42f43"}}>{item.status==="pending"?"Analiz kuyruğuna alındı":"Analiz alınamadı"} · {item.error}</span></article>)}
    <p style={{fontSize:11,color:"#8a7e7a",lineHeight:1.5,margin:"0 3px"}}>HypeStat trafik verileri tahmindir; kesin ziyaretçi sayısı değildir. Backlink verileri HypeStat bağlantı grafiğine dayanır, tüm bağlantı URL'lerini veya Google Search Console verisini temsil etmez. Ücretsiz hesap limitleri uygulanır.</p>
   </section>:<section style={{display:"grid",gap:12}}>
    <div style={card}><h2 style={{margin:"0 0 6px",fontSize:20}}>Backlink fırsat bulucu</h2><p style={{fontSize:13,color:"#766b68",lineHeight:1.5,margin:"0 0 12px"}}>Her gün Vercel otomatik olarak dizin başvuru sayfalarını kontrol eder. Açık sayfaları kaydeder; CAPTCHA, üyelik veya editör onayı gereken işlemleri otomatik geçmez.</p><input value={backlinkSearch} onChange={e=>setBacklinkSearch(e.target.value)} placeholder="Örn. Antalya turizm, yerel haber, yaşam" style={input}/><button disabled={backlinkBusy} onClick={()=>void discoverBacklinks()} style={{...button,width:"100%",marginTop:9}}>{backlinkBusy?"İlgili siteler aranıyor…":"🔎 Başvuru kaynaklarını tara"}</button>{backlinkMessage&&<p role="status" style={{fontSize:12,color:"#7b263d",margin:"10px 0 0"}}>{backlinkMessage}</p>}</div>
    {backlinkResults.map(item=><article key={item.url} style={{...card,display:"grid",gap:7}}><strong style={{fontSize:14}}>{item.title}</strong><a href={item.url} target="_blank" rel="noreferrer" style={{fontSize:12,color:"#7b263d",overflowWrap:"anywhere"}}>{item.url}</a><p style={{fontSize:12,color:"#766b68",margin:0}}>{item.snippet}</p><button disabled={backlinkBusy} onClick={()=>void saveDiscovered(item)} style={{...button,width:"100%"}}>Fırsatı kaydet</button></article>)}
    <div style={card}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>Kaydedilen fırsatlar ({backlinks.length})</strong><button onClick={()=>void refreshBacklinks()} style={{...button,padding:"8px 10px",fontSize:12}}>Yenile</button></div>{backlinks.map(item=><div key={item.id} style={{borderTop:"1px solid #eee8e4",padding:"12px 0",display:"grid",gap:6}}><strong style={{fontSize:13}}>{item.domain}</strong>{item.page_url&&<a href={item.page_url} target="_blank" rel="noreferrer" style={{fontSize:12,color:"#7b263d",overflowWrap:"anywhere"}}>{item.page_url}</a>}<span style={{fontSize:11,color:"#766b68"}}>{item.status==="live"?"Bağlantı yayında":"Fırsat kaydedildi"}</span><div style={{display:"flex",gap:8}}><button disabled={backlinkBusy} onClick={()=>void checkBacklink(item)} style={{...button,padding:"8px 10px",fontSize:12}}>Bağlantıyı doğrula</button><button onClick={()=>void deleteBacklink(item)} style={{...button,padding:"8px 10px",fontSize:12,background:"#fff",color:"#a42f43",border:"1px solid #ead3d7"}}>Sil</button></div></div>)}{!backlinks.length&&<p style={{fontSize:12,color:"#888",marginBottom:0}}>Henüz kaydedilmiş fırsat yok.</p>}</div>
    <p style={{fontSize:11,color:"#8a7e7a",lineHeight:1.5,margin:"0 3px"}}>Bu sürüm genel arama motoru sonuçlarını ve eski backlink bulucuyu kullanmaz. Yalnızca yetişkin dizinlerinin açık başvuru sayfalarını kontrol eder. Başvuru yayınlanmadan backlink oluşmuş sayılmaz.</p>
   </section>}
   {postMessage&&<p role="status" style={{fontSize:13,color:"#8b3149",padding:"5px 3px"}}>{postMessage}</p>}
   <footer style={{textAlign:"center",fontSize:11,color:"#9a8c88",padding:20}}>ANTALYA · BLOG YAYIN MASASI</footer>
  </div>
 </main>;
}
