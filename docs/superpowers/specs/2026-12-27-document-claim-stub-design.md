# Document claim stub and release

Students open **Transactions → View claim stub** on a Ready request. The
dialog shows the reference in text and as a QR code, name, student number,
documents, payment amount and status, and any scheduled pickup. Cash due
at pickup stays visible. Bring a valid ID even when using the stub.

Registrars use **Requests → Scan claim stub** over HTTPS or type the
reference into search. The camera reads only an OCC reference locally.
Manual search works without a camera. A QR containing a public record URL
or student details would disclose unnecessary data. A reference alone
identifies a request; a screenshot or a scan never authorizes release.

Compare ID and documents against the current registrar record. Collect and
record any outstanding payment first. When handing over the documents, use
**Mark completed** in Requests or Appointments. Early pickup is allowed.
The request must be Ready and Paid. Complete any scheduled pickup in the
same transaction, preserving its booked date and session. Allow walk-ins
without a booking and preserve cancelled or missed pickup history. Send
one request completion notice and attempt one email after commit.

Keep existing email verification, onboarding and `isVerified` unchanged.
No new public route, database field, upload, or scanner service is needed.
