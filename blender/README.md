# Modelos de Blender

Aquí vive el archivo fuente `creative_room.blend`.

## Reglas

- Escala real en metros. La habitación mide 4 × 4 m y 2,6 m de alto.
- Un objeto por mueble, con el origen en su base.
- Los objetos interactivos usan los nombres de `src/renderer/src/objectRegistry.ts`: `obj_vinilos`, `obj_tablero`, `obj_cama`, `obj_libreria`, `obj_monitor`, `obj_lampara`, `obj_reloj`, `obj_planta`, `obj_ventana`, `obj_camara`, `obj_figuritas`.
- Las piezas decorativas llevan el prefijo `deco_`.
- Portadas, pósters y logos son diseños propios.

## Exportación

Exportar a `assets/models/room.glb` y comprimirlo con `gltf-transform` antes de usarlo en la app.
