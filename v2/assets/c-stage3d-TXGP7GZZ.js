import{c as G,d as nt,e as Zt}from"./c-chunk-A7ZMIQ4D.js";import{A as tt,Aa as ot,B as L,Ba as E,C as q,D as C,Da as z,E as Ct,Ea as V,F as P,G as T,H as St,Ha as Gt,Ia as Qt,J as et,Ja as Xt,K as Rt,Ka as Yt,L as _t,La as at,M as Ht,N as Pt,O as st,R as zt,S as Dt,T as At,Ta as jt,V as kt,W as Ut,X as Bt,Z as Ft,a as ut,b as ct,d as mt,e as pt,f as B,g as dt,h as vt,i as gt,ia as Lt,j as O,k as xt,ka as it,l as wt,la as Nt,ma as rt,n as S,p as yt,q as W,r as w,ra as It,s as bt,t as R,ta as Ot,u as Tt,ua as Wt,v as k,va as qt,w as Et,x as Mt,xa as _,y as g,ya as Vt,z as F}from"./c-chunk-NDOEQLSV.js";var Q={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var b=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},ie=new Rt(-1,1,1,-1,0,1),lt=class extends q{constructor(){super(),this.setAttribute("position",new L([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new L([0,2,0,0,2,0],2))}},re=new lt,H=class{constructor(t){this._mesh=new C(re,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,ie)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};var X=class extends b{constructor(t,e){super(),this.textureID=e!==void 0?e:"tDiffuse",t instanceof T?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=P.clone(t.uniforms),this.material=new T({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this.fsQuad=new H(this.material)}render(t,e,s){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=s.texture),this.fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this.fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this.fsQuad.render(t))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};var N=class extends b{constructor(t,e){super(),this.scene=t,this.camera=e,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,e,s){let i=t.getContext(),o=t.state;o.buffers.color.setMask(!1),o.buffers.depth.setMask(!1),o.buffers.color.setLocked(!0),o.buffers.depth.setLocked(!0);let r,a;this.inverse?(r=0,a=1):(r=1,a=0),o.buffers.stencil.setTest(!0),o.buffers.stencil.setOp(i.REPLACE,i.REPLACE,i.REPLACE),o.buffers.stencil.setFunc(i.ALWAYS,r,4294967295),o.buffers.stencil.setClear(a),o.buffers.stencil.setLocked(!0),t.setRenderTarget(s),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(e),this.clear&&t.clear(),t.render(this.scene,this.camera),o.buffers.color.setLocked(!1),o.buffers.depth.setLocked(!1),o.buffers.color.setMask(!0),o.buffers.depth.setMask(!0),o.buffers.stencil.setLocked(!1),o.buffers.stencil.setFunc(i.EQUAL,1,4294967295),o.buffers.stencil.setOp(i.KEEP,i.KEEP,i.KEEP),o.buffers.stencil.setLocked(!0)}},Y=class extends b{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}};var j=class{constructor(t,e){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),e===void 0){let s=t.getSize(new w);this._width=s.width,this._height=s.height,e=new R(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:S}),e.texture.name="EffectComposer.rt1"}else this._width=e.width,this._height=e.height;this.renderTarget1=e,this.renderTarget2=e.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new X(Q),this.copyPass.material.blending=mt,this.clock=new qt}swapBuffers(){let t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,e){this.passes.splice(e,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){let e=this.passes.indexOf(t);e!==-1&&this.passes.splice(e,1)}isLastEnabledPass(t){for(let e=t+1;e<this.passes.length;e++)if(this.passes[e].enabled)return!1;return!0}render(t){t===void 0&&(t=this.clock.getDelta());let e=this.renderer.getRenderTarget(),s=!1;for(let i=0,o=this.passes.length;i<o;i++){let r=this.passes[i];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(i),r.render(this.renderer,this.writeBuffer,this.readBuffer,t,s),r.needsSwap){if(s){let a=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(a.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),n.setFunc(a.EQUAL,1,4294967295)}this.swapBuffers()}N!==void 0&&(r instanceof N?s=!0:r instanceof Y&&(s=!1))}}this.renderer.setRenderTarget(e)}reset(t){if(t===void 0){let e=this.renderer.getSize(new w);this._pixelRatio=this.renderer.getPixelRatio(),this._width=e.width,this._height=e.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,e){this._width=t,this._height=e;let s=this._width*this._pixelRatio,i=this._height*this._pixelRatio;this.renderTarget1.setSize(s,i),this.renderTarget2.setSize(s,i);for(let o=0;o<this.passes.length;o++)this.passes[o].setSize(s,i)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var Z=class extends b{constructor(t,e,s=null,i=null,o=null){super(),this.scene=t,this.camera=e,this.overrideMaterial=s,this.clearColor=i,this.clearAlpha=o,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new g}render(t,e,s){let i=t.autoClear;t.autoClear=!1;let o,r;this.overrideMaterial!==null&&(r=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor,t.getClearAlpha())),this.clearAlpha!==null&&(o=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:s),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(o),this.overrideMaterial!==null&&(this.scene.overrideMaterial=r),t.autoClear=i}};var Kt={name:"LuminosityHighPassShader",shaderID:"luminosityHighPass",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new g(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var U=class d extends b{constructor(t,e,s,i){super(),this.strength=e!==void 0?e:1,this.radius=s,this.threshold=i,this.resolution=t!==void 0?new w(t.x,t.y):new w(256,256),this.clearColor=new g(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let o=Math.round(this.resolution.x/2),r=Math.round(this.resolution.y/2);this.renderTargetBright=new R(o,r,{type:S}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let f=0;f<this.nMips;f++){let p=new R(o,r,{type:S});p.texture.name="UnrealBloomPass.h"+f,p.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(p);let m=new R(o,r,{type:S});m.texture.name="UnrealBloomPass.v"+f,m.texture.generateMipmaps=!1,this.renderTargetsVertical.push(m),o=Math.round(o/2),r=Math.round(r/2)}let a=Kt;this.highPassUniforms=P.clone(a.uniforms),this.highPassUniforms.luminosityThreshold.value=i,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new T({uniforms:this.highPassUniforms,vertexShader:a.vertexShader,fragmentShader:a.fragmentShader}),this.separableBlurMaterials=[];let n=[3,5,7,9,11];o=Math.round(this.resolution.x/2),r=Math.round(this.resolution.y/2);for(let f=0;f<this.nMips;f++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(n[f])),this.separableBlurMaterials[f].uniforms.invSize.value=new w(1/o,1/r),o=Math.round(o/2),r=Math.round(r/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=e,this.compositeMaterial.uniforms.bloomRadius.value=.1;let l=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=l,this.bloomTintColors=[new k(1,1,1),new k(1,1,1),new k(1,1,1),new k(1,1,1),new k(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;let h=Q;this.copyUniforms=P.clone(h.uniforms),this.blendMaterial=new T({uniforms:this.copyUniforms,vertexShader:h.vertexShader,fragmentShader:h.fragmentShader,blending:B,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new g,this.oldClearAlpha=1,this.basic=new F,this.fsQuad=new H(null)}dispose(){for(let t=0;t<this.renderTargetsHorizontal.length;t++)this.renderTargetsHorizontal[t].dispose();for(let t=0;t<this.renderTargetsVertical.length;t++)this.renderTargetsVertical[t].dispose();this.renderTargetBright.dispose();for(let t=0;t<this.separableBlurMaterials.length;t++)this.separableBlurMaterials[t].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(t,e){let s=Math.round(t/2),i=Math.round(e/2);this.renderTargetBright.setSize(s,i);for(let o=0;o<this.nMips;o++)this.renderTargetsHorizontal[o].setSize(s,i),this.renderTargetsVertical[o].setSize(s,i),this.separableBlurMaterials[o].uniforms.invSize.value=new w(1/s,1/i),s=Math.round(s/2),i=Math.round(i/2)}render(t,e,s,i,o){t.getClearColor(this._oldClearColor),this.oldClearAlpha=t.getClearAlpha();let r=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),o&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=s.texture,t.setRenderTarget(null),t.clear(),this.fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=s.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this.fsQuad.render(t);let a=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this.fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=a.texture,this.separableBlurMaterials[n].uniforms.direction.value=d.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this.fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=d.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this.fsQuad.render(t),a=this.renderTargetsVertical[n];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this.fsQuad.render(t),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,o&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this.fsQuad.render(t)):(t.setRenderTarget(s),this.fsQuad.render(t)),t.setClearColor(this._oldClearColor,this.oldClearAlpha),t.autoClear=r}getSeperableBlurMaterial(t){let e=[];for(let s=0;s<t;s++)e.push(.39894*Math.exp(-.5*s*s/(t*t))/t);return new T({defines:{KERNEL_RADIUS:t},uniforms:{colorTexture:{value:null},invSize:{value:new w(.5,.5)},direction:{value:new w(.5,.5)},gaussianCoefficients:{value:e}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(t){return new T({defines:{NUM_MIPS:t},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}};U.BlurDirectionX=new w(1,0);U.BlurDirectionY=new w(0,1);var $t={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`
	
		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var K=class extends b{constructor(){super();let t=$t;this.uniforms=P.clone(t.uniforms),this.material=new Nt({name:t.name,uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader}),this.fsQuad=new H(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,e,s){this.uniforms.tDiffuse.value=s.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},bt.getTransfer(this._outputColorSpace)===yt&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===dt?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===vt?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===gt?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===O?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===xt?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===wt&&(this.material.defines.NEUTRAL_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this.fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this.fsQuad.render(t))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};var ht=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;function Jt(){let d={top:{value:new g("#4a86cf")},horizon:{value:new g("#cfe2f3")},sunDir:{value:E(.4,.6,.5).normalize()},sunColor:{value:new g("#fff2d6")},cloud:{value:new g("#ffffff")},shade:{value:new g("#9fb0c4")},cover:{value:.35},time:{value:0},flash:{value:0},stars:{value:0},wind:{value:.012},swirl:{value:0}},t=new T({uniforms:d,side:ct,depthWrite:!1,fog:!1,vertexShader:"varying vec3 d; void main(){d=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww;}",fragmentShader:`uniform vec3 top,horizon,sunDir,sunColor,cloud,shade; uniform float cover,time,flash,stars,wind,swirl; varying vec3 d; ${ht}
void main(){ vec3 n=normalize(d); float h=n.y;
  vec3 c=mix(horizon,top,pow(clamp(h,0.,1.),.55));
  float s=max(dot(n,normalize(sunDir)),0.); c+=sunColor*(pow(s,1400.)*5.+pow(s,40.)*.22+pow(s,5.)*.07);
  if(stars>0.){ vec2 sp=n.xz/(abs(h)+.35)*220.; float st=step(.996,h21(floor(sp))); c+=stars*st*smoothstep(0.,.2,h)*vec3(.9)*h21(floor(sp)+3.); }
  if(h>0.){ vec2 q=n.xz/(h+.14)*1.1;
    if(swirl>0.){ float r=length(q); float a=swirl*time*.25/(.6+r); q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; }
    q+=time*wind*vec2(1.,.35);
    float a=fb(q*1.3+vec2(fb(q*2.1)*.9)), b=fb(q*3.7+9.);
    float k=smoothstep(1.02-cover-.25,1.02-cover+.22,a*.78+b*.3);
    vec3 cc=mix(cloud,shade,smoothstep(.35,.75,fb(q*2.6+vec2(.12,-.07))));
    cc+=sunColor*pow(s,6.)*.25*(1.-k*.6);
    c=mix(c,cc,k*smoothstep(0.,.16,h)); }
  c=mix(c,horizon,smoothstep(.09,-.01,h));
  c+=flash*vec3(.55,.6,.8)*(.4+.6*fb(n.xz*3./(abs(h)+.3)));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}),e=new C(new Lt(1e3,48,24),t);return e.frustumCulled=!1,e.renderOrder=-10,e.userData.u=d,e}function te({size:d=700,seg:t=180,height:e=()=>0,color:s=()=>new g("#6d8a4a"),repeat:i=60,roughness:o=.96,normal:r=.7}={}){let a=new et(d,d,t,t);a.rotateX(-Math.PI/2);let n=a.attributes.position,l=new Float32Array(n.count*3);for(let u=0;u<n.count;u++)n.setY(u,e(n.getX(u),n.getZ(u)));a.computeVertexNormals();let h=a.attributes.normal;for(let u=0;u<n.count;u++){let v=s(n.getX(u),n.getZ(u),n.getY(u),1-h.getY(u));l[u*3]=v.r,l[u*3+1]=v.g,l[u*3+2]=v.b}a.setAttribute("color",new tt(l,3));let f=Gt().clone();f.needsUpdate=!0,f.repeat.set(i,i);let p=Qt().clone();p.needsUpdate=!0,p.repeat.set(i*.7,i*.7);let m=new rt({vertexColors:!0,map:f,normalMap:p,normalScale:new w(r,r),roughness:o,metalness:0});m.color.setScalar(1.45);let c=new C(a,m);return c.receiveShadow=!0,c.userData.height=e,c.userData.recolor=u=>{for(let v=0;v<n.count;v++){let M=u(n.getX(v),n.getZ(v),n.getY(v),1-h.getY(v));l[v*3]=M.r,l[v*3+1]=M.g,l[v*3+2]=M.b}a.attributes.color.needsUpdate=!0},c.userData.reshape=u=>{for(let v=0;v<n.count;v++)n.setY(v,u(n.getX(v),n.getZ(v)));n.needsUpdate=!0,a.computeVertexNormals()},c}function ee({size:d=700,seg:t=220,level:e=0,amp:s=.5,deep:i="#0f4a63",shallow:o="#2f8c93",opacity:r=.93,len:a=1}={}){let n=new et(d,d,t,t);n.rotateX(-Math.PI/2);let l={time:{value:0},level:{value:e},amp:{value:s},len:{value:a},opacity:{value:r},deep:{value:new g(i)},shallow:{value:new g(o)},sky:{value:new g("#bcd7ee")},sunDir:{value:E(.4,.6,.5).normalize()},sunColor:{value:new g("#fff2d6")},nmap:{value:Xt()},frontZ:{value:-9999},frontH:{value:0},frontW:{value:14},back:{value:0},foam:{value:0},muddy:{value:0},shoreZ:{value:9999},fogColor:{value:new g},fogDensity:{value:0}},h=new T({uniforms:l,transparent:!0,vertexShader:`uniform float time,level,amp,len,frontZ,frontH,frontW,back,shoreZ; varying vec3 wp; varying vec3 nrm; varying float crest; varying float dep; ${ht}
float hgt(vec2 p){ float t=time, L=len;
  float y=sin(p.y*.11/L-t*1.3)*.45+sin((p.x*.07+p.y*.05)/L-t*1.05)*.35+sin((p.x*.19-p.y*.13)/L+t*2.1)*.18+sin((p.x*.33+p.y*.27)/L-t*2.7)*.09;
  y=level+y*amp;
  if(frontH>0.){ float wob=(vn(vec2(p.x*.035,time*.35))-.5)*frontW*1.3; float d=frontZ+wob-p.y;
    float face=smoothstep(-frontW*.35,frontW*.15,d);
    float body=mix(1.,back,smoothstep(frontW*.3,frontW*4.5,d));
    float lip=exp(-pow(d/(frontW*.55),2.))*.28;
    y+=frontH*(face*body+lip*face); }
  return y; }
void main(){ vec3 p=position; float e=2.;
  float y=hgt(p.xz), yx=hgt(p.xz+vec2(e,0.)), yz=hgt(p.xz+vec2(0.,e));
  nrm=normalize(vec3(y-yx,e,y-yz));
  float wob=(vn(vec2(p.x*.035,time*.35))-.5)*frontW*1.3; float d=frontZ+wob-p.z;
  crest=frontH>0.?exp(-pow(d/(frontW*.6),2.))+.45*smoothstep(0.,frontW*.5,d)*(1.-smoothstep(frontW,frontW*7.,d)):0.;
  dep=smoothstep(-160.,0.,p.z-shoreZ);
  p.y=y; vec4 w=modelMatrix*vec4(p,1.); wp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,fragmentShader:`uniform vec3 deep,shallow,sky,sunDir,sunColor,fogColor; uniform float time,opacity,foam,muddy,fogDensity; uniform sampler2D nmap; varying vec3 wp; varying vec3 nrm; varying float crest; varying float dep; ${ht}
void main(){
  vec3 a=texture2D(nmap,wp.xz*.031+time*vec2(.021,.014)).xyz*2.-1.; vec3 b=texture2D(nmap,wp.xz*.083-time*vec2(.017,.031)).xyz*2.-1.;
  vec3 n=normalize(nrm+vec3(a.x+b.x,0.,a.y+b.y)*.42);
  vec3 v=normalize(cameraPosition-wp);
  float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
  vec3 body=mix(deep,shallow,clamp(dep+nrm.z*.6+(wp.y)*.03,0.,1.));
  vec3 c=mix(body,sky,clamp(f,0.,1.)*(1.-muddy*.65));
  vec3 hv=normalize(v+normalize(sunDir));
  c+=sunColor*pow(max(dot(n,hv),0.),220.)*2.2*(1.-muddy*.7);
  float fn=fb(wp.xz*.23+time*vec2(.4,.9)); float fn2=vn(wp.xz*1.4-time);
  float fm=clamp(crest*1.25+foam*smoothstep(.55,.85,fb(wp.xz*.06+time*.35)),0.,1.);
  fm*=smoothstep(.22,.72,fn*.75+fn2*.35);
  c=mix(c,mix(vec3(.82,.86,.86),vec3(.62,.52,.4),muddy*.65),fm);
  float fd=1.-exp(-pow(fogDensity*length(cameraPosition-wp),2.));
  c=mix(c,fogColor,clamp(fd,0.,1.));
  gl_FragColor=vec4(c,max(opacity,fm));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}),f=new C(n,h);return f.frustumCulled=!1,f.userData.u=l,f}var D=class{constructor(t=900,{additive:e=!1,soft:s=!0,map:i,order:o=5}={}){this.max=t,this.n=0,this.additive=e,this.p=[];let r=new Wt;r.setAttribute("position",new L([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3)),r.setIndex([0,1,2,0,2,3]);let a=(h,f)=>{let p=new zt(new Float32Array(t*f),f);return p.setUsage(W),r.setAttribute(h,p),p};this.aPos=a("iPos",3),this.aData=a("iData",4),this.aCol=a("iCol",4),r.instanceCount=0;let n=i||e?1:2,l=new T({transparent:!0,depthWrite:!1,blending:e?B:pt,uniforms:{map:{value:i||(e?at():Yt())},fogColor:{value:new g},fogDensity:{value:0},atlas:{value:n},soft:{value:s?1:0},light:{value:new g(1,1,1)}},vertexShader:`attribute vec3 iPos; attribute vec4 iData; attribute vec4 iCol; uniform float atlas; varying vec2 vUv; varying vec4 vC; varying float vD; varying float vH; varying float vS;
void main(){ float s=iData.x, r=iData.y, k=iData.z; vec2 q=position.xy*s; q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;
  vec4 mv=viewMatrix*vec4(iPos,1.); mv.xy+=q; vH=iPos.y+viewMatrix[1][0]*q.x+viewMatrix[1][1]*q.y-iData.w; vS=s;
  vec2 uv=position.xy+.5; if(atlas>1.){ uv=(uv+vec2(mod(k,2.),floor(k/2.)))*.5; } vUv=uv; vC=iCol; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,fragmentShader:`uniform sampler2D map; uniform vec3 fogColor,light; uniform float fogDensity,soft; varying vec2 vUv; varying vec4 vC; varying float vD; varying float vH; varying float vS;
void main(){ vec4 t=texture2D(map,vUv); float a=t.a*vC.a; if(soft>0.) a*=smoothstep(-.02,.28,vH/vS+.06); a*=smoothstep(1.,1.+vS*.5,vD); if(a<.004) discard;
  vec3 c=vC.rgb*${e?"t.rgb":"(.45+t.r*1.05)*light"};
  float f=1.-exp(-pow(fogDensity*vD,2.)); c=${e?"c*(1.-f*.8)":"mix(c,fogColor,clamp(f,0.,1.))"};
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});this.mesh=new C(r,l),this.mesh.frustumCulled=!1,this.mesh.renderOrder=o,this.r=z(91)}emit({x:t,y:e,z:s,vx:i=0,vy:o=0,vz:r=0,life:a=4,s0:n=2,s1:l=8,a:h=.7,color:f,drag:p=.2,g:m=0,ground:c=-999,spin:u=.25,fadeIn:v=.12}){this.p.length>=this.max&&this.p.shift(),this.p.push({x:t,y:e,z:s,vx:i,vy:o,vz:r,age:0,life:a,s0:n,s1:l,a:h,c:f,drag:p,g:m,ground:c,rot:this.r()*ot,vr:(this.r()-.5)*u,k:Math.floor(this.r()*4),fadeIn:v})}clear(){this.p.length=0}update(t,e,s){let i=this.p,o=0;for(let l=0;l<i.length;l++){let h=i[l];if(h.age+=t,h.age>=h.life)continue;s&&s(h,t);let f=Math.max(0,1-h.drag*t);h.vx*=f,h.vy*=f,h.vz*=f,h.vy-=h.g*t,h.x+=h.vx*t,h.y+=h.vy*t,h.z+=h.vz*t,h.rot+=h.vr*t,i[o++]=h}if(i.length=o,!e)return;if(!this.additive){let l=e.matrixWorldInverse.elements;for(let h of i)h.depth=l[2]*h.x+l[6]*h.y+l[10]*h.z+l[14];i.sort((h,f)=>h.depth-f.depth)}let r=this.aPos.array,a=this.aData.array,n=this.aCol.array;for(let l=0;l<i.length;l++){let h=i[l],f=h.age/h.life,p=Math.min(1,f/h.fadeIn)*Math.min(1,(1-f)/.35);r[l*3]=h.x,r[l*3+1]=h.y,r[l*3+2]=h.z,a[l*4]=Vt(h.s0,h.s1,1-(1-f)*(1-f)),a[l*4+1]=h.rot,a[l*4+2]=h.k,a[l*4+3]=h.ground,n[l*4]=h.c.r,n[l*4+1]=h.c.g,n[l*4+2]=h.c.b,n[l*4+3]=h.a*p}this.mesh.geometry.instanceCount=i.length,this.aPos.needsUpdate=this.aData.needsUpdate=this.aCol.needsUpdate=!0}},I=class{constructor(t,{box:e=200,high:s=90,color:i="#cfd9e6",opacity:o=.45,streak:r=2.4,size:a=0}={}){this.n=t,this.box=e,this.high=s,this.streak=r;let n=z(12);this.p=Float32Array.from({length:t*3},(h,f)=>f%3===1?n()*s:(n()-.5)*e),this.sp=Float32Array.from({length:t},()=>.75+n()*.5);let l=new q;this.pos=new Float32Array(t*(a?3:6)),l.setAttribute("position",new tt(this.pos,3).setUsage(W)),this.points=!!a,this.mesh=a?new Bt(l,new Ut({color:i,size:a,map:at(),transparent:!0,opacity:o,depthWrite:!1,sizeAttenuation:!0})):new kt(l,new At({color:i,transparent:!0,opacity:o,depthWrite:!1})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=8,this.v=E(0,-40,0),this.amount=1,this.flutter=0,this.t=0}update(t,e){this.t+=t;let{p:s,pos:i,box:o,high:r}=this,a=this.v,n=Math.floor(this.n*_(this.amount)),l=Math.hypot(a.x,a.y,a.z)||1,h=a.x/l*this.streak,f=a.y/l*this.streak,p=a.z/l*this.streak;for(let m=0;m<n;m++){let c=m*3,u=this.sp[m],v=this.flutter?Math.sin(this.t*2+m)*this.flutter:0;s[c]+=(a.x*u+v)*t,s[c+1]+=a.y*u*t,s[c+2]+=(a.z*u+(this.flutter?Math.cos(this.t*1.7+m*.7)*this.flutter:0))*t,s[c+1]<0&&(s[c+1]+=r),s[c+1]>r&&(s[c+1]-=r);for(let x of[0,2])s[c+x]>o/2?s[c+x]-=o:s[c+x]<-o/2&&(s[c+x]+=o);let M=s[c]+e.x,y=s[c+1],A=s[c+2]+e.z;if(this.points)i[m*3]=M,i[m*3+1]=y,i[m*3+2]=A;else{let x=m*6;i[x]=M,i[x+1]=y,i[x+2]=A,i[x+3]=M-h*u,i[x+4]=y-f*u,i[x+5]=A-p*u}}this.mesh.geometry.setDrawRange(0,this.points?n:n*2),this.mesh.geometry.attributes.position.needsUpdate=!0}},$=class{constructor(t){this.g=new _t,this.g.visible=!1,t.add(this.g),this.core=new F({color:new g(9,9.5,12),fog:!1,transparent:!0}),this.halo=new F({color:"#8fa8ff",transparent:!0,opacity:.25,blending:B,depthWrite:!1,fog:!1}),this.age=9,this.r=z(5)}strike(t,e){for(let o of this.g.children)o.geometry.dispose();this.g.clear();let s=this.r,i=(o,r,a,n)=>{let l=[o,r];for(let f=0,p=a;f<6;f++,p*=.52){let m=[l[0]];for(let c=1;c<l.length;c++){let u=l[c-1].clone().lerp(l[c],.5);u.x+=(s()-.5)*p,u.z+=(s()-.5)*p,u.y+=(s()-.5)*p*.35,m.push(u,l[c])}l=m}let h=new Ft(l,!1,"catmullrom",0);if(this.g.add(new C(new it(h,l.length,n?.12:.34,4),this.core)),n||this.g.add(new C(new it(h,40,1.6,6),this.halo)),n<2)for(let f=0;f<(n?1:5);f++){let p=l[Math.floor(s.range(.15,.8)*l.length)];i(p,p.clone().add(E(s.range(-35,35),-s.range(8,45),s.range(-35,35))),a*.45,n+1)}};i(t,e,t.distanceTo(e)*.22,0),this.age=0,this.g.visible=!0}update(t){this.age+=t;let e=this.age,s=e<.09?1:e<.16?.15:e<.26?.85:e<.5?Math.max(0,.5-(e-.26)*2):0;return this.g.visible=s>.08,this.core.opacity=s,this.halo.opacity=.28*s,s}},J=class{constructor(t=900,e=()=>0,{geometry:s,material:i,shadow:o=!0}={}){this.max=t,this.height=e,this.list=[],this.next=0,this.mesh=new Dt(s||new Ct(1,1,1),i||new rt({roughness:.9}),t),this.mesh.instanceMatrix.setUsage(W),this.mesh.frustumCulled=!1,this.mesh.castShadow=o,this.mesh.receiveShadow=!0,this.mesh.count=0,this.m=new Et,this.q=new Tt,this.e=new Mt,this.r=z(33),this.mesh.setColorAt(0,new g(1,1,1))}add({x:t,y:e,z:s,sx:i=1,sy:o=1,sz:r=1,vx:a=0,vy:n=0,vz:l=0,color:h="#8a7a68",spin:f=6,fly:p=!1}){let m=this.list.length<this.max?this.list.length:this.next++%this.max,c=this.r,u={x:t,y:e,z:s,sx:i,sy:o,sz:r,vx:a,vy:n,vz:l,rx:0,ry:c()*ot,rz:0,ax:(c()-.5)*f,ay:(c()-.5)*f,az:(c()-.5)*f,rest:!1,fly:p};return this.list[m]=u,this.mesh.setColorAt(m,h.isColor?h:new g(h)),this.mesh.instanceColor.needsUpdate=!0,this.mesh.count=this.list.length,this.place(m,u),u}place(t,e){this.e.set(e.rx,e.ry,e.rz),this.q.setFromEuler(this.e),this.m.compose(E(e.x,e.y,e.z),this.q,E(e.sx,e.sy,e.sz)),this.mesh.setMatrixAt(t,this.m)}update(t,e){for(let s=0;s<this.list.length;s++){let i=this.list[s];if(i.rest&&!e||(e&&e(i,t)&&(i.rest=!1),i.rest))continue;i.vy-=9.8*t,i.x+=i.vx*t,i.y+=i.vy*t,i.z+=i.vz*t,i.rx+=i.ax*t,i.ry+=i.ay*t,i.rz+=i.az*t;let o=this.height(i.x,i.z)+Math.min(i.sx,i.sy,i.sz)/2;i.y<=o&&(i.y=o,Math.abs(i.vy)>3?i.vy=-i.vy*.25:i.vy=0,i.vx*=.72,i.vz*=.72,i.ax*=.6,i.ay*=.6,i.az*=.6,i.rx*=.7,i.rz*=.7,Math.hypot(i.vx,i.vy,i.vz)<.5&&(i.rest=!0)),this.place(s,i)}this.mesh.instanceMatrix.needsUpdate=!0}};var ae=d=>d.traverse(t=>{t.geometry&&!t.geometry.userData.shared&&t.geometry.dispose(),t.isInstancedMesh&&t.dispose();for(let e of[].concat(t.material||[])){for(let s of["map","normalMap","emissiveMap","roughnessMap","alphaMap"])e[s]&&!e[s].userData.shared&&e[s].dispose();e.dispose()}}),ft=class{constructor(t){this.stage=t,this.scene=new st,this.r=z(1234),this.systems=[],this.hooks=[],this.labels=[],this.shake=0,this.flash=0,this.sound={},this.bloom={strength:0,radius:.5,threshold:.9},this.exposure=1,this.quality=t.quality,this.skyM=Jt(),this.scene.add(this.skyM),this.sky_=this.skyM.userData.u,this.scene.fog=new Pt("#cfe2f3",.0012),this.hemi=new It("#dbeaff","#6b5a44",1.25),this.sun=new Ot("#fff0d8",2.4),this.sun.castShadow=t.quality!=="low";let e=t.quality==="high"?2048:1024;this.sun.shadow.mapSize.set(e,e),this.sun.shadow.bias=-5e-4,this.sun.shadow.normalBias=.6,this.scene.add(this.hemi,this.sun,this.sun.target),this.waters=[],this.env({})}env({top:t="#3f7fcf",horizon:e="#c3dbf0",cloud:s="#ffffff",shade:i="#9fb0c4",cover:o=.34,fog:r=.0011,sun:a=2.4,sunColor:n="#fff0d8",sunPos:l=[.45,.62,.5],hemi:h=1.2,hemiSky:f="#dbeaff",hemiGround:p="#6b5a44",shadow:m=160,stars:c=0,wind:u=.012,swirl:v=0,haze:M}){let y=this.sky_;y.top.value.set(t),y.horizon.value.set(e),y.cloud.value.set(s),y.shade.value.set(i),y.cover.value=o,y.sunColor.value.set(n).multiplyScalar(_(a/2.4,0,1)),y.stars.value=c,y.wind.value=u,y.swirl.value=v;let A=E(...l).normalize();y.sunDir.value.copy(A),this.scene.fog.color.set(M||e),this.scene.fog.density=r,this.sun.color.set(n),this.sun.intensity=a,this.sun.position.copy(A).multiplyScalar(m*2.2),this.baseSun=a,this.hemi.intensity=h,this.hemi.color.set(f),this.hemi.groundColor.set(p),this.baseHemi=h;let x=this.sun.shadow.camera;x.right!==m&&(x.left=-m,x.right=m,x.top=m,x.bottom=-m,x.near=1,x.far=m*5,x.updateProjectionMatrix())}add(...t){return this.scene.add(...t),t[0]}onFrame(t){this.hooks.push(t)}label(t,e,s){let i={pos:t,text:e,cls:s};return this.labels.push(i),i}terrain(t){return this.add(te(t))}water(t){let e=ee(this.quality==="low"?{...t,seg:Math.min(t.seg||220,150)}:t);return this.waters.push(e),this.add(e)}puffs(t,e){let s=new D(this.quality==="low"?Math.ceil(t*.6):t,e);return this.scene.add(s.mesh),this.systems.push(s),s}fall(t,e){let s=new I(this.quality==="low"?Math.ceil(t*.5):t,e);return this.scene.add(s.mesh),this.systems.push(s),s}debris(t,e,s){let i=new J(t,e,s);return this.scene.add(i.mesh),this.systems.push(i),i}forest(t,e){let s=new jt(t,e);return this.quality!=="high"&&(s.trunk.castShadow=s.leaf.castShadow=!1),this.scene.add(s.group),s}bolt(){return new $(this.scene)}boom(t,e){this.stage.seeking||Zt(t,e)}step(t){let e=this.stage.camera;for(let s of this.systems)s instanceof D?s.update(t,this.stage.seeking?null:e,s.force):s instanceof I?s.update(t,this.stage.target):s.update(t,s.force)}sync(t){let e=this.sky_,s=this.scene.fog;(this.stage.calm||!this.stage.effects)&&(this.flash=0),e.time.value=t,e.flash.value=this.flash;for(let i of this.waters){let o=i.userData.u;o.time.value=t,o.sky.value.copy(e.horizon.value).lerp(e.top.value,.35),o.sunDir.value.copy(e.sunDir.value),o.sunColor.value.copy(e.sunColor.value),o.fogColor.value.copy(s.color),o.fogDensity.value=s.density}for(let i of this.systems)if(i instanceof D){let o=i.mesh.material.uniforms;o.fogColor.value.copy(s.color),o.fogDensity.value=s.density,i.additive||o.light.value.setScalar(_(.35+this.baseHemi*.35+this.baseSun*.12,.3,1.15)+this.flash*.8)}this.hemi.intensity=this.baseHemi+this.flash*3.5}dispose(){ae(this.scene),this.sun.shadow.map&&this.sun.shadow.map.dispose(),this.systems=[],this.hooks=[]}},se=class{constructor({quality:t="auto",calm:e=!1,onLost:s,onFrame:i}={}){let o=t==="low"||t==="auto"&&Math.min(screen.width,screen.height)<700;this.quality=t==="auto"?o?"medium":"high":t,this.calm=e,this.onLost=s,this.onFrame=i,this.renderer=new Ht({antialias:!0,powerPreference:"high-performance"}),this.maxRatio=Math.min(this.quality==="high"?2:1.5,window.devicePixelRatio||1),this.ratio=this.maxRatio,this.renderer.setPixelRatio(this.ratio),this.renderer.shadowMap.enabled=this.quality!=="low",this.renderer.shadowMap.type=ut,this.renderer.toneMapping=O,this.canvas=this.renderer.domElement,this.canvas.className="gl",this.canvas.setAttribute("tabindex","0"),this.camera=new St(46,1,1,3e3),this.cam={yaw:0,pitch:.3,dist:200},this.target=E(),this.home=null,this.t=0,this.playing=!0,this.speed=1,this.running=!1,this.panes=[],this.shakeT=0,this.visible=!0,this.lost=!1,this.raf=0,this.stats={frames:0,ms:0,fps:0},this.bind(),this.canvas.addEventListener("webglcontextlost",r=>{r.preventDefault(),this.lost=!0,this.stop(),this.onLost&&this.onLost()}),this.canvas.addEventListener("webglcontextrestored",()=>{this.lost=!1}),this.onVis=()=>{document.hidden?(nt(),this.pausedByHide=this.running,this.stop()):this.pausedByHide&&(this.pausedByHide=!1,this.start())},document.addEventListener("visibilitychange",this.onVis),"IntersectionObserver"in window&&(this.io=new IntersectionObserver(r=>{this.visible=r[r.length-1].isIntersecting,this.dirty=!0})),"ResizeObserver"in window&&(this.ro=new ResizeObserver(()=>this.resize()))}get world(){return this.panes[0]?.world}get inst(){return this.panes[0]?.inst}get scn(){return this.panes[0]?.scn}attach(t){this.host=t,t.appendChild(this.canvas),this.ro&&(this.ro.disconnect(),this.ro.observe(t)),this.io&&(this.io.disconnect(),this.visible=!0,this.io.observe(t)),this.resize()}resize(){if(!this.host)return;let t=this.host.clientWidth||320,e=this.host.clientHeight||320;this.W=t,this.H=e,this.renderer.setPixelRatio(this.ratio),this.renderer.setSize(t,e,!1),this.composer&&(this.composer.setPixelRatio(this.ratio),this.composer.setSize(t,e)),this.dirty=!0}load(t,{view:e}={}){this.unload(),this.panes=t.map(s=>({scn:s.scn,opts:s})),this.t=0;for(let s of this.panes)this.buildPane(s);this.resetCamera(e),this.dirty=!0}buildPane(t){t.world&&t.world.dispose(),t.world=new ft(this);let e=this.panes.length>1;e&&(t.world.quality="low"),t.inst=t.scn.build(t.world,t.opts.level??t.scn.level.def,t.opts),e&&t.world.sun&&(t.world.sun.castShadow=!1),t.inst.update(0,0,0),t.world.sync(0)}rebuild(){this.t=0;for(let t of this.panes)this.buildPane(t);this.dirty=!0}unload(){for(let t of this.panes)t.world?.dispose();this.panes=[],this.renderer.renderLists.dispose()}resetCamera(t){let e=this.panes[0];if(!e)return;let s=t||e.inst.view||e.scn.view;this.home=s,this.cam={yaw:s.yaw??0,pitch:s.pitch??.28,dist:s.dist??200},this.target.set(...s.target||[0,10,0]),this.dirty=!0}fly(t,e=1.6){if(this.calm||e<=0){this.resetCamera(t);return}let s={...this.cam},i=this.target.clone(),o=E(...t.target||[0,10,0]);this.flight={from:s,t0:i,t1:o,to:t,k:0,seconds:e},this.home=t}zoom(t){let e=this.home;e&&(this.flight=null,this.cam.dist=_(this.cam.dist*t,e.min??e.dist*.25,e.max??e.dist*2.6),this.dirty=!0)}orbit(t,e){this.home&&(this.flight=null,this.cam.yaw-=t,this.cam.pitch=_(this.cam.pitch+e,this.home.minPitch??.02,1.45),this.dirty=!0)}bind(){let t=this.canvas,e=new Map,s=0,i=0,o=null;t.style.touchAction="none",t.addEventListener("pointerdown",r=>{e.set(r.pointerId,[r.clientX,r.clientY]),o=e.size===1?[r.clientX,r.clientY]:null;try{t.setPointerCapture(r.pointerId)}catch{}s=0;let a=performance.now();a-i<280&&e.size===1&&this.resetCamera(this.home),i=a}),t.addEventListener("pointerup",r=>{if(e.delete(r.pointerId),s=0,o&&this.onTap&&Math.hypot(r.clientX-o[0],r.clientY-o[1])<8){let a=t.getBoundingClientRect();this.onTap((r.clientX-a.left)/a.width*2-1,-((r.clientY-a.top)/a.height)*2+1)}o=null}),t.addEventListener("pointercancel",r=>{e.delete(r.pointerId),s=0}),t.addEventListener("pointermove",r=>{let a=e.get(r.pointerId);if(!a||!this.home)return;let n=r.clientX-a[0],l=r.clientY-a[1];if(e.set(r.pointerId,[r.clientX,r.clientY]),e.size===1)this.orbit(n*.006,l*.004);else{let[h,f]=[...e.values()],p=Math.hypot(h[0]-f[0],h[1]-f[1]);s&&this.zoom(s/p),s=p}}),t.addEventListener("wheel",r=>{r.preventDefault(),this.zoom(Math.exp(r.deltaY*.0012))},{passive:!1}),t.addEventListener("keydown",r=>{let a={ArrowLeft:()=>this.orbit(-.12,0),ArrowRight:()=>this.orbit(.12,0),ArrowUp:()=>this.orbit(0,.08),ArrowDown:()=>this.orbit(0,-.08),"+":()=>this.zoom(.85),"=":()=>this.zoom(.85),"-":()=>this.zoom(1.18),0:()=>this.resetCamera(this.home)}[r.key];a&&(r.preventDefault(),a())})}place(t){let{yaw:e,pitch:s,dist:i}=this.cam,o=this.target,r=Math.cos(s),a=this.camera;a.position.set(o.x+Math.sin(e)*r*i,o.y+Math.sin(s)*i,o.z+Math.cos(e)*r*i);let n=(t.inst?.floor?t.inst.floor(a.position.x,a.position.z):0)+2.5;a.position.y<n&&(a.position.y=n),a.lookAt(o);let l=this.calm||!this.effects?0:t.world.shake;if(l>.001){let h=this.shakeT*17;a.position.x+=(V(h,1)-.5)*l*2,a.position.y+=(V(h,7)-.5)*l*1.6,a.rotateZ((V(h*.8,13)-.5)*l*.03)}a.updateMatrixWorld()}get duration(){return this.panes[0]?.scn.dur||1}advance(t){let e=this.duration;this.t+=t;for(let s of this.panes)s.world.shake=0,s.world.flash=0,s.inst.update(Math.min(this.t,e),t,this.t),s.world.step(t)}seek(t){let e=_(t,0,this.duration);if(!this.panes.length)return;this.seeking=!0,e<this.t-1e-6&&this.rebuild();for(let i of this.panes)this.place(i);let s=Math.max(1/20,this.duration/900);for(;this.t<e-1e-6;){let i=Math.min(s,e-this.t);this.advance(i);for(let o of this.panes)for(let r of o.world.hooks)r(i,this.t)}this.seeking=!1,this.advance(1e-4),this.dirty=!0}rects(){let t=this.panes.length,e=this.W,s=this.H;return t<2?[[0,0,e,s]]:s>=e?[[0,s/2,e,s/2],[0,0,e,s/2]]:[[0,0,e/2,s],[e/2,0,e/2,s]]}render(){let t=this.rects(),e=this.renderer;this.panes.forEach((s,i)=>{let[o,r,a,n]=t[i],l=s.world;this.camera.aspect=a/n,this.camera.fov=a/n<1?58:46,this.camera.updateProjectionMatrix(),l.sync(this.t),this.place(s),e.toneMappingExposure=l.exposure,this.panes.length>1?(e.setScissorTest(!0),e.setViewport(o,r,a,n),e.setScissor(o,r,a,n),e.render(l.scene,this.camera)):(e.setScissorTest(!1),e.setViewport(0,0,this.W,this.H),l.bloom.strength>0&&this.quality!=="low"?(this.composer||this.makeComposer(),this.renderPass.scene=l.scene,Object.assign(this.bloomPass,l.bloom),this.composer.render()):e.render(l.scene,this.camera))}),this.afterRender&&this.afterRender()}makeComposer(){let t=this.renderer.getDrawingBufferSize(new w),e=new R(t.x,t.y,{type:S,samples:4});this.composer=new j(this.renderer,e),this.renderPass=new Z(new st,this.camera),this.bloomPass=new U(new w(t.x/2,t.y/2),.6,.5,.9),this.composer.addPass(this.renderPass),this.composer.addPass(this.bloomPass),this.composer.addPass(new K),this.composer.setPixelRatio(this.ratio),this.composer.setSize(this.W,this.H)}adapt(t){let e=this.stats;if(e.frames++,e.ms+=t,e.frames<40)return;let s=e.ms/e.frames;e.fps=Math.round(1e3/s),e.frames=0,e.ms=0;let i=s>40?Math.max(.7,this.ratio-.25):s<19?Math.min(this.maxRatio,this.ratio+.25):this.ratio;i!==this.ratio&&(this.ratio=i,this.resize())}start(){if(this.running||this.lost)return;this.running=!0;let t=performance.now(),e=s=>{if(!this.running)return;this.raf=requestAnimationFrame(e);let i=Math.max(0,(s-t)/1e3),o=Math.min(.05,i);if(t=s,!!this.panes.length){if(!this.visible){G({},0);return}if(this.flight){let r=this.flight;r.k=Math.min(1,r.k+o/r.seconds);let a=r.k*r.k*(3-2*r.k);this.cam.yaw=r.from.yaw+((r.to.yaw??0)-r.from.yaw)*a,this.cam.pitch=r.from.pitch+((r.to.pitch??.28)-r.from.pitch)*a,this.cam.dist=r.from.dist+((r.to.dist??200)-r.from.dist)*a,this.target.lerpVectors(r.t0,r.t1,a),this.dirty=!0,r.k>=1&&(this.flight=null)}if(this.playing){let r=o*this.speed;this.shakeT+=r,this.advance(r);for(let a of this.panes)for(let n of a.world.hooks)n(r,this.t);G(this.panes[0].world.sound,this.t),this.render(),this.onFrame&&this.onFrame(Math.min(this.t,this.duration),this.duration),i>0&&i<.5&&this.adapt(i*1e3)}else if(G({},0),this.dirty){for(let r of this.panes)r.world.systems.forEach(a=>a instanceof D&&a.update(0,this.camera));this.render()}this.dirty=!1}};this.raf=requestAnimationFrame(e)}stop(){this.running=!1,cancelAnimationFrame(this.raf),nt()}memory(){let t=this.renderer.info.memory;return{geometries:t.geometries,textures:t.textures,programs:this.renderer.info.programs?.length||0}}dispose(){this.stop(),this.unload(),document.removeEventListener("visibilitychange",this.onVis),this.ro?.disconnect(),this.io?.disconnect(),this.composer?.dispose(),this.composer=null,this.renderer.dispose(),this.renderer.forceContextLoss(),this.canvas.remove()}};export{se as Stage3D,ft as World};
