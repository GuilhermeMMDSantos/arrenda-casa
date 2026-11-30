import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  const supabase = createAdminClient()
  const [provincias, municipios, bairros, tipos] = await Promise.all([
    supabase.from('provincias').select('id, nome').order('nome'),
    supabase.from('municipios').select('id, provincia_id, nome').order('nome'),
    supabase.from('bairros').select('id, municipio_id, nome').order('nome'),
    supabase.from('tipos_compartimento').select('id, nome').order('nome'),
  ])
  const error = provincias.error ?? municipios.error ?? bairros.error ?? tipos.error

  if (error) {
    console.error('Não foi possível carregar as opções do formulário:', error)
    return Response.json({ error: 'Não foi possível carregar as opções do formulário.' }, { status: 500 })
  }

  return Response.json({
    provincias: provincias.data,
    municipios: municipios.data,
    bairros: bairros.data,
    tipos: tipos.data,
  })
}
