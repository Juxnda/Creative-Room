# Modelos de Blender

- `creative_room.blend`: el archivo fuente de la habitación (Blender 5.3).
- `renders/`: renders de avance y de la iluminación de día y de noche.

## Reglas de modelado

- Escala real en metros. La habitación mide 5 × 5 m y 2,7 m de alto.
- Un objeto raíz por mueble, con el origen en su base.
- Los objetos interactivos usan los nombres de `src/renderer/src/objectRegistry.ts`: `obj_vinilos`, `obj_tablero`, `obj_cama`, `obj_libreria`, `obj_monitor`, `obj_lampara`, `obj_reloj`, `obj_planta`, `obj_ventana`, `obj_camara`, `obj_figuritas`.
- Las piezas decorativas llevan el prefijo `deco_`.
- Las telas (edredón, manta, almohadas) se simulan con física de tela y se aplican antes de exportar.
- Portadas, pósters y logos son diseños propios.

## Iluminación

El archivo tiene dos grupos de luces: `Lights_Night` y `Lights_Day`. El texto interno `cr_lighting.py` incluye `set_mode("night" | "day")` para alternarlos.

## Cómo exportar a la app

La app no calcula luces en tiempo real: muestra la luz horneada en texturas.

1. Abrir `creative_room.blend` y guardar una copia como `creative_room_export.blend`.
2. En la copia, unir las piezas de cada mueble en una malla con UV de horneado (colección `EXPORT`).
3. Ejecutar el texto interno `cr_bake2.py` (`queue_init()` y luego `queue_step()` hasta vaciar la cola). Hornea con Cycles tres capas por pieza y por modo: color, luz (a media resolución) y brillo propio. Los EXR quedan en `blender/bake_raw/`.
4. Combinar las capas con `python3 tools/compose_linear.py blender/bake_raw blender/bake_final`. Esto quita el ruido con Intel Open Image Denoise (`pip install pyoidn OpenEXR opencv-python`).
5. En Blender, convertir cada EXR de `bake_final/` a WEBP con `image.save_render()`, usando AgX "Medium High Contrast" con exposición −0,75 (noche) y −0,45 (día). El resultado va en `src/renderer/public/lightmaps/`.
6. Exportar la colección `EXPORT` como `src/renderer/public/models/room.glb` con compresión Draco.
