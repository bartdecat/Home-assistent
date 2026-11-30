import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

// Alle login-adressen van Better Auth (/api/auth/...) lopen via deze route.
export async function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
