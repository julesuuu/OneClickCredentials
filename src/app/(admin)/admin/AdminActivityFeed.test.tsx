import { PassThrough } from "node:stream";
import type { ReactNode } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AdminActivityItem } from "./activity";
import { AdminActivitySection } from "./AdminActivityFeed";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: ReactNode;
  }) => <a href={href}>{children}</a>,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

describe("AdminActivitySection", () => {
  it("streams the dashboard shell before recent activity resolves", async () => {
    const activity = deferred<AdminActivityItem[]>();
    const output = new PassThrough();
    let shellMarkup = "";

    const shellReady = new Promise<void>((resolve, reject) => {
      output.on("data", (chunk: Buffer) => {
        shellMarkup += chunk.toString();
        if (
          shellMarkup.includes("Dashboard content") &&
          shellMarkup.includes("Loading recent activity")
        ) {
          resolve();
        }
      });
      output.on("error", reject);
    });

    const completeMarkup = new Promise<string>((resolve, reject) => {
      let markup = "";
      output.on("data", (chunk: Buffer) => {
        markup += chunk.toString();
      });
      output.on("end", () => resolve(markup));
      output.on("error", reject);
    });

    const pipeStream = renderToPipeableStream(
      <main>
        <p>Dashboard content</p>
        <AdminActivitySection activity={activity.promise} />
      </main>,
      {
        onShellReady() {
          pipeStream.pipe(output);
        },
        onShellError: (error) => {
          output.destroy(
            error instanceof Error ? error : new Error(String(error)),
          );
        },
      },
    );

    try {
      await shellReady;
      expect(shellMarkup).toContain("Dashboard content");
      expect(shellMarkup).toContain("Loading recent activity");

      activity.resolve([
        {
          id: "request-1",
          type: "request",
          title: "Transcript of Records",
          description: "Juan Dela Cruz requested",
          status: "Pending",
          timestamp: new Date("2026-12-18T10:00:00.000Z"),
          href: "/admin/requests",
        },
      ]);

      const markup = await completeMarkup;
      expect(markup).toContain("Transcript of Records");
      expect(markup).toContain("Juan Dela Cruz requested");
    } finally {
      pipeStream.abort();
    }
  }, 10_000);
});
