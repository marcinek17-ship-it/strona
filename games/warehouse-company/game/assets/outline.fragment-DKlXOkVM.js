import{S as i}from"./shaderStore-D7CeNWBX.js";import"./clipPlaneFragmentDeclaration-Ii-KFu_0.js";import"./logDepthDeclaration-CiNH0hkj.js";import"./clipPlaneFragment-Dx_wzjKN.js";import"./logDepthFragment-_xhHEjJG.js";const e="outlinePixelShader",r=`#ifdef LOGARITHMICDEPTH
#extension GL_EXT_frag_depth : enable
#endif
uniform vec4 color;
#ifdef ALPHATEST
varying vec2 vUV;uniform sampler2D diffuseSampler;
#endif
#include<clipPlaneFragmentDeclaration>
#include<logDepthDeclaration>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#include<clipPlaneFragment>
#ifdef ALPHATEST
if (texture2D(diffuseSampler,vUV).a<0.4)
discard;
#endif
#include<logDepthFragment>
gl_FragColor=color;
#define CUSTOM_FRAGMENT_MAIN_END
}`;i.ShadersStore[e]||(i.ShadersStore[e]=r);const l={name:e,shader:r};export{l as outlinePixelShader};
