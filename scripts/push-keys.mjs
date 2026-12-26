// Makes the pair of keys that prove a notification came from this app, and the key that stamps review passes. Run once.
const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
console.log('VAPID_PUBLIC_KEY (goes in wrangler.jsonc): ', Buffer.from(await crypto.subtle.exportKey('raw', k.publicKey)).toString('base64url'))
console.log('VAPID_PRIVATE_KEY (secret, for `npx wrangler secret put VAPID_PRIVATE_KEY`): ', (await crypto.subtle.exportKey('jwk', k.privateKey)).d)
console.log('REVIEW_KEY (secret, for `npx wrangler secret put REVIEW_KEY`): ', Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex'))
