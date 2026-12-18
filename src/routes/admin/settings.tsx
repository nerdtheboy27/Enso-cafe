import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { storage, useRestaurantSync } from "@/lib/restaurant-storage";
import type { RestaurantSettings } from "@/types/restaurant";

export const Route = createFileRoute("/admin/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  useRestaurantSync();
  const [form, setForm] = useState<RestaurantSettings>(() => storage.getSettings());

  useEffect(() => {
    setForm(storage.getSettings());
  }, []);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    storage.updateSettings(form);
    storage.logAudit({
      action: "settings.updated",
      entityId: form.id,
      entityType: "Settings",
      description: `Updated settings for ${form.name}`,
    });
    toast.success("Restaurant settings saved", {
      description: "Changes synced across landing, booking, and billing.",
    });
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-muted-foreground">
          Brand profile, financial rates, reservation pacing, and service hours
        </p>
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
        >
          <Save size={14} /> Save Settings
        </button>
      </div>

      {/* Brand Profile */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
        <h2 className="mb-4 font-display text-2xl text-foreground">Restaurant Profile</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-secondary-foreground">
            Brand Name
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Tagline
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Street Address
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            City &amp; Postal
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Email
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Phone
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground sm:col-span-2">
            Editorial Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="rounded-lg border border-white/[0.1] bg-[#141416] p-3 text-foreground outline-none resize-none focus:border-primary"
            />
          </label>
        </div>
      </section>

      {/* Financial & Reservation Rules */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
        <h2 className="mb-4 font-display text-2xl text-foreground">Billing &amp; Pacing</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1.5 text-secondary-foreground">
            Currency Symbol
            <input
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Tax Rate (%)
            <input
              type="number"
              step="0.1"
              value={form.taxRate}
              onChange={(e) => setForm({ ...form, taxRate: parseFloat(e.target.value) || 0 })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 tabular-nums text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Service Charge (%)
            <input
              type="number"
              step="0.5"
              value={form.serviceCharge}
              onChange={(e) => setForm({ ...form, serviceCharge: parseFloat(e.target.value) || 0 })}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 tabular-nums text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Slot Interval (mins)
            <input
              type="number"
              value={form.slotIntervalMinutes}
              onChange={(e) =>
                setForm({ ...form, slotIntervalMinutes: parseInt(e.target.value, 10) || 30 })
              }
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 tabular-nums text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Turn Duration (mins)
            <input
              type="number"
              value={form.reservationDurationMinutes}
              onChange={(e) =>
                setForm({
                  ...form,
                  reservationDurationMinutes: parseInt(e.target.value, 10) || 120,
                })
              }
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 tabular-nums text-foreground outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1.5 text-secondary-foreground">
            Max Party Size
            <input
              type="number"
              value={form.maxPartySize}
              onChange={(e) =>
                setForm({ ...form, maxPartySize: parseInt(e.target.value, 10) || 8 })
              }
              className="h-10 rounded-lg border border-white/[0.1] bg-[#141416] px-3 tabular-nums text-foreground outline-none focus:border-primary"
            />
          </label>
        </div>
      </section>

      {/* Opening Hours */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0D0D0F] p-6">
        <h2 className="mb-4 font-display text-2xl text-foreground">Opening Hours</h2>
        <div className="divide-y divide-white/[0.06]">
          {form.openingHours.map((dayCfg, idx) => (
            <div
              key={dayCfg.day}
              className="flex flex-wrap items-center justify-between gap-4 py-3"
            >
              <label className="flex w-32 items-center gap-2.5 capitalize text-foreground">
                <input
                  type="checkbox"
                  checked={dayCfg.isOpen}
                  onChange={(e) => {
                    const next = form.openingHours.map((d, i) =>
                      i === idx ? { ...d, isOpen: e.target.checked } : d,
                    );
                    setForm({ ...form, openingHours: next });
                  }}
                  className="accent-primary"
                />
                {dayCfg.day}
              </label>

              {dayCfg.isOpen ? (
                <div className="flex items-center gap-2 tabular-nums">
                  <input
                    type="time"
                    value={dayCfg.openTime}
                    onChange={(e) => {
                      const next = form.openingHours.map((d, i) =>
                        i === idx ? { ...d, openTime: e.target.value } : d,
                      );
                      setForm({ ...form, openingHours: next });
                    }}
                    className="h-8 rounded border border-white/[0.1] bg-[#141416] px-2 text-foreground"
                  />
                  <span className="text-muted-foreground">to</span>
                  <input
                    type="time"
                    value={dayCfg.closeTime}
                    onChange={(e) => {
                      const next = form.openingHours.map((d, i) =>
                        i === idx ? { ...d, closeTime: e.target.value } : d,
                      );
                      setForm({ ...form, openingHours: next });
                    }}
                    className="h-8 rounded border border-white/[0.1] bg-[#141416] px-2 text-foreground"
                  />
                </div>
              ) : (
                <span className="text-muted-foreground">Closed</span>
              )}
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
