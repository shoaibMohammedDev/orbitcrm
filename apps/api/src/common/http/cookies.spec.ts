import { clearCookie, getCookie, parseCookies, serializeCookie } from "./cookies";

describe("cookie helpers", () => {
  it("parses cookies without throwing on malformed encoding", () => {
    expect(parseCookies("a=1; broken; encoded=%E0%A4%A; empty=")).toEqual({
      a: "1",
      empty: "",
      encoded: "%E0%A4%A",
    });
    expect(getCookie("orbitcrm_session=token", "orbitcrm_session")).toBe("token");
  });

  it("serializes secure HttpOnly cookies with optional domain", () => {
    const cookie = serializeCookie("orbitcrm_session", "token value", {
      domain: ".example.com",
      httpOnly: true,
      maxAge: 3600,
      path: "/",
      sameSite: "Lax",
      secure: true,
    });

    expect(cookie).toContain("orbitcrm_session=token%20value");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("Max-Age=3600");
    expect(cookie).toContain("Domain=.example.com");
  });

  it("rejects unsafe cookie domains instead of emitting a malformed header", () => {
    expect(() =>
      serializeCookie("orbitcrm_session", "token", {
        domain: "example.com; Path=/evil",
      }),
    ).toThrow("Invalid cookie domain");
  });

  it("clears cookies immediately", () => {
    const cookie = clearCookie("orbitcrm_session", "/", true, ".example.com");

    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Domain=.example.com");
  });
});
