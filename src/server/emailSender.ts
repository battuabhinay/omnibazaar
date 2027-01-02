import { readEnv, type RuntimeEnv } from "./runtimeEnv.ts";

/**
 * Transactional email delivery for account verification OTPs.
 * Supports Resend (`RESEND_API_KEY` + `EMAIL_FROM`). In local non-production
 * development (or when `EMAIL_ECHO_CODES=true`), codes are echoed back so
 * verification can be tested end-to-end without leaking codes in production.
 */
export interface EmailSettings {
  configured: boolean;
  provider: "resend" | null;
  echoCodes: boolean;
}

function hasResend(env?: RuntimeEnv): boolean {
  return Boolean(readEnv("RESEND_API_KEY", env) && readEnv("EMAIL_FROM", env));
}

export function getEmailSettings(env?: RuntimeEnv): EmailSettings {
  const resend = hasResend(env);
  const explicitEcho = readEnv("EMAIL_ECHO_CODES", env).toLowerCase() === "true";
  const isProduction = readEnv("NODE_ENV", env) === "production" || Boolean(env?.CF_PAGES);
  return {
    configured: resend,
    provider: resend ? "resend" : null,
    echoCodes: explicitEcho || (!resend && !isProduction),
  };
}

export interface EmailSendResult {
  sent: boolean;
  error?: string;
}

export async function sendVerificationEmail(
  env: RuntimeEnv | undefined,
  email: string,
  code: string,
  fullName: string
): Promise<EmailSendResult> {
  if (!hasResend(env)) {
    return { sent: false, error: "No email provider is configured." };
  }
  const apiKey = readEnv("RESEND_API_KEY", env);
  const from = readEnv("EMAIL_FROM", env);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `${code} is your Omni Bazaar verification code`,
        text: `Hi ${fullName || "there"},\n\nYour Omni Bazaar email verification code is ${code}.\nIt expires in 10 minutes.\n\nIf you did not create this account, you can ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e4e7ec;border-radius:12px;">
          <h2 style="color:#14284B;margin:0 0 12px;">Verify your Omni Bazaar email</h2>
          <p style="color:#475467;font-size:14px;line-height:1.5;">Hi ${fullName || "there"}, enter the code below to verify your email address. This code expires in 10 minutes.</p>
          <div style="margin:20px 0;padding:16px;background:#F6F7F9;border-radius:8px;text-align:center;font-size:28px;font-weight:700;letter-spacing:6px;color:#14284B;">${code}</div>
          <p style="color:#667085;font-size:12px;">If you did not request this account, you can safely ignore this message.</p>
        </div>`,
      }),
    });
    if (!res.ok) {
      const details = await res.text().catch(() => "");
      console.warn("Resend verification email failed:", res.status, details);
      return { sent: false, error: "Could not deliver the verification email right now." };
    }
    return { sent: true };
  } catch (error) {
    console.warn("Resend verification email error:", error);
    return { sent: false, error: "Could not deliver the verification email right now." };
  }
}
