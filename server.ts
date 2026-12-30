import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getErrorStatus(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string };
  const msg = e?.message || 'Upstream AI service request failed.';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || e?.status === 403) {
    return {
      status: 403,
      message: 'Gemini API key is missing or unauthorized. Check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || e?.status === 429) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Try again shortly.',
    };
  }
  return { status: 502, message: msg };
}

// Agent 1: VECTRA — Astrogation & Logistics AI
app.post('/api/agents/vectra', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Open Settings > Secrets to enable VECTRA.',
    });
  }

  try {
    const body = req.body ?? {};
    const prompt = String(body.prompt ?? '').trim().slice(0, 600);
    const context = body.context ?? {};

    const sysX = Number(context.systemX ?? 0);
    const sysY = Number(context.systemY ?? 0);
    const sunIndex = Number(context.sunIndex ?? 0);
    const resources = context.resources ?? {};
    const fuel = Number(context.fuel ?? 100);
    const warpRange = Number(context.warpRange ?? 45);
    const unlockedCount = Number(context.unlockedCount ?? 0);
    const currentBiome = String(context.currentBiome ?? 'verdant');

    const inputText = [
      `Current Star System Pixel: (${sysX}, ${sysY})`,
      `Current Sun Index: ${sunIndex}`,
      `Current Planet Biome: ${currentBiome}`,
      `Ship Fuel: ${fuel}, Warp Range: ${warpRange} pixels`,
      `100x100 Matrix Unlocked: ${unlockedCount}/10000`,
      `Cargo Inventory: ${JSON.stringify(resources)}`,
      prompt ? `Commander Query: ${prompt}` : 'Commander Query: Recommend the best next star system, biome, priority resource, and 100x100 matrix node to accelerate ship upgrades.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are VECTRA, the astrogation and logistics AI aboard AETHER-01 in AIM Cosmos. Keep your rationale concise (2-3 sentences max) and practical. Pick targetSystemX and targetSystemY within warpRange pixels of the current coordinates. Choose recommendedBiome from [obsidian, verdant, cryo, amber, pelagic, volcanic, crystalline, fungal]. Choose priorityResource from [ferrite, silicate, helium3, aetherium, xenocrystal, biopolymer, darkmatter, voidshard]. Format matrixFocusCode like M00·01.',
      input: inputText,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            targetSystemX: { type: 'integer' },
            targetSystemY: { type: 'integer' },
            targetSunIndex: { type: 'integer' },
            recommendedBiome: {
              type: 'string',
              enum: ['obsidian', 'verdant', 'cryo', 'amber', 'pelagic', 'volcanic', 'crystalline', 'fungal'],
            },
            priorityResource: {
              type: 'string',
              enum: ['ferrite', 'silicate', 'helium3', 'aetherium', 'xenocrystal', 'biopolymer', 'darkmatter', 'voidshard'],
            },
            matrixFocusCode: { type: 'string' },
            strategyTitle: { type: 'string' },
            rationale: { type: 'string' },
            estimatedFuelCost: { type: 'number' },
          },
          required: [
            'targetSystemX',
            'targetSystemY',
            'targetSunIndex',
            'recommendedBiome',
            'priorityResource',
            'matrixFocusCode',
            'strategyTitle',
            'rationale',
            'estimatedFuelCost',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({ error: 'VECTRA returned an empty response.' });
    }
    const data = JSON.parse(rawText);
    return res.json(data);
  } catch (err) {
    const info = getErrorStatus(err);
    return res.status(info.status).json({ error: info.message });
  }
});

// Agent 2: FLORA — Xenobiologist & World-Builder AI
app.post('/api/agents/flora', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Open Settings > Secrets to enable FLORA.',
    });
  }

  try {
    const body = req.body ?? {};
    const prompt = String(body.prompt ?? '').trim().slice(0, 600);
    const context = body.context ?? {};

    const inputText = [
      `Planet: ${String(context.planetName ?? 'Unknown World')} (${String(context.biome ?? 'verdant')})`,
      `Temp: ${Number(context.tempC ?? 15)}°C, Gravity: ${Number(context.gravityG ?? 1)}G`,
      `Current Terrain: ${JSON.stringify(context.terrain ?? {})}`,
      `Current Atmosphere: ${JSON.stringify(context.atmosphere ?? {})}`,
      `Current Flora: ${JSON.stringify(context.flora ?? {})}`,
      prompt ? `Xenobiology Directive: ${prompt}` : 'Directive: Catalog a plausible alien species for this planet and design a visually cohesiveTerrain, Atmosphere, and Plant Life generator preset.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are FLORA, the xenobiologist and planetary design AI aboard AETHER-01 in AIM Cosmos. Write evocative yet crisp scientific prose (2 sentences for fieldLog, 1-2 sentences for symbiosisNote). Provide valid generator tuning ranges: ruggedness/tectonicRidge/craterDensity/terraceStrength/density/cloudCover/auroraIntensity/windSpeed/bioluminescence in 0..1, seaLevel in -0.4..0.4, hues in 0..360, branchAngle in 15..75, heightScale in 0.5..2.0.',
      input: inputText,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            speciesName: { type: 'string' },
            taxonomy: { type: 'string' },
            fieldLog: { type: 'string' },
            symbiosisNote: { type: 'string' },
            suggestedTerrain: {
              type: 'object',
              properties: {
                ruggedness: { type: 'number' },
                tectonicRidge: { type: 'number' },
                craterDensity: { type: 'number' },
                terraceStrength: { type: 'number' },
                seaLevel: { type: 'number' },
                biome: {
                  type: 'string',
                  enum: ['obsidian', 'verdant', 'cryo', 'amber', 'pelagic', 'volcanic', 'crystalline', 'fungal'],
                },
              },
              required: ['ruggedness', 'tectonicRidge', 'craterDensity', 'terraceStrength', 'seaLevel', 'biome'],
            },
            suggestedAtmosphere: {
              type: 'object',
              properties: {
                density: { type: 'number' },
                rayleighHue: { type: 'number' },
                mieTintHue: { type: 'number' },
                cloudCover: { type: 'number' },
                auroraIntensity: { type: 'number' },
                windSpeed: { type: 'number' },
              },
              required: ['density', 'rayleighHue', 'mieTintHue', 'cloudCover', 'auroraIntensity', 'windSpeed'],
            },
            suggestedFlora: {
              type: 'object',
              properties: {
                style: {
                  type: 'string',
                  enum: ['spindle', 'fern', 'crystalline', 'canopy', 'bulb', 'coral'],
                },
                density: { type: 'number' },
                branchAngle: { type: 'number' },
                heightScale: { type: 'number' },
                bioluminescence: { type: 'number' },
                hue: { type: 'number' },
                accentHue: { type: 'number' },
              },
              required: ['style', 'density', 'branchAngle', 'heightScale', 'bioluminescence', 'hue', 'accentHue'],
            },
          },
          required: [
            'speciesName',
            'taxonomy',
            'fieldLog',
            'symbiosisNote',
            'suggestedTerrain',
            'suggestedAtmosphere',
            'suggestedFlora',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({ error: 'FLORA returned an empty response.' });
    }
    const data = JSON.parse(rawText);
    return res.json(data);
  } catch (err) {
    const info = getErrorStatus(err);
    return res.status(info.status).json({ error: info.message });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, geminiConfigured: Boolean(getGeminiClient()) });
});

async function startServer() {
  const port = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));

  if (!isProd) {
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
    console.log(`AIM Cosmos listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
