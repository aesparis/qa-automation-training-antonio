// Day 4 drills — async/await, fetch, error handling, generics and classes.
// The tests start a private copy of the sandbox on port 4021, so these functions talk to a real API.

export interface ApiResult<T> {
  status: number;
  body: T;
}

/** POST {baseUrl}/api/auth/login and return the token. On any status other than 200, throw an Error whose message contains the status code (e.g. "Login failed: 401"). */
export async function login(baseUrl: string, username: string, password: string): Promise<string> {
  
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });
  if (res.status !== 200) {
    throw new Error(`Login failed: ${res.status}`);
  }
  const data = (await res.json()) as { token?: string };
   if (!data.token) throw new Error('Login response had no token');
   return data.token;
}

/** GET {baseUrl}{path} with an Authorization: Bearer header. Return the status and the parsed JSON body. Never throw on 4xx/5xx: return them. */
export async function getJson<T>(baseUrl: string, path: string, token: string): Promise<ApiResult<T>> {

  const res = await fetch(`${baseUrl}${path}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const text = await res.text();
   let body: unknown = null;
   try { body = text ? JSON.parse(text) : null; } catch { body = text; }
   return { status: res.status, body: body as T };
}

/** A tiny API client. This is the same idea as a Page Object, but for an API. */
export class TallyPayClient {
  baseUrl: string;
  private token: string | undefined;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.token = undefined;
  }

  /** Log in and remember the token. */
  async login(username: string, password: string): Promise<void> {
   
    this.token = await login(this.baseUrl, username, password);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    if (!this.token) {
      throw new Error('Not logged in');
    }

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${this.token}`,
    };
    const options: RequestInit = { method, headers };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    const res = await fetch(`${this.baseUrl}${path}`, options);
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    return { status: res.status, body: parsed as T };
  }

  /** GET /api/overtime-claims, optionally filtered by status (?status=...). Throw an Error containing "Not logged in" if login() was not called. */
  async claims(status?: string): Promise<ApiResult<Array<{ id: string; status: string }>>> {
    const path = status
      ? `/api/overtime-claims?status=${encodeURIComponent(status)}`
      : '/api/overtime-claims';
    return this.request('GET', path);
  }

  /** POST /api/overtime-claims with the given body. Return status and body (do not throw on 4xx/5xx). */
  async createClaim(input: { employeeId: string; date: string; hours: number; type: string }): Promise<ApiResult<{ id?: string; amount?: number; status?: string; error?: string }>> {
    return this.request('POST', '/api/overtime-claims', input);
  }
}
