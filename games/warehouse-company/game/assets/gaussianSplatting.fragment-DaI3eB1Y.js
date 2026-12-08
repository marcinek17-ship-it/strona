import{S as e}from"./shaderStore-D7CeNWBX.js";import"./clipPlaneFragmentDeclaration-Ii-KFu_0.js";import"./logDepthDeclaration-CiNH0hkj.js";import"./fogFragmentDeclaration-CoTqAsuR.js";import"./logDepthFragment-_xhHEjJG.js";import"./fogFragment-CwaVSF8L.js";import"./clipPlaneFragment-Dx_wzjKN.js";const i="gaussianSplattingFragmentDeclaration",n=`vec4 gaussianColor(vec4 inColor)
{float A=-dot(vPosition,vPosition);if (A<-4.0) discard;float B=exp(A)*inColor.a;
#include<logDepthFragment>
vec3 color=inColor.rgb;
#ifdef FOG
#include<fogFragment>
#endif
return vec4(color,B);}
`;e.IncludesShadersStore[i]||(e.IncludesShadersStore[i]=n);const o="gaussianSplattingPixelShader",a=`#include<clipPlaneFragmentDeclaration>
#include<logDepthDeclaration>
#include<fogFragmentDeclaration>
varying vec4 vColor;varying vec2 vPosition;
#define CUSTOM_FRAGMENT_DEFINITIONS
#include<gaussianSplattingFragmentDeclaration>
void main () {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#include<clipPlaneFragment>
vec4 finalColor=gaussianColor(vColor);
#define CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR
gl_FragColor=finalColor;
#define CUSTOM_FRAGMENT_MAIN_END
}
`;e.ShadersStore[o]||(e.ShadersStore[o]=a);const S={name:o,shader:a};export{S as gaussianSplattingPixelShader};
