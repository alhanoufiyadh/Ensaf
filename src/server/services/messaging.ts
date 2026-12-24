// Messaging adapter — SIMULATED (allowed by the challenge, p3).
// Nothing leaves the machine: messages are stored in SimulatedMessage and
// printed to the server console. Replacing these two functions with a real
// SMS/email gateway would not affect any other module.
import type { Tx } from "@/lib/db";

export async function sendSms(tx: Tx, to: string, body: string, relatedUserId?: number) {
  await tx.simulatedMessage.create({ data: { channel: "SMS", recipient: to, body, relatedUserId } });
  if (process.env.NODE_ENV !== "test") console.log(`[SIMULATED SMS] to ${to}: ${body}`);
}

export async function sendEmail(tx: Tx, to: string, subject: string, body: string, relatedUserId?: number) {
  await tx.simulatedMessage.create({ data: { channel: "EMAIL", recipient: to, subject, body, relatedUserId } });
  if (process.env.NODE_ENV !== "test") console.log(`[SIMULATED EMAIL] to ${to}: ${subject}`);
}
