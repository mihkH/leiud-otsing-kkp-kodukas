import type { FindingType } from '../data/types.js';

/**
 * Words an analyst may use for a finding type, in English and Estonian.
 * Indexed as a low-weight field so "wallet", "rahakott" or "krüptorahakott"
 * find wallets, and "rahakott phishing" finds wallets with phishing notes.
 */
export const TYPE_NAMES: Record<FindingType, string[]> = {
  ip: ['ip', 'ipv4', 'ip-aadress', 'ip-address'],
  domain: ['domain', 'domeen', 'domeeninimi'],
  email: ['email', 'e-mail', 'e-post', 'meiliaadress', 'e-posti aadress'],
  wallet: ['wallet', 'rahakott', 'krüptorahakott', 'crypto-wallet'],
  handle: ['handle', 'username', 'kasutajanimi'],
  alias: ['alias', 'pseudonym', 'pseudonüüm', 'varjunimi'],
};
