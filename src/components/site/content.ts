// All text on the public website, in one place. Edit wording here; the
// pages only lay it out. Shop name, phone and address come from COMPANY.
import { COMPANY } from "@/components/brand/BrandLogo";

export { COMPANY };

/** Pakistani mobile number in international form for WhatsApp and tel: links. */
export const PHONE_INTL = "923240744007";
export const PHONE_LINK = `tel:+${PHONE_INTL}`;
export const WHATSAPP_LINK = `https://wa.me/${PHONE_INTL}`;
export const whatsappWith = (message: string) => `${WHATSAPP_LINK}?text=${encodeURIComponent(message)}`;
export const MAP_QUERY = "Phalia Road, Near Total Petrol Pump, Mandi Bahauddin, Pakistan";

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export type ServiceKey = "sliding" | "doors" | "glass" | "shopfront" | "jali" | "partition";

export const SERVICES: Array<{ key: ServiceKey; title: string; short: string; points: string[] }> = [
  {
    key: "sliding",
    title: "Aluminium Sliding Windows",
    short: "Two-pala sliding windows made to your exact size, with smooth rails and the glass of your choice.",
    points: ["Made to measure for every opening", "Natural and coloured aluminium finishes", "Single or double glass", "Optional jali (mosquito net)"],
  },
  {
    key: "doors",
    title: "Aluminium Doors",
    short: "Strong aluminium doors for homes, bathrooms, kitchens and shops, with plain or frosted glass.",
    points: ["Front, bathroom and kitchen doors", "Plain, frosted or coloured glass panels", "Handles and locks fitted", "Clean finish that does not rust"],
  },
  {
    key: "glass",
    title: "Glass Cutting & Supply",
    short: "Clear, tinted, reflective and frosted glass, cut to size for windows, doors, tables and shelves.",
    points: ["Cut to your exact size", "Different thicknesses for every job", "Clear, tinted, reflective and frosted", "Pieces counted and priced by square foot"],
  },
  {
    key: "shopfront",
    title: "Shop Fronts",
    short: "Large glass shop fronts with aluminium framing and doors that make your shop look its best.",
    points: ["Large fixed glass panels", "Aluminium framing and doors", "Strong glass for big openings", "Neat finish for shops and showrooms"],
  },
  {
    key: "jali",
    title: "Jali (Mosquito Net)",
    short: "Jali frames sized to your window pala, so you get fresh air without the insects.",
    points: ["Same size as the window pala", "Aluminium jali frame", "Added to any sliding window", "Easy to clean"],
  },
  {
    key: "partition",
    title: "Glass Partitions",
    short: "Office cabins and room partitions in aluminium and glass for a clean, open look.",
    points: ["Office cabins and counters", "Clear or frosted glass", "Aluminium framing", "Opens up small spaces"],
  },
];

export const STEPS = [
  { title: "Share your sizes", text: "Send us the width and height of each window or door, or ask us to come and measure." },
  { title: "Get your quotation", text: "Our system works out every profile and piece of glass, so you get an exact price, not a guess." },
  { title: "We cut and make", text: "Profiles and glass are cut to size in our workshop by our own team." },
  { title: "Fitting at your place", text: "We deliver and fit the work at your home, shop or office." },
];

export const REASONS = [
  { title: "Exact quotations", text: "Every quotation is worked out from your sizes: each profile, each cut and each piece of glass." },
  { title: "Chawla Aluminium profiles", text: "We work with Chawla aluminium profiles in different colours and gauges." },
  { title: "Glass and aluminium under one roof", text: "Glass cutting, aluminium work and fitting from one shop. No running around." },
  { title: "Clear bills", text: "A proper quotation before work and a clear invoice after, so you always know what you pay for." },
];
