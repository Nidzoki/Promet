import { describe, it, expect, beforeAll } from '@jest/globals';
import { makeAdminToken, makePassengerToken, makeExpiredToken } from '../../helpers/authHelper.js';
import { requirePassenger } from '../../../src/middleware/requirePassenger.js';

function makeReq(authHeader) {
  return { header: (name) => (name === 'Authorization' ? authHeader : undefined) };
}

function makeNext() {
  const calls = [];
  const fn = (arg) => calls.push(arg);
  fn.calls = calls;
  return fn;
}

const FAKE_ID = '000000000000000000000002';

describe('requirePassenger middleware', () => {
  let validToken;

  beforeAll(() => {
    validToken = makePassengerToken(FAKE_ID);
  });

  it('401 when Authorization header missing', () => {
    const next = makeNext();
    requirePassenger(makeReq(undefined), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('401 when header does not start with Bearer', () => {
    const next = makeNext();
    requirePassenger(makeReq('Basic xyz'), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('401 when token signature is invalid', () => {
    const next = makeNext();
    requirePassenger(makeReq('Bearer bad.token.here'), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('401 when token is expired', () => {
    const next = makeNext();
    requirePassenger(makeReq(`Bearer ${makeExpiredToken(FAKE_ID, 'passenger')}`), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 401 });
  });

  it('403 when token role is admin (not passenger)', () => {
    const next = makeNext();
    requirePassenger(makeReq(`Bearer ${makeAdminToken(FAKE_ID)}`), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 403 });
  });

  it('calls next() and sets req.passengerId for valid passenger token', () => {
    const next = makeNext();
    const req = makeReq(`Bearer ${validToken}`);
    requirePassenger(req, {}, next);
    expect(next.calls[0]).toBeUndefined();
    expect(req.passengerId).toBe(FAKE_ID);
  });
});
