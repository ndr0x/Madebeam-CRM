import type { ImportPreview } from './calling-batches';

export type ImportField = 'name' | 'first' | 'last' | 'company' | 'phone' | 'email' | 'role' | 'linkedin' |
 'website' | 'domain' | 'city' | 'countryCode' | 'timeZone' | 'tier';
export type ImportMapping = Partial<Record<ImportField, number>>;
export type ImportSource = {
 columns: { index: number; label: string; samples: string[] }[];
 data: string[][];
 total: number;
};

export const IMPORT_FIELDS: ReadonlyArray<{
 key: ImportField;
 label: string;
 section: 'Identity' | 'Contact' | 'Additional';
 required: boolean;
}>;
export function callingIdentity(value: string): string;
export function parseDelimited(text: string, delimiter?: ',' | ';' | '\t'): string[][];
export function prepareCallingImport(text: string, limit?: number): ImportSource;
export function suggestCallingImportMapping(source: ImportSource): ImportMapping;
export function validateCallingImportMapping(source: ImportSource, mapping: ImportMapping): string[];
export function previewPreparedCallingImport(source: ImportSource, mapping: ImportMapping, inferEmailDomain?: boolean): ImportPreview;
export function previewCallingImport(text: string, limit?: number, mapping?: ImportMapping): ImportPreview;
