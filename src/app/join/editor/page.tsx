import type { Metadata } from "next"
import { EditorEnrollForm, FormIntro } from "@/components/partners/enroll-forms"
import { Footer } from "@/components/shell/footer"

export const metadata: Metadata = {
  title: "Become an Editor",
  description: "Edit drone footage from weddings, hotels, resorts and events across Nigeria with Astro_Fly.",
}

export default function EditorEnrollPage() {
  return (
    <>
      <div className="mx-auto max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+92px)] pb-28 md:px-8 md:pt-32">
        <FormIntro
          eyebrow="Become an Editor"
          title="We shoot it. You cut it."
          body="Edit drone footage for hotels, resorts and events near you. Tell us about your editing and share your past work. We review every application and email you once you are approved."
        />
        <EditorEnrollForm />
      </div>
      <Footer />
    </>
  )
}
