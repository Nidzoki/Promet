import jwt from 'jsonwebtoken';

export const TEST_SECRET = 'test-jwt-secret-for-promet';

// Set before any middleware imports read process.env.JWT_SECRET
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '1h';

export function makeAdminToken(adminId) {
  return jwt.sign({ sub: adminId.toString(), role: 'admin' }, TEST_SECRET, { expiresIn: '1h' });
}

export function makePassengerToken(passengerId) {
  return jwt.sign({ sub: passengerId.toString(), role: 'passenger' }, TEST_SECRET, { expiresIn: '1h' });
}

export function makeExpiredToken(id, role = 'admin') {
  return jwt.sign({ sub: id.toString(), role }, TEST_SECRET, { expiresIn: '-1s' });
}

export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}
