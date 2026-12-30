import { describe, expect, it } from "vitest";

import { imageKind } from "@/lib/photo-kind";

describe("uploaded photos", () => {
  it("accepts JPEG, PNG and WebP pictures", () => {
    expect(imageKind(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.contentType).toBe("image/jpeg");
    expect(imageKind(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.contentType).toBe("image/png");
    expect(imageKind(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.contentType).toBe("image/webp");
  });

  it("refuses files that are not pictures", () => {
    expect(imageKind(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(imageKind(new TextEncoder().encode("%PDF-1.7"))).toBeNull();
    expect(imageKind(new Uint8Array())).toBeNull();
  });
});
