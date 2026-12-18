import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format, isToday, parseISO } from "date-fns";
import { ArrowUpRight, ChefHat, Clock, Grid2x2, Receipt, Users } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { startTableSession, storage, useRestaurantSync } from "@/lib/restaurant-storage";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboardPage,
});

function AdminDashboardPage() {
  useRestaurantSync();

  const settings = storage.getSettings();
  const reservations = storage.getReservations();
  const tables = storage.getTables();
  const sessions = storage.getSessions();
  const orders = storage.getOrders();
  const bills = storage.getBills();
  const audit = storage.getAudit();

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const todaysReservations = useMemo(
    () =>
      reservations.filter((r) => r.date === todayStr).sort((a, b) => a.time.localeCompare(b.time)),
    [reservations, todayStr],
  );

  const activeSessions = sessions.filter((s) => s.status !== "closed" && s.status !== "cancelled");
  const occupiedTableIds = new Set(activeSessions.map((s) => s.tableId));
  const operationalTables = tables.filter((t) => t.operationalStatus === "available");
  const availableCount = operationalTables.filter((t) => !occupiedTableIds.has(t.id)).length;

  const activeKitchenOrders = orders.filter((o) =>
    ["pending", "accepted", "preparing", "ready"].includes(o.status),
  );

  const todaysPaidRevenue = bills
    .filter((b) => {
      if (b.status !== "paid") return false;
      try {
        return isToday(parseISO(b.paidAt ?? b.updatedAt));
      } catch {
        return false;
      }
    })
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const openSessionSubtotal = orders
    .filter(
      (o) =>
        o.status !== "cancelled" &&
        activeSessions.some((s) => s.id === o.sessionId && s.status !== "paid"),
    )
    .reduce((sum, o) => sum + o.subtotal, 0);

  // Combine service baseline with actual today reservations per hour
  const chartData = useMemo(() => {
    const hours = ["17:00", "18:00", "19:00", "20:00", "21:00", "22:00"];
    const baseline = [3, 6, 11, 14, 9, 4];
    return hours.map((hour, idx) => {
      const hourPrefix = hour.slice(0, 2);
      const liveCovers = todaysReservations
        .filter((r) => r.time.startsWith(hourPrefix) && r.status !== "cancelled")
        .reduce((sum, r) => sum + r.partySize, 0);
      return {
        time: hour,
        covers: (baseline[idx] ?? 0) + liveCovers,
      };
    });
  }, [todaysReservations]);

  const handleQuickSeat = (
    resId: string,
    tableId: string,
    partySize: number,
    guestName: string,
  ) => {
    const session = startTableSession({ tableId, partySize, guestName, reservationId: resId });
    if (session) {
      toast.success(`${guestName} seated`, {
        description: `Session ${session.reference} is now live.`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Today&apos;s Covers</span>
            <Users size={15} className="text-primary" />
          </div>
          <p className="mt-3 font-display text-4xl tabular-nums text-foreground">
            {todaysReservations.length}
          </p>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {todaysReservations.filter((r) => r.status === "arrived").length} arrived ·{" "}
            {todaysReservations.filter((r) => r.status === "confirmed").length} upcoming
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Floor Occupancy</span>
            <Grid2x2 size={15} className="text-primary" />
          </div>
          <p className="mt-3 font-display text-4xl tabular-nums text-foreground">
            {occupiedTableIds.size}{" "}
            <span className="text-xl text-muted-foreground">/ {tables.length}</span>
          </p>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {availableCount} tables ready to seat
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Kitchen Queue</span>
            <ChefHat size={15} className="text-primary" />
          </div>
          <p className="mt-3 font-display text-4xl tabular-nums text-foreground">
            {activeKitchenOrders.length}
          </p>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {orders.filter((o) => o.status === "pending").length} awaiting pass acceptance
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Today&apos;s Revenue</span>
            <Receipt size={15} className="text-emerald-400" />
          </div>
          <p className="mt-3 font-display text-4xl tabular-nums text-emerald-400">
            {settings.currencySymbol}
            {todaysPaidRevenue.toFixed(2)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            +{settings.currencySymbol}
            {openSessionSubtotal.toFixed(0)} open on active tables
          </p>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Covers Chart */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6 lg:col-span-2">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl text-foreground">Service Pacing</h2>
              <p className="text-xs text-muted-foreground">
                Projected + booked guest covers across dinner seating windows
              </p>
            </div>
            <Link
              to="/admin/reports"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Full Reports <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="ensoCoversGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E6862C" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#E6862C" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="time"
                  stroke="#7A7772"
                  tick={{ fill: "#7A7772", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  stroke="#7A7772"
                  tick={{ fill: "#7A7772", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#141416",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#F3EFE6",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="covers"
                  stroke="#E6862C"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#ensoCoversGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Upcoming Arrivals */}
        <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl text-foreground">Tonight&apos;s Book</h2>
            <Link
              to="/admin/reservations"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage
            </Link>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1 scrollbar-hide">
            {todaysReservations.slice(0, 6).map((res) => {
              const table = tables.find((t) => t.id === res.tableId);
              return (
                <div
                  key={res.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#141416] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold tabular-nums text-primary">
                        {res.time}
                      </span>
                      <span className="truncate text-xs font-medium text-foreground">
                        {res.guestName}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                      Table {table?.number ?? "?"} · {res.partySize} pax ·{" "}
                      <span className="capitalize">{res.status}</span>
                    </p>
                  </div>
                  {res.status === "confirmed" && (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickSeat(res.id, res.tableId, res.partySize, res.guestName)
                      }
                      className="shrink-0 rounded-md border border-primary/40 bg-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                    >
                      Seat
                    </button>
                  )}
                </div>
              );
            })}

            {todaysReservations.length === 0 && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No reservations scheduled for today.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Active Kitchen + Audit Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl text-foreground">Live Kitchen Pass</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-primary hover:underline">
              Open KDS
            </Link>
          </div>
          <div className="space-y-2.5">
            {activeKitchenOrders.slice(0, 4).map((ord) => {
              const t = tables.find((tbl) => tbl.id === ord.tableId);
              return (
                <div
                  key={ord.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#141416] px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-foreground">Table {t?.number ?? "?"}</span>
                    <span className="mx-2 text-muted-foreground">·</span>
                    <span className="text-secondary-foreground">
                      {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase",
                      ord.status === "pending" &&
                        "border-amber-500/30 bg-amber-500/10 text-amber-400",
                      ord.status === "preparing" && "border-primary/40 bg-primary/15 text-primary",
                      ord.status === "ready" &&
                        "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
                      ord.status === "accepted" && "border-sky-500/30 bg-sky-500/10 text-sky-400",
                    )}
                  >
                    {ord.status}
                  </span>
                </div>
              );
            })}
            {activeKitchenOrders.length === 0 && (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Kitchen pass is clear.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl text-foreground">Activity Log</h2>
            <Clock size={14} className="text-muted-foreground" />
          </div>
          <div className="space-y-2.5">
            {audit.slice(0, 5).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-4 border-b border-white/[0.05] pb-2.5 text-xs last:border-0 last:pb-0"
              >
                <span className="text-secondary-foreground">{ev.description}</span>
                <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
                  {format(new Date(ev.timestamp), "HH:mm")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
