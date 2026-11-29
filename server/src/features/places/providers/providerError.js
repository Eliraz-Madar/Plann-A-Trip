// Thrown by a POI provider; `reason` is for server logs only.
class ProviderError extends Error {
  constructor(provider, reason, { timeout = false } = {}) {
    super(`${provider}: ${reason}`);
    this.name = 'ProviderError';
    this.provider = provider;
    this.reason = reason;
    this.timeout = timeout;
  }
}

const isTimeout = (error) => error?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '');

const describeAxiosError = (error) => {
  if (isTimeout(error)) return 'timeout';
  if (error.response) return `HTTP ${error.response.status}`;
  return error.message;
};

module.exports = { ProviderError, isTimeout, describeAxiosError };
