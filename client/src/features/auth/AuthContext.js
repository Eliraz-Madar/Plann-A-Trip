import React, { createContext, useState, useContext, useEffect } from 'react';
import LoadingScreen from '../../components/LoadingScreen';
import { fetchCurrentUser, loginRequest, registerRequest, logoutRequest } from './api';

const AuthContext = createContext(null);

// The server's error contract is { error: { message, code, details? } },
// where `details` (only present on validation errors) is an array of
// { field, message } entries. This turns that into
// { message, fieldErrors: { email: '...', password: '...' } } so a form can
// show each error next to the field it belongs to, instead of just a
// generic "Validation failed".
const extractErrorInfo = (error) => {
  const apiError = error.response?.data?.error;
  const fieldErrors = {};

  if (Array.isArray(apiError?.details)) {
    for (const d of apiError.details) {
      if (d.field && !fieldErrors[d.field]) {
        fieldErrors[d.field] = d.message;
      }
    }
  }

  return {
    message: apiError?.message || 'An error occurred',
    fieldErrors
  };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The session lives in an httpOnly cookie the browser sends
    // automatically; /me tells us who (if anyone) is logged in.
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      setUser(await fetchCurrentUser());
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      // The server sets the httpOnly auth cookie on this response; the
      // body only carries the user.
      setUser(await loginRequest(email, password));
      return { success: true };
    } catch (error) {
      return { success: false, ...extractErrorInfo(error) };
    }
  };

  const register = async (name, email, password) => {
    try {
      setUser(await registerRequest(name, email, password));
      return { success: true };
    } catch (error) {
      return { success: false, ...extractErrorInfo(error) };
    }
  };

  const logout = async () => {
    try {
      // Server-side logout: clears the httpOnly cookie.
      await logoutRequest();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {loading ? <LoadingScreen label="Checking your session" /> : children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};