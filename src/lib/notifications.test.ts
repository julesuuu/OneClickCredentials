import { describe, expect, it } from "vitest";
import { getNotificationUrl } from "./notifications";

describe("getNotificationUrl", () => {
  it("opens the matching request card for a pickup update", () => {
    expect(
      getNotificationUrl({
        type: "READY",
        relatedEntityType: "document_request",
        relatedEntityId: "req_42",
      }),
    ).toBe("/dashboard/transactions#application-req_42");
  });

  it.each(["payment", "appointment"])(
    "does not use a %s ID as a request ID",
    (relatedEntityType) => {
      expect(
        getNotificationUrl({
          type: "READY",
          relatedEntityType,
          relatedEntityId: "other_1",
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
          relatedEntityId: null,
        }),
      ).toBe("/dashboard/transactions");
    },
  );

  it("keeps the dashboard destination for unrelated updates", () => {
    expect(
      getNotificationUrl({
        type: "INFO",
        relatedEntityType: null,
        relatedEntityId: null,
      }),
    ).toBe("/dashboard");
  });
});
