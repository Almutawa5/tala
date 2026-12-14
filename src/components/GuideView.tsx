import React, { useState } from 'react';
import {
    Play,
    PieChart,
    Calculator,
    Wallet,
    TrendingUp,
    ArrowRight,
    ArrowLeft,
    ChevronDown,
    ChevronUp,
    SlidersHorizontal,
    WifiOff,
    Clock,
    Languages
} from 'lucide-react';
import { translations, Language } from '../utils/translations';
import { TourId } from './GuidedTour';

interface GuideViewProps {
    language: Language;
    onNavigateTab: (tab: string) => void;
    onStartTour: (tourId?: TourId) => void;
}

const GuideView: React.FC<GuideViewProps> = ({
    language,
    onNavigateTab,
    onStartTour
}) => {
    const t = translations[language];
    const isRtl = language === 'ar';
    const DirectionalArrow = isRtl ? ArrowLeft : ArrowRight;

    const [openFaq, setOpenFaq] = useState<number | null>(0);

    const quickSteps = [
        { num: t.guideStep1Num, title: t.guideStep1Title, desc: t.guideStep1Desc },
        { num: t.guideStep2Num, title: t.guideStep2Title, desc: t.guideStep2Desc },
        { num: t.guideStep3Num, title: t.guideStep3Title, desc: t.guideStep3Desc },
    ];

    const tools = [
        {
            id: 'breakdown',
            icon: PieChart,
            accent: 'var(--primary)',
            softBg: 'var(--primary-soft)',
            title: t.guideTool1Title,
            subtitle: t.guideTool1Subtitle,
            when: t.guideTool1When,
            result: t.guideTool1Result,
            example: t.guideTool1Example,
        },
        {
            id: 'estimator',
            icon: Calculator,
            accent: 'var(--craft-accent)',
            softBg: 'var(--craft-soft)',
            title: t.guideTool2Title,
            subtitle: t.guideTool2Subtitle,
            when: t.guideTool2When,
            result: t.guideTool2Result,
            example: t.guideTool2Example,
        },
        {
            id: 'budget',
            icon: Wallet,
            accent: '#38BDF8',
            softBg: 'rgba(56, 189, 248, 0.12)',
            title: t.guideTool3Title,
            subtitle: t.guideTool3Subtitle,
            when: t.guideTool3When,
            result: t.guideTool3Result,
            example: t.guideTool3Example,
        },
        {
            id: 'impact',
            icon: TrendingUp,
            accent: '#E5A93B',
            softBg: 'var(--primary-soft)',
            title: t.guideTool4Title,
            subtitle: t.guideTool4Subtitle,
            when: t.guideTool4When,
            result: t.guideTool4Result,
            example: t.guideTool4Example,
        },
    ];

    const smartExtras = [
        { icon: SlidersHorizontal, title: t.guideExtra1Title, desc: t.guideExtra1Desc },
        { icon: WifiOff, title: t.guideExtra2Title, desc: t.guideExtra2Desc },
        { icon: Clock, title: t.guideExtra3Title, desc: t.guideExtra3Desc },
        { icon: Languages, title: t.guideExtra4Title, desc: t.guideExtra4Desc },
    ];

    const faqs = [
        { q: t.guideFaq1Q, a: t.guideFaq1A },
        { q: t.guideFaq2Q, a: t.guideFaq2A },
        { q: t.guideFaq3Q, a: t.guideFaq3A },
        { q: t.guideFaq4Q, a: t.guideFaq4A },
        { q: t.guideFaq5Q, a: t.guideFaq5A },
        { q: t.guideFaq6Q, a: t.guideFaq6A },
        { q: t.guideFaq7Q, a: t.guideFaq7A },
        { q: t.guideFaq8Q, a: t.guideFaq8A },
        { q: t.guideFaq9Q, a: t.guideFaq9A },
        { q: t.guideFaq10Q, a: t.guideFaq10A },
        { q: t.guideFaq11Q, a: t.guideFaq11A },
    ];

    return (
        <div id="guide-view" className="flex flex-col">
            {/* ── HERO BANNER ── */}
            <section
                className="p-5 sm:p-8 lg:p-12"
                style={{
                    background: 'var(--verdict-bg)',
                    borderTop: '2px solid rgba(229, 169, 59, 0.35)'
                }}
            >
                <div className="max-w-3xl space-y-4">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#E5A93B]">
                        {t.guideHeroKicker}
                    </p>
                    <h2
                        className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight text-[#F6F5F1]"
                        style={{ textWrap: 'balance' }}
                    >
                        {t.guideHeroTitle}
                    </h2>
                    <p className="text-sm sm:text-base leading-relaxed text-white/75 max-w-2xl">
                        {t.guideHeroDesc}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => onStartTour('overview')}
                            className="min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-bold flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap"
                            style={{
                                background: 'var(--primary-vivid)',
                                color: 'var(--primary-ink)',
                            }}
                        >
                            <Play size={16} fill="currentColor" />
                            <span>{t.guideStartTourBtn}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => onNavigateTab('breakdown')}
                            className="min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-semibold flex items-center gap-2 transition-colors border hover:bg-white/[0.08] whitespace-nowrap"
                            style={{
                                background: 'var(--verdict-surface)',
                                borderColor: 'var(--verdict-border)',
                                color: '#F6F5F1'
                            }}
                        >
                            <span>{t.guideTryCalcBtn}</span>
                            <DirectionalArrow size={15} />
                        </button>
                    </div>
                </div>
            </section>

            {/* ── MAIN GUIDE CONTENT ── */}
            <div className="p-5 sm:p-8 lg:p-12 space-y-10">

                {/* ── 3-STEP QUICK START ── */}
                <section className="space-y-4">
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                        {t.guideHowItWorksTitle}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {quickSteps.map((step) => (
                            <div
                                key={step.num}
                                className="p-5 rounded-2xl border space-y-2"
                                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                            >
                                <span className="font-numbers text-sm font-black block" style={{ color: 'var(--primary)' }}>
                                    {step.num}
                                </span>
                                <h4 className="text-sm sm:text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                                    {step.title}
                                </h4>
                                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                                    {step.desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* ── CORE CALCULATOR TOOLS ── */}
                <section className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <div className="pt-4">
                        <h3 className="text-lg sm:text-xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                            {t.guideToolsTitle}
                        </h3>
                        <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                            {t.guideToolsSubtitle}
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {tools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                                <article
                                    key={tool.id}
                                    className="p-5 sm:p-6 rounded-2xl border flex flex-col justify-between gap-4"
                                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                                >
                                    <div className="space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div
                                                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                                                    style={{ background: tool.softBg, color: tool.accent }}
                                                >
                                                    <Icon size={19} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                                        {tool.title}
                                                    </h4>
                                                    <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        {tool.subtitle}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-2 text-xs sm:text-sm leading-relaxed pt-1">
                                            <p style={{ color: 'var(--text-secondary)' }}>
                                                <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{t.guideWhenToUse} </span>
                                                {tool.when}
                                            </p>
                                            <p style={{ color: 'var(--text-secondary)' }}>
                                                <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{t.guideYouGet} </span>
                                                {tool.result}
                                            </p>
                                        </div>

                                        <div
                                            className="p-3 rounded-xl border text-xs font-medium leading-relaxed"
                                            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                                        >
                                            <span className="font-bold" style={{ color: 'var(--primary)' }}>{t.guideExampleLabel} </span>
                                            <span className="font-numbers">{tool.example}</span>
                                        </div>
                                    </div>

                                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => onNavigateTab(tool.id)}
                                            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all active:scale-95 border whitespace-nowrap"
                                            style={{
                                                background: 'var(--bg-surface)',
                                                borderColor: 'var(--border)',
                                                color: 'var(--primary)'
                                            }}
                                        >
                                            <span>{t.guideOpenToolBtn}</span>
                                            <DirectionalArrow size={14} />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => onStartTour(tool.id as TourId)}
                                            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
                                            style={{
                                                background: 'var(--primary-soft)',
                                                color: 'var(--primary)'
                                            }}
                                        >
                                            <Play size={13} fill="currentColor" />
                                            <span>{t.pageTourBtn}</span>
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </section>

                {/* ── SMART BUILT-IN FEATURES ── */}
                <section className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight pt-4" style={{ color: 'var(--text-primary)' }}>
                        {t.guideExtrasTitle}
                    </h3>

                    <div className="divide-y rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--border)', background: 'var(--bg-input)' }}>
                        {smartExtras.map((extra, idx) => {
                            const Icon = extra.icon;
                            return (
                                <div key={idx} className="p-4 sm:p-5 flex items-start gap-3.5" style={{ borderColor: 'var(--border)' }}>
                                    <div
                                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                                        style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                                    >
                                        <Icon size={17} />
                                    </div>
                                    <div className="space-y-1 min-w-0">
                                        <h4 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                            {extra.title}
                                        </h4>
                                        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                                            {extra.desc}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* ── COMMON QUESTIONS (FAQ) ── */}
                <section className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight pt-4" style={{ color: 'var(--text-primary)' }}>
                        {t.guideFaqTitle}
                    </h3>

                    <div className="space-y-2.5">
                        {faqs.map((item, idx) => {
                            const isOpen = openFaq === idx;
                            return (
                                <div
                                    key={idx}
                                    className="rounded-2xl border overflow-hidden"
                                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                                        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-start text-sm font-bold"
                                        style={{ color: 'var(--text-primary)' }}
                                        aria-expanded={isOpen}
                                    >
                                        <span>{item.q}</span>
                                        {isOpen ? <ChevronUp size={16} className="shrink-0" /> : <ChevronDown size={16} className="shrink-0" />}
                                    </button>
                                    {isOpen && (
                                        <div className="px-4 pb-4 text-xs sm:text-sm leading-relaxed border-t pt-3" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                            {item.a}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>
            </div>
        </div>
    );
};

export default GuideView;
