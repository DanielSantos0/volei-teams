import { describe, expect, it } from 'vitest'
import {
  addReserves, drawTeams, formatDraw, initialState, newNames, register, removePlayer,
  removeReserve, rename, substitute, undo, type State,
} from './domain'

function roster(count: number): State {
  const players = Array.from({ length: count }, (_, i) => ({ id: String(i), name: 'Pessoa ' + i }))
  return { ...initialState, players, selected: players.map(p => p.id) }
}

function expectPartition(state: State) {
  const { teams, reserves } = state.draw!
  expect([...teams.flat(), ...reserves].sort()).toEqual([...state.selected].sort())
  expect(teams.every(team => team.length === state.size)).toBe(true)
}

describe('Cadastro', () => {
  it('normaliza espaços, ignora nomes vazios e repetidos e seleciona novos jogadores', () => {
    const state = register(initialState, ' Lia , Júlio; Lia\n\n Max  Silva; júlio')
    expect(state.players.map(p => p.name)).toEqual(['Lia', 'Júlio', 'Max Silva'])
    expect(state.selected).toHaveLength(3)
    expect(newNames('LIA, Luiz', state.players)).toEqual(['Luiz'])
    expect(() => rename(state, state.selected[0], 'Júlio')).toThrow()
    expect(rename(state, state.selected[0], 'Isa').players[0].name).toBe('Isa')
    expect(removePlayer(state, state.selected[0]).selected).toHaveLength(2)
  })
})

describe('Sorteio', () => {
  it.each([[12, 3, 0], [13, 3, 1], [15, 3, 3], [16, 4, 0]])(
    '%i jogadores formam %i times e %i reservas', (count, teams, reserves) => {
      const state = drawTeams(roster(count))
      expect(state.draw!.teams).toHaveLength(teams)
      expect(state.draw!.reserves).toHaveLength(reserves)
      expectPartition(state)
    })
  it('usa apenas os selecionados e embaralha sem modificar a entrada', () => {
    const state = { ...roster(6), size: 2, selected: ['0','1','3','4','5'] }
    const next = drawTeams(state, () => 0)
    expect(next.draw!.teams).toEqual([['1','3'], ['4','5']])
    expect(state.selected[0]).toBe('0')
    expectPartition(next)
  })
  it('rejeita tamanhos e seleções inválidos', () => {
    for (const size of [0, -1, 1.5, 5, NaN]) {
      expect(() => drawTeams({ ...roster(4), size })).toThrow()
    }
    for (const selected of [['0','1','2','0'], ['0','1','2','9']]) {
      expect(() => drawTeams({ ...roster(4), selected })).toThrow()
    }
  })
  it('preserva as regras para grupos e tamanhos variados', () => {
    for (let size = 1; size <= 9; size++) {
      for (let count = size; count <= 35; count++) {
        const state = drawTeams({ ...roster(count), size })
        expectPartition(state)
        expect(state.draw!.reserves.length).toBe(count % size)
        if (count % size) expectPartition(substitute(state, 0, state.draw!.reserves))
      }
    }
  })
})

describe('Substituições', () => {
  const state = drawTeams(roster(11), () => 0.999)
  it('sorteia duas saídas sem tocar no outro time', () => {
    const next = substitute(state, 1, ['8','10'], undefined, () => 0)
    expect(next.draw!.teams[0]).toBe(state.draw!.teams[0])
    expect(next.draw!.reserves).toEqual(['5','9','6'])
    expectPartition(next)
  })
  it('troca manualmente, desfaz após recarregar e preserva os registros', () => {
    const next = substitute(state, 0, ['10','9'], ['2','0'])
    expect(next.draw!.teams[0]).toEqual(['9','1','10','3'])
    expectPartition(next)
    const undone = undo(JSON.parse(JSON.stringify(next)))
    expect(undone.draw).toEqual(state.draw)
    expect(undone.history[0].undone).toBe(true)
    expect(() => undo(undone)).toThrow()
    expect(() => undo(drawTeams(next))).toThrow()
  })
  it('recusa trocas vazias, repetidas, desiguais e fora da escalação', () => {
    for (const ids of [[], ['1'], ['8','8'], ['20']]) {
      expect(() => substitute(state, 0, ids)).toThrow()
    }
    for (const ids of [['2'], ['2','2'], ['2','4']]) {
      expect(() => substitute(state, 0, ['8','9'], ids)).toThrow()
    }
    expect(() => substitute(state, 2, ['8'])).toThrow()
    const extra = register(state, 'X, Y', true)
    expect(() => substitute(extra, 0, extra.draw!.reserves)).toThrow()
  })
  it('inclui novos reservas, remove sem excluir e permite reintegrar', () => {
    const next = register(state, 'Nova', true)
    expectPartition(next)
    const removed = removeReserve(next, '8')
    expect(removed.players).toHaveLength(12)
    expectPartition(removed)
    expect(addReserves(removed, ['8']).draw!.reserves).toContain('8')
    expect(() => addReserves(removed, ['1'])).toThrow()
    expect(() => addReserves(removed, ['9'])).toThrow()
    expect(removePlayer(removed, '1').draw).toBeNull()
  })
  it('mantém reservas extras ao desfazer e protege contra remoções incompatíveis', () => {
    const next = substitute(state, 0, ['8'], ['0'])
    expectPartition(undo(register(next, 'Extra', true)))
    expect(() => undo(removeReserve(next, '0'))).toThrow()
  })
  it('compartilha nomes e equipes atuais', () => {
    const names = new Map(state.players.map(p => [p.id, p.name]))
    const text = formatDraw(state.draw!, names)
    expect(text).toContain('*Time 2*\n• Pessoa 4')
    expect(text).toContain('*Reservas*\n• Pessoa 8')
  })
})
