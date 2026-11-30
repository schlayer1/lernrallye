import React from 'react';
import { HbsHeader } from './components/hbs/HbsHeader';
import { ZahlenRallyeApp } from './components/rallye/ZahlenRallyeApp';

export const App: React.FC = () => {
  return (
    <div className="min-h-dvh flex flex-col bg-hbs-bg text-hbs-slate">
      <HbsHeader appTitle="HBS Lern-Rallye" badgeLabel="Mathe · Deutsch · Englisch" />
      <main className="flex-1 w-full max-w-[2100px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 2xl:px-12 py-4 sm:py-6 flex flex-col justify-center">
        <ZahlenRallyeApp />
      </main>
    </div>
  );
};

export default App;
