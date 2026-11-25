import { getAdminEmail, isSameOrigin } from '@/lib/admin-session'
import { isUuid } from '@/lib/phone'
import { createAdminClient } from '@/lib/supabase/admin'

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const { id } = await context.params
  if (!isUuid(id)) return Response.json({ error: 'Anúncio inválido.' }, { status: 400 })

  const supabase = createAdminClient()
  const { data: rooms, error: roomsError } = await supabase
    .from('compartimentos')
    .select('foto_path')
    .eq('space_id', id)
  if (roomsError) {
    console.error('Não foi possível obter as fotografias para apagar o anúncio:', roomsError)
    return Response.json({ error: 'Não foi possível apagar o anúncio.' }, { status: 500 })
  }

  const { data: deletedSpace, error: deleteError } = await supabase
    .from('spaces')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (deleteError) {
    console.error('Não foi possível apagar o anúncio:', deleteError)
    return Response.json({ error: 'Não foi possível apagar o anúncio.' }, { status: 500 })
  }
  if (!deletedSpace) return Response.json({ error: 'Este anúncio já não existe.' }, { status: 404 })

  const paths = (rooms ?? []).map((room) => room.foto_path)
  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from('spaces').remove(paths)
    if (storageError) {
      console.error('O anúncio foi apagado, mas algumas fotografias não foram removidas:', storageError)
      return Response.json({
        deleted: true,
        warning: 'O anúncio foi apagado, mas algumas fotografias não foram removidas do Storage.',
      }, { status: 207 })
    }
  }

  return Response.json({ deleted: true })
}
