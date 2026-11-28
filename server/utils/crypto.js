// Encrypts private text (journal entries, chat messages) before it is saved to the database.
// AES-256-GCM gives both secrecy and tamper detection.
const crypto = require('crypto');

let warned = false;

function getKey() {
  const hex = process.env.ENCRYPTION_KEY;
  if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) return Buffer.from(hex, 'hex');
  if (!warned) {
    console.warn('ENCRYPTION_KEY missing or not 64 hex characters; deriving one from JWT_SECRET (dev only).');
    warned = true;
  }
  return crypto.createHash('sha256').update(String(process.env.JWT_SECRET || 'dev-secret')).digest();
}

function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, data].map((b) => b.toString('base64')).join('.');
}

function decrypt(stored) {
  if (!stored) return '';
  try {
    const [iv, tag, data] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '[This entry could not be decrypted]';
  }
}

module.exports = { encrypt, decrypt };