# Authenticated profile photos

Students keep the same preview and save controls. The server accepts one JPEG,
PNG or WebP up to 4 MB and 25 megapixels, decodes it and stores a resized WebP
without original metadata. Only the signed-in owner can load the current image.

## Approaches

Public URLs leave access to anyone with the link. Sending a signed Cloudinary
link to the browser still permits sharing. Instead the application reads
authenticated assets on behalf of the owner and returns uncached image bytes.

Use the existing user and upload tables. Record pending transfers before upload,
switch the current image transactionally, and track cleanup until confirmed.
Keep UploadThing available for the rollout, with no automatic public fallback.
Require a separate backup rehearsal and explicit approval before migrating or
retiring existing files. No change to payments, appointments or documents.
