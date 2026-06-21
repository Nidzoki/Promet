import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makePassengerToken, authHeader } from '../helpers/authHelper.js';
import { seedTestData } from '../../src/seedTest.js';

let ctx;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
});

afterAll(disconnect);

describe('POST /api/auth/admin/login', () => {
  it('400 when username missing', async () => {
    const res = await request(app).post('/api/auth/admin/login').send({ password: 'x' });
    expect(res.status).toBe(400);
  });

  it('400 when password missing', async () => {
    const res = await request(app).post('/api/auth/admin/login').send({ username: 'testadmin' });
    expect(res.status).toBe(400);
  });

  it('401 with wrong credentials', async () => {
    const res = await request(app).post('/api/auth/admin/login').send({ username: 'testadmin', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('200 with valid credentials returns token and role', async () => {
    const res = await request(app).post('/api/auth/admin/login').send({ username: 'testadmin', password: 'testpass123' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.role).toBe('admin');
  });
});

describe('POST /api/auth/passenger/login', () => {
  it('400 when email missing', async () => {
    const res = await request(app).post('/api/auth/passenger/login').send({ password: 'pass123' });
    expect(res.status).toBe(400);
  });

  it('401 with wrong password', async () => {
    const res = await request(app).post('/api/auth/passenger/login').send({ email: 'test@example.com', password: 'wrongpass' });
    expect(res.status).toBe(401);
  });

  it('403 for pending passenger', async () => {
    const res = await request(app).post('/api/auth/passenger/login').send({ email: 'pending@example.com', password: 'pass123' });
    expect(res.status).toBe(403);
  });

  it('200 with valid credentials returns token role and passengerId', async () => {
    const res = await request(app).post('/api/auth/passenger/login').send({ email: 'test@example.com', password: 'pass123' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.role).toBe('passenger');
    expect(res.body).toHaveProperty('passengerId');
  });
});

describe('POST /api/auth/register', () => {
  it('400 when required fields missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ firstName: 'A' });
    expect(res.status).toBe(400);
  });

  it('400 when password is too short', async () => {
    const res = await request(app).post('/api/auth/register').send({
      firstName: 'A', lastName: 'B', email: 'new@x.com', password: '123',
    });
    expect(res.status).toBe(400);
  });

  it('201 creates passenger with pending status', async () => {
    const res = await request(app).post('/api/auth/register').send({
      firstName: 'New', lastName: 'User', email: 'newuser@test.com', password: 'password123',
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('409 on duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      firstName: 'Dup', lastName: 'User', email: 'test@example.com', password: 'password123',
    });
    expect(res.status).toBe(409);
  });
});

describe('GET /api/auth/me', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('200 returns passenger profile', async () => {
    const token = makePassengerToken(ctx.activePassenger._id);
    const res = await request(app).get('/api/auth/me').set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('test@example.com');
    expect(res.body).not.toHaveProperty('passwordHash');
  });
});

describe('PATCH /api/auth/profile', () => {
  it('401 without token', async () => {
    const res = await request(app).patch('/api/auth/profile').send({ firstName: 'A', lastName: 'B' });
    expect(res.status).toBe(401);
  });

  it('400 when firstName missing', async () => {
    const token = makePassengerToken(ctx.activePassenger._id);
    const res = await request(app).patch('/api/auth/profile').set(authHeader(token)).send({ lastName: 'B' });
    expect(res.status).toBe(400);
  });

  it('200 updates profile', async () => {
    const token = makePassengerToken(ctx.activePassenger._id);
    const res = await request(app).patch('/api/auth/profile').set(authHeader(token)).send({ firstName: 'Updated', lastName: 'Name' });
    expect(res.status).toBe(200);
    expect(res.body.firstName).toBe('Updated');
  });
});

describe('PATCH /api/auth/password', () => {
  it('401 without token', async () => {
    const res = await request(app).patch('/api/auth/password').send({ currentPassword: 'x', newPassword: 'y' });
    expect(res.status).toBe(401);
  });

  it('400 when newPassword is too short', async () => {
    const token = makePassengerToken(ctx.activePassenger._id);
    const res = await request(app).patch('/api/auth/password').set(authHeader(token)).send({ currentPassword: 'pass123', newPassword: 'abc' });
    expect(res.status).toBe(400);
  });

  it('401 when currentPassword is wrong', async () => {
    const token = makePassengerToken(ctx.activePassenger._id);
    const res = await request(app).patch('/api/auth/password').set(authHeader(token)).send({ currentPassword: 'wrongpass', newPassword: 'newpass123' });
    expect(res.status).toBe(401);
  });
});
