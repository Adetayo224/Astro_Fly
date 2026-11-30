import { MessageSquareQuote } from "lucide-react"
import { Stars } from "@/components/reviews/stars"
import { WriteReview } from "@/components/reviews/write-review"
import { formatReviewDate, type ReviewSummary } from "@/lib/reviews"
import { Reveal, RevealItem, SectionHeading } from "./reveal"

/** Approved reviews only, newest first. Written on the site and approved in the dashboard. */
export function Reviews({ data }: { data: ReviewSummary }) {
  const { reviews, average, total } = data
  return (
    <section id="reviews" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-24 md:px-8 md:py-28">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading eyebrow="Reviews" title="What our clients say." />
        {total > 0 && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center md:flex-col md:items-end lg:flex-row lg:items-center">
            <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-3">
              <span className="font-heading text-[34px] leading-none font-semibold">{average.toFixed(1)}</span>
              <span className="flex flex-col gap-1">
                <Stars value={average} />
                <span className="text-[12.5px] text-subtle">
                  {total} review{total === 1 ? "" : "s"}
                </span>
              </span>
            </div>
            <WriteReview />
          </div>
        )}
      </div>

      {total > 0 ? (
        <Reveal className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((r) => (
            <RevealItem key={r.id} className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-6">
              <Stars value={r.rating} />
              <p className="flex-1 text-[15.5px] leading-relaxed break-words whitespace-pre-line">{r.message}</p>
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-4">
                <p className="text-[14px] font-semibold">{r.first_name}</p>
                <p className="font-mono text-[11px] text-subtle">{formatReviewDate(r.created_at)}</p>
              </div>
            </RevealItem>
          ))}
        </Reveal>
      ) : (
        <Reveal className="mt-10">
          <RevealItem className="relative overflow-hidden rounded-[28px] border border-dashed border-signal/30 p-8 md:p-12">
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-signal-ink">
                  <MessageSquareQuote className="size-6" />
                </span>
                <div>
                  <p className="text-[20px] font-semibold">Be the first to review Astro_Fly</p>
                  <p className="mt-1.5 max-w-lg text-[14.5px] leading-relaxed text-subtle">Flown with us already? Tell others how your shoot went.</p>
                </div>
              </div>
              <WriteReview className="shrink-0" />
            </div>
          </RevealItem>
        </Reveal>
      )}
    </section>
  )
}
