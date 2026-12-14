export interface BreakdownResult {
    vatAmount: number;
    priceNoVat: number;
    rawGoldCost: number;
    totalMaking: number;
    makingPerGram: number;
}

export const calculateBreakdown = (
    goldPrice: number,
    itemPrice: number,
    weight: number,
    vatPercentage: number
): BreakdownResult => {
    if (goldPrice > 0 && itemPrice > 0 && weight > 0) {
        const priceNoVat = itemPrice / (1 + vatPercentage / 100);
        const vatAmount = itemPrice - priceNoVat;
        const rawGoldCost = weight * goldPrice;
        const totalMaking = priceNoVat - rawGoldCost;
        const makingPerGram = totalMaking / weight;

        return {
            vatAmount,
            priceNoVat,
            rawGoldCost,
            totalMaking,
            makingPerGram
        };
    }
    return {
        vatAmount: 0,
        priceNoVat: 0,
        rawGoldCost: 0,
        totalMaking: 0,
        makingPerGram: 0
    };
};

export interface EstimatorResult {
    rawGoldCost: number;
    totalMaking: number;
    vatAmount: number;
    totalPrice: number;
}

export const calculateEstimator = (
    goldPrice: number,
    weight: number,
    makingPerGram: number,
    vatPercentage: number
): EstimatorResult => {
    if (goldPrice > 0 && weight > 0) {
        const rawGoldCost = weight * goldPrice;
        const totalMaking = weight * makingPerGram;
        const priceNoVat = rawGoldCost + totalMaking;
        const vatAmount = priceNoVat * (vatPercentage / 100);
        const totalPrice = priceNoVat + vatAmount;

        return {
            rawGoldCost,
            totalMaking,
            vatAmount,
            totalPrice
        };
    }
    return {
        rawGoldCost: 0,
        totalMaking: 0,
        vatAmount: 0,
        totalPrice: 0
    };
};

export interface BudgetResult {
    maxWeight: number;
    priceNoVat: number;
    vatAmount: number;
    rawGoldCost: number;
    totalMaking: number;
    costPerGramInclVat: number;
}

export const calculateBudget = (
    goldPrice: number,
    budget: number,
    makingPerGram: number,
    vatPercentage: number
): BudgetResult => {
    const safeMaking = Math.max(0, makingPerGram);
    const basePerGram = goldPrice + safeMaking;
    const vatMultiplier = 1 + Math.max(0, vatPercentage) / 100;
    const costPerGramInclVat = basePerGram * vatMultiplier;

    if (goldPrice > 0 && budget > 0 && costPerGramInclVat > 0) {
        const maxWeight = budget / costPerGramInclVat;
        const priceNoVat = budget / vatMultiplier;
        const vatAmount = budget - priceNoVat;
        const rawGoldCost = maxWeight * goldPrice;
        const totalMaking = maxWeight * safeMaking;

        return {
            maxWeight,
            priceNoVat,
            vatAmount,
            rawGoldCost,
            totalMaking,
            costPerGramInclVat
        };
    }

    return {
        maxWeight: 0,
        priceNoVat: 0,
        vatAmount: 0,
        rawGoldCost: 0,
        totalMaking: 0,
        costPerGramInclVat
    };
};

export const formatCurrency = (num: number): string => {
    return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export interface DealRating {
    tier: 'great' | 'fair' | 'premium' | 'high';
    label: string;
    subtext: string;
    color: string;
    bgColor: string;
    borderColor: string;
}

// Market tiers based on typical making charges per region/currency
export interface MakingTier {
    name: string;
    nameAr: string;
    value: number;
    color: string;
}

export const getMakingTiers = (currency: string): MakingTier[] => {
    if (['BHD', 'KWD', 'OMR'].includes(currency)) {
        return [
            { name: 'Simple', nameAr: 'بسيطة', value: 1.5, color: '#10B981' },
            { name: 'Standard', nameAr: 'متوسطة', value: 2.5, color: '#38BDF8' },
            { name: 'Detailed', nameAr: 'متقنة', value: 4.0, color: '#E5A93B' },
            { name: 'Luxury', nameAr: 'فاخرة', value: 6.0, color: '#F87171' },
        ];
    }
    if (['USD', 'EUR'].includes(currency)) {
        return [
            { name: 'Simple', nameAr: 'بسيطة', value: 5, color: '#10B981' },
            { name: 'Standard', nameAr: 'متوسطة', value: 10, color: '#38BDF8' },
            { name: 'Detailed', nameAr: 'متقنة', value: 18, color: '#E5A93B' },
            { name: 'Luxury', nameAr: 'فاخرة', value: 30, color: '#F87171' },
        ];
    }
    // SAR, AED, QAR, etc.
    return [
        { name: 'Simple', nameAr: 'بسيطة', value: 15, color: '#10B981' },
        { name: 'Standard', nameAr: 'متوسطة', value: 25, color: '#38BDF8' },
        { name: 'Detailed', nameAr: 'متقنة', value: 40, color: '#E5A93B' },
        { name: 'Luxury', nameAr: 'فاخرة', value: 60, color: '#F87171' },
    ];
};

export interface MarketBenchmark {
    tier: MakingTier;
    deviation: number;   // % above or below the standard tier
    isAbove: boolean;
}

export const getMarketBenchmark = (makingPerGram: number, currency: string): MarketBenchmark | null => {
    if (makingPerGram <= 0) return null;
    const tiers = getMakingTiers(currency);
    const standard = tiers[1]; // "Standard" tier as benchmark
    const deviation = ((makingPerGram - standard.value) / standard.value) * 100;
    return {
        tier: standard,
        deviation: Math.round(deviation),
        isAbove: deviation > 0
    };
};

export const getDealRating = (
    makingPerGram: number,
    goldPrice: number,
    language: 'en' | 'ar' = 'en'
): DealRating | null => {
    if (makingPerGram <= 0 || goldPrice <= 0) return null;
    const ratio = makingPerGram / goldPrice;
    const isAr = language === 'ar';

    if (ratio <= 0.08) {
        return {
            tier: 'great',
            label: isAr ? 'صفقة ممتازة · مصنعية منخفضة' : 'Great Deal (Very Low Making)',
            subtext: isAr ? 'أقل من ٨٪ من قيمة الذهب' : '<8% of raw gold spot price',
            color: '#34D399',
            bgColor: 'rgba(16, 185, 129, 0.14)',
            borderColor: 'rgba(52, 211, 153, 0.35)'
        };
    } else if (ratio <= 0.16) {
        return {
            tier: 'fair',
            label: isAr ? 'سعر عادل · متوسط السوق' : 'Fair Price (Market Average)',
            subtext: isAr ? 'مصنعية قياسية ومتداولة' : 'Standard competitive jeweler rate',
            color: '#38BDF8',
            bgColor: 'rgba(56, 189, 248, 0.14)',
            borderColor: 'rgba(56, 189, 248, 0.35)'
        };
    } else if (ratio <= 0.25) {
        return {
            tier: 'premium',
            label: isAr ? 'شغل متقن · تصميم خاص' : 'Premium / Intricate Craft',
            subtext: isAr ? 'مناسب للقطع الدقيقة والأحجار' : 'Typical for detailed or designer work',
            color: '#E5A93B',
            bgColor: 'rgba(229, 169, 59, 0.14)',
            borderColor: 'rgba(229, 169, 59, 0.35)'
        };
    } else {
        return {
            tier: 'high',
            label: isAr ? 'مصنعية مرتفعة · يُنصح بالتفاوض' : 'High Making (Negotiate)',
            subtext: isAr ? 'أعلى من ٢٥٪ — اطلب تخفيضاً من البائع' : '>25% — recommend asking for a discount',
            color: '#F87171',
            bgColor: 'rgba(248, 113, 113, 0.14)',
            borderColor: 'rgba(248, 113, 113, 0.35)'
        };
    }
};

export interface PriceImpactResult {
    baseGoldPrice: number;
    newGoldPrice: number;
    goldDeltaPerGram: number;
    goldChangePct: number;
    baseTotalPrice: number;
    newTotalPrice: number;
    totalPriceDelta: number;
    totalPriceChangePct: number;
    baseRawGold: number;
    newRawGold: number;
    rawGoldDelta: number;
    baseVat: number;
    newVat: number;
    vatDelta: number;
    totalMaking: number;
    effectivePassThroughRatio: number;
    baseMaxWeight: number;
    newMaxWeight: number;
    weightDelta: number;
    weightChangePct: number;
    referencePurchasePrice: number;
    breakEvenGoldPrice: number;
    breakEvenRisePct: number;
    resaleNetGain: number;
    resaleNetGainPct: number;
}

export const calculatePriceImpact = (
    baseGoldPrice: number,
    newGoldPrice: number,
    weight: number,
    makingPerGram: number,
    vatPercentage: number,
    budget: number = 0,
    purchasePrice: number = 0
): PriceImpactResult => {
    const safeBase = Math.max(0, baseGoldPrice);
    const safeNew = Math.max(0, newGoldPrice);
    const safeWeight = Math.max(0, weight);
    const safeMaking = Math.max(0, makingPerGram);
    const safeVat = Math.max(0, vatPercentage);

    const goldDeltaPerGram = safeNew - safeBase;
    const goldChangePct = safeBase > 0 ? (goldDeltaPerGram / safeBase) * 100 : 0;

    const baseEst = calculateEstimator(safeBase, safeWeight, safeMaking, safeVat);
    const newEst = calculateEstimator(safeNew, safeWeight, safeMaking, safeVat);

    const totalPriceDelta = newEst.totalPrice - baseEst.totalPrice;
    const totalPriceChangePct = baseEst.totalPrice > 0 ? (totalPriceDelta / baseEst.totalPrice) * 100 : 0;
    const rawGoldDelta = newEst.rawGoldCost - baseEst.rawGoldCost;
    const vatDelta = newEst.vatAmount - baseEst.vatAmount;

    const effectivePassThroughRatio = Math.abs(goldChangePct) > 0.001
        ? totalPriceChangePct / goldChangePct
        : (safeBase > 0 && (safeBase + safeMaking) > 0 ? safeBase / (safeBase + safeMaking) : 1);

    const baseBudget = calculateBudget(safeBase, budget, safeMaking, safeVat);
    const newBudget = calculateBudget(safeNew, budget, safeMaking, safeVat);
    const weightDelta = newBudget.maxWeight - baseBudget.maxWeight;
    const weightChangePct = baseBudget.maxWeight > 0 ? (weightDelta / baseBudget.maxWeight) * 100 : 0;

    const referencePurchasePrice = purchasePrice > 0 ? purchasePrice : baseEst.totalPrice;
    const breakEvenGoldPrice = safeWeight > 0 && referencePurchasePrice > 0
        ? referencePurchasePrice / safeWeight
        : 0;
    const breakEvenRisePct = safeBase > 0 && breakEvenGoldPrice > 0
        ? ((breakEvenGoldPrice - safeBase) / safeBase) * 100
        : 0;

    const resaleNetGain = newEst.rawGoldCost - referencePurchasePrice;
    const resaleNetGainPct = referencePurchasePrice > 0
        ? (resaleNetGain / referencePurchasePrice) * 100
        : 0;

    return {
        baseGoldPrice: safeBase,
        newGoldPrice: safeNew,
        goldDeltaPerGram,
        goldChangePct,
        baseTotalPrice: baseEst.totalPrice,
        newTotalPrice: newEst.totalPrice,
        totalPriceDelta,
        totalPriceChangePct,
        baseRawGold: baseEst.rawGoldCost,
        newRawGold: newEst.rawGoldCost,
        rawGoldDelta,
        baseVat: baseEst.vatAmount,
        newVat: newEst.vatAmount,
        vatDelta,
        totalMaking: baseEst.totalMaking,
        effectivePassThroughRatio,
        baseMaxWeight: baseBudget.maxWeight,
        newMaxWeight: newBudget.maxWeight,
        weightDelta,
        weightChangePct,
        referencePurchasePrice,
        breakEvenGoldPrice,
        breakEvenRisePct,
        resaleNetGain,
        resaleNetGainPct,
    };
};

export interface SensitivityPoint {
    pctChange: number;
    label: string;
    goldPrice: number;
    totalPrice: number;
    totalPriceDelta: number;
    rawGoldValue: number;
    maxWeight: number;
    resaleNetGain: number;
}

export const buildSensitivityCurve = (
    baseGoldPrice: number,
    weight: number,
    makingPerGram: number,
    vatPercentage: number,
    budget: number = 0,
    purchasePrice: number = 0,
    percentages: number[] = [-25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25]
): SensitivityPoint[] => {
    const baseEst = calculateEstimator(baseGoldPrice, weight, makingPerGram, vatPercentage);
    const refPurchase = purchasePrice > 0 ? purchasePrice : baseEst.totalPrice;

    return percentages.map((pctChange) => {
        const simulatedGoldPrice = Math.max(0, baseGoldPrice * (1 + pctChange / 100));
        const est = calculateEstimator(simulatedGoldPrice, weight, makingPerGram, vatPercentage);
        const bud = calculateBudget(simulatedGoldPrice, budget, makingPerGram, vatPercentage);

        return {
            pctChange,
            label: `${pctChange > 0 ? '+' : ''}${pctChange}%`,
            goldPrice: simulatedGoldPrice,
            totalPrice: est.totalPrice,
            totalPriceDelta: est.totalPrice - baseEst.totalPrice,
            rawGoldValue: est.rawGoldCost,
            maxWeight: bud.maxWeight,
            resaleNetGain: est.rawGoldCost - refPurchase,
        };
    });
};

