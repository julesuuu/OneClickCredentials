import qrcode from "qrcode-generator";
import sharp from "sharp";
import { parseClaimReference } from "@/lib/request-reference";

/** Encode only what the registrar's scanner accepts. Preserve the white quiet zone. */
export async function claimQrPng(reference: string): Promise<Buffer | null> {
  if (!parseClaimReference(reference)) return null;
  const qr = qrcode(0, "M");
  qr.addData(reference);
  qr.make();
  return sharp(Buffer.from(qr.createSvgTag(12))).png().toBuffer();
}
