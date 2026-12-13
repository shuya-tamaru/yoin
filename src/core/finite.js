// isnan()/isinf() may be compiled away (Direct3D through ANGLE on Windows does),
// so test the exponent bits instead. A NaN that slips into the bloom mip chain
// shows up as flickering black squares.
// +Inf becomes a bright but finite 64; NaN and -Inf become 0.
export const finiteGLSL=`
bool nonFinite(vec3 c){
  highp uvec3 b=floatBitsToUint(c)&0x7f800000u;
  return any(equal(b,uvec3(0x7f800000u)));
}
vec4 finite(vec4 c){
  highp uvec4 b=floatBitsToUint(c);
  bvec4 bad=equal(b&0x7f800000u,uvec4(0x7f800000u));
  bvec4 nan=notEqual(b&0x007fffffu,uvec4(0u));
  vec4 inf=vec4(lessThan(b,uvec4(0x80000000u)))*64.;
  return mix(c,mix(inf,vec4(0.),nan),bad);
}
`
