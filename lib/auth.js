import { betterAuth } from "better-auth";
import { passkey } from "@better-auth/passkey";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import pg from "pg";

export const googleEnabled = !!(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);
export const adminEmail = "admin@accounts.padel.invalid";
const test = process.env.PADEL_TEST_SCHEMA;
if (test && !/^padel_test_[a-f0-9]{32}$/.test(test))
  throw Error("Invalid test schema");
export const prefix = (test ?? "padel") + "_auth_";
let instance;
export function getAuth() {
  if (instance) return instance;
  const origin = new URL(process.env.BETTER_AUTH_URL).origin;
  let database;
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    if (url.searchParams.get("sslmode") === "require")
      url.searchParams.set("sslmode", "verify-full");
    database = new pg.Pool({
      connectionString: url.toString(),
      max: 4,
      idleTimeoutMillis: 5000,
      allowExitOnIdle: true,
    });
    database.on("error", (e) => console.error("Auth database", e.code));
  } else {
    if (process.env.VERCEL) throw Error("Missing auth database");
    mkdirSync("data", { recursive: true });
    database = new DatabaseSync(
      (process.env.PADEL_DB ?? "data/padel.sqlite") + ".auth",
    );
  }
  instance = betterAuth({
    appName: "Punto de Oro",
    database,
    baseURL: origin,
    user: { modelName: prefix + "user" },
    session: {
      modelName: prefix + "session",
      expiresIn: 30 * 86400,
      disableSessionRefresh: true,
    },
    account: {
      modelName: prefix + "account",
      encryptOAuthTokens: true,
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
        allowDifferentEmails: true,
      },
    },
    verification: { modelName: prefix + "verification" },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: prefix + "rate",
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    socialProviders: googleEnabled
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            prompt: "select_account",
            mapProfileToUser(profile) {
              if (
                !profile.email_verified ||
                !profile.email ||
                profile.email.toLowerCase().endsWith(".invalid")
              )
                throw Error("Google email must be verified");
              return {};
            },
          },
        }
      : {},
    plugins: [
      passkey({
        rpName: "Punto de Oro",
        rpID: new URL(origin).hostname,
        origin,
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
        schema: { passkey: { modelName: prefix + "passkey" } },
      }),
    ],
    advanced: {
      cookiePrefix: "punto",
      useSecureCookies: origin.startsWith("https:"),
    },
  });
  return instance;
}
