import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { format, parseISO } from "date-fns";
import { Calendar, Plus, Search, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import {
  computeEndTime,
  makeId,
  startTableSession,
  storage,
  useRestaurantSync,
} from "@/lib/restaurant-storage";
import type { Reservation, ReservationStatus } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/reservations")({
  component: ReservationsPage,
});

function ReservationsPage() {
  const reduced = useReducedMotion();
  useRestaurantSync();

  const reservations = storage.getReservations();
  const tables = storage.getTables();
  const settings = storage.getSettings();

  const [searchTerm, setSearchTerm] = useState("");
  const [dateScope, setDateScope] = useState<"today" | "all">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isAddOpen, setIsAddOpen] = useState(false);

  // Add Reservation Form State
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [time, setTime] = useState("19:30");
  const [partySize, setPartySize] = useState(2);
  const [tableId, setTableId] = useState(tables[0]?.id ?? "");
  const [specialRequests, setSpecialRequests] = useState("");

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const filtered = useMemo(() => {
    return [...reservations]
      .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
      .filter((r) => {
        if (dateScope === "today" && r.date !== todayStr) return false;
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (
          searchTerm.trim() &&
          !r.guestName.toLowerCase().includes(searchTerm.toLowerCase()) &&
          !r.reference.toLowerCase().includes(searchTerm.toLowerCase())
        ) {
          return false;
        }
        return true;
      });
  }, [reservations, dateScope, statusFilter, searchTerm, todayStr]);

  const updateStatus = (id: string, status: ReservationStatus) => {
    const now = new Date().toISOString();
    storage.updateReservations(
      reservations.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              updatedAt: now,
              statusHistory: [...r.statusHistory, { status, timestamp: now }],
            }
          : r,
      ),
    );
    toast.success(`Reservation marked ${status}`);
  };

  const handleArriveAndSeat = (res: Reservation) => {
    const ses = startTableSession({
      tableId: res.tableId,
      partySize: res.partySize,
      guestName: res.guestName,
      reservationId: res.id,
    });
    if (ses) {
      toast.success(`${res.guestName} seated`, {
        description: `Table session ${ses.reference} opened.`,
      });
    }
  };

  const handleAddReservation = (e: FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !tableId) return;
    const now = new Date().toISOString();
    const ref = `ENS-${Math.floor(1000 + Math.random() * 9000)}`;
    const tbl = tables.find((t) => t.id === tableId);

    const newRes: Reservation = {
      id: makeId("res"),
      reference: ref,
      tableId,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim() || "Phone booking",
      partySize,
      date,
      time,
      endTime: computeEndTime(date, time, settings.reservationDurationMinutes),
      seatingPreference: tbl?.seatingType === "outdoor" ? "outdoor" : "indoor",
      ...(specialRequests.trim() ? { specialRequests: specialRequests.trim() } : {}),
      status: "confirmed",
      createdAt: now,
      updatedAt: now,
      statusHistory: [{ status: "confirmed", timestamp: now }],
    };

    storage.updateReservations([newRes, ...reservations]);
    storage.logAudit({
      action: "reservation.created",
      entityId: newRes.id,
      entityType: "Reservation",
      description: `Host added ${ref} for ${newRes.guestName} (Table ${tbl?.number ?? "?"})`,
    });

    toast.success(`Reservation ${ref} created`);
    setIsAddOpen(false);
    setGuestName("");
    setGuestPhone("");
    setGuestEmail("");
    setSpecialRequests("");
  };

  const statusPill = (status: ReservationStatus) => {
    const map: Record<ReservationStatus, string> = {
      pending: "border-amber-500/30 bg-amber-500/10 text-amber-400",
      confirmed: "border-sky-500/30 bg-sky-500/10 text-sky-400",
      arrived: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
      completed: "border-white/10 bg-white/[0.04] text-muted-foreground",
      cancelled: "border-rose-500/30 bg-rose-500/10 text-rose-400",
      "no-show": "border-amber-500/30 bg-amber-500/10 text-amber-300",
    };
    return (
      <span
        className={cn(
          "inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
          map[status],
        )}
      >
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">
            Manage guest bookings, table assignments, and check-ins
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
        >
          <Plus size={15} /> Add Reservation
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-3.5">
        <div className="relative min-w-[240px] flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-2.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search guest or reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#141416] pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] bg-[#141416] p-0.5 text-xs">
            {(["today", "all"] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setDateScope(scope)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 capitalize transition-colors",
                  dateScope === scope
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {scope === "today" && <Calendar size={12} />}
                {scope === "today" ? "Today" : "All Dates"}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-xs text-foreground outline-none focus:border-primary"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="arrived">Arrived</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no-show">No-Show</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0D0F]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#111113] text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <th className="px-5 py-3.5">Guest</th>
                <th className="px-5 py-3.5">Date &amp; Time</th>
                <th className="px-5 py-3.5">Table</th>
                <th className="px-5 py-3.5">Party</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((res) => {
                const table = tables.find((t) => t.id === res.tableId);
                return (
                  <tr key={res.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <div className="font-medium text-foreground">{res.guestName}</div>
                      <div className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                        {res.reference} · {res.guestPhone}
                      </div>
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      <div className="text-foreground">
                        {format(parseISO(res.date), "MMM d, yyyy")}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {res.time} – {res.endTime}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-foreground">Table {table?.number ?? "?"}</div>
                      <div className="mt-0.5 text-[11px] capitalize text-muted-foreground">
                        {table?.seatingType}
                      </div>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-foreground">{res.partySize} pax</td>
                    <td className="px-5 py-4">{statusPill(res.status)}</td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {res.status === "confirmed" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleArriveAndSeat(res)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20"
                            >
                              <UserCheck size={12} /> Seat Table
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(res.id, "no-show")}
                              className="rounded-md border border-white/[0.1] px-2.5 py-1 text-[11px] text-muted-foreground hover:text-amber-300"
                            >
                              No-Show
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(res.id, "cancelled")}
                              className="rounded-md border border-white/[0.1] px-2.5 py-1 text-[11px] text-muted-foreground hover:text-rose-400"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {res.status === "arrived" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(res.id, "completed")}
                            className="rounded-md border border-white/[0.12] px-2.5 py-1 text-[11px] text-secondary-foreground hover:text-foreground"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                    No reservations match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Reservation Modal */}
      <AnimatePresence>
        {isAddOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { scale: 0.96, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { scale: 0.96, opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#111113] p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h3 className="font-display text-2xl text-foreground">New Host Reservation</h3>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleAddReservation} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Guest Name *
                    <input
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Phone
                    <input
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Date
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Time
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Party Size
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={partySize}
                      onChange={(e) => setPartySize(Number(e.target.value) || 2)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                </div>
                <label className="grid gap-1.5 text-secondary-foreground">
                  Assign Table
                  <select
                    value={tableId}
                    onChange={(e) => setTableId(e.target.value)}
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  >
                    {tables
                      .filter((t) => t.operationalStatus === "available")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          Table {t.number} ({t.capacity} seats · {t.seatingType})
                        </option>
                      ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-secondary-foreground">
                  Notes (Optional)
                  <input
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Allergies, VIP, anniversary..."
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  />
                </label>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="rounded-lg border border-white/[0.12] px-4 py-2 text-secondary-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground hover:brightness-110"
                  >
                    Save Booking
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
