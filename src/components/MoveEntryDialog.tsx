// Pick another trip to move an itinerary entry to (e.g. from the main trip to a linked trip).
import { useEffect, useState } from "react";
import { ArrowRightLeft, GitBranch } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { daysBetween, formatShortDate, todayIso, type Activity, type Trip } from "@/lib/trips";

/** Where the entry lands in `to`, in words. */
function landing(from: Trip, to: Trip, a: Activity) {
  const fromDays = daysBetween(from.startDate, from.endDate).map((d) => todayIso(d));
  const toDays = daysBetween(to.startDate, to.endDate);
  const iso = a.checkIn || fromDays[a.dayIndex];
  if (!toDays.length) return "Goes on day 1 (this trip has no dates yet)";
  const i = iso ? toDays.findIndex((d) => todayIso(d) === iso) : -1;
  const label = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  if (i >= 0) return `Same day: ${label(toDays[i]!)}`;
  const last = toDays[toDays.length - 1]!;
  return iso && iso > todayIso(last)
    ? `Outside its dates, goes on the last day (${label(last)})`
    : `Outside its dates, goes on the first day (${label(toDays[0]!)})`;
}

export function MoveEntryDialog({
  activity,
  from,
  trips,
  onOpenChange,
  onMove,
}: {
  activity: Activity | null;
  from: Trip;
  /** Trips the person can edit, other than `from`. */
  trips: Trip[];
  onOpenChange: (open: boolean) => void;
  onMove: (toTripId: string) => Promise<void>;
}) {
  const [to, setTo] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const familyId = from.parentTripId || from.id;
  const ordered = [...trips].sort((a, b) => {
    const fa = a.id === familyId || a.parentTripId === familyId ? 0 : 1;
    const fb = b.id === familyId || b.parentTripId === familyId ? 0 : 1;
    return fa - fb || (a.startDate || "9").localeCompare(b.startDate || "9");
  });

  useEffect(() => {
    if (activity) setTo(ordered[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity]);

  const target = ordered.find((t) => t.id === to);

  return (
    <Dialog open={!!activity} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Move to another trip</DialogTitle>
          <DialogDescription>
            Moves <span className="font-medium text-foreground">{activity?.title}</span> out of {from.title}. It keeps its
            details and stays on the same date when the other trip covers it.
          </DialogDescription>
        </DialogHeader>

        {ordered.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            There’s no other trip you can edit.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border" role="radiogroup" aria-label="Trip">
            {ordered.map((t) => {
              const on = t.id === to;
              const family = t.id === familyId || t.parentTripId === familyId;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setTo(t.id)}
                    className={`flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors ${
                      on ? "bg-primary/5" : "hover:bg-secondary/60"
                    }`}
                  >
                    <span
                      className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        on ? "border-primary" : "border-muted-foreground/50"
                      }`}
                    >
                      {on && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span className="truncate">{t.title}</span>
                        {family && <GitBranch className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Linked" />}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {t.startDate ? `${formatShortDate(t.startDate)} – ${formatShortDate(t.endDate || t.startDate)}` : "Dates TBD"}
                      </span>
                      {on && activity && <span className="mt-0.5 block text-xs text-primary">{landing(from, t, activity)}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {activity && (activity.who?.length ?? 0) > 0 && target && (
          <p className="text-xs text-muted-foreground">Who’s going is kept for people who are also on {target.title}.</p>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!to || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onMove(to);
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            <ArrowRightLeft className="mr-1.5 h-4 w-4" /> Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
