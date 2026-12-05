/**
 * Pin the server process to Manila time.
 *
 * Vercel reserves the TZ environment variable and runs functions in UTC, but
 * pickup dates are stored as Manila-local midnight. Without this, a date an
 * admin opened as "Dec 5" reads back as "Dec 4" in production and students
 * cannot book it.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    process.env.TZ = "Asia/Manila";
  }
}
