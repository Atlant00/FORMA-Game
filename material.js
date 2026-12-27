import { ShaderMaterial, Vector3, FrontSide } from 'three'
export function crystal(index, tint, accent) {
  return new ShaderMaterial({
    side:FrontSide,
    uniforms:{tint:{value:new Vector3(...tint)},accent:{value:new Vector3(...accent)}},
    defines:{LAMELLA:index===0?1:0, BALL:index===-1?1:0},
    vertexShader:`
    attribute vec3 layer;
    varying vec3 vNormal, vView, vLayer;
    void main() {
      vec4 view=modelViewMatrix*vec4(position,1.);
      vView=-view.xyz;
      vNormal=normalMatrix*normal;
      vLayer=layer;
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader:`
    varying vec3 vNormal, vView, vLayer;
    uniform vec3 tint,accent;
    float band(float a,float b,float blur,float x){
      return smoothstep(a-blur,a+blur,x)*(1.-smoothstep(b-blur,b+blur,x));
    }
    vec3 studio(vec3 r) {
      float y=r.y+.22*r.x-.08*r.z;
      float x=r.x-.24*r.y;
      vec3 white=vec3(.94,.98,1.);
      vec3 sky=mix(tint,white,smoothstep(.04,.95,y)*.86);
      vec3 c=sky*(.08+.91*smoothstep(-.05,.56,y));
      c+=tint*.38*band(-.85,-.28,.25,y);
      c+=accent*.52*band(-.8,-.52,.17,y);
      c+=white*band(-.83,-.79,.019,y)*(.26+.5*r.z);
      c+=white*band(.56,.81,.065,y)*(.56-.54*r.z);
      c+=white*band(.31,.33,.017,y)*(.45+.44*r.z);
      c*=1.-.84*band(-.55,-.075,.055,x)*smoothstep(.2,.48,y);
      c+=white*band(-.89,-.77,.035,x)*band(-.45,.62,.13,y)*1.58;
      c+=white*band(.51,.68,.06,x)*band(-.55,.88,.12,y)*smoothstep(-.3,.24,-r.z)*1.2;
      c+=accent*band(.83,.95,.05,x)*1.18;
      c+=white*band(.94,.965,.02,x);
      c+=white*band(-.13,-.11,.009,y)*smoothstep(.08,.38,x);
      c+=white*2.7*pow(max(0.,dot(r,normalize(vec3(-.44,.65,.6)))),55.);
      return max(c,0.);
    }
    void main(){
      vec3 n=normalize(vNormal);
      vec3 eye=normalize(vView);
      if(dot(n,eye)<0.)n=-n;
      float nv=max(0.,dot(n,eye));
      float fres=pow(1.-nv,3.);
      vec3 r=reflect(-eye,n);
      vec3 c=studio(r);
      vec3 ice=vec3(.82,.93,1.);
      #if LAMELLA == 1
        float depth=1.-vLayer.x;
        float edge=1.-smoothstep(.005,.04,depth);
        float side=smoothstep(.55,1.,abs(vLayer.y));
        vec3 refr=studio(normalize(r+vec3(-.12,.36,.25)));
        vec3 trans=mix(tint,accent,.65+.3*sin(vLayer.z*25.13))*(.5+.45*n.y);
        vec3 outer=c*.81+refr*.19+trans*.12;
        vec3 inner=(trans*.48+c*.26+accent*.23)*(.33+.67*exp(-depth*5.));
        inner+=ice*pow(abs(sin(depth*33.)),22.)*.28*exp(-depth*5.);
        inner+=refr*.46*exp(-depth*14.);
        c=mix(outer,inner,side);
        c+=ice*(.014+fres*.24)*edge;
        c+=ice*.23*band(.36,.5,.09,abs(vLayer.y));
      #else
        c=c*.83+studio(normalize(r+vec3(.19,.28,.18)))*.13+tint*.07;
        c+=accent*pow(1.-nv,1.8)*.46;
      #endif
      c+=ice*(.4*fres+.015);
      #if LAMELLA == 1
        c*=vec3(.69,.78,.9)*(.78+.18*n.y+.09*cos(vLayer.z*19.));
        c*=1.-.86*side*smoothstep(.011,.09,depth);
        c+=ice*pow(max(0.,1.-abs(abs(vLayer.y)-.54)*6.),3.)*.52;
      #else
        c*=.81;
      #endif
      c=mix(c,vec3(1.)-exp(-c*1.48),.43);
      c=pow(max(c,0.),vec3(1.16));
      c+=vec3(.97,.99,1.)*pow(max(0.,dot(r,normalize(vec3(.39,.84,.38)))),150.)*1.25;
      gl_FragColor=vec4(c,1.);
    }`
  })
}
