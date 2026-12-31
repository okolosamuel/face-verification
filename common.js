const $ = id => document.getElementById(id);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const getUsers = () => read(localStorage, 'users') || {};
const saveUser = user => localStorage.setItem('users', JSON.stringify({ ...getUsers(), [user.email]: user }));
const getSession = () => read(sessionStorage, 'session');
const setSession = (email, verified) => sessionStorage.setItem('session', JSON.stringify({ email, verified }));
const logout = () => { sessionStorage.removeItem('session'); location.replace('index.html'); };

// Passwords are never stored as plain text
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 100000, salt: new TextEncoder().encode(salt) }, key, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
}
