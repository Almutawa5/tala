import React from 'react';
import { X, Cloud, LogOut, CheckCircle2, Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import BottomSheet from './BottomSheet';
import { translations, type Language } from '../utils/translations';
import { isSafeHttpUrl } from '../utils/image';

interface AccountModalProps {
    isOpen: boolean;
    onClose: () => void;
    user: User | null;
    authBusy: boolean;
    authError: string | null;
    onSignIn: () => void;
    onSignOut: () => void;
    historyCount: number;
    isCloudSynced: boolean;
    language: Language;
}

export const GoogleMark: React.FC<{ size?: number }> = ({ size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
    </svg>
);

const AccountModal: React.FC<AccountModalProps> = ({
    isOpen,
    onClose,
    user,
    authBusy,
    authError,
    onSignIn,
    onSignOut,
    historyCount,
    isCloudSynced,
    language,
}) => {
    const t = translations[language];
    const displayName = user?.displayName || user?.email?.split('@')[0] || '';
    const initials = displayName ? displayName.charAt(0).toUpperCase() : 'G';

    return (
        <BottomSheet isOpen={isOpen} onClose={onClose} maxWidthClass="sm:max-w-sm" ariaLabel={t.accountTitle}>
            <div className="flex justify-between items-center px-5 py-4 sm:p-6 sm:pb-4 flex-shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
                <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                    <Cloud size={19} style={{ color: 'var(--primary)' }} />
                    {t.accountTitle}
                </h3>
                <button
                    type="button"
                    onClick={onClose}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-all duration-150 active:scale-95"
                    style={{ background: 'var(--bg-muted)', color: 'var(--text-secondary)' }}
                    aria-label="Close"
                >
                    <X size={18} />
                </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
                {authError && (
                    <div className="p-3 rounded-xl text-xs font-medium bg-red-500/10 text-red-500 border border-red-500/20">
                        {authError}
                    </div>
                )}

                {user ? (
                    <div className="space-y-4">
                        <div
                            className="flex items-center gap-3.5 p-3.5 rounded-2xl border"
                            style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                        >
                            {isSafeHttpUrl(user.photoURL) ? (
                                <img
                                    src={user.photoURL}
                                    alt={displayName}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-12 rounded-full object-cover shrink-0 border"
                                    style={{ borderColor: 'var(--border)' }}
                                />
                            ) : (
                                <div
                                    className="w-12 h-12 rounded-full flex items-center justify-center text-base font-extrabold shrink-0"
                                    style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }}
                                >
                                    {initials}
                                </div>
                            )}

                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                    {displayName}
                                </p>
                                {user.email && (
                                    <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                                        {user.email}
                                    </p>
                                )}
                                <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-emerald-500">
                                    {isCloudSynced ? (
                                        <>
                                            <CheckCircle2 size={13} />
                                            <span>{t.accountSyncedLabel}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Loader2 size={13} className="animate-spin" />
                                            <span>{t.accountSyncingText}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div
                            className="flex items-center justify-between px-4 py-3 rounded-xl border text-xs"
                            style={{ background: 'var(--bg-muted)', borderColor: 'var(--border)' }}
                        >
                            <span style={{ color: 'var(--text-secondary)' }}>{t.savedPiecesLabel}</span>
                            <span className="font-numbers font-bold" style={{ color: 'var(--text-primary)' }}>
                                {historyCount}
                            </span>
                        </div>

                        <button
                            type="button"
                            disabled={authBusy}
                            onClick={onSignOut}
                            className="w-full min-h-[46px] py-2.5 px-4 rounded-xl text-sm font-semibold text-red-500 hover:bg-red-500/10 border border-red-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <LogOut size={16} />
                            <span>{t.signOutBtn}</span>
                        </button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div
                            className="p-4 rounded-2xl border space-y-2"
                            style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                        >
                            <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                {t.accountSectionLabel}
                            </p>
                            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                                {t.accountFreeSyncDesc}
                            </p>
                        </div>

                        <button
                            type="button"
                            disabled={authBusy}
                            onClick={onSignIn}
                            className="w-full min-h-[48px] py-3 px-4 rounded-2xl text-sm font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-2.5 border shadow-sm disabled:opacity-60"
                            style={{
                                background: '#ffffff',
                                color: '#1f1f1f',
                                borderColor: 'var(--border)',
                            }}
                        >
                            {authBusy ? (
                                <>
                                    <Loader2 size={18} className="animate-spin text-amber-600" />
                                    <span>{t.signingInText}</span>
                                </>
                            ) : (
                                <>
                                    <GoogleMark size={18} />
                                    <span>{t.continueWithGoogle}</span>
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>
        </BottomSheet>
    );
};

export default AccountModal;
