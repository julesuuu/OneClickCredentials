# Student Dashboard Actions Design

## Intent

Keep the student dashboard profile-first while making its two common tasks easy
to reach. Remove the request summary from the dashboard; request progress and
history are available on Transactions.

## Goals and constraints

- Keep the identity card focused on the student's photo, name, optional student
  number, and two actions.
- Make **New Request** the primary action and **Track requests** a secondary
  action that links to `/dashboard/transactions`.
- Move **Edit profile** to a small pencil action beside the Personal Information
  section heading, where it acts on that information.
- Hide the student-number badge when the value is absent or `N/A`; do not show a
  placeholder.
- Preserve mobile-friendly touch targets and visible keyboard focus.
- Do not change request tracking or transaction behavior.

## Approaches

1. **Keep three peer actions in the identity card.** Fast and direct, but profile
   editing is detached from the information it edits and crowds the mobile card.
2. **Identity card with New Request and Track requests; pencil beside Personal
   Information. (Chosen.)** Gives the two task destinations prominence and puts
   profile editing in context.
3. **Restore a request summary.** Adds status visibility to the landing page, but
   duplicates the Transactions surface and was explicitly rejected.

## Layout

```text
[Photo]  Student name · Student no. (only if present)
         [New Request] [Track requests]

Personal Information                       [pencil]
First name …   Last name …
```

New Request stays the filled primary button; Track requests is outlined. The
pencil is an accessible link to `/dashboard/profile`.
