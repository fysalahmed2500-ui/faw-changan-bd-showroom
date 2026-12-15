import { GoogleGenAI } from '@google/genai';

interface CatalogItemInput {
  id: string;
  brand: string;
  model: string;
  trim: string;
  bodyStyle: string;
  mrpBdt: number;
  discountPercent: number;
  offerPriceBdt: number;
  specs: {
    engine: string;
    power: string;
    torque: string;
    transmission: string;
    drivetrain: string;
    fuelEconomy: string;
    warranty: string;
  };
}

const FALLBACK_CATALOG: CatalogItemInput[] = [
  {
    id: 'changan-unik',
    brand: 'Changan',
    model: 'UNI-K Flagship',
    trim: '2.0T AWD Signature',
    bodyStyle: 'SUV',
    mrpBdt: 6850000,
    discountPercent: 5.5,
    offerPriceBdt: 6473250,
    specs: {
      engine: '2.0L BlueCore Turbocharged GDI',
      power: '233 HP @ 5,500 rpm',
      torque: '390 Nm @ 1,900–3,300 rpm',
      transmission: '8-Speed Aisin Automatic',
      drivetrain: 'BorgWarner Intelligent AWD',
      fuelEconomy: '11.4 km/L',
      warranty: '5 Years / 100,000 km',
    },
  },
  {
    id: 'changan-unit',
    brand: 'Changan',
    model: 'UNI-T Sport',
    trim: '1.5T Coupe Crossover',
    bodyStyle: 'Crossover',
    mrpBdt: 4980000,
    discountPercent: 6.0,
    offerPriceBdt: 4681200,
    specs: {
      engine: '1.5L BlueCore NE Turbo',
      power: '180 HP @ 5,500 rpm',
      torque: '300 Nm @ 1,250–3,500 rpm',
      transmission: '7-Speed Wet Dual-Clutch (DCT)',
      drivetrain: 'FWD',
      fuelEconomy: '14.1 km/L',
      warranty: '5 Years / 100,000 km',
    },
  },
  {
    id: 'changan-cs55-plus',
    brand: 'Changan',
    model: 'CS55 Plus',
    trim: 'Executive 1.5T',
    bodyStyle: 'SUV',
    mrpBdt: 4250000,
    discountPercent: 4.5,
    offerPriceBdt: 4058750,
    specs: {
      engine: '1.5L BlueCore Turbocharged',
      power: '188 HP @ 5,500 rpm',
      torque: '300 Nm @ 1,500–4,000 rpm',
      transmission: '7-Speed Wet DCT',
      drivetrain: 'FWD',
      fuelEconomy: '14.5 km/L',
      warranty: '5 Years / 100,000 km',
    },
  },
  {
    id: 'changan-alsvin',
    brand: 'Changan',
    model: 'Alsvin Lumiere',
    trim: '1.5L DCT Sedan',
    bodyStyle: 'Sedan',
    mrpBdt: 2645000,
    discountPercent: 5.5,
    offerPriceBdt: 2499350,
    specs: {
      engine: '1.5L BlueCore Naturally Aspirated',
      power: '105 HP @ 5,500 rpm',
      torque: '145 Nm @ 3,500–4,500 rpm',
      transmission: '5-Speed Dual-Clutch (DCT)',
      drivetrain: 'FWD',
      fuelEconomy: '17.2 km/L',
      warranty: '5 Years / 100,000 km',
    },
  },
  {
    id: 'faw-bestune-t99',
    brand: 'FAW',
    model: 'Bestune T99',
    trim: '2.0T Executive SUV',
    bodyStyle: 'SUV',
    mrpBdt: 5890000,
    discountPercent: 5.0,
    offerPriceBdt: 5595500,
    specs: {
      engine: '2.0L Turbocharged Direct Injection',
      power: '224 HP @ 5,500 rpm',
      torque: '340 Nm @ 1,650–4,500 rpm',
      transmission: '8-Speed Automatic',
      drivetrain: 'FWD',
      fuelEconomy: '11.8 km/L',
      warranty: '5 Years / 100,000 km',
    },
  },
  {
    id: 'faw-bestune-t77',
    brand: 'FAW',
    model: 'Bestune T77 Pro',
    trim: '1.5T Luxury Crossover',
    bodyStyle: 'Crossover',
    mrpBdt: 3890000,
    discountPercent: 6.5,
    offerPriceBdt: 3637150,
    specs: {
      engine: '1.5L Turbocharged GDI',
      power: '169 HP @ 5,500 rpm',
      torque: '258 Nm @ 1,300–4,350 rpm',
      transmission: '7-Speed Wet DCT',
      drivetrain: 'FWD',
      fuelEconomy: '14.7 km/L',
      warranty: '5 Years / 100,000 km',
    },
  },
];

function formatBdt(amount: number): string {
  return `৳ ${Math.round(amount).toLocaleString('en-IN')}`;
}

function sanitizeCatalog(raw: unknown): CatalogItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0) return FALLBACK_CATALOG;
  const list: CatalogItemInput[] = [];
  for (const entry of raw.slice(0, 24)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<CatalogItemInput>;
    if (!item.id || !item.model || !Number(item.offerPriceBdt)) continue;
    const offerPriceBdt = Number(item.offerPriceBdt);
    const mrpBdt = Number(item.mrpBdt) >= offerPriceBdt ? Number(item.mrpBdt) : offerPriceBdt;
    list.push({
      id: String(item.id).slice(0, 128),
      brand: String(item.brand ?? 'Changan').slice(0, 40),
      model: String(item.model).slice(0, 120),
      trim: String(item.trim ?? 'Standard').slice(0, 80),
      bodyStyle: String(item.bodyStyle ?? 'SUV').slice(0, 40),
      mrpBdt,
      discountPercent: Number(item.discountPercent ?? 0),
      offerPriceBdt,
      specs: {
        engine: String(item.specs?.engine ?? '1.5L Turbo').slice(0, 80),
        power: String(item.specs?.power ?? 'Standard').slice(0, 60),
        torque: String(item.specs?.torque ?? 'Standard').slice(0, 60),
        transmission: String(item.specs?.transmission ?? 'Automatic').slice(0, 60),
        drivetrain: String(item.specs?.drivetrain ?? 'FWD').slice(0, 40),
        fuelEconomy: String(item.specs?.fuelEconomy ?? 'Balanced').slice(0, 40),
        warranty: String(item.specs?.warranty ?? '5 Years').slice(0, 60),
      },
    });
  }
  return list.length > 0 ? list : FALLBACK_CATALOG;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json(
        { error: 'GEMINI_API_KEY is not configured in deployment environment variables.' },
        { status: 500 },
      );
    }

    const body = (await request.json()) as {
      question?: string;
      vehicleId?: string;
      language?: 'en' | 'bn';
      vehicles?: unknown;
    };

    if (!body.question || typeof body.question !== 'string' || !body.question.trim()) {
      return Response.json(
        { error: 'Please enter a question for the showroom advisor.' },
        { status: 400 },
      );
    }

    const catalog = sanitizeCatalog(body.vehicles);
    const activeVehicle = catalog.find((v) => v.id === body.vehicleId) ?? catalog[0];

    const catalogText = catalog
      .map((v) => {
        const savings = Math.max(0, v.mrpBdt - v.offerPriceBdt);
        return `${v.brand} ${v.model} (${v.trim}, ${v.bodyStyle}) | MRP: ${formatBdt(v.mrpBdt)} | Discount: ${v.discountPercent}% (${formatBdt(savings)} off) | Offer Price: ${formatBdt(v.offerPriceBdt)} | Engine: ${v.specs.engine}, ${v.specs.power}, ${v.specs.torque}, ${v.specs.transmission}, ${v.specs.drivetrain}, Fuel: ${v.specs.fuelEconomy}, Warranty: ${v.specs.warranty}`;
      })
      .join('\n');

    const systemInstruction = [
      'You are a knowledgeable, polite automotive showroom advisor at FAW Changan BD Virtual Showroom, an authorized digital showroom in Bangladesh exclusively for FAW Bestune and Changan vehicles.',
      'Only discuss FAW and Changan vehicles listed in the showroom catalog below. Never invent prices, brands, or discounts outside this catalog.',
      'All prices are in Bangladeshi Taka (BDT, symbol ৳). Quote exact MRP, discount savings, and Offer Price when relevant.',
      `If the user writes in Bengali or the selected language is "bn", reply in clear, natural Bengali (বাংলা) while keeping model names like Changan UNI-K or FAW Bestune T99 readable. If the user writes in English and language is "en", reply in concise English. Selected UI language: ${body.language === 'bn' ? 'Bengali' : 'English'}.`,
      'Keep answers crisp, helpful, and under 140 words.',
      '',
      'CURRENT SHOWROOM INVENTORY (BDT):',
      catalogText,
      '',
      `Customer is currently viewing: ${activeVehicle.brand} ${activeVehicle.model} (Offer Price: ${formatBdt(activeVehicle.offerPriceBdt)}).`,
    ].join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: body.question.trim(),
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      return Response.json(
        { error: 'The showroom advisor returned an empty response.' },
        { status: 502 },
      );
    }

    return Response.json({ answer });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach showroom AI advisor.';
    return Response.json({ error: message }, { status: 500 });
  }
}
