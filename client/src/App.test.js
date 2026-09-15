// Rendering <App /> pulls in AuthContext -> services/api.js -> axios. The
// installed axios build ships an ESM entry point that CRA's default Jest
// transform can't parse from node_modules, and even if it could, AuthContext
// would fire a real network request to check the session on mount. Mocking
// axios here fixes both: it lets the module load, and it keeps this test
// (and its trip through AuthContext) off the network.
jest.mock('axios', () => {
  const instance = {
    get: jest.fn(() => Promise.reject(new Error('mocked: not authenticated'))),
    post: jest.fn(() => Promise.resolve({ data: {} })),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  };
  return { create: () => instance, get: jest.fn(), post: jest.fn() };
});

import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the app shell without crashing', async () => {
  render(<App />);
  // Both the navbar and the Home page render their own "Login" link when
  // logged out, so this looks for at least one rather than a single match.
  const loginLinks = await screen.findAllByRole('link', { name: /^login$/i });
  expect(loginLinks.length).toBeGreaterThan(0);
});
