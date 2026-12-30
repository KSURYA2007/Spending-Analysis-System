export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function mapSupabaseUser(user) {
  if (!user || typeof user.id !== "string" || typeof user.email !== "string") {
    throw new AuthError("Supabase returned an invalid account profile.", 502);
  }
  const metadata = user.user_metadata ?? {};
  return {
    id: user.id,
    name: typeof metadata.full_name === "string" ? metadata.full_name : user.email.split("@")[0],
    email: user.email,
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

export function createSupabaseAuth({ url, anonKey }) {
  if (typeof url !== "string" || !/^https?:\/\//.test(url)) {
    throw new Error("SUPABASE_URL must be an http(s) URL");
  }
  if (typeof anonKey !== "string" || !anonKey.trim()) {
    throw new Error("SUPABASE_ANON_KEY is required");
  }
  const baseUrl = url.replace(/\/+$/, "");

  async function request(path, { method = "POST", body, accessToken } = {}) {
    let response;
    try {
      response = await fetch(`${baseUrl}/auth/v1${path}`, {
        method,
        signal: AbortSignal.timeout(10000),
        headers: {
          apikey: anonKey,
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new AuthError("Could not reach Supabase Auth.", 503);
    }

    let payload = null;
    if (response.status !== 204) {
      try {
        payload = await response.json();
      } catch {
        throw new AuthError("Supabase Auth returned an invalid response.", 502);
      }
    }
    if (!response.ok) {
      const description = String(payload.msg ?? payload.message ?? payload.error_description ?? "");
      if (path === "/signup" && /already|registered|exists/i.test(description)) {
        throw new AuthError("An account with this email already exists. Please log in instead.", 409);
      }
      if (path.startsWith("/token?grant_type=password")) {
        throw new AuthError("Incorrect email or password.", 401);
      }
      if (response.status === 401 || path === "/user") {
        throw new AuthError("Your session is invalid or expired. Please log in again.", 401);
      }
      throw new AuthError(description || "Supabase Auth request failed.", response.status);
    }
    return payload;
  }

  async function register(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new AuthError("Request body must be a JSON object.", 400);
    }
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    if (name.length < 2 || name.length > 100) {
      throw new AuthError("Name must be between 2 and 100 characters.", 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 255) {
      throw new AuthError("Enter a valid email address.", 400);
    }
    if (password.length < 8 || password.length > 128) {
      throw new AuthError("Password must be between 8 and 128 characters.", 400);
    }

    const result = await request("/signup", {
      body: { email, password, data: { full_name: name } },
    });
    const user = mapSupabaseUser(result.user ?? result);
    return {
      user,
      accessToken: result.access_token ?? null,
      refreshToken: result.refresh_token ?? null,
      confirmationRequired: !result.access_token,
    };
  }

  async function login(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new AuthError("Request body must be a JSON object.", 400);
    }
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    if (!email || password.length < 1 || password.length > 128) {
      throw new AuthError("Incorrect email or password.", 401);
    }

    const result = await request("/token?grant_type=password", {
      body: { email, password },
    });
    return {
      user: mapSupabaseUser(result.user),
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
    };
  }

  async function refresh(refreshToken) {
    if (typeof refreshToken !== "string" || !refreshToken) {
      throw new AuthError("Your session has expired. Please log in again.", 401);
    }
    const result = await request("/token?grant_type=refresh_token", {
      body: { refresh_token: refreshToken },
    });
    return {
      user: mapSupabaseUser(result.user),
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
    };
  }

  async function getUser(accessToken) {
    const user = await request("/user", { method: "GET", accessToken });
    return mapSupabaseUser(user);
  }

  async function logout(accessToken) {
    if (!accessToken) return;
    await request("/logout?scope=global", { accessToken });
  }

  return { register, login, refresh, getUser, logout };
}
