# Pickup demand warning

Students booking or rescheduling a pickup should know when their selected AM or
PM window is busy while remaining free to book it.

## Approaches

A day-wide warning would be simpler but could discourage afternoon pickups when
only the morning is busy. The selected approach is a warning per date and AM/PM
window. A hard limit would prevent bookings, which is unnecessary for the
expected volume.

## Behavior

- Show an inline note when the selected window already has **15 or more**
  scheduled pickup appointments: “This pickup window is busy. You can still
  book it, or choose another time.”
- Count appointments, not documents. Count only `Scheduled` appointments.
- Use the existing open-date lookup for booking and rescheduling. Derive demand
  from appointment records; no stored counter or database migration is needed.
- Switching selections updates the note using the loaded availability. Counts
  refresh when availability is loaded again; no live polling is required.
- A cancellation from a window with 15 scheduled pickups leaves 14, so the
  next availability load clears the warning. A reschedule moves demand from the
  old window to the new one.
- Leave registrar date controls and booking eligibility unchanged. No additional
  confirmation or admin configuration is needed.
