import type { Metadata } from "next"
import { FormIntro, OwnerEnrollForm } from "@/components/partners/enroll-forms"
import { Footer } from "@/components/shell/footer"

export const metadata: Metadata = {
  title: "Register Your Drone",
  description: "List your drone with Astro_Fly and earn from drone shoots near you in Nigeria.",
}

export default function OwnerEnrollPage() {
  return (
    <>
      <div className="mx-auto max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+92px)] pb-28 md:px-8 md:pt-32">
        <FormIntro
          eyebrow="Register Your Drone"
          title="Put your drone to work."
          body="Tell us about you and your drone. We review every application and email you once you are approved. It takes about five minutes."
        />
        <OwnerEnrollForm />
      </div>
      <Footer />
    </>
  )
}
