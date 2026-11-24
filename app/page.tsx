import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'

async function SpacesList() {
  const supabase = await createClient()
  const { data: spaces, error } = await supabase.from('spaces').select('*')

  if (error) return <li>Erro: {error.message}</li>

  return (
    <>
      {spaces?.map((s) => (
        <li key={s.id} className="rounded border p-3">{s.title}</li>
      ))}
    </>
  )
}

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Espaços de lazer</h1>
      <ul className="mt-4 space-y-2">
        <Suspense fallback={<li>Carregando...</li>}>
          <SpacesList />
        </Suspense>
      </ul>
    </main>
  )
}