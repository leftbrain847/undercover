// The last step of every material, as WebGL does it: tone curve, then screen colours, then fog and blending in screen colours. three's WebGPU renderer would do
// these on the finished picture instead: glass, smoke and glow would blend differently, and the phone would hold a second picture four times as big.
import { Fn, vec3, vec4, uniform, renderGroup, positionView, smoothstep, mix, sRGBTransferOETF, acesFilmicToneMapping } from 'three/tsl';
import { ACESFilmicToneMapping, Color } from 'three/webgpu';

export const createOutput = (renderer) => {
  const exposure = uniform(1).setGroup(renderGroup).onRenderUpdate(() => renderer.toneMappingExposure), haze = new Color();
  const fogColor = uniform(haze).setGroup(renderGroup).onRenderUpdate(({ scene }) => { const f = scene?.fog; if (f) f.color.getRGB(haze, 'srgb'); return haze; });
  const near = uniform(1).setGroup(renderGroup).onRenderUpdate(({ scene }) => scene?.fog?.near ?? 1e8), far = uniform(2).setGroup(renderGroup).onRenderUpdate(({ scene }) => scene?.fog?.far ?? 2e8);
  return {
    /** m: the node material; o: { tone, screen, fog }: which of the steps it takes. */
    finish(m, { tone = true, screen = true, fog = true }) {
      m.setupOutput = function (builder, out) {
        if (builder.renderer.getRenderTarget() !== null) return this.premultipliedAlpha ? this.setupPremultipliedAlpha(builder, out) : out; // a picture for later use (what polished things mirror): plain light
        const v = Fn(() => {
          const c = vec4(out).toVar(), rgb = c.rgb.toVar(); if (tone && renderer.gameTone === ACESFilmicToneMapping) rgb.assign(acesFilmicToneMapping(rgb, exposure)); if (screen) rgb.assign(sRGBTransferOETF(rgb.max(0)));
          if (fog && builder.scene.fog) rgb.assign(mix(rgb, fogColor, smoothstep(near, far, positionView.z.negate()))); return vec4(vec3(rgb), c.a);
        })();
        return this.premultipliedAlpha ? this.setupPremultipliedAlpha(builder, v) : v;
      };
    },
  };
};
