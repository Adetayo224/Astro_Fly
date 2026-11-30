"use client"
import { motion, useMotionValueEvent, useScroll } from "framer-motion"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Logo } from "@/components/brand/logo"
import { useBooking } from "@/components/booking/booking-provider"
import { EARN_LINKS } from "@/components/partners/earn-cta"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { isActive, isAppRoute, TABS } from "./nav-items"
import { ThemeToggle } from "./theme-toggle"

export function TopBar() {
  const pathname = usePathname()
  const { openBooking } = useBooking()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12))

  if (isAppRoute(pathname)) return null

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 pt-safe transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled ? "border-b border-line bg-bg/75 backdrop-blur-2xl backdrop-saturate-150" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-5 md:h-[72px] md:px-8">
        <Logo />
        <nav aria-label="Primary" className="ml-8 hidden flex-1 items-center gap-1 md:flex">
          {TABS.filter((t) => t.href !== "/join").map((t) => {
            const active = isActive(pathname, t.href)
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-full px-4 py-2 text-[14px] font-medium transition-colors",
                  active ? "text-fg" : "text-subtle hover:text-fg",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-10 rounded-full border border-line bg-surface"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                )}
                {t.label === "Bookings" ? "My Bookings" : t.label}
              </Link>
            )
          })}
          {/* Wide screens: both sign up links right in the menu */}
          <span className="mx-2 hidden h-5 w-px bg-line xl:block" aria-hidden />
          <Link
            href={EARN_LINKS.flyer.href}
            aria-current={isActive(pathname, EARN_LINKS.flyer.href) ? "page" : undefined}
            className="hidden rounded-full px-3.5 py-2 text-[14px] font-semibold text-signal-ink transition-colors hover:bg-signal/10 xl:inline-flex"
          >
            {EARN_LINKS.flyer.label}
          </Link>
          <Link
            href={EARN_LINKS.owner.href}
            aria-current={isActive(pathname, EARN_LINKS.owner.href) ? "page" : undefined}
            className="hidden rounded-full px-3.5 py-2 text-[14px] font-semibold text-signal-ink transition-colors hover:bg-signal/10 xl:inline-flex"
          >
            {EARN_LINKS.owner.label}
          </Link>
          {/* Narrower screens: both under Earn */}
          <EarnMenu pathname={pathname} />
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          <ThemeToggle />
          <Button size="sm" onClick={() => openBooking()} className="h-10 px-4 md:px-5">
            <span>
              Book<span className="hidden sm:inline"> a Drone</span>
            </span>
          </Button>
        </div>
      </div>
    </header>
  )
}

function EarnMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("mousedown", close)
      document.removeEventListener("keydown", close)
    }
  }, [open])

  return (
    <div ref={ref} className="relative xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          "flex items-center gap-1 rounded-full px-4 py-2 text-[14px] font-semibold transition-colors",
          open || pathname.startsWith("/join") ? "bg-signal/10 text-signal-ink" : "text-signal-ink hover:bg-signal/10",
        )}
      >
        Earn <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-2 w-72 rounded-3xl border border-line bg-bg/95 p-2 shadow-2xl backdrop-blur-2xl">
          {[EARN_LINKS.flyer, EARN_LINKS.owner].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 transition-colors hover:bg-surface">
              <span className="block text-[14.5px] font-semibold text-signal-ink">{l.label}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-subtle">{l.line}</span>
            </Link>
          ))}
          <Link href="/join" onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-2.5 text-[13px] text-subtle transition-colors hover:bg-surface hover:text-fg">
            How it works and how you get paid
          </Link>
        </div>
      )}
    </div>
  )
}
