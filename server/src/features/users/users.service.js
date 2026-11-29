const User = require('./user.model');

// Shape of a user as returned by the API -- never includes the password hash.
const toPublicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
});

const findById = (id) => User.findById(id);

const findByEmail = (email, { withPassword = false } = {}) => {
  const query = User.findOne({ email: String(email) });
  return withPassword ? query.select('+password') : query;
};

const create = async ({ name, email, password }) => {
  const user = new User({ name, email, password });
  await user.save();
  return user;
};

module.exports = { toPublicUser, findById, findByEmail, create };
