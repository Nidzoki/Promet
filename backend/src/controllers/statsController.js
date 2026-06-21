import Operator from '../models/Operator.js';
import PassengerAndTickets from '../models/PassengerAndTickets.js';
import Line from '../models/Line.js';
import Ride from '../models/Ride.js';
import TicketType from '../models/TicketType.js';

export async function getFleetStats(req, res, next) {
  try {
    const stats = await Operator.aggregate([
      {
        $project: {
          name: 1,
          cityName: '$headquarters.cityName',
          vehicleCount: { $size: '$vehicles' },
          driverCount: { $size: '$drivers' },
          vehiclesByType: {
            $map: {
              input: { $setUnion: ['$vehicles.vehicleType', []] },
              as: 'vehicleType',
              in: {
                vehicleType: '$$vehicleType',
                count: {
                  $size: {
                    $filter: {
                      input: '$vehicles',
                      as: 'vehicle',
                      cond: { $eq: ['$$vehicle.vehicleType', '$$vehicleType'] }
                    }
                  }
                }
              }
            }
          }
        }
      },
      {
        $addFields: {
          driversPerVehicle: {
            $cond: [
              { $gt: ['$vehicleCount', 0] },
              { $round: [{ $divide: ['$driverCount', '$vehicleCount'] }, 2] },
              null
            ]
          }
        }
      },
      { $sort: { vehicleCount: -1, name: 1 } }
    ]);

    res.json(stats);
  } catch (error) {
    next(error);
  }
}

export async function getSummary(req, res, next) {
  try {
    const [operatorCount, lineCount, rideCount, passengerCount, pendingCount, activeTicketTypes] = await Promise.all([
      Operator.countDocuments(),
      Line.countDocuments(),
      Ride.countDocuments(),
      PassengerAndTickets.countDocuments(),
      PassengerAndTickets.countDocuments({ status: 'pending' }),
      TicketType.countDocuments({ active: true }),
    ]);
    res.json({ operatorCount, lineCount, rideCount, passengerCount, pendingCount, activeTicketTypes });
  } catch (error) {
    next(error);
  }
}

export async function getSalesStats(req, res, next) {
  try {
    const stats = await PassengerAndTickets.aggregate([
      { $unwind: '$tickets' },
      {
        $group: {
          _id: '$tickets.ticketType.name',
          currentListPrice: { $last: '$tickets.ticketType.currentPrice' },
          soldTickets: { $sum: 1 },
          totalRevenue: { $sum: '$tickets.paidPrice' },
          averagePaidPrice: { $avg: '$tickets.paidPrice' },
          firstSale: { $min: '$tickets.purchasedAt' },
          lastSale: { $max: '$tickets.purchasedAt' }
        }
      },
      {
        $project: {
          _id: 0,
          ticketType: '$_id',
          currentListPrice: 1,
          soldTickets: 1,
          totalRevenue: { $round: ['$totalRevenue', 2] },
          averagePaidPrice: { $round: ['$averagePaidPrice', 2] },
          firstSale: 1,
          lastSale: 1
        }
      },
      { $sort: { ticketType: 1 } }
    ]);

    res.json(stats);
  } catch (error) {
    next(error);
  }
}
