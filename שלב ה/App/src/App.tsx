/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { LabDataProvider } from './context/LabDataContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar, ScreenId } from './components/layout/Sidebar';
import { PatientsScreen } from './components/screens/PatientsScreen';
import { OrdersScreen } from './components/screens/OrdersScreen';
import { TestCatalogScreen } from './components/screens/TestCatalogScreen';
import { TechnicianWorkstationScreen } from './components/screens/TechnicianWorkstationScreen';
import { OperatingCrudScreen } from './components/screens/OperatingCrudScreen';
import { QueryReportsScreen, ReviewProgramsScreen } from './components/screens/ReportsScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { LaboratoryCrudScreen } from './components/screens/LaboratoryCrudScreen';
import { ToastContainer } from './components/common/ToastContainer';

const MainApp: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Cross-screen transition navigation states
  const [targetPatientForOrder, setTargetPatientForOrder] = useState<string | null>(null);
  const [targetOrderForWorkstation, setTargetOrderForWorkstation] = useState<{
    orderId: string;
    technicianId: number;
  } | null>(null);

  const handleNavigateToOrderWithPatient = (patientId: string) => {
    setTargetPatientForOrder(patientId);
    setActiveScreen('orders');
  };

  const handleNavigateToWorkstationWithOrder = (orderId: string, technicianId: number) => {
    setTargetOrderForWorkstation({ orderId, technicianId });
    setActiveScreen('workstation');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800" dir="rtl">
      {/* Top Navbar */}
      <Navbar onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)} />

      <div className="flex-1 flex overflow-hidden">
        {/* Fixed/Collapsible Sidebar - 4 navigation screens */}
        <Sidebar
          activeScreen={activeScreen}
          onSelectScreen={(screen) => setActiveScreen(screen)}
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <div role="status" className="mb-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800">
            נתונים אמיתיים מ-PostgreSQL · יצירה, עדכון ומחיקה במסך ניהול נתוני מעבדה.
            {activeScreen !== 'lab-crud' && <button className="mr-2 underline font-medium" onClick={() => setActiveScreen('lab-crud')}>פתח מסך ניהול</button>}
          </div>
          {activeScreen === 'home' && <HomeScreen onNavigate={setActiveScreen} />}
          {activeScreen === 'reports' && <QueryReportsScreen />}
          {activeScreen === 'review' && <ReviewProgramsScreen />}
          {activeScreen === 'patients' && (
            <PatientsScreen
              onNavigateToOrderWithPatient={handleNavigateToOrderWithPatient}
            />
          )}

          {activeScreen === 'orders' && (
            <OrdersScreen
              initialPatientId={targetPatientForOrder}
              onClearInitialPatient={() => setTargetPatientForOrder(null)}
              onNavigateToWorkstationWithOrder={handleNavigateToWorkstationWithOrder}
            />
          )}

          {activeScreen === 'catalog' && <TestCatalogScreen />}
          {activeScreen === 'lab-crud' && <LaboratoryCrudScreen />}
          {activeScreen === 'operating-crud' && <OperatingCrudScreen key="operating" />}
          {activeScreen === 'identity' && <OperatingCrudScreen key="identity" identityOnly />}

          {activeScreen === 'workstation' && (
            <TechnicianWorkstationScreen
              initialOrderId={targetOrderForWorkstation?.orderId}
              initialTechnicianId={targetOrderForWorkstation?.technicianId}
              onClearInitialOrder={() => setTargetOrderForWorkstation(null)}
            />
          )}
        </main>
      </div>


      {/* Floating System Toasts */}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <LabDataProvider>
      <MainApp />
    </LabDataProvider>
  );
}
