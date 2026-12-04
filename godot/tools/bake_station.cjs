'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '../..'));
const scripts = [
  'src/rendering/render.js', 'src/world/props.js', 'src/characters/hero.js',
  'src/characters/creature.js', 'src/world/station.js', 'src/ui/cinema.js'
];
const code = scripts.map(name => {
  const script = fs.readFileSync(name, 'utf8');
  return name.endsWith('/station.js')
    ? script.replace('return {shots,shotAt,build,visible', 'return {wallCollisions,obstacles,shots,shotAt,build,visible')
    : script;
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
function addMesh(name, mesh) {
  if (!mesh?.data.length) return;
  const vertices = [], indices = [], vertexIds = new Map();
  for (let i = 0; i < mesh.data.length; i += 10) {
    const xyz = mesh.data.slice(i, i + 10);
    const key = xyz.map(value => Math.round(value * 10000)).join('/');
    if (!vertexIds.has(key)) {
      vertexIds.set(key, vertices.length);
      vertices.push(xyz);
    }
    indices.push(vertexIds.get(key));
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
  doc.scenes[0].nodes.push(doc.nodes.length);
  doc.nodes.push({ name, mesh: doc.meshes.length });
  doc.meshes.push({ name, primitives: [primitive] });
}
function bake(name, generate) {
  const mesh = new Retro.Mesh();
  generate(mesh);
  addMesh(name, mesh);
}
for (const [key, room] of Object.entries(Station.build())) {
  for (const kind of ['props','full','power']) addMesh(key + '_' + kind, room[kind]);
}
const hero = { x: 0, y: 0, z: 0, yaw: 0, light: true };
for (const [motion, frames] of Object.entries({ idle: 1, walk: 10, run: 20, injured: 8, pistol_low: 1, pipe_low: 1, pistol_walk: 10, pipe_walk: 10, aim: 5, pipe: 8, death: 12 })) {
  for (let i = 0; i < frames; i++) {
    const phase = i * Math.PI * 2 / frames;
    const pose = { ...Hero.createMotion(true), time: i / 12, phase };
    if (['walk','run','injured','pistol_walk','pipe_walk'].includes(motion)) pose.walk = 1;
    if (motion === 'run') pose.run = 1;
    if (motion === 'injured') pose.critical = 1;
    if (motion === 'aim') { pose.gun = 1; pose.recoil = Math.max(0,1-i*.25); pose.aimPoint = [0,1.66,5]; }
    if (motion.startsWith('pistol_')) pose.gun = .37;
    if (motion === 'pipe_low' || motion === 'pipe_walk') pose.pipe = .60;
    if (motion === 'pipe') { pose.pipe = 1; pose.swing = i / (frames - 1); }
    if (motion === 'death') pose.death = i * 2.15 / (frames - 1);
    bake('hero_' + motion + '_' + i, mesh => Hero.draw(mesh, hero, pose, false));
  }
}
for (const kind of ['floor','ceiling','standing','rummage']) for (let i = 0; i < 8; i++) {
  const motion = kind==='standing'?'standing':null;
  const enemy={x:0,y:0,z:0,yaw:0,kind:kind==='ceiling'||motion?'ceiling':'floor',
    motion,stand:Number(Boolean(motion)),moving:Number(kind!=='rummage'),phase:i*Math.PI/4,
    dead:false,lift:0};
  bake('crawler_' + kind + '_' + i, mesh => Crawler.draw(mesh,enemy,i/8,Number(kind==='rummage')));
}
for (let i=0;i<16;i++) {
  const phase=i/15, eased=phase*phase*(3-2*phase);
  const enemy={x:0,y:0,z:0,yaw:0,kind:'floor',phase:0,headTurn:2.36*eased,lift:0};
  bake('crawler_reveal_' + i, mesh => Crawler.draw(mesh,enemy,6.27+i/10,0));
}
for (const kind of ['floor','ceiling']) for (let i=0;i<16;i++) {
  const age=i/8;
  const enemy={x:0,y:0,z:0,yaw:0,kind,dead:true,deathAge:age,deathLift:Number(kind==='ceiling'),lift:0};
  bake('crawler_' + kind + '_death_' + i, mesh => Crawler.draw(mesh,enemy,age));
}
for (const [name, draw] of Object.entries({
  plan: mesh=>Props.plan(mesh,0,0,0), pistol: mesh=>Props.pistol(mesh,0,0,0,1,Math.PI/2),
  pipe: mesh=>Props.pipe(mesh,[0,.02,0],[.86,0,-.51]), radio: mesh=>Props.radio(mesh,0,0,0,-.26,-Math.PI/2),
  radio_open: mesh=>Props.radio(mesh,0,0,0,0,0,0,1), batteries: mesh=>Props.batteries(mesh,0,0,0),
  memo: mesh=>Props.memo(mesh,0,0,0), fuse: mesh=>Props.fuse(mesh,0,0,0), amplifier:mesh=>Props.amplifier(mesh,0,0,0),
  ammo: mesh=>Props.ammoBox(mesh,0,0,0,.16),
  medical: mesh=>Props.medicalBox(mesh,0,0,0,false), medical_open: mesh=>Props.medicalBox(mesh,0,0,0,true),
  controls: mesh=>Station.pumpControls(mesh,false,0), controls_ready: mesh=>Station.pumpControls(mesh,true,0),
  controls_power: mesh=>Station.pumpControls(mesh,true,1)
})) bake(name,draw);

doc.buffers.push({byteLength:offset});
let json = Buffer.from(JSON.stringify(doc));
json = Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.alloc(20), binHeader=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8);
header.writeUInt32LE(json.length,12);header.write('JSON',16);
binHeader.writeUInt32LE(offset,0);binHeader.write('BIN\0',4);
fs.writeFileSync('godot/generated/station.glb',Buffer.concat([header,json,binHeader,...chunks]));

const scenes={};
for(const [id,duration,start] of [
  ['blood',7.22,[13.7,30]],['encounter',8.55,[11.7,30.50]],
  ['fuse',6.62,[4.35,26.24]],['power',8.65,[5.51,26.21]]
]) {
  const state={x:start[0],z:start[1],yaw:0,light:true,enemies:[Station.spot.first]};
  const scene=Cinema.create(id,state);
  scenes[id]=Array.from({length:Math.ceil(duration*12)+1},(_,i)=>{
    scene.time=Math.min(i/12,duration);
    const frame=Cinema.sample(scene,state);
    const shot=Cinema.protectCamera(scene,frame);
    const {actor,pose,line,cameraKey}=frame;
    return {eye:shot.eye,at:shot.at,fov:shot.fov,area:shot.area,cameraKey,
      actor:[actor.x,actor.y,actor.z],yaw:actor.yaw,walk:pose.walk,phase:pose.phase,line,
      hero:frame.showHero!==false,power:frame.power??0,drain:frame.drain??0};
  });
}
fs.writeFileSync('godot/generated/station.json',JSON.stringify({
  rooms:Station.rooms, doors:Station.doors, spot:Station.spot, steps:Station.steps, scenes,
  walls:Station.wallCollisions, obstacles:Station.obstacles, medical:Station.medicalBoxes, ammo:Station.ammoCaches
}));
console.log(doc.meshes.length + ' meshes, ' + Math.round(offset/1048576) + ' MiB');
