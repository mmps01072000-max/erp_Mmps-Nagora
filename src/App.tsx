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
import { MpGovtRegistersView } from './components/modules/MpGovtRegistersView';
import { ReportsView } from './components/modules/ReportsView';
import { WebsiteSettingsView } from './components/modules/WebsiteSettingsView';
import { SocialPromotionView } from './components/modules/SocialPromotionView';
import { SmartAdvancedHubView } from './components/modules/SmartAdvancedHubView';
import { SchoolsView } from './components/modules/SchoolsView';
import { AdminCenterView } from './components/modules/AdminCenterView';
import { StudentPortalView } from './components/portals/StudentPortalView';
import { TeacherPortalDashboard } from './components/portals/TeacherPortalDashboard';
import { PublicAdmissionPortal } from './components/PublicAdmissionPortal';
import { PublicResultPortal } from './components/PublicResultPortal';
import { OfflineIndicator } from './components/PWAControls';
import { SchoolBellRunner } from './components/SchoolBellRunner';
import { InstantSaveBanner } from './components/InstantSaveBanner';
import { ActiveTab } from './types/erp';
import { getBrowserRouteSegments } from './lib/routeUtils';
import { getAllowedTabsForRole } from './lib/permissionsUtils';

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
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Application Error</h2>
            <p className="text-xs text-red-700 font-mono break-all">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer"
            >
              Reload Application
            </button>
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
  'mp_registers',
  'reports',
  'website',
  'promotion',
  'schools',
  'admin',
];

function ErpWorkspace() {
  const { userRole, accessControl } = useErp();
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

  // Dedicated Student Portal for Student / Parent Logins
  if (userRole === 'STUDENT') {
    return (
      <>
        <StudentPortalView />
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
        {activeTab === 'students' && allowedTabs.includes('students') && <StudentsView />}
        {activeTab === 'attendance' && allowedTabs.includes('attendance') && <AttendanceView />}
        {activeTab === 'finance' && allowedTabs.includes('finance') && <FinanceView />}
        {activeTab === 'accounts' && allowedTabs.includes('accounts') && <SchoolAccountsView />}
        {activeTab === 'exams' && allowedTabs.includes('exams') && <ExamsView />}
        {activeTab === 'faculty' && allowedTabs.includes('faculty') && <FacultyView />}
        {activeTab === 'academics' && allowedTabs.includes('academics') && <AcademicsView />}
        {activeTab === 'operations' && allowedTabs.includes('operations') && <OperationsView />}
        {activeTab === 'documents' && allowedTabs.includes('documents') && <DocumentsView />}
        {activeTab === 'mp_registers' && allowedTabs.includes('mp_registers') && <MpGovtRegistersView />}
        {activeTab === 'reports' && allowedTabs.includes('reports') && <ReportsView />}
        {activeTab === 'smart_hub' && allowedTabs.includes('smart_hub') && <SmartAdvancedHubView />}
        {activeTab === 'website' && allowedTabs.includes('website') && <WebsiteSettingsView />}
        {activeTab === 'promotion' && allowedTabs.includes('promotion') && <SocialPromotionView />}
        {activeTab === 'schools' && userRole === 'SUPER_ADMIN' && <SchoolsView />}
        {activeTab === 'admin' && allowedTabs.includes('admin') && <AdminCenterView />}
      </Layout>
      <SchoolBellRunner />
      <InstantSaveBanner />
    </>
  );
}

export default function App() {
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

  if (isAdmissionPortal) {
    return (
      <ErrorBoundary>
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

  return (
    <ErrorBoundary>
      <ErpProvider>
        <AuthGate>
          <ErpWorkspace />
        </AuthGate>
      </ErpProvider>
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
