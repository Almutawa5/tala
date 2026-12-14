import React from 'react';
import { PieChart, Calculator, Wallet, Clock, TrendingUp, LineChart } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface BottomNavProps {
    activeTab: string;
    setActiveTab: (tab: string) => void;
    onOpenHistory: () => void;
    historyCount: number;
    language: Language;
}

const BottomNav: React.FC<BottomNavProps> = ({
    activeTab,
    setActiveTab,
    onOpenHistory,
    historyCount,
    language,
}) => {
    const t = translations[language];

    const tabs = [
        { id: 'breakdown', label: t.tabBreakdown, icon: PieChart },
        { id: 'estimator', label: t.tabEstimator, icon: Calculator },
        { id: 'budget', label: t.tabBudget, icon: Wallet },
        { id: 'impact', label: t.tabImpact, icon: TrendingUp },
        { id: 'trends', label: t.tabTrends, icon: LineChart },
    ];

    return (
        <nav
            id="mobile-bottom-nav"
            aria-label="Mobile Navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl border-t transition-colors duration-200 pb-[max(0.25rem,env(safe-area-inset-bottom,0.25rem))]"
            style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border)',
                boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.08)'
            }}
        >
            <div className="grid grid-cols-6 items-center h-14 px-1 gap-0">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] h-full py-1 px-0.5 rounded-xl transition-all duration-150 active:scale-95 whitespace-nowrap min-w-0 ${
                                isActive ? 'font-bold' : 'opacity-70 hover:opacity-100'
                            }`}
                            style={{
                                color: isActive ? 'var(--primary)' : 'var(--text-secondary)'
                            }}
                        >
                            <div
                                className="px-2 py-0.5 rounded-full transition-colors"
                                style={{
                                    background: isActive ? 'var(--primary-soft)' : 'transparent'
                                }}
                            >
                                <Icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
                            </div>
                            <span className="text-[10px] sm:text-[11px] leading-tight tracking-tight truncate max-w-full">
                                {tab.label}
                            </span>
                        </button>
                    );
                })}

                {/* History shortcut */}
                <button
                    id="history-button-mobile"
                    type="button"
                    onClick={onOpenHistory}
                    className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] h-full py-1 px-0.5 rounded-xl transition-all duration-150 active:scale-95 opacity-75 hover:opacity-100 whitespace-nowrap min-w-0"
                    style={{ color: 'var(--text-secondary)' }}
                >
                    <div className="relative px-2 py-0.5">
                        <Clock size={18} strokeWidth={1.9} />
                        {historyCount > 0 && (
                            <span
                                className="absolute -top-0.5 end-0.5 text-[9px] font-numbers font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center"
                                style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }}
                            >
                                {historyCount}
                            </span>
                        )}
                    </div>
                    <span className="text-[10px] sm:text-[11px] leading-tight tracking-tight truncate max-w-full">
                        {language === 'ar' ? 'السجل' : 'History'}
                    </span>
                </button>
            </div>
        </nav>
    );
};

export default BottomNav;
