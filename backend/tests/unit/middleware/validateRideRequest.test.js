import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock models before importing the middleware (ESM requires unstable_mockModule + dynamic import)
const mockLineFindById = jest.fn();
const mockOperatorFindById = jest.fn();

await jest.unstable_mockModule('../../../src/models/Line.js', () => ({
  default: { findById: (...a) => mockLineFindById(...a) },
}));

await jest.unstable_mockModule('../../../src/models/Operator.js', () => ({
  default: { findById: (...a) => mockOperatorFindById(...a) },
}));

const { validateRideRequest } = await import('../../../src/middleware/validateRideRequest.js');

const VALID_OP_ID = '000000000000000000000010';
const VALID_LINE_ID = '000000000000000000000011';
const VALID_DRIVER_ID = '000000000000000000000012';
const VALID_VEHICLE_ID = '000000000000000000000013';

function chainedMock(resolvedValue) {
  return { select: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(resolvedValue) }) };
}

function makeReq(body = {}) {
  return {
    body: {
      lineId: VALID_LINE_ID,
      operatorId: VALID_OP_ID,
      assignedDriverId: VALID_DRIVER_ID,
      assignedVehicleId: VALID_VEHICLE_ID,
      departureTime: new Date(Date.now() + 3_600_000).toISOString(),
      arrivalTime: new Date(Date.now() + 7_200_000).toISOString(),
      ...body,
    },
  };
}

function makeNext() {
  const calls = [];
  const fn = (arg) => calls.push(arg);
  fn.calls = calls;
  return fn;
}

const goodLine = { operatorId: { toString: () => VALID_OP_ID } };
const goodOperator = {
  drivers: [{ _id: { toString: () => VALID_DRIVER_ID } }],
  vehicles: [{ _id: { toString: () => VALID_VEHICLE_ID }, capacity: 80 }],
};

describe('validateRideRequest middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLineFindById.mockReturnValue(chainedMock(goodLine));
    mockOperatorFindById.mockReturnValue(chainedMock(goodOperator));
  });

  it('400 when lineId is missing', async () => {
    const next = makeNext();
    await validateRideRequest(makeReq({ lineId: undefined }), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when operatorId is missing', async () => {
    const next = makeNext();
    await validateRideRequest(makeReq({ operatorId: undefined }), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when assignedDriverId is missing', async () => {
    const next = makeNext();
    await validateRideRequest(makeReq({ assignedDriverId: undefined }), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when assignedVehicleId is missing', async () => {
    const next = makeNext();
    await validateRideRequest(makeReq({ assignedVehicleId: undefined }), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when departureTime is missing', async () => {
    const next = makeNext();
    await validateRideRequest(makeReq({ departureTime: undefined }), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when arrivalTime is before departureTime', async () => {
    const now = Date.now();
    const next = makeNext();
    await validateRideRequest(
      makeReq({
        departureTime: new Date(now + 7_200_000).toISOString(),
        arrivalTime: new Date(now + 3_600_000).toISOString(),
      }),
      {},
      next,
    );
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('404 when line not found', async () => {
    mockLineFindById.mockReturnValue(chainedMock(null));
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 404 });
  });

  it('400 when line does not belong to operator', async () => {
    mockLineFindById.mockReturnValue(
      chainedMock({ operatorId: { toString: () => 'different-operator-id' } }),
    );
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('404 when operator not found', async () => {
    mockOperatorFindById.mockReturnValue(chainedMock(null));
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 404 });
  });

  it('400 when driver not in operator', async () => {
    mockOperatorFindById.mockReturnValue(
      chainedMock({
        drivers: [{ _id: { toString: () => 'other-driver-id' } }],
        vehicles: goodOperator.vehicles,
      }),
    );
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when vehicle not in operator', async () => {
    mockOperatorFindById.mockReturnValue(
      chainedMock({
        drivers: goodOperator.drivers,
        vehicles: [{ _id: { toString: () => 'other-vehicle-id' }, capacity: 80 }],
      }),
    );
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('400 when vehicle capacity is 0', async () => {
    mockOperatorFindById.mockReturnValue(
      chainedMock({
        drivers: goodOperator.drivers,
        vehicles: [{ _id: { toString: () => VALID_VEHICLE_ID }, capacity: 0 }],
      }),
    );
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toMatchObject({ statusCode: 400 });
  });

  it('calls next() with no arg when all validations pass', async () => {
    const next = makeNext();
    await validateRideRequest(makeReq(), {}, next);
    expect(next.calls[0]).toBeUndefined();
  });
});
