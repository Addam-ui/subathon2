export const DEFAULT_CONFIG = {
  twitchChannel: 'fufinkaa',
  currency: 'CZK',

  // Timer
  startingTimeSeconds: 6 * 60 * 60, // 6h default (změň v Nastavení)
  autoStartOnFirstEvent: true,

  // Časové pravidla
  timeRules: {
    subTierMinutes: { 1: 10, 2: 15, 3: 20 },
    donatePer100: { amount: 100, minutes: 15, currency: 'CZK' },
    bitsSecondsPerBit: 1, // default (uprav v Nastavení)
  },

  // StreamElements
  streamElementsJwt: '', // vlož v Nastavení (JWT / Secrets) – používá se jen v HOST módu

  // Sdílený režim (backend na Netlify) – aby všichni viděli stejné hodnoty
  sharedEnabled: true, // default: veřejný VIEW režim (diváci nic nenastavují)
  hostMode: false,
  adminKey: '',
  sharedPollMs: 1000,
  sharedPushMs: 1000,

  // UI
  theme: 'purple',
  showStream: true,
  showChat: true,
  feedMaxItems: 8,
  slideshowIntervalMs: 9000,
  soundEnabled: true,
  volume: 0.6,
};
