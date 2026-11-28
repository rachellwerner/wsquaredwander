import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check } from "lucide-react";
import type { Trip } from "@/lib/trips";
import { firstName, initials } from "@/lib/members";

/**
 * New trip details. With `parent`, it makes a linked trip: a smaller trip that splits off
 * from (or joins) the main trip, with some of its people.
 */
export function NewTripDialog({
  open,
  onOpenChange,
  onCreate,
  parent,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreate: (details: Partial<Trip>, memberIds?: string[]) => void;
  parent?: Trip | null;
}) {
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [who, setWho] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setTitle("");
      setStartDate(parent?.startDate ?? "");
      setEndDate(parent?.startDate ?? "");
      setWho([]);
    }
  }, [open, parent]);

  const handleCreate = () => {
    if (!title.trim()) return;
    onCreate({ title: title.trim(), startDate, endDate, ...(parent ? { parentTripId: parent.id } : {}) }, who);
    onOpenChange(false);
  };
  const toggle = (id: string) => setWho((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{parent ? "Add a linked trip" : "New trip details"}</DialogTitle>
          <DialogDescription>
            {parent ? (
              <>
                A smaller trip for some of the group that splits off from, or joins,{" "}
                <span className="font-medium text-foreground">{parent.title}</span>. It gets its own plans, calendar and
                planner.
              </>
            ) : (
              "Start with the basics — you can refine everything later."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="new-title" className="mb-1.5 block">
              Trip
            </Label>
            <Input
              id="new-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={parent ? "Waterford day trip" : "Ireland 2027"}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="new-start" className="mb-1.5 block">
                Start date
              </Label>
              <Input
                id="new-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="new-end" className="mb-1.5 block">
                End date
              </Label>
              <Input
                id="new-end"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {parent && parent.people.length > 0 ? (
            <div>
              <Label className="mb-1.5 block">Who’s going</Label>
              <div className="flex flex-wrap gap-1.5">
                {parent.people.map((p) => {
                  const on = who.includes(p.memberId);
                  return (
                    <button
                      key={p.memberId}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(p.memberId)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border pl-1 pr-3 text-xs font-medium transition-colors ${
                        on ? "border-primary/40 bg-primary/10 text-foreground" : "bg-card text-muted-foreground hover:bg-secondary"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold ${
                          on ? "bg-primary text-primary-foreground" : "bg-secondary"
                        }`}
                      >
                        {on ? <Check className="h-3.5 w-3.5" /> : initials(p.name)}
                      </span>
                      {firstName(p.name)}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">You’re added automatically and become its planner.</p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">You can add the people on this trip from its Edit page.</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!title.trim()}>
            {parent ? "Create linked trip" : "Create trip"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}