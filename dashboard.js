const session = getSession();
const user = session && getUsers()[session.email];
if (!user?.face || !session.verified) {
  logout();
} else {
  $('hello').textContent = 'Welcome, ' + user.name.split(' ')[0];
  $('name').textContent = user.name;
  $('email').textContent = user.email;
  $('date').textContent = new Date(user.created).toDateString();
}
$('logout').addEventListener('click', logout);

if (user?.face && session.verified) {
  hasDeviceUnlock().then(ok => {
    if (user.passkey) $('note').textContent = 'Face ID / screen lock login is on.';
    else if (ok) $('enable').hidden = false;
    else $('note').textContent = 'This device or browser does not support screen lock login.';
  });
  $('enable').addEventListener('click', async () => {
    try {
      await createPasskey(user);
      $('enable').hidden = true;
      $('note').textContent = 'Done. Next time, use Face ID / screen lock on the login page.';
    } catch {
      $('note').textContent = 'Not turned on. Please try again.';
    }
  });
}
