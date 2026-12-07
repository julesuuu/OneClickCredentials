"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>OneClick Credentials could not load</title>
      </head>
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <main
          style={{ maxWidth: "28rem", margin: "15vh auto", padding: "1.5rem" }}
        >
          <h1>OneClick Credentials could not load</h1>
          <p>Try opening the application again.</p>
          <button type="button" onClick={reset}>
            Try again
          </button>
          {" · "}
          {/* A fresh document can recover when the root layout itself fails. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Back to home</a>
        </main>
      </body>
    </html>
  );
}
