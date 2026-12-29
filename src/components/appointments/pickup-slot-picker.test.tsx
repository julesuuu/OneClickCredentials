import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PickupSlotPicker } from "./pickup-slot-picker";

describe("pickup slot selection", () => {
  it.each(["AM", "PM"])("checks only %s in a native radio group", (value) => {
    const html = renderToStaticMarkup(
      <PickupSlotPicker value={value} onValueChange={vi.fn()} />,
    );
    const inputs = html.match(/<input\b[^>]*>/g) ?? [];
    expect(inputs).toHaveLength(2);
    const names = inputs.map((input) => input.match(/name="([^"]+)"/)?.[1]);
    expect(names[0]).toBeTruthy();
    expect(names[1]).toBe(names[0]);
    for (const input of inputs) {
      expect(input).toContain('type="radio"');
      expect(input.includes("checked=")).toBe(input.includes(`value="${value}"`));
    }
  });

  it("disables only the elapsed session at noon", () => {
    const html = renderToStaticMarkup(
      <PickupSlotPicker value="PM" available={["PM"]} onValueChange={vi.fn()} />,
    );
    const inputs = html.match(/<input\b[^>]*>/g) ?? [];
    expect(inputs[0]).toContain("disabled=");
    expect(inputs[1]).not.toContain("disabled=");
    expect(html).toContain("Ended");
  });

  it("disables both slots during submission", () => {
    const html = renderToStaticMarkup(
      <PickupSlotPicker value="AM" onValueChange={vi.fn()} disabled />,
    );
    expect(html.match(/<input\b[^>]* disabled=/g)).toHaveLength(2);
  });
});
