import { describe, expect, it } from "vitest";
import { getNotificationUrl } from "./notifications";

describe("getNotificationUrl", () => {
  it("opens the tracker for a pickup update", () => {
    expect(
      getNotificationUrl({
        type: "READY",
        relatedEntityType: "document_request",
      }),
    ).toBe("/dashboard/transactions");
  });

  it.each(["payment", "appointment"])(
    "opens the tracker for a %s update",
    (relatedEntityType) => {
      expect(
        getNotificationUrl({
          type: "READY",
          relatedEntityType,
        }),
      ).toBe("/dashboard/transactions");
    },
  );

  it.each(["document_request", null])(
    "keeps a tracker destination for older Ready updates (%s)",
    (relatedEntityType) => {
      expect(
        getNotificationUrl({
          type: "READY",
          relatedEntityType,
        }),
      ).toBe("/dashboard/transactions");
    },
  );

  it("keeps the dashboard destination for unrelated updates", () => {
    expect(
      getNotificationUrl({
        type: "INFO",
        relatedEntityType: null,
      }),
    ).toBe("/dashboard");
  });
});
