import { useState } from 'react'
import {
  Armchair, ArrowLeftRight, Check, Copy, EllipsisVertical, MessageCircle, Plus, ShieldCheck, Shirt, Shuffle, Undo2, UserMinus, Users,
} from 'lucide-react'
import {
  addReserves, createTeamFromReserves, dissolveTeam, exitPool, formatDraw, nextTeamId, register, removeReserve, substitute, undo, type Draw, type State,
} from '../domain'
import { BulkInput, Changes, Confirm, Heading, Modal, Toggle, toggle } from './UI'

type Props = {
  state: State
  draw: Draw
  update: (next: State) => void
  animate: (next: State) => void
  configure: () => void
}

function Shield() {
  return <ShieldCheck size={17} className="inline text-brand" role="img" aria-label="Imune no sorteio"/>
}

function TeamPicker({ draw, immunity, names, incoming, close, submit }: {
  immunity: boolean
  draw: Draw; names: Map<string, string>; incoming: string[]; close: () => void
  submit: (team: number, manual?: string[]) => void
}) {
  const [team, setTeam] = useState(0)
  const [manual, setManual] = useState(false)
  const [out, setOut] = useState<string[]>([])
  const count = incoming.length
  const { eligible, protectedIds, needed } = exitPool(draw, team, count, immunity)
  const list = (ids: string[]) => ids.map(id => names.get(id)).join(', ')
  return <Modal title="Fazer substituição" close={close}>
    <p className="mb-5 break-words text-emerald-700"><b>Entrada</b> · {incoming.map(id => names.get(id)).join(', ')}</p>
    <label htmlFor="team" className="font-bold">Time de destino</label>
    <select className="field mt-2 mb-5" id="team" value={team} onChange={event => {
      setTeam(Number(event.target.value)); setOut([])
    }}>
      {draw.teams.map((_, i) => <option key={i} value={i}>Time {draw.teamIds[i] + 1}</option>)}
    </select>
    <div className="mb-4 flex gap-2">
      <button className={!manual ? 'soft flex-1' : 'secondary flex-1'} aria-pressed={!manual}
        onClick={() => setManual(false)}><Shuffle/>Sorteio</button>
      <button className={manual ? 'soft flex-1' : 'secondary flex-1'} aria-pressed={manual}
        onClick={() => setManual(true)}><Check/>Manual</button>
    </div>
    {manual ? <>
      <p className="muted">Selecione quem vai sair ({out.length} de {count})</p>
      {protectedIds.length > 0 && <p className="muted mb-2">No modo manual, você pode escolher até quem tem escudo.</p>}
      {draw.teams[team].map(id => <Toggle key={id} checked={out.includes(id)}
        disabled={out.length === count && !out.includes(id)} onChange={() => setOut(toggle(out, id))}>
        {names.get(id)} {protectedIds.includes(id) && <Shield/>}
      </Toggle>)}
    </> : <div className="muted grid gap-2 break-words" aria-live="polite">
      {needed ? <div className="rounded-xl bg-amber-50 p-3 text-amber-900">
        <b>Imunidade flexível</b>
        {eligible.length > 0 && <p>Saída garantida de {list(eligible)}.</p>}
        {needed === protectedIds.length
          ? <p>A troca inclui todo o time, inclusive quem tem escudo: {list(protectedIds)}.</p>
          : <p>Para completar a troca, vamos sortear {needed} {needed === 1 ? 'saída' : 'saídas'} entre
            as pessoas protegidas: {list(protectedIds)}.</p>}
      </div> : <>
        <p>Vamos sortear {count} {count === 1 ? 'saída' : 'saídas'} entre {list(eligible)}.</p>
        {protectedIds.length > 0 && <p><Shield/> Fora deste sorteio: {list(protectedIds)}.</p>}
      </>}
    </div>}
    <button className="primary mt-5 w-full" disabled={manual && out.length !== count}
      onClick={() => submit(team, manual ? out : undefined)}>
      {manual ? 'Confirmar substituição' : 'Sortear e substituir'}
    </button>
  </Modal>
}

function DissolveTeamDialog({ number, members, names, losesUndo, close, confirm }: {
  number: number; members: string[]; names: Map<string, string>; losesUndo: boolean
  close: () => void; confirm: (leaving: string[]) => void
}) {
  const [leaving, setLeaving] = useState<string[]>([])
  const staying = members.length - leaving.length
  return <Modal title={`Dissolver o Time ${number}?`} close={close}>
    <p className="muted">Marque apenas quem vai embora. Essas pessoas continuam no cadastro.
      Para mandar o time inteiro à reserva, deixe todos desmarcados.</p>
    <fieldset className="my-4 min-w-0">
      <legend className="mb-1 font-bold">Quem vai embora?</legend>
      {members.map(id => <Toggle key={id} checked={leaving.includes(id)}
        onChange={() => setLeaving(toggle(leaving, id))}>{names.get(id)}</Toggle>)}
    </fieldset>
    <p className="rounded-xl bg-blue-50 px-3 py-3 text-sm font-bold text-blue-800" role="status">
      {staying === 0 ? 'Ninguém vai para a reserva.' : staying === 1 ? '1 pessoa vai para a reserva.'
        : `${staying} pessoas vão para a reserva.`}
    </p>
    {losesUndo && <p className="mt-3 text-sm text-amber-800">A última troca deste time não poderá mais ser desfeita.</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button className="secondary" onClick={close}>Cancelar</button>
      <button className="danger" onClick={() => confirm(leaving)}>Dissolver time</button>
    </div>
  </Modal>
}

const colors = ['#245bfa', '#d54827', '#088366', '#8741d0', '#c43374', '#037caa']

export function Results({ state, draw, update, animate, configure }: Props) {
  const [incoming, setIncoming] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [existing, setExisting] = useState<string[]>([])
  const [removing, setRemoving] = useState('')
  const [dissolving, setDissolving] = useState<number>()
  const [creating, setCreating] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState(false)
  const names = new Map(state.players.map(p => [p.id, p.name]))
  const assigned = new Set([...draw.teams.flat(), ...draw.reserves])
  const available = state.players.filter(p => !assigned.has(p.id))
  const last = draw.lastSwap ? state.history[0] : null
  const { teamSize } = draw
  const hasTeams = draw.teams.length > 0
  const canCreate = draw.reserves.length >= teamSize
  const nextTeam = nextTeamId(draw) + 1
  const members = incoming.length ? draw.reserves.filter(id => incoming.includes(id)) : draw.reserves.slice(0, teamSize)
  const message = formatDraw(draw, names)

  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      setFallback(true)
    }
  }

  function closeAdd() {
    setAdding(false)
    setExisting([])
  }

  return <>
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <button className="secondary grow sm:mr-auto sm:grow-0" onClick={configure}><Users/>Configurar novo sorteio</button>
      {assigned.size > 0 && <>
        <button className="secondary grow sm:grow-0" onClick={copy}>
          {copied ? <><Check/>Copiado!</> : <><Copy/>Copiar</>}
        </button>
        <a className="primary grow sm:grow-0" href={'https://wa.me/?text=' + encodeURIComponent(message)}
          target="_blank" rel="noreferrer"><MessageCircle/>WhatsApp</a>
      </>}
    </div>
    {last && <div className="panel mb-5 flex flex-wrap items-center justify-between gap-3" role="status">
      <div className="min-w-0">
        <h3 className="mb-2">Substituição no Time {last.team + 1}</h3>
        <Changes swap={last}/>
      </div>
      <button className="soft" onClick={() => { update(undo(state)); setIncoming([]) }}><Undo2/>Desfazer</button>
    </div>}
    {state.immunity && draw.lastEntrants.some(ids => ids.length > 0) &&
      <p className="muted mb-3 flex items-center gap-2"><Shield/>Proteção na próxima troca por sorteio do time</p>}
    <div className="grid items-start gap-5 lg:grid-cols-[1.9fr_1fr]">
      {hasTeams ? <div className="grid min-w-0 grid-cols-1 gap-4 min-[360px]:grid-cols-2">
        {draw.teams.map((team, index) => {
          const id = draw.teamIds[index]
          const color = colors[id] ?? 'hsl(' + (id * 137.5 % 360) + ' 70% 35%)'
          return <section key={id} className="team-card" id={'team-' + id} tabIndex={-1}>
            <div className="flex items-center justify-between py-1.5 pr-1 pl-3 sm:pr-3 sm:pl-6"
              style={{ color, background: 'color-mix(in srgb, ' + color + ' 9%, white)' }}>
              <h2><Shirt size={21} fill="currentColor"/>Time {id + 1}</h2>
              <button className="icon-button text-current" aria-label={`Opções do Time ${id + 1}`}
                aria-haspopup="dialog" onClick={() => setDissolving(index)}><EllipsisVertical/></button>
            </div>
            <ol className="divide-y divide-line">
              {team.map((id, i) => <li key={id} className={last?.incoming.some(p => p.id === id) ? 'entered' : ''}>
                <span className="text-xs text-muted">{i + 1}</span>
                <span className="min-w-0 break-words">{names.get(id)}</span>
                {state.immunity && draw.lastEntrants[index].includes(id) && <Shield/>}
              </li>)}
            </ol>
          </section>
        })}
      </div> : <p className="panel muted">Nenhum time em quadra. Forme um time com os reservas ou configure um novo sorteio.</p>}
      <section className="panel min-w-0" id="reserves" tabIndex={-1} aria-label="Reservas">
        <div className="mb-4 flex items-center justify-between">
          <Heading icon={Armchair}>Reservas <span className="badge">{draw.reserves.length}</span></Heading>
          <button className="soft" aria-label="Adicionar reservas" onClick={() => setAdding(true)}><Plus/></button>
        </div>
        {draw.reserves.length ? <>
          {canCreate ? <>
            <button className="soft mb-2 w-full" disabled={members.length !== teamSize}
              onClick={() => setCreating(true)}><Shirt/>Criar Time {nextTeam}</button>
            <p className="muted">{incoming.length
              ? `Seleção para o novo time: ${incoming.length} de ${teamSize}.`
              : teamSize === 1 ? 'Use o primeiro reserva ou marque outro nome.'
                : `Use os ${teamSize} primeiros reservas ou marque quem vai jogar.`}</p>
          </> : <p className="muted">{hasTeams ? 'Selecione quem vai entrar em um time.'
            : `Use o botão + para completar o time de ${teamSize}.`}</p>}
          <ul className="my-3 divide-y divide-line">
            {draw.reserves.map(id => <li key={id} className={'flex items-center py-1 font-semibold ' +
              (last?.outgoing.some(p => p.id === id) ? 'exited' : '')}>
              {hasTeams || canCreate ? <Toggle checked={incoming.includes(id)}
                disabled={!incoming.includes(id) && incoming.length >= teamSize}
                onChange={() => setIncoming(toggle(incoming, id))}>{names.get(id)}</Toggle>
                : <span className="min-w-0 flex-1 break-words">{names.get(id)}</span>}
              <button className="icon-button" aria-label={'Remover ' + names.get(id) + ' da reserva'}
                onClick={() => setRemoving(id)}><UserMinus/></button>
            </li>)}
          </ul>
          {hasTeams && <button className="primary w-full" disabled={!incoming.length} onClick={() => setSwapping(true)}>
            <ArrowLeftRight/>Substituir {incoming.length ? '(' + incoming.length + ')' : ''}
          </button>}
        </> : <p className="muted">Sem reservas. Use o botão + para adicionar jogadores.</p>}
      </section>
    </div>

    {dissolving !== undefined && <DissolveTeamDialog number={draw.teamIds[dissolving] + 1}
      members={draw.teams[dissolving]} names={names} losesUndo={last?.team === draw.teamIds[dissolving]}
      close={() => setDissolving(undefined)} confirm={leaving => {
        update(dissolveTeam(state, dissolving, leaving))
        setDissolving(undefined)
        setIncoming([])
        requestAnimationFrame(() => document.getElementById('reserves')?.focus())
      }}/>}
    {creating && <Confirm title={`Criar Time ${nextTeam}?`} label="Criar time" close={() => setCreating(false)}
      description={members.map(id => names.get(id)).join(', ') + '. Os outros times continuam iguais.' +
        (last?.outgoing.some(p => members.includes(p.id)) ? ' A última troca não poderá mais ser desfeita.' : '')}
      confirm={() => {
        update(createTeamFromReserves(state, members))
        setCreating(false)
        setIncoming([])
        requestAnimationFrame(() => document.getElementById('team-' + (nextTeam - 1))?.focus())
      }}/>}
    {adding && <Modal title="Adicionar reservas" close={closeAdd}>
      {!!available.length && <div className="mb-5 border-b border-line pb-5">
        <h3>Jogadores cadastrados</h3>
        {available.map(p => <Toggle key={p.id} checked={existing.includes(p.id)}
          onChange={() => setExisting(toggle(existing, p.id))}>{p.name}</Toggle>)}
        <button className="soft mt-2 w-full" disabled={!existing.length}
          onClick={() => { update(addReserves(state, existing)); closeAdd() }}>Incluir selecionados</button>
      </div>}
      <h3 className="mb-2">Novos jogadores</h3>
      <BulkInput players={state.players} reserves submit={text => { update(register(state, text, true)); closeAdd() }}/>
    </Modal>}
    {removing && <Confirm title="Remover da reserva?" label="Remover" danger close={() => setRemoving('')}
      description={names.get(removing) + ' continuará no cadastro.' +
        (last?.outgoing.some(p => p.id === removing) ? ' A última troca não poderá mais ser desfeita.' : '')}
      confirm={() => {
        update(removeReserve(state, removing))
        setIncoming(incoming.filter(id => id !== removing))
        setRemoving('')
      }}/>}
    {swapping && <TeamPicker immunity={state.immunity} incoming={incoming} draw={draw} names={names} close={() => setSwapping(false)}
      submit={(team, manual) => {
        const next = substitute(state, team, incoming, manual)
        setSwapping(false)
        setIncoming([])
        if (manual) {
          update(next)
          window.scrollTo(0, 0)
        } else animate(next)
      }}/>}
    {fallback && <Modal title="Copiar times" close={() => setFallback(false)}>
      <p className="muted mb-3">Selecione o texto e use a opção Copiar do navegador.</p>
      <textarea aria-label="Times" className="field" readOnly rows={10} value={message} onFocus={e => e.target.select()}/>
    </Modal>}
  </>
}
