import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makeAdminToken, makePassengerToken, authHeader } from '../helpers/authHelper.js';
import { seedTestData } from '../../src/seedTest.js';

let ctx;
let adminAuth;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
  adminAuth = authHeader(makeAdminToken(ctx.admin._id));
});

afterAll(disconnect);

describe('GET /api/stats/summary', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/stats/summary');
    expect(res.status).toBe(401);
  });

  it('200 returns counts with expected shape', async () => {
    const res = await request(app).get('/api/stats/summary').set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('operatorCount');
    expect(res.body).toHaveProperty('lineCount');
    expect(res.body).toHaveProperty('rideCount');
    expect(res.body).toHaveProperty('passengerCount');
    expect(res.body).toHaveProperty('pendingCount');
    expect(res.body).toHaveProperty('activeTicketTypes');
    expect(res.body.passengerCount).toBeGreaterThan(0);
    expect(res.body.pendingCount).toBeGreaterThanOrEqual(0);
  });
});

describe('GET /api/stats/fleet', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/stats/fleet');
    expect(res.status).toBe(401);
  });

  it('200 returns fleet stats with expected shape', async () => {
    const res = await request(app).get('/api/stats/fleet').set(adminAuth);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);

    const entry = res.body[0];
    expect(entry).toHaveProperty('name');
    expect(entry).toHaveProperty('vehicleCount');
    expect(entry).toHaveProperty('driverCount');
    expect(entry).toHaveProperty('vehiclesByType');
    expect(entry).toHaveProperty('driversPerVehicle');
  });

  it('sorted by vehicleCount descending', async () => {
    const res = await request(app).get('/api/stats/fleet').set(adminAuth);
    expect(res.status).toBe(200);
    for (let i = 1; i < res.body.length; i++) {
      expect(res.body[i - 1].vehicleCount).toBeGreaterThanOrEqual(res.body[i].vehicleCount);
    }
  });
});

describe('GET /api/stats/sales', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/stats/sales');
    expect(res.status).toBe(401);
  });

  it('200 returns empty array when no tickets purchased', async () => {
    const res = await request(app).get('/api/stats/sales').set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('200 returns sales data after a ticket purchase', async () => {
    // Purchase a ticket as the active passenger
    const passengerAuth = authHeader(makePassengerToken(ctx.activePassenger._id));
    await request(app).post('/api/tickets').set(passengerAuth).send({
      ticketTypeId: ctx.ttSingle._id.toString(),
    });

    const res = await request(app).get('/api/stats/sales').set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);

    const singleRideStat = res.body.find((s) => s.ticketType === 'Single Ride');
    expect(singleRideStat).toBeTruthy();
    expect(singleRideStat).toHaveProperty('soldTickets');
    expect(singleRideStat).toHaveProperty('totalRevenue');
    expect(singleRideStat).toHaveProperty('averagePaidPrice');
  });
});
