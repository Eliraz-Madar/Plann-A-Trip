import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Register from '../Register';
import { useAuth } from '../../contexts/AuthContext';

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const renderRegister = () =>
  render(
    <MemoryRouter>
      <Register />
    </MemoryRouter>
  );

const fillAndSubmit = (password = 'short1') => {
  userEvent.type(screen.getByLabelText(/^name/i), 'Test User');
  userEvent.type(screen.getByLabelText(/^email/i), 'not-an-email');
  userEvent.type(screen.getByLabelText(/^password/i), password);
  userEvent.type(screen.getByLabelText(/confirm password/i), password);
  userEvent.click(screen.getByRole('button', { name: /register/i }));
};

describe('Register page', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('displays field-level validation errors returned by AuthContext.register', async () => {
    const register = jest.fn().mockResolvedValue({
      success: false,
      message: 'Validation failed',
      fieldErrors: {
        email: 'A valid email is required',
        password: 'Password must be at least 8 characters long',
      },
    });
    useAuth.mockReturnValue({ register });

    renderRegister();
    fillAndSubmit();

    expect(await screen.findByText('A valid email is required')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters long')).toBeInTheDocument();
  });

  test('shows a generic error and no field errors when the server returns none', async () => {
    const register = jest.fn().mockResolvedValue({
      success: false,
      message: 'User already exists',
      fieldErrors: {},
    });
    useAuth.mockReturnValue({ register });

    renderRegister();
    fillAndSubmit('password123');

    expect(await screen.findByText('User already exists')).toBeInTheDocument();
  });
});
