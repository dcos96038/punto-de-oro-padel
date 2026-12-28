import { getAuth, adminEmail } from "../../../../lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

// Password accounts are provisioned only through the club's invitation/registration flow.
const routes = new Set([
  "ok",
  "sign-in/social",
  "callback/google",
  "link-social",
  "get-session",
  "list-accounts",
  "sign-out",
  "passkey/generate-register-options",
  "passkey/verify-registration",
  "passkey/generate-authenticate-options",
  "passkey/verify-authentication",
  "passkey/list-user-passkeys",
  "passkey/delete-passkey",
]);
async function handler(request) {
  const path = new URL(request.url).pathname.slice("/api/auth/".length);
  if (!routes.has(path)) return new Response(null, { status: 404 });
  if (path === "link-social") {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session || session.user.email === adminEmail)
      return new Response(null, { status: 403 });
  }
  return toNextJsHandler(getAuth())[request.method](request);
}
export { handler as GET, handler as POST };
