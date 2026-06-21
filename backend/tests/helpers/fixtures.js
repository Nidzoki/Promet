export const validOperatorBody = {
  name: 'Novi Prijevoznik',
  taxId: '99988877766',
  headquarters: { cityName: 'Rijeka', countyName: 'Primorje-Gorski Kotar' },
};

export function validLineBody(operatorId) {
  return {
    name: 'Nova Linija',
    transportType: 'bus',
    operatorId: operatorId.toString(),
    direction: 'East - West',
    stations: [
      { name: 'Start', cityName: 'Rijeka', countyName: 'Primorje-Gorski Kotar', order: 1 },
    ],
  };
}

export function validRideBody(lineId, operatorId, driverId, vehicleId) {
  return {
    lineId: lineId.toString(),
    operatorId: operatorId.toString(),
    assignedDriverId: driverId.toString(),
    assignedVehicleId: vehicleId.toString(),
    departureTime: new Date(Date.now() + 7_200_000).toISOString(),
    arrivalTime: new Date(Date.now() + 9_000_000).toISOString(),
  };
}
