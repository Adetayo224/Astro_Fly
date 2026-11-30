export const TABS = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/drones", label: "Drones", icon: "drones" },
  { href: "/bookings", label: "Bookings", icon: "bookings" },
  { href: "/chat", label: "Chat", icon: "chat" },
  { href: "/join", label: "Earn", icon: "join" },
] as const

/** Full screen apps that bring their own header (no public top bar or tabs) */
export const isAppRoute = (pathname: string) => pathname.startsWith("/admin") || pathname.startsWith("/partner")

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href)
}
