import { useRef, useState } from 'react'
import {
  ArrowLeft, Armchair, ListPlus, Minus, Pencil, Plus, Shirt, Shuffle, SlidersHorizontal,
  Trash2, UserCheck, Users,
} from 'lucide-react'
import { register, removePlayer, rename, type Player, type State } from '../domain'
import { BulkInput, Confirm, Heading, Modal, Toggle, toggle } from './UI'

type Props = { state: State; update: (next: State) => void; draw: () => void; back: () => void }

export function Setup({ state, update, draw, back }: Props) {
  const { players, selected, size } = state
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [bulk, setBulk] = useState(false)
  const [editing, setEditing] = useState<Player>()
  const [removing, setRemoving] = useState<Player>()
  const [confirm, setConfirm] = useState(false)
  const nameField = useRef<HTMLInputElement>(null)
  const total = selected.length
  const all = total === players.length
  const missing = size - total
  const removingMember = removing && state.draw?.teams.flat().includes(removing.id)

  function savePlayer() {
    try {
      if (editing) {
        update(rename(state, editing.id, editing.name))
        setEditing(undefined)
      } else {
        update(register(state, input))
        setInput('')
        nameField.current?.focus()
      }
      setError('')
    } catch (e) {
      if (e instanceof Error) setError(e.message)
    }
  }

  return <>
    {state.draw && <button className="text-button mb-3" onClick={back}><ArrowLeft/>Voltar aos times atuais</button>}
    <div className="grid items-start gap-5 md:grid-cols-[1.5fr_1fr] lg:gap-6">
      <section className="panel md:self-stretch">
        <div className="flex items-center justify-between gap-1">
          <Heading icon={Users}>Jogadores <span className="badge">{players.length}</span></Heading>
          <button className="soft compact" onClick={() => setBulk(true)}><ListPlus/>Adicionar lista</button>
        </div>

        <form className="mt-5 flex gap-2.5" onSubmit={event => { event.preventDefault(); savePlayer() }}>
          <input ref={nameField} className="field min-w-0 flex-1" placeholder="Nome do jogador" aria-label="Nome do jogador"
            value={input} onChange={event => { setInput(event.target.value); setError('') }}/>
          <button className="primary" aria-label="Adicionar jogador"><Plus/><span className="hidden sm:inline">Adicionar</span></button>
        </form>
        {error && !editing && <p role="alert">{error}</p>}

        {players.length ? <>
          <div className="mt-4 flex items-center justify-between gap-2 border-b border-line pb-2 text-sm">
            <Toggle checked={all} onChange={() => update({ ...state, selected: all ? [] : players.map(p => p.id) })}>
              {all ? 'Desmarcar todos' : 'Selecionar todos'}
            </Toggle>
            <span className="text-muted">{total} de {players.length}</span>
          </div>
          <ul className="max-h-[45dvh] divide-y divide-line overflow-y-auto">
            {players.map(player => <li key={player.id} className="flex items-center py-1 font-semibold">
              <Toggle checked={selected.includes(player.id)}
                onChange={() => update({ ...state, selected: toggle(selected, player.id) })}>{player.name}</Toggle>
              <button className="icon-button" aria-label={'Editar ' + player.name}
                onClick={() => { setEditing(player); setError('') }}><Pencil/></button>
              <button className="icon-button hover:text-red-600" aria-label={'Excluir ' + player.name}
                onClick={() => setRemoving(player)}><Trash2/></button>
            </li>)}
          </ul>
        </> : <div className="empty">
          <img src="/camisas.svg" alt="" width="156" height="83"/>
          <h3>Nenhum jogador ainda</h3>
          <p className="muted">Digite um nome ou adicione uma lista.</p>
        </div>}
      </section>

      <section className="panel md:sticky md:top-5">
        <div className="sm:flex sm:min-h-10"><Heading icon={SlidersHorizontal}>Configuração</Heading></div>
        <div className="my-5 flex items-center justify-between gap-2 font-semibold">
          Jogadores por time
          <div className="stepper">
            <button aria-label="Diminuir jogadores por time" disabled={size === 1}
              onClick={() => update({ ...state, size: size - 1 })}><Minus/></button>
            <output aria-label="Jogadores por time">{size}</output>
            <button aria-label="Aumentar jogadores por time" onClick={() => update({ ...state, size: size + 1 })}><Plus/></button>
          </div>
        </div>
        <dl className="summary">
          <div><dt><UserCheck/>Selecionados</dt><dd>{total}</dd></div>
          <div><dt><Shirt/><span>Times<span className="hidden sm:inline"> completos</span></span></dt><dd>{Math.floor(total / size)}</dd></div>
          <div><dt><Armchair/>Reservas</dt><dd>{total % size}</dd></div>
        </dl>
        <button className="primary mt-5 min-h-13 w-full text-base" disabled={missing > 0}
          onClick={() => state.draw ? setConfirm(true) : draw()}>
          <Shuffle/>{state.draw ? 'Sortear novamente' : 'Sortear times'}
        </button>
        {missing > 0 && <p className="mt-3 text-center text-sm text-muted">
          Selecione pelo menos {size} {size === 1 ? 'jogador' : 'jogadores'}.
        </p>}
      </section>
    </div>

    {bulk && <Modal title="Adicionar lista" close={() => setBulk(false)}>
      <BulkInput players={players} submit={text => {
        update(register(state, text)); setError(''); setBulk(false)
      }}/>
    </Modal>}
    {editing && <Modal title="Editar jogador" close={() => { setEditing(undefined); setError('') }}>
      <form onSubmit={event => { event.preventDefault(); savePlayer() }}>
        <input className="field" aria-label="Novo nome" value={editing.name}
          onChange={event => { setEditing({ ...editing, name: event.target.value }); setError('') }}/>
        {error && <p role="alert">{error}</p>}
        <button className="primary mt-5 w-full">Salvar alterações</button>
      </form>
    </Modal>}
    {removing && <Confirm title="Excluir jogador?" danger label="Excluir" close={() => setRemoving(undefined)}
      description={removingMember
        ? 'Excluir ' + removing.name + ' vai encerrar o sorteio atual. Para manter os times, faça uma substituição antes de excluir.'
        : 'Excluir ' + removing.name + ' do cadastro e de qualquer lista de reservas?'}
      confirm={() => { update(removePlayer(state, removing.id)); setRemoving(undefined) }}/>}
    {confirm && <Confirm title="Sortear novamente?" label="Sortear" close={() => setConfirm(false)}
      description="Os times e as reservas atuais serão substituídos. O histórico será mantido."
      confirm={draw}/>}
  </>
}
