import React from 'react';
import AppProviders from './AppProviders';
import AppRoutes from './AppRoutes';
import Navbar from '../components/Navbar';

function App() {
  return (
    <AppProviders>
      <Navbar />
      <AppRoutes />
    </AppProviders>
  );
}

export default App;
