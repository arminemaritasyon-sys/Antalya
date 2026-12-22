"use client";
import { useEffect, useState } from "react";

import Link from "next/link";
import type { BlogPost as Post } from "@/lib/blogs";
import dynamic from "next/dynamic";

const ArticleEditor = dynamic(() => import("./makale/ArticleEditor"), {
  loading: () => <p style={{ padding: 24 }}>Editör açılıyor…</p>
});

const input: React.CSSProperties = { width:"100%", border:"1px solid #ded8d4", borderRadius:9, padding:"12px 13px", minHeight:45, fontSize:16, color:"#272321", background:"#fff", outline:"none" };
const button: React.CSSProperties = { border:0, borderRadius:9, padding:"12px 15px", background:"#7b263d", color:"#fff", fontWeight:700, fontSize:14, cursor:"pointer" };
const card: React.CSSProperties = { background:"#fff", border:"1px solid #eee8e4", borderRadius:14, padding:17, boxShadow:"0 8px 24px rgba(45,25,25,.035)" };
export default function BlogPanelClient({ editorId }: { editorId?: number | "new" }) {
 const [password,setPassword]=useState("");
 const [unlocked,setUnlocked]=useState(false);
 const [checking,setChecking]=useState(true);
 const [search,setSearch]=useState("");
 const [filter,setFilter]=useState("all");
 const [loginBusy,setLoginBusy]=useState(false);
 const [loginError,setLoginError]=useState("");
 const [posts,setPosts]=useState<Post[]>([]);
 const [loadingPosts,setLoadingPosts]=useState(false);
 const [postMessage,setPostMessage]=useState("");

 async function api(path:string, init:RequestInit={}) {
   return fetch(path,{...init,headers:{...(init.headers||{}),"x-blog-panel-password":password},cache:"no-store"});
 }

 async function loadPosts(secret: string) {
   const controller = new AbortController();
   const timer = window.setTimeout(() => controller.abort(), 20000);
   try {
     const response = await fetch("/api/blog-panel/posts", {
       headers: { "x-blog-panel-password": secret },
       cache: "no-store",
       signal: controller.signal
     });
     if (response.status === 401) {
       sessionStorage.removeItem("antalya_blog_panel_session");
       throw new Error("Oturum doğrulanamadı. Şifreni yeniden gir.");
     }
     const data = await response.json().catch(() => null);
     if (!response.ok) throw new Error(data?.error || "Yazılar yüklenemedi (" + response.status + "). Yeniden deneyin.");
     if (!Array.isArray(data)) throw new Error("Geçersiz sunucu yanıtı. Yeniden deneyin.");
     setPosts(data);
   } catch (e) {
     if (controller.signal.aborted) throw new Error("Sunucu 20 saniye içinde yanıt vermedi. Bağlantını kontrol edip yeniden dene.");
     throw e;
   } finally {
     window.clearTimeout(timer);
   }
 }
 useEffect(()=>{
   const saved=sessionStorage.getItem("antalya_blog_panel_session");
   if (editorId === undefined) {
     const notice=sessionStorage.getItem("antalya_editor_notice");
     if (notice) {setPostMessage(notice);sessionStorage.removeItem("antalya_editor_notice");}
   }
   if (!saved) {setChecking(false);return;}
   setPassword(saved);
   loadPosts(saved).then(()=>setUnlocked(true)).catch((e)=>{
     setLoginError(e instanceof Error ? e.message : "Giriş yapılamadı.");
   }).finally(()=>setChecking(false));
 },[editorId]);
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
 if(checking)return <main role="status" style={{padding:24}}>Yazılar yükleniyor…</main>;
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
 if (editorId !== undefined) {
   const post = editorId === "new" ? undefined : posts.find(p => p.id === editorId);
   if (editorId !== "new" && !post) return <main style={{padding:24}}>Yazı bulunamadı. <Link href="/blog-panel">Yazılara dön</Link></main>;
   return <ArticleEditor key={editorId} current={post} posts={posts} password={password} />;
 }
 const query=search.trim().toLocaleLowerCase("tr-TR");
 const visible=posts.filter(p=>(filter==="all" || p.status===filter) && (!query || (p.title+" "+p.slug+" "+(p.focus_keyword??"")).toLocaleLowerCase("tr-TR").includes(query)));
 return <main style={{minHeight:"100vh",background:"#f4f0ed",color:"#282321",padding:"18px 12px 50px",fontFamily:"Arial,sans-serif"}}>
  <div style={{maxWidth:850,margin:"0 auto"}}>
   <header style={{...card,background:"#38262a",color:"#fff",border:0,padding:"22px 20px",marginBottom:13}}>
    <div style={{fontSize:10,letterSpacing:2,fontWeight:800,color:"#e6b9c4"}}>ANTALYA · İÇERİK YAYIN MASASI</div>
    <h1 style={{fontSize:26,margin:"7px 0 4px"}}>Blog yönetimi</h1>
   </header>
   <section style={{display:"grid",gap:10}}>
     {postMessage && <p role="status" style={{margin:"5px 3px",color:"#7b263d"}}>{postMessage}</p>}
       <div style={{...card,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
         <div>
           <h2 style={{margin:0,fontSize:18}}>Yazılar ve taslaklar ({posts.length})</h2>
           <button type="button" disabled={loadingPosts} onClick={()=>{setPostMessage("");void refreshPosts();}}
             style={{...button,background:"transparent",color:"#7b263d",padding:"8px 0 0"}}>
             {loadingPosts ? "Yenileniyor…" : "Listeyi yenile"}
           </button>
         </div>
         <Link href="/blog-panel/makale" style={{...button,whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",minHeight:44}}>Yeni makale</Link>
       </div>
     {posts.length > 0 && <div style={{display:"flex",gap:8}}>
       <input type="search" aria-label="Yazılarda ara" placeholder="Yazılarda ara" style={{...input,minWidth:0}} value={search} onChange={e=>setSearch(e.target.value)}/>
       <select aria-label="Yayın durumu" style={{...input,width:"auto",maxWidth:"50%"}} value={filter} onChange={e=>setFilter(e.target.value)}>
         <option value="all">Tümü</option><option value="draft">Taslaklar</option><option value="published">Yayında</option>
       </select>
     </div>}
     {loadingPosts ? <div style={card}>Yazılar yükleniyor…</div> : visible.map(post=><article key={post.id} style={{...card,display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
       <div style={{flex:"1 1 160px",minWidth:0}}>
         <strong style={{display:"block",overflowWrap:"anywhere",fontSize:15,lineHeight:1.4}}>{post.title}</strong>
         <span style={{fontSize:12,color:post.status==="published"?"#26764a":"#785f32"}}>{post.status==="published"?"YAYINDA":"TASLAK"} · {new Date(post.updated_at).toLocaleDateString("tr-TR")}</span>
         {post.status==="published" && <a href={"/blog/"+post.slug+"#makale"} style={{display:"block",paddingTop:5,color:"#7b263d",fontSize:14}}>Görüntüle</a>}
       </div>
       <Link href={"/blog-panel/makale?id="+post.id} prefetch={false} style={{...button,padding:"11px 12px"}}>Düzenle</Link>
       <button onClick={()=>void deletePost(post)} style={{...button,padding:"10px 11px",fontSize:14,background:"#fff",color:"#a42f43",border:"1px solid #ead3d7"}}>Sil</button>
     </article>)}
     {!loadingPosts&&!visible.length&&<div style={card}>{posts.length ? "Eşleşen yazı yok." : "Henüz blog yazısı yok."}</div>}
   </section>
   <footer style={{textAlign:"center",fontSize:11,color:"#9a8c88",padding:20}}>ANTALYA · BLOG YAYIN MASASI</footer>
  </div>
 </main>;
}
