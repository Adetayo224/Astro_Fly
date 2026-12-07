import type { Metadata } from "next"
import { Suspense } from "react"
import { CustomBookingForm } from "@/components/booking/custom-booking"
import { FormIntro } from "@/components/partners/enroll-forms"
import { Footer } from "@/components/shell/footer"

export const metadata: Metadata = {
  title: "Custom booking",
  description: "Agreed a drone shoot with the Astro_Fly team in person? Register it here so you can track it and pay.",
}

export default function CustomBookingPage() {
  return (
    <>
      <div className="mx-auto max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+92px)] pb-28 md:px-8 md:pt-32">
        <FormIntro
          eyebrow="Custom booking"
          title="Already agreed a job with us?"
          body="If our team met you in person, at your hotel, resort or venue, and agreed a price, register the booking here. We check it, accept it, and then you pay. You can track it and get your videos on My Bookings."
        />
        <Suspense fallback={null}>
          <CustomBookingForm />
        </Suspense>
      </div>
      <Footer />
    </>
  )
}
