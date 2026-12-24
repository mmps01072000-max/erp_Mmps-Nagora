import { useEffect } from 'react';
import { ActiveTab } from '../types/erp';

export interface SubTabSelectEventDetail {
  tab: ActiveTab;
  subTab: string;
}

/**
 * Commands a module to switch to a specific sub-tab (e.g., from Sidebar, A-Z Hub, or Back/Next replay).
 */
export function dispatchModuleSubTab(tab: ActiveTab, subTab: string) {
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem('mmps_pending_subtab', JSON.stringify({ tab, subTab }));
    } catch {
      // Ignore storage quota
    }
    window.dispatchEvent(
      new CustomEvent<SubTabSelectEventDetail>('erp:select-subtab', {
        detail: { tab, subTab },
      })
    );
  }
}

/**
 * Reports that a module's internal sub-tab changed (e.g., user clicked an in-page tab button),
 * so Layout's Back/Next navigation history stack captures every single step accurately.
 */
export function reportActiveSubTab(tab: ActiveTab, subTab: string) {
  if (typeof window !== 'undefined' && subTab) {
    window.dispatchEvent(
      new CustomEvent<SubTabSelectEventDetail>('erp:subtab-changed', {
        detail: { tab, subTab },
      })
    );
  }
}

/**
 * React hook for module views to report their active sub-tab into the ERP Back/Next history stack.
 */
export function useReportActiveSubTab(tab: ActiveTab, subTab?: string) {
  useEffect(() => {
    if (subTab) {
      reportActiveSubTab(tab, subTab);
    }
  }, [tab, subTab]);
}
