import { expect, it } from "vitest";
import { photoFileError } from "./profile-photo";

it("accepts photos up to and including the upload limit", () => {
  const size = 4 * 1024 * 1024;
  expect(photoFileError({ size, type: "image/jpeg" })).toBeNull();
  expect(photoFileError({ size: size + 1, type: "image/png" })).toContain("4 MB");
});

it("rejects empty images and non-images before upload", () => {
  expect(photoFileError({ size: 0, type: "image/png" })).toContain("image file");
  expect(photoFileError({ size: 12, type: "text/plain" })).toContain("image file");
});
