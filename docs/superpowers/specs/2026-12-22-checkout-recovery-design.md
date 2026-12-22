# Checkout recovery

Students should be able to resume payment after a confirmed rejection or expiry.
When the outcome is uncertain, prevent a second payment and direct the student
to the registrar with the request reference.

## Approaches

Refreshing the local record alone cannot recover a missing session ID. A timer
cannot establish whether a charge occurred. Use provider checks for known
sessions and audited staff review for missing sessions. Keep existing webhook
handling and payment locks. Never replay session creation during recovery.

Admins have one action: allow a retry. Only an unbound,
unresolved attempt can be released manually, with explicit confirmation from
Xendit that no session or payment exists. Record the admin, time and attempt automatically. Block
release during creation or when the payment has changed or has conflicting evidence.
