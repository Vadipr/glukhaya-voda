'use strict';

const mix = (a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const offset = (p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
const sub = (a,b)=>a.map((v,i)=>v-b[i]);
const dot = (a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a=>a.map(v=>v/(Math.hypot(...a)||1));
const olive=[.290,.261,.181], tendon=[.351,.315,.221], flesh=[.250,.205,.135];
const gauze=[.525,.448,.305], linen=[.634,.559,.422], bone=[.682,.650,.513], shadow=[.160,.126,.089];

function oval(mesh,center,axis,width,length,depth,color,material,sides=9) {
  const up=unit(axis);
  const across=unit(cross(up,Math.abs(up[2])>.94?[0,1,0]:[0,0,1]));
  const front=cross(across,up);
  const rings=[[-.95,.25],[-.50,.84],[.03,1],[.55,.86],[.94,.26]].map(([h,r],row)=>
    Array.from({length:sides},(_,i)=>{
      const a=(i+(row%2)*.24)*Math.PI*2/sides, lobe=.94+.09*Math.sin(i*8.77+row*2.15);
      return center.map((v,k)=>v+up[k]*h*length+across[k]*Math.cos(a)*r*lobe*width+front[k]*Math.sin(a)*r*lobe*depth);
    }));
  for(let row=1;row<rings.length;row++) for(let i=0;i<sides;i++) {
    const n=(i+1)%sides, a=rings[row-1], b=rings[row];
    mesh.face([a[i],a[n],b[n],b[i]],color.map(v=>v*(.83+.18*Math.sin(i*2.11+row*.74))),material);
  }
  mesh.face([...rings[0]].reverse(),color,material);
  mesh.face(rings.at(-1),color,material);
}

function wrap(mesh,start,end,radius) {
  for(let i=0;i<4;i++) {
    const from=mix(start,end,.47+i*.079), to=mix(start,end,.53+i*.079);
    mesh.tube(from,to,radius*(1+(i%2)*.07),radius*.97,i%2?gauze:linen,7,9);
  }
}

function blade(mesh,elbow,hand,side,floor) {
  const travel=unit(sub(hand,elbow));
  const root=offset(hand,0,-.013,.018);
  const mid=offset(root,side*.025,travel[1]*.156-.028,travel[2]*.147+.095);
  const tip=offset(root,side*.036,travel[1]*.263-.055,travel[2]*.244+.139);
  if(floor) { mid[1]=Math.max(.055,mid[1]); tip[1]=Math.max(.015,tip[1]); }
  const a=offset(root,-.042), b=offset(root,.040), edge=offset(mid,.026,.008), spine=offset(mid,-.022);
  const ridge=offset(mid,0,.022,.006);
  mesh.face([a,b,ridge,spine],bone,10);
  mesh.face([b,edge,tip,ridge],bone.map(v=>v*.83),10);
  mesh.face([ridge,tip,spine],bone,10);
  mesh.face([a,spine,tip,edge,b],gauze,10);
}

function drawCreature(mesh, rig, enemy) {
  const first=mesh.data.length;
  const broad=enemy.kind!=='ceiling';
  const {pelvis,shoulders,head,limbs,roll,yaw,origin}=rig;
  const direction=unit(sub(shoulders,pelvis));
  const crossBody=unit(cross([1,0,0],direction));
  if(broad) {
    oval(mesh,mix(pelvis,shoulders,.53),direction,.34,.36,.33,shadow,9,10);
    oval(mesh,offset(mix(pelvis,shoulders,.67),...crossBody.map(v=>-.15*v)),direction,.48,.41,.42,bone,26,12);
  } else {
    oval(mesh,mix(pelvis,shoulders,.55),direction,.217,.43,.132,tendon,9);
    oval(mesh,mix(pelvis,shoulders,.82),direction,.253,.164,.174,linen,9);
    for(let i=0;i<4;i++) {
      mesh.tube(mix(pelvis,shoulders,.15+i*.073),mix(pelvis,shoulders,.203+i*.073),.164,.170,i%2?gauze:linen,8,9);
    }
    for(const side of [-1,1]) {
      const top=offset(mix(pelvis,shoulders,.31),side*.097,0,.128);
      const end=offset(pelvis,side*.154,-.245,.143);
      mesh.face([offset(top,-.080),offset(top,.075),offset(end,.043),offset(end,-.069,.048)],gauze,9);
    }
  }
  const headForward=[Math.sin(rig.headYaw)*Math.cos(rig.headPitch),-Math.sin(rig.headPitch),Math.cos(rig.headYaw)*Math.cos(rig.headPitch)];
  const maskAxis=unit(cross(headForward,[1,0,0]));
  const mask=offset(head,headForward[0]*.15,.095+headForward[1]*.15,headForward[2]*.16);
  mesh.tube(shoulders,mask,.085,.090,flesh,7,10);
  oval(mesh,mask,maskAxis,broad?.137:.124,broad?.175:.185,.112,gauze,24,11);
  for(const limb of limbs) {
    const {side}=limb;
    const spread=broad?1.49:1;
    const shoulder=offset(shoulders,side*(broad?.32:.173),0,.005);
    const hip=offset(pelvis,side*(broad?.178:.102),broad?.13:.075,0);
    const knee=[limb.knee[0]*spread,limb.knee[1],limb.knee[2]];
    const heel=[limb.heel[0]*spread,limb.heel[1],limb.heel[2]];
    const elbow=[limb.elbow[0]*spread,limb.elbow[1],limb.elbow[2]];
    const hand=[limb.hand[0]*spread,limb.hand[1],limb.hand[2]];
    mesh.tube(hip,knee,broad?.123:.081,broad?.087:.058,olive,7,10);
    mesh.tube(knee,heel,broad?.083:.057,.045,tendon,7,10);
    wrap(mesh,knee,heel,broad?.065:.052);
    mesh.box(...offset(heel,0,-.012,.045),broad?.164:.129,.104,broad?.238:.20,shadow,9);
    mesh.tube(shoulder,elbow,broad?.094:.061,.053,tendon,7,10);
    mesh.tube(elbow,hand,.055,.036,olive,7,10);
    wrap(mesh,elbow,hand,.050);
    blade(mesh,elbow,hand,side,broad||enemy.stand>0||enemy.fall&&enemy.fall.hand[1]>.01);
  }
  const cr=Math.cos(roll), sr=Math.sin(roll), cy=Math.cos(yaw), sy=Math.sin(yaw);
  for(let i=first;i<mesh.data.length;i+=10) for(const n of [0,3]) {
    const p=i+n, [x,y,z]=mesh.data.slice(p,p+3);
    const lateral=x*cr-y*sr;
    mesh.data[p]=lateral*cy+z*sy+(n===0?origin[0]:0);
    mesh.data[p+1]=x*sr+y*cr+(n===0?origin[1]:0);
    mesh.data[p+2]=z*cy-lateral*sy+(n===0?origin[2]:0);
  }
}

module.exports={drawCreature};
