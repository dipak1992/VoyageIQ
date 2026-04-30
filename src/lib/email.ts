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
    <p style="color:#94a3b8;margin:4px 0 0;font-size:13px;">Travel Decision Hub</p>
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
        and we build a realistic trip check with budget truth, confidence signals, hotels, and day-by-day activities.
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
        <li>Get a realistic trip check with budget, hotels, and activities</li>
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

// ─── Checkout confirmation (user) ──────────────────────────────────────────

export async function sendCheckoutConfirmationEmail(
  to: string,
  name: string,
  plan: "pro_monthly" | "pro_yearly" | "per_trip",
  amountPaid: number
): Promise<void> {
  const firstName = name.split(" ")[0] || "there";
  const isPro = plan !== "per_trip";
  const planLabel = plan === "pro_yearly" ? "Pro (Yearly)" : plan === "pro_monthly" ? "Pro (Monthly)" : "Per Trip Credit";

  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: isPro ? `Welcome to SnapTrip Pro! 🎉` : `Your trip credit is ready ✈️`,
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">
        ${isPro ? `You're now on Pro, ${firstName}!` : `Your trip credit is ready, ${firstName}!`}
      </h2>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:16px;margin:0 0 20px;">
        <p style="color:#166534;font-size:14px;margin:0 0 4px;font-weight:600;">Payment confirmed</p>
        <p style="color:#166534;font-size:13px;margin:0;">${planLabel} — $${amountPaid.toFixed(2)} charged</p>
      </div>
      ${isPro ? `
      <p style="color:#475569;line-height:1.7;margin:0 0 16px;">Your Pro account is now active. Here's what you've unlocked:</p>
      <ul style="color:#475569;line-height:2;margin:0 0 24px;padding-left:20px;">
        <li>Unlimited AI trip plans</li>
        <li>Full itineraries — all days visible, no blur</li>
        <li>Unlimited Snap Mode photo trips</li>
        <li>Unlimited Maya AI chat</li>
        <li>Unlimited saves & shareable links</li>
      </ul>
      ` : `
      <p style="color:#475569;line-height:1.7;margin:0 0 24px;">
        You have 1 trip credit ready to use. Generate any realistic trip check — confidence signals, day-by-day itinerary, budget, hotels, and activities. Credits never expire.
      </p>
      `}
      ${ctaButton(isPro ? "Start Planning →" : "Use My Credit →", `${BASE_URL}/dashboard`)}
      <p style="color:#94a3b8;font-size:12px;margin:16px 0 0;">
        Questions? Reply to this email or contact us at hello@snaptripai.com
      </p>
    `),
  }).catch(console.error);
}

// ─── Password changed (user) ────────────────────────────────────────────────

export async function sendPasswordChangedEmail(
  to: string,
  name: string
): Promise<void> {
  const firstName = name.split(" ")[0] || "there";

  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: "Your SnapTrip password was changed",
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">Password changed successfully</h2>
      <p style="color:#475569;line-height:1.7;margin:0 0 16px;">
        Hi ${firstName}, your SnapTrip password was just changed successfully.
      </p>
      <p style="color:#475569;line-height:1.7;margin:0 0 24px;">
        If you made this change, you're all set. If you did <strong>not</strong> change your password,
        your account may be compromised — reset your password immediately.
      </p>
      ${ctaButton("Reset Password →", `${BASE_URL}/auth/forgot-password`)}
      <p style="color:#94a3b8;font-size:12px;margin:16px 0 0;">
        If you changed your password yourself, ignore this email.
      </p>
    `),
  }).catch(console.error);
}

// ─── Trip ready email ───────────────────────────────────────────────────────

export async function sendTripReadyEmail(
  to: string,
  name: string,
  tripId: string,
  destination: string,
  country: string,
  days: number,
  budget: number,
  isNepal: boolean
): Promise<void> {
  const firstName = name.split(" ")[0] || "there";
  const tripUrl = `${BASE_URL}/plan/${encodeURIComponent(country)}?tripId=${tripId}`;

  const nepalBlock = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:16px;margin:20px 0;">
      <p style="color:#166534;font-size:13px;font-weight:600;margin:0 0 6px;">🏔️ Nepal Expert Mode activated</p>
      <p style="color:#166534;font-size:13px;margin:0;line-height:1.6;">
        Your plan includes real altitude data, permit costs, teahouse-by-teahouse itinerary,
        and safety warnings — built from our Nepal trekking database, not generic AI guesses.
      </p>
    </div>`;

  const genericBlock = `
    <p style="color:#475569;line-height:1.7;margin:0 0 16px;">
      Your plan includes a day-by-day itinerary, budget breakdown, hotel picks, and restaurant recommendations —
      all personalized to your travel style.
    </p>`;

  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: isNepal
      ? `Your Nepal trek plan is ready 🏔️`
      : `Your ${destination} trip plan is ready ✈️`,
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">
        ${isNepal ? `Your Nepal trek plan is ready, ${firstName}!` : `Your ${destination} plan is ready, ${firstName}!`}
      </h2>
      <p style="color:#475569;line-height:1.7;margin:0 0 4px;">
        <strong>${destination}</strong> · ${days} days · ~$${budget.toLocaleString()} budget
      </p>
      ${isNepal ? nepalBlock : genericBlock}
      ${ctaButton(`View My ${isNepal ? "Trek" : "Trip"} Plan →`, tripUrl)}
      <p style="color:#94a3b8;font-size:12px;margin:16px 0 0;">
        Your plan is saved to your dashboard. Share it with travel buddies or edit the itinerary anytime.
      </p>
    `),
  }).catch(console.error);
}

// ─── First trip follow-up (retention) ──────────────────────────────────────

export async function sendFirstTripFollowupEmail(
  to: string,
  name: string,
  tripId: string,
  destination: string,
  country: string,
  days: number,
  budget: number
): Promise<void> {
  const firstName = name.split(" ")[0] || "there";
  const tripUrl = `${BASE_URL}/plan/${encodeURIComponent(country)}?tripId=${tripId}`;
  const snapUrl = `${BASE_URL}/snap-trip`;
  const shareUrl = `${BASE_URL}/dashboard`;

  // Schedule for 2 days later — brings user back when they'd otherwise forget
  const scheduledAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

  getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Your ${destination} itinerary is ready — ${days} days, $${budget.toLocaleString()} budget`,
    scheduledAt,
    html: emailWrapper(`
      <h2 style="color:#0f172a;font-size:20px;margin:0 0 12px;">
        ${firstName}, your ${destination} trip is waiting for you
      </h2>
      <div style="background:linear-gradient(135deg,#f5f3ff,#fdf2f8);border:1px solid #e9d5ff;border-radius:12px;padding:20px;margin:0 0 20px;">
        <p style="color:#6d28d9;font-size:15px;font-weight:600;margin:0 0 8px;">
          ${destination} · ${days} days · ~$${budget.toLocaleString()}
        </p>
        <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">
          Full day-by-day itinerary with hotels, restaurants, and local tips — all saved to your dashboard.
        </p>
      </div>
      ${ctaButton(`View My ${destination} Plan →`, tripUrl)}
      <div style="background:#f8fafc;border-radius:10px;padding:16px;margin:20px 0 0;">
        <p style="color:#475569;font-size:13px;line-height:1.6;margin:0 0 8px;">
          <strong>What to do next:</strong>
        </p>
        <ul style="color:#475569;font-size:13px;line-height:2;margin:0;padding-left:18px;">
          <li><a href="${tripUrl}" style="color:#7c3aed;text-decoration:none;">Review your itinerary</a> and tweak the details</li>
          <li><a href="${shareUrl}" style="color:#7c3aed;text-decoration:none;">Share it with travel buddies</a> to plan together</li>
          <li><a href="${snapUrl}" style="color:#7c3aed;text-decoration:none;">Snap another photo</a> to plan a second trip</li>
        </ul>
      </div>
      <p style="color:#94a3b8;font-size:12px;margin:20px 0 0;">
        This was your first AI trip plan — we'd love to hear how it went! Reply to this email anytime.
      </p>
    `),
  } as Parameters<ReturnType<typeof getResend>["emails"]["send"]>[0]).catch(console.error);
}

// ─── Admin notifications (hello@snaptripai.com) ─────────────────────────────

const ADMIN_EMAIL = "hello@snaptripai.com";

export async function notifyAdminNewSignup(
  userEmail: string,
  userName: string,
  referred: boolean
): Promise<void> {
  getResend().emails.send({
    from: FROM_EMAIL,
    to: ADMIN_EMAIL,
    subject: `🆕 New signup: ${userName}`,
    html: `
      <div style="font-family:monospace;max-width:480px;margin:0 auto;padding:24px;background:#0f172a;color:#e2e8f0;border-radius:12px;">
        <p style="font-size:18px;font-weight:bold;margin:0 0 16px;color:#7c3aed;">🆕 New Signup</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Name:</span> ${userName}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Email:</span> ${userEmail}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Referred:</span> ${referred ? "✅ Yes" : "No"}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Time:</span> ${new Date().toUTCString()}</p>
      </div>
    `,
  }).catch(console.error);
}

export async function notifyAdminCheckout(
  userEmail: string,
  userName: string,
  plan: string,
  amountPaid: number
): Promise<void> {
  getResend().emails.send({
    from: FROM_EMAIL,
    to: ADMIN_EMAIL,
    subject: `💰 New payment: ${plan} — $${amountPaid.toFixed(2)}`,
    html: `
      <div style="font-family:monospace;max-width:480px;margin:0 auto;padding:24px;background:#0f172a;color:#e2e8f0;border-radius:12px;">
        <p style="font-size:18px;font-weight:bold;margin:0 0 16px;color:#10b981;">💰 New Payment</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Name:</span> ${userName}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Email:</span> ${userEmail}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Plan:</span> ${plan}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Amount:</span> $${amountPaid.toFixed(2)}</p>
        <p style="margin:4px 0;"><span style="color:#94a3b8;">Time:</span> ${new Date().toUTCString()}</p>
      </div>
    `,
  }).catch(console.error);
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
            <p style="color: #64748b; margin-top: 4px;">Travel Decision Hub</p>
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
            <p style="color: #64748b; margin-top: 4px;">Travel Decision Hub</p>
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
