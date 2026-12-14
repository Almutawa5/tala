import { useState, useEffect, useCallback } from 'react';
import {
    onAuthStateChanged,
    signInWithPopup,
    signOut,
    type User,
} from 'firebase/auth';
import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Settings } from './useSettings';
import type { Language } from '../utils/translations';

export interface AuthState {
    user: User | null;
    authReady: boolean;
    profileReady: boolean;
    authBusy: boolean;
    authError: string | null;
    remotePreferences: Partial<Settings> | null;
    clearAuthError: () => void;
    signInWithGoogle: (language: Language) => Promise<boolean>;
    signOutUser: () => Promise<void>;
    saveRemotePreferences: (prefs: Settings) => Promise<void>;
}

const ALLOWED_CURRENCIES = new Set(['BHD', 'SAR', 'AED', 'QAR', 'KWD', 'OMR', 'USD']);
const ALLOWED_KARATS = new Set(['18', '21', '22', '24']);

function sanitizePreferences(prefs: Settings) {
    const currency = ALLOWED_CURRENCIES.has(prefs.currency) ? prefs.currency : 'BHD';
    const karat = ALLOWED_KARATS.has(String(prefs.karat)) ? String(prefs.karat) : '21';
    const vatPercentage = Number.isFinite(prefs.vatPercentage)
        ? Math.min(100, Math.max(0, Number(prefs.vatPercentage)))
        : 10;
    const theme = prefs.theme === 'dark' ? 'dark' : 'gold';
    const darkMode = Boolean(prefs.darkMode);
    const language: Language = prefs.language === 'ar' ? 'ar' : 'en';
    const calcMode = prefs.calcMode === 'detailed' ? 'detailed' : 'quick';

    return {
        currency,
        karat,
        vatPercentage,
        theme,
        darkMode,
        language,
        calcMode,
    };
}

export function useAuth(): AuthState {
    const [user, setUser] = useState<User | null>(null);
    const [authReady, setAuthReady] = useState(false);
    const [profileReady, setProfileReady] = useState(false);
    const [authBusy, setAuthBusy] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);
    const [remotePreferences, setRemotePreferences] = useState<Partial<Settings> | null>(null);

    useEffect(() => {
        let isCancelled = false;

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (isCancelled) return;
            setUser(firebaseUser);
            setAuthReady(true);

            if (!firebaseUser) {
                setProfileReady(false);
                setRemotePreferences(null);
                return;
            }

            setProfileReady(false);
            const userPath = `users/${firebaseUser.uid}`;
            const userRef = doc(db, 'users', firebaseUser.uid);

            const email = (firebaseUser.email || '').slice(0, 120);
            const displayName = (firebaseUser.displayName || email.split('@')[0] || 'User').slice(0, 120);
            const photoURL = (firebaseUser.photoURL || '').slice(0, 500);

            try {
                const snap = await getDoc(userRef);
                if (!snap.exists()) {
                    await setDoc(userRef, {
                        uid: firebaseUser.uid,
                        email,
                        displayName,
                        photoURL,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                    });
                } else {
                    const existingData = snap.data();
                    if (existingData?.preferences && typeof existingData.preferences === 'object') {
                        setRemotePreferences(existingData.preferences as Partial<Settings>);
                    }

                    const needsProfileUpdate =
                        existingData?.email !== email ||
                        existingData?.displayName !== displayName ||
                        existingData?.photoURL !== photoURL;

                    if (needsProfileUpdate) {
                        await updateDoc(userRef, {
                            email,
                            displayName,
                            photoURL,
                            updatedAt: serverTimestamp(),
                        });
                    }
                }
                if (!isCancelled) {
                    setProfileReady(true);
                }
            } catch (error) {
                if (!isCancelled) {
                    setProfileReady(false);
                }
                try {
                    handleFirestoreError(error, OperationType.WRITE, userPath);
                } catch {
                    // Handled via structured log; keep UI responsive
                }
            }
        });

        return () => {
            isCancelled = true;
            unsubscribe();
        };
    }, []);

    const clearAuthError = useCallback(() => {
        setAuthError(null);
    }, []);

    const signInWithGoogle = useCallback(async (language: Language): Promise<boolean> => {
        setAuthBusy(true);
        setAuthError(null);
        try {
            await signInWithPopup(auth, googleProvider);
            return true;
        } catch (error: unknown) {
            console.error('Google sign-in error:', error);
            const code = typeof error === 'object' && error !== null && 'code' in error
                ? String((error as { code?: string }).code)
                : '';

            if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                // User cancelled popup intentionally; do not show an error alert
                return false;
            }

            const host = typeof window !== 'undefined' ? window.location.hostname : '';

            if (code === 'auth/unauthorized-domain') {
                setAuthError(
                    language === 'ar'
                        ? `هذا النطاق (${host}) غير مضاف في النطاقات المصرح بها في Firebase. أضفه من: Firebase Console ← Authentication ← Settings ← Authorized domains.`
                        : `This domain (${host}) is not authorized in Firebase. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
                );
            } else if (code === 'auth/operation-not-allowed') {
                setAuthError(
                    language === 'ar'
                        ? 'تسجيل الدخول بحساب جوجل غير مفعّل في مشروع Firebase. يرجى تفعيله من: Authentication ← Sign-in method ← Google.'
                        : 'Google sign-in is not enabled in Firebase Console (Authentication → Sign-in method → Google).'
                );
            } else if (code === 'auth/popup-blocked') {
                setAuthError(
                    language === 'ar'
                        ? 'تم حظر نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.'
                        : 'Sign-in popup was blocked. Please allow popups for this site and try again.'
                );
            } else if (code === 'auth/network-request-failed') {
                setAuthError(
                    language === 'ar'
                        ? 'تعذر الاتصال بخدمة تسجيل الدخول. تحقق من اتصالك بالإنترنت وحاول مجدداً.'
                        : 'Network error while signing in. Please check your connection and try again.'
                );
            } else {
                const suffix = code ? ` (${code})` : '';
                setAuthError(
                    language === 'ar'
                        ? `تعذر تسجيل الدخول عبر جوجل حالياً${suffix}. حاول مرة أخرى.`
                        : `Could not sign in with Google right now${suffix}. Please try again.`
                );
            }
            return false;
        } finally {
            setAuthBusy(false);
        }
    }, []);

    const signOutUser = useCallback(async () => {
        setAuthBusy(true);
        setAuthError(null);
        try {
            await signOut(auth);
        } finally {
            setAuthBusy(false);
        }
    }, []);

    const saveRemotePreferences = useCallback(async (prefs: Settings) => {
        const currentUser = auth.currentUser;
        if (!currentUser || !profileReady) return;
        const userPath = `users/${currentUser.uid}`;
        const userRef = doc(db, 'users', currentUser.uid);

        try {
            await updateDoc(userRef, {
                preferences: sanitizePreferences(prefs),
                updatedAt: serverTimestamp(),
            });
        } catch (error) {
            try {
                handleFirestoreError(error, OperationType.UPDATE, userPath);
            } catch {
                // Non-blocking settings sync
            }
        }
    }, [profileReady]);

    return {
        user,
        authReady,
        profileReady,
        authBusy,
        authError,
        remotePreferences,
        clearAuthError,
        signInWithGoogle,
        signOutUser,
        saveRemotePreferences,
    };
}
