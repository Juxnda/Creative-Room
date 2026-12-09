import { useMemo } from 'react'
import { useAchievements } from '../../stores/data'
import { Stat } from '../../ui/kit'
import { ACHIEVEMENTS, snapshot } from './achievements'

export function AchievementsModule(): React.JSX.Element {
  const unlocked = useAchievements((s) => s.unlocked)
  const s = useMemo(() => snapshot(), [])
  const count = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length
  const h = (m: number): string => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`)

  return (
    <div className="module">
      <div className="stats-row stats-row--wrap">
        <Stat icon="⏱️" value={h(s.focusMin)} label="de enfoque" />
        <Stat icon="🍅" value={s.sessions} label="pomodoros" />
        <Stat icon="✅" value={s.tasksDone} label="tareas hechas" />
        <Stat icon="💡" value={s.ideas} label="ideas" />
        <Stat icon="📋" value={s.briefsDone} label="briefs terminados" />
        <Stat icon="✏️" value={s.sketches} label="bocetos" />
        <Stat icon="🖼️" value={s.gallery} label="en la galería" />
        <Stat icon="🔥" value={s.bestStreak} label="racha de hábitos" />
        <Stat icon="🎶" value={h(s.minutesListened)} label="de música" />
        <Stat icon="🃏" value={s.solWins} label="solitarios ganados" />
        <Stat icon="🚀" value={s.shooterBest} label="récord del escuadrón" />
      </div>
      <div className="row row--between">
        <h4 className="h4">Figuritas desbloqueadas</h4>
        <span className="muted">
          {count} de {ACHIEVEMENTS.length}
        </span>
      </div>
      <div className="meter">
        <div className="meter__fill" style={{ width: `${(count / ACHIEVEMENTS.length) * 100}%` }} />
      </div>
      <div className="achievements">
        {ACHIEVEMENTS.map((a) => {
          const at = unlocked[a.id]
          const p = !at && a.progress ? a.progress(s) : null
          return (
            <div key={a.id} className={`ach ${at ? 'is-on' : ''}`} title={a.desc}>
              <span className="ach__icon">{at ? a.icon : '🔒'}</span>
              <strong>{a.name}</strong>
              <span className="muted small">{a.desc}</span>
              {at ? (
                <span className="ach__date">{new Date(at).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              ) : (
                p && (
                  <div className="meter meter--sm">
                    <div className="meter__fill" style={{ width: `${Math.min(100, (p[0] / p[1]) * 100)}%` }} />
                  </div>
                )
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
