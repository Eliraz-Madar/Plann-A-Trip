const axios = require('axios');
const { getEnv } = require('../../config/env');
const AppError = require('../../utils/AppError');

const OWM_FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';
const OWM_TIMEOUT_MS = 10000;

const toAppError = (error) => {
  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
    console.error(`[OpenWeatherMap] Timed out after ${OWM_TIMEOUT_MS}ms`);
    return AppError.gatewayTimeout('The weather service took too long to respond. Please try again.');
  }
  if (!error.response) {
    console.error('[OpenWeatherMap] Network error:', error.message);
    return AppError.badGateway('The weather service is unreachable right now.');
  }

  const { status } = error.response;
  if (status === 401 || status === 403) {
    console.error(`[OpenWeatherMap] Upstream rejected the API key (${status}) -- check OPENWEATHERMAP_API_KEY.`);
  } else if (status === 404 || status === 410) {
    console.error(`[OpenWeatherMap] Upstream endpoint returned ${status}: GET ${OWM_FORECAST_URL} -- the API may have moved.`);
  } else if (status === 429) {
    console.warn('[OpenWeatherMap] Upstream rate limit / quota hit (429)');
    return AppError.serviceUnavailable('The weather service is busy. Please try again shortly.');
  } else {
    console.error(`[OpenWeatherMap] Upstream ${status} error`);
  }
  return AppError.badGateway('The weather service is unavailable right now.');
};

// 5-day / 3-hour forecast, returned in OpenWeatherMap's own shape (the
// client reads .list[].main, .weather, .dt).
const getForecast = async ({ lat, lon }) => {
  const apiKey = getEnv().OPENWEATHERMAP_API_KEY;
  if (!apiKey) {
    console.error('[OpenWeatherMap] OPENWEATHERMAP_API_KEY is not configured');
    throw AppError.serviceUnavailable('Weather forecasts are not configured on the server.');
  }

  try {
    const response = await axios.get(OWM_FORECAST_URL, {
      params: { lat, lon, appid: apiKey, units: 'metric' },
      timeout: OWM_TIMEOUT_MS,
    });
    return response.data;
  } catch (error) {
    throw toAppError(error);
  }
};

module.exports = { getForecast };
