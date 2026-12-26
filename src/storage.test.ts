import { afterEach, describe, expect, it, vi } from 'vitest'
import { drawTeams, initialState, register, substitute, undo } from './domain'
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
  it('recusa dados corrompidos, jogadores duplicados e trocas inconsistentes', () => {
    const draw = swapped.draw!
    for (const raw of [
      '{',
      JSON.stringify({ ...swapped, draw: { ...draw, reserves: draw.teams[0] } }),
      JSON.stringify({ ...swapped, draw: { ...draw, reserves: ['desconhecido'] } }),
      JSON.stringify({ ...swapped, history: [] }),
    ]) {
      expect(read(raw)).toEqual({ state: initialState, error: true })
    }
  })
  it('sinaliza o bloqueio de armazenamento pelo navegador', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('Bloqueado') } })
    expect(load()).toEqual({ state: initialState, error: true })
  })
})
