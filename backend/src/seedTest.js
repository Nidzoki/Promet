import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Admin from './models/Admin.js';
import Line from './models/Line.js';
import Operator from './models/Operator.js';
import PassengerAndTickets from './models/PassengerAndTickets.js';
import Ride from './models/Ride.js';
import TicketType from './models/TicketType.js';

export async function seedTestData() {
  await Promise.all([
    Admin.deleteMany({}),
    PassengerAndTickets.deleteMany({}),
    Ride.deleteMany({}),
    Line.deleteMany({}),
    Operator.deleteMany({}),
    TicketType.deleteMany({}),
  ]);

  // cost 4 = ~2ms vs cost 12 = ~250ms
  const [adminHash, passengerHash] = await Promise.all([
    bcrypt.hash('testpass123', 4),
    bcrypt.hash('pass123', 4),
  ]);

  const admin = await Admin.create({ username: 'testadmin', passwordHash: adminHash });

  const operator = await Operator.create({
    name: 'Test Prijevoznik',
    taxId: '12345678901',
    headquarters: { cityName: 'Zagreb', countyName: 'City of Zagreb' },
    drivers: [
      { firstName: 'Pero', lastName: 'Perić', licenseNumber: 'ZG-DRV-001' },
      { firstName: 'Ana', lastName: 'Anić', licenseNumber: 'ZG-DRV-002' },
    ],
    vehicles: [
      { registrationNumber: 'ZG-001-AA', capacity: 80, vehicleType: 'bus' },
      { registrationNumber: 'ZG-002-AA', capacity: 0, vehicleType: 'bus' },
    ],
  });

  const line = await Line.create({
    name: 'Test Line 1',
    transportType: 'bus',
    operatorId: operator._id,
    direction: 'North - South',
    stations: [
      { name: 'Station A', cityName: 'Zagreb', countyName: 'City of Zagreb', order: 1 },
      { name: 'Station B', cityName: 'Zagreb', countyName: 'City of Zagreb', order: 2 },
    ],
  });

  const departure = new Date(Date.now() + 3_600_000);
  const arrival = new Date(departure.getTime() + 1_800_000);

  const ride = await Ride.create({
    lineId: line._id,
    operatorId: operator._id,
    assignedDriverId: operator.drivers[0]._id,
    assignedVehicleId: operator.vehicles[0]._id,
    departureTime: departure,
    arrivalTime: arrival,
  });

  const [ttSingle, ttHourly] = await TicketType.create([
    { name: 'Single Ride', currentPrice: 1.50, durationMinutes: null, active: true },
    { name: 'Hourly Pass', currentPrice: 2.00, durationMinutes: 60, active: true },
  ]);

  const activePassenger = await PassengerAndTickets.create({
    firstName: 'Test',
    lastName: 'Passenger',
    email: 'test@example.com',
    passwordHash: passengerHash,
    status: 'active',
  });

  const pendingPassenger = await PassengerAndTickets.create({
    firstName: 'Pending',
    lastName: 'User',
    email: 'pending@example.com',
    passwordHash: passengerHash,
    status: 'pending',
  });

  return { admin, operator, line, ride, ttSingle, ttHourly, activePassenger, pendingPassenger };
}

// Standalone runner: node src/seedTest.js
if (process.argv[1].endsWith('seedTest.js')) {
  const { connectDatabase } = await import('./config/database.js');
  await connectDatabase(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/promet_test');
  const result = await seedTestData();
  console.log('Test seed done.');
  console.log('Admin:', result.admin.username);
  console.log('Operator:', result.operator.name);
  console.log('Active passenger:', result.activePassenger.email);
  await mongoose.disconnect();
}
