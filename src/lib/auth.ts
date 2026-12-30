import { environment } from "@/lib/environment";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

function signingKey() {
  if (!environment().secret) throw new Error("Session signing unavailable");
  return new TextEncoder().encode(environment().secret);
}

export interface UserPayload {
  id: string;
  email: string;
  name: string;
}

// ─── Database-Backed Auth ───────────────────────────────────

export async function createUser(
  email: string,
  password: string,
  name: string
): Promise<UserPayload> {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new Error("Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
    },
  });

  return { id: user.id, email: user.email, name: user.name ?? "" };
}

export async function verifyCredentials(
  email: string,
  password: string
): Promise<UserPayload> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error("Invalid email or password");
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new Error("Invalid email or password");
  }

  return { id: user.id, email: user.email, name: user.name ?? "" };
}

export async function createToken(user: UserPayload): Promise<string> {
  const { production, name } = environment();
  return new SignJWT({ id: user.id, email: user.email, name: user.name, ...(production ? {} : {aud: name}) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(signingKey());
}

export async function verifyToken(token: string): Promise<UserPayload | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    if (environment().production ? payload.aud !== undefined : payload.aud !== environment().name) return null;
    if (typeof payload.id !== "string" || !payload.id) return null;
    return payload as unknown as UserPayload;
  } catch {
    return null;
  }
}
