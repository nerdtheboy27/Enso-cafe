import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { format } from "date-fns";
import {
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Utensils,
  X,
} from "lucide-react";
import { toast } from "sonner";
import dish1 from "@/assets/dish1.webp";
import { QrCodeSvg } from "@/components/restaurant/QrCodeSvg";
import {
  placeTableOrder,
  recordSessionPayment,
  startTableSession,
  storage,
  syncSessionBill,
  useRestaurantSync,
} from "@/lib/restaurant-storage";
import type { MenuItem, PaymentMethod } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/table/$tableId")({
  head: () => ({
    meta: [{ title: "Table Experience — Enso cafe" }],
  }),
  component: TableSessionPage,
});

interface CartEntry {
  item: MenuItem;
  quantity: number;
  notes: string;
}

function TableSessionPage() {
  const { tableId } = Route.useParams();
  const reduced = useReducedMotion();
  useRestaurantSync();

  const settings = storage.getSettings();
  const tables = storage.getTables();
  const qrs = storage.getQRs();
  const sessions = storage.getSessions();
  const categories = storage
    .getMenuCategories()
    .filter((c) => c.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const menuItems = storage
    .getMenuItems()
    .filter((i) => i.isAvailable)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const table = tables.find((t) => t.id === tableId) ?? null;
  const activeQR = qrs.find((q) => q.tableId === tableId && q.status === "active") ?? null;
  const session =
    sessions.find(
      (s) => s.tableId === tableId && s.status !== "closed" && s.status !== "cancelled",
    ) ?? null;

  const orders = useMemo(
    () =>
      session
        ? storage
            .getOrders()
            .filter((o) => o.sessionId === session.id)
            .sort((a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime())
        : [],
    [session],
  );

  const bill = session ? storage.getBills().find((b) => b.sessionId === session.id) : undefined;
  const payment = bill?.paymentId
    ? storage.getPayments().find((p) => p.id === bill.paymentId)
    : undefined;

  const [view, setView] = useState<"menu" | "cart" | "bill">("menu");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [dietaryFilter, setDietaryFilter] = useState<"all" | "veg" | "vegan">("all");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [partyInput, setPartyInput] = useState<number>(2);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [isProcessing, setIsProcessing] = useState(false);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== "all" && item.categoryId !== selectedCategory) return false;
      if (dietaryFilter === "veg" && item.dietaryType === "non-veg") return false;
      if (dietaryFilter === "vegan" && item.dietaryType !== "vegan") return false;
      return true;
    });
  }, [menuItems, selectedCategory, dietaryFilter]);

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) => (c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { item, quantity: 1, notes: "" }];
    });
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.item.id === itemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  };

  const updateNotes = (itemId: string, notes: string) => {
    setCart((prev) => prev.map((c) => (c.item.id === itemId ? { ...c, notes } : c)));
  };

  const handleSubmitOrder = () => {
    if (!session || !table || cart.length === 0) return;
    const created = placeTableOrder({
      sessionId: session.id,
      tableId: table.id,
      items: cart.map((c) => ({ menuItem: c.item, quantity: c.quantity, notes: c.notes })),
    });
    if (created) {
      toast.success(`Order ${created.reference} sent to kitchen`);
      setCart([]);
      setView("bill");
    }
  };

  const handleCallServer = () => {
    if (!session) return;
    const now = new Date().toISOString();
    storage.updateSessions(
      storage.getSessions().map((s) =>
        s.id === session.id
          ? {
              ...s,
              status: "finish-requested",
              finishRequestedAt: now,
              updatedAt: now,
              statusHistory: [...s.statusHistory, { status: "finish-requested", timestamp: now }],
            }
          : s,
      ),
    );
    toast.success("Server notified", {
      description: "A host is coming to assist with your table.",
    });
  };

  const handleProceedCheckout = () => {
    if (!session) return;
    syncSessionBill(session.id, { finalize: true });
    toast.success("Bill prepared for self-checkout");
  };

  const handleProcessPayment = () => {
    if (!session) return;
    setIsProcessing(true);
    setTimeout(() => {
      const paid = recordSessionPayment(session.id, paymentMethod);
      setIsProcessing(false);
      setShowPaymentModal(false);
      if (paid) {
        toast.success("Payment completed", {
          description: `Receipt ${paid.demoReceiptRef} issued.`,
        });
      }
    }, 1200);
  };

  const handleStartDemoSession = () => {
    if (!table) return;
    const created = startTableSession({
      tableId: table.id,
      partySize: Math.min(table.capacity, partyInput),
      guestName: "QR Table Guest",
    });
    if (created) {
      toast.success(`Table ${table.number} session opened`);
    }
  };

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const cartSubtotal = cart.reduce((sum, c) => sum + c.item.price * c.quantity, 0);

  const validOrders = orders.filter((o) => o.status !== "cancelled");
  const runningSubtotal = validOrders.reduce((sum, o) => sum + o.subtotal, 0);
  const discountAmount = bill?.discountAmount ?? 0;
  const taxableBase = Math.max(0, runningSubtotal - discountAmount);
  const taxAmount = taxableBase * (settings.taxRate / 100);
  const serviceAmount = taxableBase * (settings.serviceCharge / 100);
  const runningTotal = taxableBase + taxAmount + serviceAmount;

  if (!table) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#050506] p-6 text-center text-foreground">
        <div>
          <h1 className="font-display text-3xl">Table Not Found</h1>
          <p className="mt-2 text-xs text-muted-foreground">
            This QR link does not match an active dining table.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground"
          >
            Return to {settings.name}
          </Link>
        </div>
      </div>
    );
  }

  if (!activeQR) {
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center border-x border-white/[0.08] bg-[#08080A] p-8 text-center text-foreground">
        <p className="font-display text-3xl text-primary">{settings.name}</p>
        <h1 className="mt-3 font-display text-2xl">QR Code Inactive</h1>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          The QR code for Table {table.number} was revoked or needs setup in Admin QR Codes.
        </p>
        <Link
          to="/admin/qr-codes"
          className="mt-6 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground"
        >
          Manage QR Codes
        </Link>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center border-x border-white/[0.08] bg-[#08080A] p-8 text-center text-foreground">
        <p className="font-display text-4xl text-primary">{settings.name}</p>
        <div className="my-7 grid size-24 place-items-center rounded-full border border-white/[0.12] bg-[#141416]">
          <span className="font-display text-4xl text-foreground">T{table.number}</span>
        </div>
        <h1 className="font-display text-3xl">Welcome to Table {table.number}</h1>
        <p className="mt-2 max-w-xs text-xs leading-5 text-muted-foreground">
          Your dining session has not been opened by the host yet. Start a demo session below to
          explore QR ordering.
        </p>

        <div className="mt-6 flex items-center gap-3 rounded-full border border-white/[0.1] bg-[#141416] px-4 py-2 text-xs">
          <span className="text-muted-foreground">Party Size</span>
          <button
            type="button"
            onClick={() => setPartyInput((p) => Math.max(1, p - 1))}
            className="rounded-full p-1 hover:bg-white/10"
          >
            <Minus size={13} />
          </button>
          <span className="w-5 font-semibold tabular-nums">{partyInput}</span>
          <button
            type="button"
            onClick={() => setPartyInput((p) => Math.min(table.capacity, p + 1))}
            className="rounded-full p-1 hover:bg-white/10"
          >
            <Plus size={13} />
          </button>
        </div>

        <div className="mt-6 flex w-full max-w-xs flex-col gap-3">
          <button
            type="button"
            onClick={handleStartDemoSession}
            className="w-full rounded-full bg-primary py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.97]"
          >
            Start Table Session
          </button>
          <button
            type="button"
            onClick={() => toast.info("Checked table status")}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.12] py-3 text-xs font-medium text-secondary-foreground hover:bg-white/[0.04]"
          >
            <RefreshCw size={13} /> Refresh Status
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden border-x border-white/[0.08] bg-[#08080A] text-foreground">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0B0B0D]/95 px-4 backdrop-blur-md">
        {view !== "menu" ? (
          <button
            type="button"
            onClick={() => setView("menu")}
            className="-ml-1 inline-flex items-center gap-1.5 rounded-lg p-1.5 text-xs font-medium text-secondary-foreground hover:text-foreground"
          >
            <ChevronLeft size={18} />
            Menu
          </button>
        ) : (
          <div>
            <p className="font-display text-2xl leading-none text-foreground">{settings.name}</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {session.reference}
            </p>
          </div>
        )}

        <div className="flex items-center gap-2">
          {session.status === "active" && (
            <button
              type="button"
              onClick={handleCallServer}
              title="Request server / bill"
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#141416] px-2.5 py-1.5 text-[11px] text-secondary-foreground hover:border-primary/50 hover:text-primary active:scale-[0.97]"
            >
              <Bell size={12} />
              Assist
            </button>
          )}
          <span className="rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
            T{table.number}
          </span>
        </div>
      </header>

      {/* Main Scroll Area */}
      <main className="flex-1 overflow-y-auto px-4 pb-24 pt-4 scrollbar-hide">
        {view === "menu" && (
          <div className="space-y-5">
            {/* Category Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  selectedCategory === "all"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-white/[0.1] bg-[#141416] text-secondary-foreground",
                )}
              >
                All Courses
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                    selectedCategory === cat.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-white/[0.1] bg-[#141416] text-secondary-foreground",
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Dietary Filter */}
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-muted-foreground">Filter:</span>
              {(["all", "veg", "vegan"] as const).map((df) => (
                <button
                  key={df}
                  type="button"
                  onClick={() => setDietaryFilter(df)}
                  className={cn(
                    "rounded-md px-2.5 py-1 capitalize transition-colors",
                    dietaryFilter === df
                      ? "bg-white/[0.1] font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {df === "all" ? "All" : df}
                </button>
              ))}
            </div>

            {/* Dish List */}
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const inCart = cart.find((c) => c.item.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="flex gap-3.5 rounded-2xl border border-white/[0.08] bg-[#121214] p-3"
                  >
                    <img
                      src={item.image || dish1}
                      alt={item.name}
                      className="size-20 shrink-0 rounded-xl bg-[#1A1A1D] object-cover"
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "size-1.5 shrink-0 rounded-full",
                                item.dietaryType === "non-veg" ? "bg-rose-400" : "bg-emerald-400",
                              )}
                            />
                            <h3 className="truncate text-sm font-semibold text-foreground">
                              {item.name}
                            </h3>
                          </div>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-primary">
                            {settings.currencySymbol}
                            {item.price}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-2.5 flex justify-end">
                        {session.status === "paid" ? (
                          <span className="text-[11px] text-muted-foreground">Bill Settled</span>
                        ) : inCart ? (
                          <div className="flex items-center gap-2.5 rounded-full border border-primary/50 bg-primary/15 px-2.5 py-1">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, -1)}
                              className="text-primary active:scale-90"
                              aria-label="Decrease quantity"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="min-w-4 text-center text-xs font-bold tabular-nums text-foreground">
                              {inCart.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, 1)}
                              className="text-primary active:scale-90"
                              aria-label="Increase quantity"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            className="rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground transition-colors hover:border-primary hover:text-primary active:scale-[0.96]"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === "cart" && (
          <div className="space-y-5">
            <h2 className="font-display text-3xl text-foreground">Your Selection</h2>
            {cart.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#121214] py-14 text-center">
                <ShoppingBag size={36} className="mx-auto mb-3 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">Your cart is empty.</p>
                <button
                  type="button"
                  onClick={() => setView("menu")}
                  className="mt-5 rounded-full border border-primary/50 px-5 py-2 text-xs font-semibold text-primary"
                >
                  Browse Menu
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map((c) => (
                    <div
                      key={c.item.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#121214] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{c.item.name}</p>
                          <p className="text-xs tabular-nums text-primary">
                            {settings.currencySymbol}
                            {c.item.price} each
                          </p>
                        </div>
                        <p className="text-sm font-semibold tabular-nums text-foreground">
                          {settings.currencySymbol}
                          {(c.item.price * c.quantity).toFixed(2)}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <input
                          type="text"
                          placeholder="Kitchen note (e.g. no nuts, extra warm)"
                          value={c.notes}
                          onChange={(e) => updateNotes(c.item.id, e.target.value)}
                          className="h-9 flex-1 rounded-lg border border-white/[0.08] bg-[#0B0B0D] px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                        />
                        <div className="flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0B0B0D] px-2 py-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(c.item.id, -1)}
                            className="p-1 text-secondary-foreground hover:text-foreground"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="w-4 text-center text-xs font-semibold tabular-nums">
                            {c.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(c.item.id, 1)}
                            className="p-1 text-secondary-foreground hover:text-foreground"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#121214] p-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Order Subtotal</span>
                    <span className="font-semibold tabular-nums text-primary">
                      {settings.currencySymbol}
                      {cartSubtotal.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Tax ({settings.taxRate}%) and service ({settings.serviceCharge}%) calculated on
                    final table bill.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSubmitOrder}
                  className="w-full rounded-full bg-primary py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98]"
                >
                  Send Order to Kitchen
                </button>
              </>
            )}
          </div>
        )}

        {view === "bill" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl text-foreground">Orders &amp; Bill</h2>
              <span className="rounded-full border border-white/[0.1] bg-[#141416] px-3 py-1 text-[11px] capitalize text-secondary-foreground">
                {session.status.replace("-", " ")}
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#121214] py-14 text-center">
                <Utensils size={32} className="mx-auto mb-3 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  No orders placed yet for this table.
                </p>
                <button
                  type="button"
                  onClick={() => setView("menu")}
                  className="mt-5 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Explore Menu
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-white/[0.08] bg-[#121214]">
                  <div className="border-b border-white/[0.08] px-4 py-3">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Live Kitchen Tracker
                    </h3>
                  </div>
                  <div className="divide-y divide-white/[0.06] px-4">
                    {orders.map((order) => (
                      <div key={order.id} className="py-3.5">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-medium tabular-nums text-muted-foreground">
                            {order.reference} · {format(new Date(order.placedAt), "HH:mm")}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                              order.status === "pending" &&
                                "border-amber-500/30 bg-amber-500/10 text-amber-400",
                              order.status === "accepted" &&
                                "border-sky-500/30 bg-sky-500/10 text-sky-400",
                              order.status === "preparing" &&
                                "border-primary/40 bg-primary/15 text-primary",
                              order.status === "ready" &&
                                "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
                              order.status === "served" &&
                                "border-white/10 bg-white/[0.04] text-secondary-foreground",
                              order.status === "cancelled" &&
                                "border-rose-500/30 bg-rose-500/10 text-rose-400",
                            )}
                          >
                            {order.status}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {order.items.map((item) => (
                            <div key={item.id} className="flex justify-between text-xs">
                              <div>
                                <span className="mr-2 tabular-nums text-muted-foreground">
                                  {item.quantity}×
                                </span>
                                <span
                                  className={cn(
                                    order.status === "cancelled" &&
                                      "line-through text-muted-foreground",
                                  )}
                                >
                                  {item.name}
                                </span>
                                {item.notes && (
                                  <p className="ml-5 text-[11px] italic text-primary/80">
                                    {item.notes}
                                  </p>
                                )}
                              </div>
                              <span className="tabular-nums text-secondary-foreground">
                                {settings.currencySymbol}
                                {(item.price * item.quantity).toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Running Summary */}
                <div className="rounded-2xl border border-primary/35 bg-[#141210] p-4 text-xs">
                  <div className="space-y-2">
                    <div className="flex justify-between text-secondary-foreground">
                      <span>Subtotal</span>
                      <span className="tabular-nums">
                        {settings.currencySymbol}
                        {runningSubtotal.toFixed(2)}
                      </span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-400">
                        <span>Discount {bill?.discountNote ? `(${bill.discountNote})` : ""}</span>
                        <span className="tabular-nums">
                          -{settings.currencySymbol}
                          {discountAmount.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-secondary-foreground">
                      <span>Tax ({settings.taxRate}%)</span>
                      <span className="tabular-nums">
                        {settings.currencySymbol}
                        {taxAmount.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-secondary-foreground">
                      <span>Service Charge ({settings.serviceCharge}%)</span>
                      <span className="tabular-nums">
                        {settings.currencySymbol}
                        {serviceAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-baseline justify-between border-t border-white/[0.1] pt-3.5">
                    <span className="font-display text-2xl text-foreground">Total</span>
                    <span className="text-2xl font-bold tabular-nums text-primary">
                      {settings.currencySymbol}
                      {runningTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                {(session.status === "active" || session.status === "finish-requested") && (
                  <button
                    type="button"
                    onClick={handleProceedCheckout}
                    className="w-full rounded-full bg-primary py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98]"
                  >
                    Proceed to Checkout
                  </button>
                )}

                {session.status === "payment-pending" && (
                  <div className="space-y-3">
                    <p className="text-center text-xs text-secondary-foreground">
                      Select a payment method to settle your table bill
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod("card");
                          setShowPaymentModal(true);
                        }}
                        className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.1] bg-[#141416] py-5 text-xs font-semibold text-foreground transition-colors hover:border-primary active:scale-[0.97]"
                      >
                        <CreditCard size={24} className="text-primary" />
                        Card Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod("upi");
                          setShowPaymentModal(true);
                        }}
                        className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.1] bg-[#141416] py-5 text-xs font-semibold text-foreground transition-colors hover:border-primary active:scale-[0.97]"
                      >
                        <span className="font-display text-2xl leading-none text-primary">UPI</span>
                        Instant QR Pay
                      </button>
                    </div>
                  </div>
                )}

                {session.status === "paid" && (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-6 text-center">
                    <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-emerald-500/20 text-emerald-400">
                      <Check size={24} />
                    </div>
                    <h3 className="font-display text-2xl text-foreground">Payment Complete</h3>
                    <p className="mt-1 text-xs text-secondary-foreground">
                      Thank you for dining with us at {settings.name}.
                    </p>
                    {payment && (
                      <p className="mt-3 text-[11px] font-medium tabular-nums text-emerald-400">
                        Receipt: {payment.demoReceiptRef} · {payment.method.toUpperCase()}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav
        aria-label="Table navigation"
        className="grid h-16 shrink-0 grid-cols-3 border-t border-white/[0.08] bg-[#0B0B0D]"
      >
        {(
          [
            { id: "menu", label: "Menu", icon: BookOpen },
            { id: "cart", label: "Cart", icon: ShoppingBag, badge: cartCount },
            {
              id: "bill",
              label: "Bill",
              icon: Receipt,
              dot: session.status === "payment-pending",
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="qr-nav-pill"
                  transition={
                    reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }
                  }
                  className="absolute top-0 h-0.5 w-12 rounded-full bg-primary"
                />
              )}
              <div className="relative">
                <Icon size={18} />
                {"badge" in tab && tab.badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 grid size-4 place-items-center rounded-full bg-primary text-[10px] font-bold tabular-nums text-primary-foreground">
                    {tab.badge}
                  </span>
                )}
                {"dot" in tab && tab.dot && (
                  <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-primary" />
                )}
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em]">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { scale: 0.95, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { scale: 0.96, opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="w-full max-w-sm rounded-2xl border border-white/[0.12] bg-[#121214] p-6 text-foreground shadow-2xl"
            >
              {isProcessing ? (
                <div className="py-10 text-center">
                  <div className="mx-auto mb-5 size-12 animate-spin rounded-full border-2 border-white/10 border-t-primary" />
                  <h3 className="font-display text-2xl">Authorizing Payment</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Confirming settlement for Table {table.number}...
                  </p>
                </div>
              ) : (
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <h3 className="font-display text-2xl">
                      {paymentMethod === "card" ? "Card Checkout" : "UPI QR Payment"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPaymentModal(false)}
                      className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="mb-5 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B0B0D] p-4">
                    <span className="text-xs text-muted-foreground">Amount Due</span>
                    <span className="text-2xl font-bold tabular-nums text-primary">
                      {settings.currencySymbol}
                      {runningTotal.toFixed(2)}
                    </span>
                  </div>

                  {paymentMethod === "card" ? (
                    <div className="space-y-3 text-xs">
                      <div className="rounded-lg border border-white/[0.08] bg-[#0B0B0D] p-3 font-mono text-secondary-foreground">
                        •••• •••• •••• 4242
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-lg border border-white/[0.08] bg-[#0B0B0D] p-3 font-mono text-secondary-foreground">
                          12/28
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#0B0B0D] p-3 font-mono text-secondary-foreground">
                          •••
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center py-2">
                      <div className="overflow-hidden rounded-xl border border-white/15 bg-[#F3EFE6] p-2.5">
                        <QrCodeSvg
                          value={`upi://pay?pa=ensocafe@upi&pn=EnsoCafe&am=${runningTotal.toFixed(2)}`}
                          size={148}
                        />
                      </div>
                      <p className="mt-3 text-xs text-muted-foreground">
                        Scan with any UPI app or tap below to simulate payment
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleProcessPayment}
                    className="mt-6 w-full rounded-full bg-primary py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98]"
                  >
                    Pay {settings.currencySymbol}
                    {runningTotal.toFixed(2)}
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
