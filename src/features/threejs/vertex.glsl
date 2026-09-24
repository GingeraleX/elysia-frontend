#define M_PI 3.1415926535897932384626433832795

/* Two quality switches, driven by the Theme page's performance settings:
   ANALYTIC_NORMALS — re-sample the displacement field twice more per vertex to
     get the true surface normal. 7 noise evaluations per vertex instead of 3.
   SURFACE_NOISE   — carry the grain sample in vNoiseVal. One more evaluation.
   Undefined defines evaluate to 0 in `#if`. The default computes the exact
   noise gradient alongside the two displacement samples, without extra probes. */

varying vec3 vNormal;
varying vec3 vViewPosition;
varying float vNoiseVal;

uniform float uTime;
uniform float uTimeFrequency;
uniform float uDistortionFrequency;
uniform float uDistortionStrength;
uniform float uDisplacementFrequency;
uniform float uDisplacementStrength;
uniform float uNoiseStrength;
uniform float uNoiseFrequency;
uniform vec2 uSubdivision;

#pragma glslify: perlin4d = require('./partials/perlin4d.glsl')

vec3 getDisplacedPosition(vec3 _position) {

  vec3 displacementPosition = _position;
  displacementPosition += perlin4d(vec4(displacementPosition * uDistortionFrequency, uTime * uTimeFrequency)) * uDistortionStrength;
  
  float perlinStrength = perlin4d(vec4(displacementPosition * uDisplacementFrequency, uTime * uTimeFrequency));
  
  vec3 displacedPosition = _position;
  displacedPosition += normalize(_position) * perlinStrength * uDisplacementStrength;

  return displacedPosition;
}


vec3 getDisplacedPositionAndNormal(vec3 p, out vec3 surfaceNormal) {
  float time = uTime * uTimeFrequency;
  vec3 distortionGradient;
  float distortion = perlin4d(vec4(p * uDistortionFrequency, time), distortionGradient);
  vec3 warped = p + distortion * uDistortionStrength;
  vec3 displacementGradient;
  float height = perlin4d(vec4(warped * uDisplacementFrequency, time), displacementGradient) * uDisplacementStrength;

  // Chain rule through the scalar domain warp q = p + strength * noise(p).
  vec3 heightGradient = uDisplacementStrength * uDisplacementFrequency * (
    displacementGradient + dot(displacementGradient, vec3(1.0)) *
    uDistortionStrength * uDistortionFrequency * distortionGradient
  );
  vec3 radial = normalize(p);
  vec3 tangentGradient = heightGradient - radial * dot(heightGradient, radial);
  // Normal of p' = (radius + height) * radial on a spherical domain.
  float radius = length(p);
  surfaceNormal = normalize((radius + height) * radial - radius * tangentGradient);
  return p + radial * height;
}

void main() {

  // Position and its true normal, from the same displacement field.
  vec3 computedNormal;
#if ANALYTIC_NORMALS
  vec3 displacedPosition = getDisplacedPosition(position);
#else
  vec3 displacedPosition = getDisplacedPositionAndNormal(position, computedNormal);
#endif
  vec4 viewPosition = modelViewMatrix * vec4(displacedPosition, 1.0);
  vViewPosition = viewPosition.xyz;
  gl_Position = projectionMatrix * viewPosition;

  // Normals
#if ANALYTIC_NORMALS
  // Three probes per vertex: the surface, and two tangent steps, differenced
  // into a normal. Accurate under displacement, and the most expensive thing
  // this shader can do.
  // Keep the original 512-segment probe accuracy when geometry is decimated.
  // Tessellation controls silhouette cost, not the displacement-field slope.
  float distanceA = (M_PI * 2.0) / max(512.0, uSubdivision.x);
  float distanceB = M_PI / max(512.0, uSubdivision.y);

  vec3 biTangent = cross(normal, tangent.xyz);

  vec3 positionA = position + tangent.xyz * distanceA;
  vec3 displacedPositionA = getDisplacedPosition(positionA).xyz;

  vec3 positionB = position + biTangent.xyz * distanceB;
  vec3 displacedPositionB = getDisplacedPosition(positionB).xyz;

  computedNormal = cross(displacedPositionA - displacedPosition, displacedPositionB - displacedPosition);
#endif
  vNormal = normalize(normalMatrix * computedNormal);
#if SURFACE_NOISE
  vNoiseVal = perlin4d(vec4(position * uNoiseStrength, uTime * uNoiseFrequency));
#else
  vNoiseVal = 0.0;
#endif
}

