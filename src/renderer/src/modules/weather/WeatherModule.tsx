import { useEffect, useState } from 'react'
import { useSettings, type City } from '../../stores/data'
import { Empty } from '../../ui/kit'
import { describe, searchCity, useWeather } from './weather'

export function WeatherModule(): React.JSX.Element {
  const city = useSettings((s) => s.city)
  const setSettings = useSettings((s) => s.set)
  const w = useWeather()
  const [editing, setEditing] = useState(!city)
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const choose = (c: City): void => {
    setSettings({ city: c })
    setEditing(false)
    setTimeout(() => void useWeather.getState().refresh(), 0)
  }

  if (editing || !city) return <CityPicker onPick={choose} onCancel={city ? () => setEditing(false) : undefined} />

  const d = w.data
  const cur = d ? describe(d.code, d.isDay) : null
  return (
    <div className="stack">
      <div className="row row--between">
        <button className="btn btn--ghost btn--sm" onClick={() => setEditing(true)}>
          📍 {city.name.split(',')[0]}
        </button>
        <span className="muted small">
          {now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })} ·{' '}
          <button className="link" onClick={() => void w.refresh()} disabled={w.loading}>
            {w.loading ? 'actualizando…' : 'actualizar'}
          </button>
        </span>
      </div>
      {w.error && <div className="notice">{w.error}. Revisa tu conexión a internet.</div>}
      {d && cur ? (
        <>
          <div className="wx-now">
            <span className="wx-now__icon">{cur.icon}</span>
            <div>
              <div className="wx-now__temp">{Math.round(d.temp)}°</div>
              <div>{cur.label}</div>
              <div className="muted small">
                Sensación {Math.round(d.feels)}° · 💧 {d.humidity}% · 💨 {Math.round(d.wind)} km/h
              </div>
              <div className="muted small">
                🌅 {d.sunrise.slice(11, 16)} · 🌇 {d.sunset.slice(11, 16)}
              </div>
            </div>
          </div>
          <div className="wx-hours">
            {d.hourly.map((h) => (
              <div key={h.time} className="wx-hours__h">
                <span className="muted small">{h.time.slice(11, 13)}h</span>
                <span>{describe(h.code).icon}</span>
                <span>{Math.round(h.temp)}°</span>
              </div>
            ))}
          </div>
          <div className="wx-days">
            {d.daily.map((day, i) => (
              <div key={day.date} className="wx-days__d">
                <span className="wx-days__name">{i === 0 ? 'Hoy' : new Date(day.date + 'T12:00').toLocaleDateString('es', { weekday: 'long' })}</span>
                <span>{describe(day.code).icon}</span>
                <span className="muted small">{day.rain ? `💧${day.rain}%` : ''}</span>
                <span>
                  <strong>{Math.round(day.max)}°</strong> <span className="muted">{Math.round(day.min)}°</span>
                </span>
              </div>
            ))}
          </div>
          <p className="muted small">La vista de la ventana cambia con el clima real. Datos de Open-Meteo.</p>
        </>
      ) : (
        !w.error && <div className="loading">Consultando el cielo…</div>
      )}
    </div>
  )
}

function CityPicker({ onPick, onCancel }: { onPick: (c: City) => void; onCancel?: () => void }): React.JSX.Element {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<City[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const go = async (): Promise<void> => {
    if (!q.trim()) return
    setLoading(true)
    setError('')
    try {
      const r = await searchCity(q.trim())
      setRes(r)
      if (!r.length) setError('No encontré esa ciudad. Prueba con otro nombre.')
    } catch {
      setError('No hay conexión para buscar ciudades.')
    }
    setLoading(false)
  }
  return (
    <div className="stack">
      <Empty icon="🪟" title="¿Qué se ve desde tu ventana?">
        Escribe tu ciudad para ver el clima real.
      </Empty>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          void go()
        }}
      >
        <input className="input grow" placeholder="Ciudad" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <button className="btn btn--primary" disabled={loading}>
          {loading ? '…' : 'Buscar'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </form>
      {error && <p className="muted">{error}</p>}
      <ul className="list">
        {res.map((c) => (
          <li key={`${c.lat},${c.lon}`}>
            <button className="list__item" onClick={() => onPick(c)}>
              📍 {c.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
