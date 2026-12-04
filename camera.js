'use strict';

const FollowCamera = (() => {
  const corridors=new Set(['a','b','c']);
  const create=()=>({area:null,bearing:0,arm:1,focus:[0,0,0]});
  const relax=(a,b,dt,speed)=>a+(b-a)*(1-Math.exp(-dt*speed));
  const keepInside=(value,low,high,margin)=>Math.max(low+margin,Math.min(high-margin,value));

  function clearArm(x,y,z,dx,dz,height) {
    const clear=t=>{
      const sampleX=x+dx*t, sampleZ=z+dz*t;
      return Station.cameraClear(sampleX,y+1.30+(height-1.30)*t,sampleZ)
        && Station.cameraClear(sampleX,y+height,sampleZ);
    };
    for(let i=1;i<=28;i++) {
      if(clear(i/28)) continue;
      let near=(i-1)/28, far=i/28;
      for(let j=0;j<5;j++) {
        const mid=(near+far)/2;
        if(clear(mid)) near=mid;
        else far=mid;
      }
      return near;
    }
    return 1;
  }

  function shot(base,rig,hero,dt,focus=null,centered=false) {
    const {x,y,z}=hero, outside=base.area==='yard', corridor=corridors.has(base.area);
    const fresh=rig.area!==base.area;
    rig.area=base.area;

    const bearing=hero.yaw+Math.PI-(centered?0:.125);
    const turn=Math.atan2(Math.sin(bearing-rig.bearing),Math.cos(bearing-rig.bearing));
    rig.bearing=fresh?bearing:rig.bearing+relax(0,turn,dt,centered?12:8.5);
    const distance=outside?3.80:base.area==='stairs'||base.area==='store'?3.16:3.60;
    const alongX=Math.sin(rig.bearing), alongZ=Math.cos(rig.bearing);
    const [left,right,near,far]=Station.rooms[base.area].bounds;
    const margin=corridor?.84:.31;
    const dx=keepInside(x+alongX*distance,left,right,margin)-x;
    const dz=keepInside(z+alongZ*distance,near,far,margin)-z;
    let height=outside?2.48:base.area==='basement'?2.31:2.65;
    if(base.area==='stairs') height=Math.min(3.12,2.50-y*.45);

    const extent=clearArm(x,y,z,dx,dz,height);
    rig.arm=fresh||extent<rig.arm?extent:relax(rig.arm,extent,dt,8);
    const arm=rig.arm;
    const eye=[x+dx*arm,y+height,z+dz*arm];
    const horizontal=Math.hypot(dx,dz);
    const spacing=horizontal*arm;
    const openView=Math.min(1,spacing/2.55);
    const lead=.04+((outside?.46:.26)+.67*arm)*openView;
    const at=[x-(horizontal>.001?dx/horizontal:alongX)*lead,y+1.02,
      z-(horizontal>.001?dz/horizontal:alongZ)*lead];
    const ahead=focus&&(focus[0]-x)*Math.sin(hero.yaw)+(focus[2]-z)*Math.cos(hero.yaw);
    const offset=focus&&!centered&&ahead>-.16 ? [
      Math.max(-.32,Math.min(.32,(focus[0]-at[0])*.13)),
      Math.max(-.12,Math.min(.47,(focus[1]-at[1])*.26)),
      Math.max(-.32,Math.min(.32,(focus[2]-at[2])*.13))
    ] : [0,0,0];
    rig.focus=fresh?offset:rig.focus.map((value,i)=>relax(value,offset[i],dt,5.5));
    return {...base,follow:true,eye,at:at.map((value,i)=>value+rig.focus[i]*openView),fov:59};
  }

  return {create,shot};
})();
