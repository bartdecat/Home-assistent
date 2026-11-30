import { connection } from "next/server";
import { isValidBridgeToken } from "@/lib/config";
import { parseP1Payload } from "@/lib/p1/reading";
import { saveReading } from "@/lib/p1/store";
import { getStore } from "@/lib/storage/store";

/**
 * Hier stuurt de brug op de Raspberry Pi de P1-metingen naartoe.
 * Geen Google-login (de Pi kan dat niet), maar een geheime sleutel: P1_BRIDGE_TOKEN.
 */
export async function POST(request: Request) {
  await connection();
  if (!isValidBridgeToken(request.headers.get("authorization"))) {
    return Response.json({ error: "Geen toegang." }, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Ongeldige JSON." }, { status: 400 });
  }
  const parsed = parseP1Payload(payload, Date.now());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  await saveReading(getStore(), parsed.reading);
  return Response.json({ ok: true });
}
