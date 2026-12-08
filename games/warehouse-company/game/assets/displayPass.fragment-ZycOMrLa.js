import{S as r}from"./shaderStore-D7CeNWBX.js";const e="displayPassPixelShader",a=`varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler2D passSampler;
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void)
{gl_FragColor=texture2D(passSampler,vUV);}`;r.ShadersStore[e]||(r.ShadersStore[e]=a);const o={name:e,shader:a};export{o as displayPassPixelShader};
