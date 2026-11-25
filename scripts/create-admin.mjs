import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import bcrypt from 'bcryptjs'
import { createClient } from '@supabase/supabase-js'

async function askHidden(prompt) {
  if (!stdin.isTTY) throw new Error('Executa este comando num terminal interactivo.')
  stdout.write(prompt)
  stdin.setRawMode(true)
  stdin.setEncoding('utf8')
  stdin.resume()

  return new Promise((resolve, reject) => {
    let value = ''
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\u0003') {
          stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          stdout.write('\n')
          reject(new Error('Operação cancelada.'))
          return
        }
        if (character === '\r' || character === '\n') {
          stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          stdout.write('\n')
          resolve(value)
          return
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1)
          continue
        }
        value += character
      }
    }
    stdin.on('data', onData)
  })
}

async function main() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('Configura SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.')
  }

  const readline = createInterface({ input: stdin, output: stdout })
  const email = (await readline.question('Email do administrador: ')).trim().toLowerCase()
  readline.close()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Indica um endereço de email válido.')
  }

  const password = await askHidden('Palavra-passe (mínimo 12 caracteres): ')
  const confirmation = await askHidden('Confirma a palavra-passe: ')
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error('A palavra-passe deve ter entre 12 e 72 bytes.')
  }
  if (password !== confirmation) throw new Error('As palavras-passe não coincidem.')

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: existingUser, error: lookupError } = await supabase
    .from('utilizadores')
    .select('id')
    .eq('email', email)
    .maybeSingle()

  if (lookupError) throw new Error(`Não foi possível consultar utilizadores: ${lookupError.message}`)

  const senha_hash = await bcrypt.hash(password, 12)
  const result = existingUser
    ? await supabase.from('utilizadores').update({ email, senha_hash }).eq('id', existingUser.id)
    : await supabase.from('utilizadores').insert({ email, senha_hash })

  if (result.error) throw new Error(`Não foi possível guardar o administrador: ${result.error.message}`)
  console.log('Conta de administrador criada/actualizada.')
  console.log('Define ADMIN_EMAIL com este email e ADMIN_SESSION_SECRET com pelo menos 32 bytes no ambiente do servidor.')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Falha ao criar a conta de administrador.')
  process.exitCode = 1
})
