import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("Backend route authentication, validation, and signed storage guards", () => {
  const app = createApp();

  it("blocks unauthenticated access to protected routes with 401", async () => {
    const protectedEndpoints = [
      { method: "get" as const, path: "/api/auth/me" },
      { method: "get" as const, path: "/api/providers" },
      { method: "get" as const, path: "/api/projects" },
      { method: "get" as const, path: "/api/generations" },
      { method: "get" as const, path: "/api/models/67a1b2c3d4e5f60718293a4b" },
      { method: "post" as const, path: "/api/uploads/presign" },
    ];

    for (const ep of protectedEndpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it("validates register payload via Zod before database access", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "weak",
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects tampered signed local storage URLs with 403", async () => {
    const res = await request(app).get(
      "/api/uploads/local?key=uploads/test.png&expires=9999999999999&sig=deadbeef"
    );
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("INVALID_SIGNATURE");
  });

  it("clears auth cookie on POST /api/auth/logout", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const setCookie = res.headers["set-cookie"]?.[0] ?? "";
    expect(setCookie).toContain("meshforge_token=");
  });
});
