import { initialState, type Player, type State } from './domain'

export const storageKey = 'volei-teams:v1'

function validPlayers(players: Player[]) {
  return Array.isArray(players) && players.every(p =>
    typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
}

function valid(state: State) {
  const { players, size, selected, draw, history } = state
  if (!validPlayers(players) || !Number.isSafeInteger(size) || size < 1
    || !Array.isArray(selected) || !Array.isArray(history)) return false

  const ids = new Set(players.map(p => p.id))
  const validGroup = (group: string[]) =>
    group.length === new Set(group).size && group.every(id => ids.has(id))
  if (ids.size !== players.length || !validGroup(selected)) return false
  if (!history.every(item =>
    typeof item.id === 'string' && Number.isFinite(item.date) && Number.isInteger(item.team)
    && typeof item.undone === 'boolean' && item.team >= 0
    && validPlayers(item.incoming) && validPlayers(item.outgoing)
    && item.incoming.length > 0 && item.incoming.length === item.outgoing.length)) return false
  if (draw === null) return true
  const { teams, teamIds, teamSize, reserves, lastSwap } = draw
  if (!Array.isArray(teams) || !Array.isArray(reserves)
    || !Number.isSafeInteger(teamSize) || teamSize < 1
    || !Array.isArray(teamIds) || teamIds.length !== teams.length
    || !teamIds.every((id, i) => Number.isSafeInteger(id) && id >= 0 && (!i || id > teamIds[i - 1]))
    || !teams.every(team => Array.isArray(team) && team.length === teamSize)
    || !validGroup([...teams.flat(), ...reserves])) return false
  const last = history[0]
  return lastSwap === null || (typeof lastSwap === 'string' && lastSwap === last?.id && !last.undone &&
    last.incoming.every(p => teams[teamIds.indexOf(last.team)]?.includes(p.id)) &&
    last.outgoing.every(p => reserves.includes(p.id)))
}

export function load() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw === null) return { state: initialState, error: false }
    const state: State = JSON.parse(raw)
    // Older draws used the array index as the team number and always had a team.
    const draw = state.draw
    if (draw && draw.teamIds === undefined && draw.teamSize === undefined && draw.teams[0]?.length) {
      draw.teamIds = draw.teams.map((_, i) => i)
      draw.teamSize = draw.teams[0].length
    }
    if (valid(state)) return { state, error: false }
  } catch {
    // Keep the app usable even when storage access is denied.
  }
  return { state: initialState, error: true }
}
