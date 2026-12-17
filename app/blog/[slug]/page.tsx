import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedBlog } from "@/lib/blogs";
import { notFound } from "next/navigation";
type Props={params:Promise<{slug:string}>};
export const dynamic="force-dynamic";
export async function generateMetadata({params}:Props):Promise<Metadata>{const {slug}=await params;const post=await getPublishedBlog(slug);if(!post)return {title:"Yazı bulunamadı"};return {title:post.seo_title||post.title,description:post.seo_description||post.excerpt,keywords:post.keywords,alternates:{canonical:"/blog/"+post.slug},openGraph:{type:"article",title:post.seo_title||post.title,description:post.seo_description||post.excerpt}}}
export default async function BlogDetail({params}:Props){const {slug}=await params;const post=await getPublishedBlog(slug);if(!post)notFound();return <main style={{maxWidth:820,margin:"0 auto",padding:"44px 22px",color:"#242424"}}><Link href="/blog" style={{color:"inherit"}}>← Antalya Rehberi</Link><article style={{marginTop:48}}><p style={{fontSize:12,letterSpacing:2,color:"#8a6a45"}}>ANTALYA • GEZİ VE ŞEHİR REHBERİ</p><h1 style={{fontSize:"clamp(34px,6vw,58px)",lineHeight:1.12}}>{post.title}</h1>{post.excerpt&&<p style={{fontSize:19,lineHeight:1.7,color:"#666"}}>{post.excerpt}</p>}<div style={{height:1,background:"#ddd",margin:"30px 0"}}/>{post.content.split(/\n\s*\n/).map((paragraph,i)=><p key={i} style={{fontSize:17,lineHeight:1.9,whiteSpace:"pre-wrap",margin:"0 0 22px"}}>{paragraph}</p>)}</article></main>}
