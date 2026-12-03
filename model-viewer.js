// Render the bind-pose meshes used by the game and its GLB exporter.
(() => {
  "use strict";
  const models = [
    { id:"fiona-reference", name:"菲歐娜・參考造型", family:"劍盾戰士", source:"fionaReference", yaw:-.25, pitch:.055 },
    { id:"reference-outfit", name:"白裙銀腰甲", family:"參考造型裝備", source:"fionaReference", joint:"referenceOutfit", yaw:-.29, pitch:.08 },
    { id:"reference-sword", name:"細身長劍", family:"參考造型裝備", source:"fionaReference", joint:"referenceSword", yaw:-1.0, pitch:.08 },
    { id:"eagle-shield", name:"鷹紋盾", family:"參考造型裝備", source:"fionaReference", joint:"referenceShield", yaw:-.54, pitch:.07 },
    { id:"fiona", name:"菲歐娜・傭兵裝", family:"劍盾戰士", source:"fiona", yaw:-0.41, pitch:0.16 },
    { id:"gnoll-chieftain", name:"赤怒酋長", family:"北方廢墟頭目", source:"chieftain", yaw:-0.57, pitch:0.13 },
    { id:"crimson-blade-longsword", name:"傭兵長劍", family:"菲歐娜裝備", source:"fiona", joint:"crimsonBlade", yaw:-1.25, pitch:0.18 },
    { id:"wooden-shield", name:"木盾", family:"菲歐娜裝備", source:"fiona", joint:"woodenShield", yaw:-0.71, pitch:0.09 },
    { id:"crimson-blade-tunic", name:"卡布蘭傭兵束腰服", family:"菲歐娜裝備", source:"fiona", joint:"crimsonTunic", yaw:-0.43, pitch:0.13 },
    { id:"chieftain-hammer", name:"酋長鐵錘", family:"赤怒酋長裝備", source:"chieftain", joint:"chieftainHammer", yaw:-1.17, pitch:0.27 }
  ];
  let canvas = document.querySelector("canvas");
  let renderer;
  try { renderer=ModelLighting.create(canvas); } catch (error) {
    // A WebGL canvas cannot also acquire a 2D context after a driver/compiler failure.
    console.warn("Material preview falling back to Canvas 2D",error);
    const substitute=canvas.cloneNode();canvas.replaceWith(substitute);canvas=substitute;
  }
  const ctx = renderer ? null : canvas.getContext("2d");
  const el = id => document.getElementById(id);
  const select = el("subject");
  const degrees = Math.PI / 180;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const pointers = new Map();
  let vertices = [], faces = [], model, yaw, pitch, zoom;
  let pending = false;
  let focusHead=false, headVertices=[], initialBounds;

  for (const item of models) select.add(new Option(item.name, item.id));

  function selectModel() {
    model = models.find(item => item.id === select.value);
    const mesh = DuelModels.meshes[model.source];
    const parts = model.joint ? mesh.filter(p => p.name === model.joint) : mesh;
    vertices = [];
    faces = [];
    headVertices=[];focusHead=false;
    for (const part of parts) {
      const offset = vertices.length;
      vertices.push(...part.vertices.map(v => v.map((val, i) => val + part.pivot[i])));
      if (part.name==="head" || part.name==="hair") headVertices.push(...part.vertices.map((_,i)=>offset+i));
      const smooth = ModelSurface.normalSampler(part, model.source==="fionaReference");
      for (const face of part.faces) {
        const {a,b,c,normal,colour}=face;
        const normals=[a,b,c].map(i=>smooth(face,i));
        const material=ModelSurface.material(part.name,colour);
        faces.push({a:a+offset, b:b+offset, c:c+offset, normal, colour, normals, material});
      }
    }
    if (!vertices.length) throw new Error("Missing geometry for " + model.id);
    const center = [0,1,2].map(i => {
      const values = vertices.map(v => v[i]);
      return (Math.min(...values) + Math.max(...values)) * .5;
    });
    vertices = vertices.map(v => v.map((value, i) => value - center[i]));
    if (renderer) {
      const packed=[];
      for (const f of faces) {
        const colour=[16,8,0].map(shift=>{
          const c=((f.colour>>shift)&255)/255;
          return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
        });
        [f.a,f.b,f.c].forEach((index,i)=>packed.push(...vertices[index],...f.normals[i],...colour,f.material.metallic,f.material.roughness));
      }
      renderer.upload(packed);
    }
    el("faceView").hidden=!headVertices.length;
    el("family").textContent = model.family;
    el("name").textContent = model.name;
    el("counts").textContent = faces.length.toLocaleString("zh-HK") + " 個三角面";
    resetView();
  }

  function resetView() {
    yaw = model.yaw;
    pitch = model.pitch;
    zoom = 1;
    const fitted=focusHead ? headVertices.map(i=>vertices[i]) : vertices;
    initialBounds=bounds(fitted.map(basis(yaw,pitch)));
    el("faceView").textContent=focusHead?"全身":"面部";
    invalidate();
  }
  function invalidate() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; draw(); });
  }
  function orbit(dx, dy) {
    yaw += dx;
    pitch = clamp(pitch + dy, -85 * degrees, 85 * degrees);
    invalidate();
  }
  function magnify(ratio) {
    zoom = clamp(zoom * ratio, 0.45, 3);
    invalidate();
  }
  function basis(azimuth, elevation) {
    const c = Math.cos(azimuth), s = Math.sin(azimuth);
    const h = Math.cos(elevation), v = Math.sin(elevation);
    return ([x,y,z]) => {
      const radial = c*x+s*y;
      return [s*x-c*y, -v*radial+h*z, h*radial+v*z];
    };
  }
  function bounds(projected) {
    const value = {x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity};
    for (const [x,y] of projected) {
      value.x0 = Math.min(value.x0,x); value.x1 = Math.max(value.x1,x);
      value.y0 = Math.min(value.y0,y); value.y1 = Math.max(value.y1,y);
    }
    return value;
  }
  function draw() {
    if (!model) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const resolution = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w*resolution), height = Math.round(h*resolution);
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width; canvas.height = height;
    }

    const topMargin = Math.max(58, document.querySelector(".caption").offsetHeight + 20);
    const bottomMargin = h < 330 ? 48 : 62;
    const sceneHeight = Math.max(32, h-topMargin-bottomMargin);

    // Fit the default view only; the model retains the same scale while turning.
    const b=initialBounds;
    const baseScale = Math.min((w-26)*.84/Math.max(1,b.x1-b.x0), sceneHeight*.90/Math.max(1,b.y1-b.y0));
    const scale = zoom * baseScale;
    let centerX=(b.x0+b.x1)*.5, centerY=(b.y0+b.y1)*.5;
    const projection=basis(yaw,pitch);
    if (focusHead) {
      const current=bounds(headVertices.map(i=>projection(vertices[i])));
      centerX=(current.x0+current.x1)*.5;centerY=(current.y0+current.y1)*.5;
    }
    const ox=w/2-centerX*scale, oy=topMargin+sceneHeight/2+centerY*scale;
    el("level").value=Math.round(zoom*100)+"%";
    if (renderer) { renderer.draw(yaw,pitch,scale,ox,oy,w,h);return; }
    ctx.setTransform(width/w,0,0,height/h,0,0);
    ctx.clearRect(0,0,w,h);
    const rotated=vertices.map(projection);
    const points = rotated.map(([x,y,d])=>[ox+x*scale,oy-y*scale,d]);
    const ordered = [];
    for (const face of faces) {
      const [nx,ny,nz] = projection(face.normal);
      if (nz < -0.001) continue;
      const a=points[face.a], b=points[face.b], c=points[face.c];
      const diffuse = Math.max(0, -.40*nx + .60*ny + .69*nz);
      const fill = .61 + diffuse*.54;
      const rgb = [16,8,0].map(k=>Math.min(255,Math.round(((face.colour>>k)&255)*fill)));
      ordered.push({a,b,c,depth:a[2]+b[2]+c[2],paint:"rgb("+rgb.join(",")+")"});
    }
    ordered.sort((a,b) => a.depth-b.depth);
    ctx.lineWidth = .48/resolution;
    ctx.lineJoin = "round";
    for (const {a,b,c,paint} of ordered) {
      ctx.beginPath();
      ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); ctx.closePath();
      ctx.strokeStyle = ctx.fillStyle = paint;
      ctx.fill(); ctx.stroke();
    }
    el("level").value = Math.round(zoom*100)+"%";
  }

  const separation = () => {
    const [a,b] = pointers.values();
    return Math.hypot(b.x-a.x,b.y-a.y);
  };
  canvas.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  });
  canvas.addEventListener("pointermove", event => {
    if (!pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    const priorDistance = pointers.size === 2 ? separation() : 0;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pointers.size === 1) {
      orbit((event.clientX-previous.x)*.012, (event.clientY-previous.y)*.009);
    } else if (pointers.size === 2 && priorDistance>1) {
      magnify(separation()/priorDistance);
    }
  });
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
    canvas.addEventListener(name, event => pointers.delete(event.pointerId));
  }
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 15 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    magnify(Math.exp(clamp(-event.deltaY*unit*.0015,-1,1)));
  },{passive:false});
  canvas.addEventListener("keydown", event => {
    const actions = {
      ArrowLeft: () => orbit(-10*degrees,0), ArrowRight: () => orbit(10*degrees,0),
      ArrowUp: () => orbit(0,8*degrees), ArrowDown: () => orbit(0,-8*degrees),
      "+": () => magnify(1.2), "=": () => magnify(1.2), "-": () => magnify(1/1.2), Home: resetView
    };
    if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
  });
  el("faceView").onclick=()=>{focusHead=!focusHead;resetView()};
  el("minus").onclick = () => magnify(1/1.2);
  el("plus").onclick = () => magnify(1.2);
  el("reset").onclick = resetView;
  select.onchange = selectModel;
  new ResizeObserver(invalidate).observe(canvas);
  selectModel();
})();
