// Adapted from shuya-tamaru/studio-tama-shader-sandbox, Jelly_Morph.
// The body and each detached wave share this local-space surface.
uniform float pull, swing, ridge, phase, gain, radius;
const float uAmplitude=1.;
// Permutation function for noise
vec3 permute(vec3 x) { 
    return mod(((x*34.0)+1.0)*x, 289.0); 
}

// Noise function
float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f*f*(3.0-2.0*f);
    
    return mix(mix(mix( dot(permute(i + vec3(0,0,0)), f - vec3(0,0,0)), 
                        dot(permute(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                   mix( dot(permute(i + vec3(0,1,0)), f - vec3(0,1,0)), 
                        dot(permute(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
               mix(mix( dot(permute(i + vec3(0,0,1)), f - vec3(0,0,1)), 
                        dot(permute(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                   mix( dot(permute(i + vec3(0,1,1)), f - vec3(0,1,1)), 
                        dot(permute(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
}

float fractalNoise(vec3 p, int octaves) {
    float noiseValue = 0.0;
    float amplitude = uAmplitude;
    float frequency = 1.0;
    for (int i = 0; i < octaves; i++) {
        noiseValue += amplitude * noise(p * frequency);
        amplitude *= 0.5;
        frequency *= 2.0;
    }
    float maxAmplitude = (1.0 - pow(0.5, float(octaves))) * uAmplitude;
    return noiseValue / maxAmplitude;
}
float getDisplacementEffect(float noiseValue) {
    return sin(noiseValue) * cos(noiseValue);
}

float belt(vec3 n){
  return n.y-.105*sin(3.*n.x+phase)*cos(3.*n.z-phase);
}
vec3 surface(vec3 n){
  float f=abs(fractalNoise(n*.0038+vec3(.005+.002*sin(phase)),6));
  float jelly=getDisplacementEffect(f);
  float b=belt(n);
  float lip=exp(-b*b*55.);
  float stretch=pull*.15+swing*.19;
  float r=radius+stretch*(1.5*n.y*n.y-.5)
    +gain*.135*(jelly-.24)+ridge*(.215*lip-.053);
  return n*r+vec3(0.,.095*pull+.044*swing,0.);
}
