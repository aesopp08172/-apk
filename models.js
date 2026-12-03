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

  function shield(mesh) {
    // The starter wooden shield has broad shoulders and a pointed base.
    const center = [9,-11,28];
    const front = unit([.84,-.54,.06]), side = unit([.54,.84,0]), up = cross(front,side);
    const point = (depth,y,z) => add(center,add(mul(front,depth),add(mul(side,y),mul(up,z))));
    const outline = [[0,-13.4],[6.7,-6.7],[9.3,2.2],[9.1,9.1],[7.4,11.2],[-7.4,11.2],[-9.1,9.1],[-9.3,2.2],[-6.7,-6.7]];
    const panel = (d,r) => outline.map(([y,z])=>point(d,r*y,r*z));
    rings(mesh,[panel(-1,1),panel(1.5,1),panel(1.8,.86)],colours.steel,false);
    rings(mesh,[panel(1.51,.87),panel(1.8,.86)],colours.wood);
    for (const y of [-4,0,4]) {
      const z = -11.2+Math.abs(y)*.96;
      rod(mesh,point(1.85,y,z),point(1.85,y,9.5),.27,.27,colours.leather,4);
    }
  }

  function fiona() {
    const c=colours, body=joint("body",[0,0,0]);
    // Crimson Blade Tunic: dark underlayer, blue-grey skirt panels, belted waist.
    loft(body,[[16,-1,0,5.9,8.2],[26,0,0,5.0,7.1],[32,0,0,4.8,6.1],[40,0,0,5.7,8],[43,0,0,4,5.7]],0x566e79);
    loft(body,[[16.5,0,0,6.0,8.3],[18.0,0,0,5.9,8.2]],c.leather);
    loft(body,[[27,0,0,5.4,7.0],[29.4,0,0,5.3,6.9]],c.charcoal);
    loft(body,[[35,1,0,4.9,6.5],[39,1.1,0,5.7,7.1],[41.5,1,0,4.9,6.7]],c.iron);
    rod(body,[5.8,-4.3,39.7],[5.5,4.4,32.6],.85,.85,c.gold,4);
    const head=joint("head",[0,0,42]);
    loft(head,[[41.5,.1,0,2.4,2.5],[44,1,0,2.6,2.7],[47,1.6,0,4.1,4.1],[51,1.4,0,4.4,4.3],[54,0,0,3.3,3.9]],c.skin);
    loft(head,[[49,-.7,0,4.7,4.3],[53,-.6,0,4.7,4.65],[55,-1.0,0,3.3,3.8],[56,-1.6,0,1.2,2.3]],c.hair);
    for (const k of [-1,1]) {
      spike(head,[-1,k*3.7,50],[-2,k*3.9,43],1.9,c.hair);
      rod(head,[5.2,k*.9,49.6],[4.75,k*2.65,49.8],.35,.27,c.darkHair,4);
    }
    rod(head,[-4.3,0,51],[-7.8,.4,45],2.8,2.25,c.darkHair);
    spike(head,[-7.5,.4,45],[-6.5,1.6,41.2],2.3,c.hair);
    const parts=[body,head];
    for (const side of [-1,1]) {
      const y=side*4.4, foot=joint(side<0?"legL":"legR",[0,y,23]);
      loft(foot,[[0,1,y,5,3.1],[2.6,1,y,5.8,3.4],[5,-1.2,y,3.1,2.7],[13,-.4,y,3.1,3],[15,.3,y,3.3,3],[23.5,-.4,y,3.6,3.65]],c.charcoal);
      loft(foot,[[3,-1,y,3.0,2.9],[10,-.4,y,3.3,3],[13.0,0,y,3.65,3.2]],c.iron);
      const ay=side*7.1, arm=joint(side<0?"shield":"weapon",[0,ay,40]);
      rod(arm,[0,ay,40],[.7,side*9.4,33],3.2,2.7,0x536373);
      rod(arm,[.7,side*9.4,33],[5.5,side*10.4,28.8],2.8,1.8,c.steel);
      rod(arm,[5.3,side*10.4,29.1],[7.6,side*10.3,27.4],2.0,1.65,c.leather);
      if (side<0) loft(arm,[[38.6,-.2,ay,4,3.8],[41.4,0,ay,4.4,4.3],[43,0,ay,2.35,2.6]],c.steel);
      if (side<0) shield(arm);
      else {
        const y=10.45;
        rod(arm,[4,y,26.8],[12,y,29.9],.93,.93,c.leather);
        rod(arm,[3.9,y,26.6],[2.5,y,26.2],1.6,1.4,c.gold);
        rod(arm,[11.7,y-3.9,30],[11.7,y+3.9,30],.85,.85,c.gold);
        // Diamond-section longsword with bevels meeting on the central ridge.
        const blade = (x,z,w,h) => [[x,y+w,z],[x,y,z+h],[x,y-w,z],[x,y,z-h]];
        rings(arm,[blade(12,30,2.1,.7),blade(34,36.7,1.6,.55),blade(40,38.6,.08,.08)],c.edge);
      }
      parts.push(foot,arm);
    }
    return parts;
  }

  function chieftain() {
    const c=colours, body=joint("body",[0,0,0]);
    loft(body,[[24,-3,0,8,10],[34,-4,0,10,12],[43,-3.5,0,12,15],[54,0,0,14,19],[63,1,0,12,17],[70,1,0,7,10]],c.fur);
    loft(body,[[27,-4,0,10,12],[35,-4,0,11.2,13.5],[38,-4,0,10.7,13.6]],c.leather);
    loft(body,[[35,-4,0,11.4,13.6],[37,-4,0,11.1,13.8]],c.gold);
    // The hanging leather tabard and diagonal auburn harness break up the red fur.
    rings(body,[
      [[6,-4.3,19],[8.6,-4.3,19],[8.6,4.3,19],[6,4.3,19]],
      [[6,-7.4,35.2],[8.9,-7.4,35.2],[8.9,7.4,35.2],[6,7.4,35.2]]
    ],c.leather);
    const strap=[[5.1,-14.1,59.5],[10.3,-9.3,55.5],[12.8,-2.5,51.8],[12.2,4.2,48.8],[8.0,9.6,44.5],[3.0,11.2,41.5]];
    for (let i=1;i<strap.length;i++) rod(body,strap[i-1],strap[i],1.9,1.9,c.leather,4);
    rod(body,[12.9,-2.1,51.9],[13.2,.1,50.8],2.1,2.1,c.gold,4);
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        spike(body,[-6+i*2,side*(8+i*2),66-i*2],[-15+i*1.6,side*(12+i*2.7),52-i*3],4.5,c.mane);
      }
    }
    rod(body,[-10,0,29],[-18,-1,22],4.0,3.1,c.mane);
    spike(body,[-18,-1,22],[-26,-2,22],3.1,c.tips);
    const head=joint("head",[5,0,63]);
    loft(head,[[58,5,0,6,8],[64,8,0,10,10.8],[71,9,0,10.3,10.4],[77,8,0,7.5,8.2]],c.fur);
    loft(head,[[60.5,15,0,5.5,6.4],[63.4,18,0,7.7,6.6],[67,18,0,7.5,7.2],[69.5,14,0,5,7.4]],c.muzzle);
    loft(head,[[65,23.4,0,2.7,4.5],[68,23.5,0,2.8,5.1]],c.black);
    loft(head,[[71,8,0,10.1,10.5],[74.7,7,0,10.1,10.6],[77.4,6.5,0,7.6,8.9]],0xbfb8a8);
    rod(head,[15,0,75],[19,0,67.8],2.35,1.05,0xd8cbb4,4);
    for (let i=0;i<4;i++) spike(head,[5-i*2.3,0,75-i*.15],[2-i*3.8,0,81-i*.65],3.4,c.tips);
    for (const side of [-1,1]) {
      rod(head,[6,side*7,74],[1,side*12.8,79.7],3.0,2.4,c.fang);
      spike(head,[1,side*12.8,79.7],[-9,side*15.6,83],2.4,c.fang);
      spike(head,[5,side*6.8,75],[1.5,side*12.3,85],4.6,c.mane);
      spike(head,[6.5,side*7.9,75.5],[3.1,side*10.9,82.5],2.35,c.tips);
      rod(head,[17.4,side*5.2,70],[15.1,side*8.6,71.1],.8,.63,c.eye,5);
      spike(head,[20,side*4.7,64.5],[20.4,side*4.8,60.2],.92,c.fang);
      spike(head,[9,side*7.5,65.4],[6.1,side*12.7,58],3.6,c.mane);
    }
    const parts=[body,head];
    for (const side of [-1,1]) {
      const y=side*8.0,leg=joint(side<0?"legL":"legR",[-3,y,34]);
      rod(leg,[-3,y,34],[3,side*9,20],6.8,4.8,c.fur);
      rod(leg,[3,side*9,20],[-3,side*10,9],4.8,3.5,c.iron);
      rod(leg,[-3,side*10,9],[.8,side*10.2,3.6],3.7,4.4,c.mane);
      loft(leg,[[.4,2.7,side*10.1,6.3,4.6],[3.8,2.4,side*10.05,6.5,4.95],[5.3,.4,side*10,4.5,4.3]],c.fur);
      for (const j of [-1,0,1]) spike(leg,[6,side*10+j*2.0,2.8],[10,side*10+j*2.2,1],1.05,c.fang);
      const ay=side*15,arm=joint(side<0?"shield":"weapon",[.2,ay,57.5]);
      rod(arm,[.2,ay,57.5],[4,side*18.0,46],7.1,4.6,c.fur);
      rod(arm,[4,side*18,46],[11.1,side*17.7,38.2],5.1,3.7,c.mane);
      rod(arm,[6.2,side*17.9,43.9],[10.4,side*17.7,39.2],5.1,4.6,c.iron);
      loft(arm,[[55,-.5,ay,7,7.0],[58.7,-.3,ay,8.5,8.2],[62.5,-1,ay,6.2,6.3]],c.iron);
      rod(arm,[-.2,ay,61],[.1,ay,63.6],4.1,2.5,c.steel,5);
      if (side>0) {
        // The broad striking faces run across the haft to read clearly in profile.
        const grip=[11.5,17.8,38.7], tip=[49,17.8,56.3];
        rod(arm,[3.4,17.8,34.8],tip,1.55,1.95,c.wood,7);
        rod(arm,grip,[16.8,17.8,41.25],2.0,2.0,c.charcoal);
        const cap=(x,y,z,w,h) => [[x-5,y-w,z-h],[x+5,y-w,z-h],[x+6,y-w,z+h],[x-5,y-w,z+h]];
        // The four chamfered lobes produce a visibly wider head than the shaft.
        rings(arm,[-1,1].map(k=>cap(47,17.8,56.4,k*8.6,6.7)),c.steel);
        rod(arm,[44.5,17.8,55],[49,17.8,57.1],6.4,6.5,c.iron,6);
        for (const k of [-1,1]) rod(arm,[47,17.8+k*7.9,56.5],[47,17.8+k*10.8,56.5],7.8,7.1,c.iron,6);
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
      const {turn,pitch,reach}=pose(part.name,actor,boss,t,moving);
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

  root.DuelModels={draw};
})(typeof globalThis!=="undefined"?globalThis:this);
