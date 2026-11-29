import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '../features/auth';
import Home from '../pages/Home';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import PlanTripPage from '../pages/PlanTripPage';
import MyTripsPage from '../pages/MyTripsPage';

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route
      path="/plan"
      element={
        <ProtectedRoute>
          <PlanTripPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/trips"
      element={
        <ProtectedRoute>
          <MyTripsPage />
        </ProtectedRoute>
      }
    />
  </Routes>
);

export default AppRoutes;
