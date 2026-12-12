'use client';

import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  type Airport,
  airportLabel,
  type FlightInput,
  flightMessage,
  zoneLabel,
} from '@/lib/airline-flights';

export type Schedule = Omit<FlightInput, 'flightNumber'>;

/**
 * The airports and the local times of a flight (FLT-03, FLT-05, GEN-06). Each
 * time is typed in its airport's own time; the zone and its offset on that
 * date are shown under it. The API converts the times to UTC itself.
 */
export function ScheduleFields({
  airports,
  value,
  onChange,
  errors,
  lockedReason,
}: {
  airports: Airport[];
  value: Schedule;
  onChange: (next: Schedule) => void;
  errors: Record<string, string>;
  /** Set when the airports cannot change: the fields are then disabled. */
  lockedReason?: string;
}) {
  const zoneOf = (code: string) =>
    airports.find(({ id }) => id === code)?.timeZone;

  /**
   * The zone goes in the label, not the hint: an error replaces the hint, and
   * the zone must stay in view while the time is corrected.
   */
  function timeLabel(base: string, code: string, local: string) {
    const zone = zoneOf(code);
    return zone ? `${base} (${zoneLabel(zone, local)})` : base;
  }

  function timeHint(code: string, which: string) {
    return zoneOf(code)
      ? undefined
      : `Choose the ${which} airport first: the time is in its own time zone.`;
  }

  const airportField = (
    name: 'departureAirport' | 'arrivalAirport',
    label: string,
  ) => (
    <Field
      label={label}
      hint={lockedReason}
      error={flightMessage(errors[name])}
    >
      {(control) => (
        <Select
          {...control}
          name={name}
          value={value[name]}
          disabled={Boolean(lockedReason)}
          onChange={(event) =>
            onChange({ ...value, [name]: event.target.value })
          }
        >
          <option value="" disabled>
            Choose an airport
          </option>
          {airports.map((airport) => (
            <option key={airport.id} value={airport.id}>
              {airportLabel(airport)}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {airportField('departureAirport', 'From')}
      {airportField('arrivalAirport', 'To')}
      <Field
        label={timeLabel(
          'Departure, local time',
          value.departureAirport,
          value.departureLocal,
        )}
        hint={timeHint(value.departureAirport, 'departure')}
        error={flightMessage(errors.departureLocal)}
      >
        {(control) => (
          <Input
            {...control}
            name="departureLocal"
            type="datetime-local"
            value={value.departureLocal}
            onChange={(event) =>
              onChange({ ...value, departureLocal: event.target.value })
            }
          />
        )}
      </Field>
      <Field
        label={timeLabel(
          'Arrival, local time',
          value.arrivalAirport,
          value.arrivalLocal,
        )}
        hint={timeHint(value.arrivalAirport, 'arrival')}
        error={flightMessage(errors.arrivalLocal)}
      >
        {(control) => (
          <Input
            {...control}
            name="arrivalLocal"
            type="datetime-local"
            value={value.arrivalLocal}
            onChange={(event) =>
              onChange({ ...value, arrivalLocal: event.target.value })
            }
          />
        )}
      </Field>
    </div>
  );
}
