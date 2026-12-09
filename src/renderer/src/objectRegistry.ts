// Registro central: cada objeto 3D de la habitación apunta a un módulo.
// Para agregar un objeto nuevo: modelarlo en Blender con este id, crear su módulo y registrarlo aquí.

export type ObjectId =
  | 'obj_vinilos'
  | 'obj_tablero'
  | 'obj_cama'
  | 'obj_libreria'
  | 'obj_monitor'
  | 'obj_lampara'
  | 'obj_reloj'
  | 'obj_planta'
  | 'obj_ventana'
  | 'obj_camara'
  | 'obj_figuritas'

export interface RoomObject {
  id: ObjectId
  label: string
  module: string
  description: string
  hotkey?: string
  /** Posición y tamaño provisionales (metros) mientras llega el modelo de Blender. */
  placeholder: { position: [number, number, number]; size: [number, number, number]; color: string }
}

export const ROOM_OBJECTS: RoomObject[] = [
  {
    id: 'obj_vinilos',
    label: 'Vinilos',
    module: 'Música',
    description: 'YouTube, radios lofi y música local.',
    hotkey: '1',
    placeholder: { position: [-1.3, 1.9, -1.95], size: [1.2, 0.35, 0.1], color: '#2b2b3a' }
  },
  {
    id: 'obj_tablero',
    label: 'Tablero',
    module: 'Bocetos y post-its',
    description: 'Excalidraw para bocetos rápidos y un corcho de notas.',
    hotkey: '2',
    placeholder: { position: [0.9, 1.65, -1.95], size: [1.1, 0.7, 0.05], color: '#b5835a' }
  },
  {
    id: 'obj_cama',
    label: 'Cama',
    module: 'Descanso',
    description: 'Pomodoro, respiración, sonidos, Solitario Nocturno y Escuadrón Anti-Distracciones.',
    hotkey: '3',
    placeholder: { position: [-0.9, 0.25, -0.7], size: [1.4, 0.5, 2.0], color: '#4b3f8f' }
  },
  {
    id: 'obj_libreria',
    label: 'Librería',
    module: 'Ideas y briefs',
    description: 'Lluvia de ideas, generador de briefs, colecciones y paletas.',
    hotkey: '4',
    placeholder: { position: [1.8, 1.0, 0.9], size: [0.35, 2.0, 0.8], color: '#8a5a3b' }
  },
  {
    id: 'obj_monitor',
    label: 'Monitor',
    module: 'Tareas',
    description: 'Kanban sencillo y modo enfoque.',
    hotkey: '5',
    placeholder: { position: [0.9, 1.0, -1.7], size: [0.6, 0.4, 0.05], color: '#6b6fd6' }
  },
  {
    id: 'obj_lampara',
    label: 'Lámpara',
    module: 'Día / noche',
    description: 'Cambia la luz de toda la habitación.',
    hotkey: '6',
    placeholder: { position: [-0.05, 0.75, -1.75], size: [0.2, 0.3, 0.2], color: '#ffd27a' }
  },
  {
    id: 'obj_reloj',
    label: 'Reloj',
    module: 'Calendario y alarmas',
    description: 'Eventos, alarmas y recordatorios.',
    hotkey: '7',
    placeholder: { position: [0.2, 0.65, -1.75], size: [0.12, 0.12, 0.08], color: '#e8e4f0' }
  },
  {
    id: 'obj_planta',
    label: 'Plantas',
    module: 'Hábitos',
    description: 'Cada planta crece con la racha de un hábito.',
    hotkey: '8',
    placeholder: { position: [1.6, 0.45, -1.6], size: [0.4, 0.9, 0.4], color: '#4f8a4a' }
  },
  {
    id: 'obj_ventana',
    label: 'Ventana',
    module: 'Clima',
    description: 'Clima real y hora del día.',
    hotkey: '9',
    placeholder: { position: [1.97, 1.6, -0.6], size: [0.05, 1.0, 1.1], color: '#8fb4e8' }
  },
  {
    id: 'obj_camara',
    label: 'Cámara',
    module: 'Galería',
    description: 'Tus trabajos terminados y capturas de la habitación.',
    placeholder: { position: [0.5, 2.15, -1.85], size: [0.15, 0.1, 0.1], color: '#3a3a44' }
  },
  {
    id: 'obj_figuritas',
    label: 'Figuritas',
    module: 'Logros',
    description: 'Logros y estadísticas.',
    placeholder: { position: [1.8, 1.45, 1.1], size: [0.15, 0.15, 0.15], color: '#d97aa6' }
  }
]

export const getRoomObject = (id: ObjectId): RoomObject =>
  ROOM_OBJECTS.find((o) => o.id === id) as RoomObject
