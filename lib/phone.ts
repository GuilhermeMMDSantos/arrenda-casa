export function normalizeAngolaPhone(value: string) {
  const trimmed = value.trim()
  if (!/^[+()\d\s-]+$/.test(trimmed)) return null
  const digits = trimmed.replace(/\D/g, '')
  const localNumber = digits.startsWith('244') ? digits.slice(3) : digits

  if (!/^9\d{8}$/.test(localNumber)) return null
  return `+244${localNumber}`
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
