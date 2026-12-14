import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export type AnalyticsEventName =
    | 'tab_view'
    | 'save_clicked'
    | 'share_clicked'
    | 'copy_summary_clicked'
    | 'tour_started'
    | 'live_sync_clicked'
    | 'settings_changed';

export interface AnalyticsEventInput {
    tab?: string;
    calcType?: string;
    type?: string;
    calculationType?: string;
    currency?: string;
    karat?: string;
    language?: string;
    tourId?: string;
    shareChannel?: string;
    [key: string]: unknown;
}

const SESSION_KEY = 'gc_session_id_v1';
const VISITOR_LOGGED_KEY = 'gc_visitor_logged_v1';
const ALLOWED_CURRENCIES = new Set(['BHD', 'SAR', 'AED', 'QAR', 'KWD', 'OMR', 'USD']);
const ALLOWED_KARATS = new Set(['18', '21', '22', '24']);
const ALLOWED_EVENTS = new Set<AnalyticsEventName>([
    'tab_view',
    'save_clicked',
    'share_clicked',
    'copy_summary_clicked',
    'tour_started',
    'live_sync_clicked',
    'settings_changed',
]);

let visitorRecordedInMemory = false;

function readStoredSettings(): { language: 'en' | 'ar'; currency: string; karat: string } {
    try {
        const raw = localStorage.getItem('goldCalc_settings');
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                language: parsed.language === 'ar' ? 'ar' : 'en',
                currency: ALLOWED_CURRENCIES.has(parsed.currency) ? parsed.currency : 'BHD',
                karat: ALLOWED_KARATS.has(String(parsed.karat)) ? String(parsed.karat) : '21',
            };
        }
    } catch {
        // Ignore malformed localStorage
    }
    const navLang = typeof navigator !== 'undefined' && navigator.language?.startsWith('ar') ? 'ar' : 'en';
    return { language: navLang, currency: 'BHD', karat: '21' };
}

export function getOrCreateSessionId(): string {
    try {
        const existing = sessionStorage.getItem(SESSION_KEY);
        if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
            return existing;
        }
    } catch {
        // Ignore storage errors
    }

    const randomPart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
            : Math.random().toString(36).slice(2, 14);
    const id = `s_${Date.now().toString(36)}_${randomPart}`.slice(0, 64);

    try {
        sessionStorage.setItem(SESSION_KEY, id);
    } catch {
        // Ignore storage errors
    }

    return id;
}

function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
    if (/iPad|Tablet/i.test(ua) || (width >= 768 && width < 1024)) {
        return 'tablet';
    }
    if (/Mobi|Android|iPhone|iPod/i.test(ua) || width < 768) {
        return 'mobile';
    }
    return 'desktop';
}

function sanitizeLanguage(lang?: string): 'en' | 'ar' {
    if (lang === 'ar') return 'ar';
    if (lang === 'en') return 'en';
    return readStoredSettings().language;
}

function sanitizeResolution(): string {
    const w = Math.min(99999, Math.max(0, Math.round(window.screen?.width || window.innerWidth || 0)));
    const h = Math.min(99999, Math.max(0, Math.round(window.screen?.height || window.innerHeight || 0)));
    return `${w}x${h}`;
}

export const recordVisitor = async (snapshot?: {
    language?: string;
    currency?: string;
    karat?: string;
}): Promise<void> => {
    if (visitorRecordedInMemory) return;
    try {
        if (sessionStorage.getItem(VISITOR_LOGGED_KEY) === '1') {
            visitorRecordedInMemory = true;
            return;
        }
    } catch {
        // Continue if sessionStorage is unavailable
    }

    visitorRecordedInMemory = true;
    try {
        sessionStorage.setItem(VISITOR_LOGGED_KEY, '1');
    } catch {
        // Ignore storage errors
    }

    const stored = readStoredSettings();
    const language = sanitizeLanguage(snapshot?.language ?? stored.language);
    const currency = snapshot?.currency && ALLOWED_CURRENCIES.has(snapshot.currency) ? snapshot.currency : stored.currency;
    const karat = snapshot?.karat && ALLOWED_KARATS.has(String(snapshot.karat)) ? String(snapshot.karat) : stored.karat;

    const payload = {
        sessionId: getOrCreateSessionId(),
        deviceType: detectDeviceType(),
        language,
        currency,
        karat,
        screenResolution: sanitizeResolution(),
        referrer: (document.referrer || 'direct').slice(0, 200),
        path: (window.location.pathname || '/').slice(0, 120),
        userAgent: (navigator.userAgent || 'unknown').slice(0, 300),
        createdAt: serverTimestamp(),
    };

    try {
        await addDoc(collection(db, 'visitors'), payload);
    } catch (error) {
        try {
            handleFirestoreError(error, OperationType.CREATE, 'visitors');
        } catch {
            // Non-blocking background telemetry
        }
    }
};

export const trackEvent = async (
    eventName: AnalyticsEventName | string,
    eventData: AnalyticsEventInput = {}
): Promise<void> => {
    if (!ALLOWED_EVENTS.has(eventName as AnalyticsEventName)) {
        return;
    }

    const stored = readStoredSettings();
    const payload: Record<string, unknown> = {
        eventName,
        sessionId: getOrCreateSessionId(),
        language: sanitizeLanguage(typeof eventData.language === 'string' ? eventData.language : stored.language),
        createdAt: serverTimestamp(),
    };

    if (typeof eventData.tab === 'string' && eventData.tab.trim()) {
        payload.tab = eventData.tab.trim().slice(0, 24);
    }

    const rawCalcType =
        typeof eventData.calcType === 'string'
            ? eventData.calcType
            : typeof eventData.type === 'string' && eventData.type !== 'whatsapp'
                ? eventData.type
                : typeof eventData.calculationType === 'string'
                    ? eventData.calculationType
                    : undefined;
    if (rawCalcType && rawCalcType.trim()) {
        payload.calcType = rawCalcType.trim().slice(0, 24);
    }

    if (typeof eventData.currency === 'string' && eventData.currency.trim()) {
        payload.currency = eventData.currency.trim().slice(0, 8);
    }

    if (typeof eventData.karat === 'string' && eventData.karat.trim()) {
        payload.karat = eventData.karat.trim().slice(0, 4);
    }

    if (typeof eventData.tourId === 'string' && eventData.tourId.trim()) {
        payload.tourId = eventData.tourId.trim().slice(0, 24);
    }

    const rawShareChannel =
        typeof eventData.shareChannel === 'string'
            ? eventData.shareChannel
            : eventData.type === 'whatsapp'
                ? 'whatsapp'
                : undefined;
    if (rawShareChannel && rawShareChannel.trim()) {
        payload.shareChannel = rawShareChannel.trim().slice(0, 24);
    }

    try {
        await addDoc(collection(db, 'events'), payload);
    } catch (error) {
        try {
            handleFirestoreError(error, OperationType.CREATE, 'events');
        } catch {
            // Non-blocking background telemetry
        }
    }
};
