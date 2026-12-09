import { useEffect, useRef, useState, type ReactNode } from 'react'

// Piezas de interfaz compartidas por todos los módulos.

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon?: string }[]; value: T; onChange: (v: T) => void }): React.JSX.Element {
  return (
    <nav className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={`tabs__tab${value === t.id ? ' is-active' : ''}`} onClick={() => onChange(t.id)}>
          {t.icon && <span className="tabs__icon">{t.icon}</span>}
          {t.label}
        </button>
      ))}
    </nav>
  )
}

export function Empty({ icon, title, children }: { icon: string; title: string; children?: ReactNode }): React.JSX.Element {
  return (
    <div className="empty">
      <div className="empty__icon">{icon}</div>
      <p className="empty__title">{title}</p>
      {children && <div className="empty__body">{children}</div>}
    </div>
  )
}

/** Botón que pide un segundo clic para confirmar acciones que borran algo. */
export function ConfirmButton({ onConfirm, children = 'Borrar', className = 'btn btn--ghost btn--sm', title }: { onConfirm: () => void; children?: ReactNode; className?: string; title?: string }): React.JSX.Element {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 2500)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button
      className={`${className}${armed ? ' btn--danger' : ''}`}
      title={title}
      onClick={(e) => {
        e.stopPropagation()
        if (armed) onConfirm()
        setArmed(!armed)
      }}
    >
      {armed ? '¿Seguro?' : children}
    </button>
  )
}

/** Campo de texto que guarda al salir o al presionar Enter. */
export function InlineEdit({ value, onSave, className = '', placeholder }: { value: string; onSave: (v: string) => void; className?: string; placeholder?: string }): React.JSX.Element {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return (
    <input
      className={`inline-edit ${className}`}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() !== value && onSave(v.trim() || value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') {
          setV(value)
          e.stopPropagation()
        }
      }}
    />
  )
}

export function Stat({ value, label, icon }: { value: ReactNode; label: string; icon?: string }): React.JSX.Element {
  return (
    <div className="stat">
      {icon && <span className="stat__icon">{icon}</span>}
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }): React.JSX.Element {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" />
      <span>{label}</span>
    </label>
  )
}

/** Visor a pantalla completa para imágenes. */
export function Lightbox({ src, onClose, children }: { src: string; onClose: () => void; children?: ReactNode }): React.JSX.Element {
  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [onClose])
  return (
    <div className="lightbox" onClick={onClose}>
      <img src={src} alt="" onClick={(e) => e.stopPropagation()} />
      {children && (
        <div className="lightbox__info" onClick={(e) => e.stopPropagation()}>
          {children}
        </div>
      )}
    </div>
  )
}

/** Zona para soltar, pegar o elegir imágenes. */
export function ImageDrop({ onFiles, children, className = '', paste = false }: { onFiles: (files: File[]) => void; children?: ReactNode; className?: string; paste?: boolean }): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  useEffect(() => {
    if (!paste) return
    const onPaste = (e: ClipboardEvent): void => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [contenteditable], .excalidraw')) return
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      if (files.length) onFiles(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [onFiles, paste])
  return (
    <div
      className={`drop ${over ? 'is-over' : ''} ${className}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
        if (files.length) onFiles(files)
      }}
      onClick={() => input.current?.click()}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      {children ?? <span>Suelta imágenes aquí{paste ? ', pégalas con Ctrl+V' : ''} o haz clic para elegir</span>}
    </div>
  )
}

export const copyText = (t: string): Promise<void> => navigator.clipboard.writeText(t).catch(() => undefined)
