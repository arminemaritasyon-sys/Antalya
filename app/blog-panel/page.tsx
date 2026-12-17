import type { Metadata } from "next";
import BlogPanelClient from "./BlogPanelClient";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "SEO Blog Üretim Paneli", robots: { index: false, follow: false } };
export default function BlogPanelPage() { return <BlogPanelClient />; }
