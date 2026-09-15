import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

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
    // Nothing to read from localStorage anymore -- if the browser is
    // holding a valid auth cookie, it gets sent automatically and the
    // server tells us who's logged in.
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data.user);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await api.post('/api/auth/login', { email, password });
      // The server also sets an httpOnly cookie on this response -- that's
      // what actually authenticates future requests. We deliberately don't
      // store response.data.token anywhere on the client (that was the
      // XSS-vulnerable localStorage pattern this replaces).
      setUser(response.data.user);
      return { success: true };
    } catch (error) {
      return { success: false, ...extractErrorInfo(error) };
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await api.post('/api/auth/register', { name, email, password });
      setUser(response.data.user);
      return { success: true };
    } catch (error) {
      return { success: false, ...extractErrorInfo(error) };
    }
  };

  const logout = async () => {
    try {
      // Real server-side logout now: this clears the httpOnly cookie.
      await api.post('/api/auth/logout');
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
      {!loading && children}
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