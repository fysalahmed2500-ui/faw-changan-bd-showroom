export type Language = 'en' | 'bn';

export type Brand = 'Changan' | 'FAW';

export type BodyStyle = 'SUV' | 'Crossover' | 'Sedan';

export interface PaintFinish {
  id: string;
  nameEn: string;
  nameBn: string;
  hex: string;
  metalness: number;
  roughness: number;
}

export interface VehicleSpecs {
  engine: string;
  transmission: string;
  power: string;
  torque: string;
  drivetrain: string;
  seating: string;
  warranty: string;
  fuelEconomy: string;
}

export interface Vehicle {
  id: string;
  brand: Brand;
  model: string;
  trim: string;
  bodyStyle: BodyStyle;
  year: number;
  mrpBdt: number;
  discountPercent: number;
  offerPriceBdt: number;
  image: string;
  taglineEn: string;
  taglineBn: string;
  highlightsEn: string[];
  highlightsBn: string[];
  specs: VehicleSpecs;
  defaultPaintId: string;
  bodyRatio: {
    length: number;
    width: number;
    height: number;
    roofSlope: number;
    groundClearance: number;
  };
}

export interface ComparisonVerdict {
  headline: string;
  summary: string;
  winnerValue: string;
  winnerPerformance: string;
  winnerFamily: string;
  keyDifferences: string[];
}

export interface TestDriveBooking {
  id: string;
  customerName: string;
  phone: string;
  businessType?: string;
  intent: 'Test Drive' | 'Quotation' | 'Callback';
  vehicleId: string;
  vehicleLabel: string;
  preferredDate: string;
  showroomBranch: string;
  notes: string;
  createdAt: string;
}
