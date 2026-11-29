import api from '../../../lib/apiClient';
import { isTimeoutError, TIMEOUT_MESSAGE } from '../../../lib/httpErrors';

export const getUnsplashImage = async (query) => {
  try {
    const response = await api.get('/images/search', { params: { query } });
    if (!response.data?.imageUrl) {
      return { success: false, error: 'No image found' };
    }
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
