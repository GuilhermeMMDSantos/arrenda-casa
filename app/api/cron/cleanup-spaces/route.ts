import { createAdminClient } from '@/lib/supabase/admin'

const retentionMilliseconds = 30 * 24 * 60 * 60 * 1000
const batchSize = 50
const concurrentDeletions = 5

type ExpiredSpace = {
  id: string
  compartimentos: { foto_path: string }[] | null
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return Response.json({ error: 'A limpeza automática não está configurada.' }, { status: 503 })
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const cutoff = new Date(Date.now() - retentionMilliseconds).toISOString()
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('spaces')
    .select('id, compartimentos ( foto_path )')
    .lte('created_at', cutoff)
    .order('created_at', { ascending: true })
    .limit(batchSize)

  if (error) {
    console.error('Não foi possível procurar anúncios expirados:', error)
    return Response.json({ error: 'Não foi possível procurar anúncios expirados.' }, { status: 500 })
  }

  const expiredSpaces = (data ?? []) as ExpiredSpace[]
  let deleted = 0
  let failed = 0

  for (let index = 0; index < expiredSpaces.length; index += concurrentDeletions) {
    const batch = expiredSpaces.slice(index, index + concurrentDeletions)
    const results = await Promise.all(batch.map(async (space) => {
      const photoPaths = (space.compartimentos ?? []).map((room) => room.foto_path)
      if (photoPaths.length > 0) {
        const { error: storageError } = await supabase.storage.from('spaces').remove(photoPaths)
        if (storageError) {
          console.error(`Não foi possível remover fotografias do anúncio expirado ${space.id}:`, storageError)
          return 'failed'
        }
      }

      const { data: deletedSpace, error: deleteError } = await supabase
        .from('spaces')
        .delete()
        .eq('id', space.id)
        .lte('created_at', cutoff)
        .select('id')
        .maybeSingle()
      if (deleteError) {
        console.error(`Não foi possível apagar o anúncio expirado ${space.id}:`, deleteError)
        return 'failed'
      }
      return deletedSpace ? 'deleted' : 'skipped'
    }))

    deleted += results.filter((result) => result === 'deleted').length
    failed += results.filter((result) => result === 'failed').length
  }

  if (failed > 0) {
    return Response.json(
      { error: 'Alguns anúncios expirados não puderam ser apagados e serão tentados novamente.', deleted, failed },
      { status: 500 },
    )
  }

  return Response.json({
    deleted,
    moreMayRemain: expiredSpaces.length === batchSize,
    cutoff,
  })
}
