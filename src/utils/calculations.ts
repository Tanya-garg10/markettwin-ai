import { DEMO_MARKET_ASSETS } from '../data/marketData';
import type {
  AssetImpact,
  CurrencyCode,
  DecisionReport,
  HealthScoreComponent,
  Holding,
  HoldingMetric,
  Portfolio,
  PortfolioHealthReport,
  PortfolioSummary,
  ReverseRiskAnalysis,
  ReverseRiskComboScenario,
  ReverseRiskSingleAssetTrigger,
  SectorAllocation,
  SimulationConfig,
  SimulationResult,
  StrategyPreset,
  StressLabBatchResult,
} from '../types/finance';

const CURRENCY_RATES: Record<CurrencyCode, { symbol: string; rate: number }> = {
  USD: { symbol: '$', rate: 1 },
  EUR: { symbol: '€', rate: 0.92 },
  GBP: { symbol: '£', rate: 0.79 },
};

export function safeNumber(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return value;
}

export function formatCurrency(
  amountUsd: number,
  currency: CurrencyCode = 'USD',
  compact = false
): string {
  const value = safeNumber(amountUsd) * CURRENCY_RATES[currency].rate;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: compact && Math.abs(value) >= 1_000_000 ? 'compact' : 'standard',
    minimumFractionDigits: Math.abs(value) >= 1000 && compact ? 0 : 2,
    maximumFractionDigits: Math.abs(value) >= 1000 && compact ? 1 : 2,
  }).format(value);
}

export function formatSignedCurrency(amountUsd: number, currency: CurrencyCode = 'USD'): string {
  const num = safeNumber(amountUsd);
  const formatted = formatCurrency(Math.abs(num), currency);
  if (num > 0.005) return `+${formatted}`;
  if (num < -0.005) return `-${formatted}`;
  return formatted;
}

export function formatPct(pct: number, signed = true): string {
  const num = safeNumber(pct);
  const abs = Math.abs(num).toFixed(2);
  if (!signed) return `${num.toFixed(2)}%`;
  if (num > 0.005) return `+${abs}%`;
  if (num < -0.005) return `-${abs}%`;
  return `0.00%`;
}

export function calculatePortfolioSummary(portfolio: Portfolio): PortfolioSummary {
  const holdings = portfolio.holdings.filter((h) => h.quantity > 0 && h.currentPrice >= 0);

  let totalCostBasis = 0;
  let totalValue = 0;

  const rawMetrics = holdings.map((h) => {
    const costBasis = safeNumber(h.quantity) * safeNumber(h.purchasePrice);
    const marketValue = safeNumber(h.quantity) * safeNumber(h.currentPrice);
    const unrealizedPnl = marketValue - costBasis;
    const unrealizedPnlPct = costBasis > 0 ? (unrealizedPnl / costBasis) * 100 : 0;
    totalCostBasis += costBasis;
    totalValue += marketValue;
    return {
      ...h,
      costBasis,
      marketValue,
      unrealizedPnl,
      unrealizedPnlPct,
      weightPct: 0,
      riskContributionPct: 0,
    };
  });

  // Compute beta-weighted risk contribution (weight * beta)
  const totalBetaWeighted = rawMetrics.reduce((acc, m) => {
    const w = totalValue > 0 ? m.marketValue / totalValue : 0;
    return acc + w * Math.max(0.05, safeNumber(m.beta, 1));
  }, 0);

  const holdingsWithMetrics: HoldingMetric[] = rawMetrics
    .map((m) => {
      const weightPct = totalValue > 0 ? (m.marketValue / totalValue) * 100 : 0;
      const weightDec = totalValue > 0 ? m.marketValue / totalValue : 0;
      const riskShare =
        totalBetaWeighted > 0
          ? ((weightDec * Math.max(0.05, safeNumber(m.beta, 1))) / totalBetaWeighted) * 100
          : 0;
      return {
        ...m,
        weightPct,
        riskContributionPct: Number(riskShare.toFixed(1)),
      };
    })
    .sort((a, b) => b.marketValue - a.marketValue);

  const sectorMap = new Map<string, number>();
  let weightedBeta = 0;
  let hhiIndex = 0;

  for (const h of holdingsWithMetrics) {
    const weightDecimal = totalValue > 0 ? h.marketValue / totalValue : 0;
    weightedBeta += weightDecimal * safeNumber(h.beta, 1);
    hhiIndex += Math.pow(h.weightPct, 2);
    sectorMap.set(h.sector, (sectorMap.get(h.sector) || 0) + h.marketValue);
  }

  const sectorAllocations: SectorAllocation[] = Array.from(sectorMap.entries())
    .map(([sector, value]) => ({
      sector,
      value,
      weightPct: totalValue > 0 ? (value / totalValue) * 100 : 0,
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const topHolding = holdingsWithMetrics[0];
  const roundedHhi = Math.round(hhiIndex);

  let concentrationLabel: PortfolioSummary['concentrationLabel'] = 'Well Diversified';
  if (roundedHhi >= 2800 || (topHolding?.weightPct ?? 0) >= 38 || holdingsWithMetrics.length <= 2) {
    concentrationLabel = 'High Concentration';
  } else if (roundedHhi >= 1800 || (topHolding?.weightPct ?? 0) >= 25 || holdingsWithMetrics.length <= 4) {
    concentrationLabel = 'Moderate Concentration';
  }

  const betaComponent = Math.min(55, Math.max(5, (weightedBeta / 2.0) * 55));
  const concentrationComponent = Math.min(45, Math.max(5, (roundedHhi / 5000) * 45));
  const riskScore = holdingsWithMetrics.length === 0 ? 0 : Math.round(betaComponent + concentrationComponent);

  let riskTier: PortfolioSummary['riskTier'] = 'Balanced';
  if (riskScore >= 72) riskTier = 'Aggressive';
  else if (riskScore >= 52) riskTier = 'Growth';
  else if (riskScore < 32) riskTier = 'Conservative';

  const totalPnl = totalValue - totalCostBasis;
  const totalPnlPct = totalCostBasis > 0 ? (totalPnl / totalCostBasis) * 100 : 0;

  return {
    totalCostBasis,
    totalValue,
    totalPnl,
    totalPnlPct,
    weightedBeta: Number(weightedBeta.toFixed(2)),
    hhiIndex: roundedHhi,
    concentrationLabel,
    riskScore,
    riskTier,
    topHoldingTicker: topHolding?.ticker ?? '—',
    topHoldingWeightPct: topHolding ? Number(topHolding.weightPct.toFixed(1)) : 0,
    holdingsWithMetrics,
    sectorAllocations,
  };
}

export function calculatePortfolioHealth(portfolio: Portfolio): PortfolioHealthReport {
  const summary = calculatePortfolioSummary(portfolio);
  const holdingsCount = summary.holdingsWithMetrics.length;
  const sectorCount = summary.sectorAllocations.length;
  const topSectorWeight = summary.sectorAllocations[0]?.weightPct ?? 100;

  if (holdingsCount === 0) {
    return {
      overallScore: 0,
      gradeLabel: 'High Concentration Risk',
      components: [
        {
          id: 'diversification',
          label: 'Diversification Breadth',
          score: 0,
          maxScore: 25,
          status: 'Needs Attention',
          explanation: 'No holdings present to evaluate asset or sector breadth.',
        },
        {
          id: 'concentration',
          label: 'Concentration Discipline',
          score: 0,
          maxScore: 25,
          status: 'Needs Attention',
          explanation: 'Add positions to compute HHI and single-stock limits.',
        },
        {
          id: 'allocation',
          label: 'Allocation & Beta Balance',
          score: 0,
          maxScore: 25,
          status: 'Needs Attention',
          explanation: 'No holdings present to measure portfolio beta posture.',
        },
        {
          id: 'resilience',
          label: 'Stress Scenario Resilience',
          score: 0,
          maxScore: 25,
          status: 'Needs Attention',
          explanation: 'Run holdings through a -20% stress scenario once assets are added.',
        },
      ],
      weaknesses: ['Portfolio currently has zero holdings.'],
      improvements: ['Add at least 4–6 holdings across multiple sectors or broad ETFs.'],
      disclaimer:
        'Structural health scores evaluate current diversification and hypothetical stress sensitivity only; they do not predict future returns.',
    };
  }

  // 1. Diversification Breadth (0-25): up to 15 pts for holdings count (max at 8), up to 10 pts for sector count (max at 5)
  const holdingsPts = Math.min(15, Math.round((holdingsCount / 8) * 15));
  const sectorPts = Math.min(10, Math.round((sectorCount / 5) * 10));
  const divScore = Math.min(25, holdingsPts + sectorPts);

  // 2. Concentration Discipline (0-25): penalize high HHI and high top-holding / top-sector weights
  const hhiPenalty = Math.max(0, ((summary.hhiIndex - 1200) / 3800) * 15);
  const topWeightPenalty = Math.max(0, ((summary.topHoldingWeightPct - 18) / 40) * 10);
  const concScore = Math.max(2, Math.min(25, Math.round(25 - hhiPenalty - topWeightPenalty)));

  // 3. Allocation & Beta Balance (0-25): ideal balanced beta ~ 0.85 - 1.15; penalize excessive beta > 1.35 or sector dominance > 60%
  const betaDistance = Math.max(0, Math.abs(summary.weightedBeta - 1.0) - 0.15);
  const betaPenalty = Math.min(15, betaDistance * 18);
  const sectorDomPenalty = Math.max(0, ((topSectorWeight - 45) / 55) * 10);
  const allocScore = Math.max(3, Math.min(25, Math.round(25 - betaPenalty - sectorDomPenalty)));

  // 4. Scenario Resilience (0-25): test portfolio under -20% beta-weighted market shock
  const stress20 = runWhatIfSimulation(portfolio, {
    id: 'health-stress-20',
    name: 'Health Check (-20% Shock)',
    presetKey: 'crash-20',
    marketShockPct: -20,
    techSectorShockPct: 0,
    useBetaSensitivity: true,
    tickerOverrides: {},
    hypotheticalTrades: [],
    createdAt: new Date().toISOString(),
  });
  const drawdownAbs = Math.abs(Math.min(0, stress20.netDeltaPct));
  // Drawdown of 10% -> ~22/25; 20% -> ~15/25; 30%+ -> ~6/25
  const resScore = Math.max(3, Math.min(25, Math.round(25 - Math.max(0, drawdownAbs - 6) * 0.78)));

  const statusFor = (s: number): HealthScoreComponent['status'] =>
    s >= 19 ? 'Strong' : s >= 12 ? 'Moderate' : 'Needs Attention';

  const components: HealthScoreComponent[] = [
    {
      id: 'diversification',
      label: 'Diversification Breadth',
      score: divScore,
      maxScore: 25,
      status: statusFor(divScore),
      explanation: `${holdingsCount} holdings spanning ${sectorCount} sector${sectorCount === 1 ? '' : 's'} (benchmark target: 8+ holdings across 4+ sectors).`,
    },
    {
      id: 'concentration',
      label: 'Concentration Discipline',
      score: concScore,
      maxScore: 25,
      status: statusFor(concScore),
      explanation: `HHI index is ${summary.hhiIndex}; largest single position (${summary.topHoldingTicker}) is ${summary.topHoldingWeightPct}% of value.`,
    },
    {
      id: 'allocation',
      label: 'Allocation & Beta Balance',
      score: allocScore,
      maxScore: 25,
      status: statusFor(allocScore),
      explanation: `Weighted beta is ${summary.weightedBeta} with ${topSectorWeight.toFixed(1)}% in ${summary.sectorAllocations[0]?.sector ?? 'primary sector'}.`,
    },
    {
      id: 'resilience',
      label: 'Stress Scenario Resilience',
      score: resScore,
      maxScore: 25,
      status: statusFor(resScore),
      explanation: `Under a hypothetical -20% beta-weighted market shock, simulated drawdown is -${drawdownAbs.toFixed(1)}%.`,
    },
  ];

  const overallScore = divScore + concScore + allocScore + resScore;

  let gradeLabel: PortfolioHealthReport['gradeLabel'] = 'Solid Foundation';
  if (overallScore >= 80) gradeLabel = 'Strong Structure';
  else if (overallScore >= 60) gradeLabel = 'Solid Foundation';
  else if (overallScore >= 42) gradeLabel = 'Elevated Fragility';
  else gradeLabel = 'High Concentration Risk';

  const weaknesses: string[] = [];
  const improvements: string[] = [];

  if (topSectorWeight >= 55) {
    weaknesses.push(
      `${summary.sectorAllocations[0]?.sector} represents ${topSectorWeight.toFixed(1)}% of total value, creating high sector correlation.`
    );
    improvements.push(
      'Introduce non-correlated sectors (e.g., Fixed Income BND, Broad Index SPY, or Financials JPM) in the What-If Simulator.'
    );
  }
  if (summary.topHoldingWeightPct >= 28) {
    weaknesses.push(
      `Single-stock exposure to ${summary.topHoldingTicker} (${summary.topHoldingWeightPct}%) exceeds a 25% concentration guardrail.`
    );
    improvements.push(
      `Test trimming ${summary.topHoldingTicker} or balancing toward an equal-weight allocation.`
    );
  }
  if (summary.weightedBeta >= 1.25) {
    weaknesses.push(
      `Portfolio weighted beta (${summary.weightedBeta}) amplifies broad market drawdowns by ${Math.round((summary.weightedBeta - 1) * 100)}%.`
    );
    improvements.push(
      'Evaluate adding low-beta ballast (Beta < 0.5) to test lowering -20% crash sensitivity.'
    );
  }
  if (holdingsCount < 5) {
    weaknesses.push(
      `Only ${holdingsCount} positions held; idiosyncratic earnings risk per ticker remains elevated.`
    );
    improvements.push('Expand core diversification via broad index ETFs or additional uncorrelated equities.');
  }

  if (weaknesses.length === 0) {
    weaknesses.push('No severe structural concentration alerts detected under current thresholds.');
  }
  if (improvements.length === 0) {
    improvements.push('Continue periodic stress testing in the AI Stress Test Lab to monitor beta drift.');
  }

  return {
    overallScore,
    gradeLabel,
    components,
    weaknesses,
    improvements,
    disclaimer:
      'Transparent structural score based on holdings count, HHI concentration, weighted beta, and a hypothetical -20% stress test. Does not predict future returns or guarantee capital safety.',
  };
}

export function runWhatIfSimulation(
  portfolio: Portfolio,
  config: SimulationConfig
): SimulationResult {
  const summary = calculatePortfolioSummary(portfolio);
  const beforeValue = summary.totalValue;

  const workingHoldings: Array<Holding & { status: 'existing' | 'added' | 'removed'; baseValue: number }> =
    portfolio.holdings.map((h) => ({
      ...h,
      status: 'existing',
      baseValue: safeNumber(h.quantity) * safeNumber(h.currentPrice),
    }));

  for (const trade of config.hypotheticalTrades) {
    const qty = Math.max(0, safeNumber(trade.quantity));
    const px = Math.max(0, safeNumber(trade.price));
    if (qty <= 0 || px <= 0) continue;

    if (trade.action === 'REMOVE') {
      const existing = workingHoldings.find((h) => h.ticker === trade.ticker && h.status !== 'removed');
      if (existing) {
        const nextQty = Math.max(0, existing.quantity - qty);
        existing.quantity = nextQty;
        if (nextQty === 0) {
          existing.status = 'removed';
        }
      }
    } else if (trade.action === 'ADD') {
      const refAsset = DEMO_MARKET_ASSETS.find((a) => a.ticker === trade.ticker);
      const existing = workingHoldings.find((h) => h.ticker === trade.ticker && h.status !== 'removed');
      if (existing) {
        existing.quantity += qty;
      } else {
        workingHoldings.push({
          id: `hyp-${trade.id}`,
          ticker: trade.ticker,
          name: refAsset?.name ?? trade.ticker,
          sector: refAsset?.sector ?? 'Custom Equity',
          quantity: qty,
          purchasePrice: px,
          currentPrice: px,
          beta: refAsset?.beta ?? 1.1,
          source: 'DEMO_DATA',
          status: 'added',
          baseValue: 0,
        });
      }
    }
  }

  const rawImpacts: Array<Omit<AssetImpact, 'lossContributionPct'>> = [];
  let afterValue = 0;

  for (const h of workingHoldings) {
    const preShockValue = safeNumber(h.quantity) * safeNumber(h.currentPrice);
    const betaFactor = config.useBetaSensitivity ? safeNumber(h.beta, 1) : 1;
    const baseMarketComponent = safeNumber(config.marketShockPct) * betaFactor;
    const sectorComponent =
      h.sector === 'Technology' ? safeNumber(config.techSectorShockPct) : 0;
    const overrideComponent = safeNumber(config.tickerOverrides[h.ticker], 0);

    const totalShockPct = Math.max(
      -95,
      Math.min(300, baseMarketComponent + sectorComponent + overrideComponent)
    );
    const simulatedAssetValue = Math.max(0, preShockValue * (1 + totalShockPct / 100));
    afterValue += simulatedAssetValue;

    const deltaValue = simulatedAssetValue - h.baseValue;
    const deltaPct = h.baseValue > 0 ? (deltaValue / h.baseValue) * 100 : totalShockPct;

    rawImpacts.push({
      ticker: h.ticker,
      name: h.name,
      sector: h.sector,
      beforeValue: Number(h.baseValue.toFixed(2)),
      afterValue: Number(simulatedAssetValue.toFixed(2)),
      deltaValue: Number(deltaValue.toFixed(2)),
      deltaPct: Number(deltaPct.toFixed(2)),
      appliedShockPct: Number(totalShockPct.toFixed(2)),
      status: h.status,
    });
  }

  const totalGrossLoss = rawImpacts.reduce(
    (sum, item) => sum + (item.deltaValue < 0 ? Math.abs(item.deltaValue) : 0),
    0
  );

  const assetImpacts: AssetImpact[] = rawImpacts
    .map((item) => ({
      ...item,
      lossContributionPct:
        item.deltaValue < 0 && totalGrossLoss > 0
          ? Number(((Math.abs(item.deltaValue) / totalGrossLoss) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => Math.abs(b.deltaValue) - Math.abs(a.deltaValue));

  const netDelta = afterValue - beforeValue;
  const netDeltaPct = beforeValue > 0 ? (netDelta / beforeValue) * 100 : 0;

  const months = ['Now', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6'];
  const projectionCurve = months.map((month, idx) => {
    const progress = idx / (months.length - 1);
    const eased = 1 - Math.pow(1 - progress, 1.6);
    const baseline = beforeValue * (1 + 0.04 * progress);
    const simulated = beforeValue + (afterValue - beforeValue) * eased;
    return {
      month,
      baseline: Number(baseline.toFixed(2)),
      simulated: Number(simulated.toFixed(2)),
    };
  });

  return {
    config,
    portfolioId: portfolio.id,
    portfolioName: portfolio.name,
    beforeValue: Number(beforeValue.toFixed(2)),
    afterValue: Number(afterValue.toFixed(2)),
    netDelta: Number(netDelta.toFixed(2)),
    netDeltaPct: Number(netDeltaPct.toFixed(2)),
    assetImpacts,
    projectionCurve,
    isHypothetical: true,
    timestamp: new Date().toISOString(),
  };
}

export function runStressTestBatch(
  portfolio: Portfolio,
  configs: SimulationConfig[]
): StressLabBatchResult {
  const summary = calculatePortfolioSummary(portfolio);
  const scenarios = configs.map((cfg) => runWhatIfSimulation(portfolio, cfg));

  const sortedByValue = [...scenarios].sort((a, b) => a.afterValue - b.afterValue);
  const worstCase = sortedByValue[0] ?? null;
  const bestCase = sortedByValue[sortedByValue.length - 1] ?? null;

  const topLossContributors = worstCase
    ? worstCase.assetImpacts
        .filter((imp) => imp.deltaValue < 0)
        .sort((a, b) => a.deltaValue - b.deltaValue)
        .map((imp) => ({
          ticker: imp.ticker,
          name: imp.name,
          worstDeltaUsd: imp.deltaValue,
          shareOfWorstLossPct: imp.lossContributionPct,
        }))
    : [];

  return {
    portfolioName: portfolio.name,
    baselineValue: summary.totalValue,
    scenarios,
    worstCase,
    bestCase,
    topLossContributors,
    assumptions: [
      'Scenarios apply deterministic price shocks using each holding’s reference price and beta coefficient.',
      'Beta-weighted scenarios assume linear sensitivity to broad market movements and static intra-sector correlations.',
      'Hypothetical outcomes exclude taxes, dividends, slippage, and margin mechanics, and are not market forecasts.',
    ],
  };
}

export function calculateReverseRisk(
  portfolio: Portfolio,
  targetMaxLossPctInput: number
): ReverseRiskAnalysis {
  const summary = calculatePortfolioSummary(portfolio);
  const baselineValue = summary.totalValue;
  const targetMaxLossPct = Math.min(90, Math.max(1, safeNumber(targetMaxLossPctInput, 15)));
  const targetMaxLossUsd = Number(((baselineValue * targetMaxLossPct) / 100).toFixed(2));

  const effectiveBeta = Math.max(0.1, summary.weightedBeta || 1);
  const impliedBroadMarketDropPct = Number(
    Math.max(-95, -(targetMaxLossPct / effectiveBeta)).toFixed(1)
  );

  const singleAssetTriggers: ReverseRiskSingleAssetTrigger[] = summary.holdingsWithMetrics.map(
    (h) => {
      const requiredDrop = h.marketValue > 0 ? (targetMaxLossUsd / h.marketValue) * 100 : 100;
      const clampedDrop = Number(Math.min(100, requiredDrop).toFixed(1));
      return {
        ticker: h.ticker,
        name: h.name,
        weightPct: Number(h.weightPct.toFixed(1)),
        requiredAssetDropPct: -clampedDrop,
        feasibleSingleStockMove: requiredDrop <= 95,
        resultingPortfolioValue: Number(Math.max(0, baselineValue - targetMaxLossUsd).toFixed(2)),
      };
    }
  );

  const techSharePct =
    summary.sectorAllocations.find((s) => s.sector === 'Technology')?.weightPct ?? 0;

  // Compute concrete multi-factor paths reaching near the target loss
  const comboCandidates: Array<{ label: string; market: number; tech: number; desc: string }> = [
    {
      label: 'Broad Beta-Weighted Market Pullback',
      market: impliedBroadMarketDropPct,
      tech: 0,
      desc: `Uniform ${impliedBroadMarketDropPct}% broad index drop scaled by asset betas (Portfolio Beta ${effectiveBeta}).`,
    },
    {
      label: 'Tech Compression + Mild Macro Softness',
      market: Number((impliedBroadMarketDropPct * 0.45).toFixed(1)),
      tech:
        techSharePct > 10
          ? Number(
              Math.max(
                -90,
                -((targetMaxLossPct - Math.abs(impliedBroadMarketDropPct * 0.45) * effectiveBeta) /
                  (techSharePct / 100))
              ).toFixed(1)
            )
          : -15,
      desc: 'Moderate broad market dip paired with targeted Technology valuation compression.',
    },
    {
      label: 'High-Beta Growth De-Rating',
      market: -10,
      tech: techSharePct > 15 ? -20 : -10,
      desc: 'Reference stress combination: -10% market pullback alongside -20% Technology sector reset.',
    },
  ];

  const combinationPaths: ReverseRiskComboScenario[] = comboCandidates.map((c) => {
    const sim = runWhatIfSimulation(portfolio, {
      id: `rev-${c.label}`,
      name: c.label,
      presetKey: 'custom',
      marketShockPct: c.market,
      techSectorShockPct: c.tech,
      useBetaSensitivity: true,
      tickerOverrides: {},
      hypotheticalTrades: [],
      createdAt: new Date().toISOString(),
    });
    return {
      label: c.label,
      marketShockPct: c.market,
      techShockPct: c.tech,
      estimatedLossUsd: Number(Math.abs(Math.min(0, sim.netDelta)).toFixed(2)),
      estimatedLossPct: Number(Math.abs(Math.min(0, sim.netDeltaPct)).toFixed(1)),
      description: c.desc,
    };
  });

  return {
    targetMaxLossUsd,
    targetMaxLossPct,
    baselineValue,
    impliedBroadMarketDropPct,
    singleAssetTriggers,
    combinationPaths,
    disclaimer:
      'Reverse risk calculations mathematically solve for hypothetical shock thresholds that equal your selected loss limit. They are analytical sensitivity bounds, not predictions of future price moves.',
  };
}

export function buildDecisionReportFromSimulation(
  portfolio: Portfolio,
  simulation: SimulationResult,
  aiExecutiveSummary?: string
): DecisionReport {
  const summary = calculatePortfolioSummary(portfolio);
  const health = calculatePortfolioHealth(portfolio);

  const observations: string[] = [
    `Portfolio ${portfolio.name} carries a Structural Health Score of ${health.overallScore}/100 (${health.gradeLabel}) with weighted beta ${summary.weightedBeta} and HHI ${summary.hhiIndex}.`,
  ];

  const topDriver = simulation.assetImpacts[0];
  if (topDriver) {
    observations.push(
      `Primary scenario impact driver is ${topDriver.ticker} (${formatSignedCurrency(topDriver.deltaValue)} / ${formatPct(topDriver.appliedShockPct)} applied shock).`
    );
  }
  if (simulation.netDelta < 0) {
    observations.push(
      `Simulated drawdown reaches ${formatSignedCurrency(simulation.netDelta)} (${formatPct(simulation.netDeltaPct)}), reducing portfolio value to ${formatCurrency(simulation.afterValue)}.`
    );
  } else {
    observations.push(
      `Simulated upside gain is ${formatSignedCurrency(simulation.netDelta)} (${formatPct(simulation.netDeltaPct)}), lifting portfolio value to ${formatCurrency(simulation.afterValue)}.`
    );
  }

  return {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    title: `${simulation.config.name} — Decision Report`,
    portfolioId: portfolio.id,
    portfolioName: portfolio.name,
    isDemoData: portfolio.isDemo,
    scenarioName: simulation.config.name,
    beforeValue: simulation.beforeValue,
    afterValue: simulation.afterValue,
    netDelta: simulation.netDelta,
    netDeltaPct: simulation.netDeltaPct,
    marketShockPct: simulation.config.marketShockPct,
    techSectorShockPct: simulation.config.techSectorShockPct,
    useBetaSensitivity: simulation.config.useBetaSensitivity,
    assetImpacts: simulation.assetImpacts,
    healthScore: health.overallScore,
    weightedBeta: summary.weightedBeta,
    hhiIndex: summary.hhiIndex,
    riskObservations: observations,
    assumptions: [
      simulation.config.useBetaSensitivity
        ? 'Broad market shock was scaled by each holding’s reference beta coefficient.'
        : 'Uniform percentage shock was applied directly without beta scaling.',
      portfolio.isDemo
        ? 'Asset prices reflect illustrative DEMO DATA reference values rather than live exchange feeds.'
        : 'Asset valuations use user-supplied quantities/cost basis and current reference prices.',
      'Hypothetical simulation results are educational stress estimates and do not guarantee future performance.',
    ],
    aiExecutiveSummary,
    createdAt: new Date().toISOString(),
  };
}

export function evaluateStrategyUnderShock(
  strategy: StrategyPreset,
  capitalUsd: number,
  marketShockPct: number,
  useBeta = true
): {
  weightedBeta: number;
  projectedValue: number;
  deltaUsd: number;
  deltaPct: number;
  riskScore: number;
} {
  let weightedBeta = 0;
  let projectedValue = 0;
  let hhi = 0;

  for (const item of strategy.allocations) {
    const weightDec = item.weightPct / 100;
    weightedBeta += weightDec * item.beta;
    hhi += Math.pow(item.weightPct, 2);
    const shock = Math.max(-95, marketShockPct * (useBeta ? item.beta : 1));
    projectedValue += capitalUsd * weightDec * (1 + shock / 100);
  }

  const deltaUsd = projectedValue - capitalUsd;
  const deltaPct = capitalUsd > 0 ? (deltaUsd / capitalUsd) * 100 : 0;
  const riskScore = Math.min(
    100,
    Math.round((weightedBeta / 2.0) * 55 + (hhi / 5000) * 45)
  );

  return {
    weightedBeta: Number(weightedBeta.toFixed(2)),
    projectedValue: Number(projectedValue.toFixed(2)),
    deltaUsd: Number(deltaUsd.toFixed(2)),
    deltaPct: Number(deltaPct.toFixed(2)),
    riskScore,
  };
}

export function buildPortfolioHistorySeries(portfolio: Portfolio): Array<{
  day: string;
  portfolioValue: number;
  costBasis: number;
}> {
  const summary = calculatePortfolioSummary(portfolio);
  const holdings = summary.holdingsWithMetrics;
  if (holdings.length === 0) return [];

  const assetMap = new Map(DEMO_MARKET_ASSETS.map((a) => [a.ticker, a]));
  const daysCount = 30;
  const series: Array<{ day: string; portfolioValue: number; costBasis: number }> = [];

  for (let i = 0; i < daysCount; i++) {
    let dayTotal = 0;
    let label = `D${i + 1}`;
    for (const h of holdings) {
      const asset = assetMap.get(h.ticker);
      if (asset && asset.history30d[i]) {
        label = asset.history30d[i].date;
        const ratio = asset.price > 0 ? asset.history30d[i].price / asset.price : 1;
        dayTotal += h.marketValue * ratio;
      } else {
        const syntheticWave = 1 + Math.sin(i * 0.4) * 0.015 * h.beta;
        dayTotal += i === daysCount - 1 ? h.marketValue : h.marketValue * syntheticWave;
      }
    }
    series.push({
      day: label,
      portfolioValue: Number(dayTotal.toFixed(2)),
      costBasis: Number(summary.totalCostBasis.toFixed(2)),
    });
  }

  return series;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPortfolioAndSimulationCsv(
  portfolio: Portfolio,
  summary: PortfolioSummary,
  latestSimulation?: SimulationResult | null
): string {
  const lines: string[] = [];
  lines.push('MARKETTWIN AI - PORTFOLIO & SIMULATION REPORT');
  lines.push(`Portfolio Name,${escapeCsvCell(portfolio.name)}`);
  lines.push(`Data Classification,${portfolio.isDemo ? 'DEMO DATA (Illustrative)' : 'USER PORTFOLIO'}`);
  lines.push(`Generated At,${new Date().toISOString()}`);
  lines.push(`Total Value (USD),${summary.totalValue.toFixed(2)}`);
  lines.push(`Total Cost Basis (USD),${summary.totalCostBasis.toFixed(2)}`);
  lines.push(`Unrealized P&L (USD),${summary.totalPnl.toFixed(2)}`);
  lines.push(`Weighted Beta,${summary.weightedBeta.toFixed(2)}`);
  lines.push(`Risk Score (0-100),${summary.riskScore}`);
  lines.push('');
  lines.push('HOLDINGS BREAKDOWN');
  lines.push('Ticker,Name,Sector,Quantity,Purchase Price,Current Price,Cost Basis,Market Value,Unrealized P&L,Weight %');

  for (const h of summary.holdingsWithMetrics) {
    lines.push(
      [
        h.ticker,
        h.name,
        h.sector,
        h.quantity,
        h.purchasePrice.toFixed(2),
        h.currentPrice.toFixed(2),
        h.costBasis.toFixed(2),
        h.marketValue.toFixed(2),
        h.unrealizedPnl.toFixed(2),
        h.weightPct.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  if (latestSimulation) {
    lines.push('');
    lines.push('LATEST HYPOTHETICAL WHAT-IF SIMULATION (NOT A GUARANTEE)');
    lines.push(`Scenario Name,${escapeCsvCell(latestSimulation.config.name)}`);
    lines.push(`Before Value (USD),${latestSimulation.beforeValue.toFixed(2)}`);
    lines.push(`Simulated After Value (USD),${latestSimulation.afterValue.toFixed(2)}`);
    lines.push(`Simulated Net Change (USD),${latestSimulation.netDelta.toFixed(2)}`);
    lines.push(`Simulated Net Change %,${latestSimulation.netDeltaPct.toFixed(2)}%`);
    lines.push('');
    lines.push('Ticker,Sector,Before Value,Simulated After Value,Delta USD,Applied Shock %');
    for (const imp of latestSimulation.assetImpacts) {
      lines.push(
        [
          imp.ticker,
          imp.sector,
          imp.beforeValue.toFixed(2),
          imp.afterValue.toFixed(2),
          imp.deltaValue.toFixed(2),
          `${imp.appliedShockPct.toFixed(2)}%`,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return lines.join('\n');
}

export function exportDecisionReportCsv(report: DecisionReport): string {
  const lines: string[] = [];
  lines.push('MARKETTWIN AI - DECISION REPORT');
  lines.push(`Report Title,${escapeCsvCell(report.title)}`);
  lines.push(`Portfolio,${escapeCsvCell(report.portfolioName)}`);
  lines.push(`Classification,${report.isDemoData ? 'DEMO DATA (Illustrative)' : 'USER PORTFOLIO'}`);
  lines.push(`Created At,${report.createdAt}`);
  lines.push(`Scenario,${escapeCsvCell(report.scenarioName)}`);
  lines.push(`Original Value (USD),${report.beforeValue.toFixed(2)}`);
  lines.push(`Simulated Final Value (USD),${report.afterValue.toFixed(2)}`);
  lines.push(`Hypothetical P&L (USD),${report.netDelta.toFixed(2)}`);
  lines.push(`Hypothetical P&L %,${report.netDeltaPct.toFixed(2)}%`);
  lines.push(`Portfolio Health Score,${report.healthScore}/100`);
  lines.push(`Weighted Beta,${report.weightedBeta}`);
  lines.push(`HHI Index,${report.hhiIndex}`);
  lines.push('');
  lines.push('ASSET-LEVEL IMPACT');
  lines.push('Ticker,Name,Sector,Before Value,After Value,Delta USD,Applied Shock %,Loss Contribution %');
  for (const imp of report.assetImpacts) {
    lines.push(
      [
        imp.ticker,
        imp.name,
        imp.sector,
        imp.beforeValue.toFixed(2),
        imp.afterValue.toFixed(2),
        imp.deltaValue.toFixed(2),
        `${imp.appliedShockPct.toFixed(2)}%`,
        `${imp.lossContributionPct.toFixed(1)}%`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  lines.push('');
  lines.push('RISK OBSERVATIONS & ASSUMPTIONS');
  for (const obs of report.riskObservations) {
    lines.push(`Observation,${escapeCsvCell(obs)}`);
  }
  for (const asm of report.assumptions) {
    lines.push(`Assumption,${escapeCsvCell(asm)}`);
  }
  return lines.join('\n');
}
