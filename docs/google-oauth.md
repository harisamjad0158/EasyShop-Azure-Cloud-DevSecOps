# Google sign-in

Google sign-in is off until you add your own credentials. Until then the button is disabled and email sign-in works.

## Set it up

1. Open the [Google Cloud Console](https://console.cloud.google.com/), choose or create a project, and open **Google Auth Platform**.
2. Fill in the branding. Under **Data access** add only `openid`, `email` and `profile`. EasyShop never asks for Gmail access.
3. While the app is in testing mode, add the Google accounts that may sign in under **Audience > Test users**.
4. Under **Clients**, create an OAuth client of type **Web application**.
   - Authorised JavaScript origin: `http://127.0.0.1:3300`
   - Authorised redirect URI, exactly: `http://127.0.0.1:3300/api/auth/google/callback`
5. Put the values into `.env.local` (never into Git):

   ```dotenv
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://127.0.0.1:3300/api/auth/google/callback
   ```
6. Run `docker compose up -d app` and use `http://127.0.0.1:3300/login`. Do not use `localhost`: the address must match.

For a public address, add `https://<your-domain>/api/auth/google/callback` as a second redirect URI. Only https is accepted there.

## How it is protected

- Authorization code flow with PKCE, `state` and `nonce`, kept in an encrypted, HttpOnly cookie for ten minutes.
- The server checks the signature, issuer, audience, expiry, nonce and verified email. The account is recognised by Google's `sub`.
- An existing password account with the same email is never taken over. The customer signs in first and links Google under **Profile**.
- New accounts are always normal customers, never administrators.

## Status

Tested with the local stand-in (`compose.test.yaml`). A login with a real Google account is **pending** until credentials exist.
