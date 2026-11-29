export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'portfolio'
  | 'simulator'
  | 'stress-lab'
  | 'reverse-risk'
  | 'intelligence'
  | 'strategies'
  | 'explorer'
  | 'gateway'
  | 'analytics'
  | 'settings';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export type DataSourceType = 'DEMO_DATA' | 'TRUE_MARKETS_LIVE';

export interface MarketAsset {
  ticker: string;
  name: string;
  sector: string;
  assetClass: 'Equity' | 'ETF' | 'Digital Asset';
  price: number;
  change24hPct: number;
  beta: number;
  marketCapLabel: string;
  peRatio: number | null;
  dividendYieldPct: number;
  description: string;
  priceTimestamp: string;
  source: DataSourceType;
  history30d: { date: string; price: number }[];
}

export interface Holding {
  id: string;
  ticker: string;
  name: string;
  sector: string;
  quantity: number;
  purchasePrice: number;
  currentPrice: number;
  beta: number;
  source: DataSourceType;
}

export interface Portfolio {
  id: string;
  name: string;
  description: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  holdings: Holding[];
}

export interface HoldingMetric extends Holding {
  costBasis: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  weightPct: number;
  riskContributionPct: number;
}

export interface SectorAllocation {
  sector: string;
  value: number;
  weightPct: number;
}

export interface PortfolioSummary {
  totalCostBasis: number;
  totalValue: number;
  totalPnl: number;
  totalPnlPct: number;
  weightedBeta: number;
  hhiIndex: number;
  concentrationLabel: 'Well Diversified' | 'Moderate Concentration' | 'High Concentration';
  riskScore: number; // 0 to 100
  riskTier: 'Conservative' | 'Balanced' | 'Growth' | 'Aggressive';
  topHoldingTicker: string;
  topHoldingWeightPct: number;
  holdingsWithMetrics: HoldingMetric[];
  sectorAllocations: SectorAllocation[];
}

export interface HealthScoreComponent {
  id: 'diversification' | 'concentration' | 'allocation' | 'resilience';
  label: string;
  score: number;
  maxScore: number;
  status: 'Strong' | 'Moderate' | 'Needs Attention';
  explanation: string;
}

export interface PortfolioHealthReport {
  overallScore: number; // 0 to 100
  gradeLabel: 'Strong Structure' | 'Solid Foundation' | 'Elevated Fragility' | 'High Concentration Risk';
  components: HealthScoreComponent[];
  weaknesses: string[];
  improvements: string[];
  disclaimer: string;
}

export interface HypotheticalTrade {
  id: string;
  action: 'ADD' | 'REMOVE';
  ticker: string;
  quantity: number;
  price: number;
}

export interface SimulationConfig {
  id: string;
  name: string;
  presetKey: string;
  marketShockPct: number;
  techSectorShockPct: number;
  useBetaSensitivity: boolean;
  tickerOverrides: Record<string, number>;
  hypotheticalTrades: HypotheticalTrade[];
  createdAt: string;
}

export interface AssetImpact {
  ticker: string;
  name: string;
  sector: string;
  beforeValue: number;
  afterValue: number;
  deltaValue: number;
  deltaPct: number;
  appliedShockPct: number;
  lossContributionPct: number;
  status: 'existing' | 'added' | 'removed';
}

export interface SimulationResult {
  config: SimulationConfig;
  portfolioId: string;
  portfolioName: string;
  beforeValue: number;
  afterValue: number;
  netDelta: number;
  netDeltaPct: number;
  assetImpacts: AssetImpact[];
  projectionCurve: {
    month: string;
    baseline: number;
    simulated: number;
  }[];
  isHypothetical: true;
  timestamp: string;
}

export interface StressLabBatchResult {
  portfolioName: string;
  baselineValue: number;
  scenarios: SimulationResult[];
  worstCase: SimulationResult | null;
  bestCase: SimulationResult | null;
  topLossContributors: Array<{
    ticker: string;
    name: string;
    worstDeltaUsd: number;
    shareOfWorstLossPct: number;
  }>;
  assumptions: string[];
}

export interface ReverseRiskSingleAssetTrigger {
  ticker: string;
  name: string;
  weightPct: number;
  requiredAssetDropPct: number;
  feasibleSingleStockMove: boolean;
  resultingPortfolioValue: number;
}

export interface ReverseRiskComboScenario {
  label: string;
  marketShockPct: number;
  techShockPct: number;
  estimatedLossUsd: number;
  estimatedLossPct: number;
  description: string;
}

export interface ReverseRiskAnalysis {
  targetMaxLossUsd: number;
  targetMaxLossPct: number;
  baselineValue: number;
  impliedBroadMarketDropPct: number;
  singleAssetTriggers: ReverseRiskSingleAssetTrigger[];
  combinationPaths: ReverseRiskComboScenario[];
  disclaimer: string;
}

export interface DecisionReport {
  id: string;
  title: string;
  portfolioId: string;
  portfolioName: string;
  isDemoData: boolean;
  scenarioName: string;
  beforeValue: number;
  afterValue: number;
  netDelta: number;
  netDeltaPct: number;
  marketShockPct: number;
  techSectorShockPct: number;
  useBetaSensitivity: boolean;
  assetImpacts: AssetImpact[];
  healthScore: number;
  weightedBeta: number;
  hhiIndex: number;
  riskObservations: string[];
  assumptions: string[];
  aiExecutiveSummary?: string;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  type:
    | 'PORTFOLIO_UPDATED'
    | 'SIMULATION_RUN'
    | 'STRESS_LAB_RUN'
    | 'AI_QUERY'
    | 'REPORT_SAVED'
    | 'GATEWAY_CHECK';
  title: string;
  detail: string;
  timestamp: string;
}

export interface StrategyAllocationTarget {
  ticker: string;
  name: string;
  sector: string;
  weightPct: number;
  beta: number;
  expectedYieldPct: number;
}

export interface StrategyPreset {
  id: string;
  name: string;
  subtitle: string;
  riskProfile: 'Conservative' | 'Moderate' | 'Growth' | 'High Conviction';
  description: string;
  tradeOffSummary: string;
  allocations: StrategyAllocationTarget[];
}

export interface AIAnalysisResponse {
  executiveSummary: string;
  riskObservations: string[];
  portfolioAnalysis: string;
  scenarioInterpretation: string;
  alternativeStrategies: {
    name: string;
    rationale: string;
    tradeOff: string;
  }[];
  importantLimitations: string;
  directAnswer?: string;
  generatedAt: string;
  model: string;
}

export interface PortfolioChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  assumptionsUsed?: string[];
  dataPointsReferenced?: string[];
  disclaimer?: string;
  timestamp: string;
}

export interface GatewayStatus {
  configured: boolean;
  mode: 'live' | 'demo';
  baseUrl: string;
  orgIdConfigured: boolean;
  readOnlyDefault: boolean;
  autoExecuteDisabled: boolean;
  message: string;
}

export interface GatewayAssetItem {
  symbol: string;
  name: string;
  assetClass: string;
  status: 'ACTIVE' | 'DEMO_ONLY';
  minOrderUsd: number;
  settlementType: string;
  referencePriceUsd: number;
  source: DataSourceType;
  timestamp: string;
  assetId?: string;
}

export interface GatewayUser {
  userId: string;
  externalRefId: string;
  wallets: Array<{ address: string; chain_family: string }>;
}

export type GatewayOrderStatus =
  | 'initialized'
  | 'pending'
  | 'cancel_pending'
  | 'complete'
  | 'canceled'
  | 'active'
  | 'failed';

export interface GatewayOrder {
  orderId: string;
  status: GatewayOrderStatus | string;
  venue?: string;
  payloads?: Array<{ digest: string; payload: string }>;
  quote?: {
    base_asset?: string;
    quote_asset?: string;
    qty?: string;
    qty_out?: string;
    fee?: string;
    fee_asset?: string;
    issues?: string[];
  };
  createdAt?: string;
}

export interface GatewayQuote {
  quoteId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  estimatedQuantity: number;
  unitPriceUsd: number;
  spreadBps: number;
  estimatedFeeUsd: number;
  expiresAt: string;
  isStale: boolean;
  isDemoQuote: boolean;
  source: DataSourceType;
  warning?: string;
}

export interface PreparedOrder {
  preparationId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  estimatedQuantity: number;
  quoteId: string;
  status: 'AWAITING_WALLET_SIGNATURE' | 'DEMO_PREPARED';
  requiresUserWalletSignature: true;
  autoExecute: false;
  walletAddress: string | null;
  unsignedPayload: {
    domain: string;
    orgScopedEndpoint: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    notionalUsd: number;
    maxSlippageBps: number;
    nonce: string;
    expiresAt: string;
  };
  createdAt: string;
}

export interface UserProfile {
  name: string;
  email: string;
  mode: 'demo' | 'firebase';
  investorObjective: 'Growth' | 'Balanced' | 'Capital Preservation';
}

export interface UserSettings {
  currency: CurrencyCode;
  theme: 'dark' | 'light';
  defaultBetaMode: boolean;
  compactTables: boolean;
}
