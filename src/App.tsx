import { useState, useEffect, useRef, useCallback } from 'react';
import Layout from './components/Layout';
import Header from './components/Header';
import QuickParamBar from './components/QuickParamBar';
import BreakdownView from './components/BreakdownView';
import EstimatorView from './components/EstimatorView';
import BudgetView from './components/BudgetView';
import PriceImpactView from './components/PriceImpactView';
import GoldHistoryChart from './components/GoldHistoryChart';
import GuideView from './components/GuideView';
import GuidedTour, { TourId } from './components/GuidedTour';
import SettingsModal from './components/SettingsModal';
import HelpModal from './components/HelpModal';
import HistoryModal from './components/HistoryModal';
import SaveModal from './components/SaveModal';
import AccountModal from './components/AccountModal';
import BottomNav from './components/BottomNav';
import OfflineIndicator from './components/OfflineIndicator';
import { useSettings, type Settings } from './hooks/useSettings';
import { useGoldPrice } from './hooks/useGoldPrice';
import { useHistory, HistoryInput, HistoryResult, HistoryItem } from './hooks/useHistory';
import { useAuth } from './hooks/useAuth';
import { recordVisitor, trackEvent } from './utils/analytics';
import { triggerSaveAnimation } from './utils/animations';

function App() {
  const { settings, updateSettings } = useSettings();
  const {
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
  } = useAuth();
  const { price, loading, lastUpdated, isCached, refresh, getSpotPrice } = useGoldPrice(settings.currency, settings.karat);
  const {
    history,
    isCloudSynced,
    saveCalculation,
    deleteCalculation,
    clearHistory,
    renameCalculation,
  } = useHistory({
    userId: user?.uid ?? null,
    authReady,
    profileReady,
  });

  useEffect(() => {
    void recordVisitor({
      language: settings.language,
      currency: settings.currency,
      karat: settings.karat,
    });
  }, []);

  const [activeTab, setActiveTab] = useState('breakdown');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [tourId, setTourId] = useState<TourId>('overview');
  const [pendingSimPrice, setPendingSimPrice] = useState<number | null>(null);

  const appliedPrefsUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      appliedPrefsUidRef.current = null;
      return;
    }
    if (remotePreferences && appliedPrefsUidRef.current !== user.uid) {
      appliedPrefsUidRef.current = user.uid;
      updateSettings(remotePreferences);
    }
  }, [user?.uid, remotePreferences, updateSettings]);

  const handleUpdateSettings = useCallback((newSettings: Partial<Settings>) => {
    updateSettings(newSettings);
    if (user && profileReady) {
      void saveRemotePreferences({ ...settings, ...newSettings });
    }
  }, [updateSettings, user, profileReady, saveRemotePreferences, settings]);

  const handleGoogleSignIn = useCallback(async () => {
    const ok = await signInWithGoogle(settings.language);
    if (!ok) {
      setIsAccountOpen(true);
    }
  }, [signInWithGoogle, settings.language]);

  const handleTabChange = useCallback((nextTab: string) => {
    setActiveTab(nextTab);
    void trackEvent('tab_view', {
      tab: nextTab,
      currency: settings.currency,
      karat: settings.karat,
      language: settings.language,
    });
  }, [settings.currency, settings.karat, settings.language]);

  const handleStartTour = useCallback((id: TourId = 'overview') => {
    setTourId(id);
    setIsTourOpen(true);
    void trackEvent('tour_started', {
      tourId: id,
      tab: activeTab,
      language: settings.language,
    });
  }, [activeTab, settings.language]);

  interface PendingSave {
    type: 'breakdown' | 'estimator' | 'budget';
    inputs: HistoryInput;
    results: HistoryResult;
  }

  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);
  const [restoredData, setRestoredData] = useState<HistoryItem | null>(null);

  const [sharedInputs, setSharedInputs] = useState<{
    goldPrice: number;
    itemPrice: number;
    weight: number;
    makingPerGram: number;
    stoneWeight: number;
    budget: number;
    photo?: string;
  }>({ goldPrice: 0, itemPrice: 0, weight: 0, makingPerGram: 0, stoneWeight: 0, budget: 0, photo: '' });
  const lastAutoLivePriceRef = useRef<number>(0);
  const lastCurrencyKaratRef = useRef<string>(`${settings.currency}_${settings.karat}`);

  // State to trigger price updates in child components
  const [livePriceTrigger, setLivePriceTrigger] = useState<((price: string) => void) | null>(null);

  // Keep shared goldPrice synced automatically whenever livePrice updates (e.g. Karat/Currency change),
  // unless the user manually typed a custom spot price for the current currency & karat
  useEffect(() => {
    const currentKey = `${settings.currency}_${settings.karat}`;
    const currencyOrKaratChanged = lastCurrencyKaratRef.current !== currentKey;
    if (currencyOrKaratChanged) {
      lastCurrencyKaratRef.current = currentKey;
      lastAutoLivePriceRef.current = 0;
    }

    if (price <= 0) return;
    const roundedPrice = Math.ceil(price * 100) / 100;
    setSharedInputs(prev => {
      if (currencyOrKaratChanged || prev.goldPrice === 0 || prev.goldPrice === lastAutoLivePriceRef.current) {
        lastAutoLivePriceRef.current = roundedPrice;
        return { ...prev, goldPrice: roundedPrice };
      }
      return prev;
    });
  }, [price, settings.currency, settings.karat]);

  const handleUseLivePrice = () => {
    if (price > 0) {
      const roundedPrice = Math.ceil(price * 100) / 100;
      lastAutoLivePriceRef.current = roundedPrice;
      setSharedInputs(prev => ({ ...prev, goldPrice: roundedPrice }));
      if (livePriceTrigger) {
        livePriceTrigger(roundedPrice.toFixed(2));
      }
    }
  };

  const handleSyncLivePrice = async () => {
    lastAutoLivePriceRef.current = sharedInputs.goldPrice;
    handleUseLivePrice();
    void trackEvent('live_sync_clicked', {
      currency: settings.currency,
      karat: settings.karat,
      language: settings.language,
    });
    await refresh();
  };

  const toggleLanguage = () => {
    handleUpdateSettings({ language: settings.language === 'en' ? 'ar' : 'en' });
  };

  const handleSave = (type: 'breakdown' | 'estimator' | 'budget', inputs: HistoryInput, results: HistoryResult) => {
    setPendingSave({ type, inputs, results });
    setIsSaveModalOpen(true);
  };

  const handleConfirmSave = (name: string, photo: string = '') => {
    if (pendingSave) {
      saveCalculation(
        pendingSave.type,
        pendingSave.inputs,
        pendingSave.results,
        settings.currency,
        name,
        photo,
        settings.karat
      );
      if (photo !== sharedInputs.photo) {
        setSharedInputs(prev => ({ ...prev, photo }));
      }
      setPendingSave(null);

      const confirmBtn = document.querySelector('[data-save-confirm]');
      if (confirmBtn) {
        const rect = confirmBtn.getBoundingClientRect();
        triggerSaveAnimation(rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        triggerSaveAnimation(window.innerWidth / 2, window.innerHeight / 2);
      }
    }
  };

  const handleRestore = (item: HistoryItem) => {
    setActiveTab(item.type);
    setRestoredData(item);
  };

  const handleClearRestored = useCallback(() => {
    setRestoredData(null);
  }, []);

  return (
    <Layout>
      <Header
        settings={settings}
        livePrice={price}
        lastUpdated={lastUpdated}
        onUseLivePrice={handleUseLivePrice}
        loading={loading}
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onToggleLanguage={toggleLanguage}
        updateSettings={handleUpdateSettings}
        historyCount={history.length}
        user={user}
        onOpenAccount={() => {
          clearAuthError();
          setIsAccountOpen(true);
        }}
      />

      <QuickParamBar
        settings={settings}
        updateSettings={handleUpdateSettings}
        livePrice={price}
        loading={loading}
        lastUpdated={lastUpdated}
        isCached={isCached}
        onSyncLivePrice={handleSyncLivePrice}
      />

      <div className="glass-panel rounded-3xl overflow-hidden flex flex-col animate-fade-in shadow-xl">
        {activeTab === 'breakdown' ? (
          <BreakdownView
            settings={settings}
            updateSettings={handleUpdateSettings}
            livePrice={price}
            setLivePriceTrigger={setLivePriceTrigger}
            onSave={handleSave}
            restoredData={restoredData}
            onClearRestored={handleClearRestored}
            sharedInputs={sharedInputs}
            setSharedInputs={setSharedInputs}
            onOpenImpact={() => handleTabChange('impact')}
            onStartTour={() => handleStartTour('breakdown')}
          />
        ) : activeTab === 'estimator' ? (
          <EstimatorView
            settings={settings}
            updateSettings={handleUpdateSettings}
            livePrice={price}
            setLivePriceTrigger={setLivePriceTrigger}
            onSave={handleSave}
            restoredData={restoredData}
            onClearRestored={handleClearRestored}
            sharedInputs={sharedInputs}
            setSharedInputs={setSharedInputs}
            onOpenImpact={() => handleTabChange('impact')}
            onStartTour={() => handleStartTour('estimator')}
          />
        ) : activeTab === 'budget' ? (
          <BudgetView
            settings={settings}
            updateSettings={handleUpdateSettings}
            livePrice={price}
            setLivePriceTrigger={setLivePriceTrigger}
            onSave={handleSave}
            restoredData={restoredData}
            onClearRestored={handleClearRestored}
            sharedInputs={sharedInputs}
            setSharedInputs={setSharedInputs}
            onOpenImpact={() => handleTabChange('impact')}
            onStartTour={() => handleStartTour('budget')}
          />
        ) : activeTab === 'impact' ? (
          <PriceImpactView
            settings={settings}
            livePrice={price}
            sharedInputs={sharedInputs}
            setSharedInputs={setSharedInputs}
            pendingSimPrice={pendingSimPrice}
            onConsumePendingSim={() => setPendingSimPrice(null)}
            onStartTour={() => handleStartTour('impact')}
          />
        ) : activeTab === 'trends' ? (
          <GoldHistoryChart
            currency={settings.currency}
            activeKarat={settings.karat}
            language={settings.language}
            getSpotPrice={getSpotPrice}
            onSimulatePrice={(pricePerGram, karat) => {
              if (karat !== settings.karat) {
                handleUpdateSettings({ karat });
              }
              setPendingSimPrice(Math.round(pricePerGram * 100) / 100);
              handleTabChange('impact');
            }}
          />
        ) : (
          <GuideView
            language={settings.language}
            onNavigateTab={handleTabChange}
            onStartTour={handleStartTour}
          />
        )}
      </div>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        updateSettings={handleUpdateSettings}
        user={user}
        authBusy={authBusy}
        onSignIn={handleGoogleSignIn}
        onSignOut={signOutUser}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        language={settings.language}
        activeTab={activeTab}
        onOpenGuide={() => handleTabChange('guide')}
        onStartTour={handleStartTour}
      />

      <HistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onDelete={deleteCalculation}
        onClear={clearHistory}
        onRestore={handleRestore}
        onRename={renameCalculation}
        language={settings.language}
        getSpotPrice={getSpotPrice}
        currentKarat={settings.karat}
        user={user}
        authBusy={authBusy}
        isCloudSynced={isCloudSynced}
        onSignIn={handleGoogleSignIn}
      />

      <SaveModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        onConfirm={handleConfirmSave}
        language={settings.language}
        initialPhoto={sharedInputs.photo}
      />

      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        user={user}
        authBusy={authBusy}
        authError={authError}
        onSignIn={handleGoogleSignIn}
        onSignOut={signOutUser}
        historyCount={history.length}
        isCloudSynced={isCloudSynced}
        language={settings.language}
      />

      <BottomNav
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={history.length}
        language={settings.language}
      />

      <OfflineIndicator language={settings.language} />

      <GuidedTour
        isOpen={isTourOpen}
        tourId={tourId}
        onSelectTour={setTourId}
        onClose={(goToTab) => {
          setIsTourOpen(false);
          if (goToTab) handleTabChange(goToTab);
        }}
        setActiveTab={setActiveTab}
        language={settings.language}
      />
    </Layout>
  );
}

export default App;
