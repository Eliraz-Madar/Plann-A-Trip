import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Login from '../Login';
import { useAuth } from '../../contexts/AuthContext';

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const renderLogin = () =>
  render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>
  );

describe('Login page', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('shows an error message on failed login', async () => {
    const login = jest.fn().mockResolvedValue({ success: false, message: 'Invalid credentials' });
    useAuth.mockReturnValue({ login });

    renderLogin();

    userEvent.type(screen.getByLabelText(/email/i), 'user@example.com');
    userEvent.type(screen.getByLabelText(/password/i), 'wrong-password');
    userEvent.click(screen.getByRole('button', { name: /login/i }));

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
  });

  test('calls login with the values entered in the form on submit', async () => {
    const login = jest.fn().mockResolvedValue({ success: true });
    useAuth.mockReturnValue({ login });

    renderLogin();

    userEvent.type(screen.getByLabelText(/email/i), 'user@example.com');
    userEvent.type(screen.getByLabelText(/password/i), 'correct-password');
    userEvent.click(screen.getByRole('button', { name: /login/i }));

    await screen.findByRole('button', { name: /login/i });
    expect(login).toHaveBeenCalledWith('user@example.com', 'correct-password');
  });
});
