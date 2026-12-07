import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { ButtonLink } from "@/components/ui/button"

export const EARN_LINKS = {
  flyer: { href: "/join/flyer", label: "Become a Flyer", line: "For drone pilots who want paid shoots near them." },
  owner: { href: "/join/owner", label: "Register Your Drone", line: "For drone owners who want to earn when their drone is booked." },
  editor: { href: "/join/editor", label: "Become an Editor", line: "For video editors who want paid editing jobs." },
} as const

/** Two big sign up buttons: green for Flyers, green outline for drone owners. Stacked and full width on phones. */
export function EarnButtons({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <div className="flex flex-col gap-2.5">
          <ButtonLink href={EARN_LINKS.flyer.href} size="xl" block className="h-16 text-[17px]">
            {EARN_LINKS.flyer.label} <ArrowRight />
          </ButtonLink>
          <p className="text-center text-[13.5px] leading-snug text-subtle">{EARN_LINKS.flyer.line}</p>
        </div>
        <div className="flex flex-col gap-2.5">
          <ButtonLink href={EARN_LINKS.owner.href} variant="signalOutline" size="xl" block className="h-16 text-[17px]">
            {EARN_LINKS.owner.label} <ArrowRight />
          </ButtonLink>
          <p className="text-center text-[13.5px] leading-snug text-subtle">{EARN_LINKS.owner.line}</p>
        </div>
      </div>
      <Link
        href={EARN_LINKS.editor.href}
        className="mt-5 flex items-center justify-center gap-1.5 text-center text-[14.5px] font-semibold text-signal-ink hover:underline"
      >
        Edit videos? {EARN_LINKS.editor.label} <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

/** Home page section right below the hero, so people who want to sign up see it straight away. */
export function EarnCta() {
  return (
    <section id="earn-with-us" aria-labelledby="earn-title" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 pt-14 md:px-8 md:pt-20">
      <div className="brackets relative overflow-hidden rounded-[32px] border border-signal/25 bg-surface/60 p-6 md:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-signal/10 blur-3xl" aria-hidden />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_1.35fr] lg:items-center lg:gap-12">
          <div>
            <h2 id="earn-title" className="text-[30px] leading-[1.05] font-semibold md:text-[42px]">
              Earn with Astro<span className="text-signal-ink">_</span>Fly
            </h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-subtle md:text-[16px]">
              Fly drones for events, list your own drone or edit the footage, and get paid for jobs near you across Nigeria.
            </p>
            <Link href="/join" className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-signal-ink hover:underline">
              How it works and how you get paid <ArrowRight className="size-4" />
            </Link>
          </div>
          <EarnButtons />
        </div>
      </div>
    </section>
  )
}
