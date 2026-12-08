// PostgREST maps a top-level null to SQL NULL; docs.value is intentionally NOT NULL.
export function encodeCloudValue(value: unknown): unknown {
  return value === null ? { __frango_null: true } : value;
}
export function decodeCloudValue(value: unknown): unknown {
  return value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === 1 && '__frango_null' in value && value.__frango_null === true
    ? null : value;
}