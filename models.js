// Faceted, jointed character models for the Perilous Ruins study.
// Each vertex is in model space: +x forward, +y weapon side, +z up.
// All meshes, colours and poses are defined here. No model or image files are loaded.
(function (root) {
  "use strict";

  const tau = 2 * Math.PI;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const mul = (a, n) => a.map(v => v * n);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const colours = {
    iron:0x53616a, steel:0x9caaad, edge:0xe3ded0, gold:0xc7985d,
    charcoal:0x383841, leather:0x614539, red:0x923d38, crimson:0xb65046,
    skin:0xe6b59b, hair:0x744a34, darkHair:0x4b322e, wood:0x9c704b,
    fur:0x9e4a34, mane:0x733729, tips:0xc66943, muzzle:0xb17958,
    fang:0xf2dfb4, eye:0xffbe55, black:0x28272b
  };

  // An indexed triangle mesh lives on each rigid joint. Adjacent rings can
  // taper or change centre, allowing a boot, chest or muzzle to have its own silhouette.
  function joint(name, pivot) {
    const model = {name, pivot, vertices:[], faces:[]};
    model.vertex = p => model.vertices.push(sub(p, pivot)) - 1;
    model.face = (a, b, c, colour) => {
      const points = model.vertices;
      const normal = unit(cross(sub(points[b],points[a]),sub(points[c],points[a])));
      if (normal[0] || normal[1] || normal[2]) model.faces.push({a,b,c,colour,normal});
    };
    return model;
  }

  function rings(mesh, sections, colour, caps=true) {
    const indexes = sections.map(r => r.map(v => mesh.vertex(v)));
    for (let j = 0; j < indexes.length - 1; j++) {
      const lower = indexes[j], upper = indexes[j+1];
      for (let k = 0; k < lower.length; k++) {
        const n = (k + 1) % lower.length;
        mesh.face(lower[k], lower[n], upper[n], colour);
        mesh.face(lower[k], upper[n], upper[k], colour);
      }
    }
    if (!caps) return;
    const lower = indexes[0], upper = indexes[indexes.length-1];
    for (let k = 1; k < lower.length-1; k++) {
      mesh.face(lower[0],lower[k+1],lower[k],colour);
      mesh.face(upper[0],upper[k],upper[k+1],colour);
    }
  }

  function loft(mesh, sections, colour, sides = 8) {
    rings(mesh, sections.map(([z,x,y,rx,ry]) => Array.from({length:sides}, (_,i) => {
      const a = tau*(i+.5)/sides;
      return [x+rx*Math.cos(a), y+ry*Math.sin(a), z];
    })), colour);
  }

  function rod(mesh, a, b, r1, r2, colour, sides = 6) {
    const axis = unit(sub(b,a)), u = unit(cross(Math.abs(axis[2])>.9 ? [0,1,0] : [0,0,1],axis)), v = cross(axis,u);
    rings(mesh, [[a,r1],[b,r2]].map(([p,r]) => Array.from({length:sides}, (_,i) => {
      const theta = i*tau/sides;
      return add(p, add(mul(u,r*Math.cos(theta)),mul(v,r*Math.sin(theta))));
    })), colour);
  }

  // A pointed volume between a polygonal base and its tip (ear, fur tuft or fang).
  function spike(mesh, from, to, radius, colour) { rod(mesh,from,to,radius,.12,colour,4); }

  // A convex relief panel. Its requested outward direction controls winding for
  // both the painter and glTF clients that discard back faces.
  function panel(mesh, vertices, normal, colour) {
    const n = cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0]));
    const same = n[0]*normal[0]+n[1]*normal[1]+n[2]*normal[2]>=0;
    const ids = (same ? vertices : [...vertices].reverse()).map(p=>mesh.vertex(p));
    for (let i=1;i<ids.length-1;i++) mesh.face(ids[0],ids[i],ids[i+1],colour);
  }

  function shield(mesh) {
    const center=[9,-11,28], front=unit([.84,-.54,.06]), side=unit([.54,.84,0]), up=cross(front,side);
    const point=(depth,y,z)=>add(center,add(mul(front,depth),add(mul(side,y),mul(up,z))));
    const outline=[[0,-13.4],[6.7,-6.7],[9.3,2.2],[9.1,9.1],[7.4,11.2],[-7.4,11.2],[-9.1,9.1],[-9.3,2.2],[-6.7,-6.7]];
    const rim=(depth,r)=>outline.map(([y,z])=>point(depth,r*y,r*z));
    rings(mesh,[rim(-1.3,.88),rim(-1.15,1),rim(1.25,1),rim(1.65,.96),rim(1.65,.88)],colours.steel,false);
    const woodOutline=outline.map(([y,z])=>[y*.89,z*.89]);
    // Clip boards individually to the pointed shield profile. Individual end
    // grain, small gaps and a separate rear surface stay visible in a turntable.
    function clip(poly, x, keepRight) {
      const out=[];
      for (let i=0;i<poly.length;i++) {
        const a=poly[i], b=poly[(i+1)%poly.length];
        const insideA=keepRight?a[0]>=x:a[0]<=x, insideB=keepRight?b[0]>=x:b[0]<=x;
        if (insideA) out.push(a);
        if (insideA!==insideB) out.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]);
      }
      return out;
    }
    const planks=[0x755036,0x976844,0x855a3a,0xa37750,0x815738,0x956642,0x785237];
    for (let i=0;i<planks.length;i++) {
      const y=-8.6+i*2.46;
      const board=clip(clip(woodOutline,y,true),y+2.39,false);
      const depth=1.25+.15*Math.cos(i*.9);
      const surface=d=>board.map(([v,z])=>point(d,v,z));
      rings(mesh,[surface(-.96),surface(depth)],planks[i]);
    }
    for (const [y,z] of [[0,-11.8],[-6.3,-6],[6.3,-6],[-8.5,3],[8.5,3],[-6.8,10.45],[6.8,10.45],[0,10.45]]) {
      rod(mesh,point(1.62,y,z),point(1.95,y,z),.47,.24,colours.edge,6);
    }
    for (const z of [-3.5,5.1]) {
      const width=z<0?5.8:7;
      rod(mesh,point(-1.45,-width,z),point(-1.45,width,z),.68,.68,colours.leather,4);
    }
    rod(mesh,point(-1,0,-3.6),point(-3.7,0,-2.7),.78,.78,colours.iron);
    rod(mesh,point(-3.7,0,-2.7),point(-3.7,0,3.9),.9,.9,colours.leather);
    rod(mesh,point(-3.7,0,3.9),point(-1,0,5.1),.78,.78,colours.iron);
  }

  function sword(mesh) {
    const side=10.45, origin=[11.5,side,29.95];
    const forward=unit([1,0,.31]), up=unit([-.31,0,1]);
    const point=(length,across,height)=>add(origin,add(mul(forward,length),add([0,across,0],mul(up,height))));
    const cyl=(a,b,r1,r2,colour,sides=8)=>rod(mesh,point(a,0,0),point(b,0,0),r1,r2,colour,sides);
    cyl(-9,-7.7,1.48,1.5,colours.gold);
    cyl(-7.8,-.4,.9,.94,0x624033);
    for (let i=0;i<5;i++) cyl(-7.5+i*1.35,-7.18+i*1.35,1.01,1.01,0x9e7354);
    cyl(-10.1,-9.3,.68,1.66,colours.iron);
    cyl(-9.3,-8.5,1.66,1.54,colours.steel);
    // Two turned quillons terminating in small down-swept finials.
    for (const k of [-1,1]) {
      const a=point(.15,0,0), b=point(.15,k*2.6,.15), tip=point(-.62,k*4.1,.38);
      rod(mesh,a,b,1.04,.79,colours.gold);rod(mesh,b,tip,.79,.49,colours.steel);
    }
    // An octagonal cross-section describes the two edges, fuller lips and
    // a shallow channel in the middle. Put colour on the facets, never on decals.
    const shape=[[1,0],[.61,.72],[.21,1],[0,.61],[-.21,1],[-.61,.72],[-1,0],[-.55,-.68],[0,-.94],[.55,-.68]];
    const rows=[[.35,1.66,.68],[2.7,2.08,.68],[5.6,1.8,.57],[22.8,1.34,.5],[26.1,.95,.38],[29,.06,.06]];
    const sections=rows.map(([l,w,h])=>shape.map(([y,z])=>mesh.vertex(point(l,w*y,h*z))));
    const finish=[0xdde1db,0xb6c2c6,0x788b97,0x8497a0,0xb8c5c9,0xe0e4df,0xb7c5c8,0x8999a1,0xb3bfc3,0xdce1de];
    for (let j=1;j<sections.length;j++) for (let k=0;k<shape.length;k++) {
      const next=(k+1)%shape.length, a=sections[j-1], b=sections[j];
      mesh.face(a[k],a[next],b[next],finish[k]);mesh.face(a[k],b[next],b[k],finish[k]);
    }
    cyl(-.45,.6,1.25,1.26,colours.gold);
  }

  function fionaHead(mesh) {
    const skin=0xe7b79e, lip=0xad716a;
    loft(mesh,[[41.4,0,0,2.3,2.25],[44.8,.15,0,2.3,2.1]],skin,10);
    const sections=[[44.1,1.3,0,1.7,1.4],[44.9,1.5,0,2.5,2.05],[46.4,.9,0,3.6,3.1],[48.6,.54,0,4.1,3.9],
      [50.6,.55,0,4.02,4.1],[52.6,.12,0,3.92,3.57],[53.6,-.44,0,2.14,2.12]];
    loft(mesh,sections,skin,16);
    function faceX(y,z) {
      const upper=sections.findIndex(row=>row[0]>=z);
      const a=sections[Math.max(0,upper-1)], b=sections[Math.max(0,upper)];
      const f=(z-a[0])/((b[0]-a[0])||1), mix=(u,v)=>u+(v-u)*f;
      return mix(a[1],b[1])+mix(a[3],b[3])*Math.sqrt(Math.max(.06,1-(y/mix(a[4],b[4]))**2));
    }
    function facial(points,depth,colour) {
      panel(mesh,points.map(([y,z])=>[faceX(y,z)+depth,y,z]),[1,0,0],colour);
    }
    for (const k of [-1,1]) {
      const mirror=pairs=>pairs.map(([y,z])=>[k*y,z]);
      facial(mirror([[.53,50.05],[1.3,50.45],[2.12,50.48],[2.82,50.17],[1.77,49.8]]),.17,0xf3e6d1);
      facial(mirror([[1.24,50.32],[1.87,50.42],[1.98,50.1],[1.79,49.85],[1.42,49.85],[1.26,50.04]]),.27,0x575241);
      facial(mirror([[.5,50.02],[1.2,50.55],[2.22,50.61],[2.93,50.33],[2.8,50.12],[2.08,50.39],[1.31,50.37]]),.31,0x533c37);
      facial(mirror([[.63,51.05],[1.48,51.52],[2.44,51.57],[2.86,51.35],[2.38,51.33],[1.5,51.27],[.75,50.95]]),.27,0x664636);
      loft(mesh,[[47.7,-.36,k*3.88,.47,.35],[49,-.45,k*4.05,.7,.44],[50,-.5,k*4.02,.65,.4]],skin,6);
    }
    const bridge=[faceX(0,50.5)+.12,0,50.5], tip=[faceX(0,48.7)+.83,0,48.7];
    const wing=k=>[faceX(.53,48.3)+.08,k*.53,48.3];
    panel(mesh,[bridge,wing(-1),tip],[1,-.5,0],0xe9bca3);
    panel(mesh,[bridge,tip,wing(1)],[1,.5,0],0xd9a48c);
    panel(mesh,[tip,wing(-1),wing(1)],[1,0,-.25],0xc38c79);
    facial([[-1.02,47.02],[-.33,47.25],[0,47.13],[.34,47.24],[1.02,47.02],[.3,46.93],[-.5,46.96]],.18,lip);
    facial([[-.88,46.96],[.78,46.96],[.45,46.75],[-.27,46.72]],.19,0xcb8980);

    // An open hairline follows the scalp instead of clipping the eyes. The
    // low hairline at the back merges into a tied, tapered tail.
    const locks=16, rgb=[0x69422f,0x794b32,0x80553b,0x6a422f,0x805237];
    const rows=[[0,1],[.45,1.07],[.78,.75],[1,.26]];
    const strands=rows.map(([h,r])=>Array.from({length:locks},(_,i)=>{
      const a=tau*i/locks, front=Math.cos(a), low=49.7+3.15*front+.48*Math.sin(a*2);
      return mesh.vertex([-.6+(4.95*r)*Math.cos(a),4.5*r*Math.sin(a), low+(56.1-low)*h]);
    }));
    for (let r=1;r<strands.length;r++) for (let i=0;i<locks;i++) {
      const j=(i+1)%locks,a=strands[r-1],b=strands[r];
      mesh.face(a[i],a[j],b[j],rgb[i%rgb.length]);mesh.face(a[i],b[j],b[i],rgb[i%rgb.length]);
    }
    const crown=mesh.vertex([-.8,0,56.4]), upper=strands[strands.length-1];
    for (let i=0;i<locks;i++) mesh.face(upper[i],upper[(i+1)%locks],crown,rgb[i%rgb.length]);
    for (const k of [-1,1]) {
      spike(mesh,[1.1,k*4.0,51.6],[1.95,k*3.95,47.2],1.03,0x79503a);
      spike(mesh,[-1.1,k*4.0,51],[-1.7,k*3.7,45.1],1.21,0x694332);
      spike(mesh,[3.31,k*2.0,53.25],[3.68,k*2.74,50.93],.86,0x865a40);
    }
    rod(mesh,[-4.3,0,51.3],[-6.05,.05,50.3],2.05,1.67,0x65432e);
    rod(mesh,[-5.6,.05,50.54],[-6.09,.05,50.1],1.76,1.74,0xb69469,8);
    rod(mesh,[-6.03,.05,50.14],[-7.2,.37,46.8],1.75,2.0,0x724936);
    spike(mesh,[-7.2,.37,46.8],[-6.05,1.1,42],1.98,0x754c34);
  }

  function tunic(mesh) {
    const c=colours;
    loft(mesh,[[16.2,-.8,0,5.9,8.0],[22,-.6,0,5.7,7.65],[27,0,0,4.8,6.6],[32.2,0,0,4.55,6.0],[37.8,.4,0,5.4,7.0],[41.2,.2,0,4.75,7.35],[42.3,0,0,3.75,5.9]],0x576f7b,12);
    const sides=12;
    const at=(a,x,r,w,z)=>[x+r*Math.cos(a),w*Math.sin(a),z];
    for (let i=0;i<sides;i++) {
      const a=(i-.5)*tau/sides+.025,b=(i+.5)*tau/sides-.025,m=(a+b)/2;
      const end=16.2+(i%2)*1.0;
      const vertices=[at(a,0,5.2,7.05,26.8),at(b,0,5.2,7.05,26.8),at(b,-.8,6.4,8.5,end+1),at(m,-.8,6.5,8.65,end-.25),at(a,-.8,6.4,8.5,end+.8)];
      panel(mesh,vertices,[Math.cos(m),Math.sin(m),0],i%2?0x607987:0x506875);
    }
    loft(mesh,[[26.8,0,0,5.23,7.13],[27.2,0,0,5.5,7.28],[29.3,0,0,5.4,7.14],[29.7,0,0,5.12,7.03]],0x625042,12);
    const buckle=(x,y,z,w,h)=>{
      const corners=[[x,y-w,z-h],[x,y+w,z-h],[x,y+w,z+h],[x,y-w,z+h]];
      for (let i=0;i<4;i++) rod(mesh,corners[i],corners[(i+1)%4],.22,.22,0xd2b283,4);
    };
    buckle(5.52,-.2,28.1,1.55,.88);
    for (const k of [-1,1]) {
      rod(mesh,[4.18,k*3.7,29.35],[4.22,k*3.8,26.9],.32,.32,c.leather,4);
      rod(mesh,[2.6,k*2.8,42.3],[5.7,k*.15,37.3],.52,.45,0x394c56,4);
    }
    // The leather cross-body harness joins a real buckle and a rear continuation.
    const harness=[[1.2,-6.3,41.95],[4.6,-4.3,40.4],[5.84,-1.9,38.35],[5.85,.4,36.25],[4.93,3.5,33.3],[2.5,5.7,30.3]];
    for (let i=1;i<harness.length;i++) rod(mesh,harness[i-1],harness[i],.81,.81,0x71523c,4);
    buckle(5.85,-.55,37.3,.8,.59);
    rod(mesh,[-1.7,-6.3,41.3],[-4.65,-2.9,37.5],.82,.82,0x70503d,4);
    rod(mesh,[-4.65,-2.9,37.5],[-4.74,2.2,34.0],.82,.82,0x70503d,4);
    loft(mesh,[[41.4,0,0,3.35,3.5],[42.9,0,0,3.0,3.18],[43.5,0,0,2.72,2.95]],0x394c59,10);
    loft(mesh,[[23.0,-.5,6.25,1.65,1.45],[24.2,-.5,6.67,2.2,1.65],[27.9,-.55,6.35,2.06,1.4]],0x6c4f3b,6);
  }

  function fiona() {
    const c=colours, body=joint("body",[0,0,0]), head=joint("head",[0,0,42]);
    const cloth=joint("crimsonTunic",body.pivot);cloth.poseName="body";
    // Undershirt and trousers fill the armholes, neckline and gaps between panels.
    loft(body,[[19,0,0,4.6,6.1],[29,0,0,4.5,6],[37.8,.1,0,4.7,6.8],[41.2,0,0,3.7,6]],0x36434d,10);
    tunic(cloth);fionaHead(head);
    const parts=[body,cloth,head];
    for (const side of [-1,1]) {
      const y=side*4.4, foot=joint(side<0?"legL":"legR",[0,y,23]);
      loft(foot,[[0,1,y,5.2,3.15],[1.2,1,y,5.65,3.25],[2.9,.9,y,5.45,3.15],[5,-.9,y,3.1,2.65],[12.5,-.4,y,3.03,2.8],[15.4,.15,y,3.2,3],[23.5,-.4,y,3.52,3.6]],c.charcoal);
      loft(foot,[[2.1,1.2,y,5.45,3.18],[3.5,1.3,y,5.08,2.95],[5,.9,y,3.7,2.7]],0x655347);
      loft(foot,[[4.7,-.65,y,3.15,2.85],[10,-.35,y,3.3,3],[13.45,.1,y,3.55,3.17],[14.3,.25,y,3.15,2.9]],0x596773);
      for (const z of [6.05,11.3]) loft(foot,[[z,-.45,y,3.43,3.09],[z+.76,-.45,y,3.47,3.12]],0x72543c);
      const ay=side*7.1, arm=joint(side<0?"shield":"weapon",[0,ay,40]);
      rod(arm,[0,ay,40],[.7,side*9.4,33],3.2,2.7,0x536373);
      rod(arm,[.7,side*9.4,33],[5.5,side*10.4,28.8],2.8,1.85,0x765742);
      rod(arm,[1.2,side*9.5,32.65],[1.85,side*9.6,32.2],2.91,2.83,0x51473e);
      rod(arm,[4.56,side*10.2,29.6],[5.15,side*10.4,29],2.13,2.05,0x977653);
      rod(arm,[5.3,side*10.4,29.1],[7.7,side*10.35,27.5],1.95,1.52,0x57463b);
      rod(arm,[5.9,side*9.05,29.2],[7.7,side*9.0,28.8],.64,.49,0x795c46,5);
      if (side<0) {
        for (const [z,rad] of [[36.7,3.6],[38.1,4.05],[39.55,4.5]]) {
          loft(arm,[[z,-.15,ay,rad,rad*.97],[z+1.2,-.1,ay,rad*.96,rad*.92]],0x91a1a8);
        }
        loft(arm,[[40.35,-.2,ay,4.65,4.57],[42.1,-.3,ay,4.5,4.3],[43.85,-.2,ay,2.5,2.5]],0xaab7b8,10);
        rod(arm,[3.1,ay-2.3,42.0],[3.4,ay-2.55,42.34],.53,.36,c.gold);
      }
      const gear=joint(side<0?"woodenShield":"crimsonBlade",arm.pivot);
      gear.poseName=arm.name;
      if (side<0) shield(gear);else sword(gear);
      parts.push(foot,arm,gear);
    }
    return parts;
  }

  function referenceOutfit() {
    const cloth=joint("referenceOutfit",[0,0,0]);
    cloth.poseName="body";
    const satin=0xf2eee9, pearl=0xe1e4e2, silver=0xc8d1d4, braid=0x31343e;
    const steel=[0x50647b,0x65798f,0x5b7087,0x76899b,0x586a81];
    const count=40;
    const circle=Array.from({length:count},(_,i)=>tau*i/count);

    // Fitted sleeveless bodice underneath a corset that opens across the chest.
    // Radii follow the reference rig from the hips to the scarf.
    const bodyProfile=[
      [32.2,-.28,5.25,7.15],[34,-.24,5.38,7.25],[37.5,-.15,4.78,6.48],
      [40.5,-.02,3.87,5.53],[42.7,0,3.98,5.70],[45,.15,4.39,6.33],
      [47.6,.24,5.15,7.12],[49.3,.19,5.01,7.12],[50.6,.10,4.55,6.68],
      [52.15,-.02,3.30,5.74],[53.3,-.13,2.60,3.96],[54.3,-.18,2.24,2.82]
    ];
    function sectionAt(z){
      const i=bodyProfile.findIndex(p=>p[0]>=z);
      if(i===0) return bodyProfile[0].slice(1);
      if(i===-1) return bodyProfile[bodyProfile.length-1].slice(1);
      const a=bodyProfile[i-1], b=bodyProfile[i], t=(z-a[0])/(b[0]-a[0]);
      return a.slice(1).map((v,j)=>v+t*(b[j+1]-v));
    }
    function onBody(angle,z,offset=0){
      const [center,depth,width]=sectionAt(z);
      return [center+(depth+offset)*Math.cos(angle),(width+offset)*Math.sin(angle),z];
    }
    function relief(points, width, colour) {
      for(let j=1;j<points.length;j++) rod(cloth,points[j-1],points[j],width,width,colour,5);
    }
    // The skirt has separately folded outer gores, an inner lining and a pale, narrow sewn hem.
    const hemAngle=a=>29.15+.55*Math.sin(a*3+.45)+.34*Math.cos(a);
    function skirtRow(a,t,lining=false){
      const pleat=(1+Math.cos(10*a+.42*t))*.5;
      const fullness=t*t*(lining?.38:1.0);
      const r=4.77+2.64*t+pleat*.96*fullness-(lining?.47:0);
      const w=6.50+2.82*t+pleat*1.18*fullness-(lining?.54:0);
      return [-.28+r*Math.cos(a),w*Math.sin(a),37.5+(hemAngle(a)-37.5)*t+(lining?.65*t:0)+pleat*.18*t];
    }
    const lace=[0xe7e8e5,0xf4f0eb,0xf9f5ef,0xe0e3e2];
    const drape=(i,t,lining)=>skirtRow(circle[i],t,lining);
    const hemNormal=a=>[Math.cos(a),Math.sin(a),-.16];
    rings(cloth,[circle.map(a=>skirtRow(a,1,true)),circle.map(a=>skirtRow(a,.1,true))],0xd7d9d8);
    for(let i=0;i<count;i++){
      const n=(i+1)%count, out=hemNormal(circle[i]+Math.PI/count);
      for(const [top,bottom] of [[0,.35],[.35,.68],[.68,.88],[.88,.96],[.96,1]]){
        panel(cloth,[drape(i,top),drape(n,top),drape(n,bottom),drape(i,bottom)],out,
          bottom===1?0xd7d9df:bottom>.90?[0xe1e2e5,0xe6e5e5,0xdddfe3,0xd9dce1][i%4]:lace[i%4]);
      }
    }

    // From the side the plates sit over the hips. At the center front the hem makes a sharp V.
    // Its upper edge rises over each side of the bust, leaving the pale insert visible under the lacing.
    const frontAngle=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
    const lower=a=>36.75-3.05*Math.max(0,1-frontAngle(a)/1.03);
    const upper=a=>{
      const d=frontAngle(a);
      if(d<.6) return 43.3+6.25*d/.6;
      if(d<1.45) return 49.55-1.15*(d-.6)/.85;
      return 48.40-3.55*(d-1.45)/(Math.PI-1.45);
    };
    // One continuous sheet across the breast and waist permits smooth normals
    // without smoothing the separate stitching, eyelets or silver binding.
    const plateAt=(a,t)=>onBody(a,lower(a)+(upper(a)-lower(a))*t,.31);
    const blouseAt=(a,t)=>onBody(a,upper(a)+(54.3-upper(a))*t,.13);
    for (const [surface, steps, colour] of [[plateAt, 18, steel[0]], [blouseAt, 10, satin]]) {
      const layers=Array.from({length:steps+1},(_,i)=>circle.map(a=>surface(a,i/steps)));
      rings(cloth,layers,colour,false);
    }
    for(let i=0;i<count;i++){
      const a=circle[i], b=tau*(i+1)/count, normal=hemNormal((a+b)/2);
      // Narrow folded silver binding follows the upper and lower points of the stays.
      for(const [edge,inset] of [[lower,.32],[upper,-.29]]){
        const strip=(q,z)=>onBody(q,edge(q)+z,.36);
        panel(cloth,[strip(a,0),strip(b,0),strip(b,inset),strip(a,inset)],normal,silver);
      }
    }

    // Black cord crossing the white V. Use separate eyelets and cord on the modeled surface.
    const cordRows=[[-.055,43.9],[-.195,45.35],[-.355,46.90],[-.500,48.35]];
    const eye=(side,j,off)=>onBody(side*Math.abs(cordRows[j][0]),cordRows[j][1],off);
    for(const k of [-1,1]){
      for(let j=0;j<cordRows.length;j++){
        const anchor=eye(k,j,.41), face=unit([Math.cos(cordRows[j][0]),k*Math.abs(Math.sin(cordRows[j][0])),.25]);
        rod(cloth,sub(anchor,mul(face,.02)),add(anchor,mul(face,.17)),.30,.25,0xcad1d1,8);
        if(j===0) continue;
        const prev=eye(-k,j-1,.55), next=eye(k,j,.55);
        const knot=onBody(0,(prev[2]+next[2])*.5,.42+(k>0?.11:0));
        relief([prev,knot,next],.125,braid);
      }
    }
    // Raised mirrored scrolls are inset into the fitted blue panels.
    for(const s of [-1,1]){
      function stitch(points,width,colour){
        relief(points.map(([a,z])=>onBody(s*a,z,.42)),width,colour);
      }
      stitch([[.055,34.90],[.25,36.35],[.56,37.16],[.80,38.35],[.80,39.24],[.60,39.63],[.48,39.14],[.56,38.61]],.115,0xe0e1da);
      stitch([[.24,36.5],[.34,38.36],[.24,39.36],[.33,40.82],[.51,41.74],[.57,42.84]],.10,silver);
      stitch([[.56,37.18],[.95,37.92],[1.10,39.28],[1.05,41.59],[.93,43.04],[.96,44.72],[1.05,45.42]],.095,0xa9bbc7);
      stitch([[.65,48.82],[.78,48.07],[.85,46.66],[.73,45.69],[.58,45.52],[.53,46.06]],.115,silver);
      // Underbust seam and paired volutes seen above the long central motif.
      stitch([[.025,43.52],[.19,44.0],[.36,44.15],[.53,43.82],[.79,43.76],[1.05,44.14],[1.35,44.94]],.131,0xd3d5d6);
      stitch([[.03,43.40],[.10,42.9],[.17,42.3],[.29,42.15],[.35,42.47],[.32,42.81],[.23,42.85]],.12,0xd8dbdb);
      stitch([[.045,43.43],[.08,42.1],[.06,41.2],[.19,40.68],[.27,40.84]],.10,silver);
      // White floral appliqué scallops overlap the pale and blue fields above the breast.
      for (const a of [.51,.70,.89,1.08]) {
        const q=(v,d)=>onBody(s*v,upper(v)+d,.46);
        panel(cloth,[q(a-.10,-.06),q(a-.055,-.48),q(a+.022,-.73),q(a+.09,-.39),q(a+.10,-.035)],normalFor(s*a),pearl);
        panel(cloth,[q(a+.075,-.20),q(a+.125,-.43),q(a+.16,-.68),q(a+.07,-.53)],normalFor(s*a),satin);
      }
    }

    function normalFor(a){return [Math.cos(a),Math.sin(a),0];}

    // Ivory cowl. Continuous irregular rings produce actual folds, including the inner neck opening.
    const cowlBands=[
      [51.6,3.86,5.61,.68,pearl],[52.15,4.55,6.22,.71,0xe7e7e2],
      [52.58,4.74,6.19,.69,0xf3f1e9],[53.02,4.05,5.58,.55,0xdcdedc],
      [53.34,4.28,5.76,.48,0xe8e9e3],[53.88,4.46,5.61,.45,0xf6f3eb],
      [54.28,3.58,4.82,.34,0xd7dcd9],[54.68,3.72,4.85,.28,0xe4e7e3],
      [55.28,3.66,4.61,.25,0xf3f1eb],[55.74,3.24,4.0,.18,0xf7f3ed],[55.63,2.30,2.79,.09,pearl]
    ];
    function cowlRow([z,r,w,drape]){
      return circle.map(a=>[-.12+r*Math.cos(a),w*Math.sin(a),
        z+drape*(.65*Math.sin(a+.7)+.66*Math.sin(2*a-.6)-1.13*Math.max(0,Math.cos(a)))]);
    }
    for(let j=1;j<cowlBands.length;j++){
      rings(cloth,[cowlRow(cowlBands[j-1]),cowlRow(cowlBands[j])],cowlBands[j][4],false);
    }
    return cloth;
  }

  function chieftain() {
    const c=colours, body=joint("body",[0,0,0]);
    const coat=0xa44037, shadowFur=0x752d28, maneRed=0xac372d, tips=0xd05440;
    const plate=0x657076, wornEdge=0x9d9d90, band=0x403634, strapEdge=0x705746;
    // A compressed wedge of fur with a raised central ridge and tapering tip.
    function lock(mesh, root, end, width, colour) {
      const axis=unit(sub(end,root));
      const lateral=unit(cross(Math.abs(axis[2])>.9?[1,0,0]:[0,0,1],axis));
      const normal=cross(axis,lateral);
      const ring=(p,r,d)=>[
        add(p,mul(lateral,r)),add(p,mul(normal,d)),
        add(p,mul(lateral,-r)),add(p,mul(normal,-d))
      ];
      const mid=add(root,mul(sub(end,root),.36));
      rings(mesh,[ring(root,width*.76,width*.40),ring(mid,width,width*.49),ring(end,.10,.07)],colour);
    }
    loft(body,[[24,-3,0,8,10],[34,-4,0,10,12],[43,-3.5,0,11,14],[53,0,0,14.8,18.5],[61,-1,0,14.5,20],[67,-1,0,11,16],[71,-2,0,6.5,10]],coat,12);
    for (const side of [-1,1]) {
      loft(body,[[48,8,side*6,4.3,5.4],[54,9.5,side*7.2,5.7,7.7],[59,8.6,side*8.1,5.3,7.0],[62,6,side*9.4,3.6,4.0]],coat);
    }
    loft(body,[[27,-4,0,10,12],[35,-4,0,11.2,13.5],[38,-4,0,10.7,13.6]],shadowFur);
    loft(body,[[34.3,-4,0,11.3,13.6],[35,-4,0,11.7,14],[37.6,-4,0,11.3,14],[38,-4,0,11.0,13.7]],band,12);
    // Forged rectangular belt buckle and tongue.
    const buckle=[[7.6,-2.8,34.4],[7.9,2.8,34.4],[7.9,2.8,37.8],[7.6,-2.8,37.8]];
    for (let i=0;i<4;i++) rod(body,buckle[i],buckle[(i+1)%4],.45,.45,wornEdge,5);
    rod(body,[8,0,34.8],[8.1,0,37.2],.29,.22,c.steel,5);
    // The hanging leather tabard and diagonal auburn harness break up the red fur.
    rings(body,[
      [[6,-4.3,19],[8.6,-4.3,19],[8.6,4.3,19],[6,4.3,19]],
      [[6,-7.4,35.2],[8.9,-7.4,35.2],[8.9,7.4,35.2],[6,7.4,35.2]]
    ],c.leather);
    const strap=[[3,-17.5,61.5],[11.8,-13.8,58.4],[15.3,-7.6,54.9],[13.7,-1.9,52.3],[13.2,4.2,49.1],[9.3,9.8,45.5],[2.8,12.3,42]];
    const beltRing=([x,y,z])=>[[x-.3,y,z-1.54],[x+.68,y,z-1.54],[x+.68,y,z+1.54],[x-.3,y,z+1.54]];
    rings(body,strap.map(beltRing),band);
    for(let i=1;i<strap.length;i++){
      const high=p=>[p[0]+.75,p[1],p[2]+1.4];
      rod(body,high(strap[i-1]),high(strap[i]),.19,.19,strapEdge,4);
    }
    // Fold the harness over the back so it remains visible in the turnaround.
    const backStrap=[[-1,-17.3,62],[-9.2,-14.6,59.6],[-14.7,-7.8,55.3],[-15.2,1.3,50.6],[-11.1,9.6,46.3],[-2.9,12.2,42.4]];
    rings(body,backStrap.map(beltRing),band);
    for (const side of [-1,1]) {
      for (let i=0;i<5;i++) {
        lock(body,[-8+i*2.25,side*(5.8+i*2.15),69-i*.95],[-17+i*2.5,side*(8.3+i*2.45),61-i*2.4],3.1,i%2?shadowFur:maneRed);
      }
    }
    rod(body,[-10,0,29],[-18,-1,22],4.0,3.1,c.mane);
    spike(body,[-18,-1,22],[-26,-2,22],3.1,c.tips);
    const head=joint("head",[5,0,63]);
    loft(head,[[58,5,0,6,8],[64,8,0,10,11.3],[70.5,10,0,10.7,10.8],[76.7,8,0,7.5,8.2]],maneRed,12);
    // Separated jaws, recessed gums and two lines of teeth make the snarl readable in profile.
    loft(head,[[57.8,16,0,4.2,3.9],[59.3,19.4,0,6.7,4.8],[61.4,19.5,0,7.2,5.4]],shadowFur,10);
    loft(head,[[60.6,18.9,0,6.7,5],[61.5,19.4,0,6.8,4.9],[62.1,18.8,0,5.9,4.3]],0x492527,10);
    loft(head,[[61.5,15.8,0,3.7,4.7],[64.6,16,0,4.8,5.5],[66,16,0,5.8,5.6]],0x291d21,10);
    loft(head,[[64,19.8,0,6.2,5.6],[65.5,21.4,0,6.9,6.3],[68.1,20.3,0,6.8,6],[70.1,15.8,0,5.3,6.5]],0x923e31,10);
    loft(head,[[65.6,26.4,0,2.6,4.3],[67.3,26.6,0,2.7,4.9],[68.9,25.6,0,2.2,4.2]],0x322727,10);
    // Worn conical iron cap with a forged rim and spear-point finial.
    loft(head,[[72.0,7.9,0,11.5,11.6],[72.7,7.7,0,12.1,12.1],[73.8,7.3,0,11.6,11.7]],wornEdge,12);
    loft(head,[[73.4,7.3,0,11.3,11.4],[76.4,6.7,0,9.7,9.8],[79.4,5.6,0,6.2,6.0],[80.2,5.1,0,2.8,3.1]],plate,12);
    rod(head,[5.1,0,79.8],[4.7,0,81.1],2.5,2.2,band,8);
    rod(head,[4.7,0,81],[3.9,0,87.8],1.9,.18,0x424548,6);
    for (const side of [-1,1]) {
      rod(head,[2.8,side*7.4,77],[.2,side*10.9,79.3],2.3,1.6,0x57514c,7);
      rod(head,[.2,side*10.9,79.3],[-5.4,side*13.2,82.3],1.63,.16,0x898074,7);
      lock(head,[5.5,side*8,73.1],[-4.3,side*17.5,75.3],3.8,maneRed);
      lock(head,[4.2,side*9.1,73.1],[-3.1,side*15.9,74.3],2.0,shadowFur);
      // Amber eye recessed under a forward-slanting brow, dark nostril at the nose.
      rod(head,[18.1,side*5.8,69.8],[16.4,side*8.9,70.6],1.28,.84,0x3c2623,6);
      rod(head,[18.8,side*6.15,70.1],[17.2,side*8.15,70.45],.53,.40,0xffcb63,6);
      rod(head,[18.5,side*6.15,71.2],[15.5,side*9.6,72.1],1.23,1.39,shadowFur,6);
      rod(head,[28.16,side*2.05,67.8],[28.22,side*3.22,67.55],.46,.55,0x17171a,5);
      for (let i=0;i<5;i++) {
        const x=17.7+i*1.85, y=side*(5.14-.07*i*i);
        spike(head,[x,y,64.9],[x+.22,y+side*.16,i===3?61.15:62.75],i===3?.82:.53,c.fang);
        if(i<4) spike(head,[x+.7,y*.87,61.25],[x+1.05,y*.91,i===2?63.0:62.4],.51,0xcfb794);
      }
      for(let i=0;i<4;i++){
        lock(head,[10.4-i*.65,side*(7.4+i*.65),72.8-i*2.9],[-7.5+i*.4,side*(12.7+i*.65),73.0-i*5.4],3.95,i%2?maneRed:shadowFur);
        lock(head,[9.7-i*.8,side*(8.3+i*.68),73.4-i*2.9],[-2.9+i*.2,side*(13.1+i*.70),73.1-i*4.45],2.25,i%2?0xc74938:tips);
      }
    }
    const parts=[body,head];
    for (const side of [-1,1]) {
      const y=side*8.0,leg=joint(side<0?"legL":"legR",[-3,y,34]);
      rod(leg,[-3,y,34],[3,side*9,20],6.8,4.8,coat,8);
      // Stepped overlapping thigh lames hang from the hip and open at the inner leg.
      for(let i=0;i<3;i++){
        const x=.8-i*.95, z=19.4+i*4.5, cy=side*(8.7+i*.18);
        const panel=(height,rx,ry)=>Array.from({length:8},(_,j)=>{
          const a=-1.18+j*.61, dip=(1-Math.cos(a-.8))*1.25;
          return [x+rx*Math.cos(a),cy+side*ry*Math.sin(a),height+dip];
        });
        // Close the thin, slightly raised outer panel to give the lower lip a bevel.
        const bottom=panel(z-.35,6.95,6.6), lip=panel(z+.35,7.25,6.8), top=panel(z+5.15,6.9,6.4);
        const rim=side>0?[bottom,lip]:[lip,bottom];
        rings(leg,rim.map(r=>[...r,...r.slice().reverse().map(([xx,yy,zz])=>[xx-.23,yy-side*.22,zz])]),wornEdge);
        const outward=side>0?[lip,top]:[top,lip];
        rings(leg,outward.map(r=>[...r,...r.slice().reverse().map(([xx,yy,zz])=>[xx-.26,yy-side*.28,zz])]),i%2?0x59646a:plate);
        rod(leg,[x+1.8,cy+side*6.4,z+2.0],[x+1.8,cy+side*6.8,z+2.0],.43,.42,wornEdge,5);
      }
      rod(leg,[3,side*9,20],[-3,side*10,9],4.8,3.5,shadowFur,8);
      rod(leg,[-3,side*10,9],[.8,side*10.2,3.6],3.7,4.4,maneRed,8);
      loft(leg,[[.4,2.7,side*10.1,6.3,4.6],[3.8,2.4,side*10.05,6.5,4.95],[5.3,.4,side*10,4.5,4.3]],c.fur);
      for (const j of [-1,0,1]) spike(leg,[6,side*10+j*2.0,2.8],[10,side*10+j*2.2,1],1.05,c.fang);
      const ay=side*15,arm=joint(side<0?"shield":"weapon",[.2,ay,57.5]);
      loft(arm,[[45.5,4,side*18,4.4,4.8],[50,2.7,side*17.8,5.9,6.0],[56,.6,side*16,7.4,7.3],[60.4,-.7,ay,7.3,7.0],[64.1,-1.7,ay,5.0,4.6]],coat,10);
      rod(arm,[4,side*18,46],[11.1,side*17.7,38.2],5.1,3.7,maneRed,8);
      rod(arm,[6.6,side*17.9,43.5],[10.2,side*17.7,39.5],5.2,4.7,plate,9);
      rod(arm,[6.4,side*17.9,43.8],[7.0,side*17.9,43.1],5.25,5.19,wornEdge,9);
      rod(arm,[9.8,side*17.7,39.8],[10.4,side*17.7,39.1],4.83,4.75,wornEdge,9);
      rod(arm,[10.4,side*17.7,39.1],[12.6,side*17.7,36.7],3.65,3.48,coat,8);
      for(let j=0;j<4;j++){
        const y=side*(14.9+j*1.58);
        rod(arm,[12.2,y,38],[14.8,y,35.1],1.20,1.04,maneRed,6);
        rod(arm,[14.8,y,35.1],[13.3,y,33.4],1.02,.49,shadowFur,6);
      }
      if(side<0){
        loft(arm,[[56.8,-.8,ay,7.9,7.8],[58.2,-.8,ay,8.7,8.6],[61.5,-1.3,ay,7.8,7.7],[63.5,-1.6,ay,5.2,5.4]],plate,10);
        loft(arm,[[57.5,-.8,ay,8.55,8.35],[58.3,-.8,ay,8.8,8.6]],wornEdge,10);
        for (const [x,y,z,tx,ty,tz] of [[3,-19,61,5,-23,69],[-3,-20.5,61,-6,-25,69],[-2,-14,63,-4,-14,72]]) {
          rod(arm,[x,y,z],[tx,ty,tz],2.25,.14,0x444a4d,6);
        }
      }
      if (side>0) {
        // A broad forged hammer with chamfered striking faces and a saw-toothed outer spine.
        const hammer=joint("chieftainHammer",arm.pivot);
        hammer.poseName="weapon";
        const axis=unit([1,0,.465]), across=unit(cross([-.20,.34,.92],axis)), up=cross(axis,across);
        const origin=[12.0,17.8,36.7];
        const local=(x,y,z)=>add(origin,add(mul(axis,x),add(mul(across,y),mul(up,z))));
        const handle=(a,b,r1,r2,color)=>rod(hammer,local(a,0,0),local(b,0,0),r1,r2,color,8);
        handle(-25,44,1.48,1.85,0x6c4c35);
        handle(-25.9,-24,2.0,2.25,plate);
        handle(-24,-15.2,1.68,1.74,band);
        handle(-2.4,5.2,1.83,1.87,band);
        handle(26.1,34.9,1.89,2.18,0x997d4e);
        for (const x of [-23.7,-21,-18.3,-15.6,-2.2,.1,2.4,4.7,26.8,33.7]){
          const r=x>26?2.22:1.92;
          handle(x,x+.55,r,r, x>26?wornEdge:strapEdge);
        }
        // The section is octagonal in plan, but keeps the squared chisel-like silhouette.
        const section=(x,z,l,w,cut)=>[
          [-l+cut,-w],[l-cut,-w],[l,-w+cut],[l,w-cut],[l-cut,w],[-l+cut,w],[-l,w-cut],[-l,-w+cut]
        ].map(([a,b])=>local(x+a,b,z));
        rings(hammer,[section(41,-12.4,6.8,7.2,1.0),section(41,-11.3,7.35,7.6,1.25),section(41,-8.2,6.35,6.55,1.25),
          section(40.5,6,5.35,5.65,1.25),section(40.4,11.4,5.85,6.2,1.25),section(40.4,13.8,5.05,5.5,1.2)],0x535b60);
        rings(hammer,[section(41,-12.95,6.45,6.85,.95),section(41,-12.3,6.85,7.24,1.0)],wornEdge);
        rings(hammer,[section(40.4,11.45,5.87,6.22,1.25),section(40.4,13.82,5.07,5.52,1.2)],plate);
        for (const z of [-8.2,-4.5,-.8,2.9,6.6,10.3]) {
          rod(hammer,local(46,0,z),local(51.0,0,z-1.05),1.73,.12,0x424a4e,4);
        }
        for(const k of [-1,1]){
          rod(hammer,local(40.5,k*5.8,0),local(40.5,k*6.36,0),2.1,1.78,wornEdge,8);
          rod(hammer,local(40.5,k*6.32,0),local(40.5,k*6.51,0),.96,.83,band,6);
        }
        parts.push(hammer);
      }
      parts.push(leg,arm);
    }
    return parts;
  }

  // Both the gloved hands and the equipment are constructed around these points.
  const referenceGrips={sword:[5.6,4.7,37.3],shield:[3.9,-7.4,36.2]};

  function referenceShield() {
    const mesh=joint("referenceShield",[0,-7.65,52.6]);
    mesh.poseName="shield";
    const grip=referenceGrips.shield, normal=unit([.43,-.90,.06]);
    const lateral=unit([.90,.43,0]), vertical=unit(cross(normal,lateral));
    const centre=add(add(grip,mul(normal,3.3)),[0,-1.65,1.55]);
    // Tilt the long shield out at the shoulder. Its folded centreline gives
    // both sides of the navy field a different highlight as the wearer turns.
    const point=(d,u,v)=>add(centre,add(mul(normal,d+1.15-.14*Math.abs(u)),
      add(add(mul(lateral,u),[0,.32*v,0]),mul(vertical,1.13*v-.10*u))));
    const shape=[[0,-13.2],[3.1,-10.7],[5.9,-6.5],[7.8,-1.8],[8.4,4],
      [8.2,8.55],[7.2,10.1],[4.7,10.5],[0,11.5],[-4.7,10.5],
      [-7.2,10.1],[-8.2,8.55],[-8.4,4],[-7.8,-1.8],[-5.9,-6.5],[-3.1,-10.7]];
    const rim=(d,r)=>shape.map(([u,v])=>point(d,r*u,r*v));
    const band=(d0,r0,d1,r1,c)=>rings(mesh,[rim(d0,r0),rim(d1,r1)],c,false);
    const brass=0xb8893b, gold=0xe2b65d, light=0xf4d68d, shadow=0x866029;
    band(-.95,.94,-.73,1,brass);
    band(-.73,1,-.28,1,0x795731);
    band(-.28,1,-.06,1.012,light);
    band(-.06,1.012,.37,.99,gold);
    band(.37,.99,.57,.955,brass);
    band(.57,.955,.30,.923,0x765b33);
    band(.30,.923,.34,.91,light);

    const front=rim(.27,.92), rear=rim(-.9,.94);
    for(let i=0;i<shape.length;i++){
      const j=(i+1)%shape.length;
      panel(mesh,[point(.27,0,0),front[i],front[j]],normal,i<8?0x17264e:0x121d3f);
      panel(mesh,[point(-.9,0,0),rear[j],rear[i]],mul(normal,-1),0x34404a);
    }
    // Individual raised and bevelled pieces describe the eagle in metal.
    // Keeping the central chest as two facets preserves the fold in the field.
    function applique(vertices,d,colour){
      panel(mesh,vertices.map(([u,v])=>point(d,u,v)),normal,colour);
    }
    for (const sign of [-1,1]) {
      const side=(coords,d,c)=>applique(coords.map(([u,v])=>[u*sign,v]),d,c);
      side([[0,4.3],[1.34,3.7],[1.23,1.1],[.57,-1.0],[0,-1.9]],.49,gold);
      side([[.55,3.1],[1.95,5.45],[3.82,5.96],[5.55,5.40],[4.75,4.55],[2.52,3.84],[1.04,2.25]],.53,brass);
      side([[.32,3.75],[2.0,5.24],[4.75,5.62],[5.48,4.84],
        [5.73,2.67],[4.91,2.06],[4.16,1.28],[3.22,.64],[2.48,.24],[1.64,.55],[.83,1.41]],.54,gold);
      // Long outer flight feathers fan down from each shoulder. A short
      // bevel along the leading edge leaves navy visible between their tips.
      const feathers=[[4.8,5.5,7.18,1.1],[4.28,5.05,6.65,-.55],
        [3.65,4.70,5.76,-2.22],[3.0,4.34,4.63,-3.45],[2.3,3.85,3.48,-3.72]];
      for(const [u,v,x,z] of feathers){
        const dx=x-u,dz=z-v,mag=Math.hypot(dx,dz),w=.70;
        const nx=-dz*w/mag,nz=dx*w/mag;
        side([[u-nx,v-nz],[u+nx,v+nz],[x+nx*.44,z+nz*.44],
          [x,z-.15],[x-nx*.61,z-nz*.61]],.56,gold);
        side([[u-nx,v-nz],[u,v],[x,z-.15],[x-nx*.61,z-nz*.61]],.58,light);
      }
      side([[.95,3.02],[2.63,5.2],[4.05,5.68],[5.41,5.33],[3.83,4.95],[2.34,4.35]],.61,light);
      side([[.58,-.20],[1.21,-1.75],[1.86,-2.42],[1.66,-2.62],[.70,-2.04]],.55,brass);
      side([[6.45,9.16],[7.58,8.72],[7.57,6.96],[7.19,7.98],[5.85,8.57]],.58,gold);
      side([[0,-10.2],[1.95,-9.10],[1.32,-10.54],[0,-11.91]],.57,brass);
    }
    // Five rounded tail feathers and a hooked beak establish the silhouette
    // at handheld resolution without a texture or transparent plane.
    for(let i=-2;i<=2;i++){
      const x=.26+i*.91, z=-6.0+.34*Math.abs(i);
      applique([[.08+i*.23,-1.01],[.53+i*.23,-.99],[x+.29,z+.16],
        [x+.14,z-.04],[x-.24,z+.07]],.62,i%2?gold:light);
    }
    applique([[-.88,2.76],[-1.22,4.15],[-1.83,4.61],[-1.38,5.29],
      [-.38,5.50],[.48,4.71],[.71,3.67]],.66,light);
    applique([[-1.2,5.09],[-1.83,4.97],[-2.66,4.48],[-2.58,3.89],
      [-2.15,4.28],[-1.36,4.39]],.67,brass);
    applique([[-1.32,4.91],[-.95,5.02],[-1.12,4.77]],.70,0x644522);
    for(const v of [-3.35,3.75]){
      rod(mesh,point(-1.15,-2.2,v),point(-1.15,2.1,v),.47,.47,brass,6);
      rod(mesh,grip,point(-1.13,0,v),.70,.59,0x614635,7);
    }
    return mesh;
  }

  function referenceSword() {
    const mesh=joint("referenceSword",[0,7.65,52.6]);
    mesh.poseName="weapon";
    const grip=referenceGrips.sword, axis=unit([.25,.12,-1]);
    const width=unit(cross(axis,[1,.18,0])), depth=unit(cross(axis,width));
    const point=(l,w=0,h=0)=>add(grip,add(mul(axis,l),add(mul(width,w),mul(depth,h))));
    const ring=(l,w,h)=>Array.from({length:16},(_,i)=>{
      const a=tau*i/16;return point(l,w*Math.cos(a),h*Math.sin(a));
    });
    const gold=0xe2b858, oldGold=0xa67734, bright=0xf4d685;
    rod(mesh,point(-3.5),point(-2.0),.44,.88,oldGold,10);
    rod(mesh,point(-2.0),point(7.62),.79,.91,0x392e30,10);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      rod(mesh,point(-1.4,.74*Math.cos(a),.74*Math.sin(a)),
        point(6.8,.85*Math.cos(a-.30),.85*Math.sin(a-.30)),.105,.10,0x6b5543,4);
    }
    for(const l of [-2.,6.64]) rod(mesh,point(l),point(l+.36),.95,.98,gold,10);
    // A dished oval guard flares toward the hand. Model both surfaces and a
    // rolled lip, then wrap the lower ferrule around the base of the blade.
    rings(mesh,[ring(7.45,1.05,.79),ring(6.64,2.4,1.77),ring(5.81,3.75,2.74)],oldGold,false);
    rings(mesh,[ring(5.81,3.75,2.74),ring(5.84,3.95,2.95),
      ring(6.13,4.04,3.0),ring(6.36,3.79,2.82)],bright,false);
    rings(mesh,[ring(6.36,3.79,2.82),ring(7.30,3.12,2.21),
      ring(8.09,2.07,1.46),ring(8.48,1.17,.81)],gold,false);
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      rod(mesh,point(6.30,3.78*Math.cos(a),2.80*Math.sin(a)),
        point(7.87,2.31*Math.cos(a),1.63*Math.sin(a)),.10,.13,oldGold,5);
    }
    rings(mesh,[ring(8.27,1.49,1.13),ring(8.78,1.42,1.03)],oldGold);
    const profile=[[1,0],[.69,.58],[.13,1],[-.13,1],[-.69,.58],[-1,0],
      [-.69,-.58],[-.13,-1],[.13,-1],[.69,-.58]];
    const rows=[[8.65,1.26,.40],[9.56,1.38,.43],[10.91,1.31,.40],
      [23,1.14,.32],[29.6,.78,.25],[31.45,.035,.035]];
    const metal=[0xc3cbd1,0x98a4ac,0x6b7983,0x98a4ae,0xd6dde1,
      0xa2afb6,0x75848e,0x586973,0x81919a,0xc3cbd1];
    const sections=rows.map(([l,w,h])=>profile.map(([u,v])=>mesh.vertex(point(l,w*u,h*v))));
    for(let j=1;j<sections.length;j++) for(let i=0;i<profile.length;i++){
      const n=(i+1)%profile.length, a=sections[j-1], b=sections[j];
      mesh.face(a[i],a[n],b[n],metal[i]);mesh.face(a[i],b[n],b[i],metal[i]);
    }
    return mesh;
  }

  // Screenshot study. Dimensions are in common rig units; z=0 is the sole,
  // z=52.6 the shoulder line and z=66 the crown. The original early-game
  // build remains separately selectable.
  function referenceHead() {
    const head=joint("head",[0,0,55.4]), hair=joint("hair",head.pivot);
    hair.poseName="head";
    const flesh=0xf3cabb, roseSkin=0xdfab9a, platinum=0xe3d0a5;
    // Radius in depth/width at anatomical landmarks. A superellipse gives
    // the centre of the face a flatter frontal plane than an ellipsoid.
    const shape=[
      [57.05,.98,.51,.70],[57.28,.91,1.26,1.13],[57.68,.56,1.74,1.64],
      [58.08,.34,2.06,1.98],[58.45,.23,2.18,2.19],[58.94,.12,2.35,2.4],
      [59.44,.10,2.48,2.61],[59.95,.05,2.57,2.76],[60.46,.03,2.59,2.83],
      [60.92,-.02,2.64,2.79],[61.36,-.05,2.72,2.78],[61.85,-.08,2.78,2.79],
      [62.55,-.19,2.88,2.82],[63.29,-.30,2.92,2.80],[64.04,-.31,2.8,2.69],
      [64.85,-.36,2.38,2.44],[65.40,-.38,1.96,2.03],[65.77,-.38,.97,1.16]
    ];
    function browAndCheek(y,z) {
      const d=(v,r)=>Math.exp(-(v*v)/(r*r));
      const ay=Math.abs(y);
      return .22*d(ay-1.61,.82)*d(z-60.23,.64)      // cheek
        -.17*d(ay-1.31,.71)*d(z-61.33,.34)         // eye socket
        +.10*d(ay-1.35,.79)*d(z-61.9,.36)          // brow
        +.17*d(ay,.93)*d(z-59.2,.74);               // mouth plane
    }
    function section(z) {
      let i=1;
      while (i<shape.length-1 && z>shape[i][0]) i++;
      const a=shape[i-1],b=shape[i], f=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));
      return a.map((n,j)=>n+(b[j]-n)*f);
    }
    function frontAt(y,z) {
      const [,cx,rx,ry]=section(z);
      return cx+rx*Math.pow(Math.max(0,1-Math.pow(Math.abs(y)/ry,2.40)),1/2.40)+browAndCheek(y,z);
    }
    const cap=shape.map(([z,cx,rx,ry])=>Array.from({length:28},(_,i)=>{
      const a=tau*i/28, x=Math.cos(a), y=ry*Math.sin(a);
      return [x>=0?frontAt(y,z):cx+rx*x,y,z];
    }));
    rings(head,cap,flesh);
    // The short hair sits directly on the crown. Give the enclosed scalp a
    // hair base so fine gaps between locks keep the same tone from every angle.
    for (const face of head.faces) {
      const crownHeight=Math.min(...[face.a,face.b,face.c].map(i=>head.vertices[i][2]+head.pivot[2]));
      if (crownHeight>=63.28) face.colour=0xe3d0a5;
    }
    function onFace(y,z,depth=0) {
      // Open the lids vertically around the iris while retaining the eyebrow height.
      if (Math.abs(y)>.4 && z>60.99 && z<61.61) z=61.32+(z-61.32)*1.48;
      return [frontAt(y,z)+depth,y,z];
    }
    function feature(points, lift, colour) {
      panel(head,points.map(([y,z])=>onFace(y,z,lift)),[1,0,0],colour);
    }
    function faceStrip(path,width,depth,colour) {
      for (let i=1;i<path.length;i++) {
        const a=path[i-1],b=path[i],wa=width*(a[2]??1),wb=width*(b[2]??1);
        feature([[a[0],a[1]-wa],[b[0],b[1]-wb],[b[0],b[1]+wb],[a[0],a[1]+wa]],depth,colour);
      }
    }
    function dot(y,z,ry,rz,depth,colour) {
      const edge=Array.from({length:12},(_,i)=>onFace(y+ry*Math.cos(tau*i/12),z+rz*Math.sin(tau*i/12),depth));
      const center=onFace(y,z,depth+.022);
      for (let i=0;i<edge.length;i++) panel(head,[center,edge[i],edge[(i+1)%edge.length]],[1,0,0],colour);
    }
    // Segmented eye surface, lashes, slate-blue irises and tiny catchlights.
    // Feature backing follows the curvature of the face so the profile works, too.
    for (const k of [-1,1]) {
      // Connect the sclera, iris and pupil edge-to-edge on the same domed
      // surface. Separate overlapping curved decals can sink through the
      // sclera when the head tilts or turns.
      const segments=32, az=i=>tau*i/segments;
      const outline=Array.from({length:segments},(_,i)=>{
        const cs=Math.cos(az(i)),sn=Math.sin(az(i));
        return [k*(1.31+.91*cs),61.31+.068*cs+sn*(sn>0?.26:.22)*(1-.42*cs*cs)];
      });
      const loop=(ry,rz,depth)=>Array.from({length:segments},(_,i)=>
        onFace(k*(1.27+ry*Math.cos(az(i))),61.31+rz*Math.sin(az(i)),depth));
      const ringsEye=[outline.map(([y,z])=>onFace(y,z,.29)),loop(.37,.216,.38),
        loop(.31,.185,.40),loop(.155,.135,.435)];
      for(let j=0;j<3;j++) for(let i=0;i<segments;i++){
        const n=(i+1)%segments;
        const color=j===0?0xe7e1dc:j===1?0x303549:Math.sin(az(i))>0?0x4d678a:0x709bbb;
        panel(head,[ringsEye[j][i],ringsEye[j][n],ringsEye[j+1][n],ringsEye[j+1][i]],[1,0,0],color);
      }
      const pupil=onFace(k*1.27,61.31,.446);
      for(let i=0;i<segments;i++)
        panel(head,[pupil,ringsEye[3][i],ringsEye[3][(i+1)%segments]],[1,0,0],0x1c2130);
      dot(k*1.27-.10,61.40,.063,.042,.48,0xfff8e8);
      faceStrip(outline.slice(0,17).map(([y,z],i)=>[y,z,.32+.62*Math.sin(Math.PI*i/16)]),.057,.34,0x352936);
      faceStrip(outline.slice(16).concat([outline[0]]).map(([y,z])=>[y,z,.65]),.029,.33,0x916875);
      faceStrip([[k*.52,61.7,.12],[k*1.16,61.80,.6],[k*1.67,61.79,.72],[k*2.06,61.63,.14]],.05,.065,0xc29789);
      faceStrip([[k*.54,61.91,.28],[k*.82,62.03,.75],[k*1.36,62.14,1],[k*1.69,62.14,.75],[k*1.98,62.06,.51],[k*2.21,61.94,.06]],.096,.073,0x99836c);
      const sideEar=[[-.22,k*2.69,61.24],[-.40,k*2.94,61.49],[-.69,k*2.99,61.31],[-.71,k*2.97,60.39],[-.22,k*2.69,59.87]];
      panel(head,sideEar,[0,k,0],roseSkin);
    }
    // Nose: well-defined dorsal ridge broadening gradually into the alae.
    const noseHeights=[[61.84,.28,.025],[61.52,.27,.095],[61.15,.235,.24],[60.76,.225,.39],[60.46,.27,.57],[60.22,.37,.66],[60.08,.40,.50],[59.95,.27,.18]];
    const nose=noseHeights.map(([z,w,r])=>[-1,-.54,0,.54,1].map(a=>onFace(a*w,z,.012+r*(1-a*a))));
    for (let i=1;i<nose.length;i++) for (let j=0;j<4;j++) {
      panel(head,[nose[i-1][j],nose[i][j],nose[i][j+1],nose[i-1][j+1]],[1,0,0],j===3?0xecc1b0:flesh);
    }
    for (const k of [-1,1]) {
      feature([[k*.14,60.04],[k*.24,59.99],[k*.43,60.01],[k*.47,60.12],[k*.37,60.12]],.16,0xc49789);
      feature([[k*.23,60.032],[k*.35,60.025],[k*.40,60.055],[k*.29,60.056]],.21,0x987367);
    }
    // Separate upper/lower vermilion with a gentle cupid's bow.
    const lipY=[-.82,-.63,-.36,-.16,0,.16,.36,.63,.82];
    const seam=[59.12,59.105,59.10,59.105,59.08,59.105,59.10,59.105,59.12];
    const upper=[59.12,59.18,59.25,59.24,59.20,59.24,59.25,59.18,59.12];
    const lower=[59.12,59.045,58.96,58.93,58.92,58.93,58.96,59.045,59.12];
    for (let i=1;i<lipY.length;i++) {
      const a=i-1,b=i;
      feature([[lipY[a],seam[a]],[lipY[b],seam[b]],[lipY[b],upper[b]],[lipY[a],upper[a]]],.12,0xac606e);
      feature([[lipY[a],lower[a]],[lipY[b],lower[b]],[lipY[b],seam[b]],[lipY[a],seam[a]]],.13,0xc57886);
    }
    faceStrip(lipY.map((y,i)=>[y,seam[i],1-Math.abs(y)/.84]),.021,.16,0x90676b);

    // Platinum bob. Variable-length strips cover the scalp, narrow at the
    // crown and descend to the nape. The tonality follows actual lock direction.
    const shades=[0xe4d3ad,0xe7d8b7,0xdfcfaa,0xd4c29f,0xe9dabb,0xe4d2ac];
    const ribCount=30;
    const rows=[[0,.12],[.14,.61],[.32,.91],[.49,1.01],[.66,1.03],[.82,1.012],[1,.87]];
    const scalp=rows.map(([h,r])=>Array.from({length:ribCount},(_,i)=>{
      const a=tau*i/ribCount, co=Math.cos(a),si=Math.sin(a);
      const hairline=59.8+2.72*co+.33*Math.cos(a*2)+.65*si+.20*Math.sin(a*7);
      const bottom=co<.2?hairline-.7:hairline;
      const twist=(1-h)*.29;
      return hair.vertex([-.38+3.61*r*Math.cos(a+twist),.12+3.15*r*Math.sin(a+twist),66.4+(bottom-66.4)*h]);
    }));
    for (let j=1;j<scalp.length;j++) for (let i=0;i<ribCount;i++) {
      const k=(i+1)%ribCount,upper=scalp[j-1],lower=scalp[j];
      hair.face(lower[i],lower[k],upper[k],shades[i%shades.length]);hair.face(lower[i],upper[k],upper[i],shades[i%shades.length]);
    }
    const crown=hair.vertex([-.38,.12,66.43]);
    for (let i=0;i<ribCount;i++) hair.face(crown,scalp[0][i],scalp[0][(i+1)%ribCount],platinum);
    // Create an actual arched strand from sampled cubic control points. The
    // convex ridge sweeps highlights across the fringe under a three-quarter light.
    function lock(control,width,normal,colour,highlight) {
      const strips=[],axis=unit(normal);
      const point=t=>{
        const s=1-t;return [0,1,2].map(a=>s*s*s*control[0][a]+3*s*s*t*control[1][a]+3*s*t*t*control[2][a]+t*t*t*control[3][a]);
      };
      for (let i=0;i<=7;i++) {
        const t=i/7,p=point(t),tangent=unit(sub(point(Math.min(1,t+.02)),point(Math.max(0,t-.02))));
        const side=unit(cross(tangent,axis)),w=width*Math.max(.035,Math.sin(Math.PI*(.125+.875*t))**.66);
        strips.push([-1,-.31,.18,1].map((f,j)=>hair.vertex(add(p,add(mul(side,w*f),mul(axis,w*[0,.15,.18,0][j]))))));
      }
      for (let i=1;i<strips.length;i++) for (let j=0;j<3;j++) {
        const a=strips[i-1],b=strips[i],v=hair.vertices;
        const face=(i1,i2,i3,col)=>{
          const n=cross(sub(v[i2],v[i1]),sub(v[i3],v[i1]));
          if (n[0]*axis[0]+n[1]*axis[1]+n[2]*axis[2]<0) hair.face(i1,i3,i2,col);
          else hair.face(i1,i2,i3,col);
        };
        const col=j===1?highlight:colour;
        face(a[j],b[j],b[j+1],col);face(a[j],b[j+1],a[j+1],col);
      }
    }
    // Continuously curved side-swept fringe, split into leaf-shaped sections.
    const bangTips=[[-1.91,61.53],[-1.36,61.96],[-.81,62.18],[-.20,62.60],[.57,62.73],[1.37,62.45],[2.09,61.83]];
    for (let i=0;i<bangTips.length;i++) {
      const [y,z]=bangTips[i],a=i/(bangTips.length-1);
      lock([[1.10,1.15+a*.52,65.70],[2.78,1.2+(y-1.1)*.33,65.06],[3.10,y+.4,63.32],[frontAt(y,z)+.19,y,z]],
        .44,[1,0,.16],shades[(i+2)%6],0xf2e5c8);
    }
    for (const k of [-1,1]) {
      for (let i=0;i<5;i++) {
        const shift=i*.45, tip= i%2?.35:0;
        lock([[1.5-shift,k*(2.0+i*.13),64.7-i*.12],[2.4-shift,k*(3.05+i*.06),63.1],
          [1.7-shift,k*(3.12+i*.04),60.60-i*.39],[1.35-shift+tip,k*(2.44+i*.08),58.8-i*.42]],
          .40,[.26,k,.04],shades[(i+1)%6],0xeaddba);
      }
    }
    return [head,hair];
  }
  function referenceFiona() {
    const flesh=0xf3cabb, metal=0xc8d2d5, steel=0x939fb1, rim=0xf0efeb;
    const body=joint("body",[0,0,0]);
    // The corset carries the visible torso contour; this underbody joins the
    // exposed neckline and shoulder openings and supports arbitrary orbit views.
    loft(body,[[29.8,-.15,0,3.65,5.48],[34.0,-.25,0,4.14,6.36],[37.5,-.1,0,3.13,5.25],
      [41,0,0,3.07,4.72],[45.8,.05,0,3.38,5.55],[49.2,.06,0,3.51,6.63],
      [51.4,.05,0,3.11,7.05],[52.8,-.07,0,2.85,6.55],[53.65,-.16,0,2.40,4.15],
      [54.58,-.25,0,1.91,2.32],[56.02,-.09,0,1.7,1.74],[57.8,.25,-.13,1.63,1.53]],flesh,16);
    const headParts=referenceHead();
    // A subtle tilt at the base of the neck follows the portrait's eye line.
    const tilt=.14, ct=Math.cos(tilt),st=Math.sin(tilt);
    for (const part of headParts) {
      const rotate=([x,y,z])=>[x,ct*y-st*z,st*y+ct*z];
      // Enlarge around the jaw, retaining contact with the neck while matching
      // the head-to-pauldron width of the official front portrait.
      const sx=1.13, sy=part.name==="hair"?1.42:1.32, sz=1.16, jaw=1.7;
      part.vertices=part.vertices.map(([x,y,z])=>rotate([x*sx,y*sy,(z-jaw)*sz+jaw-.38]));
      for (const face of part.faces) face.normal=unit(rotate([face.normal[0]/sx,face.normal[1]/sy,face.normal[2]/sz]));
    }
    const parts=[body,...headParts,referenceOutfit()];
    for (const side of [-1,1]) {
      const y=side*3.57,leg=joint(side>0?"legR":"legL",[0,y,33.1]);
      // Tights run continuously under the collar of each boot. The contour
      // passes through calf, patella, quadriceps and hip rather than a cylinder.
      loft(leg,[[2.2,-.40,y,1.42,1.24],[5.1,-.68,y,1.48,1.30],[8.2,-.91,y,2.04,1.69],
        [10.8,-.97,y,2.57,2.10],[13.1,-.85,y,2.56,2.12],[16,-.22,y,2.04,1.72],
        [18.15,.42,y,2.20,1.99],[19.2,.45,y,2.39,2.12],[22.9,.12,y,2.91,2.41],
        [26.2,-.05,y,3.30,2.75],[29.6,-.2,y,3.58,2.91],[33.6,-.38,y,3.72,3.05]],0x523d45,14);
      // The photograph ends at the thighs. Simple dark greaves complete the
      // silhouette below the crop; two pointed tongues echo the visible cuff.
      loft(leg,[[.2,1.31,y,3.35,1.81],[.66,1.42,y,3.50,1.87],[1.6,1.46,y,3.54,1.92],
        [2.3,.89,y,2.97,1.84],[3.35,-.17,y,1.97,1.60],[5.3,-.50,y,1.65,1.48],
        [9,-.86,y,2.32,1.93],[12.4,-.94,y,2.71,2.28],[15.0,-.46,y,2.33,2.01]],0x32353e,12);
      for (const k of [-1,1]) spike(leg,[-.27,y+k*1.52,14.6],[.33,y+k*2.60,18.2],.86,0x383a45);
      loft(leg,[[13.75,-.69,y,2.60,2.13],[14.16,-.66,y,2.59,2.12]],0x626673,12);
      if (side<0) {
        loft(leg,[[24.48,-.0,y,3.26,2.74],[25.62,-.0,y,3.38,2.82]],0x29252e,16);
        loft(leg,[[24.52,-.0,y,3.28,2.76],[24.7,0,y,3.28,2.76]],0x51454d,16);
        loft(leg,[[24,-.55,y-2.59,.93,.59],[24.35,-.55,y-2.72,1.2,.71],[26.1,-.55,y-2.68,1.15,.68]],0x37333d);
      }
      const ay=side*7.65, arm=joint(side>0?"weapon":"shield",[0,ay,52.6]);
      const elbow=side>0?[-.75,12.0,42.15]:[-1.25,-11.21,42.18];
      const grip=side>0?referenceGrips.sword:referenceGrips.shield;
      const wrist=side>0?[4.30,6.24,38.15]:[2.92,-8.14,36.87];
      // Curved arm lofts are swept perpendicular to the segment, retaining
      // credible thickness when the elbow is bent across the abdomen.
      function sleeve(start,end,shape,colour,sides=12) {
        const axis=unit(sub(end,start)),u=unit(cross([0,0,1],axis)),v=cross(axis,u);
        const sections=shape.map(([t,w,h])=>Array.from({length:sides},(_,i)=>{
          const a=tau*i/sides;
          return add(add(start,mul(sub(end,start),t)),add(mul(u,w*Math.cos(a)),mul(v,h*Math.sin(a))));
        }));
        rings(arm,sections,colour);
      }
      sleeve([0,ay,52.6],elbow,[[0,1.94,1.8],[.15,2.05,1.91],[.38,1.99,1.77],[.61,1.71,1.60],
        [.83,1.40,1.36],[.97,1.22,1.30],[1.05,1.24,1.18]],flesh);
      sleeve(elbow,wrist,[[0,1.35,1.36],[.18,1.57,1.42],[.36,1.62,1.51],[.66,1.23,1.17],[1.03,1.02,.93]],flesh);
      // Steel couter, tapered vambrace and overlapping metacarpal plates.
      sleeve(elbow,wrist,[[-.10,1.43,1.48],[-.04,1.83,1.70],[.10,1.94,1.74],[.24,1.62,1.48]],steel);
      sleeve(elbow,wrist,[[.24,1.63,1.48],[.37,1.75,1.53],[.70,1.35,1.27],[.87,1.14,1.09]],metal);
      for (const t of [.25,.74,.88]) {
        const size=1.81-.71*t;
        sleeve(elbow,wrist,[[t-.025,size+.10,size*.94],[t+.012,size+.12,size*.96],[t+.026,size+.05,size*.90]],t===.74?steel:rim,10);
      }
      sleeve(wrist,grip,[[-.15,1.08,1.0],[.28,1.15,.96],[.75,1.21,.85],[1.08,1.05,.74]],0x737f94,10);
      for (let band=0;band<3;band++) {
        const t=.11+band*.31;
        sleeve(wrist,grip,[[t,1.18,.99],[t+.10,1.27,1.03],[t+.24,1.17,.95]],band%2?metal:steel,8);
      }
      // Closed fist around the sword grip; four tapered knuckles curl in a
      // sequence of individual joints and the thumb crosses the index finger.
      const spread=side>0?[0,0,1]:[0,0,1];
      for (let finger=0;finger<4;finger++) {
        const v=(finger-1.5)*.51, length=1.08-Math.abs(finger-1.3)*.09;
        const knuckle=add(add(grip,[.25,.72*side,-.10]),mul(spread,v));
        const bend=add(knuckle,[length,-.10*side,-.17]);
        const end=add(bend,[.03,-.61*side,-.16]);
        rod(arm,knuckle,bend,.34,.255,metal,7);rod(arm,bend,end,.26,.205,steel,7);
      }
      const thumb=add(grip,[-.25,-.29*side,.91]);
      rod(arm,thumb,add(thumb,[.83,-.33*side,-.24]),.42,.33,metal,7);
      rod(arm,add(thumb,[.83,-.33*side,-.24]),add(thumb,[1.05,-.07*side,-.69]),.33,.25,steel,7);

      // One rounded chased pauldron and one sharply flared pauldron form the
      // asymmetric shoulder silhouette in the reference. Their layered rims
      // catch light both at ground level and from the gameplay camera overhead.
      if (side>0) {
        const p=[0,ay+.75,51.8],axis=unit([.75,.65,.32]),u=unit(cross([0,0,1],axis)),v=cross(axis,u);
        const ring=(d,ry,rz)=>Array.from({length:18},(_,i)=>{
          const a=tau*i/18;return add(add(p,mul(axis,d)),add(mul(u,ry*Math.cos(a)),mul(v,rz*Math.sin(a))));
        });
        rings(arm,[ring(-.1,2.84,4.62),ring(.42,3.28,4.93),ring(.76,3.24,4.85),ring(1.6,2.82,4.2),ring(2.08,2.14,3.05),ring(2.32,.98,1.52)],metal);
        rings(arm,[ring(.43,3.32,4.96),ring(.64,3.33,4.97)],rim,false);
        const onPlate=(x,z)=>add(add(p,mul(axis,2.37-.093*x*x-.046*z*z)),add(mul(u,x),mul(v,z)));
        for(const sign of [-1,1]) {
          const scroll=[[0,-2.9],[.94,-2.2],[1.30,-1.04],[1.1,-.15],[.60,.65],[.72,1.35],[1.20,2.0]];
          for(let i=1;i<scroll.length;i++) rod(arm,onPlate(sign*scroll[i-1][0],scroll[i-1][1]),onPlate(sign*scroll[i][0],scroll[i][1]),.10,.10,0x976c60,5);
        }
        rod(arm,onPlate(0,-2.75),onPlate(0,-.7),.64,.83,0xd49b80,8);
      } else {
        const shell=(z,rad,w)=>Array.from({length:9},(_,i)=>{
          const a=tau*i/9,k=Math.sin(a), far=Math.max(0,-k);
          return [.02+rad*Math.cos(a),ay+w*k,z+far*1.72];
        });
        rings(arm,[shell(49.4,2.58,2.65),shell(50.52,3.45,3.75),shell(52.58,3.57,4.30),shell(53.6,3.21,3.85),shell(54.4,1.68,1.88)],metal);
        rings(arm,[shell(52.13,3.69,4.37),shell(52.55,3.75,4.49)],0x566176,false);
      }
      parts.push(leg,arm);
    }
    parts.push(referenceShield(),referenceSword());
    return parts;
  }

  const meshes={fiona:fiona(),chieftain:chieftain(),fionaReference:referenceFiona()};
  const shadow={fiona:[12,5],fionaReference:[12,5],chieftain:[21,9]};
  const palette=new Map();
  function shaded(colour, light) {
    // Quantisation keeps the palette stable as the fighter turns.
    const level=Math.max(0,Math.min(14,Math.round(light*14)));
    const key=colour*16+level;
    if (!palette.has(key)) {
      const value=.56+level*.047;
      const channel=shift=>Math.min(255,Math.round(((colour>>shift)&255)*value));
      palette.set(key,'rgb('+channel(16)+','+channel(8)+','+channel(0)+')');
    }
    return palette.get(key);
  }

  // Compose yaw after pitch. Rotating a vector by the two basis angles is shared
  // by vertices and normals so moving steel catches the same light as the body.
  function basis(yaw,pitch) {
    const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
    return (x,y,z)=>[cy*(cp*x-sp*z)-sy*y,sy*(cp*x-sp*z)+cy*y,sp*x+cp*z];
  }

  function pose(name, actor, boss, t, moving) {
    const fraction=Math.min(1,actor.t/(actor.duration||1));
    const phase=t*(boss?6.7:10.1);
    const stride=moving?Math.sin(phase):0;
    const pose={turn:0,pitch:0,reach:0};
    const countering=actor.action==="heavy" && actor.strike?.kind==="counter";
    if (name==="legL" || name==="legR") {
      pose.pitch=stride*(name==="legL"?.21:-.21);
    } else if (name==="head") {
      pose.turn=Math.sin(t*1.7)*.055;
    } else if (name==="weapon") {
      pose.pitch=.07+stride*.07;
      pose.turn=.12;
      if (countering) {
        pose.turn=.48;pose.pitch=.26;
      } else if (actor.action==="light" || actor.action==="heavy") {
        pose.turn=(fraction-.47)*(actor.action==="heavy"?3.7:2.65);
        pose.pitch=.28*Math.cos(fraction*Math.PI);
      } else if (actor.action==="windup" || actor.action==="swing" || actor.action==="recover") {
        const swing=actor.action==="windup"?0:actor.action==="swing"?fraction:1;
        const lift=actor.action==="windup"?fraction:actor.action==="swing"?1-fraction:0;
        const relax=actor.action==="recover"?1-fraction:1;
        if (actor.move==="slam") {
          pose.pitch=lift*1.21 - swing*.51*relax;
          pose.turn=-lift*.6;
        } else {
          pose.turn=actor.action==="windup"?-fraction*1.12:(-1.12+2.85*swing)*relax;
          pose.pitch=.16+lift*.19;
        }
      }
    } else if (name==="shield") {
      if (countering) {
        const impact=actor.strike.hit/actor.strike.duration;
        const extension=fraction<=impact?fraction/impact:1-(fraction-impact)/(1-impact);
        pose.turn=.64;pose.pitch=.22+extension*.18;pose.reach=extension*12;
        return pose;
      }
      pose.turn=actor.action==="guard"?.9:0;
      pose.pitch=actor.action==="guard"?.37:-stride*.09;
    }
    return pose;
  }

  function draw(ctx,kind,actor,options={}) {
    const mesh=meshes[kind];
    if (!mesh) return;
    const t=options.time||0, sx=actor.x, sy=options.screenY??actor.y;
    const boss=kind==="chieftain", scale=options.scale||1;
    let direction=actor.angle||0;
    if (boss && actor.move==="sweep" && actor.duration>0) {
      const progress=Math.max(0,Math.min(1,actor.t/actor.duration));
      if (actor.action==="windup") direction-=progress*.66;
      if (actor.action==="swing") direction+=tau*progress-.66;
      if (actor.action==="recover") direction-=(1-progress)*.66;
    }
    const moving=options.moving??(actor.action==="chase");
    const bob=moving?Math.abs(Math.sin(t*(boss?6.7:10.1)))*1.2:Math.sin(t*2.9)*.34;
    const lean=actor.action==="dodge"?-.68*Math.sin(Math.min(1,actor.t/.39)*Math.PI):0;
    const posture=basis(direction,lean);
    const triangles=[];
    ctx.save();
    ctx.translate(sx,sy); ctx.scale(scale,scale);
    ctx.fillStyle="rgba(4,11,16,.42)";ctx.beginPath();
    ctx.ellipse(0,1,...shadow[kind],0,0,tau);ctx.fill();
    for (const part of mesh) {
      const {turn,pitch,reach}=pose(part.poseName || part.name,actor,boss,t,moving);
      const jointRotation=basis(turn,pitch);
      const xyz=part.vertices.map(([x,y,z])=>{
        const v=jointRotation(x,y,z);
        if (reach) v[0]+=reach*Math.max(0,Math.min(1,-z/9));
        const world=posture(v[0]+part.pivot[0],v[1]+part.pivot[1],v[2]+part.pivot[2]);
        // Screen y and depth use complementary axes of an oblique camera.
        return [world[0], .62*world[1]-.8*(world[2]+bob), .8*world[1]+.62*world[2]];
      });
      for (const face of part.faces) {
        const n=jointRotation(...face.normal), w=posture(...n);
        if (.8*w[1]+.62*w[2]<=.001) continue;
        const a=xyz[face.a],b=xyz[face.b],c=xyz[face.c];
        const light=.28+Math.max(0,-.42*w[0]+.22*w[1]+.87*w[2])*.76;
        triangles.push({a,b,c,depth:a[2]+b[2]+c[2],fill:shaded(face.colour,light)});
      }
    }
    triangles.sort((a,b)=>a.depth-b.depth);
    ctx.lineWidth=.4; ctx.lineJoin="round";
    for (const f of triangles) {
      ctx.fillStyle=f.fill;ctx.strokeStyle=f.fill;ctx.beginPath();
      ctx.moveTo(f.a[0],f.a[1]);ctx.lineTo(f.b[0],f.b[1]);ctx.lineTo(f.c[0],f.c[1]);
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { meshes, colours, referenceGrips };
  root.DuelModels={draw,meshes};
})(typeof globalThis!=="undefined"?globalThis:this);
