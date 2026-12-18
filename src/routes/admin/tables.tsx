import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { makeId, storage, useRestaurantSync } from "@/lib/restaurant-storage";
import type { SeatingType, Table, TableShape } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/tables")({
  component: TablesPage,
});

function TablesPage() {
  const reduced = useReducedMotion();
  useRestaurantSync();

  const tables = [...storage.getTables()].sort(
    (a, b) => parseInt(a.number, 10) - parseInt(b.number, 10),
  );
  const zones = storage.getZones();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);

  const [number, setNumber] = useState("");
  const [capacity, setCapacity] = useState(2);
  const [shape, setShape] = useState<TableShape>("square");
  const [zoneId, setZoneId] = useState("");
  const [seatingType, setSeatingType] = useState<SeatingType>("indoor");
  const [description, setDescription] = useState("");
  const [opStatus, setOpStatus] = useState<"available" | "unavailable">("available");

  const openAdd = () => {
    setEditingTable(null);
    setNumber(String(tables.length + 1));
    setCapacity(4);
    setShape("square");
    setZoneId(zones[0]?.id ?? "");
    setSeatingType("indoor");
    setDescription("");
    setOpStatus("available");
    setIsModalOpen(true);
  };

  const openEdit = (table: Table) => {
    setEditingTable(table);
    setNumber(table.number);
    setCapacity(table.capacity);
    setShape(table.shape);
    setZoneId(table.zoneId);
    setSeatingType(table.seatingType);
    setDescription(table.description ?? "");
    setOpStatus(table.operationalStatus);
    setIsModalOpen(true);
  };

  const saveTable = (e: FormEvent) => {
    e.preventDefault();
    if (!zoneId || !number.trim()) return;
    const now = new Date().toISOString();

    const nextTable: Table = {
      id: editingTable ? editingTable.id : makeId("table"),
      number: number.trim(),
      capacity,
      shape,
      zoneId,
      seatingType,
      ...(description.trim() ? { description: description.trim() } : {}),
      operationalStatus: opStatus,
      position: editingTable ? editingTable.position : { x: 120, y: 120 },
      size: editingTable
        ? editingTable.size
        : shape === "rectangle"
          ? { width: 112, height: 72 }
          : { width: 76, height: 76 },
      createdAt: editingTable ? editingTable.createdAt : now,
      updatedAt: now,
    };

    const updated = editingTable
      ? tables.map((t) => (t.id === editingTable.id ? nextTable : t))
      : [...tables, nextTable];

    storage.updateTables(updated);
    // Ensure a QR record exists for newly created table
    if (!editingTable) {
      const qrs = storage.getQRs();
      storage.updateQRs([
        ...qrs,
        {
          id: makeId("qr"),
          tableId: nextTable.id,
          tableNumber: nextTable.number,
          url: `/table/${nextTable.id}`,
          status: "active",
          generatedAt: now,
          updatedAt: now,
        },
      ]);
    }
    toast.success(`Table ${nextTable.number} saved`);
    setIsModalOpen(false);
  };

  const deleteTable = (table: Table) => {
    storage.updateTables(tables.filter((t) => t.id !== table.id));
    storage.updateQRs(storage.getQRs().filter((q) => q.tableId !== table.id));
    toast.success(`Table ${table.number} removed`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          Configure physical tables, capacities, and zone placements
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
        >
          <Plus size={15} /> Add Table
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0D0F]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#111113] text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <th className="px-5 py-3.5">Table</th>
                <th className="px-5 py-3.5">Capacity</th>
                <th className="px-5 py-3.5">Zone &amp; Seating</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {tables.map((table) => {
                const zone = zones.find((z) => z.id === table.zoneId);
                return (
                  <tr key={table.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <div className="font-display text-xl text-foreground">
                        Table {table.number}
                      </div>
                      <div className="text-[11px] capitalize text-muted-foreground">
                        {table.shape} · {table.description || "Standard placement"}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full border border-primary/35 bg-primary/10 px-3 py-1 text-[11px] font-semibold tabular-nums text-primary">
                        {table.capacity} Seats
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-foreground">{zone?.name ?? "Unassigned"}</div>
                      <div className="text-[11px] capitalize text-muted-foreground">
                        {table.seatingType}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                          table.operationalStatus === "available"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : "border-rose-500/30 bg-rose-500/10 text-rose-400",
                        )}
                      >
                        {table.operationalStatus}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(table)}
                          className="rounded-lg border border-white/[0.08] p-2 text-muted-foreground hover:text-foreground"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTable(table)}
                          className="rounded-lg border border-white/[0.08] p-2 text-muted-foreground hover:text-rose-400"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { scale: 0.96, opacity: 0 }}
              className="w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#111113] p-6 text-xs shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-2xl text-foreground">
                  {editingTable ? "Edit Table" : "Add New Table"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={saveTable} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Table Number *
                    <input
                      required
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Seats *
                    <input
                      required
                      type="number"
                      min={1}
                      max={20}
                      value={capacity}
                      onChange={(e) => setCapacity(Number(e.target.value) || 2)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Shape
                    <select
                      value={shape}
                      onChange={(e) => setShape(e.target.value as TableShape)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    >
                      <option value="square">Square</option>
                      <option value="rectangle">Rectangle</option>
                      <option value="round">Round</option>
                    </select>
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Seating Type
                    <select
                      value={seatingType}
                      onChange={(e) => setSeatingType(e.target.value as SeatingType)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    >
                      <option value="indoor">Indoor</option>
                      <option value="window">Window</option>
                      <option value="private">Private</option>
                      <option value="outdoor">Outdoor</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Zone
                    <select
                      value={zoneId}
                      onChange={(e) => setZoneId(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Operational Status
                    <select
                      value={opStatus}
                      onChange={(e) => setOpStatus(e.target.value as "available" | "unavailable")}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    >
                      <option value="available">Available</option>
                      <option value="unavailable">Unavailable</option>
                    </select>
                  </label>
                </div>

                <label className="grid gap-1.5 text-secondary-foreground">
                  Notes
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Corner window table"
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  />
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-lg border border-white/[0.12] px-4 py-2 text-secondary-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground"
                  >
                    Save Table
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
