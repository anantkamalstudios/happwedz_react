import { describe, expect, it } from "vitest";
import { UNKNOWN, messagePreview, templateLabel } from "./messagePreview";

// The same rules as the server's (tests/whatsappMessagePreview.test.js); a
// few cases here keep the two copies from drifting apart.
describe("messagePreview", () => {
  it("names media in words", () => {
    expect(messagePreview({ kind: "image", mediaUrl: "u" })).toBe("📷 Photo");
    expect(messagePreview({ kind: "file", mediaUrl: "u", mediaType: "image" })).toBe("📷 Photo");
    expect(messagePreview({ kind: "file", mediaUrl: "u", mediaType: "document" })).toBe("📄 Document");
  });

  it("never shows Wapzio's placeholder", () => {
    expect(messagePreview({ kind: "sticker", body: "Unsupported message type" })).toBe("🙂 Sticker");
    expect(messagePreview({ kind: "unsupported", body: "Unsupported message type" })).toBe(UNKNOWN);
    expect(messagePreview({ kind: "text", body: "Unsupported message type received" })).toBe(UNKNOWN);
  });

  it("reads template names as words", () => {
    expect(messagePreview({ kind: "template", template: "invoice_sent" })).toBe("Template: Invoice sent");
    expect(templateLabel("cart_recovery_1")).toBe("Cart recovery");
  });
});
