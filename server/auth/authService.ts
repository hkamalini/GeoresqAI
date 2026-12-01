import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SERVER_CONFIG } from '../config/env.ts';
import type { UserRole, UserSession } from '../../src/types/disaster.ts';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

const USERS_FILE = path.join(SERVER_CONFIG.dataDir, 'users.json');

function ensureDataDir(): void {
  if (!fs.existsSync(SERVER_CONFIG.dataDir)) {
    fs.mkdirSync(SERVER_CONFIG.dataDir, { recursive: true });
  }
}

function loadUsers(): StoredUser[] {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]): void {
  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derived.length !== storedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function signSessionToken(session: UserSession): string {
  const payload = {
    ...session,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SERVER_CONFIG.sessionSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): UserSession | null {
  if (!token || !token.includes('.')) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SERVER_CONFIG.sessionSecret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return {
      id: String(decoded.id),
      email: String(decoded.email),
      name: String(decoded.name),
      role: decoded.role as UserRole,
      isDemo: Boolean(decoded.isDemo),
    };
  } catch {
    return null;
  }
}

export function registerUser(
  email: string,
  password: string,
  name: string,
  role: UserRole
): { user?: UserSession; token?: string; error?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@') || password.length < 8) {
    return { error: 'Valid email and password (minimum 8 characters) are required.' };
  }
  const users = loadUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    return { error: 'An account with this email already exists. Please sign in.' };
  }
  const { salt, hash } = hashPassword(password);
  const newUser: StoredUser = {
    id: `usr_${crypto.randomUUID().slice(0, 8)}`,
    email: normalizedEmail,
    name: name.trim() || normalizedEmail.split('@')[0],
    role,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  saveUsers(users);

  const session: UserSession = {
    id: newUser.id,
    email: newUser.email,
    name: newUser.name,
    role: newUser.role,
    isDemo: false,
  };
  return { user: session, token: signSessionToken(session) };
}

export function authenticateUser(
  email: string,
  password: string,
  requestedRole?: UserRole
): { user?: UserSession; token?: string; error?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const users = loadUsers();
  const found = users.find((u) => u.email === normalizedEmail);
  if (!found) {
    return { error: 'Account not found. Create an account or use Demo Access.' };
  }
  if (!verifyPassword(password, found.salt, found.passwordHash)) {
    return { error: 'Invalid email or password.' };
  }
  const session: UserSession = {
    id: found.id,
    email: found.email,
    name: found.name,
    role: requestedRole || found.role,
    isDemo: false,
  };
  return { user: session, token: signSessionToken(session) };
}

export function createDemoSession(role: UserRole): { user: UserSession; token: string } {
  const roleLabelMap: Record<UserRole, string> = {
    Administrator: 'Demo Command Admin',
    'Disaster Analyst': 'Demo Geospatial Analyst',
    'Emergency Responder': 'Demo Field Responder',
  };
  const session: UserSession = {
    id: `demo_${crypto.randomUUID().slice(0, 6)}`,
    email: `${role.toLowerCase().replace(/\s+/g, '.')}@demo.disasterguard.local`,
    name: roleLabelMap[role],
    role,
    isDemo: true,
  };
  return { user: session, token: signSessionToken(session) };
}

export function hasRegisteredUsers(): boolean {
  return loadUsers().length > 0;
}
