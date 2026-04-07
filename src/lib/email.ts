import { Resend } from "resend";

let _resend: Resend | null = null;

function getResend(): Resend {
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY || "");
  }
  return _resend;
}

const FROM_EMAIL = process.env.FROM_EMAIL || "VoyageIQ <onboarding@resend.dev>";

export async function sendPasswordResetEmail(
  to: string,
  resetToken: string
): Promise<boolean> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const resetUrl = `${baseUrl}/auth/reset-password?token=${resetToken}`;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: "Reset your VoyageIQ password",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #2563eb; font-size: 28px; margin: 0;">VoyageIQ</h1>
            <p style="color: #64748b; margin-top: 4px;">AI Travel Planner</p>
          </div>

          <h2 style="color: #0f172a; font-size: 20px; margin-bottom: 12px;">Reset your password</h2>
          <p style="color: #475569; line-height: 1.6; margin-bottom: 24px;">
            We received a request to reset the password for your account. Click the button below to create a new password. This link expires in 1 hour.
          </p>

          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetUrl}"
               style="background-color: #2563eb; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px; display: inline-block;">
              Reset Password
            </a>
          </div>

          <p style="color: #94a3b8; font-size: 13px; line-height: 1.5;">
            If you didn't request this, you can safely ignore this email. Your password will remain unchanged.
          </p>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;" />
          <p style="color: #cbd5e1; font-size: 12px; text-align: center;">
            VoyageIQ — Plan smarter, travel better.
          </p>
        </div>
      `,
    });

    if (error) {
      console.error("Email send error:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Email send exception:", err);
    return false;
  }
}

export async function sendVerificationEmail(
  to: string,
  verifyToken: string
): Promise<boolean> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${verifyToken}`;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: "Verify your VoyageIQ email",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #2563eb; font-size: 28px; margin: 0;">VoyageIQ</h1>
            <p style="color: #64748b; margin-top: 4px;">AI Travel Planner</p>
          </div>
          <h2 style="color: #0f172a; font-size: 20px; margin-bottom: 12px;">Verify your email</h2>
          <p style="color: #475569; line-height: 1.6; margin-bottom: 24px;">
            Thanks for signing up! Click the button below to verify your email address.
          </p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${verifyUrl}" style="background-color: #2563eb; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px; display: inline-block;">
              Verify Email
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 13px; line-height: 1.5;">
            If you didn't create an account, you can safely ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;" />
          <p style="color: #cbd5e1; font-size: 12px; text-align: center;">VoyageIQ — Plan smarter, travel better.</p>
        </div>
      `,
    });
    if (error) {
      console.error("Verification email error:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Verification email exception:", err);
    return false;
  }
}
