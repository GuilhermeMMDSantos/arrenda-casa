import { getAdminEmail } from '@/lib/admin-session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('spaces')
    .select('id, approved, numero_de_tel, preco_arrendamento, rua, created_at, bairros ( nome, municipios ( nome, provincias ( nome ) ) ), compartimentos ( id, foto_path, tipos_compartimento ( nome ) )')
    .order('approved', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    console.error('Não foi possível carregar os anúncios para moderação:', error)
    return Response.json({ error: 'Não foi possível carregar os anúncios.' }, { status: 500 })
  }

  const spaces = (data ?? []).map((space) => ({
    ...space,
    compartimentos: space.compartimentos.map((room) => ({
      ...room,
      photoUrl: supabase.storage.from('spaces').getPublicUrl(room.foto_path).data.publicUrl,
    })),
  }))
  return Response.json({ spaces })
}
