import { Anchor, Car, Hotel, Plane, Ship, Sparkles, UtensilsCrossed } from "lucide-react";
import type { ActivityType } from "@/lib/trips";

/** One simple icon per kind of entry (shared by cards, filters, calendar and pickers). */
export const BOOKING_ICONS: Record<ActivityType, typeof Plane> = {
  airfare: Plane,
  transportation: Car,
  hotel: Hotel,
  cruise: Ship,
  meal: UtensilsCrossed,
  activity: Sparkles,
};

/** Marks a cruise's port of call. */
export const PortIcon = Anchor;
