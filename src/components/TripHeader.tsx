import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { Trip } from "@/lib/trips";
import { tripLengthDays } from "@/lib/trips";
import { firstName } from "@/lib/members";

function shortDate(iso: string, withYear: boolean) {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
}

/** "Apr 9 to Apr 17, 2027, 9 days" */
function dateLine(trip: Trip, days: number) {
  if (!trip.startDate) return "";
  const sameYear = trip.endDate && trip.startDate.slice(0, 4) === trip.endDate.slice(0, 4);
  const range = trip.endDate
    ? `${shortDate(trip.startDate, !sameYear)} to ${shortDate(trip.endDate, true)}`
    : shortDate(trip.startDate, true);
  return days > 0 ? `${range}, ${days} ${days === 1 ? "day" : "days"}` : range;
}

/** A faint ridge line along the bottom of the header: the only picture on the page. */
function Ridge() {
  return (
    <svg
      viewBox="0 0 1280 120"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28"
      aria-hidden
    >
      <path
        d="M0 80 L140 52 L260 70 L400 34 L520 62 L660 40 L800 72 L940 30 L1080 58 L1180 44 L1280 60 L1280 120 L0 120Z"
        fill="var(--ridge-1)"
      />
      <path
        d="M0 98 C200 80 340 104 520 88 C700 72 860 100 1040 84 C1140 76 1220 86 1280 82 L1280 120 L0 120Z"
        fill="var(--ridge-2)"
      />
    </svg>
  );
}

export function TripHeader({
  trip,
  showBack,
  backLabel = "All trips",
  actions,
}: {
  trip: Trip;
  showBack?: boolean;
  backLabel?: string;
  actions?: React.ReactNode;
}) {
  const days = tripLengthDays(trip);
  const shown = trip.people.slice(0, 2);
  const more = trip.people.length - shown.length;
  const line = [dateLine(trip, days), trip.destination].filter(Boolean).join(", ");

  return (
    <div className="relative overflow-hidden border-b bg-header-band">
      <Ridge />
      <div className="relative mx-auto max-w-6xl px-4 pb-5 pt-3 sm:px-6 sm:pb-6 sm:pt-4">
        {showBack && (
          <Link
            to="/"
            className="-ml-1 mb-1 inline-flex items-center gap-0.5 rounded-md py-1 pr-1 text-[13px] text-accent transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" /> {backLabel}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1">
            <h1 className="font-serif text-[2.5rem] leading-none sm:text-[3.25rem]">{trip.title || "Untitled trip"}</h1>
            {line && <p className="text-[13px] text-accent sm:text-[15px]">{line}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {trip.people.length > 0 && (
              <div
                className="mr-1 flex items-center gap-2"
                title={trip.people.map((p) => firstName(p.name)).join(", ")}
              >
                <div className="flex">
                  {shown.map((p, i) => (
                    <span
                      key={p.memberId}
                      className={`flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-header-band text-xs font-medium ${
                        i === 0 ? "bg-primary text-primary-foreground" : "-ml-2 bg-accent text-accent-foreground"
                      }`}
                    >
                      {firstName(p.name).slice(0, 1).toUpperCase()}
                    </span>
                  ))}
                  {more > 0 && (
                    <span className="-ml-2 flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-header-band bg-input text-[11px] font-medium text-foreground">
                      +{more}
                    </span>
                  )}
                </div>
                <span className="text-[13px]">
                  {trip.people.length} {trip.people.length === 1 ? "traveler" : "travelers"}
                </span>
              </div>
            )}
            {actions}
          </div>
        </div>
      </div>
    </div>
  );
}
