import { motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Facebook,
  Heart,
  Instagram,
  MapPin,
  Menu,
  Quote,
  Star,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import heroImage from "@/assets/herobanner.webp";
import truffleImage from "@/assets/truffle pasta.webp";
import lobsterImage from "@/assets/saffron lobster.webp";
import fondantImage from "@/assets/PISTACHIO FONDANT.webp";
import dish1 from "@/assets/dish1.webp";
import bannerImage from "@/assets/cta banner-clean.webp";
import serverImage from "@/assets/enso-cafe-server.webp";
import chefJames from "@/assets/chef-james.webp";
import chefElena from "@/assets/chef-elena.webp";
import chefTakeshi from "@/assets/chef-takeshi.webp";
import reservationImage from "@/assets/reservation-table.webp";
import arrowPng from "@/assets/030.webp";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  computeEndTime,
  isTimeSlotConflict,
  makeId,
  storage,
  useRestaurantSync,
} from "@/lib/restaurant-storage";
import type { Reservation } from "@/types/restaurant";

function ActionButton({
  text,
  onClick,
  className,
  type = "button",
  size = "default",
}: {
  text: string;
  onClick?: () => void;
  className?: string;
  type?: "button" | "submit";
  size?: "sm" | "default" | "full";
}) {
  const isSm = size === "sm";
  return (
    <button
      type={type}
      onClick={onClick}
      className={cn(
        "flex items-center rounded-full bg-primary text-[#FFF5E5] outline-none transition-transform duration-150 hover:brightness-110 active:scale-[0.97]",
        isSm ? "h-9 gap-2 pl-4 pr-1" : "h-14 gap-4 pl-7 pr-2",
        size === "full" && "w-full justify-between",
        className,
      )}
    >
      <span
        className={cn(
          "whitespace-nowrap font-medium tracking-wide",
          isSm ? "font-sans text-[13px]" : "mt-0.5 font-display text-2xl",
        )}
      >
        {text}
      </span>
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-full bg-[#111] text-white",
          isSm ? "size-7" : "size-10",
        )}
      >
        <ArrowUpRight size={isSm ? 14 : 20} strokeWidth={2} />
      </span>
    </button>
  );
}

const chefs = [
  { name: "James Carlow", role: "Executive Chef", image: chefJames },
  { name: "Elena Morin", role: "Pastry Chef", image: chefElena },
  { name: "Takeshi Ito", role: "Chef de Cuisine", image: chefTakeshi },
];

const testimonials = [
  {
    name: "Sophia M.",
    role: "Local patron",
    quote:
      "A truly unforgettable experience. From the ambiance to the plating, everything was flawless. The tasting menu was a journey in itself.",
  },
  {
    name: "Daniel L.",
    role: "Culinary enthusiast",
    quote:
      "Every bite was a masterpiece. You can taste the passion and precision in every dish. Absolutely worth it.",
  },
  {
    name: "Ava R.",
    role: "Frequent guest",
    quote:
      "Exceptional service, world-class flavors, and a setting that makes you feel like royalty. My new favorite dining destination.",
  },
];

const navItems = [
  ["Home", "home"],
  ["Menu", "menu"],
  ["About", "about"],
  ["Gallery", "gallery"],
  ["Contact", "contact"],
] as const;

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function ArrowButton({
  direction,
  onClick,
  label,
}: {
  direction: "left" | "right";
  onClick: () => void;
  label: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label={label}
      className="text-muted-foreground hover:text-primary"
    >
      {direction === "left" ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
    </Button>
  );
}

function SectionIntro({
  eyebrow,
  title,
  copy,
  align = "left",
}: {
  eyebrow: string;
  title: ReactNode;
  copy: string;
  align?: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "mb-12 grid items-end gap-6 md:grid-cols-2",
        align === "right" && "md:text-right",
      )}
    >
      <Reveal>
        {eyebrow && <p className="mb-4 text-label text-primary">{eyebrow}</p>}
        <h2 className="font-display text-section leading-[0.94] text-foreground">{title}</h2>
      </Reveal>
      <Reveal
        delay={0.08}
        className={cn("max-w-sm md:justify-self-end", align === "right" && "md:justify-self-start")}
      >
        <p className="text-sm leading-6 text-muted-foreground">{copy}</p>
      </Reveal>
    </div>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  const settings = storage.getSettings();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-colors duration-300",
        scrolled && "border-b border-border bg-background/85 backdrop-blur-xl",
      )}
    >
      <nav
        className="site-shell grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]"
        aria-label="Main navigation"
      >
        <button
          onClick={() => scrollTo("home")}
          className="w-fit font-display text-xl text-foreground"
          aria-label="Enso cafe home"
        >
          {settings.name}
        </button>
        <div className="hidden items-center gap-7 lg:flex">
          {navItems.map(([label, id]) => (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              className="text-label whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
            >
              {label}
            </button>
          ))}
          <Link
            to="/reserve"
            className="text-label whitespace-nowrap text-muted-foreground transition-colors hover:text-primary"
          >
            Reserve
          </Link>
          <Link
            to="/admin"
            className="text-label whitespace-nowrap text-muted-foreground transition-colors hover:text-primary"
          >
            Dashboard
          </Link>
        </div>
        <div className="flex items-center justify-end gap-2">
          <ActionButton
            size="sm"
            onClick={() => void navigate({ to: "/table/$tableId", params: { tableId: "table-1" } })}
            className="hidden lg:flex"
            text="QR Order"
          />
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </Button>
        </div>
      </nav>
      {open && (
        <div className="border-t border-border bg-background px-5 py-5 lg:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map(([label, id]) => (
              <button
                key={id}
                onClick={() => {
                  scrollTo(id);
                  setOpen(false);
                }}
                className="rounded-md px-3 py-3 text-left font-display text-2xl text-foreground hover:bg-card"
              >
                {label}
              </button>
            ))}
            <Link
              to="/reserve"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-3 text-left font-display text-2xl text-primary hover:bg-card"
            >
              Interactive Table Booking
            </Link>
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-3 text-left font-display text-2xl text-foreground hover:bg-card"
            >
              Staff Dashboard
            </Link>
            <ActionButton
              className="mt-3 w-fit"
              size="sm"
              onClick={() => {
                setOpen(false);
                void navigate({ to: "/table/$tableId", params: { tableId: "table-1" } });
              }}
              text="QR Order"
            />
          </div>
        </div>
      )}
    </motion.header>
  );
}

function Hero() {
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  return (
    <section
      id="home"
      className="relative flex min-h-[100dvh] w-full flex-col justify-center overflow-hidden"
    >
      <img
        src={heroImage}
        alt="Sesame glazed wings on a black ceramic plate"
        fetchPriority="high"
        decoding="sync"
        className="absolute inset-0 h-full w-full object-cover object-[85%_center] md:object-[90%_center]"
      />
      <div className="absolute inset-0 bg-background/50 lg:bg-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />

      <div className="site-shell relative z-10 grid items-center gap-10 pb-12 pt-24 lg:grid-cols-2">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.1 }}
          className="relative pt-6 lg:pt-16"
        >
          <h1 className="max-w-2xl font-display text-hero leading-[0.88] text-foreground">
            Savor Every
            <br />
            Moment with
            <br />
            <span className="text-primary">Every Bite</span>
          </h1>
          <p className="mt-6 max-w-md text-sm leading-6 text-secondary-foreground">
            Experience gourmet dining crafted with passion, fresh ingredients, and unforgettable
            flavors.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <ActionButton
              className="w-fit"
              onClick={() => void navigate({ to: "/reserve" })}
              text="Reserve Your Table"
            />
            <Link
              to="/admin"
              className="rounded-full border border-white/15 bg-black/50 px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-foreground backdrop-blur-md transition-colors hover:border-primary/60 hover:text-primary"
            >
              Operations Dashboard
            </Link>
          </div>
          <div
            className="pointer-events-none absolute -right-20 top-20 hidden h-20 w-36 -scale-x-100 bg-primary opacity-90 lg:block"
            style={{
              WebkitMaskImage: `url(${arrowPng})`,
              WebkitMaskSize: "contain",
              WebkitMaskRepeat: "no-repeat",
              WebkitMaskPosition: "center",
              maskImage: `url(${arrowPng})`,
              maskSize: "contain",
              maskRepeat: "no-repeat",
              maskPosition: "center",
            }}
          />
        </motion.div>
      </div>
    </section>
  );
}

function MenuSection() {
  const row = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState<string[]>([]);
  const [showFullMenu, setShowFullMenu] = useState(false);

  const settings = storage.getSettings();
  const categories = storage
    .getMenuCategories()
    .filter((c) => c.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const allItems = storage
    .getMenuItems()
    .filter((i) => i.isAvailable)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const featuredDishes = useMemo(() => {
    const feat = allItems.filter((i) => i.isFeatured);
    return (feat.length >= 3 ? feat : allItems).slice(0, 3);
  }, [allItems]);

  const slide = (direction: number) =>
    row.current?.scrollBy({ left: direction * 400, behavior: "smooth" });

  return (
    <section id="menu" className="section-space">
      <div className="site-shell">
        <SectionIntro
          eyebrow=""
          title={
            <>
              Indulge in
              <br />
              Culinary Artistry
            </>
          }
          copy="Explore our finest selections, crafted to perfection by world-class chefs and updated live from our kitchen studio."
        />
        <div
          ref={row}
          className="scrollbar-hide -mx-5 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-10 pt-[180px] md:mx-0 md:grid md:grid-cols-3 md:gap-8 md:px-0 lg:gap-10"
        >
          {featuredDishes.map((dish, index) => {
            const liked = favorites.includes(dish.name);
            return (
              <Reveal
                key={dish.id}
                delay={index * 0.08}
                className="min-w-[85vw] snap-center sm:min-w-[360px] md:min-w-0"
              >
                <article className="group relative flex flex-col rounded-[32px] border border-white/5 bg-[#161616] p-6 transition-transform duration-500 hover:-translate-y-2 lg:p-7 lg:pb-8">
                  <div className="pointer-events-none -mt-[140px] mb-3 flex justify-center drop-shadow-2xl sm:-mt-[160px] lg:-mt-[170px]">
                    <img
                      src={dish.image || dish1}
                      alt={dish.name}
                      loading="lazy"
                      decoding="async"
                      width={768}
                      height={768}
                      className="h-[280px] w-[280px] object-contain transition-transform duration-700 group-hover:rotate-6 group-hover:scale-105 sm:h-[320px] sm:w-[320px] lg:h-[340px] lg:w-[340px]"
                    />
                  </div>

                  <h3 className="mb-6 text-center font-display text-3xl tracking-wide text-foreground">
                    {dish.name}
                  </h3>

                  <div className="mb-4 flex items-center justify-between">
                    <p className="font-sans text-[22px] font-medium tabular-nums text-foreground">
                      {settings.currencySymbol}
                      {dish.price}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full text-muted-foreground hover:bg-white/5 hover:text-foreground"
                      onClick={() =>
                        setFavorites((current) =>
                          liked
                            ? current.filter((item) => item !== dish.name)
                            : [...current, dish.name],
                        )
                      }
                      aria-label={`${liked ? "Remove" : "Add"} ${dish.name} ${liked ? "from" : "to"} favorites`}
                    >
                      <Heart size={18} className={liked ? "fill-primary text-primary" : ""} />
                    </Button>
                  </div>

                  <div className="flex items-center justify-between">
                    <ActionButton
                      size="sm"
                      onClick={() =>
                        void navigate({ to: "/table/$tableId", params: { tableId: "table-1" } })
                      }
                      text="Order Now"
                    />
                    <span className="flex items-center gap-1.5 text-sm font-medium tabular-nums text-foreground">
                      <Star size={16} className="fill-primary text-primary" />{" "}
                      {dish.rating ?? "4.9"}
                    </span>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-5 flex justify-between md:hidden">
          <ArrowButton direction="left" onClick={() => slide(-1)} label="Previous dish" />
          <ArrowButton direction="right" onClick={() => slide(1)} label="Next dish" />
        </div>

        {/* Toggle Full Live Menu */}
        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setShowFullMenu((v) => !v)}
            className="rounded-full border border-white/15 bg-white/[0.03] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-secondary-foreground transition-colors hover:border-primary/60 hover:text-primary active:scale-[0.98]"
          >
            {showFullMenu ? "Hide Full Menu" : `Explore Full Menu (${allItems.length} dishes)`}
          </button>

          {showFullMenu && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
              className="mt-10 w-full rounded-2xl border border-white/[0.08] bg-[#0D0D0F] p-6 sm:p-10"
            >
              <div className="grid gap-10 md:grid-cols-2">
                {categories.map((cat) => {
                  const items = allItems.filter((i) => i.categoryId === cat.id);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat.id}>
                      <h3 className="mb-5 border-b border-white/[0.08] pb-3 font-display text-3xl text-foreground">
                        {cat.name}
                      </h3>
                      <div className="space-y-4">
                        {items.map((item) => (
                          <div key={item.id} className="flex items-start justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-foreground">{item.name}</span>
                                <span
                                  className={cn(
                                    "size-1.5 rounded-full",
                                    item.dietaryType === "non-veg"
                                      ? "bg-rose-400"
                                      : "bg-emerald-400",
                                  )}
                                  title={item.dietaryType}
                                />
                              </div>
                              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                {item.description}
                              </p>
                            </div>
                            <span className="shrink-0 font-medium tabular-nums text-primary">
                              {settings.currencySymbol}
                              {item.price}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}

function ServiceSection() {
  const navigate = useNavigate();
  const services = [
    "Online Orders",
    "Specials Kitchen",
    "Table Reservations",
    "World-Class Chefs",
    "QR Table Ordering",
    "Organized Dining Spaces",
  ];
  return (
    <section id="about" className="section-space overflow-hidden">
      <div className="site-shell grid items-center gap-16 lg:grid-cols-[0.9fr_1.1fr]">
        <Reveal>
          <p className="mb-4 text-label text-primary">Made around you</p>
          <h2 className="font-display text-section leading-[0.94]">
            Serving You
            <br />
            Better
          </h2>
          <p className="mt-6 max-w-md text-sm leading-6 text-muted-foreground">
            We offer more than great food. From interactive table reservations to seamless QR
            ordering, we ensure every part of your experience is exceptional.
          </p>
          <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-4">
            {services.map((item) => (
              <div key={item} className="flex items-center gap-2 text-xs text-secondary-foreground">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check size={11} />
                </span>
                {item}
              </div>
            ))}
          </div>
          <ActionButton
            className="mt-8 w-fit"
            onClick={() => void navigate({ to: "/reserve" })}
            text="Book a Table"
          />
        </Reveal>
        <Reveal delay={0.08} className="relative mx-auto h-[520px] w-full max-w-[620px]">
          <div className="absolute bottom-0 right-[8%] h-[88%] w-[54%] overflow-hidden rounded-lg bg-card shadow-card">
            <img
              src={serverImage}
              alt="Enso cafe dining room server"
              loading="lazy"
              width={1024}
              height={1280}
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="absolute left-[4%] top-[8%] w-[40%] overflow-hidden rounded-lg border-4 border-background shadow-card">
            <img
              src={truffleImage}
              alt="Truffle pasta presentation"
              loading="lazy"
              width={768}
              height={768}
              className="aspect-square w-full object-cover"
            />
          </div>
          <div className="absolute bottom-[8%] left-[15%] w-[32%] overflow-hidden rounded-lg border-4 border-background shadow-card">
            <img
              src={fondantImage}
              alt="Pistachio fondant presentation"
              loading="lazy"
              width={768}
              height={768}
              className="aspect-square w-full object-cover"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function LuxurySection() {
  const navigate = useNavigate();
  return (
    <section id="gallery" className="section-space bg-secondary">
      <div className="site-shell grid items-center gap-16 lg:grid-cols-2">
        <Reveal className="relative order-2 mx-auto h-[470px] w-full max-w-[620px] lg:order-1">
          <div className="absolute left-[10%] top-[8%] w-[64%] overflow-hidden rounded-lg shadow-card">
            <img
              src={lobsterImage}
              alt="Saffron lobster pasta"
              loading="lazy"
              width={768}
              height={768}
              className="aspect-square w-full object-cover"
            />
          </div>
          <div className="absolute bottom-[4%] right-[3%] w-[43%] overflow-hidden rounded-lg border-4 border-secondary shadow-card">
            <img
              src={truffleImage}
              alt="Black truffle pasta"
              loading="lazy"
              width={768}
              height={768}
              className="aspect-square w-full object-cover"
            />
          </div>
          <div className="absolute left-0 top-[53%] w-[31%] overflow-hidden rounded-lg border-4 border-secondary shadow-card">
            <img
              src={heroImage}
              alt="Glazed wings"
              loading="lazy"
              width={1536}
              height={768}
              className="aspect-square w-full object-cover object-right"
            />
          </div>
        </Reveal>
        <Reveal className="order-1 lg:order-2">
          <p className="mb-4 text-label text-primary">An occasion, elevated</p>
          <h2 className="font-display text-section leading-[0.94]">
            Luxury dining
            <br />
            starts here
          </h2>
          <p className="mt-6 max-w-sm text-sm leading-6 text-muted-foreground">
            Whether it’s an intimate dinner or a grand celebration, we’re here to make it special.
          </p>
          <ActionButton
            className="mt-8 w-fit"
            onClick={() => void navigate({ to: "/reserve" })}
            text="Book a Table"
          />
        </Reveal>
      </div>
    </section>
  );
}

function ChefsSection() {
  const row = useRef<HTMLDivElement>(null);
  const slide = (direction: number) =>
    row.current?.scrollBy({ left: direction * 330, behavior: "smooth" });
  return (
    <section className="section-space">
      <div className="site-shell">
        <SectionIntro
          eyebrow=""
          title={
            <>
              Crafted by
              <br />
              Experts
            </>
          }
          copy="Each dish begins with vision, skill, and passion. Meet the culinary artists who turn fresh ingredients into unforgettable flavors."
        />
        <div
          ref={row}
          className="scrollbar-hide -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:px-0"
        >
          {chefs.map((chef, index) => (
            <Reveal
              key={chef.name}
              delay={index * 0.08}
              className="min-w-[78vw] snap-center sm:min-w-[330px] md:min-w-0"
            >
              <article className="group">
                <div className="overflow-hidden rounded-lg bg-card">
                  <img
                    src={chef.image}
                    alt={`${chef.name}, ${chef.role}`}
                    loading="lazy"
                    width={912}
                    height={1104}
                    className="aspect-[4/4.6] w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]"
                  />
                </div>
                <div className="mt-4 text-center">
                  <h3 className="font-display text-2xl">{chef.name}</h3>
                  <p className="mt-1 text-label text-muted-foreground">{chef.role}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        <div className="mt-5 flex justify-between md:hidden">
          <ArrowButton direction="left" onClick={() => slide(-1)} label="Previous chef" />
          <ArrowButton direction="right" onClick={() => slide(1)} label="Next chef" />
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  const row = useRef<HTMLDivElement>(null);
  const slide = (direction: number) =>
    row.current?.scrollBy({ left: direction * 360, behavior: "smooth" });
  return (
    <section className="section-space bg-secondary">
      <div className="site-shell">
        <SectionIntro
          eyebrow=""
          title={
            <>
              Praise from
              <br />
              Our Patrons
            </>
          }
          copy="Real voices. Honest praise. Unforgettable moments shared at our table."
        />
        <div
          ref={row}
          className="scrollbar-hide -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:px-0"
        >
          {testimonials.map((item, index) => (
            <Reveal
              key={item.name}
              delay={index * 0.08}
              className="min-w-[84vw] snap-center sm:min-w-[360px] md:min-w-0"
            >
              <article className="flex h-full min-h-64 flex-col rounded-lg border border-border bg-card p-6">
                <Quote size={20} className="text-primary" />
                <p className="mt-5 flex-1 font-display text-xl leading-7 text-foreground">
                  “{item.quote}”
                </p>
                <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                  <div>
                    <p className="text-xs font-semibold">{item.name}</p>
                    <p className="text-[10px] text-muted-foreground">{item.role}</p>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={10} className="fill-primary text-primary" />
                    ))}
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        <div className="mt-5 flex justify-between md:hidden">
          <ArrowButton direction="left" onClick={() => slide(-1)} label="Previous testimonial" />
          <ArrowButton direction="right" onClick={() => slide(1)} label="Next testimonial" />
        </div>
      </div>
    </section>
  );
}

function ReservationSection() {
  const [message, setMessage] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [seatingPref, setSeatingPref] = useState<"indoor" | "outdoor">("indoor");
  const [guests, setGuests] = useState("2");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:00");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const settings = storage.getSettings();
    const tables = storage.getTables();
    const reservations = storage.getReservations();
    const partySize = Number(guests) || 2;

    const matchingTable =
      tables.find((t) => {
        if (t.operationalStatus === "unavailable" || t.capacity < partySize) return false;
        if (seatingPref === "outdoor" && t.seatingType !== "outdoor") return false;
        if (seatingPref === "indoor" && t.seatingType === "outdoor") return false;
        const conflicts = reservations.some(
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
        );
        return !conflicts;
      }) ?? tables.find((t) => t.operationalStatus === "available" && t.capacity >= partySize);

    if (!matchingTable) {
      toast.error("No table available for that slot", {
        description: "Try selecting another time or opening the interactive floor plan.",
      });
      return;
    }

    const ref = `ENS-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const newReservation: Reservation = {
      id: makeId("res"),
      reference: ref,
      tableId: matchingTable.id,
      guestName: guestName.trim(),
      guestEmail: "",
      guestPhone: guestPhone.trim(),
      partySize,
      date,
      time,
      endTime: computeEndTime(date, time, settings.reservationDurationMinutes),
      seatingPreference: seatingPref,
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
      description: `Confirmed ${ref} for ${guestName.trim()} (${partySize} guests) at Table ${matchingTable.number}`,
    });

    setMessage(
      `Confirmed (${ref}) — Table ${matchingTable.number} reserved for ${partySize} guests.`,
    );
    toast.success(`Reservation ${ref} confirmed`, {
      description: `Table ${matchingTable.number} assigned for ${date} at ${time}.`,
    });
    setGuestName("");
    setGuestPhone("");
  };

  return (
    <section id="reservation" className="section-space">
      <div className="site-shell">
        <Reveal className="relative overflow-hidden rounded-xl bg-image lg:min-h-[540px]">
          <img
            src={reservationImage}
            alt="Chef finishing a pasta dish at the table"
            loading="lazy"
            width={1920}
            height={912}
            className="h-72 w-full object-cover lg:absolute lg:inset-0 lg:h-full"
          />
          <div className="pointer-events-none absolute inset-0 hidden bg-banner-shade lg:block" />
          <form
            onSubmit={submit}
            className="relative z-10 m-3 rounded-lg bg-form p-6 text-form-foreground shadow-card sm:p-8 lg:my-8 lg:ml-auto lg:mr-8 lg:w-[440px]"
          >
            <p className="text-label text-form-muted">Reservations</p>
            <h2 className="mt-2 font-display text-4xl">Reserve Your Table</h2>
            <p className="mt-2 text-xs leading-5 text-form-muted">
              Join us for an evening shaped around remarkable food and thoughtful hospitality.
            </p>
            <div className="mt-5 grid gap-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-[10px] font-semibold uppercase text-form-muted">
                  Guest Name
                  <input
                    required
                    type="text"
                    placeholder="Full name"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="form-control"
                  />
                </label>
                <label className="grid gap-1 text-[10px] font-semibold uppercase text-form-muted">
                  Phone
                  <input
                    required
                    type="tel"
                    placeholder="+1 (212)..."
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className="form-control"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-[10px] font-semibold uppercase text-form-muted">
                  Seating
                  <select
                    value={seatingPref}
                    onChange={(e) => setSeatingPref(e.target.value as "indoor" | "outdoor")}
                    className="form-control"
                  >
                    <option value="indoor">Main Dining Room</option>
                    <option value="outdoor">Garden Terrace</option>
                  </select>
                </label>
                <label className="grid gap-1 text-[10px] font-semibold uppercase text-form-muted">
                  Guests
                  <select
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                    className="form-control"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "guest" : "guests"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-[10px] font-semibold uppercase text-form-muted">
                  Date
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="form-control"
                  />
                </label>
                <label className="grid gap-1 text-[10px] font-semibold uppercase text-form-muted">
                  Time
                  <select
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="form-control"
                  >
                    <option value="17:30">5:30 PM</option>
                    <option value="19:00">7:00 PM</option>
                    <option value="20:30">8:30 PM</option>
                    <option value="22:00">10:00 PM</option>
                  </select>
                </label>
              </div>
            </div>
            <ActionButton className="mt-5" size="full" type="submit" text="Confirm Reservation" />
            <div className="mt-3 text-center">
              <Link
                to="/reserve"
                className="text-xs font-semibold text-form-foreground underline underline-offset-4 hover:text-primary"
              >
                Or pick your exact table on the floor plan
              </Link>
            </div>
            {message && (
              <p
                role="status"
                className="mt-3 flex items-center gap-2 text-xs font-medium text-success"
              >
                <Check size={14} />
                {message}
              </p>
            )}
          </form>
        </Reveal>
      </div>
    </section>
  );
}

function CtaBanner() {
  const navigate = useNavigate();
  return (
    <section className="pb-24">
      <div className="site-shell">
        <Reveal className="relative min-h-[430px] overflow-hidden rounded-xl bg-image">
          <img
            src={bannerImage}
            alt="Mushroom pasta in a black bowl"
            loading="lazy"
            width={1810}
            height={768}
            className="absolute inset-0 h-full w-full object-cover object-[65%_center]"
          />
          <div className="absolute inset-0 bg-cta-shade" />
          <div className="relative z-10 flex min-h-[430px] max-w-xl flex-col items-start justify-center px-7 py-12 sm:px-14">
            <p className="mb-4 text-label text-primary">Your table awaits</p>
            <h2 className="font-display text-section leading-[0.94]">
              Let Flavor
              <br />
              Lead the Way
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-6 text-secondary-foreground">
              Experience exceptional flavors and moments that linger long after the last bite.
            </p>
            <ActionButton
              className="mt-7 w-fit"
              onClick={() => void navigate({ to: "/reserve" })}
              text="Book a Table"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  const settings = storage.getSettings();
  return (
    <footer id="contact" className="border-t border-border bg-secondary pb-8 pt-16">
      <div className="site-shell">
        <div className="grid gap-12 border-b border-border pb-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_0.7fr_0.7fr_1.2fr]">
          <div>
            <p className="font-display text-4xl">{settings.name}</p>
            <p className="mt-2 text-xs text-muted-foreground">{settings.tagline}</p>
            <div className="mt-7 flex gap-2">
              {[Instagram, Facebook, X].map((Icon, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="icon"
                  aria-label={["Instagram", "Facebook", "X"][index]}
                >
                  <Icon size={14} />
                </Button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-label text-foreground">{settings.name}</p>
            <div className="mt-5 grid gap-3 text-xs text-muted-foreground">
              {["Home", "Our Menu", "About Us", "Gallery", "Book a Table"].map((item) => (
                <button
                  key={item}
                  className="w-fit hover:text-primary"
                  onClick={() =>
                    scrollTo(
                      item === "Home"
                        ? "home"
                        : item === "Our Menu"
                          ? "menu"
                          : item === "Book a Table"
                            ? "reservation"
                            : item === "Gallery"
                              ? "gallery"
                              : "about",
                    )
                  }
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-label text-foreground">Experience</p>
            <div className="mt-5 grid gap-3 text-xs text-muted-foreground">
              <Link to="/reserve" className="w-fit hover:text-primary">
                Floor Plan Booking
              </Link>
              <Link
                to="/table/$tableId"
                params={{ tableId: "table-1" }}
                className="w-fit hover:text-primary"
              >
                QR Table Menu
              </Link>
              <Link to="/admin" className="w-fit hover:text-primary">
                Operations Dashboard
              </Link>
              <Link to="/admin/orders" className="w-fit hover:text-primary">
                Kitchen Display
              </Link>
            </div>
          </div>
          <div>
            <p className="text-label text-foreground">Connect With Us</p>
            <div className="mt-5 grid gap-4 text-xs leading-5 text-muted-foreground">
              <p className="flex gap-2">
                <MapPin size={14} className="mt-0.5 shrink-0 text-primary" />
                {settings.address},
                <br />
                {settings.city}
              </p>
              <p className="flex gap-2">
                <Clock3 size={14} className="shrink-0 text-primary" />
                Tue–Sun · 5:30 PM–11:00 PM
              </p>
              <a href={`mailto:${settings.email}`} className="hover:text-primary">
                {settings.email}
              </a>
              <a href={`tel:${settings.phone}`} className="hover:text-primary">
                {settings.phone}
              </a>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4 pt-7 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {settings.name}. All rights reserved.
          </p>
          <div className="flex gap-5">
            <span>Privacy Policy</span>
            <span>Terms &amp; Conditions</span>
            <span>Accessibility</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function EnsoCafeLanding() {
  useRestaurantSync();
  return (
    <main className="overflow-hidden bg-background text-foreground">
      <Navbar />
      <Hero />
      <MenuSection />
      <ServiceSection />
      <LuxurySection />
      <ChefsSection />
      <Testimonials />
      <ReservationSection />
      <CtaBanner />
      <Footer />
    </main>
  );
}
