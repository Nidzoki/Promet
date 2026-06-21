import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connect, disconnect } from '../helpers/dbHelper.js';
import { makePassengerToken, authHeader } from '../helpers/authHelper.js';
import { seedTestData } from '../../src/seedTest.js';
import PassengerAndTickets from '../../src/models/PassengerAndTickets.js';

let ctx;
let passengerAuth;

beforeAll(async () => {
  await connect();
  ctx = await seedTestData();
  passengerAuth = authHeader(makePassengerToken(ctx.activePassenger._id));
});

afterAll(disconnect);

describe('GET /api/tickets', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/tickets');
    expect(res.status).toBe(401);
  });

  it('200 returns empty array initially', async () => {
    const res = await request(app).get('/api/tickets').set(passengerAuth);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe('POST /api/tickets', () => {
  it('401 without token', async () => {
    const res = await request(app).post('/api/tickets').send({ ticketTypeId: ctx.ttSingle._id });
    expect(res.status).toBe(401);
  });

  it('400 when ticketTypeId missing', async () => {
    const res = await request(app).post('/api/tickets').set(passengerAuth).send({});
    expect(res.status).toBe(400);
  });

  it('400 when ticketTypeId is not valid ObjectId', async () => {
    const res = await request(app).post('/api/tickets').set(passengerAuth).send({ ticketTypeId: 'bad-id' });
    expect(res.status).toBe(400);
  });

  it('404 when ticketTypeId does not exist', async () => {
    const res = await request(app).post('/api/tickets').set(passengerAuth).send({ ticketTypeId: '000000000000000000000099' });
    expect(res.status).toBe(404);
  });

  it('201 purchases ticket and snapshots price', async () => {
    const res = await request(app).post('/api/tickets').set(passengerAuth).send({
      ticketTypeId: ctx.ttSingle._id.toString(),
      paymentMethod: 'card',
    });
    expect(res.status).toBe(201);
    expect(res.body.paidPrice).toBe(1.50);
    expect(res.body.ticketType.name).toBe('Single Ride');
    ctx._purchasedTicketId = res.body._id;
  });

  it('400 when ticket type is inactive', async () => {
    const { TicketType } = await import('../../src/models/TicketType.js');
    // Create an inactive ticket type inline
    const inactive = await (await import('../../src/models/TicketType.js')).default.create({
      name: 'Inactive Type', currentPrice: 5, active: false,
    });
    const res = await request(app).post('/api/tickets').set(passengerAuth).send({
      ticketTypeId: inactive._id.toString(),
    });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/tickets/:ticketId/activate', () => {
  it('400 when rideId missing', async () => {
    const res = await request(app)
      .post(`/api/tickets/${ctx._purchasedTicketId}/activate`)
      .set(passengerAuth)
      .send({});
    expect(res.status).toBe(400);
  });

  it('404 when rideId does not exist', async () => {
    const res = await request(app)
      .post(`/api/tickets/${ctx._purchasedTicketId}/activate`)
      .set(passengerAuth)
      .send({ rideId: '000000000000000000000099' });
    expect(res.status).toBe(404);
  });

  it('200 activates ticket successfully', async () => {
    const res = await request(app)
      .post(`/api/tickets/${ctx._purchasedTicketId}/activate`)
      .set(passengerAuth)
      .send({ rideId: ctx.ride._id.toString() });
    expect(res.status).toBe(200);
    expect(res.body.firstActivatedAt).toBeTruthy();
    expect(res.body.activations).toHaveLength(1);
  });

  it('400 when single-ride ticket is activated again (used)', async () => {
    const res = await request(app)
      .post(`/api/tickets/${ctx._purchasedTicketId}/activate`)
      .set(passengerAuth)
      .send({ rideId: ctx.ride._id.toString() });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/used/i);
  });

  it('400 when ticket is expired', async () => {
    // Create a passenger with an already-expired hourly ticket
    const passenger = await PassengerAndTickets.findById(ctx.activePassenger._id);
    passenger.tickets.push({
      ticketType: {
        name: 'Hourly Pass',
        currentPrice: 2.00,
        durationMinutes: 1,
      },
      paidPrice: 2.00,
      firstActivatedAt: new Date(Date.now() - 120_000), // activated 2 minutes ago
    });
    await passenger.save();

    const expiredTicketId = passenger.tickets.at(-1)._id;
    const auth = authHeader(makePassengerToken(ctx.activePassenger._id));

    const res = await request(app)
      .post(`/api/tickets/${expiredTicketId}/activate`)
      .set(auth)
      .send({ rideId: ctx.ride._id.toString() });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/expired/i);
  });
});
