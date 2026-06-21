import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makeAdminToken, authHeader } from '../helpers/authHelper.js';
import { validOperatorBody } from '../helpers/fixtures.js';
import { seedTestData } from '../../src/seedTest.js';

let ctx;
let adminAuth;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
  adminAuth = authHeader(makeAdminToken(ctx.admin._id));
});

afterAll(disconnect);

describe('GET /api/operators', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/operators');
    expect(res.status).toBe(401);
  });

  it('200 returns array', async () => {
    const res = await request(app).get('/api/operators').set(adminAuth);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe('POST /api/operators', () => {
  it('401 without token', async () => {
    const res = await request(app).post('/api/operators').send(validOperatorBody);
    expect(res.status).toBe(401);
  });

  it('400 when name missing', async () => {
    const { name, ...body } = validOperatorBody;
    const res = await request(app).post('/api/operators').set(adminAuth).send(body);
    expect(res.status).toBe(400);
  });

  it('400 when taxId is not 11 digits', async () => {
    const res = await request(app).post('/api/operators').set(adminAuth).send({ ...validOperatorBody, taxId: '123' });
    expect(res.status).toBe(400);
  });

  it('201 creates operator', async () => {
    const res = await request(app).post('/api/operators').set(adminAuth).send(validOperatorBody);
    expect(res.status).toBe(201);
    expect(res.body.name).toBe(validOperatorBody.name);
    ctx._createdOperatorId = res.body._id;
  });

  it('409 on duplicate taxId', async () => {
    const res = await request(app).post('/api/operators').set(adminAuth).send(validOperatorBody);
    expect(res.status).toBe(409);
  });
});

describe('GET /api/operators/:id', () => {
  it('400 for invalid ObjectId', async () => {
    const res = await request(app).get('/api/operators/bad-id').set(adminAuth);
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).get('/api/operators/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('200 returns operator', async () => {
    const res = await request(app).get(`/api/operators/${ctx.operator._id}`).set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(ctx.operator._id.toString());
  });
});

describe('PUT /api/operators/:id', () => {
  it('400 for invalid ObjectId', async () => {
    const res = await request(app).put('/api/operators/bad-id').set(adminAuth).send({ name: 'X', taxId: '11111111111', headquarters: { cityName: 'A', countyName: 'B' } });
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).put('/api/operators/000000000000000000000099').set(adminAuth).send({ name: 'X', taxId: '11111111111', headquarters: { cityName: 'A', countyName: 'B' } });
    expect(res.status).toBe(404);
  });

  it('200 updates operator name', async () => {
    const res = await request(app).put(`/api/operators/${ctx.operator._id}`).set(adminAuth).send({
      name: 'Updated Name',
      taxId: ctx.operator.taxId,
      headquarters: ctx.operator.headquarters,
    });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Updated Name');
  });
});

describe('DELETE /api/operators/:id', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).delete('/api/operators/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('204 deletes operator', async () => {
    const res = await request(app).delete(`/api/operators/${ctx._createdOperatorId}`).set(adminAuth);
    expect(res.status).toBe(204);
  });
});
