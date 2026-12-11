export const FINDING_TYPES = ['ip', 'domain', 'email', 'wallet', 'handle', 'alias'] as const;
export type FindingType = (typeof FINDING_TYPES)[number];

export const DATA_ISSUES = [
  'type_normalized', // case/whitespace/synonym (ipv4 → ip)
  'type_corrected', // declared type contradicted the entity's shape
  'entity_trimmed',
  'timestamp_epoch', // was an epoch-milliseconds number
  'timestamp_invalid', // could not be parsed
  'case_id_normalized', // whitespace / lowercase
  'multiple_cases', // caseId was an array
  'missing_case',
  'missing_notes',
  'url_unsafe', // non-http(s) scheme → not linkable
  'url_missing',
  'url_scheme_assumed', // 'forum.example/…' → 'https://forum.example/…'
  'duplicate_id', // id reused by an unrelated record; this one was renamed
  'merged_duplicates', // other records were merged into this one
] as const;
export type DataIssue = (typeof DATA_ISSUES)[number];

export interface Finding {
  id: string;
  rawId: string;
  caseIds: string[];
  rawCaseId: unknown;
  entity: string;
  type: FindingType;
  rawType: string;
  /** Safe, linkable http(s) URL, or null when the source URL is missing or unsafe. */
  sourceUrl: string | null;
  rawSourceUrl: string;
  /** ISO 8601 in UTC, or null when the raw value could not be parsed. */
  observedAt: string | null;
  rawObservedAt: string | number | null;
  notes: string;
  /** Ids of records that were merged into this one as duplicates. */
  duplicateIds: string[];
  dataIssues: DataIssue[];
}

export interface NormalizeStats {
  rawCount: number;
  skippedCount: number;
  findingCount: number;
  mergedCount: number;
  issueCounts: Record<DataIssue, number>;
}

export interface NormalizeResult {
  findings: Finding[];
  /** Merged duplicate id → canonical finding id. */
  aliases: Map<string, string>;
  stats: NormalizeStats;
}
