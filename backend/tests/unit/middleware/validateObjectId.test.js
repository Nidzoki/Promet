import { describe, it, expect } from '@jest/globals';
import { validateObjectId } from '../../../src/middleware/validateObjectId.js';

function makeNext() {
  const calls = [];
  const fn = (arg) => calls.push(arg);
  fn.calls = calls;
  return fn;
}

describe('validateObjectId middleware', () => {
  const middleware = validateObjectId('id');

  it('400 for a plain string that is not an ObjectId', () => {
    const next = makeNext();
    middleware({ params: { id: 'not-an-id' } }, {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
    expect(next.calls[0].message).toMatch(/invalid id/i);
  });

  it('400 for a 24-char non-hex string', () => {
    const next = makeNext();
    middleware({ params: { id: 'zzzzzzzzzzzzzzzzzzzzzzzz' } }, {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 for empty string', () => {
    const next = makeNext();
    middleware({ params: { id: '' } }, {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('calls next() with no arg for valid ObjectId', () => {
    const next = makeNext();
    middleware({ params: { id: '507f1f77bcf86cd799439011' } }, {}, next);
    expect(next.calls[0]).toBeUndefined();
  });

  it('reads the correct param when paramName differs from "id"', () => {
    const mw = validateObjectId('userId');
    const next = makeNext();
    mw({ params: { userId: 'bad' } }, {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
    expect(next.calls[0].message).toMatch(/userId/i);
  });
});
