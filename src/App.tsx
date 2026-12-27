import { useEffect, useState } from 'react'
import { CircleHelp, HardDrive, History, Volleyball } from 'lucide-react'
import { drawTeams, type State } from './domain'
import { load, storageKey } from './storage'
import { Setup } from './components/Setup'
import { Results } from './components/Results'
import { Changes, Modal } from './components/UI'

export default function App() {
  const [saved] = useState(load)
  const [state, setState] = useState(saved.state)
  const [failed, setFailed] = useState(saved.error)
  const [setup, setSetup] = useState(!state.draw)
  const [panel, setPanel] = useState<'history' | 'help'>()
  const [pending, setPending] = useState<State>()
  const showingTeams = !setup && state.draw

  useEffect(() => {
    if (state === saved.state && saved.error) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [state, saved])

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => {
      setState(pending)
      setPending(undefined)
      setSetup(false)
      window.scrollTo(0, 0)
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 780)
    return () => clearTimeout(timer)
  }, [pending])

  return <>
    <header className="border-b border-line bg-white">
      <div className="wrap flex h-17 items-center justify-between sm:h-19">
        <div className="brand"><img src="/bola.svg" alt=""/>Vôlei<span>Teams</span></div>
        <nav className="flex items-center gap-1 sm:gap-4">
          <button className="history" aria-label="Histórico" onClick={() => setPanel('history')}>
            <History/><span>Histórico</span>
          </button>
          <button className="icon-button" aria-label="Como usar" onClick={() => setPanel('help')}><CircleHelp size={22}/></button>
        </nav>
      </div>
    </header>
    <main className="wrap py-5 sm:py-8">
      <div className="hero">
        <div className="relative">
          <h1>{showingTeams ? 'Times sorteados' : 'Sorteio de times'}</h1>
          <p>{showingTeams
            ? showingTeams.teams.length + ' ' + (showingTeams.teams.length === 1 ? 'time' : 'times') +
              ' de ' + showingTeams.teamSize + ' · ' + showingTeams.reserves.length +
              (showingTeams.reserves.length === 1 ? ' reserva' : ' reservas')
            : 'Adicione os jogadores e monte seus times em segundos.'}</p>
        </div>
      </div>
      {failed && <p className="mb-4" role="alert">Não foi possível acessar os dados salvos. Confira o armazenamento do navegador.</p>}
      {pending ? <div className="flex min-h-72 flex-col items-center justify-center gap-4 text-brand" role="status">
        <Volleyball className="motion-safe:animate-spin" size={60}/>
        <h2>{setup ? 'Sorteando times…' : 'Sorteando saídas…'}</h2>
      </div> : showingTeams ?
        <Results state={state} draw={showingTeams} update={setState} animate={setPending} configure={() => setSetup(true)}/> :
        <Setup state={state} update={setState} draw={() => setPending(drawTeams(state))} back={() => setSetup(false)}/>}
      {!failed && <footer className="mt-7 flex items-center justify-center gap-2 text-[13px] text-muted">
        <HardDrive size={16}/>Dados salvos neste dispositivo
      </footer>}
    </main>

    {panel === 'history' && <Modal title="Histórico de substituições" close={() => setPanel(undefined)}>
      {state.history.length ? <ol className="divide-y divide-line">
        {state.history.map(swap => <li key={swap.id} className="py-4">
          <div className="mb-2 flex flex-wrap justify-between gap-1 text-sm">
            <b>Time {swap.team + 1}{swap.undone && ' · Desfeita'}</b>
            <span className="text-muted">{new Date(swap.date).toLocaleString('pt-BR')}</span>
          </div>
          <Changes swap={swap}/>
        </li>)}
      </ol> : <p className="muted">Nenhuma substituição registrada.</p>}
    </Modal>}
    {panel === 'help' && <Modal title="Como usar" close={() => setPanel(undefined)}>
      <ol className="muted grid list-decimal gap-3 pl-5">
        <li>Digite um nome ou use <b>Adicionar lista</b>. Para pessoas com o mesmo nome, use sobrenomes ou apelidos.</li>
        <li>Marque quem vai jogar, ajuste o tamanho do time e toque em <b>Sortear times</b>. Quem sobrar fica na reserva.</li>
        <li>Em <b>Reservas</b>, marque quem vai entrar e toque em <b>Substituir</b>. Escolha o time e sorteie as saídas ou selecione os nomes manualmente.</li>
        <li>O escudo protege quem entrou na última troca do time. Se faltar gente sem escudo, o sorteio inclui só o número necessário de pessoas protegidas. Na troca manual, você escolhe livremente. Para ligar ou desligar a <b>Imunidade de substituição</b>, abra <b>Configuração</b>.</li>
        <li>Quem chegou depois? Use o <b>+</b> em <b>Reservas</b>. Quando houver um time completo, toque em <b>Criar Time</b> para usar os primeiros da lista ou marque os jogadores antes de criar.</li>
        <li>Para dissolver um time, toque em <b>⋮</b> ao lado do nome dele. Marque apenas quem vai embora e confirme em <b>Dissolver time</b>. Os demais vão para a reserva.</li>
        <li>Para editar o cadastro ou refazer o sorteio, toque em <b>Configurar novo sorteio</b>. Você pode voltar aos times sem sortear de novo.</li>
        <li>Para começar com outro grupo, toque em <b>Zerar tudo</b> na tela de configuração. Confirme apenas se quiser apagar também o cadastro e o histórico.</li>
      </ol>
      <p className="muted mt-5 border-t border-line pt-4">Os dados ficam apenas neste navegador. Limpar os dados do site apaga o cadastro e o histórico.</p>
    </Modal>}
  </>
}
