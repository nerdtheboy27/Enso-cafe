import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { RestaurantZone, Table, TableStatus } from "@/types/restaurant";
import { cn } from "@/lib/utils";

interface FloorPlanViewerProps {
  tables: Table[];
  zones: RestaurantZone[];
  selectedTableId?: string | undefined;
  onTableSelect?: (table: Table) => void;
  interactive?: boolean;
  unavailableTableIds?: string[];
  tableStatuses?: Record<string, TableStatus>;
  isDraggable?: boolean;
  onTableMove?: (tableId: string, position: { x: number; y: number }) => void;
  zoom?: number;
}

const CANVAS_W = 1200;
const CANVAS_H = 600;

export function FloorPlanViewer({
  tables,
  zones,
  selectedTableId,
  onTableSelect,
  interactive = false,
  unavailableTableIds = [],
  tableStatuses = {},
  isDraggable = false,
  onTableMove,
  zoom,
}: FloorPlanViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScale, setAutoScale] = useState(0.75);
  const reduced = useReducedMotion();
  const [dragState, setDragState] = useState<{
    tableId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      if (w > 0) {
        setAutoScale(Math.min(1, Math.max(0.42, (w - 16) / CANVAS_W)));
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const effectiveScale = zoom ?? autoScale;

  useEffect(() => {
    if (!dragState || !onTableMove) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = (e.clientX - dragState.startClientX) / effectiveScale;
      const dy = (e.clientY - dragState.startClientY) / effectiveScale;
      const snap = 12;
      const nextX = Math.max(
        16,
        Math.min(CANVAS_W - dragState.width - 16, Math.round((dragState.origX + dx) / snap) * snap),
      );
      const nextY = Math.max(
        16,
        Math.min(
          CANVAS_H - dragState.height - 16,
          Math.round((dragState.origY + dy) / snap) * snap,
        ),
      );
      onTableMove(dragState.tableId, { x: nextX, y: nextY });
    };

    const handlePointerUp = () => setDragState(null);

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [dragState, effectiveScale, onTableMove]);

  const getVisualState = (table: Table): TableStatus | "selected" => {
    if (selectedTableId === table.id) return "selected";
    if (unavailableTableIds.includes(table.id) || table.operationalStatus === "unavailable") {
      return "unavailable";
    }
    return tableStatuses[table.id] ?? "available";
  };

  const stateClasses: Record<TableStatus | "selected", string> = {
    available:
      "bg-[#141416] border-white/20 text-foreground hover:border-primary/80 hover:bg-[#1B1814]",
    reserved: "bg-sky-950/50 border-sky-400/50 text-sky-100 hover:border-sky-300",
    occupied:
      "bg-primary/20 border-primary/70 text-foreground shadow-[0_0_24px_rgba(230,134,44,0.16)]",
    unavailable: "bg-white/[0.03] border-white/[0.07] text-muted-foreground/50 cursor-not-allowed",
    selected:
      "bg-primary text-primary-foreground border-[#FFF1DC] shadow-[0_0_28px_rgba(230,134,44,0.45)]",
  };

  const dotClasses: Record<TableStatus | "selected", string> = {
    available: "bg-emerald-400",
    reserved: "bg-sky-400",
    occupied: "bg-primary",
    unavailable: "bg-white/25",
    selected: "bg-primary-foreground",
  };

  return (
    <div
      ref={containerRef}
      className="w-full overflow-x-auto rounded-xl border border-white/[0.08] bg-[#08080A] p-2 scrollbar-hide"
    >
      <div
        className="relative mx-auto overflow-hidden rounded-lg"
        style={{
          width: CANVAS_W * effectiveScale,
          height: CANVAS_H * effectiveScale,
        }}
      >
        <div
          className="relative origin-top-left"
          style={{
            width: CANVAS_W,
            height: CANVAS_H,
            transform: `scale(${effectiveScale})`,
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        >
          {/* Zones */}
          {zones.map((zone) => (
            <div
              key={zone.id}
              className="pointer-events-none absolute rounded-xl border border-dashed border-white/[0.11]"
              style={{
                left: zone.position.x,
                top: zone.position.y,
                width: zone.size.width,
                height: zone.size.height,
                backgroundColor: zone.color,
              }}
            >
              <div className="flex items-center justify-between px-5 py-4">
                <span className="font-display text-2xl tracking-wide text-foreground/65">
                  {zone.name}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {zone.type}
                </span>
              </div>
            </div>
          ))}

          {/* Tables */}
          {tables.map((table) => {
            const visualState = getVisualState(table);
            const isBlocked =
              !isDraggable &&
              (unavailableTableIds.includes(table.id) || table.operationalStatus === "unavailable");

            return (
              <motion.button
                key={table.id}
                type="button"
                disabled={isBlocked && !interactive}
                onPointerDown={(e) => {
                  if (isDraggable) {
                    e.preventDefault();
                    setDragState({
                      tableId: table.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: table.position.x,
                      origY: table.position.y,
                      width: table.size.width,
                      height: table.size.height,
                    });
                  }
                }}
                onClick={() => {
                  if (isDraggable) {
                    onTableSelect?.(table);
                    return;
                  }
                  if (interactive && !isBlocked && onTableSelect) {
                    onTableSelect(table);
                  }
                }}
                whileHover={!reduced && interactive && !isBlocked ? { scale: 1.03 } : {}}
                whileTap={!reduced && interactive && !isBlocked ? { scale: 0.97 } : {}}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className={cn(
                  "absolute flex flex-col items-center justify-center border transition-colors select-none",
                  stateClasses[visualState],
                  isDraggable && "cursor-grab active:cursor-grabbing ring-1 ring-primary/40",
                  interactive && !isBlocked && !isDraggable && "cursor-pointer",
                )}
                style={{
                  left: table.position.x,
                  top: table.position.y,
                  width: table.size.width,
                  height: table.size.height,
                  borderRadius: table.shape === "round" ? "9999px" : "12px",
                }}
              >
                <div className="flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full", dotClasses[visualState])} />
                  <span className="font-display text-xl font-semibold leading-none">
                    T{table.number}
                  </span>
                </div>
                <span
                  className={cn(
                    "mt-1 text-[10px] font-medium tabular-nums tracking-wide",
                    visualState === "selected"
                      ? "text-primary-foreground/85"
                      : "text-muted-foreground",
                  )}
                >
                  {table.capacity} seats
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
