import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { api } from './services/api';
import type {
  AppPage,
  DashboardData,
  HistoryRecord,
  NotificationRecord,
  ResourcesData,
  TimetableEntry,
  ValidationResult,
} from './types';
import { Modal } from './components/common/Modal';
import { ToastContainer, type ToastMessage } from './components/common/Toast';
import { AppFooter } from './components/layout/AppFooter';
import { AppSidebar } from './components/layout/AppSidebar';
import { InstitutionalHeader } from './components/layout/InstitutionalHeader';
import { EntryHistoryModal } from './components/timetable/EntryHistoryModal';
import { DashboardPage } from './pages/DashboardPage';
import { DisruptionPage } from './pages/DisruptionPage';
import { HistoryPage } from './pages/HistoryPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { TimetablePage } from './pages/TimetablePage';

export function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [timetableEntries, setTimetableEntries] = useState<TimetableEntry[]>([]);
  const [timetableDate, setTimetableDate] = useState('');
  const [timetableValidation, setTimetableValidation] = useState<ValidationResult | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [resources, setResources] = useState<ResourcesData | null>(null);

  const [loading, setLoading] = useState(true);
  const [pendingDisruptionMsg, setPendingDisruptionMsg] = useState('');
  const [disruptionKey, setDisruptionKey] = useState(0);
  const [selectedEntry, setSelectedEntry] = useState<TimetableEntry | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [dash, tt, hist, notifs, res] = await Promise.all([
        api.getDashboard(),
        api.getTimetable(),
        api.getHistory(),
        api.getNotifications(),
        api.getResources(),
      ]);
      setDashboard(dash);
      setTimetableEntries(tt.entries);
      setTimetableDate(tt.date);
      setTimetableValidation(tt.validation);
      setHistory(hist.history);
      setNotifications(notifs.notifications);
      setResources(res);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Unable to reach ClassRescue backend API.');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleQuickReport = (text: string) => {
    setPendingDisruptionMsg(text);
    setDisruptionKey((k) => k + 1);
    setCurrentPage('disruption');
  };

  const handleReportFromEntry = (entry: TimetableEntry) => {
    const text =
      entry.subject_type === 'lab'
        ? `${entry.room_name} computers are down today.`
        : `${entry.faculty_short_name} sir is unavailable after ${entry.start_time.split(':')[0]}.`;
    handleQuickReport(text);
  };

  const handleDeleteNotification = async (id: number) => {
    try {
      await api.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      addToast('info', 'Notification removed.');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to delete notification.');
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      setPendingDisruptionMsg('');
      setDisruptionKey((k) => k + 1);
      await fetchAll();
      setResetModalOpen(false);
      addToast('success', 'Timetable reset to initial AIgnite 2026 sample data.');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to reset timetable.');
    } finally {
      setResetting(false);
    }
  };

  const conflictCount = timetableEntries.filter((e) => e.status === 'conflict').length;

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <InstitutionalHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />

      <div className="flex-1 flex min-w-0">
        <AppSidebar
          currentPage={currentPage}
          onNavigate={(page) => {
            if (page === 'disruption' && currentPage !== 'disruption') {
              setPendingDisruptionMsg('');
            }
            setCurrentPage(page);
          }}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          notificationCount={notifications.length}
          conflictCount={conflictCount}
          aiStatus={dashboard?.aiStatus}
          onRequestReset={() => setResetModalOpen(true)}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {currentPage === 'dashboard' && (
              <DashboardPage
                data={dashboard}
                loading={loading}
                onNavigate={setCurrentPage}
                onQuickReport={handleQuickReport}
                onViewEntry={setSelectedEntry}
              />
            )}

            {currentPage === 'timetable' && (
              <TimetablePage
                date={timetableDate || dashboard?.date || ''}
                entries={timetableEntries}
                validation={timetableValidation}
                loading={loading}
                onRefresh={fetchAll}
                onViewEntry={setSelectedEntry}
                onReportIssue={handleReportFromEntry}
                onOpenDisruption={() => setCurrentPage('disruption')}
              />
            )}

            {currentPage === 'disruption' && (
              <DisruptionPage
                key={disruptionKey}
                initialMessage={pendingDisruptionMsg}
                aiStatus={dashboard?.aiStatus}
                onDataMutated={fetchAll}
                onNavigate={setCurrentPage}
                onToast={addToast}
              />
            )}

            {currentPage === 'history' && <HistoryPage history={history} loading={loading} />}

            {currentPage === 'notifications' && (
              <NotificationsPage
                notifications={notifications}
                loading={loading}
                onDelete={handleDeleteNotification}
              />
            )}

            {currentPage === 'resources' && <ResourcesPage data={resources} loading={loading} />}
          </div>

          <AppFooter />
        </main>
      </div>

      {/* Modals & Toasts */}
      <EntryHistoryModal
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
        onReportIssue={handleReportFromEntry}
      />

      <Modal
        open={resetModalOpen}
        title="Reset Sample Timetable?"
        onClose={() => setResetModalOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setResetModalOpen(false)} className="rscoe-btn-ghost">
              Cancel
            </button>
            <button
              id="confirm-reset-btn"
              type="button"
              onClick={handleConfirmReset}
              disabled={resetting}
              className="rscoe-btn-primary"
            >
              <RotateCcw className="w-4 h-4" />
              {resetting ? 'Resetting...' : 'Reset to Initial Data'}
            </button>
          </>
        }
      >
        <p className="text-sm text-gray-700 leading-relaxed">
          This will restore the exact initial <strong>AIgnite 2026</strong> timetable, clear all recorded disruptions, unavailability blocks, rescheduling history, and generated notifications. Useful before starting a fresh demonstration.
        </p>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
