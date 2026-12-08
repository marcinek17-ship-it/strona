import{S as e}from"./shaderStore-D7CeNWBX.js";import"./boundingBoxRendererUboDeclaration-D2tCK4bP.js";const o="boundingBoxRendererFragmentDeclaration",d=`uniform vec4 color;
`;e.IncludesShadersStore[o]||(e.IncludesShadersStore[o]=d);const r="boundingBoxRendererPixelShader",n=`#include<__decl__boundingBoxRendererFragment>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
gl_FragColor=color;
#define CUSTOM_FRAGMENT_MAIN_END
}`;e.ShadersStore[r]||(e.ShadersStore[r]=n);const S={name:r,shader:n};export{S as boundingBoxRendererPixelShader};
