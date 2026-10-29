import assert from "node:assert/strict";
import test from "node:test";

import { authenticateRequestIdentity } from "../../src/lib/supabase/request-auth-core.ts";

type Client = { identity: string };
type User = { id: string };

function fixture(options: { bearerValid?: boolean; cookieValid?: boolean } = {}) {
  const calls: string[] = [];
  const dependencies = {
    createCookieClient: async () => { calls.push("cookie:create"); return { identity: "cookie" }; },
    createBearerClient: (token: string) => { calls.push(`bearer:create:${token}`); return { identity: "bearer" }; },
    getCookieUser: async () => {
      calls.push("cookie:user"); return { user: options.cookieValid === false ? null : { id: "cookie-user" }, error: null };
    },
    getBearerUser: async (_client: Client, token: string) => {
      calls.push(`bearer:user:${token}`); return { user: options.bearerValid === false ? null : { id: "bearer-user" }, error: null };
    },
  };
  return { calls, dependencies };
}

test("valid bearer is authoritative even when a different cookie identity could succeed", async () => {
  const { calls, dependencies } = fixture();
  const result = await authenticateRequestIdentity<Client, User>(new Request("https://example.test", {
    headers: { authorization: "Bearer native-token", cookie: "valid=web" },
  }), dependencies);
  assert.deepEqual(result, { client: { identity: "bearer" }, user: { id: "bearer-user" }, method: "bearer" });
  assert.deepEqual(calls, ["bearer:create:native-token", "bearer:user:native-token"]);
});

test("invalid, expired, or malformed bearer never falls back to cookies", async () => {
  const invalid = fixture({ bearerValid: false });
  assert.equal(await authenticateRequestIdentity<Client, User>(new Request("https://example.test", {
    headers: { authorization: "Bearer expired-token", cookie: "valid=web" },
  }), invalid.dependencies), null);
  assert.deepEqual(invalid.calls, ["bearer:create:expired-token", "bearer:user:expired-token"]);

  const malformed = fixture();
  assert.equal(await authenticateRequestIdentity<Client, User>(new Request("https://example.test", {
    headers: { authorization: "Basic not-supported", cookie: "valid=web" },
  }), malformed.dependencies), null);
  assert.deepEqual(malformed.calls, []);
});

test("browser cookie authentication remains available only when Authorization is absent", async () => {
  const { calls, dependencies } = fixture();
  const result = await authenticateRequestIdentity<Client, User>(new Request("https://example.test", {
    headers: { cookie: "valid=web" },
  }), dependencies);
  assert.deepEqual(result, { client: { identity: "cookie" }, user: { id: "cookie-user" }, method: "cookie" });
  assert.deepEqual(calls, ["cookie:create", "cookie:user"]);
});
