import{S as i}from"./shaderStore-D7CeNWBX.js";import"./clipPlaneFragmentDeclaration-Ii-KFu_0.js";import"./logDepthDeclaration-CiNH0hkj.js";import"./logDepthFragment-_xhHEjJG.js";import"./clipPlaneFragment-Dx_wzjKN.js";const e="linePixelShader",o=`#include<clipPlaneFragmentDeclaration>
uniform vec4 color;
#ifdef LOGARITHMICDEPTH
#extension GL_EXT_frag_depth : enable
#endif
#include<logDepthDeclaration>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#include<logDepthFragment>
#include<clipPlaneFragment>
gl_FragColor=color;
#define CUSTOM_FRAGMENT_MAIN_END
}`;i.ShadersStore[e]||(i.ShadersStore[e]=o);const d={name:e,shader:o};export{d as linePixelShader};
