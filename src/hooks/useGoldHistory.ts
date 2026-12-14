import { useState, useEffect, useCallback } from 'react';

export type HistoryRange = '7d' | '1m' | '3m' | '1y';

export interface GoldHistoryPoint {
    date: string;
    label: string;
    pricePerGram: number;
    isLive?: boolean;
}

interface OzSnapshot {
    date: string;
    ozRates: Record<string, number>;
}

interface CachedHistoryStore {
    latestDate: string;
    fetchedAt: number;
    ranges: Partial<Record<HistoryRange, OzSnapshot[]>>;
}

const HISTORY_CACHE_KEY = 'tala_gold_history_v1';
const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours
const CURRENCY_CODES = ['USD', 'BHD', 'SAR', 'AED', 'QAR', 'KWD', 'OMR'] as const;

const RANGE_OFFSETS: Record<HistoryRange, number[]> = {
    '7d': [6, 5, 4, 3, 2, 1, 0],
    '1m': [30, 27, 24, 21, 18, 15, 12, 9, 6, 3, 0],
    '3m': [84, 77, 70, 63, 56, 49, 42, 35, 28, 21, 14, 7, 0],
    '1y': [360, 330, 300, 270, 240, 210, 180, 150, 120, 90, 60, 30, 0],
};

function isValidOzUsd(v: unknown): v is number {
    return typeof v === 'number' && Number.isFinite(v) && v >= 100 && v <= 100000;
}

function isValidOzLocal(v: unknown): v is number {
    return typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 100000000;
}

function extractOzRates(xauObj: Record<string, unknown> | undefined): Record<string, number> | null {
    if (!xauObj || typeof xauObj !== 'object') return null;
    if (!isValidOzUsd(xauObj.usd)) return null;

    const rates: Record<string, number> = { USD: xauObj.usd };
    for (const code of CURRENCY_CODES) {
        if (code === 'USD') continue;
        const val = xauObj[code.toLowerCase()];
        if (isValidOzLocal(val)) {
            rates[code] = val;
        }
    }
    return rates;
}

function subtractDays(dateStr: string, days: number): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    dt.setUTCDate(dt.getUTCDate() - days);
    return dt.toISOString().slice(0, 10);
}

function formatAxisLabel(dateStr: string, range: HistoryRange, language: 'en' | 'ar'): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    const locale = language === 'ar' ? 'ar-SA' : 'en-US';
    if (range === '1y') {
        return new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(dt);
    }
    return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(dt);
}

function readCachedStore(): CachedHistoryStore | null {
    try {
        const raw = localStorage.getItem(HISTORY_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CachedHistoryStore;
        if (
            parsed &&
            typeof parsed.latestDate === 'string' &&
            typeof parsed.fetchedAt === 'number' &&
            parsed.ranges &&
            typeof parsed.ranges === 'object'
        ) {
            return parsed;
        }
        return null;
    } catch {
        return null;
    }
}

function writeCachedStore(store: CachedHistoryStore) {
    try {
        localStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(store));
    } catch {
        // Ignore quota errors
    }
}

async function fetchXauSnapshot(tag: string, signal: AbortSignal): Promise<OzSnapshot | null> {
    const url = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/xau.json`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const json = await res.json();
    const date = typeof json?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(json.date) ? json.date : tag;
    const ozRates = extractOzRates(json?.xau);
    if (!ozRates) return null;
    return { date, ozRates };
}

export const useGoldHistory = () => {
    const [snapshotsByRange, setSnapshotsByRange] = useState<Partial<Record<HistoryRange, OzSnapshot[]>>>(() => {
        const cached = readCachedStore();
        return cached?.ranges ?? {};
    });
    const [latestDate, setLatestDate] = useState<string | null>(() => {
        const cached = readCachedStore();
        return cached?.latestDate ?? null;
    });
    const [loadingRange, setLoadingRange] = useState<HistoryRange | null>(null);
    const [errorRange, setErrorRange] = useState<HistoryRange | null>(null);

    const loadRange = useCallback(async (range: HistoryRange, force = false) => {
        const cached = readCachedStore();
        const isFresh = cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS;
        if (!force && isFresh && cached?.ranges?.[range]?.length) {
            setSnapshotsByRange(cached.ranges);
            setLatestDate(cached.latestDate);
            setErrorRange(null);
            return;
        }

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            if (cached?.ranges?.[range]?.length) {
                setSnapshotsByRange(cached.ranges);
                setLatestDate(cached.latestDate);
            } else {
                setErrorRange(range);
            }
            return;
        }

        setLoadingRange(range);
        setErrorRange(null);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 9000);

        try {
            const latestSnap = await fetchXauSnapshot('latest', controller.signal);
            if (!latestSnap) {
                throw new Error('Could not load latest gold reference date');
            }

            const anchorDate = latestSnap.date;
            const offsets = RANGE_OFFSETS[range];
            const pastOffsets = offsets.filter((d) => d > 0);

            const settled = await Promise.allSettled(
                pastOffsets.map((daysAgo) => fetchXauSnapshot(subtractDays(anchorDate, daysAgo), controller.signal))
            );

            const collected: OzSnapshot[] = [];
            const seenDates = new Set<string>();

            for (const result of settled) {
                if (result.status === 'fulfilled' && result.value && !seenDates.has(result.value.date)) {
                    seenDates.add(result.value.date);
                    collected.push(result.value);
                }
            }
            if (!seenDates.has(latestSnap.date)) {
                collected.push(latestSnap);
            }

            collected.sort((a, b) => a.date.localeCompare(b.date));

            if (collected.length < 2) {
                throw new Error('Insufficient historical gold snapshots');
            }

            setLatestDate(anchorDate);
            setSnapshotsByRange((prev) => {
                const nextRanges = { ...prev, [range]: collected };
                writeCachedStore({
                    latestDate: anchorDate,
                    fetchedAt: Date.now(),
                    ranges: nextRanges,
                });
                return nextRanges;
            });
        } catch {
            if (!snapshotsByRange[range]?.length) {
                setErrorRange(range);
            }
        } finally {
            clearTimeout(timeoutId);
            setLoadingRange((curr) => (curr === range ? null : curr));
        }
    }, [snapshotsByRange]);

    useEffect(() => {
        void loadRange('1m');
    }, []);

    const getSeries = useCallback(
        (
            range: HistoryRange,
            currency: string,
            karat: string,
            language: 'en' | 'ar',
            liveGramPrice?: number
        ): GoldHistoryPoint[] => {
            const snaps = snapshotsByRange[range];
            if (!snaps || snaps.length === 0) return [];

            const karatFactor = (parseInt(karat, 10) || 21) / 24;
            const fallbackFx: Record<string, number> = {
                USD: 1,
                BHD: 0.376,
                SAR: 3.75,
                QAR: 3.64,
                AED: 3.6725,
                KWD: 0.307,
                OMR: 0.3845,
            };

            const points: GoldHistoryPoint[] = snaps.map((snap) => {
                const ozLocal =
                    snap.ozRates[currency] ??
                    (snap.ozRates.USD * (fallbackFx[currency] || 1));
                const perGram = (ozLocal / 31.1035) * karatFactor;
                return {
                    date: snap.date,
                    label: formatAxisLabel(snap.date, range, language),
                    pricePerGram: Math.round(perGram * 100) / 100,
                };
            });

            if (liveGramPrice && liveGramPrice > 0) {
                const todayIso = new Date().toISOString().slice(0, 10);
                const lastPoint = points[points.length - 1];
                const roundedLive = Math.round(liveGramPrice * 100) / 100;
                if (lastPoint && todayIso > lastPoint.date) {
                    points.push({
                        date: todayIso,
                        label: language === 'ar' ? 'اليوم' : 'Today',
                        pricePerGram: roundedLive,
                        isLive: true,
                    });
                } else if (lastPoint && todayIso === lastPoint.date) {
                    points[points.length - 1] = {
                        ...lastPoint,
                        label: language === 'ar' ? 'اليوم' : 'Today',
                        pricePerGram: roundedLive,
                        isLive: true,
                    };
                }
            }

            return points;
        },
        [snapshotsByRange]
    );

    return {
        latestDate,
        loadingRange,
        errorRange,
        loadRange,
        getSeries,
    };
};
