# Auth API

A secure API for user authentication (signup, login, logout) and protected routes, built with Express, TypeScript, and Supabase Auth.

## What this is

Previous assignments built an open API — anyone could read or write data. This one adds real authentication: users sign up and log in through Supabase (an external Identity Provider), receive a JWT access token, and must present that token to reach protected routes. The server verifies every token with Supabase before granting access — it never handles passwords or token signing itself.

**Note on framework:** the assignment's JS lane suggested Next.js; this project uses Express instead, to stay consistent with earlier assignments in this series. The auth flow, middleware, and status codes are equivalent either way.

## Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Under **Project Settings → API**, copy your **Project URL** and **anon key**.
3. Under **Authentication → Providers → Email**, toggle **"Confirm email" off** for local testing (otherwise newly signed-up accounts can't log in until they click a confirmation email).
4. Copy `.env.example` to `.env` and fill in your values:
   ```
   SUPABASE_URL=your_project_url
   SUPABASE_KEY=your_anon_key
   PORT=3000
   ```

## Running it

```bash
npm install
npm run dev
```

Server starts at `http://localhost:3000` and logs `Server running and connected to Supabase`.

## API Reference

| Method | Endpoint               | Purpose                          | Auth required | Success | Errors    |
|--------|-------------------------|-----------------------------------|:--:|---------|-----------|
| POST   | `/auth/signup`          | Create a new user account         | No | 201     | 400       |
| POST   | `/auth/login`           | Authenticate, returns JWT         | No | 200     | 400, 401  |
| POST   | `/auth/logout`          | Terminate the session             | Yes | 204     | 401       |
| GET    | `/public/info`          | Public, unprotected data          | No | 200     | —         |
| GET    | `/protected/profile`    | Private user profile              | Yes | 200     | 401       |
| GET    | `/protected/dashboard`  | Second example protected route    | Yes | 200     | 401       |
| GET    | `/docs`                 | Interactive Swagger UI            | No | 200     | —         |

Protected routes expect: `Authorization: Bearer <access_token>`

## Example

```bash
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

```
HTTP/1.1 200 OK
{"access_token":"eyJhbGci...","refresh_token":"...","user":{...}}
```

```bash
curl -i http://localhost:3000/protected/profile \
  -H "Authorization: Bearer eyJhbGci..."
```

```
HTTP/1.1 200 OK
{"user":{"id":"...","email":"test@example.com","created_at":"..."}}
```

## Swagger UI

Visit `http://localhost:3000/docs`. Protected routes show a 🔒 lock icon. Click **Authorize**, paste your access token (no `Bearer ` prefix needed), and use **Try it out** on any protected route directly from the browser.

![Swagger UI screenshot](./docs-screenshot.png)

## A note on logout

Supabase's JS SDK's `signOut()` invalidates the session tied to the current client instance rather than an arbitrary passed-in token — a real limitation of using a client SDK designed for a single browser session inside a stateless multi-user API server. The `requireAuth` middleware still correctly verifies the bearer token before logout proceeds, satisfying the checkpoint, but this is worth knowing rather than glossing over.

## Built with

- Node.js + Express
- TypeScript
- Supabase Auth (`@supabase/supabase-js`)
- swagger-ui-express