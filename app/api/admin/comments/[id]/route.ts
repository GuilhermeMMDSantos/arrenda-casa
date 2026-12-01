import { getAdminEmail, isSameOrigin } from '@/lib/admin-session'
import { isUuid } from '@/lib/phone'
import { readJsonBody } from '@/lib/request-body'
import { createAdminClient } from '@/lib/supabase/admin'

type ApprovalRequest = {
  approved?: unknown
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const { id } = await context.params
  if (!isUuid(id)) return Response.json({ error: 'Comentário inválido.' }, { status: 400 })

  const body = await readJsonBody(request, 1_024)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as ApprovalRequest
  if (typeof input?.approved !== 'boolean') {
    return Response.json({ error: 'O estado de aprovação é inválido.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('comments')
    .update({ approved: input.approved })
    .eq('id', id)
    .select('id, approved')
    .maybeSingle()

  if (error) {
    if (error.code === 'P0001') {
      return Response.json({
        error: 'Este anúncio já atingiu o limite de 10 comentários publicados.',
      }, { status: 409 })
    }
    console.error('Não foi possível actualizar a aprovação do comentário:', error)
    return Response.json({ error: 'Não foi possível actualizar o comentário.' }, { status: 500 })
  }
  if (!data) return Response.json({ error: 'Este comentário já não existe.' }, { status: 404 })

  return Response.json({ approved: data.approved })
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const { id } = await context.params
  if (!isUuid(id)) return Response.json({ error: 'Comentário inválido.' }, { status: 400 })

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('comments')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Não foi possível apagar o comentário:', error)
    return Response.json({ error: 'Não foi possível apagar o comentário.' }, { status: 500 })
  }
  if (!data) return Response.json({ error: 'Este comentário já não existe.' }, { status: 404 })

  return Response.json({ deleted: true })
}
