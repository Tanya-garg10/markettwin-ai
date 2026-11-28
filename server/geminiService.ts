import { GoogleGenAI, Type } from '@google/genai';
import type {
  AIAnalysisResponse,
  PortfolioHealthReport,
  PortfolioSummary,
  SimulationResult,
} from '../src/types/finance.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to generate AI portfolio intelligence.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildGroundedContext(params: {
  portfolioName: string;
  isDemoData: boolean;
  summary: PortfolioSummary;
  health?: PortfolioHealthReport | null;
  simulation?: SimulationResult | null;
  savedSimulations?: Array<{
    name: string;
    afterValue: number;
    netDelta: number;
    netDeltaPct: number;
    marketShockPct: number;
    techSectorShockPct: number;
  }>;
}) {
  const holdings = params.summary.holdingsWithMetrics ?? [];
  const n = Math.max(1, holdings.length);
  const totalValue = Number(params.summary.totalValue ?? 0);
  const totalCostBasis = Number(params.summary.totalCostBasis ?? 0);
  const totalPnl = Number(params.summary.totalPnl ?? 0);
  const totalPnlPct = Number(params.summary.totalPnlPct ?? 0);
  const weightedBeta = Number(params.summary.weightedBeta ?? 1);
  const hhiIndex = Number(params.summary.hhiIndex ?? 0);

  const equalWeightPct = Number((100 / n).toFixed(2));
  const equalWeightBeta = Number(
    (holdings.reduce((acc, h) => acc + Number(h.beta ?? 1), 0) / n).toFixed(2)
  );
  const equalWeightHhi = Math.round(n * Math.pow(100 / n, 2));

  return {
    portfolioName: params.portfolioName,
    dataClassification: params.isDemoData
      ? 'DEMO_DATA (illustrative sample)'
      : 'USER_ENTERED_PORTFOLIO',
    totals: {
      totalValueUsd: Number(totalValue.toFixed(2)),
      totalCostBasisUsd: Number(totalCostBasis.toFixed(2)),
      unrealizedPnlUsd: Number(totalPnl.toFixed(2)),
      unrealizedPnlPct: Number(totalPnlPct.toFixed(2)),
      weightedBeta,
      hhiConcentrationIndex: hhiIndex,
      concentrationLabel: params.summary.concentrationLabel ?? 'Moderate Concentration',
      compositeRiskScore: Number(params.summary.riskScore ?? 50),
      riskTier: params.summary.riskTier ?? 'Balanced',
    },
    healthScore: params.health
      ? {
          overallScore: params.health.overallScore,
          gradeLabel: params.health.gradeLabel,
          components: params.health.components.map((c) => ({
            label: c.label,
            score: `${c.score}/${c.maxScore}`,
            status: c.status,
          })),
        }
      : null,
    equalWeightBenchmark: {
      weightPerHoldingPct: equalWeightPct,
      equalWeightBeta,
      equalWeightHhi,
      betaDifferenceVsCurrent: Number((equalWeightBeta - weightedBeta).toFixed(2)),
      hhiDifferenceVsCurrent: equalWeightHhi - hhiIndex,
    },
    holdings: holdings.map((h) => {
      const mv = Number(h.marketValue ?? 0);
      return {
        ticker: h.ticker,
        name: h.name,
        sector: h.sector,
        quantity: Number(h.quantity ?? 0),
        currentPriceUsd: Number(h.currentPrice ?? 0),
        marketValueUsd: Number(mv.toFixed(2)),
        weightPct: Number(Number(h.weightPct ?? 0).toFixed(2)),
        beta: Number(h.beta ?? 1),
        riskContributionPct: Number(h.riskContributionPct ?? 0),
        unrealizedPnlPct: Number(Number(h.unrealizedPnlPct ?? 0).toFixed(2)),
        ifDown25PctDollarImpactUsd: Number((-mv * 0.25).toFixed(2)),
        ifDown25PctPortfolioImpactPct:
          totalValue > 0
            ? Number((((-mv * 0.25) / totalValue) * 100).toFixed(2))
            : 0,
      };
    }),
    sectorAllocations: (params.summary.sectorAllocations ?? []).map((s) => ({
      sector: s.sector,
      weightPct: Number(Number(s.weightPct ?? 0).toFixed(2)),
    })),
    activeSimulation: params.simulation
      ? {
          scenarioName: params.simulation.config.name,
          isHypothetical: true,
          marketShockPct: params.simulation.config.marketShockPct,
          techSectorShockPct: params.simulation.config.techSectorShockPct,
          useBetaSensitivity: params.simulation.config.useBetaSensitivity,
          beforeValueUsd: params.simulation.beforeValue,
          afterValueUsd: params.simulation.afterValue,
          netDeltaUsd: params.simulation.netDelta,
          netDeltaPct: params.simulation.netDeltaPct,
          topImpacts: params.simulation.assetImpacts.slice(0, 6).map((imp) => ({
            ticker: imp.ticker,
            appliedShockPct: imp.appliedShockPct,
            deltaUsd: imp.deltaValue,
            lossContributionPct: imp.lossContributionPct,
          })),
        }
      : null,
    savedSimulations: params.savedSimulations ?? [],
  };
}

function isTransientHighDemandError(error: unknown): boolean {
  const err = error as { status?: number; statusCode?: number; message?: string };
  const code = err?.statusCode ?? err?.status;
  const msg = String(err?.message ?? '');
  return (
    code === 503 ||
    msg.includes('"code":503') ||
    msg.includes('UNAVAILABLE') ||
    msg.toLowerCase().includes('high demand')
  );
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithTransientRetry<T>(params: {
  ai: GoogleGenAI;
  contents: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}): Promise<{ parsed: T; modelUsed: string }> {
  const candidateModels = [
    { model: 'gemini-4-hydrogen', delayMs: 0 },
    { model: 'gemini-4-hydrogen', delayMs: 700 },
    { model: 'gemini-3.1-flash-lite', delayMs: 400 },
  ];

  let lastError: unknown;

  for (const attempt of candidateModels) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const response = await params.ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response payload.');
      }

      return {
        parsed: JSON.parse(rawText) as T,
        modelUsed: attempt.model,
      };
    } catch (error) {
      lastError = error;
      if (!isTransientHighDemandError(error)) {
        throw error;
      }
    }
  }

  throw lastError;
}

export async function generatePortfolioIntelligence(params: {
  portfolioName: string;
  isDemoData: boolean;
  summary: PortfolioSummary;
  health?: PortfolioHealthReport | null;
  simulation?: SimulationResult | null;
  question?: string;
}): Promise<AIAnalysisResponse> {
  const ai = getGeminiClient();
  const suppliedContext = buildGroundedContext(params);

  const systemInstruction = [
    'You are the MarketTwin AI Financial Intelligence analyst.',
    'STRICT RULES:',
    '1. Ground every single number, ticker, weight, beta, and simulation figure strictly in the JSON context supplied by the caller.',
    '2. NEVER invent live market prices, historical stock statistics, past crisis dates/returns, or external financial numbers not provided in the context.',
    '3. Clearly identify modeling assumptions (such as beta-weighted shocks or static correlations) and state that all simulations are hypothetical educational estimates, not guaranteed predictions or personalized financial advice.',
    '4. Use clear, concise, plain-English prose accessible to both active investors and hackathon evaluators.',
  ].join('\n');

  const promptText = `Analyze the following MarketTwin AI portfolio digital twin context and return a structured JSON assessment.${
    params.question
      ? `\nSpecifically answer the user's question in directAnswer: "${params.question.trim()}"`
      : ''
  }\n\nSUPPLIED_PORTFOLIO_CONTEXT:\n${JSON.stringify(suppliedContext, null, 2)}`;

  const { parsed, modelUsed } = await generateWithTransientRetry<
    Omit<AIAnalysisResponse, 'generatedAt' | 'model'>
  >({
    ai,
    contents: promptText,
    systemInstruction,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        executiveSummary: { type: Type.STRING },
        riskObservations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        portfolioAnalysis: { type: Type.STRING },
        scenarioInterpretation: { type: Type.STRING },
        alternativeStrategies: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              rationale: { type: Type.STRING },
              tradeOff: { type: Type.STRING },
            },
            required: ['name', 'rationale', 'tradeOff'],
          },
        },
        importantLimitations: { type: Type.STRING },
        directAnswer: { type: Type.STRING },
      },
      required: [
        'executiveSummary',
        'riskObservations',
        'portfolioAnalysis',
        'scenarioInterpretation',
        'alternativeStrategies',
        'importantLimitations',
        'directAnswer',
      ],
    },
  });

  return {
    ...parsed,
    generatedAt: new Date().toISOString(),
    model: modelUsed,
  };
}

export async function answerPortfolioQuestion(params: {
  portfolioName: string;
  isDemoData: boolean;
  summary: PortfolioSummary;
  health?: PortfolioHealthReport | null;
  simulation?: SimulationResult | null;
  savedSimulations?: Array<{
    name: string;
    afterValue: number;
    netDelta: number;
    netDeltaPct: number;
    marketShockPct: number;
    techSectorShockPct: number;
  }>;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
}): Promise<{
  answer: string;
  assumptionsUsed: string[];
  dataPointsReferenced: string[];
  disclaimer: string;
  model: string;
  timestamp: string;
}> {
  const ai = getGeminiClient();
  const context = buildGroundedContext(params);

  const systemInstruction = [
    'You are "Ask Your Portfolio AI" inside MarketTwin AI.',
    'Answer the user question accurately using ONLY the SUPPLIED_PORTFOLIO_CONTEXT JSON.',
    'RULES:',
    '1. Perform exact arithmetic from the supplied holdings (e.g., if a user asks what happens if a holding falls X%, compute marketValueUsd * (X/100) and remaining portfolio value; if comparing equal-weight, cite equalWeightBenchmark).',
    '2. NEVER invent stock prices, historical returns, or external facts not present in SUPPLIED_PORTFOLIO_CONTEXT.',
    '3. State assumptions explicitly in assumptionsUsed and cite exact figures in dataPointsReferenced.',
    '4. Always frame outputs as hypothetical mathematical analysis, never personalized investment advice or guaranteed predictions.',
  ].join('\n');

  const recentTurns = (params.history ?? [])
    .slice(-6)
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const promptText = `SUPPLIED_PORTFOLIO_CONTEXT:\n${JSON.stringify(context, null, 2)}\n\n${
    recentTurns ? `RECENT_CONVERSATION:\n${recentTurns}\n\n` : ''
  }USER_QUESTION: ${params.question.trim()}`;

  const { parsed, modelUsed } = await generateWithTransientRetry<{
    answer: string;
    assumptionsUsed: string[];
    dataPointsReferenced: string[];
    disclaimer: string;
  }>({
    ai,
    contents: promptText,
    systemInstruction,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        answer: {
          type: Type.STRING,
          description: 'Clear, direct, mathematically grounded answer to the user question.',
        },
        assumptionsUsed: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '2-3 explicit assumptions (e.g., static other holdings, beta linearity, demo reference prices).',
        },
        dataPointsReferenced: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '2-4 exact supplied metrics referenced in the answer.',
        },
        disclaimer: {
          type: Type.STRING,
          description: 'Brief educational non-prediction disclaimer.',
        },
      },
      required: ['answer', 'assumptionsUsed', 'dataPointsReferenced', 'disclaimer'],
    },
  });

  return {
    ...parsed,
    model: modelUsed,
    timestamp: new Date().toISOString(),
  };
}
