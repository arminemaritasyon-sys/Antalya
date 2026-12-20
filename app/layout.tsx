import type { Metadata } from "next";
import Script from "next/script";
import { Roboto, Roboto_Condensed } from "next/font/google";
import "./globals.css";

const siteUrl = "https://www.antalyaescort.cloud";

const roboto = Roboto({ variable: "--font-roboto", subsets: ["latin"], weight: ["400", "500", "700", "900"], display: "swap" });
const robotoCondensed = Roboto_Condensed({ variable: "--font-roboto-condensed", subsets: ["latin"], weight: ["600", "700", "800", "900"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }], shortcut: "/favicon.svg", apple: "/favicon.svg" },
  title: { default: "Antalya Escort Bayan | Antalya Profil ve İlan Vitrini", template: "%s | Antalya" },
  description: "Antalya Lara, Konyaaltı ve Muratpaşa bölgelerindeki yetişkin profil ilanlarını keşfedin. Profil ve ilan bilgileri yayın öncesinde doğrulanır.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: { title: "Antalya Escort Bayan | Profil Vitrini", description: "Antalya profil ve ilan vitrini.", type: "website", locale: "tr_TR", url: siteUrl },
  twitter: { card: "summary_large_image", title: "Antalya Escort Bayan", description: "Antalya profil ve ilan vitrini." }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <head>
        <script
          src="https://analytics.ahrefs.com/analytics.js"
          data-key="5BRfZfrFkk8C1mzPzdf9vg"
          async
        />
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-T969XBZS');`}
        </Script>
      </head>
      <body className={`${roboto.variable} ${robotoCondensed.variable}`}>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-T969XBZS"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        {children}
      </body>
    </html>
  );
}
