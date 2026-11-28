// Linked trips: a main trip everyone shares, plus smaller trips for part of the group
// that split off from it or join it. The strip shows the family on every trip page;
// "Total trip" lays the chosen trips side by side (itinerary and calendar).
import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { CalendarRange, GitBranch, ListChecks, Plus } from "lucide-react";
import { ActivityCard } from "@/components/ActivityCard";
import { TripCalendar } from "@/components/TripCalendar";
import { firstName } from "@/lib/members";
import {
  daysBetween,
  formatDayLabel,
  formatShortDate,
  linkSummary,
  sortActivities,
  todayIso,
  type Activity,
  type Trip,
} from "@/lib/trips";

/** Main trip in a neutral tone; linked trips get their own colors. */
const MAIN_COLOR = "color-mix(in oklch, var(--muted-foreground) 80%, var(--foreground))";
const LINK_COLORS = ["oklch(0.6 0.13 255)", "oklch(0.62 0.12 160)", "oklch(0.66 0.14 50)", "oklch(0.6 0.13 320)", "oklch(0.62 0.1 200)"];

export function tripColor(family: Trip[], trip: Trip) {
  if (!trip.parentTripId) return MAIN_COLOR;
  const linked = family.filter((t) => t.parentTripId);
  return LINK_COLORS[Math.max(0, linked.findIndex((t) => t.id === trip.id)) % LINK_COLORS.length]!;
}

const shortDay = (iso: string) =>
  iso ? new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
const range = (t: Trip) =>
  !t.startDate ? "Dates TBD" : t.endDate && t.endDate !== t.startDate ? `${shortDay(t.startDate)} – ${shortDay(t.endDate)}` : shortDay(t.startDate);
const names = (t: Trip) => t.people.map((p) => firstName(p.name)).join(", ");

/** The family of trips at the top of a trip page. */
export function LinkedTripsStrip({
  family,
  main,
  current,
  onAddLinked,
}: {
  family: Trip[];
  main: Trip | null;
  current: Trip;
  onAddLinked?: () => void;
}) {
  if (family.length < 2) {
    if (!onAddLinked || current.parentTripId) return null;
    return (
      <button
        type="button"
        onClick={onAddLinked}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <GitBranch className="h-4 w-4" /> Add a linked trip
        <span className="font-normal text-muted-foreground">— for part of the group splitting off or joining</span>
      </button>
    );
  }
  return (
    <div className="rounded-xl border bg-card/80">
      <ul className="divide-y">
        {family.map((t) => {
          const here = t.id === current.id;
          return (
            <li key={t.id}>
              <Link
                to="/trip/$tripId"
                params={{ tripId: t.id }}
                className={`flex items-center gap-2.5 px-3 py-2 text-sm transition-colors ${
                  here ? "bg-primary/5" : "hover:bg-secondary/60"
                } ${t.parentTripId ? "pl-7" : ""}`}
              >
                {t.parentTripId && <span className="-ml-4 text-muted-foreground">↳</span>}
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: tripColor(family, t) }} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${here ? "font-semibold" : "font-medium"}`}>
                    {t.title}
                    {!t.parentTripId && (
                      <span className="ml-1.5 rounded-full bg-secondary px-1.5 py-0.5 align-middle text-[10px] font-semibold text-muted-foreground">
                        Main
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {range(t)}
                    {t.parentTripId ? ` · ${linkSummary(main, t)}` : ""}
                    {t.people.length ? ` · ${names(t)}` : ""}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {onAddLinked && (
        <div className="border-t px-3 py-1.5">
          <button type="button" onClick={onAddLinked} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <Plus className="h-3.5 w-3.5" /> Add a linked trip
          </button>
        </div>
      )}
    </div>
  );
}

/** Day offset of `iso` from `from` (both YYYY-MM-DD). */
function offset(from: string, iso: string) {
  return Math.round((new Date(iso + "T00:00:00").getTime() - new Date(from + "T00:00:00").getTime()) / 86_400_000);
}

const SEP = "|";

/** The chosen trips side by side: who's where, then a merged itinerary or calendar. */
export function TotalTripView({ family, main }: { family: Trip[]; main: Trip | null }) {
  const navigate = useNavigate();
  const dated = family.filter((t) => t.startDate);
  const [picked, setPicked] = useState<string[]>(() => dated.map((t) => t.id));
  const [view, setView] = useState<"itinerary" | "calendar">("itinerary");
  const chosen = dated.filter((t) => picked.includes(t.id));

  const start = chosen.reduce((m, t) => (!m || t.startDate < m ? t.startDate : m), "");
  const end = chosen.reduce((m, t) => {
    const e = t.endDate || t.startDate;
    return !m || e > m ? e : m;
  }, "");
  const days = useMemo(() => (start && end ? daysBetween(start, end) : []), [start, end]);
  const isoDays = days.map((d) => todayIso(d));

  // Every entry, placed on the shared day list and tagged with its trip.
  const entries = useMemo(
    () =>
      chosen.flatMap((t) =>
        t.activities.map((a) => ({ trip: t, a, day: offset(start, t.startDate) + a.dayIndex })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chosen.map((t) => t.id + t.activities.length).join(), start],
  );

  // Where linked trips leave or rejoin the main trip.
  const events = useMemo(() => {
    const out: { day: number; text: string; color: string; kind: "split" | "join" }[] = [];
    for (const t of chosen) {
      if (!t.parentTripId || !main?.startDate) continue;
      const color = tripColor(family, t);
      const tEnd = t.endDate || t.startDate;
      if (t.startDate < main.startDate) {
        out.push({ day: offset(start, tEnd) + 1, text: `${t.title} joins the main trip`, color, kind: "join" });
      } else {
        out.push({ day: offset(start, t.startDate), text: `${t.title} splits off`, color, kind: "split" });
        if (main.endDate && tEnd < main.endDate)
          out.push({ day: offset(start, tEnd) + (tEnd === t.startDate ? 0 : 1), text: `${t.title} back with everyone`, color, kind: "join" });
      }
    }
    return out;
  }, [chosen, main, family, start]);

  const merged: Trip | null = useMemo(() => {
    if (!start) return null;
    return {
      id: "total",
      title: chosen.length === 1 ? chosen[0]!.title : "Total trip",
      destination: main?.destination ?? "",
      startDate: start,
      endDate: end,
      people: [],
      activities: entries.map(({ trip, a, day }) => ({
        ...a,
        id: `${trip.id}${SEP}${a.id}`,
        dayIndex: day,
        title: trip.parentTripId && chosen.length > 1 ? `${trip.title}: ${a.title}` : a.title,
      })),
    };
  }, [entries, start, end, chosen, main]);

  if (dated.length < 2) {
    return (
      <div className="rounded-xl border border-dashed bg-card/50 p-10 text-center text-sm text-muted-foreground">
        Give the linked trips dates to see them together.
      </div>
    );
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const open = (tripId: string, activityId?: string) =>
    navigate({ to: "/trip/$tripId", params: { tripId }, search: activityId ? { focus: activityId } : {} });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trips to include">
          {dated.map((t) => {
            const on = picked.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-opacity ${
                  on ? "bg-card" : "bg-card opacity-45"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: tripColor(family, t) }} />
                {t.parentTripId ? t.title : "Main trip"}
              </button>
            );
          })}
        </div>
        <div className="inline-flex rounded-[10px] border bg-card p-0.5 text-xs font-medium" role="group" aria-label="View">
          {(
            [
              ["itinerary", "Itinerary", ListChecks],
              ["calendar", "Calendar", CalendarRange],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {chosen.length === 0 || !merged ? (
        <div className="rounded-xl border border-dashed bg-card/50 p-10 text-center text-sm text-muted-foreground">
          Pick at least one trip above.
        </div>
      ) : (
        <>
          {/* Who's where: one row per trip */}
          <div className="mb-8 overflow-x-auto rounded-xl border bg-card">
            <div
              className="grid text-xs"
              style={{ gridTemplateColumns: `9.5rem repeat(${days.length}, minmax(3.25rem, 1fr))`, minWidth: `calc(9.5rem + ${days.length * 3.25}rem)` }}
            >
              <div className="sticky left-0 z-10 border-b bg-card" />
              {days.map((d, i) => (
                <div key={i} className="border-b px-1 py-1.5 text-center text-muted-foreground">
                  {d.toLocaleDateString(undefined, { weekday: "short" })}
                  <span className="block font-serif text-sm text-foreground">{d.getDate()}</span>
                </div>
              ))}
              {chosen.map((t) => {
                const from = offset(start, t.startDate);
                const len = offset(t.startDate, t.endDate || t.startDate) + 1;
                const color = tripColor(family, t);
                return (
                  <div key={t.id} className="contents">
                    <button
                      type="button"
                      onClick={() => open(t.id)}
                      className="sticky left-0 z-10 flex items-center gap-1.5 truncate border-b bg-card px-2.5 py-2 text-left font-medium hover:underline"
                    >
                      <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: color }} />
                      <span className="truncate">{t.parentTripId ? t.title : "Main trip"}</span>
                    </button>
                    <div className="grid border-b py-1.5" style={{ gridColumn: `2 / -1`, gridTemplateColumns: "subgrid" }}>
                      <div
                        className="mx-0.5 flex h-7 items-center truncate rounded-md px-2 font-semibold"
                        title={`${t.title} · ${range(t)}${t.people.length ? ` · ${names(t)}` : ""}`}
                        style={{
                          gridColumn: `${from + 1} / span ${len}`,
                          background: `color-mix(in oklch, ${color} 18%, var(--card))`,
                          color: `color-mix(in oklch, ${color} 70%, var(--foreground))`,
                          borderLeft: `3px solid ${color}`,
                        }}
                      >
                        <span className="truncate">{t.people.length === 0 ? "" : t.people.length > 4 ? "Everyone" : names(t)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {view === "calendar" ? (
            <TripCalendar
              trip={merged}
              onSelect={(a) => {
                const [tripId, activityId] = a.id.split(SEP);
                if (tripId && activityId) open(tripId, activityId);
              }}
            />
          ) : (
            <div className="space-y-9">
              {days.map((date, i) => {
                const todays = chosen
                  .map((t) => ({ t, items: sortActivities(entries.filter((e) => e.trip.id === t.id && e.day === i).map((e) => e.a)) }))
                  .filter((x) => x.items.length > 0);
                const here = events.filter((e) => e.day === i);
                if (todays.length === 0 && here.length === 0) return null;
                return (
                  <section key={i}>
                    <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b pb-2">
                      <div>
                        <div className="text-xs font-medium uppercase tracking-[0.18em] text-accent">Day {i + 1}</div>
                        <h3 className="font-serif text-lg font-medium sm:text-xl">{formatDayLabel(date)}</h3>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {here.map((e, j) => (
                          <span
                            key={j}
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{ background: `color-mix(in oklch, ${e.color} 15%, var(--card))`, color: `color-mix(in oklch, ${e.color} 75%, var(--foreground))` }}
                          >
                            {e.kind === "split" ? "⑂ " : "⇥ "}
                            {e.text}
                          </span>
                        ))}
                      </div>
                    </div>
                    {todays.length === 0 ? (
                      <div className="rounded-lg border border-dashed bg-card/40 px-4 py-3 text-center text-sm text-muted-foreground">
                        Nothing planned yet.
                      </div>
                    ) : (
                      <div className={todays.length > 1 ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : ""}>
                        {todays.map(({ t, items }) => {
                          const color = tripColor(family, t);
                          return (
                            <div
                              key={t.id}
                              className={todays.length > 1 ? "rounded-xl border p-2.5" : ""}
                              style={
                                todays.length > 1
                                  ? {
                                      background: `color-mix(in oklch, ${color} 6%, var(--card))`,
                                      borderColor: `color-mix(in oklch, ${color} 30%, var(--border))`,
                                    }
                                  : undefined
                              }
                            >
                              {(todays.length > 1 || chosen.length > 1) && (
                                <button
                                  type="button"
                                  onClick={() => open(t.id)}
                                  className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                                  style={{ color: `color-mix(in oklch, ${color} 75%, var(--foreground))` }}
                                >
                                  <span className="h-2 w-2 rounded-[2px]" style={{ background: color }} />
                                  {t.parentTripId ? t.title : "Main trip"}
                                  {todays.length > 1 && t.people.length > 0 && (
                                    <span className="font-normal text-muted-foreground">· {names(t)}</span>
                                  )}
                                </button>
                              )}
                              <div className="space-y-2">
                                {items.map((a: Activity) => (
                                  <ActivityCard key={a.id} activity={a} people={t.people} readOnly defaultExpanded={false} />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            {formatShortDate(start)} – {formatShortDate(end)}. To change something, open its trip (tap a trip name).
          </p>
        </>
      )}
    </div>
  );
}
