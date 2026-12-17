import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Yönetim Paneli",
  robots: { index: false, follow: false, noarchive: true }
};

export default function ManagementLayout({ children }: { children: React.ReactNode }) {
  return children;
}
