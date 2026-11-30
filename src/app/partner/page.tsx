import type { Metadata } from "next"
import { PartnerApp } from "@/components/partner/partner-app"

export const metadata: Metadata = { title: "Owner and Flyer dashboard", robots: { index: false, follow: false } }

export default function PartnerPage() {
  return <PartnerApp />
}
