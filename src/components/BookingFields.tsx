// The fields for one itinerary entry, split into the always-visible summary
// and the optional details. Used by the inline card editor and the vote-option dialog.
import type { ReactNode } from "react";
import { Check, Lightbulb, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WhoChips } from "@/components/WhoChips";
import { BOOKING_ICONS, PortIcon } from "@/components/booking-icons";
import type { Activity, ActivityType, CruisePort, TripPerson } from "@/lib/trips";
import { ACTIVITY_META, BOOKING_TYPES, placeQuery } from "@/lib/trips";

export type BookingDraft = Omit<Activity, "id"> & { id?: string };
type Setter = <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;

const TITLE_PLACEHOLDER: Record<ActivityType, string> = {
  airfare: "Flight to Dublin",
  transportation: "Drive to Kenmare",
  hotel: "The Shelbourne",
  cruise: "Celebrity Beyond",
  meal: "Dinner at Chapter One",
  activity: "Guinness Storehouse",
};

const TIME_LABELS: Record<ActivityType, [string, string]> = {
  airfare: ["Departs", "Arrives"],
  transportation: ["Departs", "Arrives"],
  hotel: ["Check-in time", "Check-out time"],
  cruise: ["Boarding", "Off the ship"],
  meal: ["Reservation", "Until"],
  activity: ["Starts", "Ends"],
};

const TRANSPORT_MODES = ["Rental car", "Train", "Private transfer", "Taxi / rideshare", "Bus", "Ferry", "Metro"];
const MEAL_KINDS = ["Breakfast", "Brunch", "Lunch", "Dinner", "Drinks", "Café / snack"];
const ACTIVITY_KINDS = ["Museum", "Tour", "Tasting", "Sightseeing", "Outdoors", "Show", "Spa", "Shopping", "Other"];

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Text({
  draft,
  set,
  k,
  label,
  placeholder,
  className,
  type = "text",
}: {
  draft: BookingDraft;
  set: Setter;
  k: keyof BookingDraft;
  label: string;
  placeholder?: string;
  className?: string;
  type?: string;
}) {
  return (
    <Field label={label} className={className}>
      <Input
        type={type}
        value={(draft[k] as string | undefined) ?? ""}
        onChange={(e) => set(k, e.target.value as never)}
        placeholder={placeholder}
      />
    </Field>
  );
}

function Pick({
  draft,
  set,
  k,
  label,
  options,
  placeholder,
  className,
}: {
  draft: BookingDraft;
  set: Setter;
  k: keyof BookingDraft;
  label: string;
  options: string[];
  placeholder: string;
  className?: string;
}) {
  const value = (draft[k] as string | undefined) ?? "";
  const all = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <Field label={label} className={className}>
      <Select value={value} onValueChange={(v) => set(k, v as never)}>
        <SelectTrigger>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {all.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/**
 * Checkbox-style pill: checked = booked, unchecked = still planning.
 * `size="sm"` is the compact version shown on entry cards.
 */
export function ConfirmedToggle({
  checked,
  onChange,
  size = "md",
}: {
  checked: boolean;
  onChange?: (next: boolean) => void;
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  const pill = size === "sm" ? "h-7 px-2 text-[11px]" : "h-8 px-3 text-xs";
  const look = checked
    ? "border-primary/30 bg-primary/10 text-primary"
    : "border-dashed border-muted-foreground/40 bg-card text-muted-foreground";
  const inner = (
    <>
      <span
        className={`flex ${box} shrink-0 items-center justify-center rounded-[4px] border ${
          checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50 bg-background"
        }`}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      {checked ? "Confirmed" : "Planning"}
    </>
  );
  if (!onChange) {
    return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border font-medium ${pill} ${look}`}>{inner}</span>;
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label="Confirmed (booked)"
      title={checked ? "Booked — click to mark as still planning" : "Still planning — click when it's booked"}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border font-medium transition-colors hover:border-primary/60 ${pill} ${look}`}
    >
      {inner}
    </button>
  );
}

/**
 * The compact status mark on itinerary rows: a checkbox only. Checked = booked,
 * empty (dashed) = still planning. The full words live in the filters.
 */
export function ConfirmedBox({ checked, onChange }: { checked: boolean; onChange?: (next: boolean) => void }) {
  const look = checked
    ? "border-primary bg-primary text-primary-foreground"
    : "border-dashed border-planning-border bg-transparent text-foreground";
  const label = checked ? "Confirmed" : "Planning, not booked yet";
  if (!onChange) {
    return (
      <span
        role="img"
        aria-label={label}
        title={label}
        className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] ${look}`}
      >
        {checked && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    );
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label="Confirmed (booked)"
      title={checked ? "Confirmed. Click to mark as still planning" : "Planning. Click when it's booked"}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] transition-colors hover:border-primary ${look}`}
    >
      {checked && <Check className="h-4 w-4" strokeWidth={3} />}
    </button>
  );
}

/** Lightbulb on a planning entry: on = just an idea, decided on the day. */
export function IdeaToggle({ on, onChange }: { on: boolean; onChange?: (next: boolean) => void }) {
  const look = on ? "bg-primary text-primary-foreground" : "text-planning-border hover:text-foreground";
  const icon = <Lightbulb className="h-[18px] w-[18px]" fill={on ? "currentColor" : "none"} strokeWidth={1.8} />;
  if (!onChange) {
    if (!on) return <span className="h-[34px] w-[34px] shrink-0" aria-hidden />;
    return (
      <span role="img" aria-label="Idea" title="Just an idea" className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg ${look}`}>
        {icon}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Just an idea"
      title={on ? "Just an idea. Click to make it a plan" : "Mark as just an idea, decided on the day"}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!on);
      }}
      className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg transition-colors ${look}`}
    >
      {icon}
    </button>
  );
}

/** Next calendar day after an ISO date. */
function nextDay(iso: string) {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Ports of call (and sea days) for a cruise: one row per stop. */
function PortsEditor({ draft, set }: { draft: BookingDraft; set: Setter }) {
  const ports = draft.ports ?? [];
  const update = (i: number, patch: Partial<CruisePort>) =>
    set(
      "ports",
      ports.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    );
  const add = () => {
    const last = ports[ports.length - 1]?.date || draft.checkIn || "";
    set("ports", [...ports, { date: last ? nextDay(last) : "" }]);
  };
  const fillDays = () => {
    if (!draft.checkIn || !draft.checkOut) return;
    const out: CruisePort[] = [];
    for (let d = nextDay(draft.checkIn); d && d < draft.checkOut; d = nextDay(d)) out.push({ date: d });
    set("ports", out);
  };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <Label className="text-xs font-medium text-muted-foreground">Ports of call</Label>
        {ports.length === 0 && draft.checkIn && draft.checkOut && (
          <button type="button" onClick={fillDays} className="text-xs font-medium text-primary hover:underline">
            Add a row for each day
          </button>
        )}
      </div>
      <div className="space-y-2">
        {ports.map((p, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-lg border bg-background/60 p-2 sm:grid-cols-[8.5rem_1fr_6.5rem_6.5rem_auto_auto] sm:items-center sm:border-0 sm:bg-transparent sm:p-0">
            <Input type="date" aria-label="Date" value={p.date ?? ""} onChange={(e) => update(i, { date: e.target.value })} />
            <Input
              aria-label="Port"
              placeholder={p.atSea ? "At sea" : "Naples"}
              disabled={p.atSea}
              value={p.atSea ? "" : (p.port ?? "")}
              onChange={(e) => update(i, { port: e.target.value })}
              className="col-span-1"
            />
            <button
              type="button"
              aria-label="Remove stop"
              onClick={() => set("ports", ports.filter((_, j) => j !== i))}
              className="row-span-1 flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary sm:order-last"
            >
              <X className="h-4 w-4" />
            </button>
            <Input type="time" aria-label="Arrive" title="Arrive" disabled={p.atSea} value={p.arrive ?? ""} onChange={(e) => update(i, { arrive: e.target.value })} />
            <Input type="time" aria-label="Depart" title="Depart" disabled={p.atSea} value={p.depart ?? ""} onChange={(e) => update(i, { depart: e.target.value })} />
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={!!p.atSea}
                onChange={(e) =>
                  update(i, e.target.checked ? { atSea: true, port: "", arrive: "", depart: "", allAboard: "" } : { atSea: false })
                }
              />
              At sea
            </label>
          </div>
        ))}
      </div>
      <button type="button" onClick={add} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
        <Plus className="h-3.5 w-3.5" /> Add a port or sea day
      </button>
      {ports.length > 0 && (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
          <PortIcon className="h-3 w-3" /> Each port shows up on its day in the itinerary and calendar.
        </p>
      )}
    </div>
  );
}

/** Row of icon buttons for choosing the kind of entry. */
export function TypePicker({ value, onChange }: { value: ActivityType; onChange: (t: ActivityType) => void }) {
  return (
    <div role="radiogroup" aria-label="Kind of entry" className="flex flex-wrap gap-1.5">
      {BOOKING_TYPES.map((t) => {
        const Icon = BOOKING_ICONS[t];
        const on = value === t;
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(t)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
              on ? `${ACTIVITY_META[t].bg} ${ACTIVITY_META[t].fg} border-transparent` : "bg-card text-muted-foreground hover:bg-secondary"
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {ACTIVITY_META[t].label}
          </button>
        );
      })}
    </div>
  );
}

/** What you need to know at a glance: kind, name, times and where. */
export function BookingSummaryFields({ draft, set, autoFocus }: { draft: BookingDraft; set: Setter; autoFocus?: boolean }) {
  const [startLabel, endLabel] = TIME_LABELS[draft.type];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TypePicker value={draft.type} onChange={(t) => set("type", t)} />
        <div className="flex items-center gap-2">
          {!draft.confirmed && (
            <button
              type="button"
              aria-pressed={!!draft.idea}
              onClick={() => set("idea", !draft.idea)}
              title="Something to decide on the day, no booking needed"
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
                draft.idea ? "border-primary bg-primary text-primary-foreground" : "border-dashed border-planning-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" fill={draft.idea ? "currentColor" : "none"} />
              Just an idea
            </button>
          )}
          <ConfirmedToggle
            checked={!!draft.confirmed}
            onChange={(v) => {
              set("confirmed", v);
              if (v) set("idea", undefined);
            }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <Field label="Title" className="col-span-2 sm:col-span-4">
          <Input
            autoFocus={autoFocus}
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder={TITLE_PLACEHOLDER[draft.type]}
          />
        </Field>
        <Text draft={draft} set={set} k="startTime" label={startLabel} type="time" />
        <Text draft={draft} set={set} k="endTime" label={endLabel} type="time" />
      </div>

      {draft.type === "airfare" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Text draft={draft} set={set} k="from" label="From" placeholder="IAH" />
          <Text draft={draft} set={set} k="to" label="To" placeholder="DUB" />
          <Text draft={draft} set={set} k="airline" label="Airline" placeholder="United" />
          <Text draft={draft} set={set} k="flightNumber" label="Flight #" placeholder="UA 23" />
        </div>
      )}
      {draft.type === "transportation" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Pick draft={draft} set={set} k="mode" label="Mode" options={TRANSPORT_MODES} placeholder="Car, train…" className="col-span-2 sm:col-span-1" />
          <Text draft={draft} set={set} k="pickup" label="From" placeholder="Dublin Airport" />
          <Text draft={draft} set={set} k="dropoff" label="To" placeholder="Kenmare" />
        </div>
      )}
      {draft.type === "hotel" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Text draft={draft} set={set} k="checkIn" label="Check-in" type="date" />
          <Text draft={draft} set={set} k="checkOut" label="Check-out" type="date" />
          <Text draft={draft} set={set} k="address" label="Address" placeholder="27 St Stephen's Green, Dublin" className="col-span-2" />
        </div>
      )}
      {draft.type === "cruise" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <Text draft={draft} set={set} k="from" label="Embark port" placeholder="Civitavecchia (Rome)" className="col-span-2 sm:col-span-3" />
            <Text draft={draft} set={set} k="checkIn" label="Embark date" type="date" className="sm:col-span-3" />
            <Text draft={draft} set={set} k="to" label="Disembark port" placeholder="Barcelona" className="col-span-2 sm:col-span-3" />
            <Text draft={draft} set={set} k="checkOut" label="Disembark date" type="date" className="sm:col-span-3" />
          </div>
          <PortsEditor draft={draft} set={set} />
        </>
      )}
      {draft.type === "meal" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Pick draft={draft} set={set} k="category" label="Meal" options={MEAL_KINDS} placeholder="Dinner…" />
          <Text draft={draft} set={set} k="location" label="Restaurant / address" placeholder="Chapter One, Dublin" className="sm:col-span-2" />
        </div>
      )}
      {draft.type === "activity" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Pick draft={draft} set={set} k="category" label="Kind" options={ACTIVITY_KINDS} placeholder="Museum, tour…" />
          <Text draft={draft} set={set} k="location" label="Location" placeholder="St James's Gate, Dublin" className="sm:col-span-2" />
        </div>
      )}
    </div>
  );
}

/** Everything optional: who, confirmation, cost, links, notes and type-specific extras. */
export function BookingDetailFields({
  draft,
  set,
  people,
  tripId,
}: {
  draft: BookingDraft;
  set: Setter;
  people: TripPerson[];
  tripId?: string;
}) {
  return (
    <div className="space-y-3">
      {draft.type === "airfare" && (
        <div className="grid grid-cols-3 gap-3">
          <Text draft={draft} set={set} k="duration" label="Duration" placeholder="9h 10m" />
          <Text draft={draft} set={set} k="terminal" label="Terminal / gate" placeholder="T2 · B22" />
          <Text draft={draft} set={set} k="seats" label="Seats" placeholder="12A–12D" />
        </div>
      )}
      {draft.type === "transportation" && (
        <div className="grid grid-cols-2 gap-3">
          <Text draft={draft} set={set} k="provider" label="Company" placeholder="Hertz, Irish Rail…" />
          <Text draft={draft} set={set} k="duration" label="Duration" placeholder="3h 30m" />
        </div>
      )}
      {draft.type === "hotel" && (
        <div className="grid grid-cols-2 gap-3">
          <Text draft={draft} set={set} k="roomType" label="Rooms" placeholder="2 king rooms" />
          <Text draft={draft} set={set} k="guests" label="Guests" placeholder="4" />
        </div>
      )}
      {draft.type === "cruise" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Text draft={draft} set={set} k="cruiseLine" label="Cruise line" placeholder="Celebrity Cruises" className="col-span-2" />
          <Text draft={draft} set={set} k="cabin" label="Cabin" placeholder="9214 · Veranda" />
          <Text draft={draft} set={set} k="guests" label="Guests" placeholder="2" />
        </div>
      )}
      {draft.type === "meal" && (
        <div className="grid grid-cols-2 gap-3">
          <Text draft={draft} set={set} k="guests" label="Party size" placeholder="6" />
          <Text draft={draft} set={set} k="address" label="Address" placeholder="18 Parnell Square" />
        </div>
      )}
      {draft.type === "activity" && (
        <div className="grid grid-cols-2 gap-3">
          <Text draft={draft} set={set} k="meetingPoint" label="Meeting point" placeholder="Main entrance" />
          <Text draft={draft} set={set} k="tickets" label="Tickets" placeholder="4 adult" />
        </div>
      )}

      <WhoChips people={people} tripId={tripId} value={draft.who ?? []} onChange={(next) => set("who", next)} />

      <div className="grid grid-cols-2 gap-3">
        <Text draft={draft} set={set} k="confirmation" label="Confirmation #" placeholder="ABC123" />
        <Text draft={draft} set={set} k="cost" label="Cost" placeholder="$240" />
      </div>
      <Text draft={draft} set={set} k="url" label="Website / booking link" type="url" placeholder="https://…" />
      <Field label="Notes">
        <Textarea
          value={draft.notes ?? ""}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="Tips, what to bring…"
          rows={3}
        />
      </Field>
    </div>
  );
}

/** Trim, drop empty fields, and forget an old map pin if the place changed. */
export function prepareForSave<T extends BookingDraft>(draft: T): T {
  const next: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(draft)) {
    const val = typeof v === "string" ? v.trim() : v;
    if (val === "" || val === undefined) continue;
    if (Array.isArray(val) && val.length === 0) continue;
    next[k] = val;
  }
  // Cruise ports: drop blank rows and empty times; keep them in date order.
  if (Array.isArray(next.ports)) {
    const ports = (next.ports as CruisePort[])
      .map((p) => {
        const clean: CruisePort = { date: p.date };
        if (p.atSea) clean.atSea = true;
        else {
          if (p.port?.trim()) clean.port = p.port.trim();
          if (p.arrive) clean.arrive = p.arrive;
          if (p.depart) clean.depart = p.depart;
          if (p.allAboard) clean.allAboard = p.allAboard;
        }
        return clean;
      })
      .filter((p) => p.date && (p.atSea || p.port))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (ports.length) next.ports = ports;
    else delete next.ports;
  }
  const out = next as T;
  if (out.geocodedFrom !== undefined && placeQuery(out as unknown as Activity) !== out.geocodedFrom) {
    delete out.lat;
    delete out.lng;
    delete out.geocodedFrom;
  }
  return out;
}
