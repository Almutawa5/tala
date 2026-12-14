import React, { useState, useMemo, useEffect } from 'react';
import {
    TrendingUp,
    TrendingDown,
    RotateCcw,
    Sparkles,
    Scale,
    Wallet,
    Check,
    ArrowRight,
    X,
    Gem,
    Layers,
    Wrench,
    Play
} from 'lucide-react';
import {
    calculatePriceImpact,
    buildSensitivityCurve,
    formatCurrency,
    getMakingTiers
} from '../utils/calculations';
import { translations } from '../utils/translations';
import { Settings } from '../hooks/useSettings';

interface SharedInputs {
    goldPrice: number;
    itemPrice: number;
    weight: number;
    makingPerGram: number;
    stoneWeight: number;
    budget: number;
    photo?: string;
}

interface PriceImpactViewProps {
    settings: Settings;
    livePrice: number;
    sharedInputs: SharedInputs;
    setSharedInputs: React.Dispatch<React.SetStateAction<SharedInputs>>;
    pendingSimPrice?: number | null;
    onConsumePendingSim?: () => void;
    onStartTour?: () => void;
}

type SimpleMode = 'buy' | 'budget';

const QUICK_SHIFTS = [-10, -5, 0, 5, 10];

const PriceImpactView: React.FC<PriceImpactViewProps> = ({
    settings,
    livePrice,
    sharedInputs,
    setSharedInputs,
    pendingSimPrice = null,
    onConsumePendingSim,
    onStartTour
}) => {
    const t = translations[settings.language];
    const isRtl = settings.language === 'ar';
    const curr = settings.currency;
    const calcMode = settings.calcMode || 'quick';

    // Default to 'budget' if the user already filled a budget without a piece weight
    const [viewMode, setViewMode] = useState<SimpleMode>(() =>
        sharedInputs.weight <= 0 && sharedInputs.budget > 0 ? 'budget' : 'buy'
    );
    const [pctShift, setPctShift] = useState<number>(5);
    const [customSimPrice, setCustomSimPrice] = useState<number | null>(null);
    const [isEditingBase, setIsEditingBase] = useState(false);
    const [baseDraft, setBaseDraft] = useState('');
    const [isEditingSim, setIsEditingSim] = useState(false);
    const [simDraft, setSimDraft] = useState('');
    const [appliedFlash, setAppliedFlash] = useState(false);

    useEffect(() => {
        if (pendingSimPrice !== null && pendingSimPrice > 0) {
            const rounded = Math.round(pendingSimPrice * 100) / 100;
            setCustomSimPrice(rounded);
            setIsEditingSim(false);
            setSimDraft(String(rounded));
            onConsumePendingSim?.();
        }
    }, [pendingSimPrice, onConsumePendingSim]);

    const baseGoldPrice = sharedInputs.goldPrice > 0
        ? sharedInputs.goldPrice
        : (livePrice > 0 ? Math.ceil(livePrice * 100) / 100 : 0);

    const simulatedGoldPrice = customSimPrice !== null
        ? Math.max(0, customSimPrice)
        : Math.max(0, Math.round(baseGoldPrice * (1 + pctShift / 100) * 100) / 100);

    const effectivePctShift = customSimPrice !== null
        ? (baseGoldPrice > 0 ? ((customSimPrice - baseGoldPrice) / baseGoldPrice) * 100 : 0)
        : pctShift;

    const effectiveWeight = calcMode === 'detailed'
        ? Math.max(0, sharedInputs.weight - (sharedInputs.stoneWeight || 0))
        : sharedInputs.weight;

    const impact = useMemo(() => calculatePriceImpact(
        baseGoldPrice,
        simulatedGoldPrice,
        effectiveWeight,
        sharedInputs.makingPerGram,
        settings.vatPercentage,
        sharedInputs.budget,
        0
    ), [
        baseGoldPrice,
        simulatedGoldPrice,
        effectiveWeight,
        sharedInputs.makingPerGram,
        settings.vatPercentage,
        sharedInputs.budget
    ]);

    const guideRows = useMemo(() => {
        if (baseGoldPrice <= 0) return [];
        return buildSensitivityCurve(
            baseGoldPrice,
            effectiveWeight,
            sharedInputs.makingPerGram,
            settings.vatPercentage,
            sharedInputs.budget,
            0,
            QUICK_SHIFTS
        );
    }, [
        baseGoldPrice,
        effectiveWeight,
        sharedInputs.makingPerGram,
        settings.vatPercentage,
        sharedInputs.budget
    ]);

    const handleChangeInput = (field: keyof SharedInputs, value: string) => {
        setSharedInputs(prev => ({ ...prev, [field]: parseFloat(value) || 0 }));
    };

    const handleClearInput = (field: keyof SharedInputs) => {
        setSharedInputs(prev => ({ ...prev, [field]: 0 }));
    };

    const handleBaseGoldPriceInput = (valStr: string) => {
        setBaseDraft(valStr);
        const nextBase = parseFloat(valStr);
        setSharedInputs(prev => ({
            ...prev,
            goldPrice: !isNaN(nextBase) && nextBase >= 0 ? nextBase : 0
        }));
    };

    const handleUseLive = () => {
        if (livePrice > 0) {
            const roundedPrice = Math.ceil(livePrice * 100) / 100;
            setIsEditingBase(false);
            setBaseDraft(String(roundedPrice));
            setSharedInputs(prev => ({ ...prev, goldPrice: roundedPrice }));
        }
    };

    const handleSelectPctShift = (nextPct: number) => {
        setCustomSimPrice(null);
        setIsEditingSim(false);
        setPctShift(nextPct);
    };

    const handleNewGoldPriceInput = (valStr: string) => {
        setSimDraft(valStr);
        if (valStr.trim() === '') {
            setCustomSimPrice(0);
            return;
        }
        const nextPrice = parseFloat(valStr);
        if (!isNaN(nextPrice) && nextPrice >= 0) {
            setCustomSimPrice(nextPrice);
        }
    };

    const handleUseThisGoldPrice = () => {
        if (simulatedGoldPrice <= 0 || Math.abs(effectivePctShift) < 0.05) return;
        setSharedInputs(prev => ({ ...prev, goldPrice: simulatedGoldPrice }));
        setCustomSimPrice(null);
        setIsEditingSim(false);
        setPctShift(0);
        setAppliedFlash(true);
        setTimeout(() => setAppliedFlash(false), 2000);
    };

    const makingTiers = getMakingTiers(curr);
    const hasData = viewMode === 'buy'
        ? baseGoldPrice > 0 && effectiveWeight > 0
        : baseGoldPrice > 0 && sharedInputs.budget > 0;

    const isRise = effectivePctShift > 0.05;
    const isDrop = effectivePctShift < -0.05;

    // Plain-language summary values for the dark Verdict card
    let heroValue = '—';
    let todayStr = '—';
    let newStr = '—';
    let diffStr = '—';
    let plainSummary = t.sameAsToday;
    let diffColor = '#9B988F';

    if (viewMode === 'buy' && hasData) {
        heroValue = formatCurrency(impact.newTotalPrice);
        todayStr = `${curr} ${formatCurrency(impact.baseTotalPrice)}`;
        newStr = `${curr} ${formatCurrency(impact.newTotalPrice)}`;
        const absDiff = formatCurrency(Math.abs(impact.totalPriceDelta));
        if (impact.totalPriceDelta > 0.005) {
            diffStr = `+${curr} ${absDiff}`;
            plainSummary = `${curr} ${absDiff} ${t.costsMore} (+${Math.abs(impact.totalPriceChangePct).toFixed(1)}%)`;
            diffColor = '#F87171';
        } else if (impact.totalPriceDelta < -0.005) {
            diffStr = `-${curr} ${absDiff}`;
            plainSummary = `${curr} ${absDiff} ${t.savesAmount} (-${Math.abs(impact.totalPriceChangePct).toFixed(1)}%)`;
            diffColor = '#34D399';
        } else {
            diffStr = `${curr} 0.00`;
            diffColor = '#2DD4BF';
        }
    } else if (viewMode === 'budget' && hasData) {
        const unit = isRtl ? 'جم' : 'g';
        heroValue = impact.newMaxWeight.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        todayStr = `${impact.baseMaxWeight.toFixed(2)} ${unit}`;
        newStr = `${impact.newMaxWeight.toFixed(2)} ${unit}`;
        const absDiff = Math.abs(impact.weightDelta).toFixed(2);
        if (impact.weightDelta > 0.005) {
            diffStr = `+${absDiff} ${unit}`;
            plainSummary = `${absDiff} ${unit} ${t.buysMore} (+${Math.abs(impact.weightChangePct).toFixed(1)}%)`;
            diffColor = '#34D399';
        } else if (impact.weightDelta < -0.005) {
            diffStr = `-${absDiff} ${unit}`;
            plainSummary = `${absDiff} ${unit} ${t.buysLess} (-${Math.abs(impact.weightChangePct).toFixed(1)}%)`;
            diffColor = '#F87171';
        } else {
            diffStr = `0.00 ${unit}`;
            diffColor = '#2DD4BF';
        }
    }

    const formatShiftLabel = (pct: number) => {
        if (pct === 0) return t.todayLabel;
        const abs = Math.abs(pct);
        return pct < 0 ? `${t.dropLabel} ${abs}%` : `${t.riseLabel} ${abs}%`;
    };

    const spotDiffPct = livePrice > 0 && baseGoldPrice > 0
        ? ((baseGoldPrice - livePrice) / livePrice) * 100
        : 0;

    return (
        <div id="impact-view" className={`flex flex-col lg:flex-row h-full gap-0 ${isRtl ? 'lg:flex-row-reverse' : ''}`}>
            {/* ── RESULTS PANEL (Top on Mobile, Right on Desktop) ── */}
            <div
                id="impact-results-card"
                className="order-first lg:order-2 lg:w-[45%] flex flex-col justify-between overflow-hidden"
                style={{
                    background: 'var(--verdict-bg)',
                    borderTop: '2px solid rgba(229, 169, 59, 0.35)'
                }}
            >
                <div className="p-4 sm:p-8 lg:p-10 flex-1 space-y-4">
                    {/* Header + Reset */}
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-widest mb-0.5 text-[#9B988F]">
                                {t.impactVerdictLabel}
                            </p>
                            <p className="text-xs text-white/60 truncate">
                                {isRtl
                                    ? `سعر الذهب: ${curr} ${formatCurrency(simulatedGoldPrice)}/جم`
                                    : `At ${curr} ${formatCurrency(simulatedGoldPrice)}/g`}
                                {Math.abs(effectivePctShift) >= 0.1 && (
                                    <span className="font-numbers"> ({effectivePctShift > 0 ? '+' : ''}{effectivePctShift.toFixed(1)}%)</span>
                                )}
                            </p>
                        </div>

                        {Math.abs(effectivePctShift) >= 0.1 && (
                            <button
                                type="button"
                                onClick={() => handleSelectPctShift(0)}
                                className="min-h-[36px] px-3 rounded-lg text-xs font-bold transition-all active:scale-95 border whitespace-nowrap"
                                style={{
                                    background: 'var(--verdict-surface)',
                                    borderColor: 'var(--verdict-border)',
                                    color: 'rgba(255,255,255,0.85)'
                                }}
                            >
                                {t.resetToToday}
                            </button>
                        )}
                    </div>

                    {/* Simple 2-Option Mode Switcher */}
                    <div
                        id="impact-mode-tabs"
                        className="grid grid-cols-2 gap-1 p-1 rounded-xl border"
                        style={{ background: 'rgba(0,0,0,0.28)', borderColor: 'var(--verdict-border)' }}
                        role="tablist"
                        aria-label="What-if mode"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewMode === 'buy'}
                            onClick={() => setViewMode('buy')}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
                            style={viewMode === 'buy'
                                ? { background: 'var(--primary-vivid)', color: 'var(--primary-ink)' }
                                : { color: 'rgba(255,255,255,0.72)' }
                            }
                        >
                            <Scale size={14} />
                            <span>{t.impactModeBuy}</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewMode === 'budget'}
                            onClick={() => setViewMode('budget')}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
                            style={viewMode === 'budget'
                                ? { background: 'var(--primary-vivid)', color: 'var(--primary-ink)' }
                                : { color: 'rgba(255,255,255,0.72)' }
                            }
                        >
                            <Wallet size={14} />
                            <span>{t.impactModeBudget}</span>
                        </button>
                    </div>

                    {/* Hero Result */}
                    <div className="pt-1">
                        <span className="text-xs font-medium text-white/60 block mb-1">
                            {viewMode === 'buy' ? t.newEstimatedTotal : t.newBuyingPower}
                        </span>
                        <div className="flex items-baseline gap-2 flex-wrap">
                            {viewMode === 'buy' && (
                                <span className="text-lg sm:text-xl font-bold text-[#E5A93B]">{curr}</span>
                            )}
                            <span
                                className="font-numbers text-4xl sm:text-5xl lg:text-6xl font-black leading-none tracking-tight"
                                style={{ color: hasData ? '#F6F5F1' : 'rgba(255,255,255,0.2)' }}
                            >
                                {heroValue}
                            </span>
                            {viewMode === 'budget' && (
                                <span className="text-lg sm:text-xl font-bold text-[#E5A93B]">
                                    {isRtl ? 'جم' : 'g'}
                                </span>
                            )}
                        </div>

                        {hasData ? (
                            <div className="mt-2.5 flex items-center gap-2 text-xs font-bold" style={{ color: diffColor }}>
                                {isRise ? <TrendingUp size={15} /> : isDrop ? <TrendingDown size={15} /> : null}
                                <span className="font-numbers">{plainSummary}</span>
                            </div>
                        ) : (
                            <p className="mt-2.5 text-xs text-white/55">
                                {viewMode === 'buy'
                                    ? (isRtl ? 'أدخل وزن القطعة لترى الفرق.' : 'Enter your piece weight to see the difference.')
                                    : (isRtl ? 'أدخل ميزانيتك لترى كم جراماً تشتري.' : 'Enter your budget to see how many grams you get.')}
                            </p>
                        )}
                    </div>

                    {/* Today vs New Price Comparison */}
                    {hasData && (
                        <div
                            className="p-3.5 rounded-2xl border grid grid-cols-3 gap-2"
                            style={{ background: 'var(--verdict-surface)', borderColor: 'var(--verdict-border)' }}
                        >
                            <div>
                                <span className="text-[10px] text-[#9B988F] block">{t.todayLabel}</span>
                                <span className="font-numbers text-xs sm:text-sm font-bold text-white/90">
                                    {todayStr}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] text-[#9B988F] block">{t.newLabel}</span>
                                <span className="font-numbers text-xs sm:text-sm font-bold text-[#E5A93B]">
                                    {newStr}
                                </span>
                            </div>
                            <div className="text-end">
                                <span className="text-[10px] text-[#9B988F] block">{t.differenceLabel}</span>
                                <span className="font-numbers text-xs sm:text-sm font-black" style={{ color: diffColor }}>
                                    {diffStr}
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Simple 3-line breakdown in Buying mode */}
                    {hasData && viewMode === 'buy' && (
                        <div
                            className="p-3.5 rounded-2xl border space-y-2.5"
                            style={{ background: 'var(--verdict-surface)', borderColor: 'var(--verdict-border)' }}
                        >
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 text-white/65">
                                    <Gem size={13} className="text-[#E5A93B]" />
                                    {t.rawGoldValueShort}
                                </span>
                                <span className="font-numbers font-bold text-white/90">
                                    {curr} {formatCurrency(impact.baseRawGold)} → <span className="text-[#E5A93B]">{curr} {formatCurrency(impact.newRawGold)}</span>
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 text-white/65">
                                    <Wrench size={13} className="text-[#2DD4BF]" />
                                    {t.makingUnchanged}
                                </span>
                                <span className="font-numbers font-bold text-[#2DD4BF]">
                                    {curr} {formatCurrency(impact.totalMaking)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 text-white/65">
                                    <Layers size={13} className="text-white/50" />
                                    {t.vatShort} ({settings.vatPercentage}%)
                                </span>
                                <span className="font-numbers font-bold text-white/90">
                                    {curr} {formatCurrency(impact.baseVat)} → {curr} {formatCurrency(impact.newVat)}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Use This Gold Price button */}
                <div className="p-4 sm:p-5 pt-0">
                    <button
                        type="button"
                        onClick={handleUseThisGoldPrice}
                        disabled={simulatedGoldPrice <= 0 || Math.abs(effectivePctShift) < 0.05}
                        className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-sm font-bold transition-all duration-200 active:scale-[0.98] border disabled:opacity-40"
                        style={{
                            background: appliedFlash ? 'rgba(45, 212, 191, 0.16)' : 'var(--primary-vivid)',
                            borderColor: appliedFlash ? 'rgba(45, 212, 191, 0.4)' : 'transparent',
                            color: appliedFlash ? '#2DD4BF' : 'var(--primary-ink)',
                            cursor: (simulatedGoldPrice <= 0 || Math.abs(effectivePctShift) < 0.05) ? 'not-allowed' : 'pointer'
                        }}
                    >
                        {appliedFlash ? <Check size={16} /> : <ArrowRight size={16} />}
                        <span>{appliedFlash ? t.usedGoldPrice : t.useThisGoldPrice}</span>
                    </button>
                </div>
            </div>

            {/* ── SIMPLE CONTROLS & QUICK GUIDE PANEL ── */}
            <div className="order-2 lg:order-1 lg:w-[55%] p-4 sm:p-8 lg:p-10 space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                        >
                            <TrendingUp size={18} />
                        </div>
                        <div>
                            <h2 className="text-base font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                                {t.impactTitle}
                            </h2>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                {t.impactSubtitle}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 ms-auto flex-wrap">
                        {onStartTour && (
                            <button
                                type="button"
                                onClick={onStartTour}
                                className="min-h-[40px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all active:scale-95 hover:opacity-85 whitespace-nowrap"
                                style={{
                                    background: 'var(--bg-input)',
                                    borderColor: 'var(--border)',
                                    color: 'var(--primary)'
                                }}
                                title={t.pageTourBtn}
                            >
                                <Play size={12} fill="currentColor" />
                                <span className="hidden sm:inline">{t.pageTourBtn}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Step 1: Change the Gold Price ── */}
                <div
                    id="impact-shift-controls"
                    className="rounded-2xl border p-4 space-y-4"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                >
                    {/* Editable Today's Gold Price (Synced with Main Page) */}
                    <div className="space-y-1.5 input-field-group">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <label htmlFor="impact-base-gold" className="input-field-label text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                                {t.todayGoldPrice} ({curr}/{isRtl ? 'جم' : 'g'})
                            </label>
                            {livePrice > 0 && Math.abs(spotDiffPct) >= 0.25 && (
                                <button
                                    type="button"
                                    onClick={handleUseLive}
                                    className="text-xs font-semibold hover:underline flex items-center gap-1"
                                    style={{ color: 'var(--primary)' }}
                                >
                                    <Sparkles size={12} />
                                    <span>{t.useLiveSpot}</span>
                                </button>
                            )}
                        </div>
                        <div className="relative flex items-center rounded-xl input-field-box">
                            <span className="input-field-prefix ps-3.5 font-numbers text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{curr}</span>
                            <input
                                id="impact-base-gold"
                                type="number"
                                inputMode="decimal"
                                onFocus={(e) => {
                                    setIsEditingBase(true);
                                    setBaseDraft(baseGoldPrice > 0 ? String(baseGoldPrice) : '');
                                    e.target.select();
                                }}
                                onBlur={() => setIsEditingBase(false)}
                                value={isEditingBase ? baseDraft : (baseGoldPrice > 0 ? String(baseGoldPrice) : '')}
                                onChange={(e) => handleBaseGoldPriceInput(e.target.value)}
                                placeholder="0.00"
                                className="w-full min-h-[46px] bg-transparent py-2 px-3 text-base font-bold font-numbers outline-none"
                                style={{ color: 'var(--text-primary)' }}
                            />
                        </div>
                    </div>

                    {/* Quick 5-Button Choice */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                            <label htmlFor="impact-pct-slider" className="font-bold" style={{ color: 'var(--text-secondary)' }}>
                                {t.howMuchChange}
                            </label>
                            <span
                                className="font-numbers text-sm font-black"
                                style={{ color: isRise ? '#EF4444' : isDrop ? '#10B981' : 'var(--primary)' }}
                            >
                                {effectivePctShift > 0 ? `+${effectivePctShift.toFixed(1)}%` : `${effectivePctShift.toFixed(1)}%`}
                            </span>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5">
                            {QUICK_SHIFTS.map((preset) => {
                                const isActive = Math.abs(effectivePctShift - preset) < 0.25;
                                return (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => handleSelectPctShift(preset)}
                                        className="min-h-[42px] px-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all active:scale-95 border whitespace-nowrap"
                                        style={isActive
                                            ? { background: 'var(--primary-vivid)', color: 'var(--primary-ink)', borderColor: 'var(--primary-vivid)' }
                                            : { background: 'var(--bg-surface)', color: 'var(--text-primary)', borderColor: 'var(--border)' }
                                        }
                                    >
                                        {preset === 0 ? t.todayLabel : `${preset > 0 ? '+' : ''}${preset}%`}
                                    </button>
                                );
                            })}
                        </div>

                        <input
                            id="impact-pct-slider"
                            type="range"
                            min={-25}
                            max={25}
                            step={0.5}
                            value={Math.max(-25, Math.min(25, effectivePctShift))}
                            onChange={e => handleSelectPctShift(parseFloat(e.target.value))}
                            className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-[#C68A1E] mt-1"
                            style={{ background: 'var(--bg-muted)' }}
                        />
                    </div>

                    {/* Or type exact Expected Gold Price */}
                    <div className="space-y-1.5 input-field-group">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="impact-new-gold" className="input-field-label text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                                {t.newGoldPrice} ({curr}/{isRtl ? 'جم' : 'g'})
                            </label>
                            {Math.abs(effectivePctShift) >= 0.1 && (
                                <button
                                    type="button"
                                    onClick={() => handleSelectPctShift(0)}
                                    className="text-xs font-semibold hover:underline flex items-center gap-1"
                                    style={{ color: 'var(--text-secondary)' }}
                                >
                                    <RotateCcw size={11} />
                                    <span>{t.resetToToday}</span>
                                </button>
                            )}
                        </div>
                        <div className="relative flex items-center rounded-xl input-field-box">
                            <span className="input-field-prefix ps-3.5 font-numbers text-sm font-bold" style={{ color: 'var(--primary)' }}>{curr}</span>
                            <input
                                id="impact-new-gold"
                                type="number"
                                inputMode="decimal"
                                onFocus={(e) => {
                                    setIsEditingSim(true);
                                    setSimDraft(simulatedGoldPrice > 0 ? String(simulatedGoldPrice) : '');
                                    e.target.select();
                                }}
                                onBlur={() => setIsEditingSim(false)}
                                value={isEditingSim ? simDraft : (simulatedGoldPrice > 0 ? String(simulatedGoldPrice) : '')}
                                onChange={e => handleNewGoldPriceInput(e.target.value)}
                                placeholder="0.00"
                                className="w-full min-h-[48px] bg-transparent py-2.5 px-3 text-lg font-bold font-numbers outline-none"
                                style={{ color: 'var(--text-primary)' }}
                            />
                        </div>
                    </div>
                </div>

                {/* ── Step 2: Only the 2 Inputs for the Selected Mode ── */}
                <div id="impact-inputs-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {viewMode === 'buy' ? (
                        <div className="space-y-1.5 input-field-group">
                            <label htmlFor="impact-weight" className="input-field-label text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                                {isRtl ? 'الوزن (بالجرام)' : 'Weight (grams)'}
                            </label>
                            <div className="relative flex items-center rounded-2xl input-field-box">
                                <input
                                    id="impact-weight"
                                    type="number"
                                    inputMode="decimal"
                                    onFocus={e => e.target.select()}
                                    value={sharedInputs.weight || ''}
                                    onChange={e => handleChangeInput('weight', e.target.value)}
                                    placeholder="10.00"
                                    className="w-full min-h-[50px] bg-transparent py-2.5 px-3.5 text-lg font-bold font-numbers outline-none"
                                    style={{ color: 'var(--text-primary)' }}
                                />
                                <span className="input-field-unit me-1 text-xs font-bold px-2 py-1 rounded-lg uppercase" style={{ background: 'var(--bg-muted)', color: 'var(--text-secondary)' }}>
                                    g
                                </span>
                                {sharedInputs.weight > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleClearInput('weight')}
                                        className="min-w-[44px] min-h-[44px] flex items-center justify-center opacity-60 hover:opacity-100"
                                        style={{ color: 'var(--text-secondary)' }}
                                        aria-label="Clear weight"
                                    >
                                        <X size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1.5 input-field-group">
                            <label htmlFor="impact-budget" className="input-field-label text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                                {t.availableBudget}
                            </label>
                            <div className="relative flex items-center rounded-2xl input-field-box">
                                <span className="input-field-prefix ps-3.5 font-numbers text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{curr}</span>
                                <input
                                    id="impact-budget"
                                    type="number"
                                    inputMode="decimal"
                                    onFocus={e => e.target.select()}
                                    value={sharedInputs.budget || ''}
                                    onChange={e => handleChangeInput('budget', e.target.value)}
                                    placeholder={['BHD', 'KWD', 'OMR'].includes(curr) ? '500.00' : '5000.00'}
                                    className="w-full min-h-[50px] bg-transparent py-2.5 px-3 text-lg font-bold font-numbers outline-none"
                                    style={{ color: 'var(--text-primary)' }}
                                />
                                {sharedInputs.budget > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleClearInput('budget')}
                                        className="min-w-[44px] min-h-[44px] flex items-center justify-center opacity-60 hover:opacity-100"
                                        style={{ color: 'var(--text-secondary)' }}
                                        aria-label="Clear budget"
                                    >
                                        <X size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Making Charge / g */}
                    <div className="space-y-1.5 input-field-group">
                        <label htmlFor="impact-making" className="input-field-label text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                            {t.makingPerGram} ({curr})
                        </label>
                        <div className="relative flex items-center rounded-2xl input-field-box">
                            <span className="input-field-prefix ps-3.5 font-numbers text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{curr}</span>
                            <input
                                id="impact-making"
                                type="number"
                                inputMode="decimal"
                                onFocus={e => e.target.select()}
                                value={sharedInputs.makingPerGram || ''}
                                onChange={e => handleChangeInput('makingPerGram', e.target.value)}
                                placeholder={String(makingTiers[1].value)}
                                className="w-full min-h-[50px] bg-transparent py-2.5 px-3 text-lg font-bold font-numbers outline-none"
                                style={{ color: 'var(--text-primary)' }}
                            />
                            {sharedInputs.makingPerGram > 0 && (
                                <button
                                    type="button"
                                    onClick={() => handleClearInput('makingPerGram')}
                                    className="min-w-[44px] min-h-[44px] flex items-center justify-center opacity-60 hover:opacity-100"
                                    style={{ color: 'var(--text-secondary)' }}
                                    aria-label="Clear making"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* ── Quick Price Guide (5 simple rows) ── */}
                {guideRows.length > 0 && hasData && (
                    <div
                        className="rounded-2xl border overflow-hidden"
                        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b" style={{ borderColor: 'var(--border)' }}>
                            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                                {t.quickPriceGuide}
                            </span>
                            <span className="text-[11px] opacity-70" style={{ color: 'var(--text-secondary)' }}>
                                {t.quickPriceGuideHint}
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-xs sm:text-sm">
                                <thead>
                                    <tr className="border-b text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                        <th className="py-2.5 px-3.5 text-start font-bold">{t.colIfGold}</th>
                                        <th className="py-2.5 px-3.5 text-end font-bold">{t.colGoldRate}</th>
                                        <th className="py-2.5 px-3.5 text-end font-bold">
                                            {viewMode === 'buy' ? t.colTotalPrice : t.colGramsYouGet}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {guideRows.map((row) => {
                                        const isSelected = Math.abs(effectivePctShift - row.pctChange) < 0.25;
                                        return (
                                            <tr
                                                key={row.pctChange}
                                                onClick={() => handleSelectPctShift(row.pctChange)}
                                                className="border-b last:border-b-0 cursor-pointer transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                                                style={{
                                                    borderColor: 'var(--border)',
                                                    background: isSelected ? 'var(--primary-soft)' : undefined
                                                }}
                                            >
                                                <td
                                                    className="py-3 px-3.5 font-bold whitespace-nowrap"
                                                    style={{
                                                        color: isSelected
                                                            ? 'var(--primary)'
                                                            : row.pctChange > 0
                                                                ? '#EF4444'
                                                                : row.pctChange < 0
                                                                    ? '#10B981'
                                                                    : 'var(--text-primary)'
                                                    }}
                                                >
                                                    {formatShiftLabel(row.pctChange)}
                                                </td>
                                                <td className="py-3 px-3.5 text-end font-numbers font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                    {curr} {formatCurrency(row.goldPrice)}
                                                </td>
                                                <td className="py-3 px-3.5 text-end font-numbers font-bold" style={{ color: 'var(--text-primary)' }}>
                                                    {viewMode === 'buy'
                                                        ? `${curr} ${formatCurrency(row.totalPrice)}`
                                                        : `${row.maxWeight.toFixed(2)} ${isRtl ? 'جم' : 'g'}`}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PriceImpactView;
