import type { MetadataRoute } from 'next'
import { createClient } from '@/lib/supabase/server'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000')
  const siteOrigin = new URL(siteUrl).origin

  const supabase = await createClient()
  const { data: spaces, error } = await supabase
    .from('spaces')
    .select('id')
    .eq('approved', true)

  if (error) {
    console.error('Não foi possível gerar o sitemap:', error)
    throw new Error('Não foi possível gerar o sitemap.')
  }

  return [
    { url: new URL('/', siteOrigin).toString() },
    ...(spaces ?? []).map(({ id }) => ({
      url: new URL(`/espacos/${id}`, siteOrigin).toString(),
    })),
  ]
}
