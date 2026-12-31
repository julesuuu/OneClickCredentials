# Cloudinary-only profile photos

End the temporary rollout described in the [photo design](2026-12-30-cloudinary-photos-design.md).
Students keep preview, save, and both avatar updates. The app accepts photo
bytes only through `/api/profile-photo` and shows initials for external links.
Only the owner can read the current private photo.

## Approaches

Leaving a second provider behind a switch would keep an unused upload route,
client, and public image permissions. Remove them together. Keep the existing
`disabled` setting and reject unknown settings so a stale value cannot enable
uploads. The browser only needs to know whether uploads are available.

This change covers application code and setup instructions. It leaves hosted
settings, existing files, upload records and the database host untouched.
File retirement still requires a separate inventory, backup, and approval.
