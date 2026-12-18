import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, ExternalLink, Printer, RefreshCw, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { QrCodeSvg } from "@/components/restaurant/QrCodeSvg";
import { downloadSvgElement } from "@/lib/qrcode";
import { makeId, storage, useRestaurantSync } from "@/lib/restaurant-storage";
import type { TableQR } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/qr-codes")({
  component: QrCodesPage,
});

function QrCodesPage() {
  useRestaurantSync();

  const tables = [...storage.getTables()].sort(
    (a, b) => parseInt(a.number, 10) - parseInt(b.number, 10),
  );
  const qrs = storage.getQRs();
  const settings = storage.getSettings();
  const [printTableId, setPrintTableId] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://ensocafe.com";

  const regenerateQR = (tableId: string, tableNumber: string) => {
    const now = new Date().toISOString();
    const newQR: TableQR = {
      id: makeId(`qr-${tableId}`),
      tableId,
      tableNumber,
      url: `/table/${tableId}`,
      status: "active",
      generatedAt: now,
      updatedAt: now,
    };
    const updated = qrs.map((q) =>
      q.tableId === tableId ? { ...q, status: "inactive" as const, revokedAt: now } : q,
    );
    storage.updateQRs([...updated, newQR]);
    toast.success(`Regenerated QR for Table ${tableNumber}`);
  };

  const revokeQR = (tableId: string, tableNumber: string) => {
    const now = new Date().toISOString();
    storage.updateQRs(
      qrs.map((q) =>
        q.tableId === tableId && q.status === "active"
          ? { ...q, status: "inactive", revokedAt: now, updatedAt: now }
          : q,
      ),
    );
    toast.info(`Revoked QR for Table ${tableNumber}`);
  };

  const handleDownload = (tableId: string, tableNumber: string) => {
    const el = document.getElementById(`qr-svg-${tableId}`) as SVGSVGElement | null;
    downloadSvgElement(el, `enso-cafe-table-${tableNumber}-qr.svg`);
    toast.success(`Downloaded Table ${tableNumber} QR SVG`);
  };

  const handlePrintCard = (tableId: string) => {
    setPrintTableId(tableId);
    setTimeout(() => {
      window.print();
      setPrintTableId(null);
    }, 100);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          Table-specific scannable QR codes linking directly to the mobile ordering experience
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tables.map((table) => {
          const activeQR = qrs.find((q) => q.tableId === table.id && q.status === "active");
          const fullUrl = `${origin}/table/${table.id}`;
          const isPrintTarget = printTableId && printTableId !== table.id;

          return (
            <div
              key={table.id}
              className={cn(
                "flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0D0F]",
                isPrintTarget && "no-print",
              )}
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#111113] px-4 py-3">
                <span className="font-display text-xl text-foreground">Table {table.number}</span>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                    activeQR
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-400",
                  )}
                >
                  {activeQR ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="flex flex-1 flex-col items-center justify-center p-6">
                {activeQR ? (
                  <div className="group relative overflow-hidden rounded-xl border border-white/[0.15] bg-[#F3EFE6] p-3">
                    <QrCodeSvg id={`qr-svg-${table.id}`} value={fullUrl} size={148} />
                    <div className="no-print absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleDownload(table.id, table.number)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                      >
                        <Download size={13} /> Download SVG
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintCard(table.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#141416] px-3 py-1.5 text-xs font-medium text-foreground"
                      >
                        <Printer size={13} /> Print Card
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid size-[174px] place-items-center rounded-xl border border-dashed border-white/[0.15] text-xs text-muted-foreground">
                    QR Revoked
                  </div>
                )}

                <p className="mt-4 font-display text-xl text-foreground">{settings.name}</p>
                <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  Scan to Order · T{table.number}
                </p>
              </div>

              <div className="no-print flex items-center justify-between border-t border-white/[0.08] bg-[#111113] px-4 py-3 text-xs">
                {activeQR ? (
                  <Link
                    to="/table/$tableId"
                    params={{ tableId: table.id }}
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    <ExternalLink size={13} /> Demo Scan
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Disabled</span>
                )}

                <div className="flex items-center gap-2">
                  {activeQR && (
                    <button
                      type="button"
                      onClick={() => revokeQR(table.id, table.number)}
                      title="Revoke QR"
                      className="rounded p-1 text-muted-foreground hover:text-rose-400"
                    >
                      <ShieldOff size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => regenerateQR(table.id, table.number)}
                    className="inline-flex items-center gap-1 text-secondary-foreground hover:text-foreground"
                  >
                    <RefreshCw size={13} /> {activeQR ? "Rotate" : "Activate"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
