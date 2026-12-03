// Orthographic material preview. GLES 2.0-compatible shaders support older Android WebViews.
(function (root) {
  "use strict";
  function create(canvas) {
    const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false});
    if (!gl) return null;
    const vert=`
      attribute vec3 position, normal, colour;
      attribute vec2 surface;
      uniform mat3 camera;
      uniform vec4 frame;
      varying vec3 vn, vc;
      varying vec2 vp;
      void main() {
        vec3 p=camera*position;
        gl_Position=vec4(p.xy*frame.xy+frame.zw,-p.z*.002,1.);
        vn=camera*normal; vc=colour; vp=surface;
      }`;
    const frag=`
      precision highp float;
      varying vec3 vn,vc;
      varying vec2 vp;
      const float pi=3.14159265;
      vec3 lamp(vec3 n, vec3 l, vec3 energy, vec3 base, float metal, float rough) {
        vec3 v=vec3(0.,0.,1.), h=normalize(l+v);
        float nl=max(.0,dot(n,l)), nv=max(.01,dot(n,v)), nh=max(.0,dot(n,h));
        float vh=max(.0,dot(v,h)), a=rough*rough, a2=a*a;
        float den=nh*nh*(a2-1.)+1.;
        float d=a2/(pi*den*den);
        float k=(rough+1.)*(rough+1.)*.125;
        float vis=(nl/(nl*(1.-k)+k))*(nv/(nv*(1.-k)+k));
        vec3 f0=mix(vec3(.04),base,metal);
        vec3 fres=f0+(1.-f0)*pow(1.-vh,5.);
        vec3 spec=d*vis*fres/max(.04,4.*nl*nv);
        return nl*energy*((1.-fres)*(1.-metal)*base/pi+spec);
      }
      void main() {
        vec3 n=normalize(vn), base=vc, refl=reflect(vec3(0.,0.,-1.),n);
        float metal=vp.x, r=clamp(vp.y,.18,1.);
        vec3 hemi=mix(vec3(.27,.24,.23),vec3(.64,.69,.78),n.y*.5+.5);
        vec3 result=hemi*base*(1.-metal);
        result+=lamp(n,normalize(vec3(-.7,.8,.95)),vec3(2.2,2.06,1.94),base,metal,r);
        result+=lamp(n,normalize(vec3(.8,.3,.6)),vec3(.69,.77,1.05),base,metal,r);
        result+=lamp(n,normalize(vec3(.4,.65,-.4)),vec3(1.4,1.2,1.05),base,metal,r);
        // An analytic studio reflection makes polished metal readable without external textures.
        float strip=pow(max(0.,dot(refl,normalize(vec3(-.64,.42,.65)))),mix(38.,3.,r));
        float softbox=pow(max(0.,dot(refl,normalize(vec3(.65,.78,-.1)))),mix(22.,3.,r));
        vec3 env=vec3(.20,.23,.27)+vec3(.32)*max(0.,refl.y)+vec3(1.25,1.10,.96)*strip+vec3(.86,.93,1.08)*softbox;
        result+=env*mix(vec3(.04),base,metal)*(1.-.45*r);
        result=result/(1.+.26*result);
        gl_FragColor=vec4(pow(max(result,vec3(0.)),vec3(1./2.2)),1.);
      }`;
    function compile(type,source) {
      const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
      const shader=compile(type,src);gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CW);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for (const [name,size,offset] of [["position",3,0],["normal",3,3],["colour",3,6],["surface",2,9]]) {
      const attribute=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,44,offset*4);
    }
    const cam=gl.getUniformLocation(program,"camera"), frame=gl.getUniformLocation(program,"frame");
    let count=0;
    return {
      upload(values) { gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW); count=values.length/11; },
      draw(yaw,pitch,scale,ox,oy,w,h) {
        const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
        gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix3fv(cam,false,[s,-b*c,a*c,-c,-b*s,a*s,0,a,b]);
        gl.uniform4f(frame,2*scale/w,2*scale/h,2*ox/w-1,1-2*oy/h);
        gl.drawArrays(gl.TRIANGLES,0,count);
      }
    };
  }
  root.ModelLighting={create};
})(globalThis);
