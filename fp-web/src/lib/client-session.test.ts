import { describe, expect, it } from "vitest";
import { userFromSession } from "./client-session";

describe("userFromSession", () => {
  it("extracts the user from the session response envelope", () => {
    expect(
      userFromSession({
        authenticated: true,
        user: { id: "user-1", roles: ["trainer"] },
      }),
    ).toEqual({ id: "user-1", roles: ["trainer"] });
  });

  it("rejects missing or malformed roles without throwing", () => {
    expect(userFromSession({ authenticated: true, user: { id: "user-1" } })).toBeNull();
    expect(userFromSession({ authenticated: false })).toBeNull();
  });
});
