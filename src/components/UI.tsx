import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check, Plus, X, type LucideIcon } from 'lucide-react'
import { newNames, type Player, type Swap } from '../domain'

export function Heading({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <h2 className="flex items-center gap-2.5"><Icon className="text-brand" size={23}/>{children}</h2>
}

export function Modal({ title, close, children }: {
  title: string; close: () => void; children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const current = dialog.current!
    current.showModal()
    return () => current.close()
  }, [])
  return (
    <dialog ref={dialog} aria-labelledby="modal-title" onCancel={close}
      onClick={event => { if (event.target === dialog.current) close() }}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="modal-title">{title}</h2>
          <button className="icon-button -mr-2" onClick={close} aria-label="Fechar"><X/></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, description, close, confirm, label, danger }: {
  title: string; description: string; close: () => void; confirm: () => void; label: string; danger?: boolean
}) {
  return <Modal title={title} close={close}>
    <p className="muted break-words">{description}</p>
    <div className="mt-6 flex flex-wrap justify-end gap-2">
      <button className="secondary" onClick={close}>Cancelar</button>
      <button className={danger ? 'danger' : 'primary'} onClick={confirm}>{label}</button>
    </div>
  </Modal>
}

export function Toggle({ checked, onChange, children, disabled }: {
  checked: boolean; onChange: () => void; children: ReactNode; disabled?: boolean
}) {
  return <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 has-disabled:opacity-50">
    <input type="checkbox" className="peer sr-only" disabled={disabled} checked={checked} onChange={onChange}/>
    <span className="box flex size-5 shrink-0 items-center justify-center rounded-md border border-slate-300 peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2">
      {checked && <Check size={15} strokeWidth={3} color="white"/>}
    </span>
    <span className="min-w-0 break-words">{children}</span>
  </label>
}

export function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]
}

export function BulkInput({ players, submit, reserves = false }: {
  players: Player[]; submit: (text: string) => void; reserves?: boolean
}) {
  const [text, setText] = useState('')
  const count = newNames(text, players).length
  return <form onSubmit={event => { event.preventDefault(); if (count) submit(text) }}>
    <label htmlFor="list" className="muted">Separe os nomes por linha, vírgula ou ponto e vírgula. Nomes repetidos serão ignorados.</label>
    <textarea id="list" rows={reserves ? 3 : 6} className="field my-4" placeholder={'Ana\nBruno\nCarla'}
      value={text} onChange={e => setText(e.target.value)}/>
    <button className="primary w-full" disabled={count === 0}>
      <Plus/>{reserves ? 'Adicionar à reserva' : 'Adicionar jogadores'} ({count})
    </button>
  </form>
}

export function Changes({ swap }: { swap: Swap }) {
  return <div className="grid gap-1 text-sm">
    <p className="flex items-start gap-1.5 text-emerald-700"><ArrowDownLeft size={19}/>
      <span className="min-w-0 break-words"><b>Entrada</b> · {swap.incoming.map(p => p.name).join(', ')}</span></p>
    <p className="flex items-start gap-1.5 text-rose-700"><ArrowUpRight size={19}/>
      <span className="min-w-0 break-words"><b>Saída</b> · {swap.outgoing.map(p => p.name).join(', ')}</span></p>
  </div>
}
