$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  const name = data.name.trim(), email = data.email.trim().toLowerCase();
  if (!name) return $('error').textContent = 'Enter your full name.';
  if (data.password !== data.confirm) return $('error').textContent = 'Passwords do not match.';
  // An account without a face has not finished registering, so it can be redone
  if (getUsers()[email]?.face) return $('error').textContent = 'This email is already registered.';
  const salt = crypto.randomUUID();
  saveUser({ name, email, salt, hash: await hashPassword(data.password, salt), created: Date.now() });
  setSession(email, false);
  location.href = 'verify.html';
});
