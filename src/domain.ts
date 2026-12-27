export type Player = { id: string; name: string }
export type Draw = {
  teams: string[][]
  teamSize: number
  // Stable zero-based numbers, also stored in Swap.team. Positions can change.
  teamIds: number[]
  // Most recent substitution per team, retained even while immunity is off.
  lastEntrants: string[][]
  reserves: string[]
  lastSwap: string | null
}
export type Swap = {
  id: string
  date: number
  team: number
  incoming: Player[]
  outgoing: Player[]
  previousEntrants?: string[]
  undone: boolean
}
export type State = {
  players: Player[]
  selected: string[]
  immunity: boolean
  size: number
  draw: Draw | null
  history: Swap[]
}

export const initialState: State = {
  players: [], selected: [], immunity: true, size: 4, draw: null, history: [],
}

const unique = (ids: string[]) => new Set(ids).size === ids.length
const contains = (group: string[], ids: string[]) => ids.every(id => group.includes(id))
const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').normalize()
const key = (name: string) => normalize(name).toLocaleLowerCase('pt-BR')
// getRandomValues also works over HTTP when testing on a phone via the LAN.
const createId = () => crypto.getRandomValues(new Uint32Array(4)).join('-')

export function newNames(text: string, players: Player[]) {
  const seen = new Set(players.map(p => key(p.name)))
  return text.split(/[\n,;]+/).map(normalize).filter(name => {
    if (!name || seen.has(key(name))) return false
    seen.add(key(name))
    return true
  })
}

export function register(state: State, text: string, asReserves = false): State {
  const added = newNames(text, state.players).map(name => ({ id: createId(), name }))
  if (!added.length) throw new Error('Informe um nome que ainda não esteja cadastrado.')
  const ids = added.map(p => p.id)
  const next = {
    ...state, players: [...state.players, ...added], selected: [...state.selected, ...ids],
  }
  return asReserves ? addReserves(next, ids) : next
}

export function rename(state: State, id: string, text: string): State {
  const name = normalize(text)
  if (!name || /[,;]/.test(name)) throw new Error('Informe um único nome válido.')
  if (state.players.some(p => p.id !== id && key(p.name) === key(name))) {
    throw new Error('Esse nome já está cadastrado. Use um sobrenome ou apelido.')
  }
  return { ...state, players: state.players.map(p => p.id === id ? { ...p, name } : p) }
}

export function addReserves(state: State, ids: string[]): State {
  const { draw } = state
  if (!draw || !ids.length || !contains(state.players.map(p => p.id), ids)
      || !unique([...draw.teams.flat(), ...draw.reserves, ...ids])) {
    throw new Error('Escolha apenas jogadores fora do sorteio atual.')
  }
  return {
    ...state, selected: [...new Set([...state.selected, ...ids])],
    draw: { ...draw, reserves: [...draw.reserves, ...ids] },
  }
}

export function dissolveTeam(state: State, team: number, leaving: string[] = []): State {
  const { draw, history } = state
  const members = draw?.teams[team]
  if (!draw || !members || !unique(leaving) || !contains(members, leaving)) {
    throw new Error('Escolha apenas jogadores do time que será dissolvido.')
  }
  const staying = members.filter(id => !leaving.includes(id))
  return {
    ...state,
    selected: state.selected.filter(id => !leaving.includes(id)),
    draw: {
      ...draw,
      teams: draw.teams.filter((_, i) => i !== team),
      teamIds: draw.teamIds.filter((_, i) => i !== team),
      lastEntrants: draw.lastEntrants.filter((_, i) => i !== team),
      reserves: [...draw.reserves, ...staying],
      lastSwap: history[0]?.team === draw.teamIds[team] ? null : draw.lastSwap,
    },
  }
}

// Fill the first gap in the sorted team numbers without renumbering other teams.
export function nextTeamId(draw: Draw) {
  const gap = draw.teamIds.findIndex((id, i) => id !== i)
  return gap === -1 ? draw.teams.length : gap
}

export function createTeamFromReserves(state: State, ids: string[]): State {
  const { draw, history } = state
  if (!draw || ids.length !== draw.teamSize || !unique(ids) || !contains(draw.reserves, ids)) {
    throw new Error('Selecione reservas suficientes para formar um time completo.')
  }
  const members = new Set(ids)
  const involved = history[0]?.outgoing.some(p => members.has(p.id))
  const index = nextTeamId(draw)
  const teams = [...draw.teams]
  const teamIds = [...draw.teamIds]
  const lastEntrants = [...draw.lastEntrants]
  teams.splice(index, 0, draw.reserves.filter(id => members.has(id)))
  teamIds.splice(index, 0, index)
  lastEntrants.splice(index, 0, [])
  return {
    ...state,
    draw: {
      ...draw, teams, teamIds, lastEntrants,
      reserves: draw.reserves.filter(id => !members.has(id)),
      lastSwap: involved ? null : draw.lastSwap,
    },
  }
}

export function removeReserve(state: State, id: string): State {
  const { draw, history } = state
  if (!draw?.reserves.includes(id)) throw new Error('Jogador fora da reserva.')
  const involved = history[0]?.outgoing.some(p => p.id === id)
  return {
    ...state, selected: state.selected.filter(other => other !== id),
    draw: {
      ...draw, reserves: draw.reserves.filter(other => other !== id),
      lastSwap: involved ? null : draw.lastSwap,
    },
  }
}

// Removing a team member ends the draw. The UI must first confirm this.
export function removePlayer(state: State, id: string): State {
  let next = state
  if (state.draw?.reserves.includes(id)) next = removeReserve(state, id)
  if (state.draw?.teams.flat().includes(id)) next = { ...state, draw: null }
  return {
    ...next, players: next.players.filter(p => p.id !== id),
    selected: next.selected.filter(other => other !== id),
  }
}

function shuffled(ids: string[], random: () => number) {
  const result = [...ids]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function drawTeams(state: State, random = Math.random): State {
  const { size, selected, players } = state
  if (!Number.isSafeInteger(size) || size < 1 || selected.length < size) {
    throw new Error('Selecione jogadores suficientes para formar ao menos um time.')
  }
  if (!unique(selected) || !contains(players.map(p => p.id), selected)) {
    throw new Error('Seleção de jogadores inválida.')
  }
  const order = shuffled(selected, random)
  const count = Math.floor(order.length / size)
  const teams = Array.from({ length: count }, (_, i) => order.slice(i * size, (i + 1) * size))
  return {
    ...state,
    draw: {
      teams, teamSize: size, teamIds: teams.map((_, i) => i), lastEntrants: teams.map(() => []),
      reserves: order.slice(count * size), lastSwap: null,
    },
  }
}

export function exitPool(draw: Draw, team: number, count: number, immunity: boolean) {
  const protectedIds = immunity ? draw.lastEntrants[team] : []
  const eligible = draw.teams[team].filter(id => !protectedIds.includes(id))
  return { eligible, protectedIds, needed: Math.max(0, count - eligible.length) }
}

function pickExits(draw: Draw, team: number, count: number, immunity: boolean, random: () => number) {
  const { eligible, protectedIds, needed } = exitPool(draw, team, count, immunity)
  const exits = shuffled(eligible, random).slice(0, count)
  if (needed) exits.push(...shuffled(protectedIds, random).slice(0, needed))
  return exits
}

// Exchange in place so undo can restore both lists in their original order.
function exchange(draw: Draw, team: number, incoming: string[], outgoing: string[], lastSwap: string | null, entrants = incoming): Draw {
  function replace(ids: string[], from: string[], to: string[]) {
    return ids.map(id => {
      const index = from.indexOf(id)
      return index < 0 ? id : to[index]
    })
  }
  return {
    ...draw,
    teams: draw.teams.map((ids, i) => i === team ? replace(ids, outgoing, incoming) : ids),
    reserves: replace(draw.reserves, incoming, outgoing),
    lastEntrants: draw.lastEntrants.map((ids, i) => i === team ? [...entrants] : ids),
    lastSwap,
  }
}

export function substitute(state: State, team: number, incoming: string[], manual?: string[], random = Math.random): State {
  const { draw, players } = state
  const members = draw?.teams[team]
  if (!draw || !members || !incoming.length || incoming.length > members.length
      || !unique(incoming) || !contains(draw.reserves, incoming)) {
    throw new Error('Selecione um time e uma quantidade válida de reservas.')
  }
  const outgoing = manual ?? pickExits(draw, team, incoming.length, state.immunity, random)
  if (outgoing.length !== incoming.length || !unique(outgoing) || !contains(members, outgoing)) {
    throw new Error('Escolha a mesma quantidade de jogadores do time para sair.')
  }
  const snapshot = (ids: string[]) => ids.map(id => players.find(p => p.id === id)!)
  const swap: Swap = {
    id: createId(), date: Date.now(), team: draw.teamIds[team], undone: false,
    incoming: snapshot(incoming), outgoing: snapshot(outgoing),
    previousEntrants: draw.lastEntrants[team],
  }
  return {
    ...state, draw: exchange(draw, team, incoming, outgoing, swap.id),
    history: [swap, ...state.history],
  }
}

export function undo(state: State): State {
  const { draw, history: [last, ...rest] } = state
  if (!draw?.lastSwap || last?.id !== draw.lastSwap || last.undone) {
    throw new Error('Não há substituição para desfazer neste sorteio.')
  }
  const back = last.outgoing.map(p => p.id)
  const out = last.incoming.map(p => p.id)
  const team = draw.teamIds.indexOf(last.team)
  if (team < 0 || !contains(draw.reserves, back) || !contains(draw.teams[team], out)) {
    throw new Error('A escalação mudou desde a última substituição.')
  }
  return {
    ...state, draw: exchange(draw, team, back, out, null, last.previousEntrants ?? []),
    history: [{ ...last, undone: true }, ...rest],
  }
}

export function formatDraw(draw: Draw, names: Map<string, string>) {
  const section = (title: string, ids: string[]) =>
    '*' + title + '*\n' + ids.map(id => '• ' + names.get(id)).join('\n')
  const parts = draw.teams.map((team, index) => section('Time ' + (draw.teamIds[index] + 1), team))
  if (draw.reserves.length) parts.push(section('Reservas', draw.reserves))
  return ['🏐 *VôleiTeams*', ...parts].join('\n\n')
}
