import type { Metadata } from "next"
import { FlyerEnrollForm, FormIntro } from "@/components/partners/enroll-forms"
import { Footer } from "@/components/shell/footer"

export const metadata: Metadata = {
  title: "Become a Flyer",
  description: "Fly drones for weddings, concerts and events across Nigeria with Astro_Fly.",
}

export default function FlyerEnrollPage() {
  return (
    <>
      <div className="mx-auto max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+92px)] pb-28 md:px-8 md:pt-32">
        <FormIntro
          eyebrow="Become a Flyer"
          title="You fly. We bring the shoots."
          body="Tell us about your flying and upload your ID. We review every application and email you once you are approved. It takes about five minutes."
        />
        <FlyerEnrollForm />
      </div>
      <Footer />
    </>
  )
}
