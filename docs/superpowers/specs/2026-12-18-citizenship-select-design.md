# Citizenship Select Design

## Intent
Make onboarding citizenship values consistent without excluding students whose
citizenship is not Filipino.

## Design
- Replace the free-text Citizenship field with a searchable country selector.
- Include “Filipino” and “Other”; selecting “Other” reveals a required text
  field for the student's citizenship.
- Do not preselect a value.
- Continue storing citizenship as a string in the existing profile field.
- Normalize submitted values using the existing uppercase validation pattern.

## Approaches
- Keep free text: simplest, but leaves spelling and formatting inconsistent.
- Fixed select without a custom value: consistent, but cannot represent
  citizenships outside the options.
- Searchable select plus “Other”: consistent for common values while preserving
  a way to enter an uncommon or missing value. Chosen for inclusion and data
  consistency.

## Scope and constraints
- Update onboarding control, form state/validation, and tests as needed.
- No database migration or change to the persisted field type.
- Keep the control usable on mobile and keyboard accessible.
- The country list and value mapping are implementation details; use a
  maintained existing project option if available, otherwise a local static
  list.
