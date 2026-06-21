import { describe, it, expect, beforeAll } from '@jest/globals';
import { TEST_SECRET, makeAdminToken, makePassengerToken, makeExpiredToken } from '../../helpers/authHelper.js';
import { requireAdmin } from '../../../src/middleware/requireAdmin.js';

function makeReq(authHeader) {
  return { header: (name) => (name === 'Authorization' ? authHeader : undefined) };
}

function makeNext() {
  const calls = [];
  const fn = (arg) => calls.push(arg);
  fn.calls = calls;
  return fn;
}

const FAKE_ID = '000000000000000000000001';

describe('requireAdmin middleware', () => {
  let validToken;

  beforeAll(() => {
    validToken = makeAdminToken(FAKE_ID);
  });

  it('401 when Authorization header missing', () => {
    const next = makeNext();
    requireAdmin(makeReq(undefined), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('401 when header does not start with Bearer', () => {
    const next = makeNext();
    requireAdmin(makeReq('Token abc'), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('401 when token signature is invalid', () => {
    const next = makeNext();
    requireAdmin(makeReq('Bearer invalid.jwt.token'), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('401 when token is expired', () => {
    const next = makeNext();
    requireAdmin(makeReq(`Bearer ${makeExpiredToken(FAKE_ID, 'admin')}`), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('403 when token role is passenger (not admin)', () => {
    const next = makeNext();
    requireAdmin(makeReq(`Bearer ${makePassengerToken(FAKE_ID)}`), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 403 });
  });

  it('calls next() and sets req.adminId for valid admin token', () => {
    const next = makeNext();
    const req = makeReq(`Bearer ${validToken}`);
    requireAdmin(req, {}, next);
    expect(next.calls[0]).toBeUndefined();
    expect(req.adminId).toBe(FAKE_ID);
  });
});
