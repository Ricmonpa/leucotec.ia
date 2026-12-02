// Respuestas reales de la paqueteria, capturadas el 1 de diciembre de 2026.
// Envio de la Ciudad de Mexico (CP 06600) a Merida (CP 97000).
// Se conservan tal cual llegaron: si la logica cambia, estas tarifas no.

import type { TarifaCruda } from '../fleteEnvia';

/** Caja 4: 7 kg, 42 x 33 x 27 cm. */
export const TARIFAS_CAJA4: TarifaCruda[] = [
  {
    "carrier": "fedex",
    "carrierDescription": "FedEx",
    "service": "ground",
    "serviceId": 1,
    "serviceDescription": "FedEx Nacional Económico",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "6-8 días",
    "deliveryDate": {
      "dateDifference": 8,
      "timeUnit": "days"
    },
    "totalPrice": 232.05,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "fedex",
    "carrierDescription": "FedEx",
    "service": "express",
    "serviceId": 2,
    "serviceDescription": "FedEx Nacional Día Siguiente",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 660,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "ground",
    "serviceId": 6,
    "serviceDescription": "DHL Economy Select Domestic",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "1-4 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 589,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "express",
    "serviceId": 7,
    "serviceDescription": "DHL Express Domestic",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 670.04,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "ground_od",
    "serviceId": 691,
    "serviceDescription": "DHL Economy Select Domestic Ocurre - Domicilio",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "1-4 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 557,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "ground_do",
    "serviceId": 695,
    "serviceDescription": "DHL Economy Select Domestic Domicilio - Ocurre",
    "dropOff": 2,
    "dropOffDescription": "Puerta a sucursal",
    "deliveryEstimate": "1-4 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 530,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "express_1030",
    "serviceId": 986,
    "serviceDescription": "DHL Express Domestic 10:30",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 23,
      "timeUnit": "hrs"
    },
    "totalPrice": 925.41,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "express_1200",
    "serviceId": 988,
    "serviceDescription": "DHL Express Domestic 12:00",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 864.7,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "express",
    "serviceId": 22,
    "serviceDescription": "Estafeta Express",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 395,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "ground",
    "serviceId": 23,
    "serviceDescription": "Estafeta Terrestre",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "2-3 días",
    "deliveryDate": {
      "dateDifference": 3,
      "timeUnit": "days"
    },
    "totalPrice": 213,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "express_od",
    "serviceId": 703,
    "serviceDescription": "Estafeta Express Ocurre - Domicilio",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 368,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "ground_od",
    "serviceId": 704,
    "serviceDescription": "Estafeta Terrestre Ocurre - Domicilio",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "2-3 días",
    "deliveryDate": {
      "dateDifference": 3,
      "timeUnit": "days"
    },
    "totalPrice": 200,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "paquetexpress",
    "carrierDescription": "Paquetexpress",
    "service": "ground",
    "serviceId": 10,
    "serviceDescription": "Paquetexpress Standard",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "1-2 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 211,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "paquetexpress",
    "carrierDescription": "Paquetexpress",
    "service": "ground_do",
    "serviceId": 442,
    "serviceDescription": "Paquetexpress Standard",
    "dropOff": 2,
    "dropOffDescription": "Puerta a sucursal",
    "deliveryEstimate": "1-2 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 232,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  },
  {
    "carrier": "paquetexpress",
    "carrierDescription": "Paquetexpress",
    "service": "ground_od",
    "serviceId": 694,
    "serviceDescription": "Paquetexpress Standard",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "1-2 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 209,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 7.48,
      "details": [
        {
          "appliedWeightType": "volumetric"
        }
      ]
    }
  }
];

/** Caja 6: 16 kg, 45 x 34 x 32 cm. */
export const TARIFAS_CAJA6: TarifaCruda[] = [
  {
    "carrier": "fedex",
    "carrierDescription": "FedEx",
    "service": "ground",
    "serviceId": 1,
    "serviceDescription": "FedEx Nacional Económico",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "6-8 días",
    "deliveryDate": {
      "dateDifference": 8,
      "timeUnit": "days"
    },
    "totalPrice": 313.04,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "fedex",
    "carrierDescription": "FedEx",
    "service": "express",
    "serviceId": 2,
    "serviceDescription": "FedEx Nacional Día Siguiente",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 1172,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "ground",
    "serviceId": 6,
    "serviceDescription": "DHL Economy Select Domestic",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "1-4 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 755,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "express",
    "serviceId": 7,
    "serviceDescription": "DHL Express Domestic",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 2586.6,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "ground_od",
    "serviceId": 691,
    "serviceDescription": "DHL Economy Select Domestic Ocurre - Domicilio",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "1-4 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 717,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "ground_do",
    "serviceId": 695,
    "serviceDescription": "DHL Economy Select Domestic Domicilio - Ocurre",
    "dropOff": 2,
    "dropOffDescription": "Puerta a sucursal",
    "deliveryEstimate": "1-4 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 852.87,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "express_1030",
    "serviceId": 986,
    "serviceDescription": "DHL Express Domestic 10:30",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 23,
      "timeUnit": "hrs"
    },
    "totalPrice": 2976.09,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "dhl",
    "carrierDescription": "DHL Express",
    "service": "express_1200",
    "serviceId": 988,
    "serviceDescription": "DHL Express Domestic 12:00",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 2915.38,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "express",
    "serviceId": 22,
    "serviceDescription": "Estafeta Express",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 675,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "ground",
    "serviceId": 23,
    "serviceDescription": "Estafeta Terrestre",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "2-3 días",
    "deliveryDate": {
      "dateDifference": 3,
      "timeUnit": "days"
    },
    "totalPrice": 270,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "express_od",
    "serviceId": 703,
    "serviceDescription": "Estafeta Express Ocurre - Domicilio",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "Día siguiente",
    "deliveryDate": {
      "dateDifference": 1,
      "timeUnit": "day"
    },
    "totalPrice": 628,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "estafeta",
    "carrierDescription": "Estafeta",
    "service": "ground_od",
    "serviceId": 704,
    "serviceDescription": "Estafeta Terrestre Ocurre - Domicilio",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "2-3 días",
    "deliveryDate": {
      "dateDifference": 3,
      "timeUnit": "days"
    },
    "totalPrice": 253,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "paquetexpress",
    "carrierDescription": "Paquetexpress",
    "service": "ground",
    "serviceId": 10,
    "serviceDescription": "Paquetexpress Standard",
    "dropOff": 0,
    "dropOffDescription": "Puerta a puerta",
    "deliveryEstimate": "1-2 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 275,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "paquetexpress",
    "carrierDescription": "Paquetexpress",
    "service": "ground_do",
    "serviceId": 442,
    "serviceDescription": "Paquetexpress Standard",
    "dropOff": 2,
    "dropOffDescription": "Puerta a sucursal",
    "deliveryEstimate": "1-2 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 309,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  },
  {
    "carrier": "paquetexpress",
    "carrierDescription": "Paquetexpress",
    "service": "ground_od",
    "serviceId": 694,
    "serviceDescription": "Paquetexpress Standard",
    "dropOff": 1,
    "dropOffDescription": "Sucursal a puerta",
    "deliveryEstimate": "1-2 días",
    "deliveryDate": {
      "dateDifference": 2,
      "timeUnit": "days"
    },
    "totalPrice": 273,
    "currency": "MXN",
    "packageDetails": {
      "totalWeight": 16,
      "details": [
        {
          "appliedWeightType": "declared"
        }
      ]
    }
  }
];
