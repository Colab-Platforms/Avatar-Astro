import { afterEach, expect, it, vi } from "vitest";
import { AuthApiError, authRequest } from "./authClient";

afterEach(() => vi.unstubAllGlobals());
const reply = (body: unknown, status: number) => vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

it("keeps the backend's typed details on the error", async () => {
  reply({ status: false, data: { code: "STALE_REVISION" }, message: "Changed elsewhere" }, 409);
  const e = await authRequest("/x").catch((x: AuthApiError) => x) as AuthApiError;
  expect(e).toBeInstanceOf(AuthApiError);
  expect([e.status, e.message, e.data]).toEqual([409, "Changed elsewhere", { code: "STALE_REVISION" }]);
});

it("leaves details undefined when the backend sends none", async () => {
  reply({ status: false, data: null, message: "Nope" }, 400);
  expect((await authRequest("/x").catch((x: AuthApiError) => x) as AuthApiError).data).toBeUndefined();
});
