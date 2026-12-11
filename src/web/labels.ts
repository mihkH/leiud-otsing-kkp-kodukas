import type { DataIssue, FindingType } from '../server/data/types';

export const TYPE_LABELS: Record<FindingType, string> = {
  ip: 'IP',
  domain: 'Domeen',
  email: 'E-post',
  handle: 'Kasutajanimi',
  alias: 'Pseudonüüm',
  wallet: 'Rahakott',
};

export const TYPE_ORDER: FindingType[] = ['domain', 'ip', 'email', 'handle', 'alias', 'wallet'];

export const ISSUE_LABELS: Record<DataIssue, string> = {
  type_normalized: 'Tüübi kirjapilt ühtlustati (nt „ email ” → email, ipv4 → ip).',
  type_corrected: 'Märgitud tüüp ei vastanud olemi kujule ja tuletati olemist.',
  entity_trimmed: 'Olemi ümbert eemaldati tühikud.',
  timestamp_epoch: 'Ajatempel oli Unixi millisekundites ja teisendati.',
  timestamp_invalid: 'Ajatemplit ei õnnestunud tõlgendada.',
  case_id_normalized: 'Juhtumi tunnus ühtlustati (tühikud, suurtähed).',
  multiple_cases: 'Leid on seotud mitme juhtumiga.',
  missing_case: 'Juhtum puudub.',
  missing_notes: 'Märkmed puuduvad.',
  url_unsafe: 'Allika URL on ebaturvaline (nt javascript: või data:) ja seda ei lingita.',
  url_missing: 'Allika URL puudub.',
  url_scheme_assumed: 'Allika URL-il puudus skeem, eeldati https://.',
  duplicate_id: 'Sama ID oli kasutusel teisel kirjel, sellele lisati järelliide.',
  merged_duplicates: 'Selle kirjega liideti topeltkirjed (vt allpool).',
};
