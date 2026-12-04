'use strict';

const Props = (() => {
  const {Mesh}=Retro;
  const steel=[.40,.39,.365], frame=[.143,.149,.158], edge=[.24,.249,.257], black=[.076,.079,.084];

  function profile(mesh,points,width,color,material=11) {
    const side=sign=>points.map(([z,y])=>[sign*width/2,y,z]);
    const a=side(-1), b=side(1);
    mesh.face(a,color,material);
    mesh.face([...b].reverse(),color,material);
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      mesh.face([a[i],b[i],b[j],a[j]],color,material);
    }
  }

  const gun=new Mesh();
  profile(gun,[[-.095,.035],[.115,.035],[.134,.047],[.134,.076],[.123,.086],[-.091,.086],[-.102,.074]],.043,steel);
  profile(gun,[[-.096,.013],[.111,.013],[.130,.024],[.134,.049],[-.098,.049],[-.103,.035]],.046,frame);
  profile(gun,[[-.092,.024],[-.046,.024],[-.030,.006],[-.056,-.101],[-.065,-.111],[-.112,-.107],[-.121,-.091]],.047,black,9);
  profile(gun,[[-.120,-.100],[-.059,-.106],[-.061,-.118],[-.119,-.115]],.052,edge);
  profile(gun,[[.031,.020],[.047,.017],[.041,-.028],[.024,-.033]],.028,frame);
  profile(gun,[[-.061,-.025],[.037,-.026],[.041,-.035],[-.064,-.037]],.026,frame);
  profile(gun,[[-.030,.016],[-.017,.017],[-.018,-.003],[-.027,-.015],[-.036,-.018]],.012,edge);
  gun.tube([0,.058,.132],[0,.058,.135],.010,.010,black,7,9);
  gun.box(0,.090,.105,.011,.009,.012,frame,11);
  gun.box(0,.090,-.079,.034,.010,.010,frame,11);
  for(const s of [-1,1]) for(const z of [-.085,-.073,-.061,-.049]) gun.box(s*.022,.061,z,.002,.030,.003,edge,11);

  const digits=['111101101101111','010110010010111','111001111100111','111001111001111',
    '101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];

  function pistol(mesh,x,y,z,yaw=0,roll=0,pitch=0,ammo) {
    const cy=Math.cos(yaw), sy=Math.sin(yaw), cr=Math.cos(roll), sr=Math.sin(roll), cp=Math.cos(pitch), sp=Math.sin(pitch);
    const a=[cy*cr+sy*sp*sr,cp*sr,-sy*cr+cy*sp*sr];
    const b=[-cy*sr+sy*sp*cr,cp*cr,sy*sr+cy*sp*cr];
    const c=[sy*cp,-sp,cy*cp];
    for(let i=0;i<gun.data.length;i+=10) {
      const [px,py,pz,nx,ny,nz,r,g,blue,mat]=gun.data.slice(i,i+10);
      mesh.data.push(x+a[0]*px+b[0]*py+c[0]*pz,y+a[1]*px+b[1]*py+c[1]*pz,z+a[2]*px+b[2]*py+c[2]*pz,
        a[0]*nx+b[0]*ny+c[0]*nz,a[1]*nx+b[1]*ny+c[1]*nz,a[2]*nx+b[2]*ny+c[2]*nz,r,g,blue,mat);
    }
    if(Number.isFinite(ammo)) {
      const at=(u,v,w)=>a.map((value,i)=>[x,y,z][i]+value*u+b[i]*v+c[i]*w);
      for (const s of [-1,1]) {
        mesh.face([at(s*.037,.075,-.138),at(s*.037,.104,-.138),
          at(s*.037,.104,-.022),at(s*.037,.075,-.022)],frame,11);
      }
      mesh.face([at(-.037,.075,-.022),at(.037,.075,-.022),at(.037,.104,-.022),at(-.037,.104,-.022)],frame,11);
      mesh.face([at(-.033,.105,-.134),at(-.033,.105,-.024),at(.033,.105,-.024),at(.033,.105,-.134)],black,11);
      mesh.face([at(-.033,.038,-.139),at(.033,.038,-.139),at(.033,.104,-.139),at(-.033,.104,-.139)],black,11);
      const numbers=String(Math.min(99,Math.max(0,ammo))), wide=numbers.length===1;
      for (let digit=0;digit<numbers.length;digit++) for (let i=0;i<15;i++) {
        if(digits[Number(numbers[digit])][i]!=='1') continue;
        const u=(digit*4+i%3-(wide?1:3.5))*(wide?.013:.008), row=Math.floor(i/3), r=wide?.0057:.0035;
        const ink=ammo?[.65,.83,.47]:[.93,.36,.19], v=.092-row*.011, w=-.042-row*.018;
        mesh.face([at(u-r,.106,w-.0078),at(u-r,.106,w+.0078),at(u+r,.106,w+.0078),at(u+r,.106,w-.0078)],ink,5);
        mesh.face([at(u+r,v-.0046,-.140),at(u-r,v-.0046,-.140),at(u-r,v+.0046,-.140),at(u+r,v+.0046,-.140)],ink,5);
      }
    }
    return [x+c[0]*.138+b[0]*.056,y+c[1]*.138+b[1]*.056,z+c[2]*.138+b[2]*.056];
  }

  function plan(mesh,x,y,z,yaw=0,pitch=0) {
    const start=mesh.data.length;
    const cream=[.79,.735,.573], ink=[.29,.34,.30];
    mesh.face([[x-.193,y,z-.13],[x-.192,y,z+.142],[x+.175,y,z+.131],[x+.175,y,z-.133]],cream,5);
    mesh.face([[x+.131,y+.003,z-.131],[x+.177,y+.006,z-.132],[x+.177,y+.001,z-.089]], [.63,.565,.435],5);
    for(const [a,b,w,d] of [[-.007,-.045,.244,.013],[-.117,.017,.013,.124],[.107,.018,.013,.124],[.02,-.075,.013,.066],[-.084,.053,.065,.010],[-.085,.024,.064,.010]]) {
      mesh.floor(x+a,y+.004,z+b,w,d,ink,5);
    }
    mesh.floor(x-.132,y+.006,z+.102,.079,.009,[.57,.23,.15],5);
    if(yaw||pitch) {
      const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
      for(let i=start;i<mesh.data.length;i+=10) {
        for(const offset of [0,3]) {
          const j=i+offset, ox=offset?0:x, oy=offset?0:y, oz=offset?0:z;
          const u=mesh.data[j]-ox, v=mesh.data[j+1]-oy, w=mesh.data[j+2]-oz;
          const depth=v*sp+w*cp;
          mesh.data[j]=ox+u*cy+depth*sy;
          mesh.data[j+1]=oy+v*cp-w*sp;
          mesh.data[j+2]=oz-u*sy+depth*cy;
        }
      }
    }
  }

  function memo(mesh,x,y,z,width=.242,depth=.293) {
    mesh.face([[x-width/2,y,z-depth/2],[x-width/2+.011,y,z+depth/2],
      [x+width/2,y,z+depth/2-.009],[x+width/2-.008,y,z-depth/2]], [.68,.63,.49],5);
    for(let i=0;i<6;i++) {
      mesh.floor(x-width*.055+(i%2)*.012,y+.002,z-depth*(.32-i*.107),width*(i===2?.51:.69),.003,[.235,.231,.18],5);
    }
    mesh.floor(x+width*.21,y+.004,z+depth*.34,width*.28,.004,[.43,.25,.16],5);
  }

  function fuse(mesh,x,y,z,bright=false,burnt=false) {
    const body=burnt?[.19,.114,.076]:bright?[.83,.77,.53]:[.70,.69,.60], enamel=bright?5:11;
    mesh.tube([x,y-.090,z],[x,y-.016,z],.022,.028,steel,10,11);
    for(let i=0;i<5;i++) {
      const thread=y-.082+i*.012;
      mesh.tube([x,thread,z],[x,thread+.006,z],.031,.029,edge,10,11);
    }
    mesh.tube([x,y-.028,z],[x,y+.036,z],.029,.035,body,10,enamel);
    mesh.tube([x,y+.009,z],[x,y+.020,z],.035,.037,[.19,.40,.30],10,11);
    mesh.tube([x,y+.031,z],[x,y+.052,z],.037,.044,body,10,enamel);
    mesh.tube([x,y+.052,z],[x,y+.078,z],.044,.039,body,10,enamel);
    mesh.tube([x,y+.079,z],[x,y+.083,z],.016,.013,edge,8,11);
    mesh.box(x,y+.086,z,.020,.008,.008,[.54,.27,.12],11);
  }

  function makeRadio() {
    const mesh=new Mesh(), shell=[.21,.28,.238], cavity=[.069,.075,.062];
    mesh.box(0,-.025,.004,.136,.164,.055,shell,11);
    mesh.box(0,.012,.034,.105,.047,.006,[.21,.36,.32],11);
    mesh.box(-.017,.015,.038,.047,.020,.003,[.235,.315,.263],11);
    for(let i=0;i<5;i++) mesh.box(.01,-.081+i*.009,.036,.077,.0035,.004,cavity);
    mesh.box(-.032,.063,0,.032,.024,.030,black,11);
    mesh.tube([.041,.051,-.017],[.047,.189,-.028],.007,.003,steel,6,11);
    mesh.box(0,-.048,-.025,.103,.103,.008,cavity);
    for(const x of [-.024,.024]) {
      mesh.box(x,-.081,-.030,.029,.010,.008,steel,11);
      mesh.box(x,-.013,-.030,.029,.010,.008,steel,11);
    }
    return mesh;
  }

  const radioCase=makeRadio(), batteryCover=new Mesh();
  batteryCover.box(0,-.049,-.037,.108,.107,.010,[.21,.28,.238],11);
  batteryCover.box(0,-.026,-.045,.044,.094,.012,frame,11);

  const radioCells=new Mesh();
  for(const x of [-.024,.024]) {
    radioCells.tube([x,-.078,-.034],[x,-.016,-.034],.013,.013,[.51,.35,.17],7,11);
    radioCells.tube([x,-.021,-.034],[x,-.011,-.034],.010,.007,steel,7,11);
  }

  function radio(mesh,x,y,z,yaw=0,pitch=0,roll=0,open=0,loaded=false) {
    const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch), cr=Math.cos(roll), sr=Math.sin(roll);
    const transform=(a,b,c)=>{
      const u=a*cr-b*sr, v=a*sr+b*cr, w=v*sp+c*cp;
      return [u*cy+w*sy,v*cp-c*sp,w*cy-u*sy];
    };
    const pieces=[[radioCase.data,0],[batteryCover.data,open*.081]];
    if(loaded&&open>.03) pieces.push([radioCells.data,0]);
    for(const [shape,slide] of pieces) {
      for(let i=0;i<shape.length;i+=10) {
        const [a,b,c]=transform(shape[i],shape[i+1]-slide,shape[i+2]-slide*.13);
        mesh.data.push(a+x,b+y,c+z,...transform(shape[i+3],shape[i+4],shape[i+5]),...shape.slice(i+6,i+10));
      }
    }
  }

  function batteries(mesh,x,y,z) {
    for(const offset of [-.024,.019]) {
      mesh.tube([x+offset,y,z-.045],[x+offset,y,z+.045],.016,.016,[.53,.32,.13],9,11);
      mesh.tube([x+offset,y,z+.037],[x+offset,y,z+.049],.016,.016,steel,9,11);
      mesh.tube([x+offset,y,z+.049],[x+offset,y,z+.056],.007,.007,steel,8,11);
    }
  }

  function amplifier(mesh,x,y,z) {
    mesh.box(x,y,z,.29,.135,.205,[.23,.27,.25],4);
    mesh.box(x,y-.025,z+.106,.27,.073,.018,[.30,.32,.28],11);
    for(let i=0;i<5;i++) mesh.box(x-.078+i*.037,y+.080,z-.018,.015,.045,.147,[.21,.23,.21],4);
    mesh.tube([x-.088,y+.014,z+.117],[x-.088,y+.014,z+.138],.024,.021,steel,7,11);
    mesh.box(x+.068,y+.010,z+.124,.032,.016,.009,[.72,.38,.16],5);
    mesh.tube([x+.096,y+.040,z-.066],[x+.104,y+.189,z-.098],.009,.004,steel,6,11);
  }

  return {pistol,plan,memo,fuse,radio,batteries,amplifier};
})();
