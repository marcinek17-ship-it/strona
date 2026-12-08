import{S as i}from"./shaderStore-D7CeNWBX.js";import"./bonesDeclaration-79mHddTc.js";import"./bakedVertexAnimation-CtTPsaa9.js";import"./clipPlaneVertexDeclaration-CB_PH3tz.js";import"./fogVertexDeclaration-Bsxu306o.js";import"./instancesDeclaration-jfdlu9ZF.js";import"./instancesVertex-CKuSSpxE.js";import"./bonesVertex-CIxJ6rsj.js";import"./clipPlaneVertex-41XRZSZv.js";import"./fogVertex-DQWqlS6s.js";import"./vertexColorMixing-Cl5i0_Kp.js";const e="colorVertexShader",t=`attribute position: vec3f;
#ifdef VERTEXCOLOR
attribute color: vec4f;
#endif
#include<bonesDeclaration>
#include<bakedVertexAnimationDeclaration>
#include<clipPlaneVertexDeclaration>
#include<fogVertexDeclaration>
#ifdef FOG
uniform view: mat4x4f;
#endif
#include<instancesDeclaration>
uniform viewProjection: mat4x4f;
#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
varying vColor: vec4f;
#endif
#define CUSTOM_VERTEX_DEFINITIONS
@vertex
fn main(input : VertexInputs)->FragmentInputs {
#define CUSTOM_VERTEX_MAIN_BEGIN
#ifdef VERTEXCOLOR
var colorUpdated: vec4f=vertexInputs.color;
#endif
#include<instancesVertex>
#include<bonesVertex>
#include<bakedVertexAnimation>
var worldPos: vec4f=finalWorld* vec4f(vertexInputs.position,1.0);vertexOutputs.position=uniforms.viewProjection*worldPos;
#include<clipPlaneVertex>
#include<fogVertex>
#include<vertexColorMixing>
#define CUSTOM_VERTEX_MAIN_END
}`;i.ShadersStoreWGSL[e]||(i.ShadersStoreWGSL[e]=t);const m={name:e,shader:t};export{m as colorVertexShaderWGSL};
