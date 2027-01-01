import React, { Component, ErrorInfo, ReactNode, useEffect, useState } from 'react';
import { ErpProvider, useErp } from './context/ErpContext';
import { AuthGate } from './components/AuthGate';
import { Layout } from './components/Layout';
import { DashboardView } from './components/modules/DashboardView';
import { StudentsView } from './components/modules/StudentsView';
import { AttendanceView } from './components/modules/AttendanceView';
import { FinanceView } from './components/modules/FinanceView';
import { SchoolAccountsView } from './components/modules/SchoolAccountsView';
import { ExamsView } from './components/modules/ExamsView';
import { FacultyView } from './components/modules/FacultyView';
import { AcademicsView } from './components/modules/AcademicsView';
import { OperationsView } from './components/modules/OperationsView';
import { DocumentsView } from './components/modules/DocumentsView';
import { UdisePlusAutoHub } from './components/modules/UdisePlusAutoHub';
import { MpGovtRegistersView } from './components/modules/MpGovtRegistersView';
import { ReportsView } from './components/modules/ReportsView';
import { WebsiteSettingsView } from './components/modules/WebsiteSettingsView';
import { SocialPromotionView } from './components/modules/SocialPromotionView';
import { SmartAdvancedHubView } from './components/modules/SmartAdvancedHubView';
import { SchoolsView } from './components/modules/SchoolsView';
import { MasterSettingsView } from './components/modules/MasterSettingsView';
import { AdminCenterView } from './components/modules/AdminCenterView';
import { StudentPortalView } from './components/portals/StudentPortalView';
import { TeacherPortalDashboard } from './components/portals/TeacherPortalDashboard';
import { PublicAdmissionPortal } from './components/PublicAdmissionPortal';
import { PublicResultPortal } from './components/PublicResultPortal';
import { DriverBusTrackerPortal } from './components/transport/DriverBusTrackerPortal';
import { OfflineIndicator } from './components/PWAControls';
import { SchoolBellRunner } from './components/SchoolBellRunner';
import { InstantSaveBanner } from './components/InstantSaveBanner';
import { RoyalModuleLauncher } from './components/RoyalModuleLauncher';
import { FloatingDraggableLiveWatch } from './components/LiveCalendarWatch';
import { ActiveTab, LiveWatchStyleId } from './types/erp';
import { getBrowserRouteSegments } from './lib/routeUtils';
import { getAllowedTabsForRole } from './lib/permissionsUtils';
import { getMergedWebsiteConfig } from './lib/websiteThemeUtils';
import { loadDriverDeviceProfile, saveDriverDeviceProfile } from './lib/busTrackingSync';

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ERP ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 notranslate" translate="no">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 space-y-3 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">एप्लीकेशन एरर (Application Error)</h2>
            <p className="text-xs text-red-700 font-mono break-all">{this.state.message}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                पुनः प्रयास करें (Retry)
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer"
              >
                एप्लीकेशन रीलोड करें
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const VALID_ACTIVE_TABS: ActiveTab[] = [
  'dashboard',
  'smart_hub',
  'students',
  'attendance',
  'finance',
  'accounts',
  'exams',
  'faculty',
  'academics',
  'operations',
  'documents',
  'udise_plus',
  'mp_registers',
  'reports',
  'website',
  'promotion',
  'schools',
  'settings',
  'admin',
];

function ErpWorkspace() {
  const {
    userRole,
    accessControl,
    lang,
    activeSession,
    coreDirectory,
    updateCoreDirectory,
  } = useErp();
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const segs = getBrowserRouteSegments();
    if (
      (segs[0] === 'admin' || segs[0] === 'teacher' || segs[0] === 'accountant') &&
      segs[1] &&
      VALID_ACTIVE_TABS.includes(segs[1] as ActiveTab)
    ) {
      return segs[1] as ActiveTab;
    }
    return 'dashboard';
  });

  const allowedTabs: ActiveTab[] = getAllowedTabsForRole(userRole, accessControl.permissions);

  useEffect(() => {
    if (userRole === 'STUDENT') return;
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0] || 'dashboard');
    }
  }, [userRole, allowedTabs, activeTab]);

  const clockCfg = getMergedWebsiteConfig(
    coreDirectory.websiteConfig,
    coreDirectory.settings.activeAcademicYear || activeSession
  );

  const movableLiveWatchNode =
    clockCfg.showErpClock !== false ? (
      <FloatingDraggableLiveWatch
        styleId={clockCfg.erpClockStyle || 'LED_DIGITAL'}
        lang={lang}
        use24Hour={Boolean(clockCfg.clockUse24Hour)}
        showSeconds={clockCfg.clockShowSeconds !== false}
        onPersistSchoolStyle={
          userRole === 'SUPER_ADMIN' || userRole === 'ADMIN'
            ? (nextStyle: LiveWatchStyleId) => {
                updateCoreDirectory((prev) => ({
                  ...prev,
                  websiteConfig: {
                    ...getMergedWebsiteConfig(
                      prev.websiteConfig,
                      prev.settings.activeAcademicYear || activeSession
                    ),
                    erpClockStyle: nextStyle,
                    updatedAt: new Date().toISOString(),
                  },
                }));
              }
            : undefined
        }
      />
    ) : null;

  // Dedicated Student Portal for Student / Parent Logins
  if (userRole === 'STUDENT') {
    return (
      <>
        <StudentPortalView />
        {movableLiveWatchNode}
        <InstantSaveBanner />
      </>
    );
  }

  return (
    <>
      <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
        {activeTab === 'dashboard' &&
          (userRole === 'TEACHER' ? (
            <TeacherPortalDashboard onNavigate={setActiveTab} />
          ) : (
            <DashboardView onNavigate={setActiveTab} />
          ))}
        {activeTab === 'students' && allowedTabs.includes('students') && (
          <RoyalModuleLauncher key="students" moduleId="students" onNavigate={setActiveTab}>
            <StudentsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'attendance' && allowedTabs.includes('attendance') && (
          <RoyalModuleLauncher key="attendance" moduleId="attendance" onNavigate={setActiveTab}>
            <AttendanceView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'finance' && allowedTabs.includes('finance') && (
          <RoyalModuleLauncher key="finance" moduleId="finance" onNavigate={setActiveTab}>
            <FinanceView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'accounts' && allowedTabs.includes('accounts') && (
          <SchoolAccountsView onNavigate={setActiveTab} />
        )}
        {activeTab === 'exams' && allowedTabs.includes('exams') && (
          <RoyalModuleLauncher key="exams" moduleId="exams" onNavigate={setActiveTab}>
            <ExamsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'faculty' && allowedTabs.includes('faculty') && (
          <RoyalModuleLauncher key="faculty" moduleId="faculty" onNavigate={setActiveTab}>
            <FacultyView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'academics' && allowedTabs.includes('academics') && (
          <RoyalModuleLauncher key="academics" moduleId="academics" onNavigate={setActiveTab}>
            <AcademicsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'operations' && allowedTabs.includes('operations') && (
          <RoyalModuleLauncher key="operations" moduleId="operations" onNavigate={setActiveTab}>
            <OperationsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'documents' && allowedTabs.includes('documents') && (
          <RoyalModuleLauncher key="documents" moduleId="documents" onNavigate={setActiveTab}>
            <DocumentsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'udise_plus' && allowedTabs.includes('udise_plus') && (
          <RoyalModuleLauncher key="udise_plus" moduleId="udise_plus" onNavigate={setActiveTab}>
            <UdisePlusAutoHub />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'mp_registers' && allowedTabs.includes('mp_registers') && (
          <RoyalModuleLauncher key="mp_registers" moduleId="mp_registers" onNavigate={setActiveTab}>
            <MpGovtRegistersView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'reports' && allowedTabs.includes('reports') && (
          <RoyalModuleLauncher key="reports" moduleId="reports" onNavigate={setActiveTab}>
            <ReportsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'smart_hub' && allowedTabs.includes('smart_hub') && (
          <RoyalModuleLauncher key="smart_hub" moduleId="smart_hub" onNavigate={setActiveTab}>
            <SmartAdvancedHubView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'website' && allowedTabs.includes('website') && (
          <RoyalModuleLauncher key="website" moduleId="website" onNavigate={setActiveTab}>
            <WebsiteSettingsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'promotion' && allowedTabs.includes('promotion') && (
          <RoyalModuleLauncher key="promotion" moduleId="promotion" onNavigate={setActiveTab}>
            <SocialPromotionView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'schools' && userRole === 'SUPER_ADMIN' && (
          <RoyalModuleLauncher key="schools" moduleId="schools" onNavigate={setActiveTab}>
            <SchoolsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'settings' && allowedTabs.includes('settings') && (
          <RoyalModuleLauncher key="settings" moduleId="settings" onNavigate={setActiveTab}>
            <MasterSettingsView />
          </RoyalModuleLauncher>
        )}
        {activeTab === 'admin' && allowedTabs.includes('admin') && (
          <RoyalModuleLauncher key="admin" moduleId="admin" onNavigate={setActiveTab}>
            <AdminCenterView />
          </RoyalModuleLauncher>
        )}
      </Layout>
      {movableLiveWatchNode}
      <SchoolBellRunner />
      <InstantSaveBanner />
    </>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const [isAdmissionPortal, setIsAdmissionPortal] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('portal') === 'admission';
    } catch {
      return false;
    }
  });

  const [isResultPortal, setIsResultPortal] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (
        params.get('portal') === 'result' ||
        params.get('result') === '1' ||
        window.location.hash.toLowerCase() === '#result'
      );
    } catch {
      return false;
    }
  });

  const [isBusDriverPortal, setIsBusDriverPortal] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('portal') === 'bus_driver') return true;
      const hasOtherPortal =
        Boolean(params.get('portal')) ||
        params.get('result') === '1' ||
        window.location.hash.toLowerCase() === '#result';
      if (!hasOtherPortal) {
        const saved = loadDriverDeviceProfile();
        if (saved?.autoOpenOnLaunch) return true;
      }
      return false;
    } catch {
      return false;
    }
  });

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (isAdmissionPortal) {
    return (
      <ErrorBoundary>
        {quotaBanner}
        <PublicAdmissionPortal
          onBackToErp={() => {
            window.history.replaceState({}, '', window.location.pathname);
            setIsAdmissionPortal(false);
          }}
        />
      </ErrorBoundary>
    );
  }

  if (isResultPortal) {
    return (
      <ErrorBoundary>
        {quotaBanner}
        <ErpProvider>
          <PublicResultPortal
            onBackToWebsite={() => {
              window.history.replaceState({}, '', window.location.pathname);
              setIsResultPortal(false);
            }}
          />
        </ErpProvider>
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  if (isBusDriverPortal) {
    return (
      <ErrorBoundary>
        {quotaBanner}
        <ErpProvider>
          <DriverBusTrackerPortal
            onBackToErp={() => {
              const saved = loadDriverDeviceProfile();
              if (saved?.autoOpenOnLaunch) {
                saveDriverDeviceProfile({ ...saved, autoOpenOnLaunch: false });
              }
              window.history.replaceState({}, '', window.location.pathname);
              setIsBusDriverPortal(false);
            }}
          />
        </ErpProvider>
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      {quotaBanner}
      <ErpProvider>
        <AuthGate>
          <ErpWorkspace />
        </AuthGate>
      </ErpProvider>
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
