"use server";
import { authenticate, clearSession } from "./session";
export async function loginLle(name: string, password: string) { return authenticate(name, password); }
export async function logoutLle() { await clearSession(); }
