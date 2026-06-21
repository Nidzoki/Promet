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

describe('GET /api/passengers', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/passengers');
    expect(res.status).toBe(401);
  });

  it('200 returns paginated envelope and no passwordHash', async () => {
    const res = await request(app).get('/api/passengers').set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('total');
    expect(res.body).toHaveProperty('page');
    expect(res.body).toHaveProperty('totalPages');
    expect(Array.isArray(res.body.data)).toBe(true);
    res.body.data.forEach((p) => expect(p).not.toHaveProperty('passwordHash'));
  });

  it('filters by status=pending', async () => {
    const res = await request(app).get('/api/passengers?status=pending').set(adminAuth);
    expect(res.status).toBe(200);
    res.body.data.forEach((p) => expect(p.status).toBe('pending'));
  });

  it('filters by search query', async () => {
    const res = await request(app).get('/api/passengers?search=test@example').set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body.data.some((p) => p.email === 'test@example.com')).toBe(true);
  });
});

describe('POST /api/passengers', () => {
  it('401 without token', async () => {
    const res = await request(app).post('/api/passengers').send({ firstName: 'A', lastName: 'B' });
    expect(res.status).toBe(401);
  });

  it('201 creates passenger, passwordHash not in response', async () => {
    const res = await request(app).post('/api/passengers').set(adminAuth).send({
      firstName: 'Admin',
      lastName: 'Created',
      email: 'admincreated@test.com',
      status: 'active',
    });
    expect(res.status).toBe(201);
    expect(res.body).not.toHaveProperty('passwordHash');
    ctx._createdPassengerId = res.body._id;
  });
});

describe('GET /api/passengers/:id', () => {
  it('400 for invalid ObjectId', async () => {
    const res = await request(app).get('/api/passengers/bad-id').set(adminAuth);
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).get('/api/passengers/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('200 returns passenger without passwordHash', async () => {
    const res = await request(app).get(`/api/passengers/${ctx.activePassenger._id}`).set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('test@example.com');
    expect(res.body).not.toHaveProperty('passwordHash');
  });
});

describe('PUT /api/passengers/:id', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).put('/api/passengers/000000000000000000000099').set(adminAuth).send({ firstName: 'X', lastName: 'Y' });
    expect(res.status).toBe(404);
  });

  it('200 updates passenger', async () => {
    const res = await request(app).put(`/api/passengers/${ctx.activePassenger._id}`).set(adminAuth).send({
      firstName: 'Updated',
      lastName: 'Passenger',
    });
    expect(res.status).toBe(200);
    expect(res.body.firstName).toBe('Updated');
  });
});

describe('PATCH /api/passengers/:id/activate', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).patch('/api/passengers/000000000000000000000099/activate').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('200 sets status to active', async () => {
    const res = await request(app).patch(`/api/passengers/${ctx.pendingPassenger._id}/activate`).set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('active');
  });
});

describe('PATCH /api/passengers/:id/set-password', () => {
  it('400 when password is too short', async () => {
    const res = await request(app).patch(`/api/passengers/${ctx.activePassenger._id}/set-password`).set(adminAuth).send({ newPassword: 'abc' });
    expect(res.status).toBe(400);
  });

  it('404 for unknown id', async () => {
    const res = await request(app).patch('/api/passengers/000000000000000000000099/set-password').set(adminAuth).send({ newPassword: 'newpass123' });
    expect(res.status).toBe(404);
  });

  it('200 sets password successfully', async () => {
    const res = await request(app).patch(`/api/passengers/${ctx.activePassenger._id}/set-password`).set(adminAuth).send({ newPassword: 'newpass123' });
    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/passengers/:id', () => {
  it('404 for unknown id', async () => {
    const res = await request(app).delete('/api/passengers/000000000000000000000099').set(adminAuth);
    expect(res.status).toBe(404);
  });

  it('204 deletes passenger', async () => {
    const res = await request(app).delete(`/api/passengers/${ctx._createdPassengerId}`).set(adminAuth);
    expect(res.status).toBe(204);
  });
});
