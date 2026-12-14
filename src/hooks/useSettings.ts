import { useState, useEffect, useCallback } from 'react';
import { Language } from '../utils/translations';

export type CalcMode = 'quick' | 'detailed';

export interface Settings {
    currency: string;
    karat: string;
    vatPercentage: number;
    theme: string;
    darkMode: boolean;
    language: Language;
    calcMode: CalcMode;
}

const DEFAULT_SETTINGS: Settings = {
    currency: 'BHD',
    karat: '21',
    vatPercentage: 10,
    theme: 'gold',
    darkMode: false,
    language: 'en',
    calcMode: 'quick'
};

const ALLOWED_CURRENCIES = new Set(['BHD', 'SAR', 'AED', 'QAR', 'KWD', 'OMR', 'USD']);
const ALLOWED_KARATS = new Set(['18', '21', '22', '24']);

function parseStoredSettings(raw: string | null): Settings {
    if (!raw) return DEFAULT_SETTINGS;
    try {
        const parsed = JSON.parse(raw) as Partial<Settings> | null;
        if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;

        const vat = Number(parsed.vatPercentage);
        return {
            currency: ALLOWED_CURRENCIES.has(String(parsed.currency)) ? String(parsed.currency) : DEFAULT_SETTINGS.currency,
            karat: ALLOWED_KARATS.has(String(parsed.karat)) ? String(parsed.karat) : DEFAULT_SETTINGS.karat,
            vatPercentage: Number.isFinite(vat) ? Math.min(100, Math.max(0, vat)) : DEFAULT_SETTINGS.vatPercentage,
            theme: parsed.theme === 'dark' ? 'dark' : 'gold',
            darkMode: typeof parsed.darkMode === 'boolean' ? parsed.darkMode : DEFAULT_SETTINGS.darkMode,
            language: parsed.language === 'ar' ? 'ar' : 'en',
            calcMode: parsed.calcMode === 'detailed' ? 'detailed' : 'quick',
        };
    } catch {
        return DEFAULT_SETTINGS;
    }
}

export const useSettings = () => {
    const [settings, setSettings] = useState<Settings>(() => {
        try {
            return parseStoredSettings(localStorage.getItem('goldCalc_settings'));
        } catch {
            return DEFAULT_SETTINGS;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem('goldCalc_settings', JSON.stringify(settings));
        } catch {
            // Ignore storage quota/access errors
        }

        // Apply theme and dark mode to html and body
        const isDark = settings.theme === 'dark' || settings.darkMode;
        document.documentElement.classList.toggle('dark', isDark);
        document.body.classList.toggle('theme-dark', isDark);
        document.body.classList.toggle('dark-mode', isDark);

        // Sync theme-color meta tag for iOS/Android status bar
        const themeColorMeta = document.querySelector('meta[name="theme-color"]');
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', isDark ? '#0A0C10' : '#F7F6F2');
        }

        // Apply language direction
        document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.lang = settings.language;

    }, [settings]);

    const updateSettings = useCallback((newSettings: Partial<Settings>) => {
        setSettings(prev => ({ ...prev, ...newSettings }));
    }, []);

    return { settings, updateSettings };
};
