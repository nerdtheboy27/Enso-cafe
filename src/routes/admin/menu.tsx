import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Edit2, Eye, EyeOff, Plus, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import dish1 from "@/assets/dish1.webp";
import { PRESET_DISH_IMAGES } from "@/data/enso-seed";
import { makeId, storage, useRestaurantSync } from "@/lib/restaurant-storage";
import type { DietaryType, MenuCategory, MenuItem } from "@/types/restaurant";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/menu")({
  component: MenuStudioPage,
});

function MenuStudioPage() {
  const reduced = useReducedMotion();
  useRestaurantSync();

  const categories = [...storage.getMenuCategories()].sort((a, b) => a.sortOrder - b.sortOrder);
  const items = [...storage.getMenuItems()].sort((a, b) => a.sortOrder - b.sortOrder);
  const settings = storage.getSettings();

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catVisible, setCatVisible] = useState(true);

  // Dish Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemPrice, setItemPrice] = useState("35");
  const [itemCatId, setItemCatId] = useState("");
  const [itemDiet, setItemDiet] = useState<DietaryType>("veg");
  const [itemImage, setItemImage] = useState(PRESET_DISH_IMAGES[0]?.src ?? dish1);
  const [itemFeatured, setItemFeatured] = useState(false);
  const [itemAvailable, setItemAvailable] = useState(true);

  const openCatModal = (cat?: MenuCategory) => {
    setEditingCat(cat ?? null);
    setCatName(cat?.name ?? "");
    setCatDesc(cat?.description ?? "");
    setCatVisible(cat?.isVisible ?? true);
    setCatModalOpen(true);
  };

  const saveCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const now = new Date().toISOString();

    if (editingCat) {
      storage.updateMenuCategories(
        categories.map((c) =>
          c.id === editingCat.id
            ? {
                ...c,
                name: catName.trim(),
                description: catDesc.trim(),
                isVisible: catVisible,
                updatedAt: now,
              }
            : c,
        ),
      );
      toast.success(`Category "${catName.trim()}" updated`);
    } else {
      const created: MenuCategory = {
        id: makeId("cat"),
        name: catName.trim(),
        ...(catDesc.trim() ? { description: catDesc.trim() } : {}),
        sortOrder: categories.length + 1,
        isVisible: catVisible,
        createdAt: now,
        updatedAt: now,
      };
      storage.updateMenuCategories([...categories, created]);
      toast.success(`Category "${created.name}" created`);
    }
    setCatModalOpen(false);
  };

  const deleteCategory = (cat: MenuCategory) => {
    const remainingItems = items.filter((i) => i.categoryId !== cat.id);
    storage.updateMenuItems(remainingItems);
    storage.updateMenuCategories(categories.filter((c) => c.id !== cat.id));
    toast.success(`Deleted "${cat.name}"`);
  };

  const openItemModal = (item?: MenuItem, presetCategoryId?: string) => {
    setEditingItem(item ?? null);
    setItemName(item?.name ?? "");
    setItemDesc(item?.description ?? "");
    setItemPrice(String(item?.price ?? 35));
    setItemCatId(item?.categoryId ?? presetCategoryId ?? categories[0]?.id ?? "");
    setItemDiet(item?.dietaryType ?? "veg");
    setItemImage(item?.image ?? PRESET_DISH_IMAGES[0]?.src ?? dish1);
    setItemFeatured(item?.isFeatured ?? false);
    setItemAvailable(item?.isAvailable ?? true);
    setItemModalOpen(true);
  };

  const saveItem = (e: FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !itemCatId) return;
    const now = new Date().toISOString();
    const numericPrice = Math.max(0, parseFloat(itemPrice) || 0);

    if (editingItem) {
      storage.updateMenuItems(
        items.map((i) =>
          i.id === editingItem.id
            ? {
                ...i,
                categoryId: itemCatId,
                name: itemName.trim(),
                description: itemDesc.trim(),
                price: numericPrice,
                dietaryType: itemDiet,
                image: itemImage,
                isFeatured: itemFeatured,
                isAvailable: itemAvailable,
                updatedAt: now,
              }
            : i,
        ),
      );
      toast.success(`Dish "${itemName.trim()}" saved`);
    } else {
      const created: MenuItem = {
        id: makeId("item"),
        categoryId: itemCatId,
        name: itemName.trim(),
        description: itemDesc.trim() || "Seasonal kitchen preparation.",
        price: numericPrice,
        image: itemImage,
        dietaryType: itemDiet,
        isAvailable: itemAvailable,
        isFeatured: itemFeatured,
        rating: "4.9",
        sortOrder: items.filter((i) => i.categoryId === itemCatId).length + 1,
        createdAt: now,
        updatedAt: now,
      };
      storage.updateMenuItems([...items, created]);
      toast.success(`Added "${created.name}" to menu`);
    }

    storage.logAudit({
      action: "menu.updated",
      entityId: editingItem?.id ?? itemCatId,
      entityType: "MenuItem",
      description: `${editingItem ? "Updated" : "Added"} dish "${itemName.trim()}"`,
    });
    setItemModalOpen(false);
  };

  const toggleItemFlag = (item: MenuItem, field: "isAvailable" | "isFeatured") => {
    storage.updateMenuItems(
      items.map((i) => (i.id === item.id ? { ...i, [field]: !i[field] } : i)),
    );
    toast.success(
      field === "isAvailable"
        ? `${item.name} marked ${!item.isAvailable ? "available" : "sold out"}`
        : `${item.name} ${!item.isFeatured ? "featured on home" : "removed from featured"}`,
    );
  };

  const deleteItem = (item: MenuItem) => {
    storage.updateMenuItems(items.filter((i) => i.id !== item.id));
    toast.success(`Removed "${item.name}"`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          Dishes and Featured flags sync instantaneously with the public landing page and QR menu
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => openCatModal()}
            className="rounded-lg border border-white/[0.12] bg-[#141416] px-4 py-2 text-xs font-medium text-foreground hover:border-white/25"
          >
            Add Category
          </button>
          <button
            type="button"
            onClick={() => openItemModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:brightness-110 active:scale-[0.98]"
          >
            <Plus size={15} /> Add Dish
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {categories.map((cat) => {
          const catItems = items.filter((i) => i.categoryId === cat.id);
          return (
            <section
              key={cat.id}
              className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0D0F]"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#111113] px-5 py-4">
                <div className="flex items-center gap-3">
                  <h2 className="font-display text-2xl text-foreground">{cat.name}</h2>
                  <span className="rounded-full border border-white/[0.08] bg-[#18181B] px-2.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                    {catItems.length}
                  </span>
                  {!cat.isVisible && (
                    <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase text-muted-foreground">
                      Hidden
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openItemModal(undefined, cat.id)}
                    className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-[11px] font-medium text-primary hover:border-primary/50"
                  >
                    + Dish
                  </button>
                  <button
                    type="button"
                    onClick={() => openCatModal(cat)}
                    aria-label="Edit category"
                    className="rounded-lg p-2 text-muted-foreground hover:bg-white/[0.05] hover:text-foreground"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCategory(cat)}
                    aria-label="Delete category"
                    className="rounded-lg p-2 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {catItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02]"
                  >
                    <img
                      src={item.image || dish1}
                      alt={item.name}
                      className="size-16 shrink-0 rounded-xl border border-white/[0.08] bg-[#18181B] object-cover"
                    />
                    <div className="min-w-[200px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            item.dietaryType === "non-veg" ? "bg-rose-400" : "bg-emerald-400",
                          )}
                        />
                        <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
                        {item.isFeatured && (
                          <span className="rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            Featured
                          </span>
                        )}
                        {!item.isAvailable && (
                          <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-400">
                            Sold Out
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    </div>

                    <span className="text-sm font-semibold tabular-nums text-primary">
                      {settings.currencySymbol}
                      {item.price}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleItemFlag(item, "isFeatured")}
                        title="Toggle Featured on Landing Page"
                        className={cn(
                          "rounded-lg border p-2 transition-colors",
                          item.isFeatured
                            ? "border-primary/40 bg-primary/15 text-primary"
                            : "border-white/[0.08] text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Star size={14} className={item.isFeatured ? "fill-primary" : ""} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleItemFlag(item, "isAvailable")}
                        title="Toggle Availability"
                        className={cn(
                          "rounded-lg border p-2 transition-colors",
                          item.isAvailable
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : "border-rose-500/30 bg-rose-500/10 text-rose-400",
                        )}
                      >
                        {item.isAvailable ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openItemModal(item)}
                        className="rounded-lg border border-white/[0.08] p-2 text-muted-foreground hover:text-foreground"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item)}
                        className="rounded-lg border border-white/[0.08] p-2 text-muted-foreground hover:text-rose-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {catItems.length === 0 && (
                  <p className="px-5 py-8 text-center text-xs text-muted-foreground">
                    No dishes in this category yet.
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Category Modal */}
      <AnimatePresence>
        {catModalOpen && (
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
                  {editingCat ? "Edit Category" : "New Menu Category"}
                </h3>
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={saveCategory} className="space-y-4">
                <label className="grid gap-1.5 text-secondary-foreground">
                  Category Name *
                  <input
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  />
                </label>
                <label className="grid gap-1.5 text-secondary-foreground">
                  Description
                  <input
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  />
                </label>
                <label className="flex items-center gap-2 text-secondary-foreground">
                  <input
                    type="checkbox"
                    checked={catVisible}
                    onChange={(e) => setCatVisible(e.target.checked)}
                    className="accent-primary"
                  />
                  Visible on public &amp; QR menus
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCatModalOpen(false)}
                    className="rounded-lg border border-white/[0.12] px-4 py-2 text-secondary-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground"
                  >
                    Save Category
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dish Modal */}
      <AnimatePresence>
        {itemModalOpen && (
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
              className="w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#111113] p-6 text-xs shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-2xl text-foreground">
                  {editingItem ? "Edit Dish" : "Add New Dish"}
                </h3>
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={saveItem} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Dish Name *
                    <input
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Price ({settings.currencySymbol}) *
                    <input
                      required
                      type="number"
                      min={0}
                      step="0.01"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Category
                    <select
                      value={itemCatId}
                      onChange={(e) => setItemCatId(e.target.value)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1.5 text-secondary-foreground">
                    Dietary Classification
                    <select
                      value={itemDiet}
                      onChange={(e) => setItemDiet(e.target.value as DietaryType)}
                      className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="vegan">Vegan</option>
                      <option value="non-veg">Non-Vegetarian</option>
                    </select>
                  </label>
                </div>

                <label className="grid gap-1.5 text-secondary-foreground">
                  Enso Photography Preset
                  <select
                    value={itemImage}
                    onChange={(e) => setItemImage(e.target.value)}
                    className="h-10 rounded-lg border border-white/[0.1] bg-[#18181B] px-3 text-foreground outline-none focus:border-primary"
                  >
                    {PRESET_DISH_IMAGES.map((img) => (
                      <option key={img.label} value={img.src}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-secondary-foreground">
                  Description
                  <textarea
                    rows={2}
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    className="rounded-lg border border-white/[0.1] bg-[#18181B] p-3 text-foreground outline-none resize-none focus:border-primary"
                  />
                </label>

                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-secondary-foreground">
                    <input
                      type="checkbox"
                      checked={itemAvailable}
                      onChange={(e) => setItemAvailable(e.target.checked)}
                      className="accent-primary"
                    />
                    In Stock
                  </label>
                  <label className="flex items-center gap-2 text-secondary-foreground">
                    <input
                      type="checkbox"
                      checked={itemFeatured}
                      onChange={(e) => setItemFeatured(e.target.checked)}
                      className="accent-primary"
                    />
                    Feature on Home Page
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setItemModalOpen(false)}
                    className="rounded-lg border border-white/[0.12] px-4 py-2 text-secondary-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground"
                  >
                    {editingItem ? "Save Dish" : "Create Dish"}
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
