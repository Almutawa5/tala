import React, { useState, useEffect, useMemo } from 'react';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
} from 'recharts';
import { TrendingUp, TrendingDown, RefreshCw, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useGoldHistory, HistoryRange } from '../hooks/useGoldHistory';
import { formatCurrency } from '../utils/calculations';
import { translations, Language } from '../utils/translations';

interface GoldHistoryChartProps {
    currency: string;
    activeKarat: string;
    language: Language;
    getSpotPrice: (currency?: string, karat?: string) => number;
    onSimulatePrice?: (pricePerGram: number, karat: string) => void;
}

const KARATS = ['18', '21', '22', '24'] as const;

const GoldHistoryChart: React.FC<GoldHistoryChartProps> = ({
    currency,
    activeKarat,
    language,
    getSpotPrice,
    onSimulatePrice,
}) => {
    const t = translations[language];
    const isRtl = language === 'ar';
    const unit = isRtl ? 'جم' : 'g';

    const [range, setRange] = useState<HistoryRange>('1m');
    const [chartKarat, setChartKarat] = useState<string>(activeKarat);

    useEffect(() => {
        setChartKarat(activeKarat);
    }, [activeKarat]);

    const { loadingRange, errorRange, loadRange, getSeries } = useGoldHistory();

    const handleRangeChange = (nextRange: HistoryRange) => {
        setRange(nextRange);
        void loadRange(nextRange);
    };

    const liveSpotForChartKarat = getSpotPrice(currency, chartKarat);

    const series = useMemo(
        () => getSeries(range, currency, chartKarat, language, liveSpotForChartKarat),
        [getSeries, range, currency, chartKarat, language, liveSpotForChartKarat]
    );

    const stats = useMemo(() => {
        if (series.length === 0) return null;
        const first = series[0].pricePerGram;
        const last = series[series.length - 1].pricePerGram;
        let high = series[0];
        let low = series[0];
        for (const pt of series) {
            if (pt.pricePerGram > high.pricePerGram) high = pt;
            if (pt.pricePerGram < low.pricePerGram) low = pt;
        }
        const delta = last - first;
        const deltaPct = first > 0 ? (delta / first) * 100 : 0;
        return { first, last, high, low, delta, deltaPct };
    }, [series]);

    const ranges: { id: HistoryRange; label: string }[] = [
        { id: '7d', label: t.historyRange7d },
        { id: '1m', label: t.historyRange1m },
        { id: '3m', label: t.historyRange3m },
        { id: '1y', label: t.historyRange1y },
    ];

    const isLoading = loadingRange === range && series.length === 0;
    const hasError = errorRange === range && series.length === 0;
    const isPositive = (stats?.delta ?? 0) >= 0;

    return (
        <section
            id="trends-view"
            className="p-4 sm:p-8 lg:p-10 space-y-6"
            style={{
                background: 'var(--bg-surface)',
                borderTop: '2px solid rgba(229, 169, 59, 0.35)'
            }}
        >
            {/* Header & Range Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                    >
                        {isPositive ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                    </div>
                    <div>
                        <h3 className="text-base font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                            {t.historyTrendTitle} ({chartKarat}K)
                        </h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {t.historyTrendSubtitle} · {currency}/{unit}
                        </p>
                    </div>
                </div>

                {/* Range Tabs */}
                <div
                    className="p-1 rounded-xl border flex items-center gap-1 self-start sm:self-auto"
                    style={{ background: 'var(--bg-muted)', borderColor: 'var(--border)' }}
                    role="group"
                    aria-label={t.historyTrendTitle}
                >
                    {ranges.map((r) => {
                        const isActive = range === r.id;
                        return (
                            <button
                                key={r.id}
                                type="button"
                                onClick={() => handleRangeChange(r.id)}
                                className="min-h-[36px] px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap"
                                style={isActive
                                    ? { background: 'var(--primary-vivid)', color: 'var(--primary-ink)', boxShadow: '0 1px 3px rgba(0,0,0,0.12)' }
                                    : { color: 'var(--text-secondary)' }
                                }
                            >
                                {r.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Per-Karat Live Selector Strip */}
            <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                    {t.historyAllKaratsToday}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {KARATS.map((k) => {
                        const spot = getSpotPrice(currency, k);
                        const isSelected = chartKarat === k;
                        return (
                            <button
                                key={k}
                                type="button"
                                onClick={() => setChartKarat(k)}
                                className="p-2.5 sm:p-3 rounded-2xl border text-start transition-all active:scale-[0.98]"
                                style={{
                                    background: isSelected ? 'var(--primary-soft)' : 'var(--bg-input)',
                                    borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                                }}
                                aria-pressed={isSelected}
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className="font-numbers text-xs font-extrabold"
                                        style={{ color: isSelected ? 'var(--primary)' : 'var(--text-secondary)' }}
                                    >
                                        {k}K
                                    </span>
                                    {k === activeKarat && (
                                        <span
                                            className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                                            style={{ background: 'var(--bg-surface)', color: 'var(--primary)' }}
                                        >
                                            {isRtl ? 'المختار' : 'Active'}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1 font-numbers text-sm sm:text-base font-black" style={{ color: 'var(--text-primary)' }}>
                                    {spot > 0 ? `${formatCurrency(spot)} ` : '—'}
                                    <span className="text-[11px] font-semibold opacity-70">{currency}/{unit}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Period Summary Stats */}
            {stats && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div
                        className="p-3 rounded-2xl border flex items-center justify-between gap-2"
                        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                        <div>
                            <span className="text-[11px] font-semibold block" style={{ color: 'var(--text-secondary)' }}>
                                {t.historyPeriodChange}
                            </span>
                            <span
                                className="font-numbers text-sm sm:text-base font-black"
                                style={{ color: isPositive ? '#10B981' : '#EF4444' }}
                            >
                                {isPositive ? '+' : '-'}{formatCurrency(Math.abs(stats.delta))} {currency}/{unit}
                            </span>
                        </div>
                        <span
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-xs font-numbers font-bold"
                            style={{
                                background: isPositive ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                                color: isPositive ? '#10B981' : '#EF4444',
                            }}
                        >
                            {isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                            {Math.abs(stats.deltaPct).toFixed(1)}%
                        </span>
                    </div>

                    <div
                        className="p-3 rounded-2xl border flex items-center justify-between gap-2"
                        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                        <div>
                            <span className="text-[11px] font-semibold block" style={{ color: 'var(--text-secondary)' }}>
                                {t.historyPeriodHigh}
                            </span>
                            <span className="font-numbers text-sm sm:text-base font-black" style={{ color: 'var(--text-primary)' }}>
                                {formatCurrency(stats.high.pricePerGram)} {currency}/{unit}
                            </span>
                        </div>
                        {onSimulatePrice && (
                            <button
                                type="button"
                                onClick={() => onSimulatePrice(stats.high.pricePerGram, chartKarat)}
                                className="min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold border transition-all active:scale-95 whitespace-nowrap"
                                style={{
                                    background: 'var(--bg-surface)',
                                    borderColor: 'var(--border)',
                                    color: 'var(--primary)',
                                }}
                            >
                                {t.historySimulateHigh}
                            </button>
                        )}
                    </div>

                    <div
                        className="p-3 rounded-2xl border flex items-center justify-between gap-2"
                        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                        <div>
                            <span className="text-[11px] font-semibold block" style={{ color: 'var(--text-secondary)' }}>
                                {t.historyPeriodLow}
                            </span>
                            <span className="font-numbers text-sm sm:text-base font-black" style={{ color: 'var(--text-primary)' }}>
                                {formatCurrency(stats.low.pricePerGram)} {currency}/{unit}
                            </span>
                        </div>
                        {onSimulatePrice && (
                            <button
                                type="button"
                                onClick={() => onSimulatePrice(stats.low.pricePerGram, chartKarat)}
                                className="min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold border transition-all active:scale-95 whitespace-nowrap"
                                style={{
                                    background: 'var(--bg-surface)',
                                    borderColor: 'var(--border)',
                                    color: 'var(--craft-accent)',
                                }}
                            >
                                {t.historySimulateLow}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Chart Area */}
            <div
                className="rounded-2xl border p-3 sm:p-4"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
            >
                {isLoading ? (
                    <div className="h-[220px] flex items-center justify-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                        <RefreshCw size={15} className="animate-spin" style={{ color: 'var(--primary)' }} />
                        <span>{t.loading}</span>
                    </div>
                ) : hasError ? (
                    <div className="h-[220px] flex flex-col items-center justify-center gap-3 text-center">
                        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                            {t.historyChartError}
                        </p>
                        <button
                            type="button"
                            onClick={() => void loadRange(range, true)}
                            className="min-h-[38px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 border"
                            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--primary)' }}
                        >
                            <RefreshCw size={13} />
                            <span>{t.historyChartRetry}</span>
                        </button>
                    </div>
                ) : (
                    <div className="h-[250px] sm:h-[300px] w-full" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={series} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id={`goldHistGrad-${chartKarat}`} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#E5A93B" stopOpacity={0.32} />
                                        <stop offset="95%" stopColor="#E5A93B" stopOpacity={0.02} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                <XAxis
                                    dataKey="label"
                                    tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                                    axisLine={false}
                                    tickLine={false}
                                    minTickGap={24}
                                />
                                <YAxis
                                    domain={[
                                        (dataMin: number) => Math.max(0, Math.floor((dataMin * 0.992) * 100) / 100),
                                        (dataMax: number) => Math.ceil((dataMax * 1.008) * 100) / 100,
                                    ]}
                                    tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={54}
                                    tickFormatter={(v: number) => formatCurrency(v)}
                                />
                                <Tooltip
                                    content={({ active, payload }) => {
                                        if (!active || !payload || !payload[0]) return null;
                                        const pt = payload[0].payload as { date: string; label: string; pricePerGram: number };
                                        const basePrice = series[0]?.pricePerGram || pt.pricePerGram;
                                        const pct = basePrice > 0 ? ((pt.pricePerGram - basePrice) / basePrice) * 100 : 0;
                                        return (
                                            <div
                                                className="rounded-xl px-3 py-2 shadow-xl border text-xs"
                                                style={{
                                                    background: '#12151E',
                                                    borderColor: 'rgba(229, 169, 59, 0.35)',
                                                    color: '#F6F5F1',
                                                }}
                                            >
                                                <div className="text-[11px] text-[#9B988F] font-numbers">{pt.date}</div>
                                                <div className="font-numbers text-sm font-extrabold text-[#E5A93B] mt-0.5">
                                                    {currency} {formatCurrency(pt.pricePerGram)}/{unit}
                                                </div>
                                                <div
                                                    className="font-numbers text-[11px] font-bold mt-0.5"
                                                    style={{ color: pct >= 0 ? '#34D399' : '#F87171' }}
                                                >
                                                    {pct >= 0 ? '+' : ''}{pct.toFixed(1)}%
                                                </div>
                                            </div>
                                        );
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="pricePerGram"
                                    stroke="#E5A93B"
                                    strokeWidth={2.5}
                                    fillOpacity={1}
                                    fill={`url(#goldHistGrad-${chartKarat})`}
                                    activeDot={{ r: 5, fill: '#E5A93B', stroke: '#0A0C10', strokeWidth: 2 }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </div>
        </section>
    );
};

export default GoldHistoryChart;
