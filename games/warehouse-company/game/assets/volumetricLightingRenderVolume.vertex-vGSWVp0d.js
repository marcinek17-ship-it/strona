import{S as o}from"./shaderStore-D7CeNWBX.js";import"./sceneVertexDeclaration-BV3mK7Ae.js";import"./sceneUboDeclaration-DGXjUmUH.js";import"./meshVertexDeclaration-DEd1JpwF.js";import"./meshUboDeclaration-B2jl8PDz.js";const e="volumetricLightingRenderVolumeVertexShader",r=`#include<__decl__sceneVertex>
#include<__decl__meshVertex>
attribute vec3 position;varying vec4 vWorldPos;void main(void) {vec4 worldPos=world*vec4(position,1.0);vWorldPos=worldPos;gl_Position=viewProjection*worldPos;}
`;o.ShadersStore[e]||(o.ShadersStore[e]=r);const c={name:e,shader:r};export{c as volumetricLightingRenderVolumeVertexShader};
