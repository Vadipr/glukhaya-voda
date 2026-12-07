'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const {machineHall,workshop,workshopFixtures,pumpRotor}=require('./machine_hall.cjs');
const {corridorDetails,steelDoor}=require('./corridor.cjs');
const {medicalCase}=require('./medical_case.cjs');
const crawlerFall=require('./crawler_fall.cjs');
const {drawCreature}=require('./creature_models.cjs');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '../..'));
const scripts = [
  'src/rendering/render.js', 'src/world/props.js', 'godot/tools/hero_model.cjs',
  'src/characters/creature.js', 'src/world/station.js', 'src/ui/cinema.js'
];
const code = scripts.map(name => {
  const script = fs.readFileSync(name, 'utf8');
  if (name.endsWith('/creature.js')) return script
    .replace('const pose=bodyPose(enemy,y), start=mesh.data.length;', 'const pose=bodyPose(enemy,y), start=mesh.data.length, fall=enemy.fall;')
    .replace('const shoulders=lerp(upper,[-.056,.155,-.445],collapse);','const shoulders=fall?.shoulders??lerp(upper,[-.056,.155,-.445],collapse);')
    .replace('const pelvisY=mix(.037,.73+limp*.062,stand*(1-collapse));','const pelvisY=fall?.pelvis[1]??mix(.037,.73+limp*.062,stand*(1-collapse));')
    .replace('[0,pelvisY,-.063]','fall?.pelvis??[0,pelvisY,-.063]')
    .replace('    tube(pelvis,[0,pelvisY+.177,-.067],.142,.194,trousers,8);',
      '    const torsoAnchor=(h,z)=>fall?pelvis.map((v,i)=>v+(shoulders[i]-v)*h/.63):[0,pelvisY+h,z];\n'+
      '    tube(pelvis,torsoAnchor(.177,-.067),.142,.194,trousers,8);')
    .replaceAll(/\[0,pelvisY\+\.(171|293|273|253|305),(-\.\d+)\]/g,'torsoAnchor(.$1,$2)')
    .replace('const edge=(angle,r,h)=>[Math.cos(angle)*r,h+pelvisY-.037,-.069+Math.sin(angle)*r];',
      'const edge=(angle,r,h)=>{\n'+
      '        if(!fall) return [Math.cos(angle)*r,h+pelvisY-.037,-.069+Math.sin(angle)*r];\n'+
      '        const [x,y,z]=torsoAnchor(h-.037,0);\n'+
      '        const dy=shoulders[1]-pelvis[1], dz=shoulders[2]-pelvis[2], span=Math.hypot(dy,dz)||1;\n'+
      '        return [x+Math.cos(angle)*r,y-Math.sin(angle)*r*dz/span,z+Math.sin(angle)*r*dy/span];\n'+
      '      };')
    .replace('const head=[mix(', 'const head=fall?.head??[mix(')
    .replace('const headPitch=mix(', 'const headPitch=fall?.pitch??mix(')
    .replace('    for(const side of [-1,1]) {\n      const beat=', '    for(const side of [-1,1]) {\n      const sidePoint=p=>[p[0]*side,p[1],p[2]];\n      const beat=')
    .replace('const knee=lerp(lerp(', 'const knee=fall?sidePoint(fall.knee):lerp(lerp(')
    .replace('const heel=lerp(lerp(', 'const heel=fall?sidePoint(fall.heel):lerp(lerp(')
    .replace('tube([side*.107,pelvisY+.127-standingBlend*.105,-.008],knee,',
      'tube(fall?[side*.107,pelvisY,pelvis[2]]:[side*.107,pelvisY+.127-standingBlend*.105,-.008],knee,')
    .replace('const elbow=lerp(lerp(', 'const elbow=fall?sidePoint(fall.elbow):lerp(lerp(')
    .replace('const hand=lerp(lerp(', 'const hand=fall?sidePoint(fall.hand):lerp(lerp(')
    .replace('      drawHand(mesh,point,hand,side);','      enemy.rig?.limbs.push({side,knee,heel,elbow,hand});\n      drawHand(mesh,point,hand,side);')
    .replace('    const roll=pose.roll+hesitation*.13;',
      '    const roll=pose.roll+hesitation*.13;\n'+
      '    if(enemy.rig) Object.assign(enemy.rig,{pelvis,shoulders,head,roll,yaw,headYaw,headPitch,origin:[x,pose.y,z]});');
  if (name.endsWith('/cinema.js')) return script
    .replace('[4.32,26.12]', '[4.32,26.31]')
    .replace('{at:0,eye:[11.64,1.82,28.77],target:[11.49,1.21,31.25],edge:[0,0,0],fov:41}',
      '{at:0,eye:[10.93,2.13,33.93],target:[7.43,1.11,34.02],edge:[0,0,0],fov:50}')
    .replace('{at:2.26,eye:[11.86,.68,32.40],target:[10.85,.03,33.16],edge:[0,0,0],fov:48,hideHero:true}',
      '{at:2.26,eye:[10.78,.74,33.64],target:[9.06,.07,33.85],edge:[-1.72,.47,.40],targetEdge:[-3.18,.62,.34],fov:49,hideHero:true}')
    .replace('{at:5.31,eye:[10.08,1.50,34.35],target:[7.63,.65,34.46],edge:[0,0,0],fov:49}',
      '{at:5.31,eye:[7.93,1.47,34.51],target:[5.84,.68,34.08],edge:[-.18,.06,.02],fov:45,hideHero:true}')
    .replace('[11.33,31.44]', '[9.07,33.78]')
    .replace('[10.68,32.39]', '[8.93,33.84]');
  if (!name.endsWith('/station.js')) return script;
  return script
    .replace('          gateSign(m,opening,key);','')
    .replace('    m.floor(26,-.16,12,34,73,paint.lake,7);','')
    .replace('fixture(m,-4.25,4.32,8.4,.30,true);','fixture(m,-4.25,4.32,8.4,.30,false);')
    .replace('    m.floor(-14.69,.016,38.25,.61,1.93,paint.teal,7);','')
    .replace('m.floor(x,.008,z,size*(1+random()*3),size,[.235,.259,.25],7);',
      'm.floor(x,.008,z,size*(1+random()*3),size,[.204,.213,.194],2);')
    .replace('return {shots,shotAt,build,visible', 'return {roofLevel,ground,carcass,wallCollisions,obstacles,shots,shotAt,build,visible')
    .replace("if(key==='store'&&height>1)", "if((key==='store'||key==='pump')&&height>1)")
    .replace("const bottom=key==='stairs'||key==='basement' ? bed:0;",
      "const corridor=['a','b','c'].includes(key);\n    const bottom=key==='stairs'||key==='basement' ? bed:0;")
    .replace("put((a+b)/2,bottom+height/2,edge.at,b-a,height,.19,paint.wall);",
      "put((a+b)/2,bottom+height/2,edge.at,b-a,height,corridor?.218:.19,corridor?[.40,.359,.289]:paint.wall,corridor?20:13);\n"+
      "        if(corridor) {\n"+
      "          const dado=Math.min(1.11,height);\n"+
      "          put((a+b)/2,bottom+dado/2,edge.at,b-a,dado,.232,[.246,.258,.204],21);\n"+
      "          put((a+b)/2,bottom+.067,edge.at,b-a,.134,.251,[.126,.101,.076],23);\n"+
      "          continue;\n        }")
    .replace('put(v,sill+1.10,edge.at,.129,2.20,.27,paint.rust,4)',
      'put(v,sill+1.10,edge.at,.129,2.20,.27,corridor?[.178,.122,.080]:paint.rust,corridor?23:4)')
    .replace('put(middle,sill+2.21,edge.at,to-from+.14,.12,.27,paint.rust,4)',
      'put(middle,sill+2.21,edge.at,to-from+.14,.12,.27,corridor?[.178,.122,.080]:paint.rust,corridor?23:4)')
    .replace('edge.at,to-from,top-header,.18,paint.wall);',
      'edge.at,to-from,top-header,.18,corridor?[.40,.359,.289]:paint.wall,corridor?20:13);')
    .replace('[.225,.237,.213],13);\n    return m;', 'corridor?[.31,.282,.233]:[.225,.237,.213],corridor?20:13);\n    return m;')
    .replace("ground(key,m,[.32,.333,.303]);",
      "m.floor((a+b)/2,0,(c+d)/2,b-a+.10,d-c+.10,[.262,.211,.155],22);")
    .replace(/    for\(let i=0,x=left\+\.13;[\s\S]*?\n    \}\n/,
      "    for(let x=left;x<right-.05;x+=1.02) for(let z=near;z<far-.05;z+=.91) {\n"+
      "      const w=Math.min(1.02,right-x), d=Math.min(.91,far-z);\n"+
      "      m.floor(x+w*.5,.014,z+d*.5,w-.021,d-.021,[.245,.258,.233],23);\n"+
      "      for(const side of [.065,w-.065]) m.box(x+side,.017,z+d*.5,.028,.009,.031,iron,4);\n"+
      "    }\n")
    .replace('const boards=[[.32,.237,.16],[.27,.20,.14],[.35,.27,.19],[.24,.185,.135]];',
      'const boards=[[.23,.26,.23],[.28,.31,.277],[.23,.28,.25],[.25,.285,.255]];')
    .replace('wood=[.25,.188,.132], trim=[.17,.119,.087]','wood=[.25,.286,.247], trim=[.165,.196,.163]')
    .replace(',.042,.51,.68,paint.wood,4)',',.042,.51,.68,paint.iron,23)')
    .replace(/      m.floor\(0,.01,23.36,[^\n]*\n/,'')
    .replace(/      for\(const x of \[-13.37,13.39\]\) \{[\s\S]*?\n      \}\n/,'')
    .replace(/    for\(const z of \[27.6,33.2,39,45.2,51\]\) \{[^}]*\}\n/,'')
    .replace('[6.43,8.56,28.92,32.19,0,1.66],[1.04,3.06,28,30.50,0,1.66]',
      '[7.02,10.06,28.58,33.03,0,2.07],[.42,3.55,29.20,31.14,0,1.66]')
    .replace('[6.83,8.2,34.60,35.38,0,.39]', '[5.02,6.31,34.04,34.89,0,.39]')
    // Keep the walkways and floor markings, excluding the obsolete overhanging rail runs.
    .replace(/      for\(const offset of \[2\.28,2\.54\]\) \{[\s\S]*?\n      \}\n/, '')
    .replace(/    const back=key==='b'\?b:a, middle=\(a\+b\)\/2;[\s\S]*?(?=    if\(key==='b'\) \{)/,'')
    .replace('x:3.40,y:1.04,z:19.2,reach:[2.85,19.2]', 'x:4.00,y:.84,z:15.40,reach:[3.32,15.40]')
    .replace('    m.box(.91,1.11,12.45,.12,2.22,1.22,paint.teal,4);\n','')
    .replace('      for(const opening of openings) {\n','      for(const opening of openings) {\n        if(opening.open) continue;\n')
    .replace(/^[ \t]*fixture\(m,(?:\.62|8\.77|4\.24|8\.71|8\.21|-11\.63),[^\n]*\n/gm,'')
    .replace('m.box(x,y+.009,z,.153,.045,1.54,[.42,.47,.39],4);',
      'm.box(x,y+.009,z,.153,.045,1.54,[.42,.47,.39],4);\n' +
      '    for(const dz of [-.61,.61]) m.box(x,y+.137,z+dz,.088,.18,.072,iron,4);')
    .replace('m.box(3.99,1.457,49.18','m.box(3.66,1.457,49.18')
    .replace('m.box(4.019,1.47,49.20','m.box(3.689,1.47,49.20')
    .replace('m.box(x,y,41.812','m.box(x,y,41.877')
    .replace('m.box(x,y+.095-i*.039,41.801','m.box(x,y+.095-i*.039,41.866')
    .replace('const text=plaque[other], size=Math.min(.062,1.86/(text.length*3.92));',
      "const text=plaque[other], columns=[...text].reduce((total,letter)=>total+glyphs[letter][0].length+1,-1);\n" +
      "    const size=Math.min(.062,1.48/columns), span=size*columns;\n" +
      "    const separateIcon=!['entry','yard'].includes(other), textCenter=middle-(separateIcon?.235:0);\n" +
      "    const iconCenter=middle+span*.5+.075;")
    .replace('Math.max(1.02,text.length*size*4+.19)', 'Math.max(1.02,span+(separateIcon?.72:.24))')
    .replace('gatePoint(gate,middle,gate.at+towards*.205,sill+2.52)',
      'gatePoint(gate,textCenter,gate.at+towards*.205,sill+2.52)')
    .replaceAll('middle+.75,gate.at+towards', 'iconCenter,gate.at+towards')
    .replace('middle+.65+d,gate.at+towards','iconCenter+d,gate.at+towards')
    .replace("const center=middle+(other==='pump'?.99:.83);", 'const center=iconCenter;');
}).join('\n');
const { Retro, Props, Hero, Crawler, Station, Cinema } = vm.runInNewContext(
  code + '\n({Retro,Props,Hero,Crawler,Station,Cinema})'
);

const doc = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [] }],
  nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
const chunks = [];
let offset = 0;
function view(buffer, target) {
  const index = doc.bufferViews.length;
  doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buffer.length, target });
  chunks.push(buffer);
  offset += buffer.length;
  return index;
}
function accessor(bufferView, byteOffset, count, componentType, type, extra = {}) {
  const index = doc.accessors.length;
  doc.accessors.push({bufferView, byteOffset, count, componentType, type, ...extra});
  return index;
}
function addMesh(name, mesh, motionFrames=[]) {
  if (!mesh?.data.length) return;
  for (const frame of motionFrames) {
    if(frame.data.length!==mesh.data.length) throw Error(`Animation changed mesh topology: ${name}`);
  }
  const vertices = [], sources = [], indices = [], vertexIds = new Map();
  const samples = motionFrames.length ? [mesh,...motionFrames] : [];
  function sameTrack(a,b) {
    return samples.every(({data})=>{
      for(let j=0;j<6;j++) if(Math.fround(data[a+j])!==Math.fround(data[b+j])) return false;
      return true;
    });
  }
  for (let i = 0; i < mesh.data.length; i += 10) {
    const xyz = mesh.data.slice(i, i + 10);
    const key = xyz.map(value => Math.round(value * 10000)).join('/');
    const candidates = vertexIds.get(key)??[];
    let vertex = candidates.find(index=>sameTrack(i,sources[index]));
    if (vertex===undefined) {
      vertex = vertices.length;
      vertices.push(xyz);
      sources.push(i);
      candidates.push(vertex);
      vertexIds.set(key,candidates);
    }
    indices.push(vertex);
  }
  const bytes = Buffer.alloc(vertices.length * 28);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const [i, vertex] of vertices.entries()) {
    for (let j = 0; j < 6; j++) bytes.writeFloatLE(vertex[j], i * 28 + j * 4);
    for (let axis = 0; axis < 3; axis++) {
      const value = bytes.readFloatLE(i * 28 + axis * 4);
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
    for (let j = 0; j < 3; j++) bytes[i * 28 + 24 + j] = Math.round(Math.max(0, Math.min(1, vertex[j + 6])) * 255);
    bytes[i * 28 + 27] = Math.round(255 * vertex[9] / 31);
  }
  const vertexView = view(bytes, 34962);
  doc.bufferViews[vertexView].byteStride = 28;
  const indexView = view(Buffer.from(Uint32Array.from(indices).buffer), 34963);
  const color = accessor(vertexView, 24, vertices.length, 5121, 'VEC4', { normalized: true });
  const primitive = {
    attributes: {
      POSITION: accessor(vertexView, 0, vertices.length, 5126, 'VEC3', {min,max}),
      NORMAL: accessor(vertexView, 12, vertices.length, 5126, 'VEC3'), COLOR_0: color
    },
    indices: accessor(indexView, 0, indices.length, 5125, 'SCALAR')
  };
  if (motionFrames.length) {
    primitive.targets=motionFrames.map(frame=>{
      const target={};
      for (const [channel,start] of [['POSITION',0],['NORMAL',3]]) {
        const delta=Buffer.alloc(vertices.length*12);
        const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
        for(let vertex=0;vertex<vertices.length;vertex++) for(let axis=0;axis<3;axis++) {
          const index=sources[vertex]+start+axis;
          const value=Math.fround(frame.data[index]-mesh.data[index]);
          delta.writeFloatLE(value,vertex*12+axis*4);
          min[axis]=Math.min(min[axis],value);
          max[axis]=Math.max(max[axis],value);
        }
        target[channel]=accessor(view(delta,34962),0,vertices.length,5126,'VEC3',{min,max});
      }
      return target;
    });
  }
  doc.scenes[0].nodes.push(doc.nodes.length);
  doc.nodes.push({ name, mesh: doc.meshes.length });
  doc.meshes.push({ name, primitives: [primitive], ...(motionFrames.length?{weights:motionFrames.map(()=>0)}:{}) });
}
function bake(name, generate) {
  const mesh = new Retro.Mesh();
  generate(mesh);
  addMesh(name, mesh);
}
function drawNativeCrawler(mesh,enemy,time,rummage=0) {
  const rig={limbs:[]};
  Crawler.draw(new Retro.Mesh(),{...enemy,rig},time,rummage);
  drawCreature(mesh,rig,enemy);
}
// Solid furnishings added to the native station. Paper, loose items and decals stay non-solid.
const furnitureColliders = [
  [-6.13,-5.47,10.66,11.34,0,.84], [4.06,4.74,11.26,11.94,0,.84], [5.16,5.84,8.41,9.09,0,.84],
  [-3.23,-2.75,16.42,16.84,.85,.31]
];
Object.assign(Station.spot,{first:machineHall.first,carcass:machineHall.carcass,pipe:machineHall.pipe,engineerNote:machineHall.note});
Station.spot.ceiling[0]={x:14.07,z:40.45,yaw:0,patrol:[[14.05,40.45],[14.09,44.2],[14.62,41.6],[14.10,37.05]]};
Object.assign(Station.ammoCaches.find(cache=>cache.id==='pump'),{x:.43,z:33.92,reach:[.94,33.92]});
const stationMeshes = Station.build();
const entry=stationMeshes.entry.props, windowX=-2.71, windowZ=13.558;
entry.box(windowX,2.29,windowZ,1.62,1.39,.077,[.19,.224,.205],23);
for(const x of [-.39,.39]) for(const y of [-.31,.31]) {
  entry.box(windowX+x,2.29+y,windowZ+.043,.737,.575,.025,[.50,.57,.53],5);
}
for(const x of [-.80,0,.80]) entry.box(windowX+x,2.29,windowZ+.059,.057,1.40,.039,[.309,.302,.242],4);
for(const y of [-.67,0,.67]) entry.box(windowX,2.29+y,windowZ+.059,1.62,.056,.043,[.309,.302,.242],4);
entry.box(windowX,1.58,windowZ+.10,1.70,.071,.247,[.257,.273,.228],23);
furnitureColliders.push(...corridorDetails(stationMeshes));
stationMeshes.pump.props=workshop(Retro,Station);
stationMeshes.pump.power=workshopFixtures(Retro,Station,stationMeshes.pump.props);
// These housings touch the ceiling shell and retain an emissive insert for restored power.
const mountedLights = {
  entry:[[.4,16.45]],
  a:[-11,-3.65,3.65,11].map(x=>[x,23.41]),
  b:[29.2,38.2,47.5].map(z=>[14.06,z]),
  c:[29.2,38.5,47.5].map(z=>[-14.06,z]),
  dining:[[5.2,39.6],[9.6,41.2]], store:[[19.21,41.03]],
  pharmacy:[[8.21,48.20],[7.5,53.42]], stairs:[[-10.4,44.25]],
  basement:[[-1.81,44.23]]
};
const fixtures=[];
for (const [room, lights] of Object.entries(mountedLights)) {
  const {props}=stationMeshes[room];
  const power=room==='store' ? stationMeshes.store.power : new Retro.Mesh();
  const roof=Station.roofLevel(room)-.02;
  for (const [x,z] of lights) {
    const yaw=room==='b'||room==='c' ? Math.PI/2 : 0;
    props.box(x,roof-.056,z,1.32,.132,.36,[.203,.212,.185],13,yaw);
    props.box(x,roof-.134,z,1.16,.057,.247,[.42,.45,.39],4,yaw);
    power.box(x,roof-.167,z,1.10,.018,.213,[.62,.47,.29],5,yaw);
    fixtures.push({room,at:[x,roof-.22,z]});
  }
  stationMeshes[room].power=power;
}
for(const [x,z] of machineHall.lights) fixtures.push({room:'pump',at:[x,Station.roofLevel('pump')-.45,z]});
const supports = [];
for (const cache of Station.ammoCaches) {
  if (!['entry','pump','hall','basement'].includes(cache.id)) continue;
  const {x,y,z,area}=cache;
  const mesh=stationMeshes[area].props;
  const floor=Station.heightAt(x,z);
  const height=Math.max(.15,y-floor-.095);
  const width=cache.id==='entry'?.27:.45;
  for (const dx of [-width*.39,width*.39]) for (const dz of [-.155,.155]) {
    mesh.box(x+dx,floor+height*.5,z+dz,.052,height,.063,[.215,.185,.151],4);
  }
  mesh.box(x,floor+height*.27,z+.155,width,.071,.061,[.27,.20,.15],4);
  mesh.box(x,floor+height,z,width,.09,.38,[.25,.211,.172],4);
  supports.push([x-width*.5,x+width*.5,z-.19,z+.19,floor,height+.08]);
}
for (const [key, room] of Object.entries(stationMeshes)) {
  for(const mesh of [room.props,room.full,room.power]) {
    if(!mesh) continue;
    for(let i=0;i<mesh.data.length;i+=10) {
      if(mesh===room.power&&mesh.data[i+9]===5) mesh.data[i+9]=28;
      if(key!=='yard'&&(mesh.data[i+9]===14||mesh.data[i+9]===22||mesh.data[i+9]===23&&mesh.data[i+4]>.96&&mesh.data[i+1]<.026)) {
        mesh.data[i+6]=.238;
        mesh.data[i+7]=.254;
        mesh.data[i+8]=.226;
        mesh.data[i+9]=25;
      }
      if(mesh.data[i+9]!==8) continue;
      const tone=Math.max(.15,mesh.data[i+6]*.85);
      mesh.data[i+6]=tone*.89;
      mesh.data[i+7]=tone*1.07;
      mesh.data[i+8]=tone*.89;
      mesh.data[i+9]=23;
    }
  }
  for (const kind of ['props','full','power']) addMesh(key + '_' + kind, room[kind]);
}
const lower=require("./basement_floor.cjs")(Retro,addMesh);
const hero = { x: 0, y: 0, z: 0, yaw: 0, light: true };
for (const [motion, frames] of Object.entries({ idle: 1, walk: 10, injured: 8, injured_run: 8, injured_idle: 1, pistol_low: 1, pipe_low: 1, pistol_walk: 10, pipe_walk: 10, aim: 5, aim_high: 5, pipe: 8 })) {
  for (let i = 0; i < frames; i++) {
    const phase = i * Math.PI * 2 / frames;
    const pose = { ...Hero.createMotion(true), time: i / 12, phase };
    if (['walk','injured','injured_run','pistol_walk','pipe_walk'].includes(motion)) pose.walk = 1;
    if (motion.startsWith('injured')) pose.critical = 1;
    if (motion === 'injured_run') pose.run = .70;
    if (motion === 'aim' || motion === 'aim_high') {
      pose.gun = 1;
      pose.recoil = Math.max(0,1-i*.25);
      pose.aimPoint = motion === 'aim_high' ? [0,2.95,4] : [0,.82,4];
    }
    if (motion.startsWith('pistol_')) pose.gun = .37;
    if (motion === 'pipe_low' || motion === 'pipe_walk') pose.pipe = .60;
    if (motion === 'pipe') { pose.pipe = 1; pose.swing = i / (frames - 1); pose.readyPipe = i===0; }
    bake('hero_' + motion + '_' + i, mesh => Hero.draw(mesh, hero, pose, false));
  }
}
const storyKeys={}, handPoses={};
function sequence(id,frames) {
  const poses=frames.map(([time,pose])=>{
    const mesh=new Retro.Mesh();
    const hands=Hero.draw(mesh,hero,{...Hero.createMotion(true),time,...pose},false);
    (handPoses[id]??=[]).push(hands.rightHand);
    return mesh;
  });
  storyKeys[id]=frames.map(([t])=>t);
  addMesh('scene_actor_'+id,poses[0],poses.slice(1));
}
const {grip:ready,axis:ahead}=Hero.pipeReady;
for(const [id,keys] of Object.entries({
  pipe_thrust:[[0,ready,ahead],[.18,[.20,.19,.09],[-.17,.22,1]],[.27,[.18,.19,.07],[-.12,.14,1]],
    [.39,[.09,.29,.43],[-.08,.12,1]],[.45,[.08,.28,.44],[-.07,.10,1]],[.63,[.15,.22,.23],ahead],[.75,ready,ahead]],
  pipe_overhead:[[0,ready,ahead],[.18,[.20,.19,.09],[-.17,.22,1]],[.33,[.14,.55,.18],[-.13,.97,.18]],
    [.46,[.11,.69,.08],[-.22,.75,-.72]],[.54,[.09,.68,.06],[-.15,.60,-.81]],
    [.62,[.08,.55,.29],[-.11,.77,.65]],[.70,[.07,.28,.43],[-.13,-.09,1]],[.80,[.07,.12,.40],[-.15,-.55,.84]],
    [1.01,[.14,.18,.23],ahead],[1.17,ready,ahead]]
}))sequence(id,keys.map(([t,grip,axis])=>[t,{pipe:1,pipeStrike:{grip,axis},push:id==='pipe_thrust'&&t>=.39&&t<=.45?.20:0}]));
sequence('cough',[[0,0,0],[.12,.08,.56],[.23,.16,1],[.31,.33,1],[.41,.14,1],
  [.49,.30,1],[.61,.14,.95],[.72,.05,.53],[.83,0,0]]
  .map(([t,lean,cover])=>[t,{cough:{lean,cover}}]));
sequence('amp_take',[[0,{}],[.55,{inspect:.44,handTarget:[.07,1.0675,.42],grip:.65}],
  [1.05,{inspect:.67,handTarget:[.07,1.0675,.42]}],[1.60,{inspect:.29,handTarget:[.11,1.15,.27]}],
  [2.15,{inspect:.13,handTarget:[.10,1.25,.25]}],[5.8,{inspect:.13,handTarget:[.10,1.25,.25]}]]);
sequence('radio_message',[[0,{handTarget:[.21,.97,.05]}],[.48,{handTarget:[.20,1.18,.22]}],
  [1.05,{handTarget:[.13,1.55,.19]}],[2.5,{handTarget:[.13,1.54,.18]}]]);
const deathKeys=[0,.12,.43,.78,1.05,1.28,1.53,1.81,2.13,2.44,2.74,2.94,3.19,3.45,3.72,3.93,4.12,4.4];
for(const id of ['death','death_cut']){
  const poses=deathKeys.map(time=>{
    const mesh=new Retro.Mesh();
    Hero.draw(mesh,hero,{...Hero.createMotion(true),death:time,headless:id==='death_cut'},false);
    return mesh;
  });
  addMesh('scene_actor_'+id,poses[0],poses.slice(1));
}
bake('hero_detached_head',mesh=>Hero.drawHead(mesh));
const reloadSteps=[
  [.37,[.07,.23,.30],0,false],[.52,[.025,.20,.31],.34,false],
  [.61,[.084,.12,.33],.76,true],[.58,[.12,.025,.26],1,true],
  [.58,[.095,.055,.33],1,true],[.57,[.073,.143,.34],1,true],
  [.56,[.089,.232,.36],1,true],[.62,[.077,.292,.32],1,false],
  [.67,[-.015,.374,.34],.88,false],[.55,[-.006,.311,.38],.62,false],
  [.37,[.07,.23,.30],0,false],
];
function reloadMesh([gun,left,work,clip], time, movement={}) {
  const mesh=new Retro.Mesh();
  Hero.draw(mesh,hero,{...Hero.createMotion(true),time,gun,reload:{left,work,clip},...movement},false);
  return mesh;
}
const reloadMeshes=reloadSteps.map((pose,i)=>reloadMesh(pose,i/12));
const reloadGait=[0,1].flatMap(run=>Array.from({length:10},(_,i)=>
  reloadMesh(reloadSteps[0],0,{walk:1,run,phase:i*Math.PI*2/10})));
addMesh('hero_reload',reloadMeshes[0],[...reloadMeshes.slice(1),...reloadGait]);
const aimFrames=12;
for(const stance of ['aim','aim_high','pipe']) for(const back of [0,1]) for(let i=0;i<aimFrames;i++) {
  const pose={...Hero.createMotion(true),phase:i*Math.PI*2/aimFrames,walk:1,back,gun:Number(stance!=='pipe'),
    pipe:Number(stance==='pipe'),readyPipe:stance==='pipe',
    aimPoint:stance==='aim_high'?[0,2.95,4]:[0,.82,4]};
  bake('hero_'+stance+'_step_'+(back?'back_':'')+i,mesh=>Hero.draw(mesh,hero,pose,false));
}
const runFrames=Array.from({length:24},(_,index)=>{
  const mesh=new Retro.Mesh();
  const t=index/24;
  Hero.draw(mesh,hero,{...Hero.createMotion(true),time:t,phase:t*Math.PI*2,walk:1,run:1},false);
  return mesh;
});
const runRest = new Retro.Mesh();
Hero.draw(runRest,hero,Hero.createMotion(true),false);
const walkSamples=12;
const walkingFrames=[0,1].flatMap(back=>Array.from({length:walkSamples},(_,i)=>{
  const mesh=new Retro.Mesh();
  const t=i/walkSamples;
  Hero.draw(mesh,hero,{...Hero.createMotion(true),time:t,phase:t*Math.PI*2,walk:1,back},false);
  return mesh;
}));
addMesh('hero_run_blend',runFrames[0],[...runFrames.slice(1),runRest,...walkingFrames]);

const sceneSpecifications = {
  encounter:{duration:8.55,start:[9.10,33.90]},
  fuse:{duration:6.62,start:[4.35,26.43],poseTimes:[0,.48,1.03,1.33,1.61,1.80,2.02,2.24,2.53,2.80,3.07,3.36,3.67,3.90,4.18,4.31,4.53,4.79,5.08,5.55,6.62]},
  power:{duration:8.65,start:[5.51,26.21],poseTimes:[0,.27,.54,.69,.83,.98,1.12,1.27,1.49,1.72,2.07,2.49,3.10,3.62,4.16]}
};
const retchKeys=[0,.18,.43,.72,1.02,1.28,1.56,1.84,2.00,2.15,2.39,2.59,2.80,2.91,3.04,3.18,3.39,3.54,3.73,3.92,4.12,4.27,4.62];
function sickPose(time) {
  const ramp=(a,b)=>{const t=Math.max(0,Math.min(1,(time-a)/(b-a)));return t*t*(3-2*t);};
  return {...Hero.createMotion(true),time,sick:{
    kneel:ramp(.15,1.03)-ramp(3.21,4.43),
    lean:(ramp(.68,1.80)-ramp(2.82,4.23))*1.21+Math.sin(time*13)*.030*(ramp(1.86,2.07)-ramp(2.43,2.67)),
    toMouth:ramp(2.48,3.03)-ramp(3.54,4.12),
    wipe:ramp(3.04,3.54),
    active:ramp(.12,.95)-ramp(3.22,4.61)
  }};
}
const retchFrames=retchKeys.map(time=>{
  const mesh=new Retro.Mesh();
  const {mouth}=Hero.draw(mesh,hero,sickPose(time),false);
  return {mesh,mouth};
});
addMesh('scene_actor_retch',retchFrames[0].mesh,retchFrames.slice(1).map(frame=>frame.mesh));
const muzzleFor=high=>Hero.draw(new Retro.Mesh(),hero,{...Hero.createMotion(true),gun:1,
  aimPoint:high?[0,2.95,4]:[0,.82,4]},false).muzzle;
function actorMesh(frame) {
  const mesh=new Retro.Mesh(), actor=frame.actor, pose={...frame.pose};
  const cos=Math.cos(actor.yaw), sin=Math.sin(actor.yaw);
  for(const name of ['handTarget','leftHandTarget']) if(pose[name]) {
    const [x,y,z]=pose[name], dx=x-actor.x, dz=z-actor.z;
    pose[name]=[cos*dx-sin*dz,y-actor.y,sin*dx+cos*dz];
  }
  const arms=Hero.draw(mesh,hero,pose,false);
  return {mesh,hand:arms.rightHand};
}
for(const [id,spec] of Object.entries(sceneSpecifications)) {
  if(!spec.poseTimes) continue;
  const state={x:spec.start[0],z:spec.start[1],yaw:0,light:true};
  const scene=Cinema.create(id,state);
  const frames=spec.poseTimes.map(time=>{
    scene.time=time;
    return actorMesh(Cinema.sample(scene,state)).mesh;
  });
  addMesh('scene_actor_'+id,frames[0],frames.slice(1));
}
for (const kind of ['floor','rummage']) for (let i = 0; i < 8; i++) {
  const motion = kind==='standing'?'standing':null;
  const enemy={x:0,y:0,z:0,yaw:0,kind:kind==='ceiling'||motion?'ceiling':'floor',
    motion,stand:Number(Boolean(motion)),moving:Number(kind!=='rummage'),phase:i*Math.PI/4,
    dead:false,lift:Number(kind==='ceiling')};
  bake('crawler_' + kind + '_' + i, mesh => {
    drawNativeCrawler(mesh,enemy,i/8,Number(kind==='rummage'));
    if (kind==='ceiling') {
      let top=-Infinity;
      for(let j=1;j<mesh.data.length;j+=10) top=Math.max(top,mesh.data[j]);
      for(let j=1;j<mesh.data.length;j+=10) mesh.data[j]-=top;
    }
  });
}
for (const kind of ['floor']) for (let i=0;i<11;i++) {
  const phase=i/10;
  const attack=phase<.58?Math.pow(phase/.58,1.9):Math.pow((1-phase)/.42,1.55);
  const hold=kind==='standing';
  const enemy={x:0,y:0,z:0,yaw:0,kind:hold?'ceiling':'floor',
    motion:hold?'standing':null,stand:Number(hold),phase:0,attack,lift:0};
  bake('crawler_' + kind + '_attack_' + i, mesh => drawNativeCrawler(mesh,enemy,0));
}
for(const kind of ['floor']) for(let i=0;i<10;i++) {
  const t=i/9, flinch=t<.18?t/.18:(1-t)/.82, perched=kind==='ceiling', standing=kind==='standing';
  bake('crawler_'+kind+'_hit_'+i,mesh=>{
    drawNativeCrawler(mesh,{x:0,y:0,z:0,yaw:0,kind:kind==='floor'?'floor':'ceiling',phase:0,
      stand:Number(standing),motion:standing?'standing':null,impact:.28*flinch,lift:Number(perched)},0);
    let top=-Infinity;
    for(let j=1;j<mesh.data.length;j+=10) {
      const pivot=perched?.66:standing?.83:.15;
      const amount=Math.max(0,mesh.data[j]-pivot);
      mesh.data[j+1]-=amount*flinch*.27;
      mesh.data[j-1]+=amount*flinch*.13;
      top=Math.max(top,mesh.data[j]);
    }
    if(perched) for(let j=1;j<mesh.data.length;j+=10) mesh.data[j]-=top;
  });
}
for (let i=0;i<16;i++) {
  const phase=i/15, eased=phase*phase*(3-2*phase);
  const enemy={x:0,y:0,z:0,yaw:0,kind:'floor',phase:0,headTurn:2.36*eased,lift:0};
  bake('crawler_reveal_' + i, mesh => drawNativeCrawler(mesh,enemy,6.27+i/10,0));
}
for (const kind of ['floor']) for (let i=0;i<16;i++) {
  const age=i/8;
  const enemy={x:0,y:0,z:0,yaw:0,kind:kind==='standing'?'ceiling':'floor',stand:Number(kind==='standing'),dead:true,deathAge:age,lift:0};
  bake('crawler_'+kind+'_death_' + i, mesh => drawNativeCrawler(mesh,enemy,age));
}
function doubleDoorLeaf(mesh) {
  const steel=[.31,.325,.31], base=[.18,.207,.196], edge=[.114,.133,.125];
  // The local hinge is at zero and the latch is at the far edge.
  mesh.box(.49,1.056,0,.98,2.112,.105,base,13);
  for(const side of [-1,1]) {
    for(const x of [.048,.928]) mesh.box(x,1.056,side*.063,.112,2.09,.042,steel,4);
    for(const y of [.067,.91,2.045]) mesh.box(.49,y,side*.065,.86,y===.91?.137:.151,.054,steel,4);
    for(const [y,height] of [[.477,.67],[1.48,.91]]) {
      mesh.box(.487,y,side*.057,.744,height,.021,edge,13);
      mesh.box(.487,y+.014,side*.07,.705,height-.046,.008,base,13);
    }
    mesh.box(.865,.916,side*.100,.092,.139,.043,[.32,.206,.119],4);
    mesh.tube([.865,.924,side*.113],[.865,.924,side*.161],.035,.044,[.48,.386,.216],8,11);
    for(const x of [.074,.900]) for(const y of [.099,1.997]) {
      mesh.tube([x,y,side*.088],[x,y,side*.104],.020,.016,[.21,.23,.22],6,4);
    }
    for(const y of [.37,1.72]) mesh.box(.011,y,side*.09,.093,.15,.046,steel,4);
  }
}

function mirroredDoorLeaf(mesh) {
  const source = new Retro.Mesh();
  doubleDoorLeaf(source);
  // Reflect the vertices and normals, then restore outward-facing winding.
  for(let i=0;i<source.data.length;i+=30) {
    for(const corner of [0,20,10]) {
      const vertex=source.data.slice(i+corner,i+corner+10);
      vertex[0]=-vertex[0];
      vertex[3]=-vertex[3];
      mesh.data.push(...vertex);
    }
  }
}

for (const [name, draw] of Object.entries({
  door_steel_single: steelDoor,
  door_leaf: doubleDoorLeaf,
  door_leaf_mirrored: mirroredDoorLeaf,
  flashlight: mesh=>mesh.data.push(...Hero.flashlight().data),
  plan: mesh=>Props.plan(mesh,0,0,0),
  wall_plan: mesh=>{
    mesh.box(0,0,.011,.64,.50,.051,[.255,.190,.117],13);
    mesh.box(0,0,-.018,.575,.422,.014,[.49,.402,.277],4);
    const chart=new Retro.Mesh();
    Props.plan(chart,0,0,0,0,-Math.PI*.5);
    for(let i=0;i<chart.data.length;i+=10) {
      chart.data[i]*=1.48;
      chart.data[i+1]*=1.43;
      chart.data[i+2]-=.027;
    }
    mesh.data.push(...chart.data);
    for (const x of [-.271,.271]) for (const y of [-.193,.193]) {
      mesh.box(x,y,-.031,.020,.019,.012,[.46,.439,.363],11);
    }
  },
  pistol: mesh=>Props.pistol(mesh,0,0,0,1,Math.PI/2),
  belt_radio: mesh=>Props.radio(mesh,0,0,0,Math.PI/2,.095,-.17),
  pipe: mesh=>Props.pipe(mesh,[0,.02,0],[.86,0,-.51]),
  pipe_wall: mesh=>Props.pipe(mesh,[0,0,0],[.11,.985,-.134]),
  radio: mesh=>Props.radio(mesh,0,0,0,-.26,-Math.PI/2),
  batteries: mesh=>Props.batteries(mesh,0,0,0),
  memo: mesh=>Props.memo(mesh,0,0,0), fuse: mesh=>Props.fuse(mesh,0,0,0), amplifier:mesh=>Props.amplifier(mesh,0,0,0),
  ammo: mesh=>Props.ammoBox(mesh,0,0,0,.16),
  medical: mesh=>medicalCase(mesh), medical_open: mesh=>medicalCase(mesh,true),
  burnt_fuse: mesh=>{
    Props.fuse(mesh,0,0,0);
    for(let i=0;i<mesh.data.length;i+=10) for(let j=6;j<9;j++) mesh.data[i+j]*=.48;
  },
  controls: mesh=>Station.pumpControls(mesh,false,0), controls_empty:mesh=>Station.pumpControls(mesh,false,0,'empty'),
  controls_ready: mesh=>Station.pumpControls(mesh,true,0),
  controls_power: mesh=>Station.pumpControls(mesh,true,1), pump_rotor:pumpRotor,
  basin_surface: mesh=>mesh.floor(0,0,0,1,1,[.09,.169,.155],12)
})) bake(name,draw);

for(let i=1;i<12;i++) bake('controls_lever_'+i,mesh=>Station.pumpControls(mesh,true,i/12));
doc.buffers.push({byteLength:offset});
let json = Buffer.from(JSON.stringify(doc));
json = Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.alloc(20), binHeader=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8);
header.writeUInt32LE(json.length,12);header.write('JSON',16);
binHeader.writeUInt32LE(offset,0);binHeader.write('BIN\0',4);
fs.writeFileSync('godot/generated/station.glb',Buffer.concat([header,json,binHeader,...chunks]));

const scenes={};
for(const [id,{duration,start}] of Object.entries(sceneSpecifications)) {
  const state={x:start[0],z:start[1],yaw:0,light:true,enemies:[Station.spot.first]};
  const scene=Cinema.create(id,state);
  scenes[id]=Array.from({length:Math.ceil(duration*12)+1},(_,i)=>{
    scene.time=Math.min(i/12,duration);
    const frame=Cinema.sample(scene,state);
    const shot=Cinema.protectCamera(scene,frame);
    const {actor,pose,line,cameraKey}=frame;
    return {eye:shot.eye,at:shot.at,fov:shot.fov,area:shot.area,cameraKey,
      actor:[actor.x,actor.y,actor.z],yaw:actor.yaw,walk:pose.walk,phase:pose.phase,line,
      hero:frame.showHero!==false,power:frame.power??0,drain:frame.drain??0,
      lever:frame.lever??0,socket:frame.change??null,installed:frame.installed??false,
      handFuse:frame.handFuse??null,hand:frame.handFuse?actorMesh(frame).hand:null};
  });
}
fs.writeFileSync('godot/generated/station.json',JSON.stringify({
  rooms:{...Station.rooms,...lower.rooms}, roofs:{...Object.fromEntries(Object.keys(Station.rooms).map(id=>[id,Station.roofLevel(id)-.02])),...lower.roofs}, lowerBed:lower.bed, slantedWalls:lower.slantedWalls,
  doors:[...Station.doors,...lower.doors], spot:{...Station.spot,amplifier:{x:116.7,y:lower.bed+1.0675,z:24.0}}, steps:Station.steps, scenes,
  fixtures:[...fixtures,...lower.fixtures], workshop:{rotor:machineHall.rotor,chaseWaypoints:machineHall.chaseWaypoints},
  muzzles:{level:muzzleFor(false),high:muzzleFor(true)},
  retch:{mouth:Hero.draw(new Retro.Mesh(),hero,sickPose(2.05),false).mouth,finish:retchKeys.at(-1)},
  lockers:[[3.26,19.36],[4.36,40.0],[17.04,38.52],[4.50,47.51],[-14.64,34.63]],
  crawlerFall:{duration:crawlerFall.duration,release:crawlerFall.release,ground:crawlerFall.ground,samples:crawlerFall.samples},
  handPoses,scenePoses:{...storyKeys,...Object.fromEntries(Object.entries(sceneSpecifications).filter(([,spec])=>spec.poseTimes).map(([id,spec])=>[id,spec.poseTimes])),retch:retchKeys,death:deathKeys,death_cut:deathKeys},
  walls:Station.wallCollisions, obstacles:Station.obstacles.filter(([a,b,c,d])=>!(a>=.15&&b<=12.30&&c>=25.25&&d<=35.65)),
  supports:[...lower.supports,...supports,...furnitureColliders,...machineHall.solid], medical:Station.medicalBoxes, ammo:[...Station.ammoCaches,
    {id:"b1_entry",area:"b1_entry",x:107.9,y:lower.bed+.89,z:6.60,reach:[107.9,6.0],group:-1},
    {id:"b1_save",area:"b1_save",x:98.1,y:lower.bed+.83,z:24.2,reach:[98.1,23.60],group:-1}]
}));
console.log(doc.meshes.length + ' meshes, ' + Math.round(offset/1048576) + ' MiB');
