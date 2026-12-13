import { createHash, randomBytes } from 'node:crypto';

const [system, subject, target = 'production'] = process.argv.slice(2);
if (!['ico', 'blog'].includes(system)) throw new Error('Usage: node scripts/create-admin-mfa-setup-token.mjs <ico|blog> <email-or-firebase-uid> [production|staging]');
if (!subject || subject.length > 160 || !/^[A-Za-z0-9@._+-]+$/.test(subject)) throw new Error('Subject contains unsupported characters.');
if (!['production', 'staging'].includes(target)) throw new Error('Target must be production or staging.');
if (system === 'ico' && !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subject) || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(subject))) throw new Error('ICO setup subject must be the bootstrap admin email or exact D1 user UUID.');
if (system === 'blog' && !/^[A-Za-z0-9_-]{1,128}$/.test(subject)) throw new Error('Blog setup subject must be the exact Firebase UID.');

const token = randomBytes(32).toString('base64url');
const tokenHash = createHash('sha256').update(token).digest('base64url');
const database = target === 'staging' ? 'sphinx-ico-portal-staging' : 'sphinx-ico-portal';
const expiry = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
const sql = `INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES('${tokenHash}','${system}','${subject}',${expiry},NULL,${Math.floor(Date.now() / 1000)});`;
console.log(`ONE_TIME_SETUP_TOKEN=${token}`);
console.log(`npx wrangler d1 execute ${database} --remote${target === 'staging' ? ' --env staging' : ''} --command "${sql}"`);
console.error('Deliver the setup token separately from the password or Google account. It expires in 24 hours and the Worker accepts it once.');
