import type {
  Club,
  ContractOffer,
  Player,
  SquadRolePromise,
  SquadStance,
  TransferNegotiation,
  TransferPackage,
} from '../types/game';

function round1(n: number): number {
  return Number(Math.max(0, Number.isFinite(n) ? n : 0).toFixed(1));
}

export function roundFee(n: number): number {
  return round1(n);
}

export function roundWage(n: number): number {
  return Math.max(0, Math.round(Number.isFinite(n) ? n : 0));
}

export function roundYears(n: number): number {
  return Math.max(1, Math.min(5, Math.round(Number.isFinite(n) ? n : 3)));
}

export function roundPct(n: number): number {
  return Math.max(0, Math.min(50, Math.round(Number.isFinite(n) ? n : 0)));
}

export const SQUAD_ROLE_RANK: Record<SquadRolePromise, number> = {
  Prospect: 1,
  Rotation: 2,
  'Important Player': 3,
  'Star Player': 4,
};

export function normalizeTransferPackage(pkg: TransferPackage): TransferPackage {
  const hasBreakdown =
    pkg.appearanceAddOn !== undefined ||
    pkg.goalAddOn !== undefined ||
    pkg.promotionAddOn !== undefined;
  const appearanceAddOn = hasBreakdown ? roundFee(pkg.appearanceAddOn ?? 0) : undefined;
  const goalAddOn = hasBreakdown ? roundFee(pkg.goalAddOn ?? 0) : undefined;
  const promotionAddOn = hasBreakdown ? roundFee(pkg.promotionAddOn ?? 0) : undefined;
  const addOns = hasBreakdown
    ? roundFee((appearanceAddOn ?? 0) + (goalAddOn ?? 0) + (promotionAddOn ?? 0))
    : roundFee(pkg.addOns);
  const wageSharePct = pkg.wageSharePct !== undefined ? roundPct(pkg.wageSharePct) : 0;

  return {
    upfrontFee: roundFee(pkg.upfrontFee),
    installments: roundFee(pkg.installments),
    addOns,
    sellOnPct: Math.max(0, Math.min(35, Math.round(Number.isFinite(pkg.sellOnPct) ? pkg.sellOnPct : 0))),
    ...(hasBreakdown ? { appearanceAddOn, goalAddOn, promotionAddOn } : {}),
    ...(pkg.loanBack ? { loanBack: true } : {}),
    ...(wageSharePct > 0 ? { wageSharePct } : {}),
  };
}

export function getPackageAnnualWageShareM(player: Player, wageSharePct?: number): number {
  const pct = Math.max(0, Math.min(50, Number.isFinite(wageSharePct) ? wageSharePct! : 0));
  if (pct <= 0) return 0;
  return round1(((player.wage * 52) / 1000) * (pct / 100));
}

export function formatPackageSummary(pkg: TransferPackage): string {
  const parts: string[] = [`€${pkg.upfrontFee.toFixed(1)}M upfront`];
  if (pkg.installments > 0) parts.push(`€${pkg.installments.toFixed(1)}M inst.`);
  if (pkg.addOns > 0) {
    const breakdown: string[] = [];
    if ((pkg.appearanceAddOn ?? 0) > 0) breakdown.push(`€${pkg.appearanceAddOn!.toFixed(1)}M apps`);
    if ((pkg.goalAddOn ?? 0) > 0) breakdown.push(`€${pkg.goalAddOn!.toFixed(1)}M goals`);
    if ((pkg.promotionAddOn ?? 0) > 0) breakdown.push(`€${pkg.promotionAddOn!.toFixed(1)}M bonus`);
    parts.push(breakdown.length > 0 ? `€${pkg.addOns.toFixed(1)}M add-ons (${breakdown.join('/')})` : `€${pkg.addOns.toFixed(1)}M add-ons`);
  }
  if (pkg.sellOnPct > 0) parts.push(`${pkg.sellOnPct}% sell-on`);
  if (pkg.loanBack) parts.push('Loan-back');
  if ((pkg.wageSharePct ?? 0) > 0) parts.push(`${pkg.wageSharePct}% wage share`);
  return parts.join(' + ');
}

export function normalizeContractOffer(offer: ContractOffer): ContractOffer {
  return {
    wage: roundWage(offer.wage),
    signingBonus: roundFee(offer.signingBonus),
    years: roundYears(offer.years),
    squadRole: offer.squadRole,
  };
}

export interface ContractDemandCheck {
  normalizedOffer: ContractOffer;
  normalizedDemand: ContractOffer;
  wageMet: boolean;
  wageShortfall: number;
  bonusMet: boolean;
  bonusShortfall: number;
  roleMet: boolean;
  yearsMatchesPreference: boolean;
  allMet: boolean;
  unmetReasons: string[];
}

export function evaluateContractDemands(offer: ContractOffer, demand: ContractOffer): ContractDemandCheck {
  const normalizedOffer = normalizeContractOffer(offer);
  const normalizedDemand = normalizeContractOffer(demand);

  const wageShortfall = Math.max(0, normalizedDemand.wage - normalizedOffer.wage);
  const wageMet = wageShortfall === 0;

  const bonusShortfall = round1(Math.max(0, normalizedDemand.signingBonus - normalizedOffer.signingBonus));
  const bonusMet = bonusShortfall <= 0;

  const roleMet = SQUAD_ROLE_RANK[normalizedOffer.squadRole] >= SQUAD_ROLE_RANK[normalizedDemand.squadRole];
  const yearsMatchesPreference = normalizedOffer.years === normalizedDemand.years;

  const unmetReasons: string[] = [];
  if (!wageMet) {
    unmetReasons.push(`Wage short by €${wageShortfall}k/wk (€${normalizedOffer.wage}k vs €${normalizedDemand.wage}k demanded)`);
  }
  if (!bonusMet) {
    unmetReasons.push(`Signing bonus short by €${bonusShortfall.toFixed(1)}M (€${normalizedOffer.signingBonus.toFixed(1)}M vs €${normalizedDemand.signingBonus.toFixed(1)}M demanded)`);
  }
  if (!roleMet) {
    unmetReasons.push(`Squad role too low (${normalizedOffer.squadRole} vs ${normalizedDemand.squadRole} demanded)`);
  }

  return {
    normalizedOffer,
    normalizedDemand,
    wageMet,
    wageShortfall,
    bonusMet,
    bonusShortfall,
    roleMet,
    yearsMatchesPreference,
    allMet: wageMet && bonusMet && roleMet,
    unmetReasons,
  };
}

export interface ClubCounterMatchCheck {
  normalizedOffer: TransferPackage;
  normalizedCounter: TransferPackage;
  offerTotal: number;
  counterTotal: number;
  upfrontMet: boolean;
  upfrontShortfall: number;
  totalMet: boolean;
  totalShortfall: number;
  sellOnMet: boolean;
  sellOnShortfall: number;
  allMet: boolean;
  unmetReasons: string[];
}

export function evaluateClubCounterMatch(offer: TransferPackage, counter: TransferPackage): ClubCounterMatchCheck {
  const normalizedOffer = normalizeTransferPackage(offer);
  const normalizedCounter = normalizeTransferPackage(counter);

  const offerTotal = getPackageHeadlineTotal(normalizedOffer);
  const counterTotal = getPackageHeadlineTotal(normalizedCounter);

  const upfrontShortfall = round1(Math.max(0, normalizedCounter.upfrontFee - normalizedOffer.upfrontFee));
  const upfrontMet = upfrontShortfall <= 0;

  const totalShortfall = round1(Math.max(0, counterTotal - offerTotal));
  const totalMet = totalShortfall <= 0;

  const sellOnShortfall = Math.max(0, normalizedCounter.sellOnPct - normalizedOffer.sellOnPct);
  const sellOnMet = sellOnShortfall === 0;

  const unmetReasons: string[] = [];
  if (!upfrontMet) {
    unmetReasons.push(`Upfront fee short by €${upfrontShortfall.toFixed(1)}M (€${normalizedOffer.upfrontFee.toFixed(1)}M vs €${normalizedCounter.upfrontFee.toFixed(1)}M)`);
  }
  if (!totalMet) {
    unmetReasons.push(`Total package short by €${totalShortfall.toFixed(1)}M (€${offerTotal.toFixed(1)}M vs €${counterTotal.toFixed(1)}M)`);
  }
  if (!sellOnMet) {
    unmetReasons.push(`Sell-on clause short by ${sellOnShortfall}% (${normalizedOffer.sellOnPct}% vs ${normalizedCounter.sellOnPct}%)`);
  }

  return {
    normalizedOffer,
    normalizedCounter,
    offerTotal,
    counterTotal,
    upfrontMet,
    upfrontShortfall,
    totalMet,
    totalShortfall,
    sellOnMet,
    sellOnShortfall,
    allMet: upfrontMet && totalMet && sellOnMet,
    unmetReasons,
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function getPackageHeadlineTotal(pkg: TransferPackage): number {
  return round1(
    (Number.isFinite(pkg.upfrontFee) ? pkg.upfrontFee : 0) +
      (Number.isFinite(pkg.installments) ? pkg.installments : 0) +
      (Number.isFinite(pkg.addOns) ? pkg.addOns : 0),
  );
}

export interface LoanEvaluationResult {
  accepted: boolean;
  willing: boolean;
  reason: string;
  counterWagePct?: number;
  counterLoanFee?: number;
  suggestedBuyOption?: number;
  minWagePct: number;
  minLoanFee: number;
}

/** Realistic loan logic: prevents lower-tier clubs from instantly loaning world-class stars. */
export function evaluateLoanProposal(params: {
  player: Player;
  parentClub: Club | undefined;
  borrowerClub: Club;
  proposedWagePct: number;
  proposedLoanFee: number;
  buyOption: number | null;
}): LoanEvaluationResult {
  const { player, parentClub, borrowerClub, proposedWagePct, proposedLoanFee, buyOption } = params;
  if (!parentClub || !player.clubId) {
    return {
      accepted: false,
      willing: false,
      reason: 'Free agents cannot be loaned — sign them on a permanent contract.',
      minWagePct: 100,
      minLoanFee: 0,
    };
  }
  const repGap = parentClub.reputation - borrowerClub.reputation;
  const ovrGap = player.overall - borrowerClub.strength;

  // Hard realism gates: superstars & starters will not drop down massively on loan
  if (player.overall >= 84 && borrowerClub.reputation < 76) {
    return {
      accepted: false,
      willing: false,
      reason: `${player.name} (${player.overall} OVR) refuses a loan step-down to ${borrowerClub.name} (Rep ${borrowerClub.reputation}).`,
      minWagePct: 100,
      minLoanFee: round1(player.marketValue * 0.15),
    };
  }
  if (ovrGap >= 11 && player.age >= 22) {
    return {
      accepted: false,
      willing: false,
      reason: `${parentClub.name} see ${borrowerClub.name} as too low a level for ${player.name}. Target players closer to your club's strength (~${borrowerClub.strength - 8}–${borrowerClub.strength + 5} OVR).`,
      minWagePct: 90,
      minLoanFee: round1(player.marketValue * 0.12),
    };
  }
  if (player.overall >= parentClub.strength + 3 && player.age >= 23 && !player.transferListed) {
    return {
      accepted: false,
      willing: false,
      reason: `${parentClub.name} consider ${player.name} a vital first-team starter and will not loan him out.`,
      minWagePct: 100,
      minLoanFee: round1(player.marketValue * 0.2),
    };
  }
  if (repGap >= 28 && player.overall >= borrowerClub.strength + 6) {
    return {
      accepted: false,
      willing: false,
      reason: `${parentClub.name} prefer a higher-division loan destination for ${player.name}'s development.`,
      minWagePct: 85,
      minLoanFee: round1(player.marketValue * 0.1),
    };
  }

  const isYoungProspectLoan = player.age <= 22 && player.overall <= parentClub.strength;
  const minWagePct = isYoungProspectLoan ? 50 : player.transferListed ? 60 : 80;
  const minLoanFee = isYoungProspectLoan
    ? round1(Math.max(0, player.marketValue * 0.02))
    : round1(Math.max(0.2, player.marketValue * (player.overall >= 79 ? 0.08 : 0.04)));
  const suggestedBuyOption = player.transferListed || player.age <= 24 ? round1(player.marketValue * 1.18) : round1(player.marketValue * 1.35);

  if (proposedWagePct >= minWagePct && proposedLoanFee >= minLoanFee - 0.05) {
    const buyBonus = buyOption && buyOption < player.marketValue * 0.78 ? false : true;
    if (!buyBonus) {
      return {
        accepted: false,
        willing: true,
        reason: `${parentClub.name} won't accept a cut-price €${buyOption?.toFixed(1)}M option to buy — try at least €${suggestedBuyOption.toFixed(1)}M or remove it.`,
        counterWagePct: minWagePct,
        counterLoanFee: minLoanFee,
        suggestedBuyOption,
        minWagePct,
        minLoanFee,
      };
    }
    return {
      accepted: true,
      willing: true,
      reason: `${parentClub.name} approved the loan terms for ${player.name} (${proposedWagePct}% wages${proposedLoanFee > 0 ? `, €${proposedLoanFee.toFixed(1)}M fee` : ''}).`,
      suggestedBuyOption,
      minWagePct,
      minLoanFee,
    };
  }

  return {
    accepted: false,
    willing: true,
    reason: `${parentClub.name} want ${minWagePct}%+ wages covered${minLoanFee > 0 ? ` and a €${minLoanFee.toFixed(1)}M loan fee` : ''} to loan out ${player.name}.`,
    counterWagePct: minWagePct,
    counterLoanFee: minLoanFee,
    suggestedBuyOption,
    minWagePct,
    minLoanFee,
  };
}

/**
 * How much a selling club realistically values a proposed deal package.
 * Cash upfront = 100%, installments = 90%, add-ons weighted by achievability
 * (appearance 72%, goal 58%, promotion/trophy 48%, legacy flat 64%),
 * sell-on % boosts youth deals, loan-back adds value for developing/reluctant sales,
 * and demanding the seller cover part of first-season wages reduces perceived value.
 */
export function computePackageEffectiveValue(pkg: TransferPackage, player: Player): number {
  const hasBreakdown =
    pkg.appearanceAddOn !== undefined ||
    pkg.goalAddOn !== undefined ||
    pkg.promotionAddOn !== undefined;
  const weightedAddOns = hasBreakdown
    ? (pkg.appearanceAddOn ?? 0) * 0.72 +
      (pkg.goalAddOn ?? 0) * 0.58 +
      (pkg.promotionAddOn ?? 0) * 0.48
    : pkg.addOns * 0.64;

  const youthSellOnBoost =
    player.age <= 22 ? 0.42 : player.age <= 25 ? 0.24 : player.age <= 27 ? 0.1 : 0.03;
  const sellOnValue = player.marketValue * (clamp(pkg.sellOnPct, 0, 35) / 100) * youthSellOnBoost;

  const loanBackBoost = pkg.loanBack
    ? player.marketValue * (player.age <= 24 ? 0.11 : player.age <= 28 ? 0.07 : 0.03)
    : 0;
  const wageSharePenalty = getPackageAnnualWageShareM(player, pkg.wageSharePct) * 0.85;

  return round1(
    Math.max(
      0,
      pkg.upfrontFee + pkg.installments * 0.9 + weightedAddOns + sellOnValue + loanBackBoost - wageSharePenalty,
    ),
  );
}

export interface ClubAcceptanceLikelihood {
  pct: number;
  label: 'Likely' | 'Possible' | 'Unlikely' | 'Lowball';
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
  effective: number;
  reserve: number;
  minUpfront: number;
  upfrontGap: number;
  valueGap: number;
  ratio: number;
}

export function computeClubAcceptanceLikelihood(
  pkg: TransferPackage,
  assess: MarketStanceAssessment,
  player: Player,
): ClubAcceptanceLikelihood {
  const normalized = normalizeTransferPackage(pkg);
  const effective = computePackageEffectiveValue(normalized, player);
  const reserve = Math.max(0.5, assess.reservePrice);
  const minUpfront = round1(reserve * assess.upfrontMinRatio * 0.96);
  const ratio = effective / reserve;
  const upfrontRatio = minUpfront > 0 ? normalized.upfrontFee / minUpfront : 1;
  const upfrontGap = round1(Math.max(0, minUpfront - normalized.upfrontFee));
  const valueGap = round1(Math.max(0, reserve * 0.98 - effective));

  let pct = 0;
  if (ratio >= 0.98 && upfrontGap <= 0) {
    pct = Math.min(99, Math.round(90 + Math.min(9, (ratio - 0.98) * 45)));
  } else if (ratio < 0.42 && assess.stance !== 'Surplus') {
    pct = Math.max(2, Math.round(ratio * 24));
  } else {
    const valScore = clamp(ratio / 0.98, 0, 1) * 76;
    const upfScore = clamp(upfrontRatio, 0, 1) * 20;
    pct = Math.round(clamp(valScore + upfScore - (upfrontGap > 0 && ratio >= 0.95 ? 14 : 0), 4, 88));
  }

  const label: ClubAcceptanceLikelihood['label'] =
    pct >= 84 ? 'Likely' : pct >= 58 ? 'Possible' : pct >= 30 ? 'Unlikely' : 'Lowball';
  const tone: ClubAcceptanceLikelihood['tone'] =
    pct >= 84 ? 'emerald' : pct >= 58 ? 'sky' : pct >= 30 ? 'amber' : 'rose';

  return { pct, label, tone, effective, reserve, minUpfront, upfrontGap, valueGap, ratio };
}

export interface IncomingCounterEvaluation {
  outcome: 'accept' | 'compromise' | 'walk-away';
  finalAmount: number;
  revisedPackage: TransferPackage;
  buyerMaxEffective: number;
  likelihoodPct: number;
  nextPatience: number;
  message: string;
}

/**
 * Evaluates a user's structured counter-offer on an incoming bid.
 * Higher add-ons / sell-on / loan-back / seller wage-share make a bigger headline fee easier for the buyer to swallow.
 */
export function computeIncomingBuyerAcceptancePct(params: {
  counterPkg: TransferPackage;
  initialAmount: number;
  buyer: Club;
  player: Player;
}): { pct: number; buyerEffectiveDemand: number; buyerMaxWilling: number; label: 'Likely' | 'Possible' | 'Risky' | 'Extreme'; tone: 'emerald' | 'sky' | 'amber' | 'rose' } {
  const { counterPkg, initialAmount, buyer, player } = params;
  const pkg = normalizeTransferPackage(counterPkg);
  const buyerMaxWilling = round1(
    Math.min(Math.max(buyer.budget * 1.18, initialAmount * 1.28), player.marketValue * 1.52),
  );
  // Buyer weighs guaranteed cash heaviest, deferred/add-ons lighter, sell-on lowers cash pain,
  // loan-back makes buyer less eager (delays arrival), seller covering wages makes deal sweeter!
  const hasBreakdown =
    pkg.appearanceAddOn !== undefined ||
    pkg.goalAddOn !== undefined ||
    pkg.promotionAddOn !== undefined;
  const weightedAddOns = hasBreakdown
    ? (pkg.appearanceAddOn ?? 0) * 0.65 + (pkg.goalAddOn ?? 0) * 0.5 + (pkg.promotionAddOn ?? 0) * 0.35
    : pkg.addOns * 0.55;
  const sellOnCost = player.marketValue * (clamp(pkg.sellOnPct, 0, 35) / 100) * (player.age <= 24 ? 0.14 : 0.05);
  const loanBackPenalty = pkg.loanBack ? player.marketValue * 0.07 : 0;
  const wageReliefBonus = getPackageAnnualWageShareM(player, pkg.wageSharePct) * 0.7;

  const buyerEffectiveDemand = round1(
    Math.max(0, pkg.upfrontFee + pkg.installments * 0.86 + weightedAddOns + sellOnCost + loanBackPenalty - wageReliefBonus),
  );
  const ratio = buyerEffectiveDemand / Math.max(0.5, buyerMaxWilling);
  const pct = Math.round(clamp(ratio <= 1.0 ? 96 - Math.max(0, ratio - 0.85) * 100 : 88 - (ratio - 1.0) * 230, 3, 98));
  const label = pct >= 76 ? 'Likely' : pct >= 52 ? 'Possible' : pct >= 28 ? 'Risky' : 'Extreme';
  const tone = pct >= 76 ? 'emerald' : pct >= 52 ? 'sky' : pct >= 28 ? 'amber' : 'rose';
  return { pct, buyerEffectiveDemand, buyerMaxWilling, label, tone };
}

export function evaluateIncomingCounterOffer(params: {
  counterPkg: TransferPackage;
  initialAmount: number;
  buyer: Club;
  player: Player;
  patience: number;
}): IncomingCounterEvaluation {
  const { buyer, player, initialAmount, patience } = params;
  const pkg = normalizeTransferPackage(params.counterPkg);
  const headline = getPackageHeadlineTotal(pkg);
  const { pct, buyerEffectiveDemand, buyerMaxWilling } = computeIncomingBuyerAcceptancePct({
    counterPkg: pkg,
    initialAmount,
    buyer,
    player,
  });

  if (buyerEffectiveDemand <= buyerMaxWilling * 1.03) {
    return {
      outcome: 'accept',
      finalAmount: headline,
      revisedPackage: pkg,
      buyerMaxEffective: buyerMaxWilling,
      likelihoodPct: pct,
      nextPatience: patience,
      message: `${buyer.name} accepted your terms (${formatPackageSummary(pkg)}) — click Accept to finalize.`,
    };
  }

  const nextPatience = Math.max(0, patience - (buyerEffectiveDemand > buyerMaxWilling * 1.24 ? 2 : 1));
  if (buyerEffectiveDemand <= buyerMaxWilling * 1.3 && nextPatience > 0) {
    const scale = clamp(((initialAmount + buyerMaxWilling) / 2) / Math.max(0.5, headline), 0.55, 0.96);
    const revisedPkg = normalizeTransferPackage({
      upfrontFee: roundFee(pkg.upfrontFee * scale),
      installments: roundFee(pkg.installments * scale),
      addOns: roundFee(pkg.addOns * scale),
      sellOnPct: Math.min(pkg.sellOnPct, 15),
      ...(pkg.appearanceAddOn !== undefined ? { appearanceAddOn: roundFee(pkg.appearanceAddOn * scale) } : {}),
      ...(pkg.goalAddOn !== undefined ? { goalAddOn: roundFee(pkg.goalAddOn * scale) } : {}),
      ...(pkg.promotionAddOn !== undefined ? { promotionAddOn: roundFee(pkg.promotionAddOn * scale) } : {}),
      loanBack: pkg.loanBack,
      wageSharePct: pkg.wageSharePct,
    });
    const revisedHeadline = getPackageHeadlineTotal(revisedPkg);
    return {
      outcome: 'compromise',
      finalAmount: revisedHeadline,
      revisedPackage: revisedPkg,
      buyerMaxEffective: buyerMaxWilling,
      likelihoodPct: pct,
      nextPatience,
      message: `${buyer.name} countered at €${revisedHeadline.toFixed(1)}M (${formatPackageSummary(revisedPkg)}).`,
    };
  }

  return {
    outcome: 'walk-away',
    finalAmount: headline,
    revisedPackage: pkg,
    buyerMaxEffective: buyerMaxWilling,
    likelihoodPct: pct,
    nextPatience: 0,
    message: `${buyer.name} walked away — €${headline.toFixed(1)}M structure exceeded their valuation.`,
  };
}

export interface MarketStanceAssessment {
  stance: SquadStance;
  reservePrice: number; // Effective €M seller will actually accept
  openingAsk: number; // Higher anchor €M seller initially quotes
  upfrontMinRatio: number; // Minimum % of reserve required upfront
  wantsSellOn: boolean;
  isRival: boolean;
  reason: string;
}

export function assessPlayerMarketStance(
  player: Player,
  sellerClub: Club | undefined,
  sellerSquad: Player[],
  buyerClub: Club | undefined,
): MarketStanceAssessment {
  if (!player.clubId || !sellerClub) {
    return {
      stance: 'Free Agent',
      reservePrice: 0,
      openingAsk: 0,
      upfrontMinRatio: 0,
      wantsSellOn: false,
      isRival: false,
      reason: 'Unattached — negotiate personal terms directly with the agent.',
    };
  }

  const active = sellerSquad
    .filter((p) => !p.isYouthProspect)
    .sort((a, b) => b.overall - a.overall);
  const rank = Math.max(1, active.findIndex((p) => p.id === player.id) + 1);
  const avgTop =
    active.slice(0, Math.min(11, active.length)).reduce((s, p) => s + p.overall, 0) /
      Math.max(1, Math.min(11, active.length)) || sellerClub.strength;

  let stance: SquadStance = 'First Team';
  if (player.transferListed) {
    stance = 'Surplus';
  } else if (
    (rank <= 2 && player.overall >= 84 && player.contractYears >= 2) ||
    (player.overall >= 88 && player.contractYears >= 2) ||
    (player.age <= 21 && player.potential >= 91 && sellerClub.reputation >= 80)
  ) {
    stance = 'Untouchable';
  } else if (rank <= 5 || player.overall >= avgTop + 2 || (player.isBreakout && player.overall >= 79)) {
    stance = 'Key Player';
  } else if (rank <= 11 || player.overall >= avgTop - 2) {
    stance = 'First Team';
  } else if (rank <= 16 || player.overall >= avgTop - 5) {
    stance = 'Rotation';
  } else {
    stance = 'Surplus';
  }

  // Base stance multiplier — elite stars demand huge premiums!
  const stanceMult =
    stance === 'Untouchable'
      ? 2.15
      : stance === 'Key Player'
        ? 1.52
        : stance === 'First Team'
          ? 1.24
          : stance === 'Rotation'
            ? 0.98
            : 0.78;

  // Contract length leverage
  const contractMult =
    player.contractYears <= 1
      ? 0.72
      : player.contractYears === 2
        ? 0.94
        : player.contractYears === 3
          ? 1.05
          : player.contractYears === 4
            ? 1.14
            : 1.22;

  // Club wealth / reluctance to sell + rival tax
  const isRival = Boolean(
    buyerClub &&
      sellerClub.leagueId &&
      buyerClub.leagueId === sellerClub.leagueId &&
      Math.abs(sellerClub.reputation - buyerClub.reputation) <= 18,
  );
  const wealthMult = sellerClub.reputation >= 89 ? 1.14 : sellerClub.reputation >= 82 ? 1.06 : 0.98;
  const rivalMult = isRival ? 1.2 : 1.0;
  const breakoutMult = player.isBreakout ? 1.15 : 1.0;
  const askingFloor = Math.max(0.85, Math.min(1.45, player.askingPriceMultiplier || 1));

  // Hard superstar anchor (e.g. Haaland, Mbappé, Yamal, Bellingham)
  const superstarFloor =
    player.overall >= 91
      ? 225
      : player.overall === 90
        ? 175
        : player.overall === 89
          ? 142
          : player.overall === 88
            ? 112
            : 0;

  const rawReserve =
    player.marketValue *
    stanceMult *
    contractMult *
    wealthMult *
    rivalMult *
    breakoutMult *
    (stance === 'Surplus' ? 0.9 : askingFloor * 0.94);

  const reservePrice = round1(Math.max(0.5, Math.max(superstarFloor * contractMult * (isRival ? 1.12 : 1), rawReserve)));
  const openingAsk = round1(
    reservePrice * (stance === 'Untouchable' ? 1.22 : stance === 'Key Player' ? 1.14 : stance === 'First Team' ? 1.1 : 1.06),
  );
  const upfrontMinRatio =
    stance === 'Untouchable' ? 0.65 : stance === 'Key Player' ? 0.56 : stance === 'First Team' ? 0.45 : 0.3;
  const wantsSellOn = (player.age <= 24 && player.potential >= player.overall + 4) || (stance === 'Untouchable' && player.age <= 25);

  let reason = '';
  if (stance === 'Untouchable') {
    reason = isRival
      ? `Crown jewel at ${sellerClub.name} and you're a direct league rival — expects an extraordinary fee.`
      : `${sellerClub.name} consider ${player.name} indispensable and won't sell cheaply.`;
  } else if (stance === 'Key Player') {
    reason = isRival
      ? `Regular starter. ${sellerClub.name} will charge a rival premium to let him go.`
      : `Core first-XI player — requires a strong fee above market value to tempt ${sellerClub.name}.`;
  } else if (stance === 'First Team') {
    reason = `Valued member of ${sellerClub.name}'s squad, open to structured offers near their valuation.`;
  } else if (stance === 'Rotation') {
    reason = `Fringe option at ${sellerClub.name} — realistic chance to bargain near market value.`;
  } else {
    reason = player.transferListed
      ? `Transfer-listed by ${sellerClub.name} — willing to accept a cut-price deal.`
      : `Surplus to requirements — ${sellerClub.name} are open to listening to offers.`;
  }

  return {
    stance,
    reservePrice,
    openingAsk,
    upfrontMinRatio,
    wantsSellOn,
    isRival,
    reason,
  };
}

export function computeAgentContractDemand(
  player: Player,
  buyerClub: Club,
  sellerClub: Club | undefined,
  offeredRole?: SquadRolePromise,
): { demand: ContractOffer; willTalk: boolean; refusalReason?: string } {
  // Check prestige gap — world-class stars won't drop to a far smaller club just for cash
  const sellerRep = sellerClub?.reputation ?? (player.overall >= 80 ? 78 : 65);
  const repGap = sellerRep - buyerClub.reputation;
  const tooSmall =
    player.clubId !== null &&
    ((player.overall >= 85 && buyerClub.reputation < 74) ||
      (player.overall >= 82 && buyerClub.reputation < 68) ||
      (repGap >= 20 && player.overall >= 79 && !player.transferListed));

  if (tooSmall) {
    return {
      willTalk: false,
      refusalReason: `${player.name}'s agent declined personal terms: "My client wants to compete at a higher level right now and isn't ready to drop to ${buyerClub.name}."`,
      demand: {
        wage: Math.round(player.wage * 1.4),
        signingBonus: round1(player.marketValue * 0.08),
        years: 4,
        squadRole: 'Star Player',
      },
    };
  }

  const defaultRole: SquadRolePromise =
    player.overall >= buyerClub.strength + 1
      ? 'Star Player'
      : player.overall >= buyerClub.strength - 3
        ? 'Important Player'
        : player.age <= 21 && player.potential >= buyerClub.strength
          ? 'Prospect'
          : 'Rotation';
  const role = offeredRole ?? defaultRole;

  // Wage expectations adjust based on role promise & prestige step
  const roleWageMult =
    role === 'Star Player' ? 1.0 : role === 'Important Player' ? 1.08 : role === 'Rotation' ? 1.18 : 0.94;
  const moveStepMult =
    player.clubId === null ? 0.92 : repGap > 8 ? 1.24 : repGap > 0 ? 1.12 : 1.08;
  const ageMult = player.age >= 30 ? 0.95 : player.age <= 22 ? 1.06 : 1.0;

  const baseWage = Math.max(12, Math.round(player.wage * moveStepMult * roleWageMult * ageMult));
  const signingBonus = round1(
    Math.max(0.2, (player.clubId === null ? baseWage * 0.015 : player.marketValue * 0.045) * (player.overall >= 86 ? 1.35 : 1)),
  );
  const years = player.age >= 31 ? 2 : player.age >= 28 ? 3 : 4;

  return {
    willTalk: true,
    demand: {
      wage: baseWage,
      signingBonus,
      years,
      squadRole: role,
    },
  };
}

export function createNegotiation(params: {
  player: Player;
  sellerClub: Club | undefined;
  sellerSquad: Player[];
  buyerClub: Club;
  week: number;
}): TransferNegotiation {
  const { player, sellerClub, sellerSquad, buyerClub, week } = params;
  const assessment = assessPlayerMarketStance(player, sellerClub, sellerSquad, buyerClub);
  const isFree = !player.clubId || !sellerClub;

  if (isFree) {
    const agent = computeAgentContractDemand(player, buyerClub, undefined);
    return {
      id: `neg-${player.id}-${Date.now()}`,
      playerId: player.id,
      playerName: player.name,
      sellerClubId: null,
      stage: 'personal-terms',
      status: 'awaiting-user',
      stance: 'Free Agent',
      patience: 4,
      maxPatience: 4,
      agentDemand: agent.demand,
      rounds: [
        {
          round: 0,
          actor: 'agent',
          action: 'counter',
          contract: agent.demand,
          week,
          message: `Free agent talks opened. Agent indicates ${player.name} is looking for €${agent.demand.wage}k/wk, €${agent.demand.signingBonus.toFixed(1)}M signing bonus, as a ${agent.demand.squadRole} (${agent.demand.years} yrs preferred).`,
        },
      ],
      createdWeek: week,
      updatedWeek: week,
    };
  }

  const maxPatience = assessment.stance === 'Untouchable' ? 3 : assessment.stance === 'Key Player' ? 3 : 4;
  return {
    id: `neg-${player.id}-${Date.now()}`,
    playerId: player.id,
    playerName: player.name,
    sellerClubId: sellerClub.id,
    stage: 'club',
    status: 'awaiting-user',
    stance: assessment.stance,
    patience: maxPatience,
    maxPatience,
    rounds: [
      {
        round: 0,
        actor: 'club',
        action: 'offer',
        week,
        message: `${sellerClub.name} stance: ${assessment.stance}. ${assessment.reason}`,
      },
    ],
    createdWeek: week,
    updatedWeek: week,
  };
}

export function evaluateClubOfferRound(params: {
  neg: TransferNegotiation;
  offer: TransferPackage;
  player: Player;
  sellerClub: Club;
  sellerSquad: Player[];
  buyerClub: Club;
  week: number;
}): TransferNegotiation {
  const { neg, offer: rawOffer, player, sellerClub, sellerSquad, buyerClub, week } = params;
  const offer = normalizeTransferPackage(rawOffer);
  const assess = assessPlayerMarketStance(player, sellerClub, sellerSquad, buyerClub);
  const roundNum = neg.rounds.length;
  const effective = computePackageEffectiveValue(offer, player);
  const totalOffered = getPackageHeadlineTotal(offer);
  const minUpfront = round1(assess.reservePrice * assess.upfrontMinRatio);
  const ratio = effective / Math.max(0.5, assess.reservePrice);
  const counterCheck = neg.clubCounter ? evaluateClubCounterMatch(offer, neg.clubCounter) : null;

  const userRound = {
    round: roundNum,
    actor: 'user' as const,
    action: 'offer' as const,
    pkg: offer,
    week,
    message: `Submitted ${formatPackageSummary(offer)} (€${totalOffered.toFixed(1)}M headline).`,
  };

  // Accepted check — short-circuit when matching/exceeding the club's active counter OR meeting reserve + upfront floor!
  const matchedCounter = Boolean(counterCheck?.allMet);
  const meetsReserve = ratio >= 0.98 && offer.upfrontFee >= round1(minUpfront * 0.96);

  // Insulting lowball — only if they didn't meet the active counter
  if (!matchedCounter && ratio < 0.42 && assess.stance !== 'Surplus') {
    return {
      ...neg,
      stage: 'collapsed',
      status: 'locked',
      patience: 0,
      lastOffer: offer,
      lockedUntilWeek: week + 3,
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'club',
          action: 'walk-away',
          week,
          message: `${sellerClub.name} walked out! "An offer of €${totalOffered.toFixed(1)}M for ${player.name} is insulting (effective value far below valuation). Come back when you're serious." (Locked until Week ${week + 3})`,
        },
      ],
    };
  }

  if (matchedCounter || meetsReserve) {
    const agent = computeAgentContractDemand(player, buyerClub, sellerClub);
    if (!agent.willTalk) {
      return {
        ...neg,
        stage: 'collapsed',
        status: 'rejected',
        lastOffer: offer,
        agreedPackage: offer,
        updatedWeek: week,
        lockedUntilWeek: week + 2,
        rounds: [
          ...neg.rounds,
          userRound,
          {
            round: roundNum + 1,
            actor: 'club',
            action: 'accept',
            pkg: offer,
            week,
            message: `${sellerClub.name} reluctantly accepted €${totalOffered.toFixed(1)}M for ${player.name}.`,
          },
          {
            round: roundNum + 2,
            actor: 'agent',
            action: 'reject',
            week,
            message: agent.refusalReason ?? 'Player rejected move.',
          },
        ],
      };
    }

    const clubAcceptQuote =
      assess.stance === 'Untouchable'
        ? `${sellerClub.name} reluctantly agreed! "We didn't want to lose ${player.name}, but that offer was impossible to refuse. You may speak with his agent."`
        : `${sellerClub.name} accepted your package (€${totalOffered.toFixed(1)}M total). Proceed to negotiate personal terms with ${player.name}'s agent.`;

    return {
      ...neg,
      stage: 'personal-terms',
      status: 'awaiting-user',
      lastOffer: offer,
      agreedPackage: offer,
      clubCounter: undefined,
      agentDemand: normalizeContractOffer(agent.demand),
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'club',
          action: 'accept',
          pkg: offer,
          week,
          message: clubAcceptQuote,
        },
      ],
    };
  }

  // Patience calculation — reward raising the offer vs stalling
  const prevEffective = neg.lastOffer ? computePackageEffectiveValue(neg.lastOffer, player) : 0;
  const raisedProperly = !neg.lastOffer || effective >= prevEffective + assess.reservePrice * 0.04;
  let nextPatience = neg.patience - (ratio < 0.65 ? 2 : raisedProperly ? (roundNum >= 3 ? 1 : 0) : 1);

  if (nextPatience <= 0) {
    return {
      ...neg,
      stage: 'collapsed',
      status: 'locked',
      patience: 0,
      lastOffer: offer,
      lockedUntilWeek: week + 2,
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'club',
          action: 'walk-away',
          week,
          message: `${sellerClub.name} ended negotiations: "We are too far apart on ${player.name}. Talks are closed for now." (Reopens Week ${week + 2})`,
        },
      ],
    };
  }

  // Build smart, realistic counter-offer that nudges closer each time user bids seriously
  const prevAskTotal = neg.clubCounter
    ? getPackageHeadlineTotal(neg.clubCounter)
    : assess.openingAsk;
  const targetDrop = raisedProperly && neg.clubCounter ? 0.94 : 0.985;
  const nextTarget = round1(Math.max(assess.reservePrice, Math.min(prevAskTotal * targetDrop, assess.openingAsk)));

  const wantedSellOn = assess.wantsSellOn ? Math.max(offer.sellOnPct, 15) : offer.sellOnPct >= 10 ? offer.sellOnPct : 0;
  const sellOnRelief = wantedSellOn > 0 ? Math.min(0.1, (wantedSellOn / 100) * (player.age <= 23 ? 0.35 : 0.16)) : 0;
  const adjustedAsk = round1(Math.max(assess.reservePrice * 0.96, nextTarget * (1 - sellOnRelief)));

  const counterUpfront = round1(Math.max(minUpfront, adjustedAsk * (assess.stance === 'Untouchable' ? 0.78 : assess.stance === 'Key Player' ? 0.72 : 0.65)));
  const remainder = Math.max(0, round1(adjustedAsk - counterUpfront));
  const counterInstallments = round1(remainder * 0.55);
  const counterAddOns = round1(remainder - counterInstallments);
  const counterAppAddOn = round1(counterAddOns * 0.45);
  const counterGoalAddOn = round1(counterAddOns * 0.35);
  const counterPromoAddOn = round1(Math.max(0, counterAddOns - counterAppAddOn - counterGoalAddOn));

  const counter: TransferPackage = normalizeTransferPackage({
    upfrontFee: counterUpfront,
    installments: counterInstallments,
    addOns: counterAddOns,
    appearanceAddOn: counterAppAddOn,
    goalAddOn: counterGoalAddOn,
    promotionAddOn: counterPromoAddOn,
    sellOnPct: wantedSellOn,
    ...(offer.loanBack ? { loanBack: true } : {}),
  });

  const gapParts: string[] = [];
  if (counterCheck && !counterCheck.allMet) {
    gapParts.push(...counterCheck.unmetReasons);
  } else {
    const effShort = round1(Math.max(0, assess.reservePrice * 0.98 - effective));
    const upfShort = round1(Math.max(0, round1(minUpfront * 0.96) - offer.upfrontFee));
    if (effShort > 0) gapParts.push(`Perceived value short by €${effShort.toFixed(1)}M`);
    if (upfShort > 0) gapParts.push(`Upfront cash short by €${upfShort.toFixed(1)}M`);
    if (wantedSellOn > offer.sellOnPct) gapParts.push(`Sell-on clause short by ${wantedSellOn - offer.sellOnPct}%`);
  }
  const gapSummary = gapParts.length > 0 ? ` [Shortfall: ${gapParts.join(' · ')}]` : '';

  let quote = '';
  if (ratio >= 0.98 && offer.upfrontFee < round1(minUpfront * 0.96)) {
    quote = `"The overall package is close, but we need more guaranteed cash upfront — at least €${counterUpfront.toFixed(1)}M."`;
  } else if (assess.stance === 'Untouchable') {
    quote = `"${player.name} is vital to our ambitions. Unless you reach €${counterUpfront.toFixed(1)}M upfront${counterAddOns > 0 ? ` plus €${(counterInstallments + counterAddOns).toFixed(1)}M in deferred/bonus clauses` : ''}, he stays."`;
  } else if (assess.isRival) {
    quote = `"Selling to a direct league rival requires a premium. We're countering at €${getPackageHeadlineTotal(counter).toFixed(1)}M${wantedSellOn > 0 ? ` with a ${wantedSellOn}% sell-on clause` : ''}."`;
  } else if (ratio < 0.68) {
    quote = `"That falls well short of our valuation. Come closer to €${getPackageHeadlineTotal(counter).toFixed(1)}M if you want us to keep talking."`;
  } else {
    quote = `"Getting warmer — give us €${counterUpfront.toFixed(1)}M upfront${counterInstallments > 0 ? `, €${counterInstallments.toFixed(1)}M deferred` : ''}${counterAddOns > 0 ? `, €${counterAddOns.toFixed(1)}M add-ons` : ''}${wantedSellOn > 0 ? ` and ${wantedSellOn}% sell-on` : ''} and we have a deal."`;
  }

  return {
    ...neg,
    status: 'awaiting-user',
    patience: nextPatience,
    lastOffer: offer,
    clubCounter: counter,
    updatedWeek: week,
    rounds: [
      ...neg.rounds,
      userRound,
      {
        round: roundNum + 1,
        actor: 'club',
        action: 'counter',
        pkg: counter,
        week,
        message: `${sellerClub.name} counter-offer: ${quote}${gapSummary}`,
      },
    ],
  };
}

export function evaluatePersonalTermsRound(params: {
  neg: TransferNegotiation;
  offer: ContractOffer;
  player: Player;
  buyerClub: Club;
  sellerClub: Club | undefined;
  week: number;
}): TransferNegotiation {
  const { neg, offer: rawOffer, player, buyerClub, sellerClub, week } = params;
  const offer = normalizeContractOffer(rawOffer);
  const roundNum = neg.rounds.length;
  const check = computeAgentContractDemand(player, buyerClub, sellerClub, offer.squadRole);
  const target = normalizeContractOffer(neg.agentDemand ?? check.demand);
  const demandMatch = evaluateContractDemands(offer, target);

  const userRound = {
    round: roundNum,
    actor: 'user' as const,
    action: 'offer' as const,
    contract: offer,
    week,
    message: `Offered €${offer.wage}k/wk, €${offer.signingBonus.toFixed(1)}M signing bonus, ${offer.years} yrs (${offer.squadRole}).`,
  };

  if (!check.willTalk) {
    return {
      ...neg,
      stage: 'collapsed',
      status: 'rejected',
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'agent',
          action: 'reject',
          week,
          message: check.refusalReason ?? 'Agent declined terms.',
        },
      ],
    };
  }

  // Short-circuit to ACCEPT immediately whenever all active displayed demands are met!
  if (demandMatch.allMet) {
    return {
      ...neg,
      stage: 'completed',
      status: 'accepted',
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'agent',
          action: 'accept',
          contract: offer,
          week,
          message: `Personal terms agreed! ${player.name} is thrilled to sign a ${offer.years}-year deal at ${buyerClub.name}.`,
        },
      ],
    };
  }

  // Flexible trade-off path: allow a stronger role or larger bonus to offset a small shortfall elsewhere
  // (Crucially: matching the demanded role has factor 1.0, never a penalty for Rotation/Prospect!)
  const roleDelta = SQUAD_ROLE_RANK[offer.squadRole] - SQUAD_ROLE_RANK[target.squadRole];
  const roleFactor = roleDelta > 0 ? 1.0 + Math.min(0.08, roleDelta * 0.04) : roleDelta === 0 ? 1.0 : roleDelta === -1 ? 0.93 : 0.86;
  const wageRatio = (offer.wage * roleFactor) / Math.max(1, target.wage);
  const bonusRatio = target.signingBonus <= 0 ? 1.0 : offer.signingBonus / target.signingBonus;
  const combinedScore = wageRatio * 0.78 + Math.min(1.4, bonusRatio) * 0.22;

  if (combinedScore >= 0.98 && offer.wage >= Math.floor(target.wage * 0.9) && roleDelta >= 0) {
    return {
      ...neg,
      stage: 'completed',
      status: 'accepted',
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'agent',
          action: 'accept',
          contract: offer,
          week,
          message: `Personal terms agreed! ${player.name} accepted the overall package for a ${offer.years}-year deal at ${buyerClub.name}.`,
        },
      ],
    };
  }

  const unmetSummary = demandMatch.unmetReasons.join(' · ');
  const nextPatience = neg.patience - (combinedScore < 0.72 ? 2 : 1);
  if (nextPatience <= 0) {
    return {
      ...neg,
      stage: 'collapsed',
      status: 'locked',
      patience: 0,
      lockedUntilWeek: week + 2,
      updatedWeek: week,
      rounds: [
        ...neg.rounds,
        userRound,
        {
          round: roundNum + 1,
          actor: 'agent',
          action: 'walk-away',
          week,
          message: `Agent broke off contract talks: "${player.name}'s demands were not met (${unmetSummary})." (Reopens Week ${week + 2})`,
        },
      ],
    };
  }

  const counterContract: ContractOffer = normalizeContractOffer({
    wage: Math.max(offer.wage, target.wage),
    signingBonus: Math.max(offer.signingBonus, target.signingBonus),
    years: target.years,
    squadRole: SQUAD_ROLE_RANK[offer.squadRole] >= SQUAD_ROLE_RANK[target.squadRole] ? offer.squadRole : target.squadRole,
  });

  return {
    ...neg,
    status: 'awaiting-user',
    patience: nextPatience,
    agentDemand: counterContract,
    updatedWeek: week,
    rounds: [
      ...neg.rounds,
      userRound,
      {
        round: roundNum + 1,
        actor: 'agent',
        action: 'counter',
        contract: counterContract,
        week,
        message: `Agent counter: "${player.name} needs €${counterContract.wage}k/wk, €${counterContract.signingBonus.toFixed(1)}M bonus, as a ${counterContract.squadRole}." [Unmet: ${unmetSummary}]`,
      },
    ],
  };
}
