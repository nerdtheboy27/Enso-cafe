import { useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CalendarCheck,
  ChefHat,
  Compass,
  Grid2x2,
  LayoutDashboard,
  RotateCcw,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { storage, useRestaurantSync } from "@/lib/restaurant-storage";
import { cn } from "@/lib/utils";

export function DemoToolbar() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useReducedMotion();
  useRestaurantSync();

  const orders = storage.getOrders();
  const sessions = storage.getSessions();
  const tables = storage.getTables();

  const pendingKitchenCount = orders.filter((o) => o.status === "pending").length;
  const activeSessionsCount = sessions.filter(
    (s) => s.status !== "closed" && s.status !== "cancelled",
  ).length;

  const go = (to: string) => {
    setIsOpen(false);
    void navigate({ to });
  };

  const handleReset = () => {
    storage.resetToSeed();
    toast.success("Demo scenario restored", {
      description: "Enso cafe floor, kitchen, and reservations reset to live seed state.",
    });
    setIsOpen(false);
  };

  const pathname = location.pathname;

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "bottom right" }}
            className="mb-3 w-72 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0D0D0F]/95 text-foreground shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
              <div>
                <p className="font-display text-lg leading-none text-foreground">Enso Flow</p>
                <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                  {activeSessionsCount} active tables · {pendingKitchenCount} kitchen pending
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close switcher"
                className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-2">
              <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Experiences
              </p>

              <div className="space-y-0.5">
                {[
                  {
                    label: "Public Editorial Site",
                    to: "/",
                    icon: Compass,
                    active: pathname === "/",
                  },
                  {
                    label: "Guest Reservation Flow",
                    to: "/reserve",
                    icon: CalendarCheck,
                    active: pathname.startsWith("/reserve"),
                  },
                  {
                    label: "Admin Command Center",
                    to: "/admin",
                    icon: LayoutDashboard,
                    active: pathname === "/admin",
                  },
                  {
                    label: "Live Floor Plan",
                    to: "/admin/floor-plan",
                    icon: Grid2x2,
                    active: pathname === "/admin/floor-plan",
                  },
                  {
                    label: "Kitchen Display (KDS)",
                    to: "/admin/orders",
                    icon: ChefHat,
                    active: pathname === "/admin/orders",
                    badge: pendingKitchenCount > 0 ? pendingKitchenCount : undefined,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => go(item.to)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors active:scale-[0.98]",
                        item.active
                          ? "bg-primary text-primary-foreground"
                          : "text-secondary-foreground hover:bg-white/[0.06] hover:text-foreground",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon size={15} />
                        {item.label}
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                            item.active
                              ? "bg-primary-foreground/20 text-primary-foreground"
                              : "bg-primary/20 text-primary",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="my-2 border-t border-white/[0.07]" />

              <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                QR Table Preview
              </p>
              <div className="grid grid-cols-3 gap-1.5 px-1">
                {tables.slice(0, 3).map((t) => {
                  const targetPath = `/table/${t.id}`;
                  const isActive = pathname === targetPath;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => go(targetPath)}
                      className={cn(
                        "flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-medium transition-colors active:scale-[0.97]",
                        isActive
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-white/[0.08] bg-white/[0.03] text-secondary-foreground hover:border-white/20 hover:text-foreground",
                      )}
                    >
                      <Smartphone size={12} />T{t.number}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 border-t border-white/[0.07] pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/10 active:scale-[0.98]"
                >
                  <RotateCcw size={14} />
                  Reset Demo Data
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="group flex items-center gap-2.5 rounded-full border border-white/[0.14] bg-[#111113]/95 px-4 py-2.5 text-xs font-semibold text-foreground shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-transform duration-150 hover:border-primary/60 active:scale-[0.97]"
      >
        <span className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-primary" />
        </span>
        <Sparkles size={14} className="text-primary" />
        <span>Flow Switcher</span>
      </button>
    </div>
  );
}
