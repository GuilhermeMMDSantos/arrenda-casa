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
  if (!isUuid(id)) return Response.json({ error: 'Mensagem inválida.' }, { status: 400 })

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('feedback')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Não foi possível eliminar a mensagem de feedback:', error)
    return Response.json({ error: 'Não foi possível eliminar a mensagem.' }, { status: 500 })
  }
  if (!data) return Response.json({ error: 'Esta mensagem já não existe.' }, { status: 404 })

  return Response.json({ deleted: true })
}
