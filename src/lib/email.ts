import { Resend } from "resend";

let _resend: Resend | null = null;

function getResend(): Resend {
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY || "");
  }
  return _resend;
}

const FROM_EMAIL = process.env.FROM_EMAIL || "SnapTrip <onboarding@resend.dev>";
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com";

// ─── Shared email chrome ────────────────────────────────────────────────────
function emailWrapper(body: string): string {
  return `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:40px 20px;background:#ffffff;">
  <div style="text-align:center;margin-bottom:28px;">
    <h1 style="color:#7c3aed;font-size:24px;margin:0;letter-spacing:-0.5px;">SnapTrip</h1>
    <p style="color:#94a3b8;margin:4px 0 0;font-size:13px;">AI Travel Planner</p>
  </div>
  ${body}
  <hr style="border:none;border-top:1px solid #e2e8f0;margin:32px 0;"/>
  <p style="color:#cbd5e1;font-size:12px;text-align:center;margin:0;">
    SnapTrip — Plan smarter, travel better. · <a href="${BASE_URL}" style="color:#7c3aed;text-decoration:none;">snaptripai.com</a>
  </p>
</div>`;
}

function ctaButton(text: string, url: string): string {
  return `<div style="text-align:center;margin:28px 0;">
    <a href="${url}" style="background:linear-gradient(135deg,#7c3aed,#db2777);color:white;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px;display:inline-block;">${text}</a>
  </div>`;
}

// ─── Welcome sequence ───────────────────────────────────────────────────────

export async function sendWelcomeSequence(
  to: string,
  name: string,
  referralCode: string
): Promise<void> {
  const firstName = name.split(" ")[0] || "there";
  const referralUrl = `${BASE_URL}/auth/signup?ref=${referralCode}`;

  // Day 0 — immediate
  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Welcome to SnapTrip, ${firstName}! 🗺️`,
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">You're in, ${firstName}!</h2>
      <p style="color:#475569;line-height:1.7;margin:0 0 16px;">
        SnapTrip uses AI to plan your perfect trip — just snap a photo of anywhere you want to go
        and we build you a full itinerary with budget, hotels, and day-by-day activities.
      </p>
      <p style="color:#475569;line-height:1.7;margin:0 0 24px;">
        <strong>Start with Snap Mode:</strong> upload a travel photo, Instagram save, or TikTok screenshot.
        Our AI detects the destination and plans your trip in seconds.
      </p>
      ${ctaButton("Try Snap Mode Now →", `${BASE_URL}/snap-trip`)}
      <p style="color:#64748b;font-size:13px;line-height:1.6;margin:20px 0 0;">
        🎁 <strong>Invite friends and earn free trip credits.</strong> Your referral link:<br/>
        <a href="${referralUrl}" style="color:#7c3aed;">${referralUrl}</a>
      </p>
    `),
  }).catch(console.error);

  // Day 1 — 24h later: nudge to try Snap Mode
  const day1 = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: `${firstName}, here's the fastest way to plan a trip`,
    scheduledAt: day1,
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">Drop a photo. Get a trip plan.</h2>
      <p style="color:#475569;line-height:1.7;margin:0 0 16px;">
        Most travel planners make you fill out forms. SnapTrip just needs a photo.
      </p>
      <p style="color:#475569;line-height:1.7;margin:0 0 8px;">Here's how it works:</p>
      <ol style="color:#475569;line-height:2;margin:0 0 24px;padding-left:20px;">
        <li>Upload any travel photo (Instagram, TikTok, Pinterest — anything)</li>
        <li>Our AI detects the destination instantly</li>
        <li>Get a full itinerary with budget, hotels, and activities</li>
      </ol>
      ${ctaButton("Snap a Photo Now →", `${BASE_URL}/snap-trip`)}
      <p style="color:#94a3b8;font-size:13px;margin:16px 0 0;">No signup required to try — but since you're already in, you can save and share your trip too.</p>
    `),
  } as Parameters<ReturnType<typeof getResend>["emails"]["send"]>[0]).catch(console.error);

  // Day 3 — 72h later: "your trip is waiting"
  const day3 = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: `${firstName}, your trip is waiting 🌏`,
    scheduledAt: day3,
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">Your next adventure is one photo away</h2>
      <p style="color:#475569;line-height:1.7;margin:0 0 16px;">
        You signed up 3 days ago — have you planned your next trip yet?
      </p>
      <p style="color:#475569;line-height:1.7;margin:0 0 24px;">
        Snap a photo of anywhere you want to go — a dream destination, a travel video you saved,
        or a place a friend mentioned — and SnapTrip builds your complete itinerary in seconds.
      </p>
      ${ctaButton("Plan My Trip Now →", `${BASE_URL}/snap-trip`)}
      <div style="background:#f8fafc;border-radius:10px;padding:16px;margin:20px 0 0;">
        <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">
          <strong>💡 Tip:</strong> Try uploading a screenshot from Instagram or TikTok —
          the AI is surprisingly good at detecting destinations from social media posts.
        </p>
      </div>
    `),
  } as Parameters<ReturnType<typeof getResend>["emails"]["send"]>[0]).catch(console.error);
}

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
      subject: "Reset your SnapTrip password",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #2563eb; font-size: 28px; margin: 0;">SnapTrip</h1>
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
            SnapTrip — Plan smarter, travel better.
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
      subject: "Verify your SnapTrip email",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #2563eb; font-size: 28px; margin: 0;">SnapTrip</h1>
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
          <p style="color: #cbd5e1; font-size: 12px; text-align: center;">SnapTrip — Plan smarter, travel better.</p>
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
