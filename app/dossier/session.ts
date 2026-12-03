import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const USERS: Record<string, { password: string; name: string; role: string }> = {
  "João":    { password: "Issimple1!",   name: "João",    role: "admin" },
  "Tânia":   { password: "#Num3r0121!",  name: "Tânia",   role: "admin" },
  "Soraya":  { password: "SorayaLLE!",   name: "Soraya",  role: "admin" },
  "Inês":    { password: "InesLLE2407!", name: "Inês",    role: "finance" },
  "Larissa": { password: "LarissaLLE!",  name: "Larissa", role: "limited_novalues" },
};

const COOKIE = "lle_dossier_session";
function secret() { const s = process.env.LLE_SESSION_SECRET || process.env.TURSO_AUTH_TOKEN; if (!s) throw new Error("Segredo de sessão em falta"); return s; }
function sign(data: string) { return createHmac("sha256", secret()).update(data).digest("base64url"); }
function equal(a: string, b: string) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }
export async function authenticate(name: string, password: string) {
  const u = Object.hasOwn(USERS, name) ? USERS[name] : undefined;
  if (!u || !equal(u.password, password)) return null;
  const payload = Buffer.from(JSON.stringify({name: u.name, expires: Date.now() + 12 * 60 * 60 * 1000})).toString("base64url");
  (await cookies()).set(COOKIE, payload + "." + sign(payload), {httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 43200});
  return {name: u.name, role: u.role};
}
export async function clearSession() { (await cookies()).delete(COOKIE); }
export async function dossierUser() {
  try {
    const token = (await cookies()).get(COOKIE)?.value || "";
    const [payload, signature] = token.split(".");
    if (!payload || !signature || !equal(signature, sign(payload))) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data.name !== "string" || typeof data.expires !== "number" || data.expires <= Date.now() || !Object.hasOwn(USERS, data.name)) return null;
    const u = USERS[data.name];
    return u.role === "limited_novalues" ? null : {name: u.name, role: u.role};
  } catch { return null; }
}
