import apiClient from '../../lib/apiClient';

export const fetchCurrentUser = async () => {
  const response = await apiClient.get('/auth/me');
  return response.data.user;
};

export const loginRequest = async (email, password) => {
  const response = await apiClient.post('/auth/login', { email, password });
  return response.data.user;
};

export const registerRequest = async (name, email, password) => {
  const response = await apiClient.post('/auth/register', { name, email, password });
  return response.data.user;
};

export const logoutRequest = async () => {
  await apiClient.post('/auth/logout');
};
