// Passkeys: the phone shows its own unlock screen. The website never sees the face or fingerprint.
const toText = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const random = () => crypto.getRandomValues(new Uint8Array(32));

async function hasDeviceUnlock() {
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
}

async function createPasskey(user) {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: random(),
    rp: { name: 'My Account' },
    user: { id: random(), name: user.email, displayName: user.name },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }
  }});
  saveUser({ ...user, passkey: toText(cred.rawId) });
}

async function usePasskey() {
  const cred = await navigator.credentials.get({ publicKey: { challenge: random(), userVerification: 'required' } });
  return Object.values(getUsers()).find(u => u.face && u.passkey === toText(cred.rawId));
}
