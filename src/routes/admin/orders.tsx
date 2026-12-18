import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Bell, Check, ChefHat, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { advanceOrderStatus, storage, useRestaurantSync } from "@/lib/restaurant-storage";
import type { Order } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/orders")({
  component: OrdersKdsPage,
});

function OrdersKdsPage() {
  useRestaurantSync();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const orders = [...storage.getOrders()].sort(
    (a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime(),
  );
  const tables = storage.getTables();
  const settings = storage.getSettings();

  const pendingOrders = orders.filter((o) => o.status === "pending");
  const activeOrders = orders.filter((o) => ["accepted", "preparing", "ready"].includes(o.status));
  const completedOrders = orders.filter((o) => ["served", "cancelled"].includes(o.status));

  const elapsedMinutes = (iso: string) =>
    Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));

  const handleStep = (order: Order, next: Order["status"]) => {
    advanceOrderStatus(order.id, next);
    toast.success(`${order.reference} → ${next}`);
  };

  const renderCard = (order: Order, lane: "pending" | "active" | "completed") => {
    const table = tables.find((t) => t.id === order.tableId);
    const mins = elapsedMinutes(order.placedAt);

    return (
      <div
        key={order.id}
        className={cn(
          "flex flex-col rounded-xl border bg-[#121214] p-4",
          lane === "pending" ? "border-primary/50" : "border-white/[0.08]",
        )}
      >
        <div className="mb-3 flex items-start justify-between border-b border-white/[0.07] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-2xl leading-none text-foreground">
                Table {table?.number ?? "?"}
              </span>
              {lane !== "completed" && (
                <span className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                  <Clock size={10} /> {mins}m
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
              {order.reference} · {format(new Date(order.placedAt), "HH:mm")}
            </p>
          </div>
          <div className="text-right">
            <span
              className={cn(
                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                order.status === "pending" && "border-amber-500/30 bg-amber-500/10 text-amber-400",
                order.status === "accepted" && "border-sky-500/30 bg-sky-500/10 text-sky-400",
                order.status === "preparing" && "border-primary/40 bg-primary/15 text-primary",
                order.status === "ready" &&
                  "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
                order.status === "served" &&
                  "border-white/10 bg-white/[0.04] text-muted-foreground",
                order.status === "cancelled" && "border-rose-500/30 bg-rose-500/10 text-rose-400",
              )}
            >
              {order.status}
            </span>
            <p className="mt-1 text-xs font-semibold tabular-nums text-primary">
              {settings.currencySymbol}
              {order.subtotal.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="mb-4 flex-1 space-y-2">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                {item.quantity}×
              </span>
              <div>
                <p className="font-medium text-foreground">{item.name}</p>
                {item.notes && (
                  <p className="text-[11px] italic text-primary/85">Note: {item.notes}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-auto flex gap-2 border-t border-white/[0.07] pt-3">
          {lane === "pending" && (
            <>
              <button
                type="button"
                onClick={() => handleStep(order, "cancelled")}
                title="Reject Order"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-400 hover:bg-rose-500/20"
              >
                <X size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleStep(order, "accepted")}
                className="flex-1 rounded-lg bg-primary py-2 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
              >
                Accept Ticket
              </button>
            </>
          )}

          {lane === "active" && order.status === "accepted" && (
            <button
              type="button"
              onClick={() => handleStep(order, "preparing")}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/15 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
            >
              <ChefHat size={14} /> Start Firing
            </button>
          )}

          {lane === "active" && order.status === "preparing" && (
            <button
              type="button"
              onClick={() => handleStep(order, "ready")}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
            >
              <Bell size={14} /> Mark Ready
            </button>
          )}

          {lane === "active" && order.status === "ready" && (
            <button
              type="button"
              onClick={() => handleStep(order, "served")}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-xs font-semibold text-primary-foreground hover:brightness-110"
            >
              <Check size={14} /> Served to Table
            </button>
          )}

          {lane === "completed" && (
            <p className="w-full text-center text-[11px] tabular-nums text-muted-foreground">
              Closed at {format(new Date(order.updatedAt), "HH:mm")}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Live kitchen ticket queue synced with guest QR table orders
      </p>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {[
          {
            title: "Incoming Tickets",
            items: pendingOrders,
            lane: "pending" as const,
            accent: "text-primary",
          },
          {
            title: "In Preparation",
            items: activeOrders,
            lane: "active" as const,
            accent: "text-foreground",
          },
          {
            title: "Served & Closed",
            items: completedOrders.slice(0, 15),
            lane: "completed" as const,
            accent: "text-muted-foreground",
          },
        ].map((col) => (
          <div
            key={col.lane}
            className="flex min-h-[480px] flex-col rounded-xl border border-white/[0.08] bg-[#0D0D0F]"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
              <h2 className={cn("font-display text-2xl", col.accent)}>{col.title}</h2>
              <span className="rounded-full border border-white/[0.1] bg-[#141416] px-2.5 py-0.5 text-xs font-bold tabular-nums text-foreground">
                {col.items.length}
              </span>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-3.5 scrollbar-hide">
              {col.items.map((o) => renderCard(o, col.lane))}
              {col.items.length === 0 && (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No tickets in this column.
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
