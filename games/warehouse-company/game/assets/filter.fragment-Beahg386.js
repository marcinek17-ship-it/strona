import{S as r}from"./shaderStore-D7CeNWBX.js";const e="filterPixelShader",o=`varying vec2 vUV;uniform sampler2D textureSampler;uniform mat4 kernelMatrix;
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void)
{vec3 baseColor=texture2D(textureSampler,vUV).rgb;vec3 updatedColor=(kernelMatrix*vec4(baseColor,1.0)).rgb;gl_FragColor=vec4(updatedColor,1.0);}`;r.ShadersStore[e]||(r.ShadersStore[e]=o);const t={name:e,shader:o};export{t as filterPixelShader};
