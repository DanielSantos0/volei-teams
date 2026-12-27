import { afterEach, describe, expect, it, vi } from 'vitest'
import { dissolveTeam, drawTeams, initialState, register, substitute, undo } from './domain'
import { load, storageKey } from './storage'

function read(raw: string | null) {
  const getItem = vi.fn(() => raw)
  vi.stubGlobal('localStorage', { getItem })
  const result = load()
  expect(getItem).toHaveBeenCalledWith(storageKey)
  return result
}

afterEach(() => vi.unstubAllGlobals())

describe('Leitura do LocalStorage', () => {
  const original = drawTeams(register(initialState, 'Ana, Bia, Caio, Dani, Eva'))
  const swapped = substitute(original, 0, original.draw!.reserves)

  it('usa o tamanho padrão no primeiro acesso', () => {
    expect(read(null)).toEqual({ state: initialState, error: false })
  })
  it('recupera a troca e a possibilidade de desfazer com outra seleção em preparo', () => {
    const saved = { ...swapped, size: 3, selected: swapped.selected.slice(1) }
    const result = read(JSON.stringify(saved))
    expect(result).toEqual({ state: saved, error: false })
    expect(undo(result.state).draw).toEqual(original.draw)
  })
  it('recupera sorteios antigos com o tamanho original e mantém o desfazer', () => {
    const { teams, reserves, lastSwap } = swapped.draw!
    const legacy = { ...swapped, size: 6, draw: { teams, reserves, lastSwap } }
    const result = read(JSON.stringify(legacy))
    expect(result).toEqual({ state: { ...swapped, size: 6 }, error: false })
    expect(undo(result.state).draw).toEqual(original.draw)
  })
  it('recupera times com números não consecutivos e partidas só com reservas', () => {
    const start = drawTeams(register(original, 'Fê, Gui, Hugo, Isa'))
    const next = dissolveTeam(substitute(start, 1, start.draw!.reserves), 0)
    expect(read(JSON.stringify(next))).toEqual({ state: next, error: false })
    const empty = dissolveTeam(next, 0)
    expect(read(JSON.stringify(empty))).toEqual({ state: empty, error: false })
  })
  it('carrega partidas anteriores à imunidade e protege a última entrada confirmada', () => {
    const legacy = JSON.stringify(swapped, (key, value) =>
      ['immunity', 'previousEntrants', 'lastEntrants'].includes(key) ? undefined : value)
    const { state, error } = read(legacy)
    expect(error).toBe(false)
    expect(state.immunity).toBe(true)
    expect(state.draw!.lastEntrants).toEqual([original.draw!.reserves])
    expect(undo(state).draw).toEqual(original.draw)
  })
  it('preserva a preferência e restaura os escudos ao desfazer após recarregar', () => {
    const off = substitute({ ...swapped, immunity: false }, 0, swapped.draw!.reserves)
    const { state, error } = read(JSON.stringify(off))
    expect(error).toBe(false)
    expect(state.immunity).toBe(false)
    expect(undo(state).draw).toEqual({ ...swapped.draw, lastSwap: null })
  })
  it('recusa dados corrompidos, jogadores duplicados e trocas inconsistentes', () => {
    const draw = swapped.draw!
    for (const raw of [
      '{',
      JSON.stringify({ ...swapped, draw: { ...draw, reserves: draw.teams[0] } }),
      JSON.stringify({ ...swapped, draw: { ...draw, reserves: ['desconhecido'] } }),
      JSON.stringify({ ...swapped, history: [] }),
      JSON.stringify({ ...swapped, immunity: 'false' }),
      JSON.stringify({ ...swapped, draw: { ...draw, lastEntrants: [draw.reserves] } }),
      JSON.stringify({ ...swapped, draw: { ...draw, lastEntrants: [] } }),
      JSON.stringify({ ...swapped, draw: { ...draw, teamSize: 3 } }),
      JSON.stringify({ ...swapped, draw: { ...draw, teamIds: [] } }),
      JSON.stringify({ ...swapped, draw: { ...draw, teamIds: [1] } }),
    ]) {
      expect(read(raw)).toEqual({ state: initialState, error: true })
    }
  })
  it('sinaliza o bloqueio de armazenamento pelo navegador', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('Bloqueado') } })
    expect(load()).toEqual({ state: initialState, error: true })
  })
})
