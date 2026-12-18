import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { Clock, ExternalLink, MapPin, Move, Play, Save, Users } from "lucide-react";
import { toast } from "sonner";
import { FloorPlanViewer } from "@/components/restaurant/FloorPlanViewer";
import {
  getTableLiveStatus,
  startTableSession,
  storage,
  useRestaurantSync,
} from "@/lib/restaurant-storage";
import type { Table, TableStatus } from "@/types/restaurant";

export const Route = createFileRoute("/admin/floor-plan")({
  component: LiveFloorPlanPage,
});

function LiveFloorPlanPage() {
  const navigate = useNavigate();
  useRestaurantSync();

  const tables = storage.getTables();
  const zones = storage.getZones();
  const sessions = storage.getSessions();
  const reservations = storage.getReservations();
  const orders = storage.getOrders();
  const settings = storage.getSettings();

  const [selectedTableId, setSelectedTableId] = useState<string | undefined>(tables[0]?.id);
  const [isEditMode, setIsEditMode] = useState(false);
  const [draftTables, setDraftTables] = useState<Table[]>([]);
  const [walkInGuests, setWalkInGuests] = useState(2);

  const activeTables = isEditMode ? draftTables : tables;
  const selectedTable = activeTables.find((t) => t.id === selectedTableId) ?? null;

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const tableStatuses = useMemo(() => {
    const map: Record<string, TableStatus> = {};
    for (const t of tables) {
      map[t.id] = getTableLiveStatus(t, sessions, reservations, todayStr);
    }
    return map;
  }, [tables, sessions, reservations, todayStr]);

  const selectedStatus = selectedTable ? (tableStatuses[selectedTable.id] ?? "available") : null;
  const selectedSession = selectedTable
    ? sessions.find(
        (s) => s.tableId === selectedTable.id && s.status !== "closed" && s.status !== "cancelled",
      )
    : undefined;
  const selectedReservation = selectedTable
    ? reservations.find(
        (r) =>
          r.tableId === selectedTable.id &&
          r.date === todayStr &&
          (r.status === "confirmed" || r.status === "pending"),
      )
    : undefined;

  const sessionSubtotal = selectedSession
    ? orders
        .filter((o) => o.sessionId === selectedSession.id && o.status !== "cancelled")
        .reduce((sum, o) => sum + o.subtotal, 0)
    : 0;

  const handleEnterEdit = () => {
    setDraftTables(tables);
    setIsEditMode(true);
  };

  const handleSaveLayout = () => {
    storage.updateTables(draftTables);
    storage.logAudit({
      action: "table.updated",
      entityId: "floor-layout",
      entityType: "FloorPlan",
      description: "Updated floor plan table coordinates",
    });
    setIsEditMode(false);
    toast.success("Floor layout saved");
  };

  const handleTableMove = (tableId: string, position: { x: number; y: number }) => {
    setDraftTables((prev) =>
      prev.map((t) =>
        t.id === tableId ? { ...t, position, updatedAt: new Date().toISOString() } : t,
      ),
    );
  };

  const handleStartWalkIn = () => {
    if (!selectedTable) return;
    const party = Math.min(selectedTable.capacity, Math.max(1, walkInGuests));
    const ses = startTableSession({
      tableId: selectedTable.id,
      partySize: party,
      guestName: "Walk-in Guest",
    });
    if (ses) {
      toast.success(`Table ${selectedTable.number} seated (${ses.reference})`);
    }
  };

  const handleCheckInReservation = () => {
    if (!selectedTable || !selectedReservation) return;
    const ses = startTableSession({
      tableId: selectedTable.id,
      partySize: selectedReservation.partySize,
      guestName: selectedReservation.guestName,
      reservationId: selectedReservation.id,
    });
    if (ses) {
      toast.success(`${selectedReservation.guestName} checked in at Table ${selectedTable.number}`);
    }
  };

  const handleToggleOperational = () => {
    if (!selectedTable) return;
    const nextStatus =
      selectedTable.operationalStatus === "available" ? "unavailable" : "available";
    storage.updateTables(
      tables.map((t) => (t.id === selectedTable.id ? { ...t, operationalStatus: nextStatus } : t)),
    );
    toast.success(`Table ${selectedTable.number} marked ${nextStatus}`);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
      {/* Canvas Column */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-emerald-400" /> Available
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-sky-400" /> Reserved
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-primary" /> Occupied
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-white/25" /> Unavailable
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isEditMode ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditMode(false)}
                  className="rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-secondary-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveLayout}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
                >
                  <Save size={14} /> Save Layout
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleEnterEdit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#141416] px-4 py-2 text-xs font-medium text-foreground hover:border-primary/60 hover:text-primary"
              >
                <Move size={14} /> Edit Layout
              </button>
            )}
          </div>
        </div>

        {isEditMode && (
          <div className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs text-primary">
            Layout edit active — drag any table on the blueprint to reposition it (snaps to 12px
            grid), then click Save Layout.
          </div>
        )}

        <FloorPlanViewer
          tables={activeTables}
          zones={zones}
          selectedTableId={selectedTableId}
          onTableSelect={(t) => setSelectedTableId(t.id)}
          interactive={!isEditMode}
          tableStatuses={tableStatuses}
          isDraggable={isEditMode}
          onTableMove={handleTableMove}
        />
      </div>

      {/* Inspector Panel */}
      <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-5">
        <h2 className="border-b border-white/[0.08] pb-3 font-display text-2xl text-foreground">
          Table Inspector
        </h2>

        {selectedTable ? (
          <div className="mt-5 flex flex-1 flex-col gap-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-4xl text-foreground">
                  Table {selectedTable.number}
                </p>
                <p className="mt-1 text-xs capitalize text-muted-foreground">
                  {selectedTable.capacity} Seats ·{" "}
                  {zones.find((z) => z.id === selectedTable.zoneId)?.name} ·{" "}
                  {selectedTable.seatingType}
                </p>
              </div>
              <span className="rounded-full border border-white/[0.12] bg-[#141416] px-3 py-1 text-[11px] font-semibold capitalize text-foreground">
                {selectedStatus}
              </span>
            </div>

            {selectedSession && (
              <div className="space-y-2.5 rounded-xl border border-primary/30 bg-primary/10 p-4 text-xs">
                <div className="flex items-center justify-between font-semibold text-primary">
                  <span>{selectedSession.reference}</span>
                  <span className="capitalize">{selectedSession.status.replace("-", " ")}</span>
                </div>
                <div className="flex items-center gap-2 text-foreground">
                  <Users size={13} /> {selectedSession.guestName || "Guest"} (
                  {selectedSession.partySize} pax)
                </div>
                <div className="flex items-center gap-2 text-secondary-foreground tabular-nums">
                  <Clock size={13} /> Started {format(new Date(selectedSession.startedAt), "HH:mm")}
                </div>
                <div className="flex items-center justify-between border-t border-white/[0.1] pt-2.5 text-sm">
                  <span className="text-secondary-foreground">Running Order</span>
                  <span className="font-bold tabular-nums text-foreground">
                    {settings.currencySymbol}
                    {sessionSubtotal.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {!selectedSession && selectedReservation && (
              <div className="space-y-2 rounded-xl border border-sky-500/30 bg-sky-950/25 p-4 text-xs">
                <p className="font-semibold text-sky-300">
                  Upcoming Booking · {selectedReservation.time}
                </p>
                <p className="text-foreground">
                  {selectedReservation.guestName} ({selectedReservation.partySize} guests)
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Ref: {selectedReservation.reference}
                </p>
              </div>
            )}

            {!selectedSession && selectedTable.operationalStatus === "available" && (
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#141416] p-4">
                <label className="flex items-center justify-between text-xs text-secondary-foreground">
                  <span>Walk-in Party Size</span>
                  <input
                    type="number"
                    min={1}
                    max={selectedTable.capacity}
                    value={walkInGuests}
                    onChange={(e) => setWalkInGuests(Number(e.target.value) || 1)}
                    className="h-8 w-16 rounded border border-white/[0.12] bg-[#0B0B0D] px-2 text-center text-xs tabular-nums text-foreground"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleStartWalkIn}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
                >
                  <Play size={13} /> Seat Walk-in Session
                </button>
                {selectedReservation && (
                  <button
                    type="button"
                    onClick={handleCheckInReservation}
                    className="w-full rounded-lg border border-sky-500/40 bg-sky-500/10 py-2.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                  >
                    Check In {selectedReservation.guestName}
                  </button>
                )}
              </div>
            )}

            <div className="mt-auto space-y-2.5">
              {selectedSession && (
                <>
                  <button
                    type="button"
                    onClick={() => void navigate({ to: "/admin/billing" })}
                    className="w-full rounded-lg bg-primary py-2.5 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
                  >
                    Manage Bill &amp; Checkout
                  </button>
                  <Link
                    to="/table/$tableId"
                    params={{ tableId: selectedTable.id }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-[#141416] py-2.5 text-xs font-medium text-foreground hover:border-primary/50"
                  >
                    <ExternalLink size={13} /> Open QR Table View
                  </Link>
                </>
              )}

              {!selectedSession && (
                <button
                  type="button"
                  onClick={handleToggleOperational}
                  className="w-full rounded-lg border border-white/[0.12] py-2.5 text-xs font-medium text-secondary-foreground hover:border-white/30 hover:text-foreground"
                >
                  Mark{" "}
                  {selectedTable.operationalStatus === "available" ? "Unavailable" : "Available"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <MapPin size={32} className="mb-3 opacity-40" />
            <p className="text-xs">Select a table on the blueprint to inspect or seat guests.</p>
          </div>
        )}
      </div>
    </div>
  );
}
