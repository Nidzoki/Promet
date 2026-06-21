import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from './config/database.js';
import Admin from './models/Admin.js';
import Line from './models/Line.js';
import Operator from './models/Operator.js';
import PassengerAndTickets from './models/PassengerAndTickets.js';
import Ride from './models/Ride.js';
import TicketType from './models/TicketType.js';

// Pomoćne liste za generiranje raznolikih podataka
const cities = [
  { name: 'Zagreb', county: 'City of Zagreb', prefix: 'ZG' },
  { name: 'Split', county: 'Split-Dalmatia', prefix: 'ST' },
  { name: 'Rijeka', county: 'Primorje-Gorski Kotar', prefix: 'RI' },
  { name: 'Osijek', county: 'Osijek-Baranja', prefix: 'OS' },
  { name: 'Zadar', county: 'Zadar', prefix: 'ZD' },
  { name: 'Dubrovnik', county: 'Dubrovnik-Neretva', prefix: 'DU' },
  { name: 'Pula', county: 'Istria', prefix: 'PU' },
  { name: 'Šibenik', county: 'Šibenik-Knin', prefix: 'SI' }
];

const firstNames = ['Marko', 'Ivan', 'Luka', 'Matej', 'Josip', 'Ante', 'Stipe', 'Filip', 'Karlo', 'Ana', 'Iva', 'Marija', 'Petra'];
const lastNames = ['Horvat', 'Kovačević', 'Babić', 'Marić', 'Jurić', 'Novak', 'Kovačić', 'Knežević', 'Vuković', 'Marković'];
const vehicleTypes = ['bus', 'tram', 'minibus'];
const ticketTypes = [
  { name: 'Single ride', currentPrice: 1.50, durationMinutes: null },
  { name: 'Daily ticket', currentPrice: 4.00, durationMinutes: 1440 },
  { name: 'Monthly pass', currentPrice: 40.00, durationMinutes: 43200 }
];

async function seed() {
  await connectDatabase(process.env.MONGODB_URI);

  console.log('🧹 Clearing old data...');
  await Promise.all([
    Admin.deleteMany({}),
    Line.deleteMany({}),
    Ride.deleteMany({}),
    Operator.deleteMany({}),
    PassengerAndTickets.deleteMany({}),
    TicketType.deleteMany({})
  ]);

  const adminPasswordHash = await bcrypt.hash('admin', 12);
  await Admin.create({ username: 'admin', passwordHash: adminPasswordHash });
  console.log('✅ Created default admin (username: admin, password: admin)');

  const createdTicketTypes = await TicketType.create([
    { name: 'Single ride', currentPrice: 1.50, validZone: null, durationMinutes: null, active: true },
    { name: 'Daily ticket', currentPrice: 4.00, validZone: null, durationMinutes: 1440, active: true },
    { name: 'Zone 1 monthly pass', currentPrice: 40.00, validZone: 1, durationMinutes: 43200, active: true },
    { name: 'Zone 2 monthly pass', currentPrice: 55.00, validZone: 2, durationMinutes: 43200, active: true }
  ]);
  console.log(`✅ Created ${createdTicketTypes.length} ticket types`);

  console.log('🌱 Generating comprehensive dataset...');

// 1. GENERIRANJE PRIJEVOZNIKA (OPERATORS)
  const operatorTemplates = [
    { name: 'Zagreb City Transport (ZET)', cityIndex: 0, taxBase: '12345678900' },
    { name: 'Promet Split', cityIndex: 1, taxBase: '23456789010' },
    { name: 'Autotrolej Rijeka', cityIndex: 2, taxBase: '34567890120' },
    { name: 'GPP Osijek', cityIndex: 3, taxBase: '45678901230' },
    { name: 'Liburnija Zadar', cityIndex: 4, taxBase: '56789012340' },
    { name: 'Libertas Dubrovnik', cityIndex: 5, taxBase: '67890123450' },
    { name: 'Pulapromet', cityIndex: 6, taxBase: '78901234560' },
    { name: 'Autotransport Šibenik', cityIndex: 7, taxBase: '89012345670' }
  ];

  const preparedOperators = operatorTemplates.map((op, opIdx) => {
    const targetCity = cities[op.cityIndex];

    // Svakom prijevozniku generiramo po 10 vozila
    const vehicles = Array.from({ length: 10 }).map((_, vIdx) => ({
      registrationNumber: `${targetCity.prefix}-${100 + vIdx + opIdx * 10}-AB`,
      capacity: vIdx % 2 === 0 ? 80 : 45,
      vehicleType: vehicleTypes[vIdx % vehicleTypes.length],
      productionYear: 2016 + (vIdx % 8)
    }));

    // Svakom prijevozniku generiramo po 10 vozača
    const drivers = Array.from({ length: 10 }).map((_, dIdx) => ({
      firstName: firstNames[(dIdx + opIdx) % firstNames.length],
      lastName: lastNames[(dIdx * opIdx) % lastNames.length],
      licenseNumber: `${targetCity.prefix}-DRV-${100 + dIdx + opIdx * 10}`,
      hiredAt: new Date(2019, dIdx, 1)
    }));

    return {
      name: op.name,
      taxId: `${Number(op.taxBase) + opIdx}`,
      headquarters: {
        cityName: targetCity.name,
        countyName: targetCity.county
      },
      vehicles,
      drivers
    };
  });

  const createdOperators = await Operator.create(preparedOperators);
  console.log(`✅ Created ${createdOperators.length} operators with ${createdOperators.length * 10} vehicles and drivers.`);

  // 2. GENERIRANJE LINIJA (LINES)
  // Za svakog prijevoznika kreiramo po 3 različite linije (ukupno 24 linije)
  const preparedLines = [];
  createdOperators.forEach((op, opIdx) => {
    const currentCity = cities[opIdx];

    for (let lIdx = 1; lIdx <= 3; lIdx++) {
      const lineNum = lIdx * 10 + opIdx;
      
      // Svaka linija dobiva po 4 ugniježđene stanice
      const stations = Array.from({ length: 4 }).map((_, sIdx) => ({
        name: `Station ${currentCity.name} #${lineNum}-${sIdx + 1}`,
        address: `Main Street ${10 + sIdx * 5}`,
        zone: sIdx < 3 ? 1 : 2,
        cityName: currentCity.name,
        countyName: currentCity.county,
        order: sIdx + 1,
        arrivalTime: `${String(7 + lIdx).padStart(2, '0')}:${String(sIdx * 15).padStart(2, '0')}`
      }));

      preparedLines.push({
        name: `Line ${lineNum}`,
        transportType: opIdx === 0 || opIdx === 3 ? 'tram' : 'bus', // ZG i OS imaju tramvaje
        active: true,
        direction: `Central ${currentCity.name} - Suburb Route ${lIdx}`,
        operatorId: op._id,
        stations
      });
    }
  });

  const createdLines = await Line.create(preparedLines);
  console.log(`✅ Created ${createdLines.length} routes/lines containing ${createdLines.length * 4} embedded stations.`);

  // 3. GENERIRANJE AKTIVNIH VOŽNJI (RIDES)
  // Generiramo 40 pojedinačnih operativnih vožnji raspoređenih po linijama
  const preparedRides = Array.from({ length: 40 }).map((_, rIdx) => {
    const targetLine = createdLines[rIdx % createdLines.length];
    const targetOperator = createdOperators.find(op => op._id.equals(targetLine.operatorId));
    
    // Uzimamo pripadajuće pod-dokumente vozača i vozila tog prijevoznika
    const dbDriverId = targetOperator.drivers[rIdx % targetOperator.drivers.length]._id;
    const dbVehicleId = targetOperator.vehicles[rIdx % targetOperator.vehicles.length]._id;

    const baseDate = new Date('2026-06-17T08:00:00.000Z');
    baseDate.setHours(baseDate.getHours() + (rIdx % 6)); // Razmještaj polazaka kroz sate

    const arrivalDate = new Date(baseDate.getTime() + 30 * 60 * 1000); // Vožnja traje 30 min

    return {
      lineId: targetLine._id,
      operatorId: targetOperator._id,
      assignedDriverId: dbDriverId,
      assignedVehicleId: dbVehicleId,
      departureTime: baseDate,
      arrivalTime: arrivalDate
    };
  });

  const createdRides = await Ride.create(preparedRides);
  console.log(`✅ Created ${createdRides.length} simulated schedule rides.`);

  // 4. GENERIRANJE PUTNIKA I KARATA (PASSENGERS)
  const targetMockId = process.env.MOCK_PASSENGER_ID && mongoose.Types.ObjectId.isValid(process.env.MOCK_PASSENGER_ID)
    ? new mongoose.Types.ObjectId(process.env.MOCK_PASSENGER_ID)
    : new mongoose.Types.ObjectId();

  const passengerPasswordHash = await bcrypt.hash('passenger123', 12);

  const preparedPassengers = [
    {
      _id: targetMockId,
      firstName: 'Ana',
      lastName: 'Kovac',
      email: 'ana.kovac@example.com',
      passwordHash: passengerPasswordHash,
      status: 'active',
      tickets: [
        {
          ticketType: {
            name: ticketTypes[0].name,
            currentPrice: ticketTypes[0].currentPrice,
            validZone: 1,
            durationMinutes: ticketTypes[0].durationMinutes
          },
          paidPrice: ticketTypes[0].currentPrice,
          paymentMethod: 'card',
          activations: []
        },
        {
          ticketType: {
            name: ticketTypes[2].name,
            currentPrice: ticketTypes[2].currentPrice,
            validZone: 1,
            durationMinutes: ticketTypes[2].durationMinutes
          },
          paidPrice: ticketTypes[2].currentPrice,
          paymentMethod: 'card',
          activations: []
        }
      ]
    },
    {
      firstName: 'Ivan',
      lastName: 'Horvat',
      email: 'ivan.horvat@example.org',
      passwordHash: passengerPasswordHash,
      status: 'active',
      tickets: [
        {
          ticketType: {
            name: ticketTypes[1].name,
            currentPrice: ticketTypes[1].currentPrice,
            validZone: 1,
            durationMinutes: ticketTypes[1].durationMinutes
          },
          paidPrice: ticketTypes[1].currentPrice,
          paymentMethod: 'cash',
          activations: []
        }
      ]
    }
  ];
  
  const createdPassengers = await PassengerAndTickets.create(preparedPassengers);
  console.log(`✅ Created ${createdPassengers.length} users with pre-purchased tickets (password: passenger123).`);

  console.log('\n🌟 Seeding finished without errors.');
  console.log(`Primary Test Passenger ID (MOCK_PASSENGER_ID): ${createdPassengers[0]._id}`);

  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('❌ Seeding failed:', error);
  await mongoose.disconnect();
  process.exit(1);
});