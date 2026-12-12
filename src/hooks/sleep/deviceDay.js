/** The device's zone and last night's date there ("YYYY-MM-DD"), for ranges that end today. */

export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Last night's date on this device: the home strip and the trends end there. */
export const lastNight = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zone() }).format(new Date(Date.now() - 864e5));
