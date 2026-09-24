varying vec3 vNormal;
varying vec3 vViewPosition;
varying float vNoiseVal;
uniform float uNoiseStrength;
uniform vec3 uBaseColor;
uniform float uFresnelOffset;
uniform float uFresnelMultiplier;
uniform float uFresnelPower;
uniform vec3 uLightAColor;
uniform vec3 uLightBColor;
uniform vec3 uLightAPosition;
uniform vec3 uLightBPosition;
uniform float uLightAIntensity;
uniform float uLightBIntensity;

void main() {
  vec3 surfaceNormal = normalize(vNormal);
  vec3 viewDirection = normalize(vViewPosition);
  float grazing = clamp(1.0 + dot(viewDirection, surfaceNormal), 0.0, 1.0);
  float fresnel = pow(max(0.0, uFresnelOffset + grazing * uFresnelMultiplier), uFresnelPower);

  // Normals, eye direction and lights all live in view space. Keep the original
  // opposing lights and Fresnel curve, but bound mix weights: intensity > 1 is
  // saturation, not extrapolation into negative RGB / burnt-white patches.
  vec3 lightA = normalize((viewMatrix * vec4(-uLightAPosition, 0.0)).xyz);
  vec3 lightB = normalize((viewMatrix * vec4(uLightBPosition, 0.0)).xyz);
  float weightA = clamp(max(0.0, dot(surfaceNormal, lightA)) * uLightAIntensity * fresnel, 0.0, 1.0);
  float weightB = clamp(max(0.0, dot(surfaceNormal, lightB)) * uLightBIntensity * fresnel, 0.0, 1.0);
  vec3 color = mix(uBaseColor, uLightAColor, weightA);
  color = mix(color, uLightBColor, weightB);
  color = mix(color, vec3(1.0), clamp(pow(max(0.0, fresnel - 0.4), 3.0), 0.0, 1.0));
  /* Grain lives behind the same define the vertex gates vNoiseVal on. With
     the switch off the varying is a flat 0.0, and the sin() below collapses
     to 0.5 — a half-brightness surface that made the blob's interior darker
     than the page background it is meant to disappear into. Off means off. */
  float grain = 1.0;
#if SURFACE_NOISE
  // A bright base colour zeroes uNoiseStrength so the highlight stays clean.
  if (uNoiseStrength > 0.0) {
    grain = fract(sin(vNoiseVal * uNoiseStrength * 1000.0) * uNoiseStrength * 1000.0);
    grain = 0.5 + grain * 0.8;
  }
#endif
  // Grain textures the illumination, not the background the body must match.
  gl_FragColor = vec4(uBaseColor + (color - uBaseColor) * grain, 1.0);
  // THREE.Color stores linear RGB. CSS palettes are sRGB: encode once on output.
  // Deliberately no tone mapping: exposure must not shift a theme color.
  #include <colorspace_fragment>
}
