import { useState, useEffect, useCallback, useRef } from 'react';
import {
    collection,
    doc,
    limit,
    onSnapshot,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    deleteDoc,
    where,
    writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isSafePiecePhotoDataUrl } from '../utils/image';

const MAX_HISTORY = 50;
const LOCAL_STORAGE_KEY = 'goldCalc_history';
const ALLOWED_CURRENCIES = new Set(['BHD', 'SAR', 'AED', 'QAR', 'KWD', 'OMR', 'USD']);
const ALLOWED_KARATS = new Set(['18', '21', '22', '24']);
const ALLOWED_TYPES = new Set(['breakdown', 'estimator', 'budget']);
const ALLOWED_INPUT_KEYS = ['goldPrice', 'weight', 'itemPrice', 'makingPerGram', 'sellerPrice', 'stoneWeight', 'budget'] as const;
const ALLOWED_RESULT_KEYS = ['vatAmount', 'priceNoVat', 'rawGoldCost', 'totalMaking', 'makingPerGram', 'totalPrice', 'maxWeight', 'costPerGramInclVat'] as const;

export interface HistoryInput {
    goldPrice: number;
    weight: number;
    itemPrice?: number;
    makingPerGram?: number;
    sellerPrice?: number;
    stoneWeight?: number;
    budget?: number;
}

export interface HistoryResult {
    vatAmount?: number;
    priceNoVat?: number;
    rawGoldCost: number;
    totalMaking: number;
    makingPerGram?: number;
    totalPrice?: number;
    maxWeight?: number;
    costPerGramInclVat?: number;
}

export interface HistoryItem {
    id: number;
    timestamp: string;
    type: 'breakdown' | 'estimator' | 'budget';
    inputs: HistoryInput;
    results: HistoryResult;
    currency: string;
    karat?: string;
    name?: string;
    photo?: string;
}

interface UseHistoryOptions {
    userId?: string | null;
    authReady?: boolean;
    profileReady?: boolean;
}

function readLocalHistory(): HistoryItem[] {
    try {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (!saved) return [];
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((item): item is HistoryItem =>
                Boolean(item) &&
                typeof item === 'object' &&
                Number.isFinite(Number(item.id)) &&
                Number(item.id) > 0 &&
                Boolean(item.inputs) &&
                typeof item.inputs === 'object' &&
                Boolean(item.results) &&
                typeof item.results === 'object'
            )
            .map((item) => {
                const safePhoto = isSafePiecePhotoDataUrl(item.photo) ? item.photo : undefined;
                return {
                    id: Number(item.id),
                    timestamp: typeof item.timestamp === 'string' ? item.timestamp.slice(0, 40) : new Date().toISOString(),
                    type: (ALLOWED_TYPES.has(item.type) ? item.type : 'breakdown') as HistoryItem['type'],
                    inputs: sanitizeInputs(item.inputs),
                    results: sanitizeResults(item.results),
                    currency: ALLOWED_CURRENCIES.has(item.currency) ? item.currency : 'BHD',
                    ...(ALLOWED_KARATS.has(String(item.karat)) ? { karat: String(item.karat) } : {}),
                    ...(typeof item.name === 'string' && item.name ? { name: item.name.slice(0, 120) } : {}),
                    ...(safePhoto ? { photo: safePhoto } : {}),
                };
            });
    } catch {
        return [];
    }
}

function sanitizeInputs(inputs: HistoryInput): HistoryInput {
    const clean: Record<string, number> = {
        goldPrice: Number.isFinite(Number(inputs.goldPrice)) ? Number(inputs.goldPrice) : 0,
        weight: Number.isFinite(Number(inputs.weight)) ? Number(inputs.weight) : 0,
    };
    for (const key of ALLOWED_INPUT_KEYS) {
        if (key === 'goldPrice' || key === 'weight') continue;
        const val = inputs[key];
        if (typeof val === 'number' && Number.isFinite(val)) {
            clean[key] = val;
        }
    }
    return clean as unknown as HistoryInput;
}

function sanitizeResults(results: HistoryResult): HistoryResult {
    const clean: Record<string, number> = {
        rawGoldCost: Number.isFinite(Number(results.rawGoldCost)) ? Number(results.rawGoldCost) : 0,
        totalMaking: Number.isFinite(Number(results.totalMaking)) ? Number(results.totalMaking) : 0,
    };
    for (const key of ALLOWED_RESULT_KEYS) {
        if (key === 'rawGoldCost' || key === 'totalMaking') continue;
        const val = results[key];
        if (typeof val === 'number' && Number.isFinite(val)) {
            clean[key] = val;
        }
    }
    return clean as unknown as HistoryResult;
}

function buildCloudPayload(item: HistoryItem, userId: string) {
    const safeType = ALLOWED_TYPES.has(item.type) ? item.type : 'breakdown';
    const safeCurrency = ALLOWED_CURRENCIES.has(item.currency) ? item.currency : 'BHD';
    const safeKarat = ALLOWED_KARATS.has(String(item.karat)) ? String(item.karat) : '';
    const safeTimestamp = (item.timestamp || new Date().toISOString()).slice(0, 40);
    const safeName = typeof item.name === 'string' ? item.name.slice(0, 120) : '';
    const safePhoto = isSafePiecePhotoDataUrl(item.photo) ? item.photo : '';

    return {
        id: item.id,
        userId,
        timestamp: safeTimestamp,
        type: safeType,
        currency: safeCurrency,
        ...(safeKarat ? { karat: safeKarat } : {}),
        ...(safeName ? { name: safeName } : {}),
        ...(safePhoto ? { photo: safePhoto } : {}),
        inputs: sanitizeInputs(item.inputs),
        results: sanitizeResults(item.results),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
}

export const useHistory = (options: UseHistoryOptions = {}) => {
    const { userId = null, authReady = false, profileReady = false } = options;

    const [localHistory, setLocalHistory] = useState<HistoryItem[]>(() => readLocalHistory());
    const [cloudHistory, setCloudHistory] = useState<HistoryItem[]>([]);
    const [cloudLoadedUid, setCloudLoadedUid] = useState<string | null>(null);
    const [syncing, setSyncing] = useState(false);

    const migratedUidRef = useRef<string | null>(null);

    // Keep localStorage in sync for guest usage
    useEffect(() => {
        try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localHistory));
        } catch {
            // Ignore localStorage quota exceeded errors
        }
    }, [localHistory]);

    // Subscribe to user's Firestore calculations when signed in & verified
    useEffect(() => {
        if (!authReady || !userId) {
            setCloudHistory([]);
            setCloudLoadedUid(null);
            setSyncing(false);
            migratedUidRef.current = null;
            return;
        }

        setSyncing(true);
        const path = `users/${userId}/calculations`;
        const q = query(
            collection(db, 'users', userId, 'calculations'),
            where('userId', '==', userId),
            limit(MAX_HISTORY)
        );

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const items: HistoryItem[] = snapshot.docs
                    .map((docSnap) => {
                        const data = docSnap.data();
                        return {
                            id: Number(data.id),
                            timestamp: String(data.timestamp || ''),
                            type: (ALLOWED_TYPES.has(data.type) ? data.type : 'breakdown') as HistoryItem['type'],
                            inputs: data.inputs as HistoryInput,
                            results: data.results as HistoryResult,
                            currency: String(data.currency || 'BHD'),
                            ...(ALLOWED_KARATS.has(String(data.karat)) ? { karat: String(data.karat) } : {}),
                            ...(typeof data.name === 'string' && data.name ? { name: data.name } : {}),
                            ...(isSafePiecePhotoDataUrl(data.photo) ? { photo: data.photo } : {}),
                        };
                    })
                    .filter((item) => Number.isFinite(item.id) && item.id > 0)
                    .sort((a, b) => b.id - a.id);

                setCloudHistory(items);
                setCloudLoadedUid(userId);
                setSyncing(false);
            },
            (error) => {
                setSyncing(false);
                try {
                    handleFirestoreError(error, OperationType.LIST, path);
                } catch {
                    // Logged for diagnostics
                }
            }
        );

        return () => unsubscribe();
    }, [authReady, userId]);

    // Migrate guest localStorage items to cloud once per sign-in after profile doc exists
    useEffect(() => {
        if (!userId || !profileReady || cloudLoadedUid !== userId) return;
        if (migratedUidRef.current === userId) return;
        migratedUidRef.current = userId;

        const pendingLocal = readLocalHistory();
        if (pendingLocal.length === 0) return;

        const existingIds = new Set(cloudHistory.map((item) => item.id));
        const toUpload = pendingLocal
            .filter((item) => Number.isFinite(item.id) && item.id > 0 && !existingIds.has(item.id))
            .slice(0, Math.max(0, MAX_HISTORY - cloudHistory.length));

        if (toUpload.length === 0) {
            setLocalHistory([]);
            return;
        }

        const migrate = async () => {
            const path = `users/${userId}/calculations`;
            try {
                const batch = writeBatch(db);
                for (const item of toUpload) {
                    const docRef = doc(db, 'users', userId, 'calculations', String(item.id));
                    batch.set(docRef, buildCloudPayload(item, userId));
                }
                await batch.commit();
                setLocalHistory([]);
            } catch (error) {
                try {
                    handleFirestoreError(error, OperationType.WRITE, path);
                } catch {
                    // Keep local items intact if migration fails
                }
            }
        };

        void migrate();
    }, [userId, profileReady, cloudLoadedUid, cloudHistory]);

    const isCloudActive = Boolean(authReady && userId);
    const history = isCloudActive ? cloudHistory : localHistory;

    const saveCalculation = useCallback(
        (
            type: 'breakdown' | 'estimator' | 'budget',
            inputs: HistoryInput,
            results: HistoryResult,
            currency: string,
            name: string = '',
            photo: string = '',
            karat?: string
        ) => {
            const safePhoto = isSafePiecePhotoDataUrl(photo) ? photo : '';
            const safeKarat = karat && ALLOWED_KARATS.has(String(karat)) ? String(karat) : undefined;
            const newItem: HistoryItem = {
                id: Date.now(),
                timestamp: new Date().toISOString(),
                type,
                inputs,
                results,
                currency,
                ...(safeKarat ? { karat: safeKarat } : {}),
                name: name.slice(0, 120),
                ...(safePhoto ? { photo: safePhoto } : {}),
            };

            if (!userId) {
                setLocalHistory((prev) => [newItem, ...prev].slice(0, MAX_HISTORY));
                return;
            }

            if (!profileReady) {
                setLocalHistory((prev) => [newItem, ...prev].slice(0, MAX_HISTORY));
                return;
            }

            const docId = String(newItem.id);
            const path = `users/${userId}/calculations/${docId}`;
            const docRef = doc(db, 'users', userId, 'calculations', docId);
            void setDoc(docRef, buildCloudPayload(newItem, userId)).catch((error) => {
                try {
                    handleFirestoreError(error, OperationType.CREATE, path);
                } catch {
                    // Handled
                }
            });
        },
        [userId, profileReady]
    );

    const deleteCalculation = useCallback(
        (id: number) => {
            if (!userId) {
                setLocalHistory((prev) => prev.filter((item) => item.id !== id));
                return;
            }

            const docId = String(id);
            const path = `users/${userId}/calculations/${docId}`;
            const docRef = doc(db, 'users', userId, 'calculations', docId);
            void deleteDoc(docRef).catch((error) => {
                try {
                    handleFirestoreError(error, OperationType.DELETE, path);
                } catch {
                    // Handled
                }
            });
        },
        [userId]
    );

    const clearHistory = useCallback(() => {
        if (!userId) {
            setLocalHistory([]);
            return;
        }

        if (cloudHistory.length === 0) return;
        const path = `users/${userId}/calculations`;
        const batch = writeBatch(db);
        for (const item of cloudHistory) {
            batch.delete(doc(db, 'users', userId, 'calculations', String(item.id)));
        }
        void batch.commit().catch((error) => {
            try {
                handleFirestoreError(error, OperationType.DELETE, path);
            } catch {
                // Handled
            }
        });
    }, [userId, cloudHistory]);

    const renameCalculation = useCallback(
        (id: number, newName: string) => {
            const trimmed = newName.slice(0, 120);
            if (!userId) {
                setLocalHistory((prev) =>
                    prev.map((item) => (item.id === id ? { ...item, name: trimmed } : item))
                );
                return;
            }

            const docId = String(id);
            const path = `users/${userId}/calculations/${docId}`;
            const docRef = doc(db, 'users', userId, 'calculations', docId);
            void updateDoc(docRef, {
                name: trimmed,
                updatedAt: serverTimestamp(),
            }).catch((error) => {
                try {
                    handleFirestoreError(error, OperationType.UPDATE, path);
                } catch {
                    // Handled
                }
            });
        },
        [userId]
    );

    return {
        history,
        syncing,
        isCloudSynced: isCloudActive && cloudLoadedUid === userId,
        saveCalculation,
        deleteCalculation,
        clearHistory,
        renameCalculation,
    };
};
