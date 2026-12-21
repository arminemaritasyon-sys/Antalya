import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "İlan Ekle",
  robots: { index: false, follow: true }
};

export default function ListingSubmissionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
