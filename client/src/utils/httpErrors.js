// Shared helper for detecting a timed-out request (axios's built-in
// `timeout` config surfaces this as code 'ECONNABORTED' with a message
// containing "timeout"), so every service/hook can show the same
// user-facing message instead of a generic failure or an indefinite spinner.
export const isTimeoutError = (err) =>
  err?.code === 'ECONNABORTED' || /timeout/i.test(err?.message || '');

export const TIMEOUT_MESSAGE = 'This is taking longer than expected. Please try again.';
