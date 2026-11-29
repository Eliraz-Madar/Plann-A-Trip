const User = require('../user.model');

const validUser = () => ({
  name: 'Test User',
  email: 'user@example.com',
  password: 'password123',
});

describe('User model', () => {
  test('hashes the password on save, never storing it as plaintext', async () => {
    const user = new User(validUser());
    await user.save();

    expect(user.password).not.toBe('password123');
    expect(user.password.length).toBeGreaterThan(20);
  });

  test('comparePassword returns true for the correct password', async () => {
    const user = new User(validUser());
    await user.save();

    await expect(user.comparePassword('password123')).resolves.toBe(true);
  });

  test('comparePassword returns false for an incorrect password', async () => {
    const user = new User(validUser());
    await user.save();

    await expect(user.comparePassword('wrong-password')).resolves.toBe(false);
  });

  test('does not re-hash the password when other fields are modified without changing it', async () => {
    const user = new User(validUser());
    await user.save();
    const hashAfterFirstSave = user.password;

    user.name = 'Updated Name';
    await user.save();

    expect(user.password).toBe(hashAfterFirstSave);
  });

  test('never returns the password hash from queries or JSON', async () => {
    const user = new User(validUser());
    await user.save();

    expect(user.toJSON().password).toBeUndefined();

    const loaded = await User.findById(user._id);
    expect(loaded.password).toBeUndefined();

    const withHash = await User.findById(user._id).select('+password');
    expect(withHash.password).toBe(user.password);
  });
});
