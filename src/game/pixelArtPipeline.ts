import * as THREE from 'three';
import { PixelResolutionScale, RenderStyleMode, ShaderPackId } from './types';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tNormal;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uPixelMode;
  uniform float uDepthEdgeStrength;
  uniform float uNormalEdgeStrength;
  uniform float uQuantizeSteps;
  uniform float uBrightness;
  uniform float uWeatherRain;
  uniform int uShaderPack; // 0 = BSL, 1 = Compatibility, 2 = MakeUp

  varying vec2 vUv;

  float getDepth(vec2 uv) {
    return texture2D(tDepth, uv).r;
  }

  vec3 getNormal(vec2 uv) {
    return texture2D(tNormal, uv).rgb * 2.0 - 1.0;
  }

  float depthEdgeIndicator(float centerDepth, vec2 uv, vec2 texel) {
    float diff = 0.0;
    diff += clamp(getDepth(uv + vec2(texel.x, 0.0)) - centerDepth, 0.0, 1.0);
    diff += clamp(getDepth(uv - vec2(texel.x, 0.0)) - centerDepth, 0.0, 1.0);
    diff += clamp(getDepth(uv + vec2(0.0, texel.y)) - centerDepth, 0.0, 1.0);
    diff += clamp(getDepth(uv - vec2(0.0, texel.y)) - centerDepth, 0.0, 1.0);
    return step(0.0085, diff);
  }

  float neighborNormalEdgeIndicator(vec2 uv, vec2 offset, float centerDepth, vec3 centerNormal) {
    float nDepth = getDepth(uv + offset);
    vec3 nNormal = getNormal(uv + offset);
    vec3 normalDiff = centerNormal - nNormal;

    vec3 biasDir = normalize(vec3(1.0, 1.0, 0.4));
    float normalBias = dot(normalDiff, biasDir);
    float indicator = clamp(smoothstep(-0.02, 0.02, normalBias), 0.0, 1.0);

    float depthSimilarity = step(abs(nDepth - centerDepth), 0.006);
    float distSq = dot(normalDiff, normalDiff);
    return step(0.28, distSq) * indicator * depthSimilarity;
  }

  float normalEdgeIndicator(float centerDepth, vec3 centerNormal, vec2 uv, vec2 texel) {
    float indicator = 0.0;
    indicator += neighborNormalEdgeIndicator(uv, vec2(0.0, -texel.y), centerDepth, centerNormal);
    indicator += neighborNormalEdgeIndicator(uv, vec2(0.0, texel.y), centerDepth, centerNormal);
    indicator += neighborNormalEdgeIndicator(uv, vec2(-texel.x, 0.0), centerDepth, centerNormal);
    indicator += neighborNormalEdgeIndicator(uv, vec2(texel.x, 0.0), centerDepth, centerNormal);
    return step(0.35, indicator);
  }

  vec3 sampleBloom(vec2 uv, vec2 texel, float spread, float threshold) {
    vec2 o = texel * spread;
    vec3 b0 = max(texture2D(tDiffuse, uv + vec2(o.x, o.y)).rgb - threshold, 0.0);
    vec3 b1 = max(texture2D(tDiffuse, uv + vec2(-o.x, o.y)).rgb - threshold, 0.0);
    vec3 b2 = max(texture2D(tDiffuse, uv + vec2(o.x, -o.y)).rgb - threshold, 0.0);
    vec3 b3 = max(texture2D(tDiffuse, uv + vec2(-o.x, -o.y)).rgb - threshold, 0.0);
    vec3 b4 = max(texture2D(tDiffuse, uv + vec2(o.x * 2.0, 0.0)).rgb - threshold, 0.0);
    vec3 b5 = max(texture2D(tDiffuse, uv + vec2(-o.x * 2.0, 0.0)).rgb - threshold, 0.0);
    vec3 b6 = max(texture2D(tDiffuse, uv + vec2(0.0, o.y * 2.0)).rgb - threshold, 0.0);
    vec3 b7 = max(texture2D(tDiffuse, uv + vec2(0.0, -o.y * 2.0)).rgb - threshold, 0.0);
    return (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7) * 0.125;
  }

  vec3 adjustSaturation(vec3 col, float sat) {
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(luma), col, sat);
  }

  void main() {
    vec2 texel = 1.0 / uResolution;
    vec2 sampleUv = mix(vUv, (floor(vUv * uResolution) + 0.5) * texel, uPixelMode);

    vec4 texelColor = texture2D(tDiffuse, sampleUv);
    vec3 col = texelColor.rgb * uBrightness;

    // 1. Pixel Art Edge Outlines & Color Quantization (only in Pixel mode)
    if (uPixelMode > 0.5) {
      if (uQuantizeSteps > 1.0) {
        col = floor(col * uQuantizeSteps + 0.5) / uQuantizeSteps;
      }

      if (uDepthEdgeStrength > 0.001 || uNormalEdgeStrength > 0.001) {
        float centerDepth = getDepth(sampleUv);
        vec3 centerNormal = getNormal(sampleUv);

        float dei = depthEdgeIndicator(centerDepth, sampleUv, texel);
        float nei = normalEdgeIndicator(centerDepth, centerNormal, sampleUv, texel);

        if (dei > 0.0 && uDepthEdgeStrength > 0.001) {
          vec3 inkColor = uShaderPack == 2
            ? vec3(0.03, 0.04, 0.11)
            : uShaderPack == 0
            ? vec3(0.05, 0.045, 0.075)
            : vec3(0.035, 0.045, 0.085);
          col = mix(col, col * 0.28 + inkColor * 0.45, clamp(uDepthEdgeStrength, 0.0, 1.0));
        } else if (nei > 0.0 && uNormalEdgeStrength > 0.001) {
          col = mix(col, col * 1.14 + vec3(0.02), clamp(uNormalEdgeStrength, 0.0, 1.0));
        }
      }
    }

    // 2. Minecraft Java-Inspired Shader Pack Post-Processing
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float distEdge = distance(vUv, vec2(0.5));
    float bloomSpread = mix(2.4, 1.35, uPixelMode);

    if (uShaderPack == 0) {
      // BSL Shaders: Warm golden sunlight vs cool lavender-slate shadow fill (matching Image 2)
      vec3 bloom = sampleBloom(sampleUv, texel, bloomSpread, 0.88);
      col += bloom * vec3(1.06, 0.94, 0.76) * 0.16;
      vec3 shadowTint = vec3(0.84, 0.91, 1.11);
      vec3 lightTint = vec3(1.06, 1.02, 0.90);
      col *= mix(shadowTint, lightTint, smoothstep(0.14, 0.78, luma));
      col = adjustSaturation(col, 1.15);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.10);
      col *= 1.0 - smoothstep(0.55, 0.98, distEdge) * 0.08;
    } else if (uShaderPack == 1) {
      // COMPATIBILITY Shaders: Crisp realistic daylight balance, subtle specular bloom, sharp clarity
      vec3 bloom = sampleBloom(sampleUv, texel, bloomSpread * 0.85, 0.92);
      col += bloom * 0.08;
      col *= mix(vec3(0.93, 0.96, 1.04), vec3(1.03, 1.01, 0.97), smoothstep(0.18, 0.8, luma));
      col = adjustSaturation(col, 1.06);
      col *= 1.0 - smoothstep(0.58, 0.99, distEdge) * 0.05;
    } else {
      // MAKEUP Shaders (MakeUp - UltraFast): High-vibrancy fantasy colors, indigo-teal shadows, luminous pop
      vec3 bloom = sampleBloom(sampleUv, texel, bloomSpread * 0.95, 0.85);
      col += bloom * vec3(0.92, 1.02, 1.12) * 0.15;
      vec3 shadowGrade = vec3(0.79, 0.89, 1.14);
      vec3 highlightGrade = vec3(1.07, 1.03, 0.93);
      col *= mix(shadowGrade, highlightGrade, smoothstep(0.12, 0.76, luma));
      col = adjustSaturation(col, 1.22);
      col = mix(col, pow(max(col, vec3(0.0)), vec3(0.96)), 0.16);
      col *= 1.0 - smoothstep(0.55, 0.98, distEdge) * 0.08;
    }

    if (uWeatherRain > 0.01) {
      vec3 wetGrade = vec3(0.84, 0.94, 1.08);
      col *= mix(vec3(1.0), wetGrade, clamp(uWeatherRain, 0.0, 1.0) * 0.65);
    }

    gl_FragColor = vec4(col, texelColor.a);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class PixelArtPipeline {
  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private smoothTarget: THREE.WebGLRenderTarget;
  private normalMaterial: THREE.MeshNormalMaterial;
  private quadScene: THREE.Scene;
  private quadCamera: THREE.OrthographicCamera;
  private quadMaterial: THREE.ShaderMaterial;
  private quadMesh: THREE.Mesh;

  private fullWidth = 1280;
  private fullHeight = 720;
  private lowWidth = 320;
  private lowHeight = 180;
  private pixelScale: PixelResolutionScale = 2;
  private mode: RenderStyleMode = 'smooth';
  private shaderPack: ShaderPackId = 'bsl';
  private outlineStrength = 0.48;
  private colorQuantize = false;
  private brightness = 1.0;
  private bypassSmoothPost = false;

  private _camRight = new THREE.Vector3();
  private _camUp = new THREE.Vector3();
  private _origPos = new THREE.Vector3();
  private nonOutlinedObjects: THREE.Object3D[] = [];
  private prevVisible: boolean[] = [];

  constructor(
    width: number,
    height: number,
    pixelScale: PixelResolutionScale = 2,
    bypassSmoothPost = false
  ) {
    this.pixelScale = pixelScale;
    this.bypassSmoothPost = bypassSmoothPost;
    this.computeSizes(width, height);

    const depthTex = new THREE.DepthTexture(this.lowWidth, this.lowHeight);
    depthTex.format = THREE.DepthFormat;
    depthTex.type = THREE.UnsignedIntType;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.colorTarget = new THREE.WebGLRenderTarget(this.lowWidth, this.lowHeight, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      depthTexture: depthTex,
    });

    this.normalTarget = new THREE.WebGLRenderTarget(this.lowWidth, this.lowHeight, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });

    this.smoothTarget = new THREE.WebGLRenderTarget(this.fullWidth, this.fullHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
    });

    this.normalMaterial = new THREE.MeshNormalMaterial();

    this.quadMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.colorTarget.texture },
        tNormal: { value: this.normalTarget.texture },
        tDepth: { value: this.colorTarget.depthTexture },
        uResolution: { value: new THREE.Vector2(this.lowWidth, this.lowHeight) },
        uPixelMode: { value: 0.0 },
        uDepthEdgeStrength: { value: 0.48 },
        uNormalEdgeStrength: { value: 0.32 },
        uQuantizeSteps: { value: 0.0 },
        uBrightness: { value: 1.0 },
        uWeatherRain: { value: 0.0 },
        uShaderPack: { value: 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadMesh = new THREE.Mesh(quadGeo, this.quadMaterial);
    this.quadMesh.frustumCulled = false;
    this.quadScene.add(this.quadMesh);
  }

  private computeSizes(width: number, height: number) {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.fullWidth = safeW;
    this.fullHeight = safeH;
    this.lowWidth = Math.max(160, Math.floor(safeW / this.pixelScale));
    this.lowHeight = Math.max(90, Math.floor(safeH / this.pixelScale));
  }

  setMode(mode: RenderStyleMode) {
    this.mode = mode;
  }

  getMode(): RenderStyleMode {
    return this.mode;
  }

  setShaderPack(pack: ShaderPackId) {
    this.shaderPack = pack;
    this.quadMaterial.uniforms.uShaderPack.value =
      pack === 'bsl' ? 0 : pack === 'compatibility' ? 1 : 2;
  }

  getShaderPack(): ShaderPackId {
    return this.shaderPack;
  }

  setPixelScale(scale: PixelResolutionScale, renderWidth: number, renderHeight: number) {
    const safeW = Math.max(1, Math.round(renderWidth));
    const safeH = Math.max(1, Math.round(renderHeight));
    if (this.pixelScale === scale && this.fullWidth === safeW && this.fullHeight === safeH) return;
    this.pixelScale = scale;
    this.resize(safeW, safeH, true);
  }

  getPixelScale(): PixelResolutionScale {
    return this.pixelScale;
  }

  setOutlineStrength(strength: number) {
    this.outlineStrength = THREE.MathUtils.clamp(strength, 0, 1.3);
    this.quadMaterial.uniforms.uDepthEdgeStrength.value = this.outlineStrength * 0.82;
    this.quadMaterial.uniforms.uNormalEdgeStrength.value = this.outlineStrength * 0.58;
  }

  getOutlineStrength(): number {
    return this.outlineStrength;
  }

  setColorQuantize(enabled: boolean) {
    this.colorQuantize = enabled;
    this.quadMaterial.uniforms.uQuantizeSteps.value = enabled ? 26.0 : 0.0;
  }

  getColorQuantize(): boolean {
    return this.colorQuantize;
  }

  setBrightness(brightness: number) {
    this.brightness = THREE.MathUtils.clamp(brightness, 0.75, 1.35);
    this.quadMaterial.uniforms.uBrightness.value = this.brightness;
  }

  getBrightness(): number {
    return this.brightness;
  }

  setWeatherEffect(rainStrength: number) {
    this.quadMaterial.uniforms.uWeatherRain.value = THREE.MathUtils.clamp(rainStrength, 0, 1);
  }

  setNonOutlinedObjects(objects: THREE.Object3D[]) {
    this.nonOutlinedObjects = objects;
    this.prevVisible.length = objects.length;
  }

  resize(renderWidth: number, renderHeight: number, force = false) {
    const safeW = Math.max(1, Math.round(renderWidth));
    const safeH = Math.max(1, Math.round(renderHeight));
    if (!force && safeW === this.fullWidth && safeH === this.fullHeight) return;
    this.computeSizes(safeW, safeH);
    this.colorTarget.setSize(this.lowWidth, this.lowHeight);
    this.normalTarget.setSize(this.lowWidth, this.lowHeight);
    this.smoothTarget.setSize(this.fullWidth, this.fullHeight);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    if (this.mode === 'smooth') {
      if (this.bypassSmoothPost) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }

      renderer.setRenderTarget(this.smoothTarget);
      renderer.clear();
      renderer.render(scene, camera);

      this.quadMaterial.uniforms.tDiffuse.value = this.smoothTarget.texture;
      this.quadMaterial.uniforms.uResolution.value.set(this.fullWidth, this.fullHeight);
      this.quadMaterial.uniforms.uPixelMode.value = 0.0;

      renderer.setRenderTarget(null);
      renderer.render(this.quadScene, this.quadCamera);
      return;
    }

    const isOrtho = camera instanceof THREE.OrthographicCamera;
    if (isOrtho) {
      // Snap orthographic camera to low-res texel grid to eliminate pixel swimming
      this._origPos.copy(camera.position);
      camera.updateMatrixWorld();

      const frustumW = (camera.right - camera.left) / camera.zoom;
      const frustumH = (camera.top - camera.bottom) / camera.zoom;
      const texelW = frustumW / this.lowWidth;
      const texelH = frustumH / this.lowHeight;

      this._camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      this._camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      const projX = this._origPos.dot(this._camRight);
      const projY = this._origPos.dot(this._camUp);
      const snappedX = Math.round(projX / texelW) * texelW;
      const snappedY = Math.round(projY / texelH) * texelH;

      const dx = snappedX - projX;
      const dy = snappedY - projY;

      camera.position.addScaledVector(this._camRight, dx);
      camera.position.addScaledVector(this._camUp, dy);
      camera.updateMatrixWorld();
    }

    // Pass 1: Color + Depth
    renderer.setRenderTarget(this.colorTarget);
    renderer.clear();
    renderer.render(scene, camera);

    // Pass 2: Normals (skip if outlineStrength == 0 for extra performance!)
    if (this.outlineStrength > 0.001) {
      for (let i = 0; i < this.nonOutlinedObjects.length; i++) {
        this.prevVisible[i] = this.nonOutlinedObjects[i].visible;
        this.nonOutlinedObjects[i].visible = false;
      }

      const prevBackground = scene.background;
      const prevFog = scene.fog;
      scene.background = null;
      scene.fog = null;
      scene.overrideMaterial = this.normalMaterial;

      renderer.setRenderTarget(this.normalTarget);
      renderer.setClearColor(0x8080ff, 1);
      renderer.clear();
      renderer.render(scene, camera);

      scene.overrideMaterial = null;
      scene.background = prevBackground;
      scene.fog = prevFog;

      for (let i = 0; i < this.nonOutlinedObjects.length; i++) {
        this.nonOutlinedObjects[i].visible = this.prevVisible[i];
      }
    }

    // Pass 3: Pixel Art + Active Shader Pack Composite to screen
    this.quadMaterial.uniforms.tDiffuse.value = this.colorTarget.texture;
    this.quadMaterial.uniforms.uResolution.value.set(this.lowWidth, this.lowHeight);
    this.quadMaterial.uniforms.uPixelMode.value = 1.0;

    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);

    if (isOrtho) {
      // Restore smooth camera position
      camera.position.copy(this._origPos);
      camera.updateMatrixWorld();
    }
  }

  dispose() {
    this.colorTarget.depthTexture?.dispose();
    this.colorTarget.dispose();
    this.normalTarget.dispose();
    this.smoothTarget.dispose();
    this.normalMaterial.dispose();
    this.quadMaterial.dispose();
    this.quadMesh.geometry.dispose();
  }
}
