import type { DataIssue, Finding, FindingType } from '../server/data/types';
import { formatDate } from './format';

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
  type_normalized: 'Tüübi kirjapilt ühtlustati (suur- ja väiketähed, tühikud, ipv4 → ip).',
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

/** The concrete change behind a data issue ("before → after"), or null when the label says it all. */
export function issueDetail(f: Finding, issue: DataIssue): string | null {
  switch (issue) {
    case 'type_corrected':
      return `${JSON.stringify(f.rawType)} → ${TYPE_LABELS[f.type]}`;
    case 'type_normalized':
      return f.dataIssues.includes('type_corrected') ? null : `${JSON.stringify(f.rawType)} → ${TYPE_LABELS[f.type]}`;
    case 'timestamp_epoch':
      return `${f.rawObservedAt} → ${formatDate(f.observedAt)}`;
    case 'timestamp_invalid':
      return String(f.rawObservedAt);
    case 'case_id_normalized':
      return `${JSON.stringify(f.rawCaseId)} → ${f.caseIds.join(', ')}`;
    case 'multiple_cases':
      return f.caseIds.join(', ');
    case 'url_unsafe':
    case 'url_scheme_assumed':
      return f.rawSourceUrl;
    case 'duplicate_id':
      return `${f.rawId} → ${f.id}`;
    case 'merged_duplicates':
      return f.duplicateIds.join(', ');
    default:
      return null;
  }
}
