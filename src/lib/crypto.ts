import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Versleutelt gevoelige gegevens (zoals de Daikin-sleutels) voor ze in de
 * databank gaan. AES-256-GCM met een sleutel afgeleid van een geheim.
 * Wie de databank ziet, kan zo toch je warmtepompen niet bedienen.
 */
export function encrypt(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(sealed: string, secret: string): string {
  const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !data) throw new Error("Ongeldige versleutelde waarde.");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

function key(secret: string): Buffer {
  return createHash("sha256").update(`home-assistent:${secret}`).digest();
}
