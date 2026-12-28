import { readEnv, type RuntimeEnv } from "./runtimeEnv.ts";

/**
 * SMS delivery for phone OTPs. Twilio is wired through its REST API; when no
 * provider is configured the codes are echoed back only for local development
 * (`OTP_ECHO_CODES=true` or a non-production Node runtime), never in production.
 */
export interface SmsSettings {
  configured: boolean;
  provider: "twilio" | null;
  echoCodes: boolean;
}

function hasTwilio(env?: RuntimeEnv): boolean {
  return Boolean(
    readEnv("TWILIO_ACCOUNT_SID", env) &&
      readEnv("TWILIO_AUTH_TOKEN", env) &&
      readEnv("TWILIO_FROM_NUMBER", env)
  );
}

export function getSmsSettings(env?: RuntimeEnv): SmsSettings {
  const twilio = hasTwilio(env);
  const explicitEcho = readEnv("OTP_ECHO_CODES", env).toLowerCase() === "true";
  const isProduction = readEnv("NODE_ENV", env) === "production" || Boolean(env?.CF_PAGES);
  return {
    configured: twilio,
    provider: twilio ? "twilio" : null,
    echoCodes: explicitEcho || (!twilio && !isProduction),
  };
}

export interface SmsSendResult {
  sent: boolean;
  error?: string;
}

export async function sendSmsCode(
  env: RuntimeEnv | undefined,
  phone: string,
  code: string
): Promise<SmsSendResult> {
  if (!hasTwilio(env)) {
    return { sent: false, error: "No SMS provider is configured." };
  }
  const accountSid = readEnv("TWILIO_ACCOUNT_SID", env);
  const authToken = readEnv("TWILIO_AUTH_TOKEN", env);
  const fromNumber = readEnv("TWILIO_FROM_NUMBER", env);
  const body = new URLSearchParams({
    To: phone,
    From: fromNumber,
    Body: `${code} is your Omnibazaar verification code. It expires in 5 minutes.`,
  });
  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }
    );
    if (!res.ok) {
      const details = await res.text().catch(() => "");
      console.warn("Twilio OTP send failed:", res.status, details);
      return { sent: false, error: "Could not deliver the verification code right now." };
    }
    return { sent: true };
  } catch (error) {
    console.warn("Twilio OTP send error:", error);
    return { sent: false, error: "Could not deliver the verification code right now." };
  }
}
