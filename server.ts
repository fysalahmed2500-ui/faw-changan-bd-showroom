import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { VEHICLES, formatBdt } from './src/data/vehicles.ts';
import type { Vehicle } from './src/types/showroom.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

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

function sanitizeCatalog(raw: unknown): CatalogItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return VEHICLES;
  }

  const normalized: CatalogItemInput[] = [];
  for (const entry of raw.slice(0, 24)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<Vehicle>;
    if (!item.id || !item.model || !Number(item.offerPriceBdt)) continue;
    const offerPriceBdt = Number(item.offerPriceBdt);
    const mrpBdt = Number(item.mrpBdt) >= offerPriceBdt ? Number(item.mrpBdt) : offerPriceBdt;
    normalized.push({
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

  return normalized.length > 0 ? normalized : VEHICLES;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildCatalogContext(catalog: CatalogItemInput[]): string {
  return catalog
    .map((v) => {
      const savings = Math.max(0, v.mrpBdt - v.offerPriceBdt);
      return `${v.brand} ${v.model} (${v.trim}, ${v.bodyStyle}) | MRP: ${formatBdt(v.mrpBdt)} | Discount: ${v.discountPercent}% (${formatBdt(savings)} off) | Offer Price: ${formatBdt(v.offerPriceBdt)} | Engine: ${v.specs.engine}, ${v.specs.power}, ${v.specs.torque}, ${v.specs.transmission}, ${v.specs.drivetrain}, Fuel: ${v.specs.fuelEconomy}, Warranty: ${v.specs.warranty}`;
    })
    .join('\n');
}

app.post('/api/showroom/concierge', async (req, res) => {
  try {
    const { question, vehicleId, language, vehicles } = req.body as {
      question?: string;
      vehicleId?: string;
      language?: 'en' | 'bn';
      vehicles?: unknown;
    };

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      res.status(400).json({ error: 'Please enter a question for the showroom advisor.' });
      return;
    }

    const catalog = sanitizeCatalog(vehicles);
    const activeVehicle = catalog.find((v) => v.id === vehicleId) ?? catalog[0];
    const ai = getGeminiClient();

    const systemInstruction = [
      'You are a knowledgeable, polite automotive showroom advisor at FAW Changan BD Virtual Showroom, an authorized digital showroom in Bangladesh exclusively for FAW Bestune and Changan vehicles.',
      'Only discuss FAW and Changan vehicles listed in the showroom catalog below. Never invent prices, brands, or discounts outside this catalog.',
      'All prices are in Bangladeshi Taka (BDT, symbol ৳). Quote exact MRP, discount savings, and Offer Price when relevant.',
      `If the user writes in Bengali or the selected language is "bn", reply in clear, natural Bengali (বাংলা) while keeping model names like Changan UNI-K or FAW Bestune T99 readable. If the user writes in English and language is "en", reply in concise English. Selected UI language: ${language === 'bn' ? 'Bengali' : 'English'}.`,
      'Keep answers crisp, helpful, and under 140 words.',
      '',
      'CURRENT SHOWROOM INVENTORY (BDT):',
      buildCatalogContext(catalog),
      '',
      `Customer is currently viewing: ${activeVehicle.brand} ${activeVehicle.model} (Offer Price: ${formatBdt(activeVehicle.offerPriceBdt)}).`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: question.trim(),
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'The showroom advisor returned an empty response.' });
      return;
    }

    res.json({ answer });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach showroom AI advisor.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/showroom/compare', async (req, res) => {
  try {
    const { firstId, secondId, language, vehicles } = req.body as {
      firstId?: string;
      secondId?: string;
      language?: 'en' | 'bn';
      vehicles?: unknown;
    };

    const catalog = sanitizeCatalog(vehicles);
    const first = catalog.find((v) => v.id === firstId);
    const second = catalog.find((v) => v.id === secondId);

    if (!first || !second || first.id === second.id) {
      res.status(400).json({ error: 'Please select two distinct FAW or Changan vehicles to compare.' });
      return;
    }

    const ai = getGeminiClient();
    const replyLang = language === 'bn' ? 'Bengali (বাংলা)' : 'English';

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Compare ${first.brand} ${first.model} (${formatBdt(first.offerPriceBdt)}, ${first.specs.engine}, ${first.specs.power}, ${first.specs.fuelEconomy}) vs ${second.brand} ${second.model} (${formatBdt(second.offerPriceBdt)}, ${second.specs.engine}, ${second.specs.power}, ${second.specs.fuelEconomy}) for a buyer in Bangladesh. Respond in ${replyLang}.`,
      system_instruction:
        'You are an automotive comparison specialist for FAW and Changan in Bangladesh. Return accurate comparisons grounded strictly in the provided specs and BDT prices.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string', description: 'Short 1-line comparison headline' },
            summary: { type: 'string', description: '2-sentence practical buyer verdict in BDT context' },
            winnerValue: { type: 'string', description: 'Model name that offers better BDT value' },
            winnerPerformance: { type: 'string', description: 'Model name with stronger performance' },
            winnerFamily: { type: 'string', description: 'Model name better suited for family comfort' },
            keyDifferences: {
              type: 'array',
              items: { type: 'string' },
              description: '3 concise bullet points comparing price, powertrain, and features',
            },
          },
          required: ['headline', 'summary', 'winnerValue', 'winnerPerformance', 'winnerFamily', 'keyDifferences'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Comparison engine returned an empty response.' });
      return;
    }

    const verdict = JSON.parse(raw);
    res.json({ verdict });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate comparison right now.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Opus Motors AI Showroom running on http://0.0.0.0:${port}`);
  });
}

startServer();
