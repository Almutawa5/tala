import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { translations, Language } from '../utils/translations';

export type TourId = 'overview' | 'breakdown' | 'estimator' | 'budget' | 'impact';

interface GuidedTourProps {
    isOpen: boolean;
    tourId: TourId;
    onSelectTour?: (id: TourId) => void;
    onClose: (goToTab?: string) => void;
    setActiveTab: (tab: string) => void;
    language: Language;
}

interface TourStep {
    selector: string;
    mobileSelector?: string;
    tab?: string;
    pad?: number;
    title: string;
    desc: string;
}

interface Rect {
    top: number;
    left: number;
    width: number;
    height: number;
    radius: number;
}

const GuidedTour: React.FC<GuidedTourProps> = ({
    isOpen,
    tourId,
    onSelectTour,
    onClose,
    setActiveTab,
    language
}) => {
    const t = translations[language];
    const isRtl = language === 'ar';
    const rawId = useId();
    const maskId = useMemo(() => `tour-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const [stepIndex, setStepIndex] = useState(0);
    const [targetRect, setTargetRect] = useState<Rect | null>(null);
    const [viewport, setViewport] = useState(() => ({
        width: typeof document !== 'undefined' ? document.documentElement.clientWidth || window.innerWidth : 1200,
        height: typeof document !== 'undefined' ? document.documentElement.clientHeight || window.innerHeight : 800,
    }));

    const tours: Record<TourId, { label: string; steps: TourStep[] }> = useMemo(() => ({
        overview: {
            label: t.tourNameOverview,
            steps: [
                {
                    selector: '#quick-param-bar',
                    tab: 'breakdown',
                    pad: 4,
                    title: t.tour1Title,
                    desc: t.tour1Desc,
                },
                {
                    selector: '#desktop-nav-tabs',
                    mobileSelector: '#mobile-bottom-nav',
                    tab: 'breakdown',
                    pad: 4,
                    title: t.tour2Title,
                    desc: t.tour2Desc,
                },
                {
                    selector: '#breakdown-results-card',
                    tab: 'breakdown',
                    pad: 2,
                    title: t.tour3Title,
                    desc: t.tour3Desc,
                },
                {
                    selector: '#estimator-results-card',
                    tab: 'estimator',
                    pad: 2,
                    title: t.tour5Title,
                    desc: t.tour5Desc,
                },
                {
                    selector: '#budget-results-card',
                    tab: 'budget',
                    pad: 2,
                    title: t.tour6Title,
                    desc: t.tour6Desc,
                },
                {
                    selector: '#impact-results-card',
                    tab: 'impact',
                    pad: 2,
                    title: t.tour7Title,
                    desc: t.tour7Desc,
                },
            ],
        },
        breakdown: {
            label: t.tourNameBreakdown,
            steps: [
                {
                    selector: '#breakdown-mode-toggle',
                    tab: 'breakdown',
                    pad: 4,
                    title: t.tourBd1Title,
                    desc: t.tourBd1Desc,
                },
                {
                    selector: '#breakdown-spot-field',
                    tab: 'breakdown',
                    pad: 4,
                    title: t.tourBd2Title,
                    desc: t.tourBd2Desc,
                },
                {
                    selector: '#breakdown-piece-fields',
                    tab: 'breakdown',
                    pad: 6,
                    title: t.tourBd3Title,
                    desc: t.tourBd3Desc,
                },
                {
                    selector: '#breakdown-results-card',
                    tab: 'breakdown',
                    pad: 2,
                    title: t.tourBd4Title,
                    desc: t.tourBd4Desc,
                },
            ],
        },
        estimator: {
            label: t.tourNameEstimator,
            steps: [
                {
                    selector: '#estimator-mode-toggle',
                    tab: 'estimator',
                    pad: 4,
                    title: t.tourEst1Title,
                    desc: t.tourEst1Desc,
                },
                {
                    selector: '#estimator-making-field',
                    tab: 'estimator',
                    pad: 6,
                    title: t.tourEst2Title,
                    desc: t.tourEst2Desc,
                },
                {
                    selector: '#estimator-seller-field',
                    tab: 'estimator',
                    pad: 6,
                    title: t.tourEst3Title,
                    desc: t.tourEst3Desc,
                },
                {
                    selector: '#estimator-results-card',
                    tab: 'estimator',
                    pad: 2,
                    title: t.tourEst4Title,
                    desc: t.tourEst4Desc,
                },
            ],
        },
        budget: {
            label: t.tourNameBudget,
            steps: [
                {
                    selector: '#budget-mode-toggle',
                    tab: 'budget',
                    pad: 4,
                    title: t.tourBud1Title,
                    desc: t.tourBud1Desc,
                },
                {
                    selector: '#budget-amount-field',
                    tab: 'budget',
                    pad: 6,
                    title: t.tourBud2Title,
                    desc: t.tourBud2Desc,
                },
                {
                    selector: '#budget-making-field',
                    tab: 'budget',
                    pad: 6,
                    title: t.tourBud3Title,
                    desc: t.tourBud3Desc,
                },
                {
                    selector: '#budget-results-card',
                    tab: 'budget',
                    pad: 2,
                    title: t.tourBud4Title,
                    desc: t.tourBud4Desc,
                },
            ],
        },
        impact: {
            label: t.tourNameImpact,
            steps: [
                {
                    selector: '#impact-mode-tabs',
                    tab: 'impact',
                    pad: 4,
                    title: t.tourImp1Title,
                    desc: t.tourImp1Desc,
                },
                {
                    selector: '#impact-shift-controls',
                    tab: 'impact',
                    pad: 4,
                    title: t.tourImp2Title,
                    desc: t.tourImp2Desc,
                },
                {
                    selector: '#impact-inputs-grid',
                    tab: 'impact',
                    pad: 6,
                    title: t.tourImp3Title,
                    desc: t.tourImp3Desc,
                },
                {
                    selector: '#impact-results-card',
                    tab: 'impact',
                    pad: 2,
                    title: t.tourImp4Title,
                    desc: t.tourImp4Desc,
                },
            ],
        },
    }), [t]);

    const activeTour = tours[tourId] || tours.overview;
    const steps = activeTour.steps;
    const currentStep = steps[stepIndex] || steps[0];

    const getTargetElement = useCallback((vw: number, step: TourStep | undefined): HTMLElement | null => {
        if (!step) return null;
        const isMobile = vw < 768;
        const selector = isMobile && step.mobileSelector
            ? step.mobileSelector
            : step.selector;
        return document.querySelector(selector) as HTMLElement | null;
    }, []);

    const measureTarget = useCallback(() => {
        if (!isOpen || !currentStep) return;

        // Measure directly against the SVG overlay's own bounding rect so RTL scrollbars
        // or container origins can never introduce an offset between SVG and DOM elements.
        const svgRect = svgRef.current?.getBoundingClientRect();
        const originX = svgRect ? svgRect.left : 0;
        const originY = svgRect ? svgRect.top : 0;
        const vw = svgRect && svgRect.width > 0
            ? svgRect.width
            : (document.documentElement.clientWidth || window.innerWidth);
        const vh = svgRect && svgRect.height > 0
            ? svgRect.height
            : (document.documentElement.clientHeight || window.innerHeight);

        setViewport(prev => (
            Math.abs(prev.width - vw) < 0.5 && Math.abs(prev.height - vh) < 0.5
                ? prev
                : { width: vw, height: vh }
        ));

        const el = getTargetElement(vw, currentStep);
        if (!el) {
            setTargetRect(null);
            return;
        }

        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) {
            setTargetRect(null);
            return;
        }

        const computed = window.getComputedStyle(el);
        const radii = [
            parseFloat(computed.borderTopLeftRadius) || 0,
            parseFloat(computed.borderTopRightRadius) || 0,
            parseFloat(computed.borderBottomLeftRadius) || 0,
            parseFloat(computed.borderBottomRightRadius) || 0,
        ];
        const maxRadius = Math.max(...radii);
        const isBottomBar = el.id === 'mobile-bottom-nav';
        const resolvedRadius = isBottomBar ? 10 : (maxRadius > 0 ? maxRadius : 16);

        setTargetRect({
            top: r.top - originY,
            left: r.left - originX,
            width: r.width,
            height: r.height,
            radius: resolvedRadius,
        });
    }, [isOpen, currentStep, getTargetElement]);

    // Reset to step 0 when opened or tourId changes
    useEffect(() => {
        if (isOpen) {
            setStepIndex(0);
        }
    }, [isOpen, tourId]);

    // Switch tab, scroll smoothly into view, and track layout continuously
    useLayoutEffect(() => {
        if (!isOpen || !currentStep) return;
        if (currentStep.tab) {
            setActiveTab(currentStep.tab);
        }

        measureTarget();

        let rafId = 0;
        let active = true;
        let resizeObserver: ResizeObserver | null = null;
        const startTime = performance.now();

        const setupObservers = () => {
            if (!active) return;
            const vw = document.documentElement.clientWidth || window.innerWidth;
            const vh = document.documentElement.clientHeight || window.innerHeight;
            const el = getTargetElement(vw, currentStep);

            if (el) {
                const r = el.getBoundingClientRect();
                const bottomMargin = vw < 768 ? 80 : 16;
                if (r.height <= vh - bottomMargin - 16) {
                    const inView = r.top >= 12 && r.bottom <= vh - bottomMargin;
                    if (!inView) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                } else if (r.top < 12 || r.top > vh * 0.35) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }

                if (typeof ResizeObserver !== 'undefined') {
                    resizeObserver = new ResizeObserver(() => measureTarget());
                    resizeObserver.observe(el);
                    resizeObserver.observe(document.documentElement);
                    if (svgRef.current) resizeObserver.observe(svgRef.current);
                }
            }

            const tick = () => {
                if (!active) return;
                measureTarget();
                if (performance.now() - startTime < 750) {
                    rafId = requestAnimationFrame(tick);
                }
            };
            rafId = requestAnimationFrame(tick);
        };

        const scrollTimer = setTimeout(setupObservers, 32);

        return () => {
            active = false;
            clearTimeout(scrollTimer);
            if (rafId) cancelAnimationFrame(rafId);
            resizeObserver?.disconnect();
        };
    }, [isOpen, currentStep, setActiveTab, measureTarget, getTargetElement]);

    // Keep rect synced on window resize or any container scroll
    useEffect(() => {
        if (!isOpen) return;
        const handleUpdate = () => measureTarget();
        window.addEventListener('resize', handleUpdate);
        window.addEventListener('scroll', handleUpdate, { capture: true, passive: true });
        return () => {
            window.removeEventListener('resize', handleUpdate);
            window.removeEventListener('scroll', handleUpdate, true);
        };
    }, [isOpen, measureTarget]);

    // Keyboard navigation
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            } else if (e.key === 'ArrowRight') {
                if (isRtl) {
                    setStepIndex(i => Math.max(0, i - 1));
                } else if (stepIndex < steps.length - 1) {
                    setStepIndex(i => i + 1);
                }
            } else if (e.key === 'ArrowLeft') {
                if (isRtl) {
                    if (stepIndex < steps.length - 1) setStepIndex(i => i + 1);
                } else {
                    setStepIndex(i => Math.max(0, i - 1));
                }
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, stepIndex, steps.length, isRtl, onClose]);

    if (!isOpen || !currentStep || typeof document === 'undefined') return null;

    const isFirst = stepIndex === 0;
    const isLast = stepIndex === steps.length - 1;
    const progressPct = ((stepIndex + 1) / steps.length) * 100;

    const stepLabel = t.tourStepOf
        .replace('{current}', String(stepIndex + 1))
        .replace('{total}', String(steps.length));

    const pad = currentStep.pad ?? 4;
    const hole = targetRect
        ? (() => {
            const left = Math.max(2, targetRect.left - pad);
            const top = Math.max(2, targetRect.top - pad);
            const right = Math.min(viewport.width - 2, targetRect.left + targetRect.width + pad);
            const bottom = Math.min(viewport.height - 2, targetRect.top + targetRect.height + pad);
            return {
                x: left,
                y: top,
                w: Math.max(0, right - left),
                h: Math.max(0, bottom - top),
                r: Math.min(24, targetRect.radius + pad),
            };
        })()
        : null;

    // Smart popover placement (stays comfortably inside viewport)
    const isMobile = viewport.width < 768;
    const cardWidth = Math.min(390, viewport.width - 24);
    let popoverStyle: React.CSSProperties = {
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${cardWidth}px`,
    };

    if (isMobile) {
        const targetMidY = targetRect ? targetRect.top + targetRect.height / 2 : viewport.height / 2;
        const showAtBottom = targetMidY < viewport.height * 0.45;
        popoverStyle = {
            position: 'absolute',
            left: '12px',
            right: '12px',
            ...(showAtBottom ? { bottom: '78px' } : { top: '16px' }),
        };
    } else if (hole) {
        const spaceBelow = viewport.height - (hole.y + hole.h);
        const spaceAbove = hole.y;
        const estimatedHeight = 250;
        const idealLeft = Math.max(
            16,
            Math.min(
                viewport.width - cardWidth - 16,
                hole.x + hole.w / 2 - cardWidth / 2
            )
        );

        if (spaceBelow >= estimatedHeight + 20) {
            popoverStyle = {
                position: 'absolute',
                top: `${hole.y + hole.h + 14}px`,
                left: `${idealLeft}px`,
                width: `${cardWidth}px`,
            };
        } else if (spaceAbove >= estimatedHeight + 20) {
            popoverStyle = {
                position: 'absolute',
                bottom: `${viewport.height - hole.y + 14}px`,
                left: `${idealLeft}px`,
                width: `${cardWidth}px`,
            };
        } else {
            popoverStyle = {
                position: 'absolute',
                bottom: '24px',
                right: isRtl ? undefined : '24px',
                left: isRtl ? '24px' : undefined,
                width: `${cardWidth}px`,
            };
        }
    }

    const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
    const NextIcon = isRtl ? ChevronLeft : ChevronRight;
    const tourOptions: { id: TourId; label: string }[] = [
        { id: 'overview', label: t.tourNameOverview },
        { id: 'breakdown', label: t.tourNameBreakdown },
        { id: 'estimator', label: t.tourNameEstimator },
        { id: 'budget', label: t.tourNameBudget },
        { id: 'impact', label: t.tourNameImpact },
    ];

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label={currentStep.title}>
            {/* Unified SVG backdrop + cutout + highlight ring in one LTR coordinate space */}
            <svg
                ref={svgRef}
                className="fixed inset-0 w-full h-full z-[60] cursor-pointer"
                style={{ direction: 'ltr' }}
                onClick={() => onClose()}
                aria-hidden="true"
            >
                <defs>
                    <mask
                        id={maskId}
                        maskUnits="userSpaceOnUse"
                        maskContentUnits="userSpaceOnUse"
                        x="0"
                        y="0"
                        width="100%"
                        height="100%"
                    >
                        <rect x="0" y="0" width="100%" height="100%" fill="white" />
                        {hole && (
                            <rect
                                x={hole.x}
                                y={hole.y}
                                width={hole.w}
                                height={hole.h}
                                rx={hole.r}
                                ry={hole.r}
                                fill="black"
                            />
                        )}
                    </mask>
                </defs>
                <rect
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                    fill="rgba(8, 10, 14, 0.72)"
                    mask={`url(#${maskId})`}
                />
                {hole && hole.w > 2 && hole.h > 2 && (
                    <g pointerEvents="none">
                        <rect
                            x={hole.x}
                            y={hole.y}
                            width={hole.w}
                            height={hole.h}
                            rx={hole.r}
                            ry={hole.r}
                            fill="none"
                            stroke="rgba(229, 169, 59, 0.24)"
                            strokeWidth="6"
                        />
                        <rect
                            x={hole.x + 1}
                            y={hole.y + 1}
                            width={hole.w - 2}
                            height={hole.h - 2}
                            rx={Math.max(0, hole.r - 1)}
                            ry={Math.max(0, hole.r - 1)}
                            fill="none"
                            stroke="#E5A93B"
                            strokeWidth="2"
                        />
                    </g>
                )}
            </svg>

            {/* Tour Card anchored in matching fixed inset-0 overlay */}
            <div className="fixed inset-0 pointer-events-none z-[65]" dir={isRtl ? 'rtl' : 'ltr'}>
                <div
                    className="pointer-events-auto rounded-2xl border p-5 shadow-2xl space-y-3.5 animate-fade-in"
                    style={{
                        ...popoverStyle,
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border)',
                        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            {onSelectTour ? (
                                <select
                                    value={tourId}
                                    onChange={(e) => onSelectTour(e.target.value as TourId)}
                                    aria-label={isRtl ? 'اختر الجولة' : 'Select guide'}
                                    className="h-8 ps-2.5 pe-6 rounded-lg text-xs font-bold border cursor-pointer outline-none truncate max-w-[165px]"
                                    style={{
                                        background: 'var(--bg-input)',
                                        borderColor: 'var(--border)',
                                        color: 'var(--text-primary)'
                                    }}
                                >
                                    {tourOptions.map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                    {activeTour.label}
                                </span>
                            )}
                            <span className="font-numbers text-[11px] font-bold whitespace-nowrap" style={{ color: 'var(--primary)' }}>
                                {stepLabel}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => onClose()}
                            className="min-h-[36px] px-2 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors hover:opacity-80 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]"
                            style={{ color: 'var(--text-secondary)' }}
                        >
                            <span>{t.tourSkip}</span>
                            <X size={14} />
                        </button>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
                        <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{ width: `${progressPct}%`, background: 'var(--primary-vivid)' }}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                            {currentStep.title}
                        </h3>
                        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            {currentStep.desc}
                        </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                            type="button"
                            onClick={() => setStepIndex(i => Math.max(0, i - 1))}
                            disabled={isFirst}
                            className="min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1 border transition-all disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]"
                            style={{
                                background: 'var(--bg-input)',
                                borderColor: 'var(--border)',
                                color: 'var(--text-primary)'
                            }}
                        >
                            <PrevIcon size={15} />
                            <span>{t.tourBack}</span>
                        </button>

                        {isLast ? (
                            <button
                                type="button"
                                onClick={() => onClose(tourId === 'overview' ? 'breakdown' : undefined)}
                                className="min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
                                style={{
                                    background: 'var(--primary-vivid)',
                                    color: 'var(--primary-ink)'
                                }}
                            >
                                <Check size={15} />
                                <span>{tourId === 'overview' ? t.tourFinish : t.tourFinishPage}</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setStepIndex(i => Math.min(steps.length - 1, i + 1))}
                                className="min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-1 transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
                                style={{
                                    background: 'var(--primary-vivid)',
                                    color: 'var(--primary-ink)'
                                }}
                            >
                                <span>{t.tourNext}</span>
                                <NextIcon size={15} />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default GuidedTour;
