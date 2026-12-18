import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertCircle, CheckCircle2, CreditCard, Eye, Plus, Printer, X } from "lucide-react";
import { toast } from "sonner";
import {
  closeDiningSession,
  recordSessionPayment,
  startTableSession,
  storage,
  syncSessionBill,
  useRestaurantSync,
} from "@/lib/restaurant-storage";
import type { DiningSession, PaymentMethod } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/billing")({
  component: BillingPage,
});

function BillingPage() {
  const reduced = useReducedMotion();
  useRestaurantSync();

  const sessions = [...storage.getSessions()].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );
  const bills = storage.getBills();
  const tables = storage.getTables();
  const orders = storage.getOrders();
  const settings = storage.getSettings();

  const [tab, setTab] = useState<"active" | "closed">("active");
  const [inspectSessionId, setInspectSessionId] = useState<string | null>(null);
  const [paySessionId, setPaySessionId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("card");
  const [discountInput, setDiscountInput] = useState("0");
  const [discountNote, setDiscountNote] = useState("");

  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [newTableId, setNewTableId] = useState("");
  const [newGuestName, setNewGuestName] = useState("");
  const [newPartySize, setNewPartySize] = useState(2);

  const displayedSessions = useMemo(
    () =>
      sessions.filter((s) =>
        tab === "active"
          ? s.status !== "closed" && s.status !== "cancelled"
          : s.status === "closed" || s.status === "cancelled",
      ),
    [sessions, tab],
  );

  const availableTablesForWalkIn = useMemo(() => {
    const busyIds = new Set(
      sessions
        .filter((s) => s.status !== "closed" && s.status !== "cancelled")
        .map((s) => s.tableId),
    );
    return tables.filter((t) => t.operationalStatus === "available" && !busyIds.has(t.id));
  }, [sessions, tables]);

  const getSessionSummary = (session: DiningSession) => {
    const table = tables.find((t) => t.id === session.tableId);
    const bill = bills.find((b) => b.sessionId === session.id);
    const sessionOrders = orders.filter((o) => o.sessionId === session.id);
    const hasPendingOrders = sessionOrders.some((o) =>
      ["pending", "accepted", "preparing", "ready"].includes(o.status),
    );

    const subtotal = sessionOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + o.subtotal, 0);
    const discount = bill?.discountAmount ?? 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * (settings.taxRate / 100);
    const service = taxable * (settings.serviceCharge / 100);
    const total = bill ? bill.totalAmount : taxable + tax + service;

    return { table, bill, sessionOrders, hasPendingOrders, subtotal, tax, service, total };
  };

  const openInspect = (session: DiningSession) => {
    const bill = bills.find((b) => b.sessionId === session.id);
    setDiscountInput(String(bill?.discountAmount ?? 0));
    setDiscountNote(bill?.discountNote ?? "");
    setInspectSessionId(session.id);
  };

  const handleApplyDiscount = (sessionId: string) => {
    const amount = Math.max(0, parseFloat(discountInput) || 0);
    syncSessionBill(sessionId, {
      finalize: false,
      discountAmount: amount,
      discountNote: discountNote.trim() || "Comp / Adjustment",
    });
    toast.success("Bill updated with adjustment");
  };

  const handleFinalize = (session: DiningSession) => {
    const { hasPendingOrders, sessionOrders } = getSessionSummary(session);
    if (hasPendingOrders) {
      toast.error("Unserved orders remaining", {
        description: "Serve or cancel active kitchen tickets before finalizing the bill.",
      });
      return;
    }
    if (sessionOrders.filter((o) => o.status !== "cancelled").length === 0) {
      toast.error("No orders on this session yet");
      return;
    }
    const bill = syncSessionBill(session.id, { finalize: true });
    if (bill) {
      toast.success(`Bill ${bill.reference} finalized`);
    }
  };

  const handleMarkPaid = () => {
    if (!paySessionId) return;
    const payment = recordSessionPayment(paySessionId, payMethod);
    setPaySessionId(null);
    if (payment) {
      toast.success(`Payment settled (${payment.demoReceiptRef})`);
    }
  };

  const handleCloseTable = (sessionId: string) => {
    closeDiningSession(sessionId);
    toast.success("Table closed and ready for next seating");
  };

  const handleCreateWalkIn = () => {
    const targetId = newTableId || availableTablesForWalkIn[0]?.id;
    if (!targetId) {
      toast.error("No free tables available");
      return;
    }
    const ses = startTableSession({
      tableId: targetId,
      partySize: newPartySize,
      guestName: newGuestName.trim() || "Walk-in Guest",
    });
    if (ses) {
      toast.success(`Session ${ses.reference} started`);
      setIsNewSessionOpen(false);
      setNewGuestName("");
    }
  };

  const inspectedSession = sessions.find((s) => s.id === inspectSessionId) ?? null;
  const inspectedDetails = inspectedSession ? getSessionSummary(inspectedSession) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex rounded-lg border border-white/[0.08] bg-[#0D0D0F] p-1 text-xs">
          {(["active", "closed"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "rounded-md px-4 py-1.5 font-medium capitalize transition-colors",
                tab === t
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "active" ? "Active Tables" : "Closed History"}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setNewTableId(availableTablesForWalkIn[0]?.id ?? "");
            setIsNewSessionOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
        >
          <Plus size={15} /> Open Walk-in Session
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0D0F]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#111113] text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <th className="px-5 py-3.5">Table &amp; Session</th>
                <th className="px-5 py-3.5">Guest</th>
                <th className="px-5 py-3.5">Elapsed</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Total</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {displayedSessions.map((session) => {
                const { table, hasPendingOrders, total } = getSessionSummary(session);
                const endMs = session.closedAt ? new Date(session.closedAt).getTime() : Date.now();
                const diffMins = Math.max(
                  0,
                  Math.floor((endMs - new Date(session.startedAt).getTime()) / 60000),
                );
                const hours = Math.floor(diffMins / 60);
                const mins = diffMins % 60;
                const elapsedStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

                return (
                  <tr key={session.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <div className="font-display text-xl text-foreground">
                        Table {table?.number ?? "?"}
                      </div>
                      <div className="text-[11px] tabular-nums text-muted-foreground">
                        {session.reference} · {session.partySize} pax
                      </div>
                    </td>
                    <td className="px-5 py-4 text-secondary-foreground">
                      {session.guestName || "Walk-in Guest"}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-muted-foreground">{elapsedStr}</td>
                    <td className="px-5 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                          session.status === "active" &&
                            "border-sky-500/30 bg-sky-500/10 text-sky-400",
                          session.status === "finish-requested" &&
                            "border-amber-500/30 bg-amber-500/10 text-amber-400",
                          session.status === "payment-pending" &&
                            "border-primary/40 bg-primary/15 text-primary",
                          session.status === "paid" &&
                            "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
                          session.status === "closed" &&
                            "border-white/10 bg-white/[0.04] text-muted-foreground",
                        )}
                      >
                        {session.status === "finish-requested" && <AlertCircle size={10} />}
                        {session.status.replace("-", " ")}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-semibold tabular-nums text-primary">
                      {settings.currencySymbol}
                      {total.toFixed(2)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openInspect(session)}
                          title="Inspect itemized bill"
                          className="rounded-lg border border-white/[0.1] bg-[#141416] p-2 text-secondary-foreground hover:border-white/25 hover:text-foreground"
                        >
                          <Eye size={14} />
                        </button>

                        <Link
                          to="/table/$tableId"
                          params={{ tableId: session.tableId }}
                          className="rounded-lg border border-white/[0.1] bg-[#141416] px-2.5 py-1.5 text-[11px] text-secondary-foreground hover:border-primary/40 hover:text-primary"
                        >
                          QR
                        </Link>

                        {(session.status === "active" || session.status === "finish-requested") && (
                          <button
                            type="button"
                            onClick={() => handleFinalize(session)}
                            disabled={hasPendingOrders}
                            className={cn(
                              "rounded-lg px-3.5 py-1.5 text-[11px] font-semibold transition-colors",
                              hasPendingOrders
                                ? "cursor-not-allowed bg-white/[0.05] text-muted-foreground"
                                : "bg-primary text-primary-foreground hover:brightness-110",
                            )}
                          >
                            Finalize Bill
                          </button>
                        )}

                        {session.status === "payment-pending" && (
                          <button
                            type="button"
                            onClick={() => setPaySessionId(session.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/15 px-3.5 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            <CreditCard size={13} /> Record Payment
                          </button>
                        )}

                        {session.status === "paid" && (
                          <button
                            type="button"
                            onClick={() => handleCloseTable(session.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/25"
                          >
                            <CheckCircle2 size={13} /> Close Table
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {displayedSessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                    No {tab} dining sessions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Bill Modal */}
      <AnimatePresence>
        {inspectedSession && inspectedDetails && (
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
              <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <h3 className="font-display text-2xl text-foreground">
                    Table {inspectedDetails.table?.number} Folio
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {inspectedSession.reference} · {inspectedSession.guestName || "Walk-in"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectSessionId(null)}
                  className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs scrollbar-hide">
                {inspectedDetails.sessionOrders
                  .filter((o) => o.status !== "cancelled")
                  .flatMap((o) => o.items)
                  .map((item) => (
                    <div key={item.id} className="flex justify-between py-1">
                      <span className="text-secondary-foreground">
                        <span className="mr-2 tabular-nums text-muted-foreground">
                          {item.quantity}×
                        </span>
                        {item.name}
                      </span>
                      <span className="tabular-nums text-foreground">
                        {settings.currencySymbol}
                        {(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                {inspectedDetails.sessionOrders.length === 0 && (
                  <p className="py-6 text-center text-muted-foreground">No items ordered yet.</p>
                )}
              </div>

              {inspectedSession.status !== "paid" && inspectedSession.status !== "closed" && (
                <div className="mt-4 flex items-end gap-2 border-t border-white/[0.08] pt-4 text-xs">
                  <label className="grid flex-1 gap-1 text-muted-foreground">
                    Discount ({settings.currencySymbol})
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      className="h-9 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <label className="grid flex-1 gap-1 text-muted-foreground">
                    Reason
                    <input
                      type="text"
                      placeholder="VIP comp"
                      value={discountNote}
                      onChange={(e) => setDiscountNote(e.target.value)}
                      className="h-9 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleApplyDiscount(inspectedSession.id)}
                    className="h-9 rounded-lg border border-primary/40 bg-primary/15 px-3 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    Apply
                  </button>
                </div>
              )}

              <div className="mt-4 space-y-1.5 border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {settings.currencySymbol}
                    {inspectedDetails.subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax ({settings.taxRate}%)</span>
                  <span className="tabular-nums">
                    {settings.currencySymbol}
                    {inspectedDetails.tax.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Service ({settings.serviceCharge}%)</span>
                  <span className="tabular-nums">
                    {settings.currencySymbol}
                    {inspectedDetails.service.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-semibold text-foreground">
                  <span>Total</span>
                  <span className="tabular-nums text-primary">
                    {settings.currencySymbol}
                    {inspectedDetails.total.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-secondary-foreground hover:text-foreground"
                >
                  <Printer size={14} /> Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setInspectSessionId(null)}
                  className="rounded-lg bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Record Payment Modal */}
      <AnimatePresence>
        {paySessionId && (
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
              className="w-full max-w-sm rounded-2xl border border-white/[0.12] bg-[#111113] p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-2xl text-foreground">Record Payment</h3>
                <button
                  type="button"
                  onClick={() => setPaySessionId(null)}
                  className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <p className="mb-4 text-xs text-muted-foreground">
                Select how the guest settled the bill at the table or register:
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {(["card", "upi", "cash"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={cn(
                      "rounded-lg border py-3 font-semibold uppercase transition-colors",
                      payMethod === m
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-white/[0.1] bg-[#18181B] text-secondary-foreground",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleMarkPaid}
                className="mt-5 w-full rounded-lg bg-primary py-3 text-xs font-semibold text-primary-foreground hover:brightness-110"
              >
                Confirm Payment Received
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Open Walk-in Session Modal */}
      <AnimatePresence>
        {isNewSessionOpen && (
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
              className="w-full max-w-sm rounded-2xl border border-white/[0.12] bg-[#111113] p-6 shadow-2xl text-xs"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-2xl text-foreground">Seat Walk-in Party</h3>
                <button
                  type="button"
                  onClick={() => setIsNewSessionOpen(false)}
                  className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-4">
                <label className="grid gap-1.5 text-secondary-foreground">
                  Available Table
                  <select
                    value={newTableId}
                    onChange={(e) => setNewTableId(e.target.value)}
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  >
                    {availableTablesForWalkIn.map((t) => (
                      <option key={t.id} value={t.id}>
                        Table {t.number} ({t.capacity} seats · {t.seatingType})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-secondary-foreground">
                  Guest Name (Optional)
                  <input
                    value={newGuestName}
                    onChange={(e) => setNewGuestName(e.target.value)}
                    placeholder="Walk-in Guest"
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  />
                </label>
                <label className="grid gap-1.5 text-secondary-foreground">
                  Party Size
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newPartySize}
                    onChange={(e) => setNewPartySize(Number(e.target.value) || 2)}
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleCreateWalkIn}
                  disabled={availableTablesForWalkIn.length === 0}
                  className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-40"
                >
                  Open Table Session
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
