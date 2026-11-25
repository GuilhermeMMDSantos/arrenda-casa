export async function readJsonBody(request: Request, maximumBytes = 32_768) {
  const declaredLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > maximumBytes) {
    return { data: null, error: 'O pedido excede o tamanho permitido.' }
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maximumBytes) {
    return { data: null, error: 'O pedido excede o tamanho permitido.' }
  }

  try {
    return { data: JSON.parse(text) as unknown, error: null }
  } catch {
    return { data: null, error: 'O corpo do pedido não contém JSON válido.' }
  }
}
