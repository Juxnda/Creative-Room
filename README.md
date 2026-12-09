# Creative Room

Una habitación isométrica en 3D para Windows donde cada objeto abre una herramienta creativa o de descanso.

> Estado: **v1 funcional**. La habitación 3D corre con iluminación horneada de noche y de día, y los 11 objetos abren su herramienta. 📖 [Guía de uso](docs/GUIA.md)

![Creative Room de noche](blender/renders/iluminacion_noche.png)

## Objetos y módulos

| Objeto | Módulo |
| --- | --- |
| Vinilos | Música con YouTube, radios lofi y música local |
| Tablero | Bocetos con Excalidraw y post-its |
| Cama | Pomodoro, respiración, sonidos ambientales, Solitario Nocturno y Escuadrón Anti-Distracciones |
| Librería | Lluvia de ideas, generador de briefs, colecciones y paletas de color |
| Monitor | Tareas y modo enfoque |
| Lámpara | Modo día / noche |
| Reloj | Calendario, alarmas y recordatorios |
| Plantas | Hábitos |
| Ventana | Clima y hora del día |
| Cámara | Galería de trabajos |
| Figuritas | Logros y estadísticas |

## Tecnología

Electron · React · TypeScript · Three.js con React Three Fiber · Zustand · Excalidraw · Open-Meteo · Blender para el modelado.
Todo es gratuito y de código abierto. El proyecto no tiene ningún costo.

## Cómo ejecutarlo

Requisitos: [Node.js](https://nodejs.org) 22 o más reciente y Git.

```bash
git clone https://github.com/Juxnda/Creative-Room.git
cd Creative-Room
npm install
npm run dev
```

Otros comandos:

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Abre la app en modo desarrollo, con recarga automática |
| `npm run build` | Compila la app |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm run dist` | Genera el instalador `.exe` para Windows en `dist/` |

## Controles

- Pasa el mouse sobre un objeto para resaltarlo y haz clic para abrir su módulo. La cámara viaja hasta el objeto.
- Clic en la lámpara de la mesa de noche: cambia entre día y noche.
- Teclas `0`–`9`: abren los objetos directamente.
- `Esc` o clic en el fondo: cierra el panel.
- `Ctrl+Shift+N`: nota rápida desde cualquier lugar.
- ⚙️ arriba a la izquierda: ajustes (clave de YouTube, pomodoro, luz automática).

La explicación de cada herramienta está en la [guía de uso](docs/GUIA.md).
- Arrastra con el mouse para girar un poco la vista y usa la rueda para acercar.

## Estructura

```
src/
  main/        proceso principal de Electron (ventana, protocolo app://)
  preload/     puente seguro entre la ventana y el sistema
  renderer/    interfaz en React
    src/scene/        escena 3D (habitación, pantalla del monitor)
    src/ui/           panel, avisos, nota rápida, piezas comunes
    src/modules/      una carpeta por herramienta (music, board, rest, library, tasks…)
    src/stores/       estado global y datos guardados
    src/lib/          sonido, colores, tiempo, almacenamiento
    src/objectRegistry.ts   objeto 3D → módulo
src/renderer/public/
  models/room.glb      habitación exportada (Draco)
  lightmaps/           luz horneada de noche y de día (WEBP)
  draco/               decodificador Draco local
blender/       archivo fuente de Blender, renders y guía de exportación
tools/         scripts del horneado
assets/        audio y datos
docs/          plan del proyecto
```

## Cómo se ve tan bien sin trabarse

La iluminación se calcula una sola vez en Blender (Cycles) y se guarda en texturas. La app solo las muestra, así que corre fluida incluso en laptops sin tarjeta gráfica dedicada. El proceso completo está en [`blender/README.md`](blender/README.md).

## Privacidad

La app no tiene cuentas ni recopila datos. Todo se guarda en tu PC. Solo se conectará a YouTube (búsquedas), Open-Meteo (clima) y GitHub (actualizaciones).

## Licencia

Código bajo licencia [MIT](LICENSE).
