export function appBody(app: string, fields: Record<string, string>): string {
  const pairs = Object.entries(fields)
    .map(([key, value]) => `'${key}', ${value}`)
    .join(", ");

  return `jsonb_strip_nulls(jsonb_build_object('appId', ${app}.id, 'title', ${app}.title,
      'slug', ${app}.slug, ${pairs}))`;
}
