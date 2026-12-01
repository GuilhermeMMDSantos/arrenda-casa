type CompartmentRecord = {
  tipos_compartimento: { nome: string } | null
}

export type CompartmentSummary = {
  name: string
  count: number
}

const pluralRoomNames: Record<string, string> = {
  Sala: 'Salas',
  Quarto: 'Quartos',
  Cozinha: 'Cozinhas',
  'Casa de banho': 'Casas de banho',
  'Sala de jantar': 'Salas de jantar',
  Varanda: 'Varandas',
  Escritório: 'Escritórios',
  Garagem: 'Garagens',
  Quintal: 'Quintais',
  Lavandaria: 'Lavandarias',
  Despensa: 'Despensas',
}

export function summarizeCompartments(compartments: readonly CompartmentRecord[]): CompartmentSummary[] {
  const counts = new Map<string, number>()
  for (const compartment of compartments) {
    const name = compartment.tipos_compartimento?.nome ?? 'Compartimento'
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return Array.from(counts, ([name, count]) => ({ name, count }))
}

export function formatCompartmentSummary({ name, count }: CompartmentSummary) {
  const normalizedName = name.toLocaleLowerCase('pt')
  if (count === 1) return `1 ${normalizedName}`
  const pluralName = pluralRoomNames[name]
  return pluralName
    ? `${count} ${pluralName.toLocaleLowerCase('pt')}`
    : `${count} × ${normalizedName}`
}
