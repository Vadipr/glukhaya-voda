'use strict';

const Cinema = (() => {
  const clamp=x=>Math.min(1,Math.max(0,x));
  const blend=(a,b,t)=>a.map((value,i)=>value+(b[i]-value)*t);
  const smooth=x=>{ const t=clamp(x); return t*t*(3-2*t); };
  const ramp=(t,a,b)=>smooth((t-a)/(b-a));
  const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  const coords=({x,y,z})=>[x,y,z];

  const scenes={
    blood:{
      area:'b',duration:7.22,
      shots:[
        {at:0,eye:[14.95,1.90,28.76],target:[13.16,.85,30.41],edge:[-.11,-.04,.21],fov:50},
        {at:1.75,eye:[13.83,.61,31.44],target:[13.11,.055,30.43],edge:[-.10,-.04,-.14],fov:46,hideHero:true},
        {at:4.32,eye:[12.59,1.34,29.88],target:[13.53,1.25,30.44],edge:[.09,.11,.08],fov:46}
      ],
      lines:[[4.67,7.00,'Это что....кровь?...']],
      sounds:[[.69,'step'],[1.43,'step'],[2.46,'cloth']],
      pose(scene,t) {
        const approach=blend(scene.start,[13.61,30.55],ramp(t,.12,1.78));
        const [x,z]=blend(approach,[13.47,30.48],ramp(t,5.90,7.00));
        return {x,z,yaw:angle(scene.yaw,-1.70,ramp(t,.12,1.54)),walk:.46*(ramp(t,.15,.65)-ramp(t,1.34,1.79)),
          inspect:.74*(ramp(t,1.85,3.54)-ramp(t,5.57,6.87)),look:.22*ramp(t,4.40,5.79),lamp:1};
      }
    },
    encounter:{
      area:'pump',duration:8.55,
      shots:[
        {at:0,eye:[11.64,1.82,28.77],target:[11.49,1.21,31.25],edge:[0,0,0],fov:41},
        {at:2.26,eye:[11.86,.68,32.40],target:[10.85,.03,33.16],edge:[0,0,0],fov:48,hideHero:true},
        {at:5.31,eye:[10.08,1.50,34.35],target:[7.63,.65,34.46],edge:[0,0,0],fov:49}
      ],
      lines:[],
      sounds:[[.66,'step'],[2.20,'step'],[3.29,'step'],[6.28,'cloth']],
      pose(scene,t) {
        const point=blend(scene.start,[11.33,31.44],ramp(t,.20,2.16));
        const [x,z]=blend(point,[10.68,32.39],ramp(t,2.34,4.55));
        return {x,z,yaw:angle(scene.yaw,-.65,ramp(t,.20,3.50)),walk:.55*(ramp(t,.15,.59)-ramp(t,3.87,4.47)),
          look:.21*Math.sin(t*2.2)*(1-ramp(t,3.3,4.8)),lookUp:-.29*(1-ramp(t,4.72,5.71)),lamp:1};
      }
    },
    fuse:{
      area:'pump',duration:6.62,
      shots:[
        {at:0,eye:[5.64,1.73,26.86],target:[4.17,1.42,25.85],edge:[-.21,.01,-.14],fov:43},
        {at:1.02,eye:[3.48,1.57,26.34],target:[4.21,1.40,25.76],edge:[.09,-.03,.10],fov:40},
        {at:4.21,eye:[3.16,1.79,26.21],target:[4.26,1.55,26.05],edge:[.18,.018,.02],fov:43}
      ],
      lines:[[5.04,6.53,'Надеюсь сработает.']],
      sounds:[[1.63,'action'],[2.62,'cloth'],[3.74,'action'],[4.23,'spark']],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[4.32,26.12],ramp(t,0,1.01));
        const withdraw=ramp(t,1.66,2.43)-ramp(t,3.08,3.74);
        const guard=ramp(t,4.13,4.30)-ramp(t,4.62,5.19);
        return {x,z:z+guard*.095,yaw:angle(scene.yaw,Math.PI,ramp(t,0,.90))-.18*guard,
          walk:.50*(ramp(t,0,.23)-ramp(t,.73,1.02)),handTarget:[4.16+.061*withdraw,1.43-.29*withdraw,25.76+.31*withdraw],
          grip:ramp(t,.87,1.59)-ramp(t,3.82,4.24),guard,flinch:guard*.69,inspect:.16*(1-ramp(t,4.10,4.32)),
          look:.24*ramp(t,4.63,5.47)};
      }
    },
    power:{
      area:'pump',duration:8.65,
      shots:[
        {at:0,eye:[4.70,1.56,26.16],target:[5.28,1.37,25.70],edge:[-.13,.015,.07],fov:43},
        {at:1.43,eye:[9.45,1.05,26.04],target:[5.72,1.95,27.00],edge:[-.32,.10,-.18],fov:66},
        {at:4.16,area:'stairs',eye:[-11.94,1.68,43.18],target:[-6.11,-1.27,45.21],edge:[.84,-.19,.18],fov:58}
      ],
      sounds:[[1.22,'power'],[1.68,'relay'],[4.38,'drain']],
      lines:[],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[5.45,26.16],ramp(t,0,.55));
        const travel=ramp(t,.65,1.27);
        return {x,z,yaw:angle(scene.yaw,Math.PI,ramp(t,0,.55))+.30*ramp(t,1.40,2.91),
          walk:.33*(ramp(t,0,.14)-ramp(t,.37,.57)),grip:ramp(t,.24,.64)-ramp(t,1.26,1.69),
          handTarget:[5.07+.36*travel,1.15+.16*(1-Math.abs(travel-.5)*2),25.72],
          lookUp:.48*(ramp(t,1.61,2.39)-ramp(t,3.54,4.14)),look:-.48*ramp(t,2.05,3.78)};
      }
    }
  };

  function create(id,state,door=null) {
    return {id,time:0,soundIndex:0,start:[state.x,state.z],yaw:state.yaw,door};
  }

  function doorFrame(scene,state) {
    const {gate,sign,along,area}=scene.door, t=scene.time, sill=gate.y??0;
    const facing=gate.axis==='x'?sign*Math.PI/2:sign>0?0:Math.PI;
    const at=(alongOffset,acrossOffset,y)=>Station.gatePoint(gate,along+alongOffset,gate.at+acrossOffset*sign,sill+y);
    const [ex,,ez]=at(0,.63,0);
    const actorPoint=blend([scene.start[0],sill,scene.start[1]],[ex,sill,ez],ramp(t,.31,1.33));
    const offset=along>(gate.from+gate.to)/2?.53:-.53;
    const shot={...Station.shots[area],eye:at(offset,-1.31,1.53),
      at:at(0,.17,1.07),fov:57,inspection:true,lamp:at(-.23,-.52,1.23),lampColor:state.light?[.26,.24,.17]:[0,0,0]};
    const actor={...state,x:actorPoint[0],z:actorPoint[2],yaw:angle(scene.yaw,facing,ramp(t,0,.44))};
    const pose={...Hero.createMotion(state.light),time:t,phase:t*8.15,walk:.69*(ramp(t,.29,.58)-ramp(t,1.07,1.35))};
    return {shot,actor,pose,cameraKey:0,door:{gate,sign,opening:ramp(t,.14,.67)},line:''};
  }

  function sample(scene,state) {
    if(scene.door) return doorFrame(scene,state);
    const data=scenes[scene.id], t=scene.time;
    const active=data.shots.findLast(shot=>t>=shot.at);
    const end=data.shots[data.shots.indexOf(active)+1]?.at??data.duration;
    const travel=ramp(t,active.at,end);
    const eye=blend(active.eye,active.eye.map((v,i)=>v+active.edge[i]),travel);
    const aim=active.targetEdge?active.target.map((value,i)=>value+active.targetEdge[i]*travel):active.target;
    const base=Station.shots[active.area??data.area];
    const shot={...base,eye,at:aim,fov:active.fov,atmosphere:[.68,.016,0,.47],inspection:true,
      lamp:eye,lampColor:state.light?[.38,.34,.24]:[.053,.052,.044]};
    if(scene.id==='encounter') {
      shot.lamp=[9.27,1.85,34.13];
      shot.lampColor=[.53,.61,.45];
    }
    const {x,z,yaw,...rest}=data.pose(scene,t);
    const light=Boolean(rest.lamp??state.light);
    const actor={...state,x,z,yaw,light,y:Station.heightAt(x,z)};
    const pose={...Hero.createMotion(light),...rest,time:t,phase:t*6.9};
    const monster=scene.id==='encounter' ? {...(state.enemies?.[0]??Station.spot.first),kind:'floor',lift:0,
      yaw:Station.spot.first.yaw,headTurn:2.36*ramp(t,6.27,8.12)} : null;
    const rummage=monster&&!monster.dead ? 1-ramp(t,6.06,6.82) : 0;
    const line=data.lines.find(([a,b])=>t>=a&&t<b)?.[2]??'';
    const frame={shot,actor,pose,monster,rummage,line,cameraKey:active.at};
    if(active.hideHero) frame.showHero=false;
    if(scene.id==='fuse') {
      frame.change=t>=1.66&&t<3.74?'empty':null;
      frame.installed=t>=3.74;
      frame.handFuse=t>=1.66&&t<2.52?'burnt':t>=2.83&&t<3.74?'new':null;
      frame.spark=t>=4.22&&t<4.56?1-ramp(t,4.22,4.56):0;
    }
    if(scene.id==='power') {
      const start=1.55, flicker=t-start<.37 ? .66+.34*Math.sin((t-start)*57)**2 : 1;
      frame.power=ramp(t,start,start+.34)*flicker;
      frame.installed=true;
      frame.lever=ramp(t,.65,1.27);
      frame.drain=ramp(t,4.38,8.29);
      frame.showHero=shot.area==='pump';
    }
    return frame;
  }

  function protectCamera(scene,frame,enemies=[]) {
    const {shot,actor,monster,door,cameraKey}=frame;
    const cast=(a,b,clear)=>{
      const count=Math.ceil(Math.hypot(...a.map((value,i)=>value-b[i]))/.085);
      for(let i=1;i<=count;i++) if(!clear(blend(a,b,i/count))) return false;
      return true;
    };
    const actors=[
      ...(frame.showHero!==false?[[actor.x,actor.y??Station.heightAt(actor.x,actor.z),actor.z,.49,1.94]]:[]),
      ...(monster?[[monster.x,Station.heightAt(monster.x,monster.z),monster.z,.72,1.21]]:[])
    ];
    if(door) {
      for(const enemy of enemies) {
        const ground=Station.heightAt(enemy.x,enemy.z);
        const ceiling=enemy.kind==='ceiling'&&(enemy.lift??0)>.55;
        const bottom=ceiling?Station.ceilingAt(enemy.x,enemy.z)-1.22:ground;
        actors.push([enemy.x,bottom,enemy.z,ceiling?.88:.64,ceiling?1.32:enemy.motion==='standing'?1.84:1.16]);
      }
    }
    const safe=point=>Station.cinemaClear(point,door)&&actors.every(([x,y,z,radius,top])=>
      point[1]<y-.18||point[1]>y+top||Math.hypot(point[0]-x,point[2]-z)>radius);
    const previous=scene.camera?.key===cameraKey?scene.camera.eye:null;
    const [x,y,z]=shot.eye;
    const continuous=point=>safe(point)&&(!previous||!safe(previous)||cast(previous,point,safe));
    let eye=continuous(shot.eye)?shot.eye:null;
    let alternate=null;
    if(!eye) {
      search: for(const dy of [0,.24,.50,-.22,.84]) for(const radius of [.28,.58,.94,1.32,1.82]) {
        for(let i=0;i<8;i++) {
          const angle=i*Math.PI/4, point=[x+radius*Math.cos(angle),y+dy,z+radius*Math.sin(angle)];
          if(!safe(point)) continue;
          alternate??=point;
          if(continuous(point)) { eye=point; break search; }
        }
      }
    }
    if(!eye) eye=previous&&safe(previous)?previous:alternate;
    if(!eye) {
      const [left,right,near,far]=Station.rooms[shot.area].bounds;
      for(let row=1;row<=5&&!eye;row++) for(let col=1;col<=5&&!eye;col++) {
        const x=left+(right-left)*col/6, z=near+(far-near)*row/6;
        const point=[x,Station.heightAt(x,z)+1.62,z];
        if(safe(point)) eye=point;
      }
    }
    if(!eye) return shot;
    scene.camera={key:cameraKey,eye};
    const lamp=shot.lamp===shot.eye?eye:shot.lamp;
    return {...shot,eye,lamp};
  }

  function advance(scene,dt,playSound) {
    if(scene.door) {
      if(scene.time<.19&&scene.time+dt>=.19) playSound('door');
      scene.time=Math.min(1.40,scene.time+dt);
      return scene.time>=1.40;
    }
    const data=scenes[scene.id];
    scene.time=Math.min(data.duration,scene.time+dt);
    while(scene.soundIndex<data.sounds.length&&data.sounds[scene.soundIndex][0]<=scene.time) {
      playSound(data.sounds[scene.soundIndex][1]);
      scene.soundIndex++;
    }
    return scene.time>=data.duration;
  }

  function end(scene,state) {
    scene.time=scene.door?1.40:scenes[scene.id].duration;
    return sample(scene,state).actor;
  }

  return {create,sample,protectCamera,advance,end};
})();
