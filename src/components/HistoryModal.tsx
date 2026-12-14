import React, { useState, useEffect } from 'react';
import { X, Trash2, RotateCcw, Clock, Edit2, Check, Download, CheckCircle2, Loader2, TrendingUp, TrendingDown } from 'lucide-react';
import type { User } from 'firebase/auth';
import { translations, Language } from '../utils/translations';
import { formatCurrency } from '../utils/calculations';
import { HistoryItem } from '../hooks/useHistory';
import BottomSheet from './BottomSheet';
import { GoogleMark } from './AccountModal';
import { isSafePiecePhotoDataUrl } from '../utils/image';

const KARATS = ['18', '21', '22', '24'] as const;

interface HistoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    history: HistoryItem[];
    onDelete: (id: number) => void;
    onClear: () => void;
    onRestore: (item: HistoryItem) => void;
    onRename: (id: number, name: string) => void;
    language: Language;
    getSpotPrice?: (currency?: string, karat?: string) => number;
    currentKarat?: string;
    user?: User | null;
    authBusy?: boolean;
    isCloudSynced?: boolean;
    onSignIn?: () => void;
}

const HistoryModal: React.FC<HistoryModalProps> = ({
    isOpen,
    onClose,
    history,
    onDelete,
    onClear,
    onRestore,
    onRename,
    language,
    getSpotPrice,
    currentKarat = '21',
    user = null,
    authBusy = false,
    isCloudSynced = false,
    onSignIn,
}) => {
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [confirmingClear, setConfirmingClear] = useState(false);
    const [previewItem, setPreviewItem] = useState<HistoryItem | null>(null);
    const [karatOverrides, setKaratOverrides] = useState<Record<number, string>>({});

    useEffect(() => {
        if (!isOpen) {
            setConfirmingClear(false);
            setEditingId(null);
            setPreviewItem(null);
            setKaratOverrides({});
        }
    }, [isOpen]);

    const t = translations[language];
    const isAr = language === 'ar';

    const formatDate = (isoString: string) => {
        const date = new Date(isoString);
        return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'ar-SA', {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        }).format(date);
    };

    const startEditing = (item: HistoryItem) => {
        setEditingId(item.id);
        setEditName(item.name || '');
    };

    const saveEditing = (id: number) => {
        onRename(id, editName);
        setEditingId(null);
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditName('');
    };

    const cycleCardKarat = (id: number, activeKarat: string) => {
        const idx = KARATS.indexOf(activeKarat as typeof KARATS[number]);
        const next = KARATS[(idx + 1) % KARATS.length];
        setKaratOverrides((prev) => ({ ...prev, [id]: next }));
    };

    return (
        <BottomSheet isOpen={isOpen} onClose={onClose} maxWidthClass="sm:max-w-md" ariaLabel={t.historyTitle}>
            <div className="flex justify-between items-center px-5 py-4 sm:p-6 sm:pb-4 flex-shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
                <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                    <Clock size={20} style={{ color: 'var(--primary)' }} />
                    {t.historyTitle}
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

            <div className="flex-grow overflow-y-auto space-y-3 p-5 sm:p-6 custom-scrollbar">
                {user ? (
                    <div
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs"
                        style={{ background: 'var(--bg-muted)', borderColor: 'var(--border)' }}
                    >
                        <span className="truncate font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {user.displayName || user.email}
                        </span>
                        <span className="inline-flex items-center gap-1.5 shrink-0 font-semibold text-emerald-500">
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
                        </span>
                    </div>
                ) : onSignIn ? (
                    <div
                        className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                        <p className="text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            {t.historySyncPrompt}
                        </p>
                        <button
                            type="button"
                            disabled={authBusy}
                            onClick={onSignIn}
                            className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-sm transition-all active:scale-95 disabled:opacity-60"
                            style={{ background: '#ffffff', color: '#1f1f1f', borderColor: 'var(--border)' }}
                        >
                            {authBusy ? <Loader2 size={14} className="animate-spin text-amber-600" /> : <GoogleMark size={14} />}
                            <span>{t.signInBtn}</span>
                        </button>
                    </div>
                ) : null}

                {history.length === 0 ? (
                    <div className="text-center py-10" style={{ color: 'var(--text-secondary)' }}>
                        <Clock size={44} className="mx-auto mb-3 opacity-20" />
                        <p className="text-sm">{t.noHistory}</p>
                    </div>
                ) : (
                    history.map(item => {
                        const activeKarat = karatOverrides[item.id] || item.karat || currentKarat || '21';
                        const savedSpot = item.inputs.goldPrice || 0;
                        const todaySpot = getSpotPrice ? getSpotPrice(item.currency, activeKarat) : 0;
                        const hasSpotComparison = savedSpot > 0 && todaySpot > 0;
                        const diffPerGram = todaySpot - savedSpot;
                        const pctChange = savedSpot > 0 ? (diffPerGram / savedSpot) * 100 : 0;
                        const isFlat = Math.abs(pctChange) < 0.05;
                        const isGain = diffPerGram >= 0;
                        const netWeight = item.inputs.weight > 0
                            ? Math.max(0, item.inputs.weight - (item.inputs.stoneWeight || 0))
                            : 0;
                        const totalValueDelta = netWeight > 0 ? diffPerGram * netWeight : 0;
                        const gramUnit = isAr ? 'جم' : 'g';

                        return (
                        <div
                            key={item.id}
                            className="rounded-2xl p-3.5 transition-colors shadow-sm border"
                            style={{
                                background: 'var(--bg-input)',
                                borderColor: 'var(--border)'
                            }}
                        >
                            <div className="flex justify-between items-start mb-2 gap-2">
                                <div className="flex flex-col flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                        <span
                                            className="text-xs font-bold whitespace-nowrap"
                                            style={{ color: item.type === 'breakdown' ? 'var(--primary)' : item.type === 'estimator' ? 'var(--craft-accent)' : '#38BDF8' }}
                                        >
                                            {item.type === 'breakdown' ? t.breakdownType : item.type === 'estimator' ? t.estimatorType : t.budgetType}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                cycleCardKarat(item.id, activeKarat);
                                            }}
                                            title={t.savedTapKaratHint}
                                            aria-label={`${activeKarat}K — ${t.savedTapKaratHint}`}
                                            className="px-1.5 py-0.5 rounded-md border font-numbers text-[11px] font-extrabold transition-colors hover:opacity-85 active:scale-95"
                                            style={{
                                                background: 'var(--primary-soft)',
                                                borderColor: 'var(--border)',
                                                color: 'var(--primary)'
                                            }}
                                        >
                                            {activeKarat}K
                                        </button>
                                        <span aria-hidden="true" className="text-xs opacity-40">·</span>

                                        {editingId === item.id ? (
                                            <div className="flex items-center gap-1 flex-1">
                                                <input
                                                    type="text"
                                                    value={editName}
                                                    onChange={(e) => setEditName(e.target.value)}
                                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg text-base sm:text-sm font-medium input-control"
                                                    style={{ color: 'var(--text-primary)' }}
                                                    placeholder={t.enterNamePlaceholder}
                                                    autoFocus
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') saveEditing(item.id);
                                                        if (e.key === 'Escape') cancelEditing();
                                                    }}
                                                    onClick={(e) => e.stopPropagation()}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); saveEditing(item.id); }}
                                                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-emerald-500 hover:bg-emerald-500/10 rounded-lg"
                                                    aria-label="Save name"
                                                >
                                                    <Check size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); cancelEditing(); }}
                                                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-red-500 hover:bg-red-500/10 rounded-lg"
                                                    aria-label="Cancel rename"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                {item.name ? (
                                                    <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                                        {item.name}
                                                    </span>
                                                ) : (
                                                    <span className="text-sm italic truncate" style={{ color: 'var(--text-secondary)' }}>
                                                        {t.untitledRecord}
                                                    </span>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); startEditing(item); }}
                                                    className="p-1.5 opacity-60 hover:opacity-100 rounded-lg transition-opacity"
                                                    style={{ color: 'var(--text-secondary)' }}
                                                    title={t.editNameBtn || "Edit Name"}
                                                    aria-label={t.editNameBtn || "Edit Name"}
                                                >
                                                    <Edit2 size={13} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <span className="text-xs" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>
                                        {formatDate(item.timestamp)}
                                    </span>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => { onRestore(item); onClose(); }}
                                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
                                        style={{ color: 'var(--primary)' }}
                                        title={t.restoreBtn}
                                        aria-label={t.restoreBtn}
                                    >
                                        <RotateCcw size={17} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onDelete(item.id)}
                                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors hover:text-red-500 hover:bg-red-500/10 active:scale-95"
                                        style={{ color: 'var(--text-secondary)' }}
                                        title={t.deleteBtn}
                                        aria-label={t.deleteBtn}
                                    >
                                        <Trash2 size={17} />
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                {isSafePiecePhotoDataUrl(item.photo) && (
                                    <button
                                        type="button"
                                        onClick={() => setPreviewItem(item)}
                                        className="shrink-0 rounded-xl overflow-hidden border transition-transform hover:scale-105 active:scale-95"
                                        style={{ borderColor: 'var(--border)' }}
                                        title={t.piecePhotoLabel}
                                    >
                                        <img
                                            src={item.photo}
                                            alt={item.name || t.piecePhotoLabel}
                                            className="w-12 h-12 object-cover"
                                        />
                                    </button>
                                )}
                                <div className="grid grid-cols-2 gap-2 text-sm pt-2 border-t flex-1 min-w-0" style={{ borderColor: 'var(--border)' }}>
                                <div>
                                    <span className="text-xs block" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{t.goldPrice}</span>
                                    <span className="font-numbers font-medium" style={{ color: 'var(--text-primary)' }}>{formatCurrency(item.inputs.goldPrice)}</span>
                                </div>
                                <div>
                                    <span className="text-xs block" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{t.weight}</span>
                                    <span className="font-numbers font-medium" style={{ color: 'var(--text-primary)' }}>{item.inputs.weight}g</span>
                                </div>
                                {item.type === 'breakdown' && (
                                    <>
                                        <div>
                                            <span className="text-xs block" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{t.itemPrice}</span>
                                            <span className="font-numbers font-bold" style={{ color: 'var(--text-primary)' }}>{formatCurrency(item.inputs.itemPrice || 0)} {item.currency}</span>
                                        </div>
                                        <div>
                                            <span className="text-xs block" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{isAr ? 'المصنعية / جم' : 'Making / g'}</span>
                                            <span className="font-numbers font-bold" style={{ color: 'var(--craft-accent)' }}>{formatCurrency(item.results.makingPerGram || 0)} {item.currency}</span>
                                        </div>
                                    </>
                                )}
                                {item.type === 'estimator' && (
                                    <>
                                        <div className="font-bold">
                                            <span className="text-xs block font-normal" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{t.totalPrice}</span>
                                            <span className="font-numbers" style={{ color: 'var(--primary)' }}>{formatCurrency(item.results.totalPrice || 0)} {item.currency}</span>
                                        </div>
                                        <div>
                                            <span className="text-xs block" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{isAr ? 'المصنعية / جم' : 'Making / g'}</span>
                                            <span className="font-numbers font-bold" style={{ color: 'var(--craft-accent)' }}>{formatCurrency(item.inputs.makingPerGram || 0)} {item.currency}</span>
                                        </div>
                                    </>
                                )}
                                {item.type === 'budget' && (
                                    <>
                                        <div className="font-bold">
                                            <span className="text-xs block font-normal" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{t.availableBudget}</span>
                                            <span className="font-numbers" style={{ color: 'var(--primary)' }}>{formatCurrency(item.inputs.budget || 0)} {item.currency}</span>
                                        </div>
                                        <div>
                                            <span className="text-xs block" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>{isAr ? 'المصنعية / جم' : 'Making / g'}</span>
                                            <span className="font-numbers font-bold" style={{ color: 'var(--craft-accent)' }}>{formatCurrency(item.inputs.makingPerGram || 0)} {item.currency}</span>
                                        </div>
                                    </>
                                )}
                                </div>
                            </div>

                            {hasSpotComparison && (
                                <div
                                    className="mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2 flex-wrap text-xs"
                                    style={{ borderColor: 'var(--border)' }}
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        {isFlat ? null : isGain ? (
                                            <TrendingUp size={14} className="text-emerald-500 shrink-0" />
                                        ) : (
                                            <TrendingDown size={14} className="text-rose-500 shrink-0" />
                                        )}
                                        <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                                            {activeKarat}K {t.savedVsTodayLabel}:
                                        </span>
                                        <span className="font-numbers font-bold" style={{ color: 'var(--text-primary)' }}>
                                            {formatCurrency(todaySpot)} {item.currency}/{gramUnit}
                                        </span>
                                    </div>

                                    {isFlat ? (
                                        <span className="font-semibold text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                            {t.savedSameAsToday}
                                        </span>
                                    ) : (
                                        <div className="flex items-center gap-1.5 ms-auto flex-wrap">
                                            <span
                                                className="font-numbers font-extrabold px-1.5 py-0.5 rounded-md text-[11px]"
                                                style={{
                                                    background: isGain ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                                                    color: isGain ? '#10B981' : '#EF4444',
                                                }}
                                            >
                                                {isGain ? '+' : '-'}{Math.abs(pctChange).toFixed(1)}%
                                            </span>
                                            {netWeight > 0 && (
                                                <span
                                                    className="font-numbers font-bold text-[11px]"
                                                    style={{ color: isGain ? '#10B981' : '#EF4444' }}
                                                >
                                                    ({isGain ? '+' : '-'}{formatCurrency(Math.abs(totalValueDelta))} {item.currency} {t.savedGoldValueDelta})
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        );
                    })
                )}
            </div>

            {history.length > 0 && (
                <div className="p-5 sm:p-6 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom,1.25rem))] border-t flex-shrink-0" style={{ borderColor: 'var(--border)' }}>
                    {confirmingClear ? (
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmingClear(false)}
                                className="flex-1 min-h-[46px] py-2.5 text-sm font-semibold rounded-xl transition-colors border"
                                style={{
                                    background: 'var(--bg-muted)',
                                    color: 'var(--text-secondary)',
                                    borderColor: 'var(--border)'
                                }}
                            >
                                {t.cancelBtn}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onClear();
                                    setConfirmingClear(false);
                                }}
                                className="flex-1 min-h-[46px] py-2.5 text-sm font-bold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                            >
                                <Trash2 size={15} />
                                <span>{isAr ? 'تأكيد المسح' : 'Confirm Clear'}</span>
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setConfirmingClear(true)}
                            className="w-full min-h-[46px] py-2.5 text-sm font-semibold text-red-500 hover:bg-red-500/10 rounded-xl transition-colors flex items-center justify-center gap-2 border border-red-500/20"
                        >
                            <Trash2 size={16} />
                            {t.clearHistory}
                        </button>
                    )}
                </div>
            )}

            {previewItem && isSafePiecePhotoDataUrl(previewItem.photo) && (
                <div
                    className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPreviewItem(null)}
                >
                    <div
                        className="max-w-sm w-full rounded-2xl p-4 space-y-3 border"
                        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                {previewItem.name || t.piecePhotoLabel}
                            </span>
                            <button
                                type="button"
                                onClick={() => setPreviewItem(null)}
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl"
                                style={{ background: 'var(--bg-muted)', color: 'var(--text-secondary)' }}
                                aria-label="Close preview"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <img
                            src={previewItem.photo}
                            alt={previewItem.name || t.piecePhotoLabel}
                            className="w-full max-h-[60vh] object-contain rounded-xl bg-black/20"
                        />
                        <a
                            href={previewItem.photo}
                            download={`${(previewItem.name || 'gold-piece').replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')}.jpg`}
                            className="w-full min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
                            style={{ background: 'var(--primary-vivid)', color: 'var(--primary-ink)' }}
                        >
                            <Download size={15} />
                            <span>{t.downloadPhotoBtn}</span>
                        </a>
                    </div>
                </div>
            )}
        </BottomSheet>
    );
};

export default HistoryModal;
