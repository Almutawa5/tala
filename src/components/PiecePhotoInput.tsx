import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { compressPieceImage, isSafePiecePhotoDataUrl } from '../utils/image';
import { Language, translations } from '../utils/translations';

interface PiecePhotoInputProps {
    photo?: string;
    onChange: (photo: string) => void;
    language: Language;
    compact?: boolean;
}

const PiecePhotoInput: React.FC<PiecePhotoInputProps> = ({
    photo,
    onChange,
    language,
    compact = false,
}) => {
    const t = translations[language];
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        setLoading(true);
        setError(null);
        try {
            const compressed = await compressPieceImage(file);
            onChange(compressed);
        } catch {
            setError(t.piecePhotoError);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-1.5">
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label={t.piecePhotoLabel}
            />

            {!compact && (
                <div className="flex items-center justify-between gap-2">
                    <span
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: 'var(--text-secondary)' }}
                    >
                        {t.piecePhotoLabel}
                    </span>
                    <span className="text-[11px] opacity-65" style={{ color: 'var(--text-secondary)' }}>
                        {t.piecePhotoHint}
                    </span>
                </div>
            )}

            {isSafePiecePhotoDataUrl(photo) ? (
                <div
                    className="p-2.5 rounded-2xl border flex items-center justify-between gap-3"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <img
                            src={photo}
                            alt={t.piecePhotoLabel}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 border"
                            style={{ borderColor: 'var(--border)' }}
                        />
                        <div className="min-w-0">
                            <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                {t.piecePhotoAttached}
                            </p>
                            <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                {t.piecePhotoIncludedNote}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={loading}
                            className="min-h-[40px] px-3 rounded-xl text-xs font-bold border transition-all active:scale-95"
                            style={{
                                background: 'var(--bg-surface)',
                                borderColor: 'var(--border)',
                                color: 'var(--primary)',
                            }}
                        >
                            {t.changePhotoBtn}
                        </button>
                        <button
                            type="button"
                            onClick={() => onChange('')}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10 transition-colors"
                            aria-label={t.removePhotoBtn}
                            title={t.removePhotoBtn}
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-dashed flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-[0.99] hover:opacity-90"
                    style={{
                        background: 'var(--bg-input)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-secondary)',
                    }}
                >
                    {loading ? (
                        <span>...</span>
                    ) : (
                        <>
                            <Camera size={16} style={{ color: 'var(--primary)' }} />
                            <ImagePlus size={15} style={{ color: 'var(--primary)' }} />
                            <span style={{ color: 'var(--text-primary)' }}>
                                {t.addPiecePhotoBtn}
                            </span>
                        </>
                    )}
                </button>
            )}

            {error && (
                <p className="text-[11px] text-red-500 font-medium">{error}</p>
            )}
        </div>
    );
};

export default PiecePhotoInput;
