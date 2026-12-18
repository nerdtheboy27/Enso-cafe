import { useEffect, useState } from "react";
import { addMinutes, format, parse } from "date-fns";
import * as seed from "@/data/enso-seed";
import type {
  AuditEvent,
  Bill,
  BillLineItem,
  DiningSession,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  Payment,
  PaymentMethod,
  Reservation,
  RestaurantSettings,
  RestaurantZone,
  Table,
  TableQR,
  TableStatus,
} from "@/types/restaurant";

export function makeId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

const KEYS = {
  SETTINGS: "enso_settings",
  ZONES: "enso_zones",
  TABLES: "enso_tables",
  MENU_CATEGORIES: "enso_menu_categories",
  MENU_ITEMS: "enso_menu_items",
  RESERVATIONS: "enso_reservations",
  SESSIONS: "enso_sessions",
  ORDERS: "enso_orders",
  BILLS: "enso_bills",
  PAYMENTS: "enso_payments",
  QRS: "enso_qrs",
  AUDIT: "enso_audit",
  INITIALIZED: "enso_initialized_v1",
} as const;

export const STORAGE_EVENT = "enso-storage-update";

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

export function computeEndTime(dateStr: string, timeStr: string, durationMinutes: number): string {
  try {
    const start = parse(`${dateStr} ${timeStr}`, "yyyy-MM-dd HH:mm", new Date());
    return format(addMinutes(start, durationMinutes), "HH:mm");
  } catch {
    const total = timeToMinutes(timeStr) + durationMinutes;
    const hh = String(Math.floor(total / 60) % 24).padStart(2, "0");
    const mm = String(total % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }
}

export function isTimeSlotConflict(
  existingStart: string,
  existingEnd: string,
  candidateStart: string,
  durationMinutes: number,
  bufferMinutes: number,
): boolean {
  const eStart = timeToMinutes(existingStart) - bufferMinutes;
  const eEnd = timeToMinutes(existingEnd) + bufferMinutes;
  const cStart = timeToMinutes(candidateStart);
  const cEnd = cStart + durationMinutes;
  return cStart < eEnd && cEnd > eStart;
}

export const storage = {
  init() {
    if (!hasWindow()) return;
    const isInitialized = window.localStorage.getItem(KEYS.INITIALIZED);
    if (!isInitialized) {
      this.resetToSeed();
    }
  },

  resetToSeed() {
    if (!hasWindow()) return;
    window.localStorage.setItem(KEYS.SETTINGS, JSON.stringify(seed.initialSettings));
    window.localStorage.setItem(KEYS.ZONES, JSON.stringify(seed.initialZones));
    window.localStorage.setItem(KEYS.TABLES, JSON.stringify(seed.initialTables));
    window.localStorage.setItem(KEYS.MENU_CATEGORIES, JSON.stringify(seed.initialMenuCategories));
    window.localStorage.setItem(KEYS.MENU_ITEMS, JSON.stringify(seed.initialMenuItems));
    window.localStorage.setItem(KEYS.RESERVATIONS, JSON.stringify(seed.initialReservations));
    window.localStorage.setItem(KEYS.SESSIONS, JSON.stringify(seed.initialSessions));
    window.localStorage.setItem(KEYS.ORDERS, JSON.stringify(seed.initialOrders));
    window.localStorage.setItem(KEYS.BILLS, JSON.stringify(seed.initialBills));
    window.localStorage.setItem(KEYS.PAYMENTS, JSON.stringify(seed.initialPayments));
    window.localStorage.setItem(KEYS.QRS, JSON.stringify(seed.initialQRs));
    window.localStorage.setItem(KEYS.AUDIT, JSON.stringify(seed.initialAudit));
    window.localStorage.setItem(KEYS.INITIALIZED, "true");
    this.notifyUpdate();
  },

  notifyUpdate() {
    if (!hasWindow()) return;
    window.dispatchEvent(new Event(STORAGE_EVENT));
  },

  _get<T>(key: string, defaultValue: T): T {
    if (!hasWindow()) return defaultValue;
    try {
      const item = window.localStorage.getItem(key);
      return item ? (JSON.parse(item) as T) : defaultValue;
    } catch {
      return defaultValue;
    }
  },

  _set<T>(key: string, value: T) {
    if (!hasWindow()) return;
    window.localStorage.setItem(key, JSON.stringify(value));
    this.notifyUpdate();
  },

  getSettings(): RestaurantSettings {
    return this._get(KEYS.SETTINGS, seed.initialSettings);
  },
  getZones(): RestaurantZone[] {
    return this._get(KEYS.ZONES, seed.initialZones);
  },
  getTables(): Table[] {
    return this._get(KEYS.TABLES, seed.initialTables);
  },
  getMenuCategories(): MenuCategory[] {
    return this._get(KEYS.MENU_CATEGORIES, seed.initialMenuCategories);
  },
  getMenuItems(): MenuItem[] {
    return this._get(KEYS.MENU_ITEMS, seed.initialMenuItems);
  },
  getReservations(): Reservation[] {
    return this._get(KEYS.RESERVATIONS, seed.initialReservations);
  },
  getSessions(): DiningSession[] {
    return this._get(KEYS.SESSIONS, seed.initialSessions);
  },
  getOrders(): Order[] {
    return this._get(KEYS.ORDERS, seed.initialOrders);
  },
  getBills(): Bill[] {
    return this._get(KEYS.BILLS, seed.initialBills);
  },
  getPayments(): Payment[] {
    return this._get(KEYS.PAYMENTS, seed.initialPayments);
  },
  getQRs(): TableQR[] {
    return this._get(KEYS.QRS, seed.initialQRs);
  },
  getAudit(): AuditEvent[] {
    return this._get(KEYS.AUDIT, seed.initialAudit);
  },

  updateSettings(settings: RestaurantSettings) {
    this._set(KEYS.SETTINGS, { ...settings, updatedAt: new Date().toISOString() });
  },
  updateZones(zones: RestaurantZone[]) {
    this._set(KEYS.ZONES, zones);
  },
  updateTables(tables: Table[]) {
    this._set(KEYS.TABLES, tables);
  },
  updateMenuCategories(cats: MenuCategory[]) {
    this._set(KEYS.MENU_CATEGORIES, cats);
  },
  updateMenuItems(items: MenuItem[]) {
    this._set(KEYS.MENU_ITEMS, items);
  },
  updateReservations(res: Reservation[]) {
    this._set(KEYS.RESERVATIONS, res);
  },
  updateSessions(sessions: DiningSession[]) {
    this._set(KEYS.SESSIONS, sessions);
  },
  updateOrders(orders: Order[]) {
    this._set(KEYS.ORDERS, orders);
  },
  updateBills(bills: Bill[]) {
    this._set(KEYS.BILLS, bills);
  },
  updatePayments(payments: Payment[]) {
    this._set(KEYS.PAYMENTS, payments);
  },
  updateQRs(qrs: TableQR[]) {
    this._set(KEYS.QRS, qrs);
  },

  logAudit(event: Omit<AuditEvent, "id" | "timestamp">) {
    const events = this.getAudit();
    const next: AuditEvent = {
      ...event,
      id: makeId("aud"),
      timestamp: new Date().toISOString(),
    };
    this._set(KEYS.AUDIT, [next, ...events].slice(0, 80));
  },
};

export function getTableLiveStatus(
  table: Table,
  sessions: DiningSession[],
  reservations: Reservation[],
  todayStr: string = format(new Date(), "yyyy-MM-dd"),
): TableStatus {
  if (table.operationalStatus === "unavailable") return "unavailable";
  const activeSession = sessions.find(
    (s) => s.tableId === table.id && s.status !== "closed" && s.status !== "cancelled",
  );
  if (activeSession) return "occupied";
  const hasActiveRes = reservations.some(
    (r) =>
      r.tableId === table.id &&
      r.date === todayStr &&
      (r.status === "confirmed" || r.status === "pending"),
  );
  if (hasActiveRes) return "reserved";
  return "available";
}

export function startTableSession(params: {
  tableId: string;
  partySize: number;
  guestName?: string;
  reservationId?: string;
}): DiningSession | null {
  storage.init();
  const sessions = storage.getSessions();
  const existing = sessions.find(
    (s) => s.tableId === params.tableId && s.status !== "closed" && s.status !== "cancelled",
  );
  if (existing) return existing;

  const tables = storage.getTables();
  const table = tables.find((t) => t.id === params.tableId);
  const now = new Date().toISOString();

  const newSession: DiningSession = {
    id: makeId("ses"),
    reference: `SES-${Math.floor(100 + Math.random() * 900)}`,
    tableId: params.tableId,
    ...(params.reservationId ? { reservationId: params.reservationId } : {}),
    ...(params.guestName ? { guestName: params.guestName } : {}),
    partySize: params.partySize,
    status: "active",
    startedAt: now,
    statusHistory: [{ status: "active", timestamp: now }],
    createdAt: now,
    updatedAt: now,
  };

  storage.updateSessions([newSession, ...sessions]);

  if (params.reservationId) {
    const reservations = storage.getReservations();
    storage.updateReservations(
      reservations.map((r) =>
        r.id === params.reservationId
          ? {
              ...r,
              status: "arrived",
              updatedAt: now,
              statusHistory: [...r.statusHistory, { status: "arrived", timestamp: now }],
            }
          : r,
      ),
    );
  }

  storage.logAudit({
    action: "session.started",
    entityId: newSession.id,
    entityType: "DiningSession",
    description: `Opened Table ${table?.number ?? "?"} (${params.guestName || "Walk-in"}, ${params.partySize} guests)`,
  });

  return newSession;
}

export function placeTableOrder(params: {
  sessionId: string;
  tableId: string;
  items: { menuItem: MenuItem; quantity: number; notes?: string }[];
}): Order | null {
  if (params.items.length === 0) return null;
  const now = new Date().toISOString();
  const orderItems: OrderItem[] = params.items.map((c) => ({
    id: makeId("oi"),
    menuItemId: c.menuItem.id,
    name: c.menuItem.name,
    price: c.menuItem.price,
    quantity: c.quantity,
    ...(c.notes?.trim() ? { notes: c.notes.trim() } : {}),
    status: "pending",
  }));

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const newOrder: Order = {
    id: makeId("ord"),
    reference: `ORD-${Math.floor(100 + Math.random() * 900)}`,
    sessionId: params.sessionId,
    tableId: params.tableId,
    items: orderItems,
    status: "pending",
    subtotal,
    placedAt: now,
    statusHistory: [{ status: "pending", timestamp: now }],
    createdAt: now,
    updatedAt: now,
  };

  const tables = storage.getTables();
  const table = tables.find((t) => t.id === params.tableId);
  storage.updateOrders([newOrder, ...storage.getOrders()]);
  storage.logAudit({
    action: "order.placed",
    entityId: newOrder.id,
    entityType: "Order",
    description: `Table ${table?.number ?? "?"} placed ${newOrder.reference} (${orderItems.reduce((s, i) => s + i.quantity, 0)} items)`,
  });

  return newOrder;
}

export function advanceOrderStatus(orderId: string, status: OrderStatus, rejectionReason?: string) {
  const now = new Date().toISOString();
  const orders = storage.getOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) return;

  const updated = orders.map((o) => {
    if (o.id !== orderId) return o;
    return {
      ...o,
      status,
      ...(rejectionReason ? { rejectionReason } : {}),
      updatedAt: now,
      ...(status === "accepted" || status === "preparing"
        ? { acceptedAt: o.acceptedAt ?? now }
        : {}),
      ...(status === "ready" ? { preparedAt: now } : {}),
      ...(status === "served" ? { servedAt: now } : {}),
      items: o.items.map((item) => ({ ...item, status })),
      statusHistory: [...o.statusHistory, { status, timestamp: now }],
    };
  });

  storage.updateOrders(updated);
  if (status === "accepted" || status === "served" || status === "cancelled") {
    const action =
      status === "accepted"
        ? "order.accepted"
        : status === "served"
          ? "order.served"
          : "order.cancelled";
    storage.logAudit({
      action,
      entityId: orderId,
      entityType: "Order",
      description: `${target.reference} marked ${status}`,
    });
  }
}

export function syncSessionBill(
  sessionId: string,
  options?: { finalize?: boolean; discountAmount?: number; discountNote?: string },
): Bill | null {
  const sessions = storage.getSessions();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) return null;

  const settings = storage.getSettings();
  const validOrders = storage
    .getOrders()
    .filter((o) => o.sessionId === sessionId && o.status !== "cancelled");

  const billItems: BillLineItem[] = validOrders.flatMap((order) =>
    order.items.map((item) => ({
      orderId: order.id,
      orderItemId: item.id,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      lineTotal: item.price * item.quantity,
    })),
  );

  const subtotal = billItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const existing = storage.getBills().find((b) => b.sessionId === sessionId);
  const discountAmount = options?.discountAmount ?? existing?.discountAmount ?? 0;
  const discountNote = options?.discountNote ?? existing?.discountNote;

  const taxAmount = Math.max(0, subtotal - discountAmount) * (settings.taxRate / 100);
  const serviceChargeAmount =
    Math.max(0, subtotal - discountAmount) * (settings.serviceCharge / 100);
  const totalAmount = Math.max(0, subtotal - discountAmount + taxAmount + serviceChargeAmount);
  const now = new Date().toISOString();

  const nextBill: Bill = {
    id: existing?.id ?? makeId("bil"),
    reference: existing?.reference ?? `BIL-${session.reference.replace("SES-", "")}`,
    sessionId,
    tableId: session.tableId,
    items: billItems,
    subtotal,
    taxRate: settings.taxRate,
    taxAmount,
    serviceChargeRate: settings.serviceCharge,
    serviceChargeAmount,
    discountAmount,
    ...(discountNote ? { discountNote } : {}),
    totalAmount,
    status: options?.finalize ? "finalized" : existing?.status === "paid" ? "paid" : "open",
    ...(existing?.paymentId ? { paymentId: existing.paymentId } : {}),
    ...(options?.finalize
      ? { finalizedAt: now }
      : existing?.finalizedAt
        ? { finalizedAt: existing.finalizedAt }
        : {}),
    ...(existing?.paidAt ? { paidAt: existing.paidAt } : {}),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const bills = storage.getBills();
  storage.updateBills([nextBill, ...bills.filter((b) => b.sessionId !== sessionId)]);

  if (options?.finalize) {
    storage.updateSessions(
      sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              status: "payment-pending",
              billFinalizedAt: now,
              updatedAt: now,
              statusHistory: [...s.statusHistory, { status: "payment-pending", timestamp: now }],
            }
          : s,
      ),
    );
    storage.logAudit({
      action: "bill.finalized",
      entityId: nextBill.id,
      entityType: "Bill",
      description: `Finalized ${nextBill.reference} (${settings.currencySymbol}${nextBill.totalAmount.toFixed(2)})`,
    });
  }

  return nextBill;
}

export function recordSessionPayment(sessionId: string, method: PaymentMethod): Payment | null {
  const bill = syncSessionBill(sessionId, { finalize: false });
  if (!bill) return null;

  const settings = storage.getSettings();
  const tables = storage.getTables();
  const table = tables.find((t) => t.id === bill.tableId);
  const now = new Date().toISOString();

  const payment: Payment = {
    id: makeId("pay"),
    reference: `PAY-${Math.floor(100 + Math.random() * 900)}`,
    billId: bill.id,
    sessionId,
    tableId: bill.tableId,
    amount: bill.totalAmount,
    method,
    status: "success",
    demoReceiptRef: `RCPT-ENSO-${Math.floor(1000 + Math.random() * 9000)}`,
    processedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  storage.updatePayments([payment, ...storage.getPayments()]);
  storage.updateBills(
    storage
      .getBills()
      .map((b) =>
        b.id === bill.id
          ? { ...b, status: "paid", paymentId: payment.id, paidAt: now, updatedAt: now }
          : b,
      ),
  );
  storage.updateSessions(
    storage.getSessions().map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: "paid",
            updatedAt: now,
            statusHistory: [...s.statusHistory, { status: "paid", timestamp: now }],
          }
        : s,
    ),
  );

  storage.logAudit({
    action: "payment.completed",
    entityId: payment.id,
    entityType: "Payment",
    description: `Settled Table ${table?.number ?? "?"} (${settings.currencySymbol}${payment.amount.toFixed(2)}) via ${method.toUpperCase()}`,
  });

  return payment;
}

export function closeDiningSession(sessionId: string) {
  const now = new Date().toISOString();
  const sessions = storage.getSessions();
  const target = sessions.find((s) => s.id === sessionId);
  if (!target) return;

  storage.updateSessions(
    sessions.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: "closed",
            closedAt: now,
            updatedAt: now,
            statusHistory: [...s.statusHistory, { status: "closed", timestamp: now }],
          }
        : s,
    ),
  );

  if (target.reservationId) {
    storage.updateReservations(
      storage.getReservations().map((r) =>
        r.id === target.reservationId
          ? {
              ...r,
              status: "completed",
              updatedAt: now,
              statusHistory: [...r.statusHistory, { status: "completed", timestamp: now }],
            }
          : r,
      ),
    );
  }

  const table = storage.getTables().find((t) => t.id === target.tableId);
  storage.logAudit({
    action: "session.closed",
    entityId: sessionId,
    entityType: "DiningSession",
    description: `Closed Table ${table?.number ?? "?"} (${target.reference})`,
  });
}

export function useRestaurantSync(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    storage.init();
    setTick((t) => t + 1);

    const onUpdate = () => setTick((t) => t + 1);
    window.addEventListener(STORAGE_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(STORAGE_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, []);

  return tick;
}
