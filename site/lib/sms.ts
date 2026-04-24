/**
 * SMS alerts — stubbed until Twilio A2P 10DLC registration clears (~2–4 weeks).
 *
 * To activate later: uncomment the Twilio block, `npm install twilio`, and set
 * TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, SMS_ALERT_NUMBER env vars.
 */

export async function sendSms(to: string, body: string): Promise<void> {
  const enabled = process.env.SMS_ENABLED === "true";
  if (!enabled) {
    // Silent no-op in dev/stub mode
    if (process.env.NODE_ENV === "development") {
      console.log(`[sms:stub] to=${to} body=${body.slice(0, 80)}`);
    }
    return;
  }
  // TODO: once Twilio A2P approval lands:
  // const twilio = (await import("twilio")).default(
  //   process.env.TWILIO_ACCOUNT_SID!,
  //   process.env.TWILIO_AUTH_TOKEN!,
  // );
  // await twilio.messages.create({
  //   from: process.env.TWILIO_FROM_NUMBER!,
  //   to,
  //   body,
  // });
}

export const SMS_ALERT_NUMBER = process.env.SMS_ALERT_NUMBER || "";
