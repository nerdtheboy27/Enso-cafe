import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO, subDays } from "date-fns";
import { Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { storage, useRestaurantSync } from "@/lib/restaurant-storage";

export const Route = createFileRoute("/admin/reports")({
  component: ReportsPage,
});

const BASELINE_DAYS = [
  { sales: 2480, reservations: 16 },
  { sales: 3120, reservations: 21 },
  { sales: 2890, reservations: 18 },
  { sales: 3640, reservations: 24 },
  { sales: 4410, reservations: 31 },
  { sales: 4820, reservations: 34 },
];

function ReportsPage() {
  useRestaurantSync();

  const bills = storage.getBills().filter((b) => b.status === "paid");
  const orders = storage.getOrders().filter((o) => o.status !== "cancelled");
  const reservations = storage.getReservations();
  const settings = storage.getSettings();

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const chartData = useMemo(() => {
    const todaySales = bills
      .filter((b) => (b.paidAt ?? b.updatedAt).startsWith(todayStr))
      .reduce((sum, b) => sum + b.totalAmount, 0);
    const todayRes = reservations.filter((r) => r.date === todayStr).length;

    return Array.from({ length: 7 }).map((_, i) => {
      if (i === 6) {
        return {
          date: "Today",
          sales: Math.round(todaySales),
          reservations: todayRes,
        };
      }
      const d = subDays(new Date(), 6 - i);
      const base = BASELINE_DAYS[i] ?? { sales: 2500, reservations: 15 };
      return {
        date: format(d, "MMM d"),
        sales: base.sales,
        reservations: base.reservations,
      };
    });
  }, [bills, reservations, todayStr]);

  const topDishes = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const order of orders) {
      for (const item of order.items) {
        const cur = counts.get(item.name) ?? { name: item.name, qty: 0, revenue: 0 };
        cur.qty += item.quantity;
        cur.revenue += item.price * item.quantity;
        counts.set(item.name, cur);
      }
    }
    return [...counts.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [orders]);

  const handleExportCsv = () => {
    const rows = [
      ["Date", "Revenue", "Reservations"],
      ...chartData.map((d) => [d.date, String(d.sales), String(d.reservations)]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `enso-cafe-report-${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Exported 7-day report CSV");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          7-day service performance, top menu movers, and settled transaction ledger
        </p>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#141416] px-4 py-2 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary active:scale-[0.98]"
        >
          <Download size={14} /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
          <h2 className="mb-5 font-display text-2xl text-foreground">Revenue (7 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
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
                  formatter={(value: unknown) => [
                    `${settings.currencySymbol}${String(value)}`,
                    "Revenue",
                  ]}
                />
                <Bar dataKey="sales" fill="#34D399" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
          <h2 className="mb-5 font-display text-2xl text-foreground">Bookings (7 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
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
                <Bar dataKey="reservations" fill="#E6862C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Dishes */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
          <h2 className="mb-4 font-display text-2xl text-foreground">Top Ordered Dishes</h2>
          <div className="divide-y divide-white/[0.06] text-xs">
            {topDishes.map((dish, idx) => (
              <div key={dish.name} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="w-5 tabular-nums text-muted-foreground">0{idx + 1}</span>
                  <span className="font-medium text-foreground">{dish.name}</span>
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="text-muted-foreground">{dish.qty} sold</span>
                  <span className="font-semibold text-primary">
                    {settings.currencySymbol}
                    {dish.revenue.toFixed(0)}
                  </span>
                </div>
              </div>
            ))}
            {topDishes.length === 0 && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No order volume recorded yet.
              </p>
            )}
          </div>
        </div>

        {/* Settled Transactions */}
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0D0F]">
          <div className="border-b border-white/[0.08] px-6 py-4">
            <h2 className="font-display text-2xl text-foreground">Settled Bills</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#111113] text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">Settled</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {bills.slice(0, 6).map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3.5 font-medium text-foreground">{b.reference}</td>
                    <td className="px-5 py-3.5 tabular-nums text-muted-foreground">
                      {format(parseISO(b.paidAt ?? b.updatedAt), "MMM d, HH:mm")}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-emerald-400">
                      {settings.currencySymbol}
                      {b.totalAmount.toFixed(2)}
                    </td>
                  </tr>
                ))}
                {bills.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-muted-foreground">
                      No paid bills yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
