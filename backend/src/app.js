import cors from 'cors';
import express from 'express';
import authRoutes from './routes/authRoutes.js';
import lineRoutes from './routes/lineRoutes.js';
import operatorRoutes from './routes/operatorRoutes.js';
import passengerRoutes from './routes/passengerRoutes.js';
import rideRoutes from './routes/rideRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import ticketTypeRoutes from './routes/ticketTypeRoutes.js';
import { requireAdmin } from './middleware/requireAdmin.js';
import { requirePassenger } from './middleware/requirePassenger.js';

const app = express();

app.use(cors());
app.options('*', cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'promet-backend'
  });
});

app.use('/api/auth', authRoutes);

app.use('/api/lines', lineRoutes);
app.use('/api/rides', rideRoutes);

app.use('/api/ticket-types', ticketTypeRoutes);
app.use('/api/operators', requireAdmin, operatorRoutes);
app.use('/api/passengers', requireAdmin, passengerRoutes);
app.use('/api/stats', requireAdmin, statsRoutes);
app.use('/api/tickets', requirePassenger, ticketRoutes);

app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found'
  });
});

app.use((err, req, res, next) => {
  let statusCode = err.statusCode || 500;

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    statusCode = 400;
  }

  if (err.code === 11000) {
    statusCode = 409;
  }

  res.status(statusCode).json({
    message: err.message || 'Internal server error'
  });
});

export default app;
