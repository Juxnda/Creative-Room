// Bancos de palabras y piezas para la lluvia de ideas y el generador de briefs.

export const RANDOM_WORDS = [
  'faro', 'reloj de arena', 'brújula', 'nube', 'semilla', 'puente', 'espejo', 'cometa', 'laberinto', 'llave', 'ancla', 'colmena', 'volcán', 'origami',
  'eco', 'marea', 'raíz', 'telar', 'linterna', 'mapa', 'péndulo', 'ventana', 'caracol', 'prisma', 'bitácora', 'tren nocturno', 'invernadero', 'mosaico',
  'acuario', 'termómetro', 'paraguas', 'cuerda floja', 'mercado', 'sombra', 'fósil', 'globo aerostático', 'sello postal', 'lupa', 'jardín zen', 'trampolín',
  'cebolla', 'imán', 'tormenta', 'rompecabezas', 'satélite', 'museo', 'colibrí', 'eclipse', 'semáforo', 'caleidoscopio', 'nido', 'radio antigua', 'cristal',
  'receta', 'trueque', 'cine mudo', 'arena', 'girasol', 'carrusel', 'papel kraft', 'neón', 'luciérnaga', 'tejido', 'bruma', 'estación', 'tinta', 'hielo',
  'mapa estelar', 'polaroid', 'bonsái', 'cápsula del tiempo', 'piñata', 'abuela', 'tatuaje', 'murmullo', 'escalera', 'balanza', 'galleta de la suerte'
]

export const SCAMPER = [
  { key: 'S', name: 'Sustituir', q: '¿Qué material, persona, paso o lugar podrías cambiar por otro?' },
  { key: 'C', name: 'Combinar', q: '¿Con qué otra idea, producto o servicio podrías mezclarlo?' },
  { key: 'A', name: 'Adaptar', q: '¿Qué idea de otro campo podrías tomar prestada?' },
  { key: 'M', name: 'Modificar', q: '¿Qué pasa si lo agrandas, lo achicas, lo exageras o le cambias la forma?' },
  { key: 'P', name: 'Proponer otros usos', q: '¿Para qué más serviría? ¿Quién más lo usaría?' },
  { key: 'E', name: 'Eliminar', q: '¿Qué le quitarías hasta dejar solo lo esencial?' },
  { key: 'R', name: 'Reordenar', q: '¿Qué pasa si inviertes el orden, lo pones al revés o lo haces al contrario?' }
]

export const WHAT_IFS = [
  '¿Y si tuviera que funcionar sin electricidad?',
  '¿Y si tu cliente fuera un niño de 8 años?',
  '¿Y si costara 10 veces menos?',
  '¿Y si fuera un objeto de lujo?',
  '¿Y si existiera en el año 2080?',
  '¿Y si existiera en 1920?',
  '¿Y si solo pudieras usar dos colores?',
  '¿Y si no pudieras usar palabras?',
  '¿Y si fuera un ritual diario?',
  '¿Y si lo diseñara tu artista favorito?',
  '¿Y si fuera comestible?',
  '¿Y si tuviera que caber en un bolsillo?',
  '¿Y si ocupara toda una pared?',
  '¿Y si la gente lo usara en grupo?',
  '¿Y si fuera completamente silencioso?',
  '¿Y si fuera el villano de una historia?',
  '¿Y si tuviera sentimientos?',
  '¿Y si durara solo un día?',
  '¿Y si tuviera que durar cien años?',
  '¿Y si fuera un juego?',
  '¿Y si estuviera hecho de materiales reciclados?',
  '¿Y si lo usaran en el espacio?',
  '¿Y si fuera parte de un museo?',
  '¿Y si tuviera que oler a algo?',
  '¿Y si fuera el opuesto exacto de lo que es hoy?'
]

export const BRIEF_FIELDS = [
  { id: 'cliente', label: 'Cliente' },
  { id: 'proyecto', label: 'Proyecto' },
  { id: 'publico', label: 'Público' },
  { id: 'entregable', label: 'Entregable' },
  { id: 'estilo', label: 'Estilo' },
  { id: 'restriccion', label: 'Restricción' },
  { id: 'giro', label: 'Giro' }
] as const
export type BriefField = (typeof BRIEF_FIELDS)[number]['id']

export const BRIEF_BANK: Record<BriefField, string[]> = {
  cliente: [
    'una panadería de barrio con 40 años de historia', 'una startup de bicicletas eléctricas', 'un festival de cine de terror', 'una librería que abre solo de noche',
    'una marca de té artesanal de montaña', 'un refugio de animales', 'una banda de jazz experimental', 'una app para aprender idiomas con recetas',
    'un museo de juguetes antiguos', 'una cafetería para gatos', 'una tienda de plantas raras', 'un estudio de tatuajes minimalistas', 'un podcast de misterios urbanos',
    'una marca de ropa hecha con redes de pesca', 'un observatorio astronómico', 'un mercado de pulgas digital', 'una escuela de surf', 'una heladería de sabores imposibles',
    'una biblioteca de semillas', 'un equipo de e-sports femenino', 'una marca de velas aromáticas', 'un food truck de comida coreana', 'una editorial de poesía',
    'un hostal en una isla', 'una fundación de reforestación', 'un taller de cerámica', 'una cervecería artesanal', 'una tienda de discos de vinilo'
  ],
  proyecto: [
    'su identidad visual completa', 'el lanzamiento de un producto nuevo', 'su aniversario', 'una campaña para atraer público joven', 'un cambio de imagen',
    'una edición limitada', 'su entrada a redes sociales', 'un evento de una sola noche', 'una colaboración con otra marca', 'su versión navideña',
    'una campaña de concientización', 'su mascota oficial'
  ],
  publico: [
    'adolescentes que viven en el celular', 'abuelos curiosos de la tecnología', 'freelancers creativos', 'familias con niños pequeños', 'turistas de paso',
    'gamers nostálgicos', 'amantes del café', 'estudiantes universitarios sin presupuesto', 'personas que trabajan de noche', 'coleccionistas exigentes',
    'deportistas de fin de semana', 'gente que nunca ha oído de la marca'
  ],
  entregable: [
    'un logo y su variante en una sola tinta', 'un póster tamaño A3', 'tres publicaciones para Instagram', 'un empaque', 'una portada de álbum',
    'una ilustración principal', 'una tipografía para títulos', 'un set de 6 íconos', 'una landing page', 'una animación de 10 segundos',
    'una mascota con tres expresiones', 'un sticker pack', 'una tarjeta de presentación', 'una valla publicitaria', 'una camiseta'
  ],
  estilo: [
    'retro de los 70', 'minimalista japonés', 'brutalista', 'collage dadaísta', 'acuarela suave', 'pixel art', 'art déco', 'memphis de los 80', 'bauhaus',
    'ilustración infantil', 'cyberpunk', 'grabado antiguo', 'líneas a mano alzada', 'flat con texturas granuladas', 'Y2K', 'tipográfico puro'
  ],
  restriccion: [
    'solo tres colores', 'nada de fotografías', 'solo formas geométricas', 'una sola tipografía', 'en blanco y negro', 'sin usar el nombre del cliente',
    'todo hecho a mano', 'sin líneas rectas', 'debe leerse a 20 metros', 'paleta tomada de una fruta', 'máximo cinco palabras', 'usar el color que menos te gusta'
  ],
  giro: [
    'el cliente acaba de cambiar de nombre', 'debe funcionar también en una camiseta', 'tiene que verse bien en un sello de goma', 'el público es daltónico',
    'se presenta mañana a primera hora', 'debe contar una historia sin texto', 'tiene que incluir un animal', 'debe sentirse como un recuerdo de infancia',
    'tiene que parecer hecho en el año 3000', 'debe poder animarse después', 'el presupuesto se redujo a la mitad', 'debe incluir un guiño secreto'
  ]
}

export const LEVELS = {
  rapido: { label: 'Rápido', time: '1 hora', fields: ['cliente', 'entregable', 'estilo'] as BriefField[] },
  normal: { label: 'Normal', time: '1 día', fields: ['cliente', 'proyecto', 'publico', 'entregable', 'estilo', 'restriccion'] as BriefField[] },
  reto: { label: 'Reto', time: '3 días', fields: ['cliente', 'proyecto', 'publico', 'entregable', 'estilo', 'restriccion', 'giro'] as BriefField[] }
}
