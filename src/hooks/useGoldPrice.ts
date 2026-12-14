import { useState, useEffect, useCallback } from 'react';

const DEFAULT_EXCHANGE_RATES: Record<string, number> = {
    'USD': 1,
    'BHD': 0.376,
    'SAR': 3.75,
    'QAR': 3.64,
    'AED': 3.6725,
    'KWD': 0.307,
    'OMR': 0.3845,
};

const CACHE_KEY = 'tala_cached_xau_usd';
const DEFAULT_FALLBACK_USD_OZ = 2650.00;

interface CachedGoldRate {
    priceUSD_oz: number;
    timestamp: string;
    fxRates?: Record<string, number>;
}

const MIN_USD_OZ = 100;
const MAX_USD_OZ = 100000;
const isValidSpotUsd = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= MIN_USD_OZ && v <= MAX_USD_OZ;
const isValidFxRate = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 100000;

function readCachedGoldRate(): CachedGoldRate | null {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CachedGoldRate;
        if (isValidSpotUsd(parsed?.priceUSD_oz) && typeof parsed.timestamp === 'string') {
            const safeFx: Record<string, number> = { ...DEFAULT_EXCHANGE_RATES };
            if (parsed.fxRates && typeof parsed.fxRates === 'object') {
                for (const code of ['BHD', 'SAR', 'QAR', 'AED', 'KWD', 'OMR', 'USD']) {
                    const val = parsed.fxRates[code];
                    if (isValidFxRate(val)) {
                        safeFx[code] = val;
                    }
                }
            }
            return {
                priceUSD_oz: parsed.priceUSD_oz,
                timestamp: parsed.timestamp,
                fxRates: safeFx,
            };
        }
        return null;
    } catch {
        return null;
    }
}

function computeLocalGramPrice(
    priceUSD_oz: number,
    currency: string,
    karat: string,
    fxRates: Record<string, number>
): number {
    const priceUSD_gram_24k = priceUSD_oz / 31.1035;
    const rate = fxRates[currency] || DEFAULT_EXCHANGE_RATES[currency] || 1;
    const priceLocal_gram_24k = priceUSD_gram_24k * rate;
    const karatFactor = parseInt(karat, 10) / 24;
    return priceLocal_gram_24k * karatFactor;
}

export const useGoldPrice = (currency: string, karat: string) => {
    const [priceUSD, setPriceUSD] = useState<number>(() => {
        const cached = readCachedGoldRate();
        return cached ? cached.priceUSD_oz : DEFAULT_FALLBACK_USD_OZ;
    });
    const [fxRates, setFxRates] = useState<Record<string, number>>(() => {
        const cached = readCachedGoldRate();
        return cached?.fxRates
            ? { ...DEFAULT_EXCHANGE_RATES, ...cached.fxRates }
            : DEFAULT_EXCHANGE_RATES;
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isCached, setIsCached] = useState<boolean>(() => !!readCachedGoldRate());
    const [lastUpdated, setLastUpdated] = useState<Date | null>(() => {
        const cached = readCachedGoldRate();
        return cached ? new Date(cached.timestamp) : null;
    });

    const fetchPrice = useCallback(async () => {
        setLoading(true);
        setError(null);

        const cached = readCachedGoldRate();
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            if (cached) {
                setPriceUSD(cached.priceUSD_oz);
                if (cached.fxRates) {
                    setFxRates({ ...DEFAULT_EXCHANGE_RATES, ...cached.fxRates });
                }
                setLastUpdated(new Date(cached.timestamp));
                setIsCached(true);
            }
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        try {
            let liveUsdOz: number | null = null;
            let liveFxRates: Record<string, number> = { ...DEFAULT_EXCHANGE_RATES };

            const fxPromise = (async () => {
                try {
                    const fxRes = await fetch(
                        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
                        { signal: controller.signal }
                    );
                    if (fxRes.ok) {
                        const fxData = await fxRes.json();
                        const usd = fxData?.usd;
                        if (usd && typeof usd === 'object') {
                            const nextFx: Record<string, number> = { ...DEFAULT_EXCHANGE_RATES };
                            for (const code of ['BHD', 'SAR', 'QAR', 'AED', 'KWD', 'OMR']) {
                                const val = usd[code.toLowerCase()];
                                if (isValidFxRate(val)) {
                                    nextFx[code] = val;
                                }
                            }
                            liveFxRates = nextFx;
                        }
                    }
                } catch {
                    // Keep default pegged/fallback FX rates
                }
            })();

            try {
                const response = await fetch('https://api.gold-api.com/price/XAU', {
                    signal: controller.signal
                });
                if (response.ok) {
                    const data = await response.json();
                    if (isValidSpotUsd(data?.price)) {
                        liveUsdOz = data.price;
                    }
                }
            } catch {
                // Fall through to secondary endpoint unless aborted externally
            }

            if (liveUsdOz === null) {
                try {
                    const fallbackRes = await fetch(
                        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
                        { signal: controller.signal }
                    );
                    if (fallbackRes.ok) {
                        const fallbackData = await fallbackRes.json();
                        const usdRate = fallbackData?.xau?.usd;
                        if (isValidSpotUsd(usdRate)) {
                            liveUsdOz = usdRate;
                        }
                    }
                } catch {
                    // Fall through to local cache
                }
            }

            await fxPromise;

            if (liveUsdOz !== null) {
                const now = new Date();
                setPriceUSD(liveUsdOz);
                setFxRates(liveFxRates);
                setLastUpdated(now);
                setIsCached(false);
                try {
                    localStorage.setItem(CACHE_KEY, JSON.stringify({
                        priceUSD_oz: liveUsdOz,
                        fxRates: liveFxRates,
                        timestamp: now.toISOString()
                    }));
                } catch {
                    // Ignore storage quota errors
                }
                return;
            }

            if (cached) {
                setPriceUSD(cached.priceUSD_oz);
                if (cached.fxRates) {
                    setFxRates({ ...DEFAULT_EXCHANGE_RATES, ...cached.fxRates });
                }
                setLastUpdated(new Date(cached.timestamp));
                setIsCached(true);
            }
        } catch (err) {
            if (cached) {
                setPriceUSD(cached.priceUSD_oz);
                if (cached.fxRates) {
                    setFxRates({ ...DEFAULT_EXCHANGE_RATES, ...cached.fxRates });
                }
                setLastUpdated(new Date(cached.timestamp));
                setIsCached(true);
            } else if (err instanceof Error) {
                setError(err.message);
            } else {
                setError('An unknown error occurred');
            }
        } finally {
            clearTimeout(timeoutId);
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPrice();
        const interval = setInterval(fetchPrice, 60000);
        const handleOnline = () => {
            fetchPrice();
        };
        window.addEventListener('online', handleOnline);
        return () => {
            clearInterval(interval);
            window.removeEventListener('online', handleOnline);
        };
    }, [fetchPrice]);

    const price = computeLocalGramPrice(priceUSD, currency, karat, fxRates);

    const getSpotPrice = useCallback(
        (targetCurrency: string = currency, targetKarat: string = karat) =>
            computeLocalGramPrice(priceUSD, targetCurrency, targetKarat, fxRates),
        [priceUSD, fxRates, currency, karat]
    );

    return { price, loading, error, lastUpdated, isCached, refresh: fetchPrice, getSpotPrice };
};
