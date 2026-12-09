// Registro central: cada objeto interactivo de room.glb apunta a un módulo.
// Los nombres coinciden con los objetos del archivo de Blender (blender/creative_room.blend).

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
}

export const ROOM_OBJECTS: RoomObject[] = [
  { id: 'obj_vinilos', label: 'Vinilos', module: 'Música', description: 'YouTube, radios lofi y música local.', hotkey: '1' },
  { id: 'obj_tablero', label: 'Tablero', module: 'Bocetos y post-its', description: 'Excalidraw para bocetos rápidos y un corcho de notas.', hotkey: '2' },
  { id: 'obj_cama', label: 'Cama', module: 'Descanso', description: 'Pomodoro, respiración, sonidos, Solitario Nocturno y Escuadrón Anti-Distracciones.', hotkey: '3' },
  { id: 'obj_libreria', label: 'Librería', module: 'Ideas y briefs', description: 'Lluvia de ideas, generador de briefs, colecciones y paletas.', hotkey: '4' },
  { id: 'obj_monitor', label: 'Monitor', module: 'Tareas', description: 'Kanban sencillo y modo enfoque.', hotkey: '5' },
  { id: 'obj_lampara', label: 'Lámpara', module: 'Día / noche', description: 'Un clic cambia la luz de toda la habitación.', hotkey: '6' },
  { id: 'obj_reloj', label: 'Reloj', module: 'Calendario y alarmas', description: 'Eventos, alarmas y recordatorios.', hotkey: '7' },
  { id: 'obj_planta', label: 'Planta', module: 'Hábitos', description: 'La planta crece con la racha de tus hábitos.', hotkey: '8' },
  { id: 'obj_ventana', label: 'Ventana', module: 'Clima', description: 'Clima real y hora del día.', hotkey: '9' },
  { id: 'obj_camara', label: 'Cámara', module: 'Galería', description: 'Tus trabajos terminados y capturas de la habitación.', hotkey: '0' },
  { id: 'obj_figuritas', label: 'Figuritas', module: 'Logros', description: 'Logros y estadísticas.' }
]

const IDS = new Set<string>(ROOM_OBJECTS.map((o) => o.id))
export const isObjectId = (name: string): name is ObjectId => IDS.has(name)

export const getRoomObject = (id: ObjectId): RoomObject =>
  ROOM_OBJECTS.find((o) => o.id === id) as RoomObject
