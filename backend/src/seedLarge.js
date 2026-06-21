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

// ── PRNG (mulberry32, seed=42 → same output every run) ──────────────────────
function makeRng(seed) {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = makeRng(42);
const rndInt  = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
const rndItem = (arr) => arr[Math.floor(rng() * arr.length)];
const rndDate = (from, to) => new Date(from + rng() * (to - from));

// ── ASCII normalisation (for emails — no Croatian diacritics) ────────────────
function toAscii(s) {
  return s.toLowerCase()
    .replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

// ── NAME LISTS (100 first × 100 last = 10 000 unique combinations) ───────────
const FIRST_NAMES = [
  // male — 50
  'Marko','Ivan','Luka','Matej','Josip','Ante','Filip','Karlo','Tomislav','Davor',
  'Boris','Zvonimir','Branko','Vlatko','Zdravko','Nenad','Goran','Darko','Igor','Sanjin',
  'Petar','Nikola','Mario','Dejan','Vedran','Robert','Miroslav','Dragan','Aleksandar','Kristijan',
  'Dominik','Antonio','Leon','Alen','Bruno','Patrik','Toni','Dino','Marin','Denis',
  'Andrej','Danijel','Sebastian','Mihael','Domagoj','Viktor','Vinko','Zlatko','Stjepan','Lovro',
  // female — 50
  'Ana','Maja','Petra','Ivana','Marija','Jelena','Marina','Katarina','Barbara','Sanja',
  'Renata','Vesna','Gordana','Branka','Dragica','Mirjana','Jasmina','Silvija','Tatjana','Adriana',
  'Valentina','Nikolina','Kristina','Antonija','Manuela','Ines','Vedrana','Vanja','Nataša','Mirela',
  'Sandra','Suzana','Tanja','Tina','Mateja','Monika','Lucija','Dora','Ema','Lana',
  'Sara','Rita','Sonja','Vera','Zorica','Milica','Dubravka','Klara','Helena','Roberta',
];

const LAST_NAMES = [
  'Horvat','Kovačević','Babić','Marić','Jurić','Novak','Kovačić','Knežević','Vuković','Marković',
  'Petrović','Pavlić','Tomić','Radić','Matijević','Jukić','Burić','Grgić','Lučić','Filipović',
  'Vidović','Šeparović','Andrić','Dragić','Ivančić','Simonić','Blagojević','Miličić','Žrnić','Majić',
  'Skender','Percan','Turčin','Halilović','Ćurić','Perić','Bošnjak','Grubišić','Galović','Franjić',
  'Matković','Begović','Soldo','Pavlović','Jurković','Vasilj','Boras','Mikulić','Vuleta','Kozul',
  'Matić','Stjepanović','Valić','Prnjak','Lisičak','Šarić','Martinović','Ćorić','Ivković','Božić',
  'Knežić','Mamić','Ružić','Husar','Kolarić','Sarčević','Pejić','Bakić','Posavac','Gašparović',
  'Josipović','Bartolić','Tomašić','Milić','Gelo','Vrdoljak','Kirin','Stanko','Sušić','Blajić',
  'Pavličić','Petrić','Crnjac','Prka','Stančić','Ćurko','Vranešić','Đorđić','Kalanj','Golubić',
  'Lončar','Matović','Pejak','Herceg','Turkalj','Kljajić','Grguric','Lesar','Devčić','Periša',
];

// ── CITY CONFIG (16 Croatian cities) ────────────────────────────────────────
const CITIES = [
  { name: 'Zagreb',         county: 'City of Zagreb',         prefix: 'ZG', types: ['bus','tram'] },
  { name: 'Split',          county: 'Split-Dalmatia',         prefix: 'ST', types: ['bus','ferry'] },
  { name: 'Rijeka',         county: 'Primorje-Gorski Kotar',  prefix: 'RI', types: ['bus','ferry'] },
  { name: 'Osijek',         county: 'Osijek-Baranja',         prefix: 'OS', types: ['bus','tram'] },
  { name: 'Zadar',          county: 'Zadar',                  prefix: 'ZD', types: ['bus','ferry'] },
  { name: 'Dubrovnik',      county: 'Dubrovnik-Neretva',      prefix: 'DU', types: ['bus','ferry'] },
  { name: 'Pula',           county: 'Istria',                 prefix: 'PU', types: ['bus','ferry'] },
  { name: 'Šibenik',        county: 'Šibenik-Knin',           prefix: 'SI', types: ['bus','ferry'] },
  { name: 'Varaždin',       county: 'Varaždin',               prefix: 'VZ', types: ['bus','tram'] },
  { name: 'Sisak',          county: 'Sisak-Moslavina',        prefix: 'SK', types: ['bus'] },
  { name: 'Karlovac',       county: 'Karlovac',               prefix: 'KA', types: ['bus'] },
  { name: 'Slavonski Brod', county: 'Brod-Posavina',          prefix: 'SB', types: ['bus'] },
  { name: 'Velika Gorica',  county: 'Zagreb',                 prefix: 'VG', types: ['bus'] },
  { name: 'Samobor',        county: 'Zagreb',                 prefix: 'SA', types: ['bus'] },
  { name: 'Kastav',         county: 'Primorje-Gorski Kotar',  prefix: 'KV', types: ['bus'] },
  { name: 'Biograd',        county: 'Zadar',                  prefix: 'BI', types: ['bus','ferry'] },
];

const VEHICLE_TYPES  = ['bus','tram','minibus'];
const PAYMENT_METHODS = ['card','cash','mobile',null];
const PLATE_LETTERS  = 'ABCDEFGHJKLMNPRSTUVZ';

const TICKET_TYPES_DATA = [
  { name: 'Single ride',     currentPrice:  1.50, validZone: null, durationMinutes: null,  active: true },
  { name: 'Hourly pass',     currentPrice:  2.00, validZone: null, durationMinutes: 60,    active: true },
  { name: 'Daily ticket',    currentPrice:  4.00, validZone: null, durationMinutes: 1440,  active: true },
  { name: 'Zone 1 monthly',  currentPrice: 40.00, validZone: 1,   durationMinutes: 43200,  active: true },
  { name: 'Zone 2 monthly',  currentPrice: 55.00, validZone: 2,   durationMinutes: 43200,  active: true },
];

// ── HELPERS ──────────────────────────────────────────────────────────────────
function makePlate(prefix, seq) {
  const num = String(seq % 900 + 100).padStart(3, '0');
  const l1  = PLATE_LETTERS[Math.floor(seq / 900) % PLATE_LETTERS.length];
  const l2  = PLATE_LETTERS[seq % PLATE_LETTERS.length];
  return `${prefix}-${num}-${l1}${l2}`;
}

function buildTicket(ttDocs, pastRideIds) {
  const tt = rndItem(ttDocs);
  const ticket = {
    ticketType: {
      name: tt.name,
      currentPrice: tt.currentPrice,
      validZone: tt.validZone ?? null,
      durationMinutes: tt.durationMinutes ?? null,
    },
    paidPrice: tt.currentPrice,
    paymentMethod: rndItem(PAYMENT_METHODS),
    activations: [],
    firstActivatedAt: null,
  };

  if (rng() < 0.3) return ticket; // 30% not activated

  const now = Date.now();

  if (!tt.durationMinutes) {
    // Single ride — used the moment it's activated
    const activatedAt = new Date(now - rndInt(1, 30) * 86_400_000);
    ticket.firstActivatedAt = activatedAt;
    ticket.activations.push({ rideId: rndItem(pastRideIds), activatedAt });
  } else {
    const durMs   = tt.durationMinutes * 60_000;
    const isActive = rng() < 0.5;
    const activatedAt = isActive
      ? new Date(now - rndInt(1, Math.floor(durMs / 2)))          // still within window
      : new Date(now - durMs - rndInt(1, 30) * 86_400_000);       // past the window
    ticket.firstActivatedAt = activatedAt;
    ticket.activations.push({ rideId: rndItem(pastRideIds), activatedAt });
  }

  return ticket;
}

// ── MAIN ─────────────────────────────────────────────────────────────────────
async function seedLarge() {
  const t0 = Date.now();
  const uri = process.argv[2] || process.env.MONGODB_URI;
  await connectDatabase(uri);

  console.log('🧹 Clearing old data...');
  await Promise.all([
    Admin.deleteMany({}),
    PassengerAndTickets.deleteMany({}),
    Ride.deleteMany({}),
    Line.deleteMany({}),
    Operator.deleteMany({}),
    TicketType.deleteMany({}),
  ]);

  // Admin
  await Admin.create({ username: 'admin', passwordHash: await bcrypt.hash('admin', 12) });
  console.log('✅ Admin created  (username: admin / password: admin)');

  // Ticket types
  const createdTTs = await TicketType.create(TICKET_TYPES_DATA);
  console.log(`✅ ${createdTTs.length} ticket types created`);

  // Operators (16) — each with 15 drivers + 15 vehicles
  let driverSeq = 0;
  let vehicleSeq = 0;
  const operatorDocs = CITIES.map((city, i) => ({
    name: `${city.name} Transport`,
    taxId: String(10_000_000_000 + i),
    headquarters: { cityName: city.name, countyName: city.county },
    drivers: Array.from({ length: 120 }, () => ({
      firstName:     rndItem(FIRST_NAMES),
      lastName:      rndItem(LAST_NAMES),
      licenseNumber: `${city.prefix}-DRV-${String(++driverSeq).padStart(4, '0')}`,
      hiredAt:       rndDate(new Date('2015-01-01').getTime(), new Date('2022-12-31').getTime()),
    })),
    vehicles: Array.from({ length: 40 }, () => ({
      registrationNumber: makePlate(city.prefix, ++vehicleSeq),
      capacity:           rndInt(30, 120),
      vehicleType:        rndItem(VEHICLE_TYPES),
      productionYear:     rndInt(2010, 2023),
    })),
  }));

  const createdOperators = await Operator.insertMany(operatorDocs);
  console.log(`✅ ${createdOperators.length} operators created  (${createdOperators.length * 120} drivers, ${createdOperators.length * 40} vehicles, ratio 3:1)`);

  // Lines (240) — 15 per operator, 4–10 embedded stations each
  const LINE_DIRECTIONS = [
    'North–South', 'South–North', 'East–West', 'West–East',
    'Northeast–Southwest', 'Southwest–Northeast', 'Northwest–Southeast', 'Southeast–Northwest',
    'Circular Inner', 'Circular Outer', 'Express Central', 'Airport Shuttle',
    'Waterfront', 'University Loop', 'Industrial Zone',
  ];
  const STREET_NAMES = ['Ulica Slobode','Trg Bana Jelačića','Ilica','Vukovarska','Gundulićeva',
    'Strossmayerov trg','Maksimirska','Savska','Držićeva','Radnička cesta'];

  const lineDocs = [];
  createdOperators.forEach((op, i) => {
    const city = CITIES[i];
    for (let l = 0; l < 15; l++) {
      const stationCount = rndInt(4, 10);
      const direction    = LINE_DIRECTIONS[l];
      lineDocs.push({
        name:          `${city.prefix}-${String(l + 1).padStart(2, '0')}`,
        transportType: rndItem(city.types),
        active:        rng() > 0.08,
        direction,
        operatorId:    op._id,
        stations: Array.from({ length: stationCount }, (_, s) => ({
          name:        `${city.name} — ${direction.split('–')[0].trim()} ${s + 1}`,
          address:     `${rndInt(1, 300)} ${rndItem(STREET_NAMES)}`,
          zone:        s < Math.ceil(stationCount / 2) ? 1 : 2,
          cityName:    city.name,
          countyName:  city.county,
          order:       s + 1,
          arrivalTime: `${String(6 + Math.floor((l * 60 + s * 8) / 60) % 18).padStart(2,'0')}:${String((l * 60 + s * 8) % 60).padStart(2,'0')}`,
        })),
      });
    }
  });

  const createdLines = await Line.insertMany(lineDocs);
  console.log(`✅ ${createdLines.length} lines created  (15 per operator)`);

  // Rides (5 000) — past 2000 | present 500 | future 2500
  // Use native driver insertMany to bypass the Ride pre-validate hook (avoid 10 000 extra queries)
  const NOW = Date.now();
  const BUCKETS = [
    { count: 2000, from: NOW - 90 * 86_400_000, to: NOW - 2 * 3_600_000  },
    { count: 500,  from: NOW - 2 * 3_600_000,   to: NOW + 2 * 3_600_000  },
    { count: 2500, from: NOW + 2 * 3_600_000,   to: NOW + 60 * 86_400_000 },
  ];

  const rideDocs = [];
  for (const bucket of BUCKETS) {
    for (let r = 0; r < bucket.count; r++) {
      const line     = rndItem(createdLines);
      const operator = createdOperators.find(op => op._id.equals(line.operatorId));
      const driver   = rndItem(operator.drivers);
      const vehicle  = rndItem(operator.vehicles.filter(v => v.capacity > 0));
      const dep      = rndDate(bucket.from, bucket.to);
      rideDocs.push({
        _id:               new mongoose.Types.ObjectId(),
        lineId:            line._id,
        operatorId:        operator._id,
        assignedDriverId:  driver._id,
        assignedVehicleId: vehicle._id,
        departureTime:     dep,
        arrivalTime:       new Date(dep.getTime() + rndInt(20, 90) * 60_000),
      });
    }
  }

  await mongoose.connection.collection('rides').insertMany(rideDocs, { ordered: false });
  const pastRideIds = rideDocs.slice(0, 2000).map(r => r._id);
  console.log(`✅ ${rideDocs.length} rides created  [past: 2000 | present: 500 | future: 2500]`);

  // Passengers (10 000) — first × last name double loop, batched insertMany
  console.log('🌱 Building 10 000 passengers...');
  const passengerHash = await bcrypt.hash('passenger123', 4);

  // Weighted ticket count: 40% → 0, 30% → 1, 20% → 2, 10% → 3
  const TICKET_COUNT_POOL = [0,0,0,0, 1,1,1, 2,2, 3];

  const allPassengers = [];
  for (const firstName of FIRST_NAMES) {
    for (const lastName of LAST_NAMES) {
      const ticketCount = rndItem(TICKET_COUNT_POOL);
      allPassengers.push({
        firstName,
        lastName,
        email:        `${toAscii(firstName)}.${toAscii(lastName)}@example.com`,
        passwordHash: passengerHash,
        status:       rng() < 0.8 ? 'active' : 'pending',
        tickets:      Array.from({ length: ticketCount }, () => buildTicket(createdTTs, pastRideIds)),
      });
    }
  }

  const BATCH = 500;
  const totalBatches = Math.ceil(allPassengers.length / BATCH);
  for (let i = 0; i < allPassengers.length; i += BATCH) {
    const batch = Math.floor(i / BATCH) + 1;
    process.stdout.write(`\r   Batch ${batch}/${totalBatches}...`);
    await PassengerAndTickets.insertMany(allPassengers.slice(i, i + BATCH), { ordered: false });
  }
  console.log(`\n✅ ${allPassengers.length} passengers created`);

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n🌟 seed:large done in ${elapsed}s`);
  console.log('   Admin login:     admin / admin');
  console.log('   Passenger login: <any email from list> / passenger123');
  console.log('   Example email:   marko.horvat@example.com');

  await mongoose.disconnect();
}

seedLarge().catch(async (err) => {
  console.error('❌ seed:large failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
