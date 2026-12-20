import type { Metadata } from "next";
import SeoAutomationClient from "./SeoAutomationClient";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "SEO Otomasyon Merkezi", robots: { index: false, follow: false } };
export default function SeoAutomationPage() { return <SeoAutomationClient />; }
