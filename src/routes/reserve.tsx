import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { format, isBefore, parse, parseISO } from "date-fns";
import { ArrowLeft, Calendar, Check, ChevronRight, Clock, Users } from "lucide-react";
import { toast } from "sonner";
import { FloorPlanViewer } from "@/components/restaurant/FloorPlanViewer";
import {
  computeEndTime,
  isTimeSlotConflict,
  makeId,
  storage,
  useRestaurantSync,
} from "@/lib/restaurant-storage";
import type { Reservation, Table } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reserve")({
  head: () => ({
    meta: [{ title: "Reserve a Table — Enso cafe" }],
  }),
  component: ReservePage,
});

type Step = "details" | "time" | "table" | "confirm";

function ReservePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  useRestaurantSync();

  const settings = storage.getSettings();
  const tables = storage.getTables();
  const zones = storage.getZones();
  const reservations = storage.getReservations();

  const [step, setStep] = useState<Step>("details");
  const [date, setDate] = useState<string>(() => format(new Date(), "yyyy-MM-dd"));
  const [guests, setGuests] = useState<number>(2);
  const [seating, setSeating] = useState<"no-preference" | "indoor" | "outdoor">("no-preference");
  const [time, setTime] = useState<string>("");

  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [requests, setRequests] = useState("");

  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [confirmedRes, setConfirmedRes] = useState<Reservation | null>(null);

  const parsedDate = useMemo(() => {
    try {
      return parseISO(date);
    } catch {
      return new Date();
    }
  }, [date]);

  const availableTimes = useMemo(() => {
    const dayOfWeek = format(parsedDate, "EEEE").toLowerCase();
    const hours = settings.openingHours.find((h) => h.day === dayOfWeek);
    if (!hours || !hours.isOpen) return [];

    const slots: { time: string; freeCount: number }[] = [];
    let current = parse(hours.openTime, "HH:mm", parsedDate);
    const end = parse(hours.lastReservation || hours.closeTime, "HH:mm", parsedDate);

    while (isBefore(current, end) || current.getTime() === end.getTime()) {
      const slotStr = format(current, "HH:mm");
      const freeCount = tables.filter((t) => {
        if (t.operationalStatus === "unavailable" || t.capacity < guests) return false;
        if (seating === "outdoor" && t.seatingType !== "outdoor") return false;
        if (seating === "indoor" && t.seatingType === "outdoor") return false;
        const busy = reservations.some(
          (r) =>
            r.tableId === t.id &&
            r.date === date &&
            ["pending", "confirmed", "arrived"].includes(r.status) &&
            isTimeSlotConflict(
              r.time,
              r.endTime,
              slotStr,
              settings.reservationDurationMinutes,
              settings.bookingBufferMinutes,
            ),
        );
        return !busy;
      }).length;

      slots.push({ time: slotStr, freeCount });
      current = new Date(current.getTime() + settings.slotIntervalMinutes * 60000);
    }
    return slots;
  }, [parsedDate, date, guests, seating, reservations, settings, tables]);

  const unavailableTableIds = useMemo(() => {
    if (!date || !time) return [];
    const busyIds = tables
      .filter((t) =>
        reservations.some(
          (r) =>
            r.tableId === t.id &&
            r.date === date &&
            ["pending", "confirmed", "arrived"].includes(r.status) &&
            isTimeSlotConflict(
              r.time,
              r.endTime,
              time,
              settings.reservationDurationMinutes,
              settings.bookingBufferMinutes,
            ),
        ),
      )
      .map((t) => t.id);

    const tooSmall = tables.filter((t) => t.capacity < guests).map((t) => t.id);
    const wrongSeating =
      seating === "outdoor"
        ? tables.filter((t) => t.seatingType !== "outdoor").map((t) => t.id)
        : seating === "indoor"
          ? tables.filter((t) => t.seatingType === "outdoor").map((t) => t.id)
          : [];
    const opUnavailable = tables
      .filter((t) => t.operationalStatus === "unavailable")
      .map((t) => t.id);

    return [...new Set([...busyIds, ...tooSmall, ...wrongSeating, ...opUnavailable])];
  }, [date, time, guests, seating, reservations, tables, settings]);

  const handleConfirm = () => {
    if (!selectedTable) return;
    const now = new Date().toISOString();
    const ref = `ENS-${Math.floor(1000 + Math.random() * 9000)}`;

    const newReservation: Reservation = {
      id: makeId("res"),
      reference: ref,
      tableId: selectedTable.id,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim(),
      partySize: guests,
      date,
      time,
      endTime: computeEndTime(date, time, settings.reservationDurationMinutes),
      seatingPreference: seating,
      ...(requests.trim() ? { specialRequests: requests.trim() } : {}),
      status: "confirmed",
      createdAt: now,
      updatedAt: now,
      statusHistory: [{ status: "confirmed", timestamp: now }],
    };

    storage.updateReservations([newReservation, ...reservations]);
    storage.logAudit({
      action: "reservation.created",
      entityId: newReservation.id,
      entityType: "Reservation",
      description: `Guest booked Table ${selectedTable.number} (${ref}) for ${guestName.trim()}`,
    });

    toast.success(`Reservation ${ref} confirmed`);
    setConfirmedRes(newReservation);
    setStep("confirm");
  };

  return (
    <div className="min-h-[100dvh] bg-[#050506] text-foreground">
      {/* Top Bar */}
      <header className="border-b border-white/[0.08] bg-[#09090B]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-foreground hover:text-primary">
            <ArrowLeft size={16} />
            <span className="font-display text-2xl">{settings.name}</span>
          </Link>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link to="/admin/reservations" className="hover:text-foreground">
              Staff View
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-14">
        <div className="mb-10 text-center">
          <h1 className="font-display text-5xl tracking-tight text-foreground sm:text-6xl">
            Reserve a Table
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Live floor availability for {settings.address}, {settings.city}
          </p>
        </div>

        {/* Step Indicator */}
        {step !== "confirm" && (
          <div className="mb-8 flex items-center justify-center gap-3 text-xs font-medium sm:gap-5">
            {(
              [
                ["details", "1. Party & Contact"],
                ["time", "2. Select Time"],
                ["table", "3. Choose Table"],
              ] as const
            ).map(([key, label], idx) => (
              <div key={key} className="flex items-center gap-3 sm:gap-5">
                {idx > 0 && <ChevronRight size={14} className="text-muted-foreground/50" />}
                <span
                  className={cn(
                    "rounded-full px-3 py-1 transition-colors",
                    step === key
                      ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                      : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D0F] p-5 sm:p-8">
          <AnimatePresence mode="wait">
            {step === "details" && (
              <motion.div
                key="details"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="mx-auto max-w-xl space-y-6"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-2 text-xs font-medium text-secondary-foreground">
                    <span className="flex items-center gap-1.5">
                      <Calendar size={14} className="text-primary" /> Date
                    </span>
                    <input
                      type="date"
                      min={format(new Date(), "yyyy-MM-dd")}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="h-11 rounded-lg border border-white/[0.12] bg-[#141416] px-3.5 text-sm text-foreground outline-none transition-colors focus:border-primary"
                    />
                  </label>
                  <label className="grid gap-2 text-xs font-medium text-secondary-foreground">
                    <span className="flex items-center gap-1.5">
                      <Users size={14} className="text-primary" /> Party Size
                    </span>
                    <select
                      value={guests}
                      onChange={(e) => {
                        setGuests(Number(e.target.value));
                        setSelectedTable(null);
                      }}
                      className="h-11 rounded-lg border border-white/[0.12] bg-[#141416] px-3.5 text-sm text-foreground outline-none transition-colors focus:border-primary"
                    >
                      {Array.from({ length: settings.maxPartySize }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? "Guest" : "Guests"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-secondary-foreground">Seating Area</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        ["no-preference", "Any Area"],
                        ["indoor", "Main Dining"],
                        ["outdoor", "Garden Terrace"],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setSeating(val);
                          setSelectedTable(null);
                        }}
                        className={cn(
                          "rounded-lg border py-2.5 text-xs font-medium transition-colors active:scale-[0.98]",
                          seating === val
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-white/[0.1] bg-[#141416] text-secondary-foreground hover:border-white/25",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 border-t border-white/[0.08] pt-5">
                  <label className="grid gap-1.5 text-xs font-medium text-secondary-foreground">
                    Full Name *
                    <input
                      type="text"
                      placeholder="e.g. Elena Vance"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="h-11 rounded-lg border border-white/[0.12] bg-[#141416] px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-1.5 text-xs font-medium text-secondary-foreground">
                      Email Address
                      <input
                        type="email"
                        placeholder="elena@domain.com"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        className="h-11 rounded-lg border border-white/[0.12] bg-[#141416] px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-medium text-secondary-foreground">
                      Phone Number *
                      <input
                        type="tel"
                        placeholder="+1 (212) 555-0190"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        className="h-11 rounded-lg border border-white/[0.12] bg-[#141416] px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                      />
                    </label>
                  </div>
                  <label className="grid gap-1.5 text-xs font-medium text-secondary-foreground">
                    Special Requests (Optional)
                    <textarea
                      rows={2}
                      placeholder="Allergies, celebration note, or seating preference"
                      value={requests}
                      onChange={(e) => setRequests(e.target.value)}
                      className="rounded-lg border border-white/[0.12] bg-[#141416] p-3 text-sm text-foreground placeholder:text-muted-foreground outline-none resize-none focus:border-primary"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setStep("time")}
                  disabled={!guestName.trim() || !guestPhone.trim()}
                  className="w-full rounded-full bg-primary py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Find Available Times
                </button>
              </motion.div>
            )}

            {step === "time" && (
              <motion.div
                key="time"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              >
                <button
                  type="button"
                  onClick={() => setStep("details")}
                  className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft size={14} /> Edit Party Details
                </button>

                <div className="mb-8 text-center">
                  <h2 className="font-display text-3xl text-foreground">
                    {format(parsedDate, "EEEE, MMMM d, yyyy")}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {guests} {guests === 1 ? "Guest" : "Guests"} · Select a dining window
                  </p>
                </div>

                {availableTimes.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.08] bg-[#141416] py-12 text-center">
                    <Clock size={28} className="mx-auto mb-3 text-muted-foreground" />
                    <p className="text-sm font-medium text-foreground">
                      We are closed on {format(parsedDate, "EEEE")}s.
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Please go back and select Tuesday through Sunday.
                    </p>
                  </div>
                ) : (
                  <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
                    {availableTimes.map((slot) => {
                      const disabled = slot.freeCount === 0;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setTime(slot.time);
                            setSelectedTable(null);
                            setStep("table");
                          }}
                          className={cn(
                            "flex flex-col items-center rounded-xl border py-3.5 transition-colors active:scale-[0.97]",
                            disabled
                              ? "cursor-not-allowed border-white/[0.05] bg-white/[0.02] text-muted-foreground/40"
                              : "border-white/[0.1] bg-[#141416] text-foreground hover:border-primary hover:bg-primary/10",
                          )}
                        >
                          <span className="text-sm font-semibold tabular-nums">{slot.time}</span>
                          <span className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                            {disabled ? "Full" : `${slot.freeCount} open`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {step === "table" && (
              <motion.div
                key="table"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep("time")}
                    className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft size={14} /> Change Time
                  </button>
                  <div className="rounded-full border border-white/[0.1] bg-[#141416] px-4 py-1.5 text-xs font-medium text-foreground tabular-nums">
                    {format(parsedDate, "MMM d")} at {time} · {guests} Guests
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
                  <div>
                    <FloorPlanViewer
                      tables={tables}
                      zones={zones}
                      selectedTableId={selectedTable?.id}
                      onTableSelect={setSelectedTable}
                      interactive
                      unavailableTableIds={unavailableTableIds}
                    />
                    <div className="mt-4 flex flex-wrap justify-center gap-5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full bg-emerald-400" /> Available
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full bg-primary" /> Selected
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full bg-white/25" /> Reserved / Too Small
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#141416] p-5">
                    <h3 className="font-display text-2xl text-foreground">Table Selection</h3>
                    {selectedTable ? (
                      <div className="mt-4 flex flex-1 flex-col">
                        <div className="rounded-xl border border-primary/30 bg-primary/10 p-4">
                          <p className="font-display text-4xl text-foreground">
                            Table {selectedTable.number}
                          </p>
                          <p className="mt-1 text-xs capitalize text-primary">
                            {zones.find((z) => z.id === selectedTable.zoneId)?.name} ·{" "}
                            {selectedTable.seatingType}
                          </p>
                        </div>

                        <dl className="mt-5 space-y-2.5 text-xs">
                          <div className="flex justify-between">
                            <dt className="text-muted-foreground">Capacity</dt>
                            <dd className="font-medium tabular-nums text-foreground">
                              Up to {selectedTable.capacity} guests
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-muted-foreground">Guest</dt>
                            <dd className="font-medium text-foreground">{guestName}</dd>
                          </div>
                          {selectedTable.description && (
                            <div className="flex justify-between gap-4">
                              <dt className="text-muted-foreground">Note</dt>
                              <dd className="text-right text-secondary-foreground">
                                {selectedTable.description}
                              </dd>
                            </div>
                          )}
                        </dl>

                        <button
                          type="button"
                          onClick={handleConfirm}
                          className="mt-auto w-full rounded-full bg-primary py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98]"
                        >
                          Confirm Booking
                        </button>
                      </div>
                    ) : (
                      <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/[0.12] p-6 text-center text-xs leading-5 text-muted-foreground">
                        Tap any illuminated table on the floor plan to hold it for {time}.
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {step === "confirm" && confirmedRes && (
              <motion.div
                key="confirm"
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="py-10 text-center"
              >
                <div className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-primary/15 text-primary ring-1 ring-primary/30">
                  <Check size={30} />
                </div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  {confirmedRes.reference}
                </p>
                <h2 className="mt-2 font-display text-4xl text-foreground">
                  Reservation Confirmed
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  We look forward to welcoming you at {settings.name}.
                </p>

                <div className="mx-auto my-8 max-w-sm rounded-xl border border-white/[0.08] bg-[#141416] p-5 text-left text-xs">
                  <div className="grid grid-cols-2 gap-y-3">
                    <span className="text-muted-foreground">Guest</span>
                    <span className="text-right font-medium text-foreground">
                      {confirmedRes.guestName}
                    </span>
                    <span className="text-muted-foreground">Date</span>
                    <span className="text-right font-medium tabular-nums text-foreground">
                      {format(parseISO(confirmedRes.date), "MMM d, yyyy")}
                    </span>
                    <span className="text-muted-foreground">Time</span>
                    <span className="text-right font-medium tabular-nums text-foreground">
                      {confirmedRes.time} – {confirmedRes.endTime}
                    </span>
                    <span className="text-muted-foreground">Party</span>
                    <span className="text-right font-medium tabular-nums text-foreground">
                      {confirmedRes.partySize} Guests
                    </span>
                    <span className="text-muted-foreground">Table</span>
                    <span className="text-right font-medium text-primary">
                      Table {selectedTable?.number}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void navigate({ to: "/" })}
                    className="rounded-full border border-white/[0.12] px-6 py-2.5 text-xs font-semibold text-foreground hover:border-white/30"
                  >
                    Return Home
                  </button>
                  <button
                    type="button"
                    onClick={() => void navigate({ to: "/admin/reservations" })}
                    className="rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground hover:brightness-110"
                  >
                    View in Admin Dashboard
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
