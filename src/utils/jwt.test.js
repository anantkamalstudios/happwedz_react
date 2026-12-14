import { describe, expect, it } from "vitest";
import { getJwtExpiryMs, isJwtExpired } from "./jwt";

// A JWT-shaped string with the given payload (signature is not checked here).
const tokenWith = (payload) => {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.sig`;
};

describe("jwt expiry", () => {
  const now = Date.UTC(2026, 11, 14, 12, 0, 0);

  it("reads exp in milliseconds", () => {
    expect(getJwtExpiryMs(tokenWith({ exp: 1800000000 }))).toBe(1800000000 * 1000);
  });

  it("a 30-day token is still valid after 3 days", () => {
    const iat = Math.floor(now / 1000) - 3 * 86400;
    const token = tokenWith({ iat, exp: iat + 30 * 86400 });
    expect(isJwtExpired(token, now)).toBe(false);
  });

  it("a token past its exp is expired", () => {
    expect(isJwtExpired(tokenWith({ exp: Math.floor(now / 1000) - 60 }), now)).toBe(true);
  });

  it("no readable expiry is left to the server", () => {
    expect(getJwtExpiryMs("not-a-token")).toBe(null);
    expect(isJwtExpired(tokenWith({ id: 1 }), now)).toBe(false);
  });
});
