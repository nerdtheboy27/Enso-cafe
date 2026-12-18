import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ChefHat,
  ExternalLink,
  Grid2x2,
  LayoutDashboard,
  Menu,
  QrCode,
  Receipt,
  Settings,
  Table2,
  X,
} from "lucide-react";
import { storage, useRestaurantSync } from "@/lib/restaurant-storage";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/floor-plan", label: "Live Floor Plan", icon: Grid2x2 },
  { to: "/admin/reservations", label: "Reservations", icon: CalendarClock },
  { to: "/admin/orders", label: "Kitchen & Orders", icon: ChefHat },
  { to: "/admin/billing", label: "Billing & Sessions", icon: Receipt },
  { to: "/admin/menu", label: "Menu Studio", icon: BookOpen },
  { to: "/admin/tables", label: "Tables & Zones", icon: Table2 },
  { to: "/admin/qr-codes", label: "QR Codes", icon: QrCode },
  { to: "/admin/reports", label: "Reports", icon: BarChart3 },
  { to: "/admin/settings", label: "Settings", icon: Settings },
] as const;

export function AdminLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const reduced = useReducedMotion();
  useRestaurantSync();

  const settings = storage.getSettings();
  const orders = storage.getOrders();
  const sessions = storage.getSessions();

  const pendingOrdersCount = orders.filter((o) => o.status === "pending").length;
  const billRequestedCount = sessions.filter((s) => s.status === "finish-requested").length;
  const activeSessionsCount = sessions.filter(
    (s) => s.status !== "closed" && s.status !== "cancelled",
  ).length;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const currentItem =
    NAV_ITEMS.find((item) =>
      "exact" in item && item.exact
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to),
    ) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#09090B]">
      <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
        <Link to="/admin" className="flex items-baseline gap-2">
          <span className="font-display text-2xl tracking-wide text-foreground">
            {settings.name}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
            Ops
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      <div className="px-3 pt-4">
        <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#111113] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="size-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-medium text-foreground">Dinner Service</span>
          </div>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {activeSessionsCount} live
          </span>
        </div>
      </div>

      <nav
        className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4 scrollbar-hide"
        aria-label="Admin navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            "exact" in item && item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);

          const badge =
            item.to === "/admin/orders" && pendingOrdersCount > 0
              ? pendingOrdersCount
              : item.to === "/admin/billing" && billRequestedCount > 0
                ? billRequestedCount
                : undefined;

          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "relative flex items-center justify-between rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="admin-nav-active"
                  transition={
                    reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }
                  }
                  className="absolute inset-0 rounded-lg border border-white/[0.09] bg-[#161618]"
                />
              )}
              <span className="relative z-10 flex items-center gap-3">
                <Icon
                  size={16}
                  className={cn(
                    "transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                />
                {item.label}
              </span>
              {badge !== undefined && (
                <span className="relative z-10 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary tabular-nums">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.08] p-3">
        <div className="grid grid-cols-2 gap-1.5">
          <Link
            to="/"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-[11px] font-medium text-secondary-foreground transition-colors hover:border-white/20 hover:text-foreground"
          >
            <ExternalLink size={12} />
            Website
          </Link>
          <Link
            to="/table/$tableId"
            params={{ tableId: "table-1" }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-[11px] font-medium text-secondary-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <QrCode size={12} />
            QR T1
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-[#050506] text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[252px] shrink-0 border-r border-white/[0.08] lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={reduced ? { opacity: 0 } : { x: "-100%" }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              className="fixed inset-y-0 left-0 z-50 w-[264px] border-r border-white/[0.08] lg:hidden"
            >
              {renderSidebarContent()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#09090B]/90 px-4 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-secondary-foreground transition-colors hover:text-foreground lg:hidden"
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="font-display text-2xl leading-none tracking-wide text-foreground">
                {currentItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/reserve"
              className="hidden rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:inline-flex"
            >
              Guest Booking Flow
            </Link>
            <div className="flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#141416] py-1 pl-1.5 pr-3">
              <span className="grid size-6 place-items-center rounded-full bg-primary/20 text-[11px] font-bold text-primary">
                JC
              </span>
              <span className="hidden text-xs font-medium text-secondary-foreground sm:inline">
                Maître d&apos;
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-7">
          <motion.div
            key={location.pathname}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto max-w-[1320px]"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
