// Surface metadata shared by the reference-model viewer and glTF exporter.
(function (root) {
  "use strict";

  const palettes = new Map();
  function palette(name, hexes, metallic, roughness) {
    hexes.forEach((hex, index) => palettes.set(hex, {
      name: hexes.length > 1 ? name + " " + (index + 1) : name,
      metallic, roughness
    }));
  }

  palette("Ivory satin", [0xf2eee9,0xe1e4e2,0xe7e8e5,0xf4f0eb,0xf9f5ef,0xe0e3e2,0xd7d9d8,
    0xe7e7e2,0xf3f1e9,0xdcdedc,0xe8e9e3,0xf6f3eb,0xd7dcd9,0xe4e7e3,0xf3f1eb,0xf7f3ed], 0, .61);
  palette("Blue-steel corset panel", [0x50647b,0x65798f,0x5b7087,0x76899b,0x586a81], .69, .43);
  palette("Silver hardware", [0xc8d1d4,0xcad1d1,0xa9bbc7,0xc8d2d5,0x939fb1,0xf0efeb,0x737f94,0x566176], .86, .35);
  palette("Woven trim", [0xe0e1da], .12, .63);
  palette("Corset lacing", [0x31343e], 0, .76);
  palette("Rim and eagle gilding", [0xb8893b,0xe2b65d,0xf4d68d,0x866029,0x795731,
    0x765b33,0x644522,0xe2b858,0xa67734,0xf4d685], .84, .33);
  palette("Deep blue shield enamel", [0x17264e,0x121d3f], .27, .35);
  palette("Shield backing", [0x34404a], .65, .59);
  palette("Wrapped grip", [0x614635,0x392e30,0x6b5543], 0, .70);
  palette("Polished steel", [0xc3cbd1,0x98a4ac,0x6b7983,0x98a4ae,0xd6dde1,0xa2afb6,0x75848e,0x586973,0x81919a], .91, .24);
  palette("Skin", [0xf3cabb,0xdfab9a,0xecc1b0,0xc49789,0xc29789], 0, .54);
  palette("Platinum hair", [0xe3d0a5,0xe4d3ad,0xe7d8b7,0xdfcfaa,0xd4c29f,0xe9dabb,0xe4d2ac,0xf2e5c8,0xeaddba], 0, .43);
  palette("Eye", [0x354b59,0x6790a2,0x2a3641,0xfff8e8,0xe9e5db], 0, .25);
  palette("Lip", [0xac606e,0xc57886,0x90676b], 0, .44);
  palette("Forged steel", [0x53616a,0x9caaad,0xe3ded0,0x657076,0x9d9d90,0x424548,0x59646a,0x444a4d,
    0x535b60,0x424a4e,0xdde1db,0xb6c2c6,0x788b97,0x8497a0,0xb8c5c9,0xe0e4df,0xb7c5c8,0x8999a1,0xb3bfc3,0xdce1de], .68, .44);
  palette("Brass detailing", [0xc7985d,0x997d4e,0xd2b283], .76, .39);

  function material(part, hex) {
    const known = palettes.get(hex);
    if (known) return known;
    const defaults = {
      head: ["Face", 0, .54], hair: ["Hair", 0, .42],
      body: ["Skin", 0, .58], legL: ["Leg", 0, .60], legR: ["Leg", 0, .60],
      weapon: ["Right arm", 0, .58], shield: ["Left arm", 0, .58],
      referenceOutfit: ["Cloth", 0, .81], referenceSword: ["Sword", .84, .31],
      referenceShield: ["Shield", .69, .48]
    };
    const [base, metallic, roughness] = defaults[part] || [part, 0, .74];
    return {name:base + " #" + hex.toString(16).padStart(6, "0"), metallic, roughness};
  }

  // Only vertices shared by a soft anatomical surface are averaged.
  // The crease threshold preserves hair tips, eyelid edges, and soles.
  // Separate rigid pieces and overlaid facial details keep independent normals.
  function normalSampler(part, smooth) {
    const curved = ["head", "hair", "body", "referenceOutfit", "legL", "legR", "shield", "weapon"];
    if (!smooth || !curved.includes(part.name)) return face => face.normal;
    const adjacency = part.vertices.map(() => []);
    const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    for (const f of part.faces) {
      const indices = [f.a,f.b,f.c];
      // Angle weighting avoids shading bias from fan triangulation of a cap.
      for (let i=0; i<3; i++) {
        const p = part.vertices[indices[i]], a = part.vertices[indices[(i+1)%3]], b = part.vertices[indices[(i+2)%3]];
        const u = a.map((v,j) => v-p[j]), v = b.map((n,j) => n-p[j]);
        const cosine = dot(u,v) / (Math.hypot(...u)*Math.hypot(...v) || 1);
        adjacency[indices[i]].push({normal:f.normal, weight:Math.acos(Math.max(-1,Math.min(1,cosine)))});
      }
    }
    return (face, index) => {
      let x=0, y=0, z=0;
      for (const {normal:n,weight} of adjacency[index]) {
        if (dot(n,face.normal)<.67) continue;
        x+=n[0]*weight; y+=n[1]*weight; z+=n[2]*weight;
      }
      const length=Math.hypot(x,y,z);
      return length > 1e-8 ? [x/length,y/length,z/length] : face.normal;
    };
  }
  const api={material,normalSampler};
  if (typeof module !== "undefined" && module.exports) module.exports=api;
  root.ModelSurface=api;
})(typeof globalThis !== "undefined" ? globalThis : this);
