const axios = require('axios');
const AppError = require('../../utils/AppError');
const { DEFAULT_ORS_BASE_URL } = require('../../config/env');

const ORS_TIMEOUT_MS = 10000;
const MAX_UPSTREAM_MESSAGE_LENGTH = 300;

const getOrsConfig = () => ({
  baseUrl: (process.env.ORS_BASE_URL || DEFAULT_ORS_BASE_URL).replace(/\/+$/, ''),
  apiKey: process.env.ORS_API_KEY,
});

// ORS reports its own failures as { error: { code: <number>, message } }.
// A 404/410 *without* that body means the endpoint itself is gone (e.g. the
// api.openrouteservice.org -> api.heigit.org migration), not "no route".
const getOrsError = (data) => {
  const err = data?.error;
  if (err && typeof err === 'object' && typeof err.code === 'number') {
    return { code: err.code, message: String(err.message || '').slice(0, MAX_UPSTREAM_MESSAGE_LENGTH) };
  }
  return null;
};

const toAppError = (error, url) => {
  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
    console.error(`[ORS] Timed out after ${ORS_TIMEOUT_MS}ms: POST ${url}`);
    return AppError.gatewayTimeout('The routing service took too long to respond. Please try again.');
  }

  if (!error.response) {
    console.error(`[ORS] Network error calling POST ${url}:`, error.message);
    return AppError.badGateway('The routing service is unreachable right now. Please try again later.');
  }

  const { status, data } = error.response;
  const orsError = getOrsError(data);

  if ((status === 404 || status === 410) && !orsError) {
    console.error(
      `[ORS] Upstream endpoint returned ${status} ${status === 410 ? 'Gone' : 'Not Found'}: POST ${url} -- `
      + 'the ORS API has likely moved. Check ORS_BASE_URL and the path mapping in routes.service.js.'
    );
    return AppError.badGateway('The routing service is unavailable right now. Please try again later.');
  }

  if (status === 401 || status === 403) {
    console.error(`[ORS] Upstream rejected the API key (${status}): POST ${url} -- check ORS_API_KEY.`);
    return AppError.badGateway('The routing service is unavailable right now. Please try again later.');
  }

  if (status === 429) {
    console.warn(`[ORS] Upstream rate limit / quota hit (429): POST ${url}`);
    return AppError.serviceUnavailable('The routing service is busy. Please wait a moment and try again.');
  }

  if (status >= 400 && status < 500) {
    // Request-level problems ORS explains itself, e.g. "Route could not be
    // found" or "distance must not be greater than 6000000.0 meters".
    console.warn(`[ORS] Upstream ${status} (ORS code ${orsError?.code ?? 'n/a'}): ${orsError?.message || 'no message'}`);
    return new AppError(422, 'ROUTE_NOT_POSSIBLE', orsError?.message || 'No route could be planned for these locations.');
  }

  console.error(`[ORS] Upstream ${status} error: POST ${url}`, orsError || '');
  return AppError.badGateway('The routing service failed to plan this route. Please try again later.');
};

// Plans a route via ORS directions. Input is already zod-validated; only the
// whitelisted fields are forwarded upstream.
const getDirections = async ({ profile, coordinates, preference, roundTrip }) => {
  const { baseUrl, apiKey } = getOrsConfig();
  if (!apiKey) {
    console.error('[ORS] ORS_API_KEY is not configured');
    throw AppError.serviceUnavailable('Route planning is not configured on the server.');
  }

  const url = `${baseUrl}/openrouteservice/v2/directions/${encodeURIComponent(profile)}`;
  const payload = { coordinates, preference, instructions: false };
  if (roundTrip) {
    payload.options = { round_trip: roundTrip };
  }

  let response;
  try {
    response = await axios.post(url, payload, {
      headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
      timeout: ORS_TIMEOUT_MS,
    });
  } catch (error) {
    throw toAppError(error, url);
  }

  const routes = Array.isArray(response.data?.routes) ? response.data.routes : [];
  return {
    routes: routes.map((route) => ({
      geometry: route.geometry,
      summary: route.summary,
      bbox: route.bbox,
    })),
  };
};

module.exports = { getDirections };
