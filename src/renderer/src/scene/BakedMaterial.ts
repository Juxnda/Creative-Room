import { ShaderMaterial, SRGBColorSpace, type Texture } from 'three'

// Material sin luces en tiempo real: muestra la iluminación horneada en Blender.
// Mezcla el mapa de noche y el de día con uMix (0 = noche, 1 = día) y aclara la pieza al pasar el mouse.
export class BakedMaterial extends ShaderMaterial {
  constructor(night: Texture, day: Texture) {
    for (const t of [night, day]) {
      t.flipY = false
      t.colorSpace = SRGBColorSpace
      t.anisotropy = 4
    }
    super({
      uniforms: {
        uNight: { value: night },
        uDay: { value: day },
        uMix: { value: 0 },
        uHover: { value: 0 },
        uWilt: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNight;
        uniform sampler2D uDay;
        uniform float uMix;
        uniform float uHover;
        uniform float uWilt;
        varying vec2 vUv;
        void main() {
          vec3 c = mix(texture2D(uNight, vUv).rgb, texture2D(uDay, vUv).rgb, uMix);
          // planta marchita: menos saturación y un tono pardo
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(c, vec3(l) * vec3(1.12, 0.92, 0.62), uWilt);
          c = c * (1.0 + 0.22 * uHover) + vec3(0.03, 0.025, 0.05) * uHover;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }
      `
    })
  }
}
