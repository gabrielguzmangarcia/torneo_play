import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../password";
import { createSessionToken, verifySessionToken } from "../session";

describe("Auth Password & Session Token", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("fc26-secret-pass");
    expect(hash).toContain(":");
    expect(verifyPassword("fc26-secret-pass", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("signs and verifies HMAC session tokens", async () => {
    const token = await createSessionToken({
      id: "11111111-1111-1111-1111-111111111111",
      name: "Gabriel",
      email: "gabriel@example.com",
      role: "ADMIN",
    });

    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      id: "11111111-1111-1111-1111-111111111111",
      name: "Gabriel",
      email: "gabriel@example.com",
      role: "ADMIN",
    });

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});
