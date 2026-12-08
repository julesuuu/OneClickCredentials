# Admin workspace: Today, Requests, Appointments

## Intent

Help a registrar answer two questions quickly: “What is waiting for me?” and “What happened to this student's request?” Design for a desktop at the registrar's desk. Borrow the student Transactions flow's grouping of documents, payment and pickup around one request. Staff also need to work across many students without losing their place. These are proposed workflows, not findings from staff interviews.

## Approaches

- **Simplify the sidebar only:** cheapest, but answering a student's question still requires switching pages and searching again.
- **One Transactions screen:** familiar from the student side, but a calendar and a payment review queue serve different jobs.
- **Selected: three daily destinations plus a shared request record.** Today supports interruptions and triage, Requests supports repeated processing, and Appointments keeps the whole pickup schedule visible. The tradeoff is maintaining several entry points to the same record.

## Desktop experience

```
Today
Find student or request [____________________]   Student directory
Needs attention                                 Today's pickups
Review pending payments          [count]         [time] [student] [request]
…                                                View schedule
```

- **Today** replaces the Dashboard at `/admin`. Put actionable counts before totals. Reuse existing attention criteria, with each link opening the precise filtered records it counts. Use Manila local time for today's pickups; show upcoming scheduled pickups in time order, nearest first. Keep activity and summary figures secondary. Distinguish a clear queue, no upcoming pickups, and data that failed to load.
- **Lookup** searches by student name, number, email or request reference, distinguishing student and request results. A request opens its record; a student opens their directory entry with links to their requests, even when the list is empty.
- **Requests** has three views: All requests, Payments to review, Payment history. Payment review uses the same pending-payment criteria as Today; history covers all payment statuses with existing filters. Search and filters apply to the active view. Open a request in a centered desktop dialog: identity and documents on the left, payment on the right, request actions pinned to the footer, and payment history collapsed by default. Show reference, student, document items, total, request status, payment status/details and pickup status/time; explicitly identify missing payment or booking. Keep existing eligible status changes, rejection reasons, payment evidence, payment events, payment confirmation and refund actions accessible in context. Keep scheduling actions in Appointments with a direct link to the booking. Closing the dialog restores filters, scroll position and keyboard focus. If an action removes an item from the queue, keep the user at the next remaining row or show the empty state.
- **Appointments** keeps the schedule. Bookings open in the same centered desktop dialog pattern as requests: student and documents on the left, appointment details and the linked request on the right, and status actions pinned to the footer. Staff can open the associated request directly. Returning from a request restores schedule context, and closing the dialog restores keyboard focus to the booking. Pickup availability lives under Setup as configuration, with a direct link from Appointments; the daily schedule and low-frequency availability editing do not share one page.
- **Secondary navigation:** Student directory beside lookup, Document types and fees and Pickup availability under Setup, and one footer Policies control exposing all three existing legal links. Keep existing admin bookmarks and status-filter links working, including `/admin/payments` and `/admin/appointments?tab=availability`.

## Boundaries and builder decisions

Keep existing admin authorization, payment and status rules, confirmations, notifications, and student flows. No new roles, automatic approvals, reporting system or mobile-specific redesign. Reuse existing components and server actions where they support the workflow; refresh related views after mutations. Use labeled controls, visible focus, and status text independent of color. Exact component composition, URL parameters and spacing are builder decisions.

## Acceptance walkthrough

1. From Today, open pending payments; confirm an eligible payment. The count and queue reflect the change, and the next record is accessible without repeating the search.
2. Find a request by reference and answer whether it is paid and when it can be collected from that record. Find a student without requests by student number.
3. From today's pickups, open a booking, inspect its request, then return to the same schedule. Availability editing remains reachable.
4. Open an old filtered Payments link, inspect payment history, change a document fee, and open each policy from the new navigation.

## References

[GOV.UK task lists](https://design-system.service.gov.uk/components/task-list/) inform the action-and-status wording on Today. [IBM Carbon data tables](https://carbondesignsystem.com/components/data-table/usage/) inform the searchable list and progressive disclosure of details.
