import { createClient } from '@/lib/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  const { data: spaces, error } = await supabase.from('spaces').select('*')

  if (error) return <p>Erro: {error.message}</p>

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Espaços de lazer</h1>
      <ul className="mt-4 space-y-2">
        {spaces?.map((s) => (
          <li key={s.id} className="rounded border p-3">{s.title}</li>
        ))}
      </ul>
    </main>
  )
}