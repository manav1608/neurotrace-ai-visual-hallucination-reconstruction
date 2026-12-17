import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import ErrorBoundary from './components/ErrorBoundary';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ToastContainer from './components/ToastContainer';
import DashboardView from './views/DashboardView';
import ModeAReferenceView from './views/ModeAReferenceView';
import ModeBReferenceFreeView from './views/ModeBReferenceFreeView';
import Feature2ReconstructView from './views/Feature2ReconstructView';
import FaceRevealView from './views/FaceRevealView';
import ProjectsView from './views/ProjectsView';
import SessionsHistoryView from './views/SessionsHistoryView';

function AppContent() {
  const { activeTab } = useApp();

  return (
    <div className="app-layout">
      {/* Fixed Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="main-content">
        <Header />

        <main className="page-content">
          <ErrorBoundary>
            {activeTab === 'dashboard' && <DashboardView />}
            {activeTab === 'reference' && <ModeAReferenceView />}
            {activeTab === 'reference-free' && <ModeBReferenceFreeView />}
            {activeTab === 'reconstruct' && <Feature2ReconstructView />}
            {activeTab === 'face-reveal' && <FaceRevealView />}
            {activeTab === 'projects' && <ProjectsView />}
            {activeTab === 'history' && <SessionsHistoryView />}
          </ErrorBoundary>
        </main>
      </div>

      {/* Real-time Toasts & Notifications */}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
