"use client";
import { useEffect, useState } from "react";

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
 const [posts,setPosts]=useState<Post[]>([]);
 const [loadingPosts,setLoadingPosts]=useState(false);
 const [savingPost,setSavingPost]=useState(false);
 const [editor,setEditor]=useState<Post | "new" | null>(null);
 const [postMessage,setPostMessage]=useState("");
 const [tab,setTab]=useState<"posts"|"hypestat">("posts");
 const [hypestatDomains,setHypestatDomains]=useState("antalyaescort.cloud\nantalyahatuns.xyz\nelitemodelescort.com\nturkey.escortface.com\nturkey.escortnews.com");
 const [hypestatResults,setHypestatResults]=useState<any[]>([]);
 const [hypestatBusy,setHypestatBusy]=useState(false);
 const [hypestatMessage,setHypestatMessage]=useState("");

 async function api(path:string, init:RequestInit={}) {
   return fetch(path,{...init,headers:{...(init.headers||{}),"x-blog-panel-password":password},cache:"no-store"});
 }

 async function loadPosts(secret: string) {
   const response = await fetch("/api/blog-panel/posts", {
     headers: { "x-blog-panel-password": secret },
     cache: "no-store"
   });
   if (response.status === 401) throw new Error("Oturum doğrulanamadı. Şifreni yeniden gir.");
   const data = await response.json();
   if (!response.ok) throw new Error(data.error || "Yazılar yüklenemedi.");
   setPosts(data);
 }
 useEffect(()=>{
   const saved=sessionStorage.getItem("antalya_blog_panel_session");
   if(saved){setPassword(saved);loadPosts(saved).then(()=>setUnlocked(true)).catch(()=>{sessionStorage.removeItem("antalya_blog_panel_session");});}
 },[]);
 async function login(e:React.FormEvent){
   e.preventDefault(); setLoginBusy(true); setLoginError("");
   try{await loadPosts(password);sessionStorage.setItem("antalya_blog_panel_session",password);setUnlocked(true);}
   catch(err){setLoginError(err instanceof Error?err.message:"Giriş yapılamadı.");}
   finally{setLoginBusy(false);}
 }

 async function refreshPosts() {
   setLoadingPosts(true);
   try { await loadPosts(password); }
   catch (e) { setPostMessage(e instanceof Error ? e.message : "Liste alınamadı."); }
   finally { setLoadingPosts(false); }
 }

 function openEditor(value: Post | "new") {
   setPostMessage("");
   setEditor(value);
   window.scrollTo({ top: 0, behavior: "smooth" });
 }

 const current = editor === "new" ? null : editor;
 async function savePost(event: React.FormEvent<HTMLFormElement>) {
   event.preventDefault();
   if (savingPost || !editor) return;
   const fields = new FormData(event.currentTarget);
   const read = (name: string) => String(fields.get(name) ?? "").trim();
   const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
   if (action !== "draft" && action !== "published") return;
   const publish = action === "published";
   if (!publish && current?.status === "published" && !window.confirm("Yazı yayından kaldırılıp taslağa alınsın mı?")) return;
   const body = {
     id: current?.id,
     title: read("title"),
     content: read("content"),
     excerpt: read("excerpt"),
     seo_title: read("seo_title"),
     seo_description: read("seo_description"),
     keywords: lines(read("keywords")),
     status: publish ? "published" : "draft"
   };
   if (!body.title || !body.content) {
     setPostMessage("Başlık ve yazı içeriği gerekli.");
     return;
   }
   setSavingPost(true);
   setPostMessage("");
   try {
     const response = await api("/api/blog-panel/posts", {
       method: current ? "PATCH" : "POST",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify(body)
     });
     const result = await response.json();
     if (!response.ok) throw new Error(result.error || "Yazı kaydedilemedi.");
     setEditor(null);
     setPostMessage(publish ? "Yazı yayında." : "Taslak kaydedildi.");
     await refreshPosts();
   } catch (e) {
     setPostMessage(e instanceof Error ? e.message : "Kaydetme başarısız.");
   } finally {
     setSavingPost(false);
   }
 }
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

 async function deletePost(post: Post) {
   if (!window.confirm('“' + post.title + '” yazısı silinsin mi?')) return;
   try {
     const response = await api("/api/blog-panel/posts", {
       method: "DELETE",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({ id: post.id })
     });
     if (!response.ok) throw new Error((await response.json()).error || "Silinemedi.");
     setPosts(items => items.filter(item => item.id !== post.id));
     setPostMessage("Yazı silindi.");
   } catch (error) {
     setPostMessage(error instanceof Error ? error.message : "Silme başarısız.");
   }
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
    <h1 style={{fontSize:26,margin:"7px 0 4px"}}>Blog yönetimi</h1>
   </header>
   {!editor && <nav style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:13}}>
    <button onClick={()=>{setPostMessage("");setTab("posts");void refreshPosts();}} style={{...button,background:tab==="posts"?"#7b263d":"#fff",color:tab==="posts"?"#fff":"#6b5558"}}>Bloglarım · {posts.length}</button>
    <button onClick={()=>setTab("hypestat")} style={{...button,background:tab==="hypestat"?"#7b263d":"#fff",color:tab==="hypestat"?"#fff":"#6b5558"}}>HypeStat analizi</button>
   </nav>}
   {tab==="posts"?<section style={{display:"grid",gap:10}}>
     {postMessage && <p role="status" style={{margin:"5px 3px",color:"#7b263d"}}>{postMessage}</p>}
     {editor ? (
       <form key={current?.id ?? "new"} onSubmit={savePost}
         onKeyDown={event => {
           if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
         }}
         style={{...card, display:"grid", gap:14}}>
         <h2 style={{fontSize:20, margin:0}}>{current ? "Yazıyı düzenle" : "Yeni yazı"}</h2>
         <label>Başlık
           <input name="title" required maxLength={180} defaultValue={current?.title} style={input} />
         </label>
         <label>Özet
           <textarea name="excerpt" rows={3} maxLength={360} defaultValue={current?.excerpt} style={input} />
         </label>
         <label>Yazı içeriği
           <textarea name="content" required rows={16} maxLength={30000} defaultValue={current?.content} style={{...input,resize:"vertical"}} />
         </label>
         <label>SEO başlığı
           <input name="seo_title" maxLength={65} defaultValue={current?.seo_title} style={input} />
         </label>
         <label>Meta açıklaması
           <textarea name="seo_description" rows={3} maxLength={170} defaultValue={current?.seo_description} style={input} />
         </label>
         <label>Anahtar kelimeler
           <input name="keywords" defaultValue={current?.keywords.join(", ")} placeholder="Virgülle ayırın" style={input} />
         </label>
         <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
           <button type="submit" value="draft" disabled={savingPost} style={{...button,background:"#62575a"}}>
             {current?.status==="published" ? "Taslağa al" : "Taslağı kaydet"}
           </button>
           <button type="submit" value="published" disabled={savingPost} style={button}>
             {current?.status==="published" ? "Güncelle" : "Yayınla"}
           </button>
           <button type="button" disabled={savingPost} onClick={()=>{setEditor(null);setPostMessage("");}} style={{...button,background:"#f4f0ed",color:"#62575a"}}>İptal</button>
         </div>
       </form>
     ) : <>
       <div style={{...card,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
         <h2 style={{margin:0,fontSize:18}}>Yazılar ve taslaklar</h2>
         <button style={button} onClick={()=>openEditor("new")}>Yeni yazı</button>
       </div>
     {loadingPosts?<div style={card}>Bloglar yükleniyor…</div>:posts.map(post=><article key={post.id} style={{...card,display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}><div style={{flex:"1 1 160px",minWidth:0}}><strong style={{display:"block",overflowWrap:"anywhere",fontSize:14,lineHeight:1.4}}>{post.title}</strong><span style={{fontSize:11,color:post.status==="published"?"#26764a":"#987d46"}}>{post.status==="published"?"YAYINDA":"TASLAK"} · {new Date(post.created_at).toLocaleDateString("tr-TR")}</span></div><button onClick={()=>openEditor(post)} style={{...button,padding:"9px 11px",fontSize:12}}>Düzenle</button><button onClick={()=>void deletePost(post)} style={{...button,padding:"9px 11px",fontSize:12,background:"#fff",color:"#a42f43",border:"1px solid #ead3d7"}}>Sil</button></article>)}
     {!loadingPosts&&!posts.length&&<div style={card}>Henüz blog yazısı yok.</div>}
     </>}
   </section>:tab==="hypestat"?<section style={{display:"grid",gap:12}}>
    <div style={card}>
     <div style={{fontSize:10,letterSpacing:1.5,fontWeight:800,color:"#8b3149"}}>RAKİP ALAN ADI İNCELEMESİ</div>
     <h2 style={{fontSize:20,margin:"5px 0 7px"}}>HypeStat alan adı analizi</h2>
     <p style={{fontSize:13,color:"#766b68",lineHeight:1.5,margin:"0 0 12px"}}>Kendi siteni ve rakiplerini alt alta yaz. Trafik tahminleri, sıralama ve alan adı verileri tek ekranda karşılaştırılır. En fazla 8 alan adı.</p>
     <textarea rows={6} value={hypestatDomains} onChange={e=>setHypestatDomains(e.target.value)} placeholder={"antalyaescort.cloud\n rakip-site.com"} style={{...input,resize:"vertical"}}/>
     <button disabled={hypestatBusy||!lines(hypestatDomains).length} onClick={()=>void analyzeHypestat()} style={{...button,width:"100%",marginTop:9}}>{hypestatBusy?"Analiz ediliyor…":"Rakipleri analiz et"}</button>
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
   </section>:null}
   <footer style={{textAlign:"center",fontSize:11,color:"#9a8c88",padding:20}}>ANTALYA · BLOG YAYIN MASASI</footer>
  </div>
 </main>;
}
