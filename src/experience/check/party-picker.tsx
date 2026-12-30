"use client";
import type { PartyValue } from "../contracts";
import { Stepper } from "../ui/choice";
import { SelectField } from "../ui/field";

/** Who is going and how many rooms. Ages matter for safety checks, so they are asked for, never guessed. */
export function PartyPicker({
  value: v,
  onValue,
  nights,
  showErrors,
}: {
  value: PartyValue;
  onValue: (v: PartyValue) => void;
  nights?: number;
  showErrors?: boolean;
}) {
  const set = (patch: Partial<PartyValue>) => onValue({ ...v, ...patch });
  const people = v.adults + v.children + v.infants,
    beds = v.adults + v.children,
    // A family can often share, so this gives a span and starts at the lower end.
    fewest = Math.max(Math.ceil(v.adults / 2), Math.ceil(beds / 4)),
    most = Math.ceil(beds / 2);
  return (
    <div className="divide-y divide-line">
      <Stepper
        label="Adults"
        note="18 and over"
        min={1}
        max={20 - v.children - v.infants}
        value={v.adults}
        onValue={adults => set({ adults })}
      />
      <Stepper
        label="Children"
        note="Ages 2 to 17"
        max={19 - v.infants}
        value={v.children}
        onValue={children => set({ children, childAges: Array.from({ length: children }, (_, i) => v.childAges[i] ?? null) })}
      />
      {v.children > 0 && (
        <div className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-3">
          {Array.from({ length: v.children }, (_, i) => (
            <SelectField
              key={i}
              label={v.children === 1 ? "Child’s age" : `Child ${i + 1} age`}
              value={v.childAges[i] ?? ""}
              error={showErrors && v.childAges[i] == null ? "Choose an age" : undefined}
              onChange={e =>
                set({ childAges: v.childAges.map((a, j) => (j === i ? (e.target.value === "" ? null : Number(e.target.value)) : a)) })
              }
            >
              <option value="">Age</option>
              {Array.from({ length: 16 }, (_, n) => (
                <option key={n} value={n + 2}>
                  {n + 2}
                </option>
              ))}
            </SelectField>
          ))}
        </div>
      )}
      <Stepper label="Infants" note="Under 2" max={19 - v.children} value={v.infants} onValue={infants => set({ infants })} />
      {nights !== 0 && (
        <Stepper
          label="Rooms"
          error={showErrors && !v.rooms ? "Choose how many rooms you need." : undefined}
          note={
            v.rooms
              ? "Shared by everyone, each night"
              : people === 1
                ? "One person needs 1"
                : `${people} people often need ${fewest === most ? fewest : `${fewest} or ${most}`}`
          }
          min={1}
          value={v.rooms}
          unset="Choose"
          start={fewest}
          onValue={rooms => set({ rooms })}
        />
      )}
    </div>
  );
}
