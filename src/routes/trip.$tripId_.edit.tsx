import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Download, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTrip, useTripPeopleAdmin, useTrips } from "@/lib/use-trips";
import { useMembers } from "@/lib/use-members";
import { initials } from "@/lib/members";
import type { Trip } from "@/lib/trips";
import { downloadTripFile } from "@/lib/use-import";

export const Route = createFileRoute("/trip/$tripId_/edit")({
  ssr: false,
  component: TripEdit,
});

type Details = Pick<Trip, "title" | "startDate" | "endDate">;

function TripEdit() {
  const { tripId } = Route.useParams();
  const navigate = useNavigate();
  const { trip, ready, canEdit, isAdmin, isPlanner, updateTrip } = useTrip(tripId);

  // Edit a local copy and save shortly after typing stops.
  const [draft, setDraft] = useState<Details | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Partial<Details>>({});

  useEffect(() => {
    if (trip && !draft) {
      setDraft({
        title: trip.title,
        startDate: trip.startDate,
        endDate: trip.endDate,
      });
    }
  }, [trip, draft]);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (Object.keys(pending.current).length) {
      updateTrip(pending.current);
      pending.current = {};
    }
  };
  // Save anything still pending when leaving the page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), []);

  const set = <K extends keyof Details>(k: K, v: Details[K]) => {
    setDraft((d) => (d ? { ...d, [k]: v } : d));
    pending.current = { ...pending.current, [k]: v };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  };

  if (!ready) return null;
  if (!trip || !canEdit || !draft) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6 text-center">
        <div>
          <p className="mb-4 text-muted-foreground">
            {trip && !canEdit ? "You can view this trip but not edit it." : "Trip not found."}
          </p>
          <Link to="/">
            <Button variant="outline">Back to trips</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/trip/$tripId"
            params={{ tripId: trip.id }}
            onClick={flush}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to trip
          </Link>
          <Button
            onClick={() => {
              flush();
              navigate({ to: "/trip/$tripId", params: { tripId: trip.id } });
            }}
          >
            <Check className="mr-1 h-4 w-4" /> Done
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="mb-1 font-serif text-3xl font-medium">Trip details</h1>
        <p className="mb-8 text-muted-foreground">Changes save automatically.</p>

        <div className="space-y-6">
          <div>
            <Label htmlFor="title" className="mb-1.5 block">
              Trip
            </Label>
            <Input id="title" value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Ireland 2027" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="start" className="mb-1.5 block">
                Start date
              </Label>
              <Input id="start" type="date" value={draft.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="end" className="mb-1.5 block">
                End date
              </Label>
              <Input
                id="end"
                type="date"
                value={draft.endDate}
                min={draft.startDate || undefined}
                onChange={(e) => set("endDate", e.target.value)}
              />
            </div>
          </div>
        </div>

        {isPlanner && <LinkedTo trip={trip} onChange={(parentTripId) => updateTrip({ parentTripId })} />}

        <TripPeople trip={trip} manage={isPlanner} isAdmin={isAdmin} />

        <section className="mt-12 border-t pt-8">
          <h2 className="font-serif text-xl font-medium">Trip file</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Download this trip as a file — to keep a backup, reuse it as a starting point, or hand it to Claude to
            refine and import again.
          </p>
          <Button variant="outline" className="mt-3" onClick={() => downloadTripFile(trip)}>
            <Download className="mr-1.5 h-4 w-4" /> Download trip file
          </Button>
        </section>
      </main>
    </div>
  );
}

/** Planner: make this a linked trip of a main trip (or undo it). */
function LinkedTo({ trip, onChange }: { trip: Trip; onChange: (parentTripId: string | null) => void }) {
  const { trips } = useTrips();
  const hasLinked = trips.some((t) => t.parentTripId === trip.id);
  const options = trips.filter((t) => t.id !== trip.id && !t.parentTripId);
  if (hasLinked) {
    return (
      <section className="mt-12 border-t pt-8">
        <h2 className="font-serif text-2xl font-medium">Linked trips</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This is a main trip with {trips.filter((t) => t.parentTripId === trip.id).length} linked trip(s). Add more from the trip
          page.
        </p>
      </section>
    );
  }
  return (
    <section className="mt-12 border-t pt-8">
      <h2 className="font-serif text-2xl font-medium">Part of a bigger trip?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Link this trip to a main trip when part of the group splits off from it or joins it. They’ll show together under
        <span className="font-medium"> Total trip</span>.
      </p>
      <div className="mt-3 max-w-sm">
        <Select value={trip.parentTripId ?? "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
          <SelectTrigger>
            <SelectValue placeholder="Not linked" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Not linked (its own trip)</SelectItem>
            {options.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                Linked to {t.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </section>
  );
}

function TripPeople({ trip, manage, isAdmin }: { trip: Trip; manage: boolean; isAdmin: boolean }) {
  const { members, loading } = useMembers();
  const { setPerson, setPlanner } = useTripPeopleAdmin(trip.id);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (memberId: string, action: () => Promise<void>) => {
    setBusy(memberId);
    try {
      await action();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update that person");
    } finally {
      setBusy(null);
    }
  };

  const planner = members.find((m) => m.id === trip.plannerId);
  // Planners see everyone they could add; everyone else just sees who's going.
  const list = manage ? members : members.filter((m) => trip.people.some((p) => p.memberId === m.id));

  return (
    <section className="mt-12 border-t pt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-medium">People on this trip</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {manage ? (
              <>
                Only people added here can see the trip. Turn on <span className="font-medium">Can edit</span> to let
                them add and change bookings.
              </>
            ) : (
              <>
                {planner ? <span className="font-medium">{planner.name}</span> : "The trip’s planner"} plans this
                trip and decides who can edit it.
              </>
            )}
          </p>
        </div>
        {isAdmin && (
          <Link to="/users">
            <Button variant="outline" size="sm">
              <UserPlus className="mr-1.5 h-4 w-4" /> Add someone new
            </Button>
          </Link>
        )}
      </div>

      {loading ? null : (
        <ul className="divide-y rounded-xl border bg-card">
          {list.map((m) => {
            const onTrip = trip.people.find((p) => p.memberId === m.id);
            const isTripPlanner = m.id === trip.plannerId;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <button
                  type="button"
                  disabled={!manage || busy === m.id || isTripPlanner}
                  onClick={() => run(m.id, () => setPerson(m.id, !onTrip))}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
                  aria-pressed={!!onTrip}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      onTrip || isTripPlanner ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground/60"
                    }`}
                  >
                    {manage && onTrip ? <Check className="h-4 w-4" /> : initials(m.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{m.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {isTripPlanner ? "Planner" : onTrip ? "On this trip" : "Tap to add"}
                      {!m.email ? " · no login" : !m.userId ? " · hasn’t signed in yet" : ""}
                    </span>
                  </span>
                </button>
                {isTripPlanner ? (
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    Planner
                  </span>
                ) : m.role === "admin" ? (
                  onTrip && <span className="text-xs text-muted-foreground">Admin · can edit</span>
                ) : (
                  onTrip &&
                  m.email &&
                  (manage ? (
                    <div className="flex items-center gap-3">
                      {m.userId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs text-muted-foreground"
                          disabled={busy === m.id}
                          onClick={() => {
                            if (window.confirm(`Make ${m.name} the planner? They’ll decide who can edit this trip.`))
                              void run(m.id, () => setPlanner(m.id));
                          }}
                        >
                          Make planner
                        </Button>
                      )}
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        {onTrip.canEdit ? "Can edit" : "View only"}
                        <Switch
                          checked={onTrip.canEdit}
                          disabled={busy === m.id}
                          onCheckedChange={(v) => run(m.id, () => setPerson(m.id, true, v))}
                        />
                      </label>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">{onTrip.canEdit ? "Can edit" : "View only"}</span>
                  ))
                )}
              </li>
            );
          })}
          {manage && members.length <= 1 && (
            <li className="px-4 py-6 text-center text-sm text-muted-foreground">
              No one to add yet. {isAdmin ? (
                <>
                  Add people on the{" "}
                  <Link to="/users" className="font-medium text-primary underline underline-offset-4">
                    People page
                  </Link>
                  .
                </>
              ) : (
                "Ask the admin to add them on the People page."
              )}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
