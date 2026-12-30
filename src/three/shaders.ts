import * as THREE from 'three';

export const GLSL_NOISE_CHUNK = `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}
`;

export function createStarSurfaceMaterial(coreColor: string, coronaColor: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreColor) },
      uCorona: { value: new THREE.Color(coronaColor) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uCorona;
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewPos;
      ${GLSL_NOISE_CHUNK}
      void main() {
        float n = fbm3(vPos * 0.65 + vec3(uTime * 0.14, -uTime * 0.09, uTime * 0.07));
        float n2 = fbm3(vPos * 1.4 - vec3(uTime * 0.22));
        float gran = smoothstep(0.25, 0.82, n * 0.65 + n2 * 0.35);
        float fresnel = pow(1.0 - max(0.0, dot(normalize(vViewPos), normalize(vNormal))), 2.6);
        vec3 col = mix(uCorona * 0.9, uCore * 1.35, gran);
        col = mix(col, vec3(1.0, 0.98, 0.92), fresnel * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createCoronaHaloMaterial(coronaColor: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(coronaColor) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float d = max(0.0, dot(normalize(-vNormal), normalize(vViewPos)));
        float glow = pow(d, 3.2);
        float pulse = 0.9 + 0.1 * sin(uTime * 1.6);
        gl_FragColor = vec4(uColor * 1.25, glow * 0.72 * pulse);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createPlanetAtmosphereRimMaterial(hexColor: string, intensity = 0.85): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float rim = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPos))), 3.2);
        gl_FragColor = vec4(uColor, rim * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createAtmosphericSkyDomeMaterial(
  zenithHex: string,
  horizonHex: string,
  sunGlowHex: string,
  auroraHex: string,
  cloudCover: number,
  auroraIntensity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(zenithHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uSunGlow: { value: new THREE.Color(sunGlowHex) },
      uAurora: { value: new THREE.Color(auroraHex) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.32, -0.77).normalize() },
      uCloudCover: { value: cloudCover },
      uAuroraIntensity: { value: auroraIntensity },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uAurora;
      uniform vec3 uSunDir;
      uniform float uCloudCover;
      uniform float uAuroraIntensity;
      varying vec3 vDir;
      ${GLSL_NOISE_CHUNK}
      void main() {
        vec3 d = normalize(vDir);
        // Player stands at North Pole (y=+1120) inside r=4800 sky dome, so horizon is at d.y ≈ 0.23
        float h = clamp((d.y - 0.20) * 1.38, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(h, 0.78));

        // Mie solar scattering glow + crisp sun disc
        float sunAmt = max(0.0, dot(d, uSunDir));
        sky += uSunGlow * pow(sunAmt, 12.0) * 0.45;
        sky += mix(uSunGlow, vec3(1.0), 0.75) * smoothstep(0.9968, 0.9993, sunAmt) * 1.25;

        // Crisp circular high-altitude stars (no blocky squares)
        vec3 starGrid = d * 195.0;
        vec3 starId = floor(starGrid);
        vec3 starF = fract(starGrid) - 0.5;
        float starCell = hash31(starId);
        float starDot = 1.0 - smoothstep(0.08, 0.26, length(starF));
        float starVis = smoothstep(0.994, 0.9992, starCell) * starDot * smoothstep(0.18, 0.65, h) * (1.0 - uCloudCover * 0.5);
        sky += vec3(0.94, 0.97, 1.0) * starVis * 0.95;

        // Aurora curtain ribbons
        if (uAuroraIntensity > 0.04 && d.y > 0.05) {
          float wave = sin(d.x * 6.5 + uTime * 0.25 + fbm3(d * 3.0 + uTime * 0.05) * 3.2);
          float band = smoothstep(0.65, 1.0, wave) * smoothstep(0.06, 0.35, d.y) * smoothstep(0.92, 0.4, d.y);
          sky += uAurora * band * uAuroraIntensity * 0.45;
        }

        // Procedural cloud deck
        if (uCloudCover > 0.05 && d.y > 0.02) {
          vec3 cp = vec3(d.x / (d.y + 0.22), 0.0, d.z / (d.y + 0.22)) * 1.35 + vec3(uTime * 0.015, 0.0, uTime * 0.008);
          float cn = fbm3(cp);
          float cloudMask = smoothstep(0.76 - uCloudCover * 0.48, 0.92 - uCloudCover * 0.25, cn);
          vec3 cloudCol = mix(uHorizon * 1.15, uSunGlow * 1.1, pow(sunAmt, 4.0) * 0.65);
          sky = mix(sky, cloudCol, cloudMask * smoothstep(0.02, 0.2, d.y) * 0.72);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createShimmerWaterMaterial(
  shallowHex: string,
  deepHex: string,
  glintHex = '#e0f7ff',
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(shallowHex) },
      uDeep: { value: new THREE.Color(deepHex) },
      uGlint: { value: new THREE.Color(glintHex) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.38, -0.81).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uGlint;
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      ${GLSL_NOISE_CHUNK}
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 n = normalize(vWorldNormal);
        float w1 = sin(vWorldPos.x * 0.22 + uTime * 1.15 + vWorldPos.z * 0.14);
        float w2 = cos(vWorldPos.z * 0.28 - uTime * 0.92 + vWorldPos.x * 0.12);
        vec3 perturbed = normalize(n + vec3(w1 * 0.045, 0.0, w2 * 0.045));

        float fresnel = pow(1.0 - max(0.0, dot(viewDir, perturbed)), 2.8);
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(0.0, dot(perturbed, halfVec)), 52.0);
        float sparkle = smoothstep(0.68, 0.98, vnoise(vWorldPos * 0.18 + vec3(uTime * 0.25, 0.0, -uTime * 0.18))) * spec * 1.8;

        vec3 base = mix(uDeep, uShallow, 0.42 + fresnel * 0.45 + 0.08 * (w1 + w2));
        vec3 col = base + uGlint * (spec * 0.9 + sparkle * 0.7 + fresnel * 0.22);
        float alpha = clamp(0.76 + fresnel * 0.18, 0.72, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}
