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
      model.faces.push({a,b,c,colour,normal});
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

  const meshes={fiona:fiona(),chieftain:chieftain()};
  const shadow={fiona:[12,5],chieftain:[21,9]};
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

  if (typeof module !== "undefined" && module.exports) module.exports = { meshes, colours };
  root.DuelModels={draw,meshes};
})(typeof globalThis!=="undefined"?globalThis:this);
