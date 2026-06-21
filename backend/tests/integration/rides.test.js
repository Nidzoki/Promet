import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makeAdminToken, authHeader } from '../helpers/authHelper.js';
import { validRideBody } from '../helpers/fixtures.js';
import { seedTestData } from '../../src/seedTest.js';

let ctx;
let adminAuth;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
  adminAuth = authHeader(makeAdminToken(ctx.admin._id));
});

afterAll(disconnect);

function rideBody(overrides = {}) {
  return {
    ...validRideBody(
      ctx.line._id,
      ctx.operator._id,
      ctx.operator.drivers[0]._id,
      ctx.operator.vehicles[0]._id,
    ),
    ...overrides,
  };
}

describe('GET /api/rides', () => {
  it('200 without token (public)', async () => {
    const res = await request(app).get('/api/rides');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('filters by lineId', async () => {
    const res = await request(app).get(`/api/rides?lineId=${ctx.line._id}`);
    expect(res.status).toBe(200);
    res.body.forEach((r) => expect(r.lineId).toBe(ctx.line._id.toString()));
  });

  it('filters by operatorId', async () => {
    const res = await request(app).get(`/api/rides?operatorId=${ctx.operator._id}`);
    expect(res.status).toBe(200);
    res.body.forEach((r) => expect(r.operatorId).toBe(ctx.operator._id.toString()));
  });
});

describe('POST /api/rides', () => {
  it('401 without token', async () => {
    const res = await request(app).post('/api/rides').send(rideBody());
    expect(res.status).toBe(401);
  });

  it('400 when arrivalTime is before departureTime', async () => {
    const now = Date.now();
    const res = await request(app).post('/api/rides').set(adminAuth).send(
      rideBody({
        departureTime: new Date(now + 7_200_000).toISOString(),
        arrivalTime: new Date(now + 3_600_000).toISOString(),
      }),
    );
    expect(res.status).toBe(400);
  });

  it('400 when driver not in operator', async () => {
    const res = await request(app).post('/api/rides').set(adminAuth).send(
      rideBody({ assignedDriverId: '000000000000000000000099' }),
    );
    expect(res.status).toBe(400);
  });

  it('400 when vehicle has capacity 0', async () => {
    const res = await request(app).post('/api/rides').set(adminAuth).send(
      rideBody({ assignedVehicleId: ctx.operator.vehicles[1]._id.toString() }),
    );
    expect(res.status).toBe(400);
  });

  it('201 creates ride with valid data', async () => {
    const res = await request(app).post('/api/rides').set(adminAuth).send(rideBody());
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('_id');
    ctx._createdRideId = res.body._id;
  });
});

describe('GET /api/rides/:id', () => {
  it('400 for invalid ObjectId', async () => {
    const res = await request(app).get('/api/rides/not-an-id');
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).get('/api/rides/000000000000000000000099');
    expect(res.status).toBe(404);
  });

  it('200 returns ride', async () => {
    const res = await request(app).get(`/api/rides/${ctx.ride._id}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(ctx.ride._id.toString());
  });
});

describe('PUT /api/rides/:id', () => {
  it('401 without token', async () => {
    const res = await request(app).put(`/api/rides/${ctx.ride._id}`).send(rideBody());
    expect(res.status).toBe(401);
  });

  it('200 updates ride', async () => {
    const body = rideBody();
    const res = await request(app).put(`/api/rides/${ctx.ride._id}`).set(adminAuth).send(body);
    expect(res.status).toBe(200);
  });

  it('400 when Mongoose pre-validate hook catches bad data (arrival before departure)', async () => {
    const now = Date.now();
    const res = await request(app).put(`/api/rides/${ctx.ride._id}`).set(adminAuth).send(
      rideBody({
        departureTime: new Date(now + 7_200_000).toISOString(),
        arrivalTime: new Date(now + 3_600_000).toISOString(),
      }),
    );
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/rides/:id', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).delete('/api/rides/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('204 deletes ride', async () => {
    const res = await request(app).delete(`/api/rides/${ctx._createdRideId}`).set(adminAuth);
    expect(res.status).toBe(204);
  });
});
