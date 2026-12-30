import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseAuth, AuthError } from "../src/auth.js";

function response(status, payload) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async json() {
      return payload;
    },
  };
}

test("registers, logs in, refreshes, verifies, and logs out through Supabase Auth", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const supabaseUser = {
    id: "5b2b174d-9a7e-4c1d-8a73-e4c52f1d1240",
    email: "test@example.com",
    created_at: "2026-12-01T00:00:00.000Z",
    user_metadata: { full_name: "Test User" },
  };
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (String(url).endsWith("/auth/v1/signup")) {
      return response(200, {
        access_token: "access-1",
        refresh_token: "refresh-1",
        user: supabaseUser,
      });
    }
    if (String(url).includes("grant_type=password")) {
      return response(200, {
        access_token: "access-2",
        refresh_token: "refresh-2",
        user: supabaseUser,
      });
    }
    if (String(url).includes("grant_type=refresh_token")) {
      return response(200, {
        access_token: "access-3",
        refresh_token: "refresh-3",
        user: supabaseUser,
      });
    }
    if (String(url).endsWith("/auth/v1/user")) {
      return response(200, supabaseUser);
    }
    if (String(url).includes("/auth/v1/logout")) {
      return response(204, null);
    }
    throw new Error(`Unexpected Supabase request: ${url}`);
  };

  try {
    const auth = createSupabaseAuth({
      url: "https://project.supabase.co",
      anonKey: "test-publishable-key",
    });
    const registered = await auth.register({
      name: "Test User",
      email: "TEST@example.com",
      password: "correct-horse-battery",
    });
    assert.equal(registered.user.email, "test@example.com");
    assert.equal(registered.accessToken, "access-1");

    const loggedIn = await auth.login({ email: "test@example.com", password: "correct-horse-battery" });
    assert.equal(loggedIn.refreshToken, "refresh-2");
    assert.equal((await auth.refresh(loggedIn.refreshToken)).accessToken, "access-3");
    assert.equal((await auth.getUser("access-3")).id, supabaseUser.id);
    await auth.logout("access-3");
    assert.ok(calls.every((call) => call.options.headers.apikey === "test-publishable-key"));
    assert.equal(calls.find((call) => String(call.url).endsWith("/auth/v1/user")).options.headers.Authorization, "Bearer access-3");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("handles email confirmation, duplicate signup, and invalid credentials", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/auth/v1/signup")) {
      return response(200, {
        user: {
          id: "5b2b174d-9a7e-4c1d-8a73-e4c52f1d1240",
          email: "test@example.com",
          user_metadata: { full_name: "Test User" },
        },
      });
    }
    if (String(url).includes("grant_type=password")) {
      return response(400, { msg: "Invalid login credentials" });
    }
    throw new Error(`Unexpected Supabase request: ${url}`);
  };

  try {
    const auth = createSupabaseAuth({
      url: "https://project.supabase.co",
      anonKey: "test-publishable-key",
    });
    const pending = await auth.register({
      name: "Test User",
      email: "test@example.com",
      password: "correct-horse-battery",
    });
    assert.equal(pending.confirmationRequired, true);
    assert.equal(pending.accessToken, null);
    await assert.rejects(
      auth.login({ email: "test@example.com", password: "incorrect-password" }),
      (error) => error instanceof AuthError && error.status === 401,
    );
    await assert.rejects(
      auth.register({ name: "Test User", email: "x", password: "short" }),
      (error) => error instanceof AuthError && error.status === 400,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reports duplicate email signup from Supabase", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => response(422, { msg: "User already registered" });
  try {
    const auth = createSupabaseAuth({ url: "https://project.supabase.co", anonKey: "test-key" });
    await assert.rejects(
      auth.register({ name: "Test User", email: "test@example.com", password: "correct-horse-battery" }),
      (error) => error instanceof AuthError && error.status === 409,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
