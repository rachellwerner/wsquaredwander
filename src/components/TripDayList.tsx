import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronsDownUp, ChevronsUpDown, Lightbulb, Map as MapIcon, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Activity, ActivityType, Trip } from "@/lib/trips";
import {
  ACTIVITY_META,
  BOOKING_TYPES,
  dayIndexFor,
  daysBetween,
  formatNumericDate,
  formatTime,
  formatWeekdayShort,
  normalizeType,
  portStops,
  type PortStop,
  sortActivities,
  todayIso,
  tripPlace,
  uid,
} from "@/lib/trips";
import { ActivityCard } from "./ActivityCard";
import { PortIcon } from "./booking-icons";
import type { BookingDraft } from "./BookingFields";

// Leaflet touches `window`, so only load the map in the browser.
const TripMap = lazy(() => import("./TripMap"));

type Filter = "all" | ActivityType;
type Status = "all" | "confirmed" | "planning" | "idea";
type View = "summary" | "detail";
const VIEW_KEY = "w2ander:itinerary-view";

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "detail" ? "detail" : "summary";
  } catch {
    return "summary";
  }
}

export function TripDayList({
  trip,
  readOnly,
  onAdd,
  onUpdate,
  onDelete,
  onMove,
  focusId,
  aside,
}: {
  trip: Trip;
  readOnly?: boolean;
  onAdd?: (a: Omit<Activity, "id">) => void;
  onUpdate?: (a: Activity) => void;
  onDelete?: (id: string) => void;
  /** Move an entry to another trip. */
  onMove?: (a: Activity) => void;
  /** Entry to open and scroll to (e.g. picked on the calendar). */
  focusId?: string;
  /** Side panel shown next to the days on wide screens. */
  aside?: ReactNode;
}) {
  const days = useMemo(() => daysBetween(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);
  const [filter, setFilter] = useState<Filter>("all");
  const [status, setStatus] = useState<Status>("all");
  const [view, setViewState] = useState<View>("summary");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState<{ key: string; dayIndex: number; type: ActivityType } | null>(null);
  const [mapDay, setMapDay] = useState<number | null>(null);
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(todayIso());
    setViewState(readView());
  }, []);

  const setView = (v: View) => {
    setViewState(v);
    setOpen({});
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* not saved; fine */
    }
  };

  // Open and scroll to an entry picked elsewhere (the calendar).
  useEffect(() => {
    if (!focusId) return;
    setFilter("all");
    setStatus("all");
    setOpen((o) => ({ ...o, [focusId]: true }));
    const t = setTimeout(() => {
      const el = document.getElementById(`entry-${focusId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.classList.add("ring-2", "ring-primary/50", "rounded-xl");
      setTimeout(() => el?.classList.remove("ring-2", "ring-primary/50"), 1800);
    }, 60);
    return () => clearTimeout(t);
  }, [focusId]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(BOOKING_TYPES.map((t) => [t, 0])) as Record<ActivityType, number>;
    trip.activities.forEach((a) => (c[normalizeType(a.type)] += 1));
    return c;
  }, [trip.activities]);
  const confirmedCount = useMemo(() => trip.activities.filter((a) => a.confirmed).length, [trip.activities]);
  const ideaCount = useMemo(() => trip.activities.filter((a) => !a.confirmed && a.idea).length, [trip.activities]);
  const ports = useMemo(() => portStops(trip), [trip]);

  if (days.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card/50 p-10 text-center">
        <p className="text-muted-foreground">Add trip dates to start building your day-by-day plan.</p>
      </div>
    );
  }

  /** Hotels and cruises live on their check-in / embark day. */
  const placeOnDay = (d: BookingDraft, fallback: number) => {
    if ((d.type === "hotel" || d.type === "cruise") && d.checkIn) {
      const i = dayIndexFor(trip, d.checkIn);
      if (i >= 0) return i;
    }
    return fallback;
  };

  const startAdd = (dayIndex: number) => {
    setAdding({ key: uid(), dayIndex, type: filter === "all" ? "activity" : filter });
  };

  const isOpen = (id: string) => open[id] ?? view === "detail";
  const matching = (a: Activity) =>
    (filter === "all" || normalizeType(a.type) === filter) &&
    (status === "all" ||
      (status === "confirmed" && !!a.confirmed) ||
      (status === "planning" && !a.confirmed) ||
      (status === "idea" && !a.confirmed && !!a.idea));
  const filtering = filter !== "all" || status !== "all";
  const visibleDays = days
    .map((date, dayIndex) => ({
      date,
      dayIndex,
      items: sortActivities(trip.activities.filter((a) => a.dayIndex === dayIndex && matching(a))),
      // A cruise's port of call shows on its own day (the cruise itself lives on embark day).
      stops: ports.filter((p) => p.dayIndex === dayIndex && matching(p.cruise) && p.cruise.dayIndex !== dayIndex),
    }))
    .filter((d) => !filtering || d.items.length > 0 || d.stops.length > 0 || adding?.dayIndex === d.dayIndex);

  const showEntry = (id: string) => {
    setOpen((o) => ({ ...o, [id]: true }));
    setTimeout(() => document.getElementById(`entry-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 40);
  };

  const list = (
    <div className="min-w-0">
      {/* Row 1: kind of entry. Row 2: booking status (left) and summary/detail (right). */}
      <div className="mb-6 flex flex-col gap-2.5">
        <div
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Type"
        >
          <FilterChip on={filter === "all"} onClick={() => setFilter("all")} label="All" count={trip.activities.length} />
          {BOOKING_TYPES.filter((t) => counts[t] > 0 || filter === t).map((t) => (
            <FilterChip
              key={t}
              on={filter === t}
              onClick={() => setFilter(filter === t ? "all" : t)}
              label={ACTIVITY_META[t].plural}
              count={counts[t]}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <div
            className="flex min-w-0 flex-1 rounded-[10px] border p-[3px] text-[13px] sm:inline-flex sm:flex-none"
            role="group"
            aria-label="Booking status"
          >
            {(
              [
                ["all", "All", null],
                ["confirmed", "Confirmed", confirmedCount],
                ["planning", "Planning", trip.activities.length - confirmedCount],
                ["idea", "Ideas", ideaCount],
              ] as const
            ).map(([v, label, n]) => (
              <button
                key={v}
                type="button"
                aria-pressed={status === v}
                onClick={() => setStatus(v)}
                className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 transition-colors sm:flex-none sm:px-3 ${
                  status === v ? "bg-primary font-medium text-primary-foreground" : "text-accent hover:text-foreground"
                }`}
              >
                {v === "idea" && <Lightbulb className="h-3.5 w-3.5" fill="currentColor" />}
                {label}
                {n !== null && <span className="hidden tabular-nums opacity-80 sm:inline">{n}</span>}
              </button>
            ))}
          </div>

          <div className="inline-flex shrink-0 rounded-[10px] border p-[3px] text-[13px]" role="group" aria-label="View">
            {(
              [
                ["summary", "Summary", ChevronsDownUp],
                ["detail", "Detail", ChevronsUpDown],
              ] as const
            ).map(([v, label, Icon]) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                aria-label={label}
                title={label}
                onClick={() => setView(v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-colors sm:px-3 ${
                  view === v ? "bg-primary font-medium text-primary-foreground" : "text-accent hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtering && visibleDays.length === 0 && (
        <div className="rounded-xl border border-dashed bg-card/50 p-10 text-center text-sm text-muted-foreground">
          {status === "all"
            ? `No ${filter === "all" ? "entries" : ACTIVITY_META[filter].plural.toLowerCase()} yet.`
            : `${status === "idea" ? "No ideas" : `Nothing ${status === "confirmed" ? "confirmed" : "still in planning"}`}${
                filter === "all" ? "" : ` in ${ACTIVITY_META[filter].plural.toLowerCase()}`
              }.`}
          {!readOnly && filter !== "all" && status === "all" && (
            <div className="mt-4">
              <Button size="sm" variant="outline" onClick={() => startAdd(0)}>
                <Plus className="mr-1 h-4 w-4" /> Add {ACTIVITY_META[filter].label.toLowerCase()}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className={filtering ? "space-y-6" : "space-y-8"}>
        {visibleDays.map(({ date, dayIndex, items, stops }) => {
          const isToday = todayIso(date) === today;
          const newHere = adding?.dayIndex === dayIndex ? adding : null;
          const allForMap = sortActivities(trip.activities.filter((a) => a.dayIndex === dayIndex));
          const dayPlanning = allForMap.filter((a) => !a.confirmed);
          const dayIdeas = dayPlanning.filter((a) => a.idea).length;
          const summary = [
            `${allForMap.length} ${allForMap.length === 1 ? "entry" : "entries"}`,
            dayPlanning.length ? `${dayPlanning.length} planning` : "",
            dayIdeas ? `${dayIdeas} ${dayIdeas === 1 ? "idea" : "ideas"}` : "",
          ]
            .filter(Boolean)
            .join(", ");
          const empty = items.length === 0 && stops.length === 0 && !newHere;

          return (
            <section key={dayIndex} id={`day-${dayIndex + 1}`} className="scroll-mt-28">
              <div className="mb-2 flex items-end justify-between gap-3 px-1">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <h3 className="text-xl font-medium leading-none tracking-tight">Day {dayIndex + 1}</h3>
                  <span className="text-sm tabular-nums text-accent">
                    {formatWeekdayShort(date)} {formatNumericDate(date)}
                  </span>
                  {isToday && (
                    <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">Today</span>
                  )}
                  {allForMap.length > 0 && <span className="hidden text-[13px] text-muted-foreground sm:inline">{summary}</span>}
                </div>
                <div className="flex shrink-0 gap-1">
                  {filter === "all" && allForMap.length > 0 && (
                    <Button
                      size="sm"
                      variant={mapDay === dayIndex ? "secondary" : "ghost"}
                      onClick={() => setMapDay(mapDay === dayIndex ? null : dayIndex)}
                      aria-label="Show map for this day"
                      className="text-accent"
                    >
                      <MapIcon className="h-4 w-4 sm:mr-1" />
                      <span className="hidden sm:inline">Map</span>
                    </Button>
                  )}
                  {!readOnly && (
                    <Button size="sm" variant="outline" onClick={() => startAdd(dayIndex)} disabled={!!adding}>
                      <Plus className="mr-1 h-4 w-4" /> Add
                    </Button>
                  )}
                </div>
              </div>

              {mapDay === dayIndex && filter === "all" && (
                <div className="mb-3">
                  <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-secondary" />}>
                    <TripMap
                      activities={allForMap}
                      near={tripPlace(trip)}
                      onPinned={readOnly ? undefined : onUpdate}
                      className="h-64 sm:h-80"
                    />
                  </Suspense>
                </div>
              )}

              {empty ? (
                <div className="rounded-2xl border border-dashed px-4 py-4 text-center text-sm text-muted-foreground">
                  Nothing planned yet.
                </div>
              ) : (
                <ul className="divide-y divide-secondary overflow-hidden rounded-2xl border bg-card">
                  {stops.map((s) => (
                    <li key={`${s.cruise.id}-${s.port.date}`}>
                      <PortStopRow stop={s} onOpen={() => showEntry(s.cruise.id)} />
                    </li>
                  ))}
                  {items.map((a) => (
                    <li key={a.id} id={`entry-${a.id}`} className="scroll-mt-28 transition-shadow">
                      <ActivityCard
                        inList
                        activity={a}
                        people={trip.people}
                        tripId={trip.id}
                        readOnly={readOnly}
                        expanded={isOpen(a.id)}
                        onExpandedChange={(o) => setOpen((m) => ({ ...m, [a.id]: o }))}
                        onSave={readOnly ? undefined : (d) => onUpdate?.({ ...(d as Activity), id: a.id, dayIndex: placeOnDay(d, a.dayIndex) })}
                        onToggleConfirmed={readOnly ? undefined : (c) => onUpdate?.({ ...a, confirmed: c, idea: c ? undefined : a.idea })}
                        onToggleIdea={readOnly ? undefined : (i) => onUpdate?.({ ...a, idea: i || undefined })}
                        onMove={readOnly || !onMove ? undefined : () => onMove(a)}
                        onDelete={
                          readOnly
                            ? undefined
                            : () => {
                                if (window.confirm(`Delete “${a.title}”?`)) onDelete?.(a.id);
                              }
                        }
                      />
                    </li>
                  ))}
                  {newHere && (
                    <li className="p-2">
                      <ActivityCard
                        key={newHere.key}
                        activity={{ type: newHere.type, title: "", dayIndex }}
                        people={trip.people}
                        tripId={trip.id}
                        startEditing
                        onSave={(d) => {
                          const { id: _none, ...rest } = d;
                          onAdd?.({ ...rest, dayIndex: placeOnDay(d, dayIndex) });
                          setAdding(null);
                        }}
                        onCancelNew={() => setAdding(null)}
                      />
                    </li>
                  )}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );

  if (!aside) return list;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:gap-10">
      {list}
      <aside className="hidden lg:block">
        <div className="sticky top-32 space-y-4">{aside}</div>
      </aside>
    </div>
  );
}

function FilterChip({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      onClick={onClick}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13px] transition-colors ${
        on ? "border-primary bg-primary font-medium text-primary-foreground" : "border-input text-foreground hover:bg-secondary"
      }`}
    >
      {label}
      <span className="tabular-nums opacity-70">{count}</span>
    </button>
  );
}

/** A cruise's port of call on its day: read-only, links back to the cruise entry. */
function PortStopRow({ stop, onOpen }: { stop: PortStop; onOpen: () => void }) {
  const { cruise, port } = stop;
  const time = [formatTime(port.arrive), formatTime(port.depart)].filter(Boolean).join(" – ");
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-2.5 py-3 pl-2 pr-4 text-left transition-colors hover:bg-secondary/50 sm:gap-3 sm:pl-3"
    >
      <span className="h-6 w-6 shrink-0" />
      <span className="hidden w-[4.5rem] shrink-0 sm:block" />
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${ACTIVITY_META.cruise.bg} ${ACTIVITY_META.cruise.fg}`}>
        <PortIcon className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[15px] font-medium leading-snug">Port: {port.port}</span>
          {time && <span className="text-xs tabular-nums text-muted-foreground">{time}</span>}
        </span>
        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
          {[cruise.title, port.allAboard && `All aboard ${formatTime(port.allAboard)}`].filter(Boolean).join(" · ")}
        </span>
      </span>
    </button>
  );
}
