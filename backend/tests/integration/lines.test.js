import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makeAdminToken, authHeader } from '../helpers/authHelper.js';
import { validLineBody } from '../helpers/fixtures.js';
import { seedTestData } from '../../src/seedTest.js';

let ctx;
let adminAuth;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
  adminAuth = authHeader(makeAdminToken(ctx.admin._id));
});

afterAll(disconnect);

describe('GET /api/lines', () => {
  it('200 without token (public)', async () => {
    const res = await request(app).get('/api/lines');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('returns only lines for given operatorId when queried', async () => {
    const res = await request(app).get(`/api/lines?operatorId=${ctx.operator._id}`);
    expect(res.status).toBe(200);
    res.body.forEach((l) => expect(l.operatorId).toBe(ctx.operator._id.toString()));
  });
});

describe('POST /api/lines', () => {
  it('401 without token', async () => {
    const res = await request(app).post('/api/lines').send(validLineBody(ctx.operator._id));
    expect(res.status).toBe(401);
  });

  it('400 when transportType is invalid', async () => {
    const res = await request(app).post('/api/lines').set(adminAuth).send({
      ...validLineBody(ctx.operator._id),
      transportType: 'helicopter',
    });
    expect(res.status).toBe(400);
  });

  it('201 creates line', async () => {
    const res = await request(app).post('/api/lines').set(adminAuth).send(validLineBody(ctx.operator._id));
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Nova Linija');
    ctx._createdLineId = res.body._id;
  });

  it('409 on duplicate operatorId+name+direction', async () => {
    const res = await request(app).post('/api/lines').set(adminAuth).send(validLineBody(ctx.operator._id));
    expect(res.status).toBe(409);
  });
});

describe('GET /api/lines/:id', () => {
  it('400 for invalid ObjectId', async () => {
    const res = await request(app).get('/api/lines/not-an-id');
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).get('/api/lines/000000000000000000000099');
    expect(res.status).toBe(404);
  });

  it('200 returns line with stations', async () => {
    const res = await request(app).get(`/api/lines/${ctx.line._id}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.stations)).toBe(true);
  });
});

describe('PUT /api/lines/:id', () => {
  it('401 without token', async () => {
    const res = await request(app).put(`/api/lines/${ctx.line._id}`).send({ name: 'X' });
    expect(res.status).toBe(401);
  });

  it('200 updates line', async () => {
    const res = await request(app).put(`/api/lines/${ctx.line._id}`).set(adminAuth).send({
      name: 'Updated Line',
      transportType: 'tram',
      operatorId: ctx.operator._id.toString(),
    });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Updated Line');
  });
});

describe('DELETE /api/lines/:id', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).delete('/api/lines/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('204 deletes line', async () => {
    const res = await request(app).delete(`/api/lines/${ctx._createdLineId}`).set(adminAuth);
    expect(res.status).toBe(204);
  });
});
