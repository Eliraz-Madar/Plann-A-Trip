import api from './api';
import { isTimeoutError, TIMEOUT_MESSAGE } from '../utils/httpErrors';

export const getUnsplashImage = async (query) => {
  try {
    const response = await api.get('/api/images/search', { params: { query } });
    return {
      success: true,
      imageUrl: response.data.imageUrl,
      photographer: response.data.photographer,
      description: response.data.description,
    };
  } catch (error) {
    console.error(`Error fetching image for "${query}":`, error);
    const message = isTimeoutError(error)
      ? TIMEOUT_MESSAGE
      : error.response?.data?.error?.message || error.message;
    return { success: false, error: message };
  }
};
