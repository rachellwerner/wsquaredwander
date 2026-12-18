import { Lightbulb } from "lucide-react";
import type { Trip } from "@/lib/trips";
import type { Poll } from "@/lib/use-polls";

/** Desktop side panel on the itinerary: how much is booked, and what's up for a vote. */
export function PlanSidebar({ trip, polls, onOpenVotes }: { trip: Trip; polls: Poll[]; onOpenVotes: () => void }) {
  const total = trip.activities.length;
  const confirmed = trip.activities.filter((a) => a.confirmed).length;
  const planning = total - confirmed;
  const ideas = trip.activities.filter((a) => !a.confirmed && a.idea).length;
  const open = polls.filter((p) => p.status === "open");
  const poll = open[0];

  return (
    <>
      {total > 0 && (
        <section className="rounded-2xl border bg-card px-5 py-4">
          <h2 className="text-sm font-medium">Booking status</h2>
          <div
            className="my-3 flex h-2 gap-[3px]"
            role="img"
            aria-label={`${confirmed} of ${total} entries confirmed`}
          >
            {confirmed > 0 && <span className="rounded-[3px] bg-primary" style={{ flex: confirmed }} />}
            {planning > 0 && <span className="rounded-[3px] bg-confirmed-border" style={{ flex: planning }} />}
          </div>
          <dl className="space-y-1.5 text-[13px]">
            <div className="flex justify-between">
              <dt className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-primary" aria-hidden /> Confirmed
              </dt>
              <dd className="tabular-nums">{confirmed}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-confirmed-border" aria-hidden /> Planning
              </dt>
              <dd className="tabular-nums">{planning}</dd>
            </div>
          </dl>
          {ideas > 0 && (
            <p className="mt-2 flex items-center gap-2 text-[13px] text-accent">
              <Lightbulb className="h-3.5 w-3.5" fill="currentColor" aria-hidden />
              {ideas} of the planning entries {ideas === 1 ? "is an idea" : "are ideas"}
            </p>
          )}
        </section>
      )}

      {poll && (
        <section className="rounded-2xl border bg-card px-5 py-4">
          <p className="text-[13px] text-muted-foreground">
            {open.length === 1 ? "Open vote" : `Open vote, 1 of ${open.length}`}
          </p>
          <h2 className="mb-3 mt-1 text-[15px] font-medium leading-snug">{poll.question}</h2>
          <ul className="space-y-2">
            {poll.options.map((o) => {
              const n = poll.votes.filter((v) => v.optionId === o.id).length;
              const share = poll.votes.length ? Math.round((n / poll.votes.length) * 100) : 0;
              return (
                <li key={o.id} className="relative h-[38px] overflow-hidden rounded-lg bg-secondary">
                  <span className="absolute inset-y-0 left-0 bg-input" style={{ width: `${share}%` }} aria-hidden />
                  <span className="relative flex h-full items-center justify-between gap-2 px-3 text-[13px]">
                    <span className="truncate">{o.activity.title}</span>
                    <span className="tabular-nums">{n}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={onOpenVotes}
            className="mt-3 h-[38px] w-full rounded-lg border border-input text-[13px] font-medium transition-colors hover:bg-secondary"
          >
            Cast your vote
          </button>
        </section>
      )}
    </>
  );
}
