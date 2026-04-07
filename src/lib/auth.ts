import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "tripai-dev-secret-change-in-production"
);

export interface UserPayload {
  id: string;
  email: string;
  name: string;
}

// ─── In-Memory User Store (MVP) ─────────────────────────────
// Replace with Prisma/DB in production

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

const users = new Map<string, StoredUser>();

let idCounter = 1;

export async function createUser(
  email: string,
  password: string,
  name: string
): Promise<UserPayload> {
  if (users.has(email)) {
    throw new Error("Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const id = `user_${idCounter++}`;

  const user: StoredUser = {
    id,
    email,
    name,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  users.set(email, user);

  return { id, email, name };
}

export async function verifyCredentials(
  email: string,
  password: string
): Promise<UserPayload> {
  const user = users.get(email);
  if (!user) {
    throw new Error("Invalid email or password");
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new Error("Invalid email or password");
  }

  return { id: user.id, email: user.email, name: user.name };
}

export async function createToken(user: UserPayload): Promise<string> {
  return new SignJWT({ id: user.id, email: user.email, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<UserPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as UserPayload;
  } catch {
    return null;
  }
}
