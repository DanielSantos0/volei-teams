import { describe, expect, it } from 'vitest'
import {
  addReserves, createTeamFromReserves, dissolveTeam, drawTeams, exitPool, formatDraw, initialState, newNames, register, removePlayer,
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

describe('Times formados com reservas', () => {
  const start = drawTeams(roster(9), () => 0.999)
  const full = register(start, 'Ana, Bia, Caio, Davi', true)
  const reserves = full.draw!.reserves

  it('passa de 9 para 13 jogadores sem refazer os dois times iniciais', () => {
    const next = createTeamFromReserves(full, reserves.slice(0, 4))
    expect(next.draw!.teams).toEqual([...start.draw!.teams, reserves.slice(0, 4)])
    expect(next.draw!.reserves).toEqual([reserves[4]])
    expect(full.draw!.reserves).toHaveLength(5)
    expectPartition(next)
  })

  it('permite criar vários times e respeita a escalação atual mesmo se o próximo sorteio mudar', () => {
    const extra = register(full, 'Eva, Fábio, Gil, Hugo', true)
    const next = createTeamFromReserves({ ...extra, selected: [], size: 6 }, reserves.slice(1))
    expect(next.draw!.reserves).toEqual([reserves[0], ...extra.draw!.reserves.slice(5)])
    const more = createTeamFromReserves(next, next.draw!.reserves.slice(0, 4))
    expect(more.draw!.teams).toHaveLength(4)
    expect(more.draw!.reserves).toEqual(extra.draw!.reserves.slice(8))
    expect(more.selected).toEqual([])
    expect(more.size).toBe(6)
  })

  it('recusa grupos incompletos, grandes demais, repetidos ou com quem já joga', () => {
    expect(() => createTeamFromReserves(start, ['8'])).toThrow()
    for (const ids of [reserves, [...reserves.slice(0, 3), '8'], [...reserves.slice(0, 3), '0']]) {
      expect(() => createTeamFromReserves(full, ids)).toThrow()
    }
  })

  it('só invalida o desfazer se o novo time usar uma saída da última troca', () => {
    const swapped = substitute(full, 0, ['8'], ['0'])
    const independent = createTeamFromReserves(swapped, reserves.slice(1))
    expect(undo(independent).draw).toEqual(createTeamFromReserves(full, reserves.slice(1)).draw)
    const involved = createTeamFromReserves(swapped, swapped.draw!.reserves.slice(0, 4))
    expect(involved.history).toEqual(swapped.history)
    expect(involved.draw!.lastSwap).toBeNull()
    expect(() => undo(involved)).toThrow()
  })
})

describe('Dissolver time', () => {
  const start = drawTeams(roster(16), () => 0.999)
  const [first, second, third, fourth] = start.draw!.teams

  it('manda três pessoas à reserva e mantém quem foi embora apenas no cadastro', () => {
    const next = dissolveTeam(start, 1, ['5'])
    expect(next.draw!.teams).toEqual([first, third, fourth])
    expect(next.draw!.teamIds).toEqual([0, 2, 3])
    expect(next.draw!.reserves).toEqual(['4', '6', '7'])
    expect(next.selected).not.toContain('5')
    expect(next.players).toEqual(start.players)
    expectPartition(next)
    expectPartition(addReserves(next, ['5']))
    const text = formatDraw(next.draw!, new Map(start.players.map(p => [p.id, p.name])))
    expect(text).toContain('*Time 3*\n• Pessoa 8')
    expect(text).not.toContain('*Time 2*')
    expect(text).not.toContain('Pessoa 5')
  })

  it('mantém a fila da reserva e aceita várias saídas ou o time inteiro', () => {
    const next = dissolveTeam(dissolveTeam(start, 1), 0, ['1', '3'])
    expect(next.draw!.reserves).toEqual([...second, '0', '2'])
    const restored = createTeamFromReserves(next, second)
    expect(restored.draw!.teamIds).toEqual([0, 2, 3])
    expect(restored.draw!.teams).toEqual([second, third, fourth])
    expectPartition(restored)
    const allLeft = dissolveTeam(start, 1, second)
    expect(allLeft.draw!.reserves).toEqual([])
    expectPartition(allLeft)
  })

  it('preserva a numeração e permite desfazer a troca de outro time mesmo após recriar um time', () => {
    const next = dissolveTeam(start, 1)
    const swapped = substitute(next, 2, ['4'], ['12'])
    expect(swapped.history[0].team).toBe(3)
    const dissolved = dissolveTeam(swapped, 0)
    expect(undo(dissolved).draw).toEqual(dissolveTeam(next, 0).draw)
    const recreated = createTeamFromReserves(dissolved, first)
    expect(undo(recreated).draw).toEqual(next.draw)
    const affected = dissolveTeam(swapped, 2)
    expect(affected.history).toEqual(swapped.history)
    expect(affected.draw!.lastSwap).toBeNull()
    expect(() => undo(affected)).toThrow()
  })

  it('mantém o tamanho atual mesmo sem times em quadra', () => {
    const only = drawTeams(roster(4))
    const empty = dissolveTeam({ ...only, size: 6 }, 0)
    expect(empty.draw!.teams).toEqual([])
    expect(createTeamFromReserves(empty, empty.draw!.reserves).draw).toEqual(only.draw)
  })

  it('rejeita times inexistentes, nomes de outro time e saídas repetidas', () => {
    expect(() => dissolveTeam(initialState, 0)).toThrow()
    expect(() => dissolveTeam(start, 4)).toThrow()
    expect(() => dissolveTeam(start, 0, ['4'])).toThrow()
    expect(() => dissolveTeam(start, 0, ['1', '1'])).toThrow()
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

describe('Imunidade de substituição', () => {
  const keepOrder = () => 0.999
  const start = drawTeams(roster(11), keepOrder)
  const first = substitute(start, 0, ['8'], undefined, keepOrder)

  it('protege por uma troca do próprio time e renova só para as novas entradas', () => {
    expect(first.immunity).toBe(true)
    const other = substitute(first, 1, ['9'], undefined, keepOrder)
    const second = substitute(other, 0, ['10'], undefined, keepOrder)
    expect(second.history[0].outgoing[0].id).toBe('1')
    expect(second.draw!.lastEntrants).toEqual([['10'], ['9']])
    const third = substitute(second, 0, ['0'], undefined, keepOrder)
    expect(third.history[0].outgoing[0].id).toBe('8')
    expectPartition(third)
  })

  it('sorteia apenas o mínimo necessário entre os protegidos', () => {
    const pair = substitute(start, 0, ['8', '9'], ['0', '1'])
    const incoming = ['0', '1', '10']
    expect(exitPool(pair.draw!, 0, incoming.length, true)).toEqual({
      eligible: ['2', '3'], protectedIds: ['8', '9'], needed: 1,
    })
    for (const [value, chosen] of [[0, '9'], [0.999, '8']] as const) {
      const next = substitute(pair, 0, incoming, undefined, () => value)
      expect(next.history[0].outgoing.map(p => p.id).sort()).toEqual(['2', '3', chosen])
      expect(next.draw!.lastEntrants[0]).toEqual(incoming)
      expect(undo(next).draw).toEqual({ ...pair.draw, lastSwap: null })
      expectPartition(next)
    }
  })

  it('permite a saída manual de quem tem escudo e restaura a proteção ao desfazer', () => {
    const next = substitute(first, 0, ['9'], ['8'])
    expect(next.draw!.lastEntrants[0]).toEqual(['9'])
    expect(undo(next).draw).toEqual({ ...first.draw, lastSwap: null })
  })

  it('desliga a proteção e considera as entradas mais recentes ao religar', () => {
    const off = substitute({ ...first, immunity: false }, 0, ['9'], undefined, keepOrder)
    expect(off.history[0].outgoing[0].id).toBe('8')
    const on = substitute({ ...off, immunity: true }, 0, ['8'], undefined, keepOrder)
    expect(on.history[0].outgoing[0].id).toBe('1')
    expect(undo(on).draw).toEqual({ ...off.draw, lastSwap: null })
  })

  it('permite substituir mesmo que todas as pessoas tenham escudo', () => {
    const one = register(drawTeams(roster(4)), 'A, B, C, D', true)
    const all = substitute(one, 0, one.draw!.reserves)
    expect(exitPool(all.draw!, 0, 1, true).needed).toBe(1)
    expectPartition(substitute(all, 0, all.draw!.reserves.slice(0, 1)))
  })

  it('limpa a proteção ao recriar o time ou sortear de novo e preserva outros times', () => {
    const other = substitute(first, 1, ['9'], ['4'])
    const dissolved = dissolveTeam(other, 0)
    expect(dissolved.draw!.lastEntrants).toEqual([['9']])
    const created = createTeamFromReserves(dissolved, other.draw!.teams[0])
    expect(created.draw!.lastEntrants).toEqual([[], ['9']])
    expect(drawTeams(other).draw!.lastEntrants).toEqual([[], []])
  })
})
