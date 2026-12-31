$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  const user = getUsers()[data.email.trim().toLowerCase()];
  if (!user || await hashPassword(data.password, user.salt) !== user.hash)
    return $('error').textContent = 'Wrong email or password.';
  setSession(user.email, false);
  location.href = 'verify.html';
});

hasDeviceUnlock().then(ok => $('device').hidden = !(ok && Object.values(getUsers()).some(u => u.passkey)));
$('device').addEventListener('click', async () => {
  try {
    const user = await usePasskey();
    if (!user) throw new Error();
    setSession(user.email, true);
    location.href = 'dashboard.html';
  } catch {
    $('error').textContent = 'Device unlock did not work. Use your email and password.';
  }
});
