import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { Router, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { db } from '../db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

export const WASTE_CATEGORIES = [
  'Organic Waste',
  'Plastic Waste',
  'Paper Waste',
  'Metal Waste',
  'Glass Waste',
  'Electronic Waste',
] as const;

type WasteCategory = (typeof WASTE_CATEGORIES)[number];

const SAMPLE_IMAGE_PATHS = new Set([
  '/src/assets/images/waste_organic_compost_1795773156376.jpg',
  '/src/assets/images/waste_plastic_bottles_1795773156243.jpg',
  '/src/assets/images/waste_ewaste_electronics_1795773155937.jpg',
]);

const DEMO_KNOWLEDGE_BASE: Record<
  WasteCategory,
  {
    itemName: string;
    disposalInstructions: string;
    recyclingSuggestions: string;
    reasoning: string;
  }
> = {
  'Organic Waste': {
    itemName: 'Biodegradable Organic Matter',
    disposalInstructions:
      'Drain excess liquids and place into the green compostable bin. Remove any plastic stickers, rubber bands, or synthetic packaging before disposal.',
    recyclingSuggestions:
      'Convert into nutrient-rich garden compost or submit to municipal anaerobic digestion facilities for biogas and agricultural soil enrichment.',
    reasoning:
      'Selected via Rule-Based Demo Classifier using organic decomposition guidelines.',
  },
  'Plastic Waste': {
    itemName: 'Recyclable Polymer Packaging',
    disposalInstructions:
      'Empty and rinse containers to remove food residue. Flatten bottles to save bin volume, keep caps secured if locally accepted, and place in the blue dry-recycling bin.',
    recyclingSuggestions:
      'PET (#1) and HDPE (#2) polymers are shredded, washed, and pelletized into recycled textile fibers, outdoor furniture, and new food-grade packaging.',
    reasoning:
      'Selected via Rule-Based Demo Classifier using resin identification recycling rules.',
  },
  'Paper Waste': {
    itemName: 'Clean Paper & Corrugated Fiber',
    disposalInstructions:
      'Keep paper dry and free from grease or food stains. Flatten cardboard boxes and remove heavy packing tape or plastic mailing windows.',
    recyclingSuggestions:
      'Clean cellulose fibers can be pulped up to 5–7 times to produce recycled corrugated cartons, newsprint, notebooks, and molded egg trays.',
    reasoning:
      'Selected via Rule-Based Demo Classifier using cellulose fiber recovery guidelines.',
  },
  'Metal Waste': {
    itemName: 'Ferrous & Aluminum Scrap',
    disposalInstructions:
      'Rinse food tins and beverage cans thoroughly. Do not crush aerosol cans or place pressurized canisters inside household compactors.',
    recyclingSuggestions:
      'Aluminum and steel retain 100% of their material quality indefinitely; recycling aluminum saves up to 95% of the energy required for virgin ore smelting.',
    reasoning:
      'Selected via Rule-Based Demo Classifier using non-ferrous and ferrous scrap rules.',
  },
  'Glass Waste': {
    itemName: 'Post-Consumer Glass Containers',
    disposalInstructions:
      'Rinse jars and bottles, remove metal lids for separate recycling, and avoid mixing heat-resistant cookware, mirrors, or ceramic mugs into bottle glass bins.',
    recyclingSuggestions:
      'Sorted cullet is crushed and melted in furnaces to manufacture new bottles, fiberglass insulation, and reflective road-marking aggregates.',
    reasoning:
      'Selected via Rule-Based Demo Classifier using glass cullet separation standards.',
  },
  'Electronic Waste': {
    itemName: 'Discarded Electrical & Electronic Equipment',
    disposalInstructions:
      'Never place electronics or lithium batteries in household trash or curbside bins. Tape battery terminals and deliver to a certified e-waste collection point.',
    recyclingSuggestions:
      'Certified urban mining facilities safely neutralize hazardous lead/mercury components while recovering high-purity copper, gold, palladium, and rare-earth metals.',
    reasoning:
      'Selected via Rule-Based Demo Classifier using WEEE hazardous recovery protocols.',
  },
};

function sanitizeImageInput(imageData: string): {
  isValid: boolean;
  mimeType?: string;
  base64Payload?: string;
  storedValue?: string;
} {
  if (SAMPLE_IMAGE_PATHS.has(imageData)) {
    const absPath = path.resolve(process.cwd(), imageData.slice(1));
    const baseDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
    if (absPath.startsWith(baseDir + path.sep) && fs.existsSync(absPath)) {
      const buf = fs.readFileSync(absPath);
      return {
        isValid: true,
        mimeType: 'image/jpeg',
        base64Payload: buf.toString('base64'),
        storedValue: imageData,
      };
    }
  }

  const match = imageData.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { isValid: false };
  }

  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64Payload = match[2];
  // Cap around ~4MB base64 decoded
  if (base64Payload.length > 5_600_000) {
    return { isValid: false };
  }

  return {
    isValid: true,
    mimeType,
    base64Payload,
    storedValue: `data:${mimeType};base64,${base64Payload}`,
  };
}

function inferDemoCategoryFromHint(hint?: string): WasteCategory {
  if (hint && WASTE_CATEGORIES.includes(hint as WasteCategory)) {
    return hint as WasteCategory;
  }
  const normalized = (hint || '').toLowerCase();
  if (normalized.includes('organic') || normalized.includes('compost') || normalized.includes('food')) {
    return 'Organic Waste';
  }
  if (normalized.includes('plastic') || normalized.includes('bottle')) {
    return 'Plastic Waste';
  }
  if (normalized.includes('paper') || normalized.includes('cardboard')) {
    return 'Paper Waste';
  }
  if (normalized.includes('metal') || normalized.includes('can') || normalized.includes('aluminum')) {
    return 'Metal Waste';
  }
  if (normalized.includes('glass') || normalized.includes('jar')) {
    return 'Glass Waste';
  }
  if (normalized.includes('ewaste') || normalized.includes('electronic') || normalized.includes('circuit')) {
    return 'Electronic Waste';
  }
  return 'Plastic Waste';
}

router.post('/classify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const imageData = typeof req.body?.imageData === 'string' ? req.body.imageData.trim() : '';
  const mode = req.body?.mode === 'demo' ? 'demo' : 'ai';
  const fileNameHint = typeof req.body?.fileName === 'string' ? req.body.fileName : '';
  const demoCategory = typeof req.body?.demoCategory === 'string' ? req.body.demoCategory : '';
  const rawWeight = Number(req.body?.estimatedWeightKg);
  const estimatedWeightKg = Number.isFinite(rawWeight) && rawWeight > 0 && rawWeight <= 5000 ? rawWeight : 1.5;

  const parsed = sanitizeImageInput(imageData);
  if (!parsed.isValid || !parsed.mimeType || !parsed.base64Payload || !parsed.storedValue) {
    res.status(400).json({
      error: 'Please upload a valid JPEG, PNG, or WebP image under 4 MB.',
    });
    return;
  }

  if (mode === 'demo') {
    const category = inferDemoCategoryFromHint(demoCategory || fileNameHint || imageData);
    const template = DEMO_KNOWLEDGE_BASE[category];
    const insertResult = db
      .prepare(
        `INSERT INTO waste_classifications (
          user_id, image_data, item_name, category, confidence,
          disposal_instructions, recycling_suggestions, reasoning, classifier_mode, estimated_weight_kg
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'rule-based-demo', ?)`
      )
      .run(
        req.user!.id,
        parsed.storedValue,
        template.itemName,
        category,
        84,
        template.disposalInstructions,
        template.recyclingSuggestions,
        template.reasoning,
        estimatedWeightKg
      );

    const record = db
      .prepare(`SELECT * FROM waste_classifications WHERE id = ?`)
      .get(insertResult.lastInsertRowid);
    res.status(201).json({ classification: record });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error:
        'Gemini AI classification requires GEMINI_API_KEY in Settings > Secrets. You can configure the key or switch to the clearly labeled Rule-Based Demo Classifier.',
      code: 'GEMINI_KEY_UNCONFIGURED',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: parsed.mimeType,
              data: parsed.base64Payload,
            },
          },
          {
            text: `Classify the primary waste item shown in this image into strictly one of these six categories:
1. Organic Waste
2. Plastic Waste
3. Paper Waste
4. Metal Waste
5. Glass Waste
6. Electronic Waste

Provide the specific identified item name, confidence percentage (0-100), clear practical disposal instructions, actionable recycling suggestions, and brief visual reasoning.`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are an expert municipal waste sorting and material recovery specialist. Always choose the single most accurate category from the 6 allowed options.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            itemName: {
              type: Type.STRING,
              description: 'Short descriptive name of the waste item detected in the image.',
            },
            category: {
              type: Type.STRING,
              enum: [...WASTE_CATEGORIES],
              description: 'Exact waste category.',
            },
            confidence: {
              type: Type.INTEGER,
              description: 'Confidence score from 0 to 100.',
            },
            disposalInstructions: {
              type: Type.STRING,
              description: 'Step-by-step preparation and bin disposal instructions.',
            },
            recyclingSuggestions: {
              type: Type.STRING,
              description: 'Practical recycling and material recovery guidance.',
            },
            reasoning: {
              type: Type.STRING,
              description: 'Brief visual justification for the selected category.',
            },
          },
          required: [
            'itemName',
            'category',
            'confidence',
            'disposalInstructions',
            'recyclingSuggestions',
            'reasoning',
          ],
        },
      },
    });

    const rawText = (response.text || '').trim();
    const resultJson = JSON.parse(rawText) as {
      itemName: string;
      category: WasteCategory;
      confidence: number;
      disposalInstructions: string;
      recyclingSuggestions: string;
      reasoning: string;
    };

    const validCategory = WASTE_CATEGORIES.includes(resultJson.category)
      ? resultJson.category
      : 'Plastic Waste';
    const clampedConfidence = Math.min(100, Math.max(1, Math.round(Number(resultJson.confidence) || 85)));

    const insertResult = db
      .prepare(
        `INSERT INTO waste_classifications (
          user_id, image_data, item_name, category, confidence,
          disposal_instructions, recycling_suggestions, reasoning, classifier_mode, estimated_weight_kg
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'gemini-ai', ?)`
      )
      .run(
        req.user!.id,
        parsed.storedValue,
        String(resultJson.itemName || 'Classified Waste Item').slice(0, 120),
        validCategory,
        clampedConfidence,
        String(resultJson.disposalInstructions || ''),
        String(resultJson.recyclingSuggestions || ''),
        String(resultJson.reasoning || ''),
        estimatedWeightKg
      );

    const record = db
      .prepare(`SELECT * FROM waste_classifications WHERE id = ?`)
      .get(insertResult.lastInsertRowid);

    res.status(201).json({ classification: record });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Waste classification failed.';
    res.status(502).json({
      error: `AI classification error: ${message}`,
      code: 'GEMINI_UPSTREAM_ERROR',
    });
  }
});

router.get('/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT * FROM waste_classifications
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC, id DESC
       LIMIT 50`
    )
    .all(req.user!.id);
  res.json({ classifications: rows });
});

router.get('/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;

  const classTotals = db
    .prepare(
      `SELECT COUNT(*) AS count, COALESCE(SUM(estimated_weight_kg), 0) AS totalKg
       FROM waste_classifications WHERE user_id = ?`
    )
    .get(userId) as { count: number; totalKg: number };

  const requestStats = db
    .prepare(
      `SELECT
         COUNT(*) AS totalRequests,
         COALESCE(SUM(CASE WHEN status IN ('Pending', 'Scheduled', 'In Progress') THEN 1 ELSE 0 END), 0) AS pendingRequests,
         COALESCE(SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END), 0) AS completedRequests,
         COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN weight_kg ELSE 0 END), 0) AS requestedWeightKg
       FROM collection_requests
       WHERE user_id = ?`
    )
    .get(userId) as {
    totalRequests: number;
    pendingRequests: number;
    completedRequests: number;
    requestedWeightKg: number;
  };

  const categoryRows = db
    .prepare(
      `SELECT category, COUNT(*) AS count, COALESCE(SUM(estimated_weight_kg), 0) AS weightKg
       FROM waste_classifications
       WHERE user_id = ?
       GROUP BY category`
    )
    .all(userId) as Array<{ category: string; count: number; weightKg: number }>;

  const reqCategoryRows = db
    .prepare(
      `SELECT waste_category AS category, COUNT(*) AS count, COALESCE(SUM(weight_kg), 0) AS weightKg
       FROM collection_requests
       WHERE user_id = ? AND status != 'Cancelled'
       GROUP BY waste_category`
    )
    .all(userId) as Array<{ category: string; count: number; weightKg: number }>;

  const categoryMap = new Map<string, { category: string; count: number; weightKg: number }>();
  for (const cat of WASTE_CATEGORIES) {
    categoryMap.set(cat, { category: cat, count: 0, weightKg: 0 });
  }
  for (const row of categoryRows) {
    const cur = categoryMap.get(row.category);
    if (cur) {
      cur.count += row.count;
      cur.weightKg += row.weightKg;
    }
  }
  for (const row of reqCategoryRows) {
    const cur = categoryMap.get(row.category);
    if (cur) {
      cur.count += row.count;
      cur.weightKg += row.weightKg;
    }
  }

  const recentActivities = db
    .prepare(
      `SELECT id, waste_category, weight_kg, pickup_address, preferred_date, time_slot, status, assigned_collector, created_at
       FROM collection_requests
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC, id DESC
       LIMIT 8`
    )
    .all(userId);

  const recentClassifications = db
    .prepare(
      `SELECT id, item_name, category, confidence, classifier_mode, estimated_weight_kg, created_at
       FROM waste_classifications
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC, id DESC
       LIMIT 5`
    )
    .all(userId);

  res.json({
    summary: {
      totalWasteKg: Number((classTotals.totalKg + requestStats.requestedWeightKg).toFixed(1)),
      totalClassifications: classTotals.count,
      totalRequests: requestStats.totalRequests,
      pendingRequests: requestStats.pendingRequests,
      completedRequests: requestStats.completedRequests,
    },
    categoryStats: Array.from(categoryMap.values()),
    recentActivities,
    recentClassifications,
  });
});

export default router;
