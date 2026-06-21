import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makeAdminToken, authHeader } from '../helpers/authHelper.js';
import { seedTestData } from '../../src/seedTest.js';

let ctx;
let adminAuth;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
  adminAuth = authHeader(makeAdminToken(ctx.admin._id));
});

afterAll(disconnect);

const newTT = { name: 'Weekend Pass', currentPrice: 3.50, durationMinutes: 2880, active: true };

describe('GET /api/ticket-types', () => {
  it('200 without token (public)', async () => {
    const res = await request(app).get('/api/ticket-types');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe('POST /api/ticket-types', () => {
  it('401 without token', async () => {
    const res = await request(app).post('/api/ticket-types').send(newTT);
    expect(res.status).toBe(401);
  });

  it('400 when name missing', async () => {
    const res = await request(app).post('/api/ticket-types').set(adminAuth).send({ currentPrice: 1 });
    expect(res.status).toBe(400);
  });

  it('400 when currentPrice is negative', async () => {
    const res = await request(app).post('/api/ticket-types').set(adminAuth).send({ name: 'Bad', currentPrice: -5 });
    expect(res.status).toBe(400);
  });

  it('201 creates ticket type', async () => {
    const res = await request(app).post('/api/ticket-types').set(adminAuth).send(newTT);
    expect(res.status).toBe(201);
    expect(res.body.name).toBe(newTT.name);
    ctx._createdTTId = res.body._id;
  });

  it('409 on duplicate name', async () => {
    const res = await request(app).post('/api/ticket-types').set(adminAuth).send(newTT);
    expect(res.status).toBe(409);
  });
});

describe('GET /api/ticket-types/:id', () => {
  it('400 for invalid ObjectId', async () => {
    const res = await request(app).get('/api/ticket-types/bad-id');
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).get('/api/ticket-types/000000000000000000000099');
    expect(res.status).toBe(404);
  });

  it('200 returns ticket type', async () => {
    const res = await request(app).get(`/api/ticket-types/${ctx.ttSingle._id}`);
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Single Ride');
  });
});

describe('PUT /api/ticket-types/:id', () => {
  it('401 without token', async () => {
    const res = await request(app).put(`/api/ticket-types/${ctx.ttSingle._id}`).send({ name: 'X', currentPrice: 1 });
    expect(res.status).toBe(401);
  });

  it('200 updates ticket type', async () => {
    const res = await request(app).put(`/api/ticket-types/${ctx.ttSingle._id}`).set(adminAuth).send({
      name: 'Single Ride',
      currentPrice: 2.00,
      active: true,
    });
    expect(res.status).toBe(200);
    expect(res.body.currentPrice).toBe(2.00);
  });
});

describe('DELETE /api/ticket-types/:id', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).delete('/api/ticket-types/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('204 deletes ticket type', async () => {
    const res = await request(app).delete(`/api/ticket-types/${ctx._createdTTId}`).set(adminAuth);
    expect(res.status).toBe(204);
  });
});
