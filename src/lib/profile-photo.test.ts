import { expect, it } from "vitest";
import { photoFileError } from "./profile-photo";

it.each(["image/svg+xml", "image/gif", "image/avif", ""])("rejects %s", (type) => {
  expect(photoFileError({ size: 12, type })).toContain("image file");
});

it.each(["image/jpeg", "image/png", "image/webp"])("allows %s", (type) => {
  expect(photoFileError({ size: 12, type })).toBeNull();
});

it("accepts photos up to and including the upload limit", () => {
  const size = 4 * 1024 * 1024;
  expect(photoFileError({ size, type: "image/jpeg" })).toBeNull();
  expect(photoFileError({ size: size + 1, type: "image/png" })).toContain("4 MB");
});

it("rejects empty images and non-images before upload", () => {
  expect(photoFileError({ size: 0, type: "image/png" })).toContain("image file");
  expect(photoFileError({ size: 12, type: "text/plain" })).toContain("image file");
});

it("checks the selected file extension against its image type", () => {
  const jpeg = { size: 12, type: "image/jpeg" };
  expect(photoFileError({ ...jpeg, name: "photo.JPG" })).toBeNull();
  for (const name of ["photo", "photo.svg", "photo.png"]) {
    expect(photoFileError({ ...jpeg, name })).toContain("image file");
  }
});
