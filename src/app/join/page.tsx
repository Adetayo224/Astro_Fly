import type { Metadata } from "next"
import { JoinSection } from "@/components/partners/join-section"
import { Footer } from "@/components/shell/footer"

export const metadata: Metadata = {
  title: "Work with us",
  description: "Become an Astro_Fly drone owner, Flyer or video editor. Get drone shoot and editing jobs near you in Nigeria and get paid after every job.",
}

const OWNER_TERMS = [
  "You own the drone you enrol, or you have the written permission of its owner.",
  "You keep the drone in safe working order, with charged batteries and up to date firmware, and tell us at once about any damage or fault.",
  "You may accept or decline each job we assign. Once you accept, the drone must be ready at the agreed time and place.",
  "Keep your availability up to date in your dashboard so we only assign jobs you can do.",
  "We pay the agreed fee for each completed job by bank transfer to the account in your name. Bank details only change with our approval.",
  "You do not take payment from, or make separate deals with, customers we bring to you.",
  "You follow Nigerian Civil Aviation Authority (NCAA) rules for your drone, including registration where it applies.",
  "We may suspend or remove you for safety problems, missed jobs, false information or poor conduct.",
]

const FLYER_TERMS = [
  "The details and documents you give us are true and belong to you.",
  "You fly safely and legally, follow Nigerian Civil Aviation Authority (NCAA) rules and the instructions of the venue, and never fly over people in an unsafe way.",
  "You may accept or decline each job we assign. Once you accept, you arrive on time, at least 45 minutes before the shoot starts.",
  "Keep your availability up to date in your dashboard so we only assign jobs you can do.",
  "All footage from a job belongs to the customer and Astro_Fly. You hand over every file and do not post it without our permission.",
  "We pay the agreed fee for each completed job by bank transfer to the account in your name. Bank details only change with our approval.",
  "You do not take payment from, or make separate deals with, customers we bring to you.",
  "We may suspend or remove you for safety problems, missed jobs, false information or poor conduct.",
]

const EDITOR_TERMS = [
  "The details, documents and past work you give us are true and belong to you.",
  "You may accept or decline each editing job. The first editor to accept a job gets it, so only accept jobs you can finish on time.",
  "Deliver the finished video within the time we agree for each job, as a link anyone with it can open (for example Google Drive set to anyone with the link).",
  "All footage and edits belong to the customer and Astro_Fly. Keep the raw footage private, delete your copies once the job is paid, and never post it without our permission.",
  "Use only music, fonts and graphics you have the right to use.",
  "We pay the agreed fee for each completed job by bank transfer to the account in your name. Bank details only change with our approval.",
  "You do not take payment from, or make separate deals with, customers we bring to you.",
  "We may suspend or remove you for late or poor work, false information or sharing footage.",
]

export default function JoinPage() {
  return (
    <>
      <div className="pt-[calc(env(safe-area-inset-top)+56px)] md:pt-16">
        <JoinSection id="join" />
        <section className="mx-auto grid max-w-7xl gap-4 px-5 pb-24 md:grid-cols-2 md:px-8 lg:grid-cols-3">
          {[
            { id: "owner-terms", title: "Owner terms", items: OWNER_TERMS },
            { id: "flyer-terms", title: "Flyer terms", items: FLYER_TERMS },
            { id: "editor-terms", title: "Editor terms", items: EDITOR_TERMS },
          ].map((t) => (
            <div key={t.id} id={t.id} className="scroll-mt-28 rounded-[28px] border border-line bg-surface/50 p-6 md:p-7">
              <p className="eyebrow">Terms</p>
              <h2 className="mt-2 text-[24px] font-semibold">{t.title}</h2>
              <ol className="mt-4 flex flex-col gap-3">
                {t.items.map((item, i) => (
                  <li key={i} className="flex gap-3 text-[14px] leading-relaxed text-subtle">
                    <span className="font-mono text-[12px] text-signal-ink">{String(i + 1).padStart(2, "0")}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </div>
      <Footer />
    </>
  )
}
