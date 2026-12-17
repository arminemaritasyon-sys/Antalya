import type { Metadata } from "next";
import "./globals.css";

const siteUrl = "https://antalya-wolf-03d1.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Antalya Escort Bayan | Antalya Profil ve İlan Vitrini", template: "%s | Antalya" },
  description: "Antalya Lara, Konyaaltı ve Muratpaşa bölgelerindeki yetişkin profil ilanlarını keşfedin. Profil ve ilan bilgileri yayın öncesinde doğrulanır.",
  alternates: { canonical: "/", types: { "text/html; rel=amphtml": "/amp" } },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: { title: "Antalya Escort Bayan | Profil Vitrini", description: "Antalya profil ve ilan vitrini.", type: "website", locale: "tr_TR", url: siteUrl },
  twitter: { card: "summary_large_image", title: "Antalya Escort Bayan", description: "Antalya profil ve ilan vitrini." }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><head><link rel="amphtml" href="/amp" /></head><body>{children}</body></html>;
}
