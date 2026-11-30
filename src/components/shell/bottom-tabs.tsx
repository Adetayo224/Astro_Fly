"use client"
import { motion } from "framer-motion"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { EarnButtons } from "@/components/partners/earn-cta"
import { Sheet } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { isActive, isAppRoute, TABS } from "./nav-items"
import { TabIcon } from "./tab-icons"

export function BottomTabs() {
  const pathname = usePathname()
  const [earnOpen, setEarnOpen] = useState(false)
  if (isAppRoute(pathname)) return null
  return (
    <>
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/80 pb-safe backdrop-blur-2xl backdrop-saturate-150 md:hidden"
    >
      <ul className="mx-auto grid h-[64px] max-w-md grid-cols-5">
        {TABS.map((t) => {
          const active = isActive(pathname, t.href)
          const tabClass = cn(
            "relative flex h-full w-full flex-col items-center justify-center gap-1 transition-[color,transform] active:scale-90",
            active ? "text-signal-ink" : "text-subtle",
          )
          if (t.href === "/join") {
            // Opens a panel with both sign up buttons instead of leaving the page
            return (
              <li key={t.href}>
                <button type="button" onClick={() => setEarnOpen(true)} aria-haspopup="dialog" className={cn(tabClass, "text-signal-ink")}>
                  <TabIcon name={t.icon} active={active || earnOpen} />
                  <span className="text-[10.5px] font-semibold tracking-wide">{t.label}</span>
                </button>
              </li>
            )
          }
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 transition-[color,transform] active:scale-90",
                  active ? "text-signal-ink" : "text-subtle",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="tab-glow"
                    className="absolute top-0 h-[2px] w-10 rounded-full bg-signal shadow-[0_0_12px_#00ff85]"
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                  />
                )}
                <TabIcon name={t.icon} active={active} />
                <span className="text-[10.5px] font-medium tracking-wide">{t.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
    <Sheet open={earnOpen} onClose={() => setEarnOpen(false)} title="Earn with Astro_Fly">
      <div className="flex flex-col gap-5 p-5 pb-[calc(env(safe-area-inset-bottom)+24px)]" onClick={(e) => (e.target as HTMLElement).closest("a") && setEarnOpen(false)}>
        <p className="text-[14px] leading-relaxed text-subtle">Fly drones for events or list your own drone, and get paid for shoots near you.</p>
        <EarnButtons />
        <div className="flex justify-between gap-3 border-t border-line pt-4 text-[13.5px] font-medium">
          <Link href="/join" className="text-signal-ink">
            How it works
          </Link>
          <Link href="/partner" className="text-subtle">
            Owner and Flyer sign in
          </Link>
        </div>
      </div>
    </Sheet>
    </>
  )
}
