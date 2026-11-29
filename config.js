// Settings for Caden's Cards.
// adminPub is the PUBLIC half of Caden's admin key (safe to publish). The private half is in admin-key.txt,
// which is never uploaded. Empty adminPub = TEST MODE (orders saved in this browser only).
window.CC_CONFIG = {
  adminPub: '989e3fa04f4e95d81217b5afdfb6e0634249ce6c8e8fea8897b4dec45773fb72',
  // Free public relay servers that store the encrypted order records. No account needed on any of them.
  relays: ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.snort.social'],
  // Only used in test mode.
  testPasscode: 'caden-test'
};
