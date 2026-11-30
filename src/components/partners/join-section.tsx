import { ArrowRight, BadgeCheck, Banknote, ClipboardList, Plane, UserRoundCheck } from "lucide-react"
import { Reveal, RevealItem, SectionHeading } from "@/components/home/reveal"
import { ButtonLink } from "@/components/ui/button"

const STEPS = [
  { icon: ClipboardList, title: "Enrol in a few minutes", body: "Fill the short form with your details, your drone or your flying experience, and your bank account." },
  { icon: BadgeCheck, title: "We check and approve you", body: "Our team reviews your documents and photos. Once approved, you get an email to set your password." },
  { icon: Plane, title: "Get jobs near you", body: "When a customer books a shoot in your state, we assign it to you. Accept or decline it in your dashboard." },
  { icon: Banknote, title: "Get paid after each job", body: "After the shoot we mark the job completed and transfer your fee straight to your bank account." },
]

/** Home page and /join: how drone owners and Flyers work with Astro_Fly and how they get paid. */
export function JoinSection({ id = "earn", heading = true }: { id?: string; heading?: boolean }) {
  return (
    <section id={id} className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-20 md:px-8 md:py-28">
      {heading && (
        <SectionHeading
          eyebrow="Work with us"
          title="Own a drone or fly one? Work with us."
          body="We do not need to own every drone. We connect customers across Nigeria with drone owners and Flyers near them, and we handle the bookings."
        />
      )}
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="brackets relative flex flex-col gap-4 overflow-hidden rounded-[28px] border border-signal/30 bg-signal/[0.05] p-6 md:p-8">
          <span className="grid size-12 place-items-center rounded-2xl bg-signal/15 text-signal-ink">
            <Plane className="size-6" />
          </span>
          <h3 className="text-[24px] font-semibold md:text-[28px]">Register Your Drone</h3>
          <p className="text-[14.5px] leading-relaxed text-subtle">
            List your drone with us. When customers book that model near you, we assign the job and you earn from every shoot your
            drone flies. Mark it Unavailable whenever you need it yourself.
          </p>
          <ButtonLink href="/join/owner" variant="signalOutline" size="lg" className="mt-auto self-start">
            Register Your Drone <ArrowRight />
          </ButtonLink>
        </div>
        <div className="brackets relative flex flex-col gap-4 overflow-hidden rounded-[28px] border border-line bg-surface p-6 md:p-8">
          <span className="grid size-12 place-items-center rounded-2xl bg-fg/10 text-fg">
            <UserRoundCheck className="size-6" />
          </span>
          <h3 className="text-[24px] font-semibold md:text-[28px]">Become a Flyer</h3>
          <p className="text-[14.5px] leading-relaxed text-subtle">
            You fly, we bring the work. Get matched to weddings, concerts, church programmes and launches in your state, with or without
            your own drone.
          </p>
          <ButtonLink href="/join/flyer" size="lg" className="mt-auto self-start">
            Become a Flyer <ArrowRight />
          </ButtonLink>
        </div>
      </div>

      <Reveal as="ol" className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <RevealItem as="li" key={s.title} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface/60 p-5">
            <div className="flex items-center justify-between">
              <s.icon className="size-5 text-signal-ink" />
              <span className="font-mono text-[12px] text-subtle">0{i + 1}</span>
            </div>
            <h4 className="text-[17px] font-semibold">{s.title}</h4>
            <p className="text-[13.5px] leading-relaxed text-subtle">{s.body}</p>
          </RevealItem>
        ))}
      </Reveal>

      <div className="mt-4 rounded-3xl border border-line bg-surface/60 p-5 md:p-6">
        <p className="eyebrow">How you get paid</p>
        <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-subtle">
          Every job shows your fee before you accept it. After the shoot, we mark the job completed and send the money by bank transfer
          to the account you gave us. You get an email with the amount and payment reference, and every payout shows in your payment
          history. To protect you, bank details can only be changed with our approval.
        </p>
      </div>
    </section>
  )
}
