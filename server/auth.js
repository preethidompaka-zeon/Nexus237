import crypto from 'node:crypto';

const TOKEN_SECRET = process.env.AUTH_SECRET || 'papergen-ignite-2026-dev-secret';

const DEMO_USERS = [
  { id: 'u-teacher', name: 'Prof. Sharma', email: 'teacher@papergen.ai', role: 'Teacher' },
  { id: 'u-hod', name: 'Dr. Rao (HOD)', email: 'hod@papergen.ai', role: 'HOD' },
  { id: 'u-admin', name: 'Exam Cell Admin', email: 'admin@papergen.ai', role: 'Admin' },
];

export function signToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig !== expected) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (decoded.exp && decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function authenticateDemoUser(email) {
  const user = DEMO_USERS.find((u) => u.email.toLowerCase() === String(email || '').toLowerCase());
  if (!user) return null;
  return { user, token: signToken(user) };
}

export function listDemoRoles() {
  return DEMO_USERS;
}
