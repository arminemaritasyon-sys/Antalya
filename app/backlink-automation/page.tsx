import type { Metadata } from "next";
import BacklinkAutomationClient from "./BacklinkAutomationClient";

export const metadata: Metadata = {
  title: "Backlink Otomasyonu | Antalya",
  robots: { index: false, follow: false }
};

export default function Page() {
  return <BacklinkAutomationClient />;
}
