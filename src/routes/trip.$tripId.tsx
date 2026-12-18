import { lazy, Suspense, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AppShell } from "@/components/AppShell";
import { TripHeader } from "@/components/TripHeader";
import { TripDayList } from "@/components/TripDayList";
import { PlanSidebar } from "@/components/PlanSidebar";
import { ShareButton } from "@/components/ShareButton";
import { PollsPanel } from "@/components/PollsPanel";
import { TripCalendar } from "@/components/TripCalendar";
import { NewTripDialog } from "@/components/NewTripDialog";
import { MoveEntryDialog } from "@/components/MoveEntryDialog";
import { LinkedTripsStrip, TotalTripView } from "@/components/LinkedTrips";
import { useTrip, useTrips } from "@/lib/use-trips";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/use-members";
import { usePolls } from "@/lib/use-polls";
import { daysBetween, formatDayLabel, sortActivities, tripFamily, tripPlace, type Activity, type Trip } from "@/lib/trips";

const TripMap = lazy(() => import("@/components/TripMap"));

type Tab = "plan" | "calendar" | "total" | "map" | "vote";

export const Route = createFileRoute("/trip/$tripId")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; focus?: string } => {
    const tab = search["tab"];
    const focus = typeof search["focus"] === "string" ? search["focus"] : undefined;
    return {
      ...(tab === "calendar" || tab === "total" || tab === "map" || tab === "vote" ? { tab } : {}),
      ...(focus ? { focus } : {}),
    };
  },
  component: TripView,
});

function TripView() {
  const { tripId } = Route.useParams();
  const { tab = "plan", focus } = Route.useSearch();
  const navigate = useNavigate();
  const { trip, ready, canEdit, isPlanner, addActivity, updateActivity, removeActivity, deleteTrip } = useTrip(tripId);
  const { me } = useMe();
  const { polls } = usePolls(tripId);
  const { trips, createTrip, refresh, canEdit: canEditTrip, moveActivity } = useTrips();
  const [linkOpen, setLinkOpen] = useState(false);
  const [moving, setMoving] = useState<Activity | null>(null);
  const openVotes = polls.filter((p) => p.status === "open").length;

  if (!ready) return null;

  if (!trip) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center px-6">
          <div className="max-w-md text-center">
            <h1 className="font-serif text-3xl">Trip not found</h1>
            <p className="mt-2 text-muted-foreground">
              You may not have been added to this trip yet. Ask Rachel to add you.
            </p>
            <Link to="/" className="mt-6 inline-block">
              <Button>Back to all trips</Button>
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const meId = me && trip.people.some((p) => p.memberId === me.id) ? me.id : null;
  const family = tripFamily(trips, trip);

  const createLinked = async (details: Partial<Trip>, memberIds: string[] = []) => {
    try {
      const linked = await createTrip(details);
      const others = memberIds.filter((id) => id !== me?.id);
      if (others.length) {
        const { error } = await supabase
          .from("trip_members")
          .upsert(
            others.map((id) => ({ trip_id: linked.id, member_id: id, can_edit: true })),
            { onConflict: "trip_id,member_id", ignoreDuplicates: true },
          );
        if (error) toast.error(`Trip created, but adding people failed: ${error.message}`);
      }
      refresh();
      navigate({ to: "/trip/$tripId", params: { tripId: linked.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create that trip");
    }
  };
  const setTab = (t: Tab) =>
    navigate({ to: "/trip/$tripId", params: { tripId }, search: t === "plan" ? {} : { tab: t }, replace: true });

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: "plan", label: "Itinerary" },
    { id: "calendar", label: "Calendar" },
    ...(family.all.length > 1 ? [{ id: "total" as Tab, label: "Total trip" }] : []),
    { id: "map", label: "Map" },
    { id: "vote", label: "Vote", badge: openVotes },
  ];

  return (
    <AppShell wide>
      <TripHeader
        trip={trip}
        showBack
        actions={
          <>
            {isPlanner && <ShareButton trip={trip} />}
            {canEdit && (
              <Link to="/trip/$tripId/edit" params={{ tripId: trip.id }}>
                <Button variant="secondary">
                  <Pencil className="mr-2 h-4 w-4" /> Edit
                </Button>
              </Link>
            )}
            {isPlanner && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Delete trip">
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this trip?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently deletes the trip, its bookings and votes for everyone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        await deleteTrip(trip.id);
                        navigate({ to: "/" });
                      }}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </>
        }
      />

      {(family.all.length > 1 || (!trip.parentTripId && meId)) && (
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
          <LinkedTripsStrip
            family={family.all}
            main={family.main}
            current={trip}
            onAddLinked={family.main && family.main.people.some((p) => p.memberId === me?.id) ? () => setLinkOpen(true) : undefined}
          />
        </div>
      )}
      <MoveEntryDialog
        activity={moving}
        from={trip}
        trips={trips.filter((t) => t.id !== trip.id && canEditTrip(t))}
        onOpenChange={(o) => !o && setMoving(null)}
        onMove={async (toId) => {
          if (!moving) return;
          try {
            await moveActivity(trip.id, toId, moving);
            const dest = trips.find((t) => t.id === toId);
            toast.success(`Moved “${moving.title}” to ${dest?.title ?? "the other trip"}`, {
              action: { label: "Open", onClick: () => navigate({ to: "/trip/$tripId", params: { tripId: toId } }) },
            });
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not move that entry");
          }
        }}
      />
      <NewTripDialog open={linkOpen} onOpenChange={setLinkOpen} onCreate={createLinked} parent={family.main} />

      <div className="sticky top-[57px] z-20 border-b bg-background/90 backdrop-blur sm:top-[61px]">
        <div className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:gap-8 sm:px-6 [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => setTab(t.id)}
              className={`relative -mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 py-3 text-[15px] transition-colors ${
                tab === t.id ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
              {!!t.badge && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-accent px-1 text-xs font-medium text-accent-foreground">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <main className={`mx-auto px-4 py-6 sm:px-6 sm:py-8 ${tab === "calendar" ? "max-w-7xl" : tab === "vote" ? "max-w-4xl" : "max-w-6xl"}`}>
        {tab === "plan" && (
          <TripDayList
            trip={trip}
            readOnly={!canEdit}
            onAdd={addActivity}
            onUpdate={updateActivity}
            onDelete={removeActivity}
            onMove={setMoving}
            focusId={focus}
            aside={<PlanSidebar trip={trip} polls={polls} onOpenVotes={() => setTab("vote")} />}
          />
        )}
        {tab === "calendar" && (
          <TripCalendar
            trip={trip}
            onSelect={(a) =>
              navigate({ to: "/trip/$tripId", params: { tripId }, search: { focus: a.id }, replace: true })
            }
          />
        )}
        {tab === "total" && family.all.length > 1 && <TotalTripView family={family.all} main={family.main} />}
        {tab === "map" && <WholeTripMap trip={trip} onPinned={canEdit ? updateActivity : undefined} />}
        {tab === "vote" && <PollsPanel trip={trip} canEdit={canEdit} meId={meId} onAddActivity={addActivity} />}
      </main>
    </AppShell>
  );
}

function WholeTripMap({ trip, onPinned }: { trip: Trip; onPinned?: (a: Activity) => void }) {
  const days = useMemo(() => daysBetween(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);
  const ordered = useMemo(
    () => days.flatMap((_, i) => sortActivities(trip.activities.filter((a) => a.dayIndex === i))),
    [days, trip.activities],
  );
  // Flights are shown as their departure airport; skip them on the whole-trip map to keep it readable.
  const onMap = ordered.filter((a) => a.type !== "airfare");

  return (
    <div>
      <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-xl bg-secondary" />}>
        <TripMap activities={onMap} near={tripPlace(trip)} onPinned={onPinned} className="h-[60vh]" />
      </Suspense>
      <ol className="mt-4 space-y-1.5 text-sm">
        {onMap.map((a, i) => (
          <li key={a.id} className="flex gap-3">
            <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="min-w-0">
              <span className="font-medium">{a.title}</span>
              <span className="text-muted-foreground"> · {days[a.dayIndex] ? formatDayLabel(days[a.dayIndex]!) : ""}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
