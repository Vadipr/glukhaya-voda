'use strict';

const Crawler = (() => {
  const skin=[.411,.396,.324], pale=[.493,.462,.362], shade=[.275,.274,.211], dark=[.115,.112,.088];
  const shirt=[.235,.218,.173], hem=[.156,.143,.112], shorts=[.178,.167,.144], seam=[.221,.199,.158];
  const floorShirt=[.168,.352,.343], floorHem=[.132,.247,.233], floorShorts=[.395,.114,.10];
  const boot=[.125,.132,.122], sole=[.082,.085,.077];
  const hair=[.243,.205,.152], hairLight=[.315,.264,.198], lip=[.271,.158,.135];
  const blood=[.37,.051,.041], clotted=[.176,.031,.028];
  const mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>a.map((value,i)=>mix(value,b[i],t));
  const ease=value=>{ const t=Math.max(0,Math.min(1,value)); return t*t*(3-2*t); };

  function makeFace() {
    const mesh=new Retro.Mesh(), sides=12;
    const rings=[
      [.004,.038,.049,.024],[.023,.060,.064,.023],[.055,.080,.076,.014],[.099,.098,.083,.005],
      [.139,.104,.085,.000],[.184,.102,.090,-.007],[.211,.090,.079,-.008],[.229,.063,.058,-.008],[.237,.027,.028,-.010]
    ].map(([y,width,depth,z])=>Array.from({length:sides},(_,i)=>{
      const angle=i*Math.PI*2/sides;
      return [Math.sin(angle)*width,y,z+Math.cos(angle)*depth];
    }));
    for(let row=1;row<rings.length;row++) {
      for(let i=0;i<sides;i++) {
        const next=(i+1)%sides, front=i<2||i>9;
        const scalp=row>=6||row===5&&!front;
        const tint=scalp ? (i%4===0 ? hairLight : hair) : row===1 ? shade : front&&row===4 ? pale : skin;
        mesh.face([rings[row-1][i],rings[row-1][next],rings[row][next],rings[row][i]],tint,scalp?9:10);
      }
    }
    mesh.face(rings.at(-1),hairLight,9);
    mesh.face([...rings[0]].reverse(),shade,10);

    const noseBridge=[0,.147,.089], noseTip=[0,.100,.125], noseBase=[0,.093,.106];
    for(const side of [-1,1]) {
      const cheek=[side*.048,.109,.081], wing=[side*.019,.092,.098];
      mesh.face([noseBridge,cheek,wing,noseTip],side===1?skin:pale,10);
      mesh.face([wing,noseBase,noseTip],shade,10);
      mesh.face([[side*.052,.113,.083],[side*.084,.108,.056],[side*.065,.078,.073],[side*.052,.086,.084]],shade,10);
      mesh.tube([side*.095,.076,-.008],[side*.105,.139,-.010],.017,.020,skin,6,10);
      mesh.tube([side*.112,.093,.002],[side*.112,.125,.002],.009,.011,shade,5,10);
      mesh.tube([side*.099,.146,-.012],[side*.094,.181,-.031],.010,.012,hair,4,9);

      const lens=[[-.044,.010],[-.038,-.012],[-.025,-.023],[.024,-.020],[.039,-.007],[.043,.014],[.024,.018],[-.028,.018]];
      const surface=([x,y],size,lift)=>{
        const width=side*.048+x*size;
        return [width,.144+y*size,.109-Math.abs(width)*.32+lift];
      };
      mesh.face(lens.map(v=>surface(v,1.10,0)),side===1?clotted:dark,11);
      mesh.face(lens.map(v=>surface(v,.83,.003)),side===1?[.079,.024,.021]:[.053,.068,.066],11);
      if(side===-1) mesh.face([[-.022,.001],[-.011,.012],[.011,.008],[.018,-.003],[.001,-.012]].map(v=>surface(v,.82,.006)),
        [.48,.47,.35],10);
      mesh.tube([side*.087,.150,.080],[side*.109,.136,.004],.006,.004,dark,5,11);
      mesh.face([[side*.044,.069,.083],[side*.031,.054,.091],[side*.024,.044,.090],[side*.038,.051,.081]],shade,10);
    }
    mesh.face([[-.045,.077,.084],[-.023,.073,.098],[0,.068,.105],[.026,.072,.097],[.044,.077,.083],
      [.028,.055,.092],[0,.045,.099],[-.028,.055,.092]],lip,10);
    mesh.face([[-.032,.073,.094],[-.018,.069,.104],[0,.064,.108],[.025,.069,.102],[.039,.074,.090],
      [.022,.058,.103],[0,.053,.108],[-.024,.060,.102]],[.109,.078,.062],10);
    mesh.face([[-.026,.069,.103],[0,.065,.110],[.027,.069,.103],[.018,.061,.106],[0,.058,.113],[-.021,.063,.107]],
      [.621,.586,.444],10);
    mesh.face([[-.019,.031,.083],[0,.028,.093],[.020,.032,.081],[.008,.040,.092],[-.008,.038,.092]],pale,10);
    for (const [a,b,c] of [
      [[.081,.169,.054],[.053,.140,.106],[.019,.074,.107]],
      [[.057,.202,.083],[.020,.173,.102],[-.016,.156,.116]],
      [[-.078,.092,.057],[-.051,.077,.096],[-.036,.016,.084]]
    ]) {
      mesh.face([a,[b[0]+.013,b[1]+.017,b[2]],c,b],blood,11);
      mesh.tube(a,b,.006,.007,clotted,4,11);
      mesh.tube(b,c,.007,.002,clotted,4,11);
    }
    for(let i=0;i<mesh.data.length;i+=10) {
      const [x,y,z]=mesh.data.slice(i,i+3);
      const jaw=Math.max(0,1-y/.12);
      mesh.data[i]=x*(x>0?1.18:.85)+jaw*.041;
      mesh.data[i+1]=y-x*.28-jaw*(x>0?.038:-.008);
      mesh.data[i+2]=z+x*.12+jaw*jaw*.123;
    }
    return mesh.data;
  }

  const faceGeometry=makeFace();

  // One continuous lobe from wrist to fingertips. Shallow ridges mark the
  // former finger joints without splitting the silhouette.
  function drawHand(mesh,point,hand,side) {
    const vertex=(x,y,z)=>point([hand[0]+x,hand[1]+y,hand[2]+z]);
    const sections=[
      [-.042,.029,.026,.008],[.018,.054,.032,0],
      [.077,.059,.024,-.008],[.119,.047,.017,-.022],[.146,.025,.009,-.032]
    ];
    const rings=sections.map(([z,w,h,lift])=>Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4;
      return vertex(Math.cos(a)*w,lift+Math.sin(a)*h,z-side*.011*Math.cos(a));
    }));
    for(let j=1;j<rings.length;j++) for(let i=0;i<8;i++) {
      const k=(i+1)%8;
      mesh.face([rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i]],i<4?skin:shade,10);
    }
    mesh.face([...rings[0]].reverse(),shade,10);
    mesh.face(rings.at(-1),pale,10);
    for(const x of [-.024,0,.024]) {
      mesh.face([vertex(x,.026,.044),vertex(x+.006,.019,.073),
        vertex(x*.73,-.009,.12),vertex(x-.003,.012,.084)],shade,10);
    }
  }

  function drawFace(mesh,center,yaw,pitch,chew=0) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    for(let i=0;i<faceGeometry.length;i+=10) {
      const x=faceGeometry[i], baseY=faceGeometry[i+1], pz=faceGeometry[i+2];
      const py=baseY-chew*Math.max(0,1-baseY/.094)*.038;
      const ny=faceGeometry[i+4], nz=faceGeometry[i+5];
      const localZ=py*sp+pz*cp, normalZ=ny*sp+nz*cp;
      mesh.data.push(center[0]+x*cy+localZ*sy,center[1]+py*cp-pz*sp,center[2]-x*sy+localZ*cy,
        faceGeometry[i+3]*cy+normalZ*sy,ny*cp-nz*sp,-faceGeometry[i+3]*sy+normalZ*cy,
        faceGeometry[i+6],faceGeometry[i+7],faceGeometry[i+8],faceGeometry[i+9]);
    }
  }

  function bodyPose(enemy,floor) {
    const lift=enemy.kind==='ceiling'?(enemy.lift??(enemy.dead?0:1)):0;
    const roof=Station.ceilingAt(enemy.x,enemy.z);
    return {y:floor+(roof-floor)*lift,roll:Math.PI*lift,lift};
  }

  function aimPoint(enemy,floor,side) {
    const pose=bodyPose(enemy,floor), c=Math.cos(enemy.yaw),s=Math.sin(enemy.yaw);
    const h=.51-.14*pose.lift+ease(enemy.stand??0)*.62, forward=.075+.12*pose.lift;
    const lateral=side*Math.cos(pose.roll)-h*Math.sin(pose.roll);
    return [enemy.x+s*forward+c*lateral,pose.y+h*Math.cos(pose.roll)+side*Math.sin(pose.roll),enemy.z+c*forward-s*lateral];
  }

  function draw(mesh,enemy,time,rummage=0) {
    const {x,z,yaw,phase=0,moving=0,attack=0,dead=false,impact=0,y=0}=enemy;
    const pose=bodyPose(enemy,y), start=mesh.data.length;
    const ceiling=enemy.kind==='ceiling';
    const top=ceiling?shirt:floorShirt, trim=ceiling?hem:floorHem, trousers=ceiling?shorts:floorShorts;
    const point=p=>p;
    const tube=(a,b,w,v,color,segments=7,mat=9)=>mesh.tube(point(a),point(b),w,v,color,segments,mat);
    const box=(a,w,h,d,color,mat=9)=>mesh.box(...a,w,h,d,color,mat);
    const wound=(a,b,r,side)=>{
      for(let i=0;i<3;i++) {
        const t=.24+i*.22;
        const [u,v,w]=a.map((value,k)=>value+(b[k]-value)*t);
        const points=[[u-side*r*.47,v+.022,w+r*.83],[u+side*r*.35,v-.006,w+r*.96],
          [u+side*r*.66,v-.041,w+r*.75],[u-side*r*.21,v-.031,w+r*.94]];
        mesh.face(points.map(point),i===1?clotted:shade,11);
        mesh.face([points[0],points[1],[u+side*r*.20,v-.048,w+r*1.14]].map(point),pale,10);
      }
    };
    const wave=Math.cos(phase), drag=(1-wave)*.5*moving;
    const paw=Math.sin(time*8.6)*rummage;
    const flinch=impact/.28;
    const forward=rummage*.23+attack*.35+drag*.115-flinch*.135;
    const grip=pose.lift;
    const limp=ceiling?Math.sin(phase*.5)*moving:0;
    const fallFromCeiling=(enemy.deathLift??0)>.10;
    const timeSinceHit=enemy.deathAge??2.3;
    const stand=ease(enemy.stand??0);
    const struggle=dead&&fallFromCeiling&&enemy.deathLift>.73 ? 1-ease((timeSinceHit-.25)/.29) : 0;
    const hesitation=struggle*Math.sin(timeSinceHit*21);
    const collapse=dead?ease((timeSinceHit-(fallFromCeiling?.41:.09))/(fallFromCeiling?1.82:1.75)):0;
    const delayed=dead?ease((timeSinceHit-(fallFromCeiling?.64:.23))/(fallFromCeiling?1.95:1.94)):0;
    const upper=lerp([limp*.09,.67-grip*.31+Math.sin(time*2.7)*.018-drag*.075+limp*.038,
      -.064+forward+grip*.36],[.05+limp*.07,1.31-limp*.092,.18+attack*.24],stand);
    const shoulders=lerp(upper,[-.056,.155,-.445],collapse);
    const pelvisY=mix(.037,.73+limp*.062,stand*(1-collapse));
    const pelvis=[0,pelvisY,-.063];
    tube(pelvis,[0,pelvisY+.177,-.067],.142,.194,trousers,8);
    tube([0,pelvisY+.171,-.067],[0,pelvisY+.293,-.073],.194,.164,trousers,8);
    tube([0,pelvisY+.273,-.069],shoulders,.162,.204,top,9);
    tube([0,pelvisY+.253,-.063],[0,pelvisY+.305,-.068],.162,.174,trim,8);
    wound([-.055,pelvisY+.273,-.063],[-.069,shoulders[1],shoulders[2]],.16,1);
    wound([.070,pelvisY+.283,-.065],[.062,shoulders[1],shoulders[2]],.164,-1);
    for(let i=0;ceiling&&i<13;i++) {
      const a=i*2*Math.PI/13, b=a+.39;
      const edge=(angle,r,h)=>[Math.cos(angle)*r,h+pelvisY-.037,-.069+Math.sin(angle)*r];
      const sway=grip*(.13+Math.sin(time*5+i)*.058+limp*.094);
      mesh.face([edge(a,.173,.345),edge(b,.173,.345),edge(b,.181,.306+sway*.43),
        edge(a+.12,.195,.275-(i*7%5)*.021+sway)].map(point),i%3===0?hem:shirt,9);
    }
    const head=[mix(rummage?paw*.032:Math.sin(phase)*moving*.035,-.086,collapse),
      shoulders[1]+mix(.068,.005,collapse),shoulders[2]+mix(.079,-.139,collapse)];
    tube(shoulders,head,.068,.055,skin,7,10);
    const chew=rummage*(.5+.5*Math.sin(time*11));
    const headYaw=mix(paw*.08+limp*.34+(enemy.headTurn??0),-.32,delayed);
    const headPitch=mix(rummage*(.28+chew*.18)-attack*.19-flinch*.30-grip*.18,-1.16,delayed);
    drawFace(mesh,head,headYaw,headPitch,chew);
    if(ceiling) {
      const face=([x,y,z])=>{
        const depth=y*Math.sin(headPitch)+z*Math.cos(headPitch);
        return [head[0]+x*Math.cos(headYaw)+depth*Math.sin(headYaw),head[1]+y*Math.cos(headPitch)-z*Math.sin(headPitch),
          head[2]+depth*Math.cos(headYaw)-x*Math.sin(headYaw)];
      };
      for (const [center,height] of [[-.044,.156],[.064,.130]]) {
        const corners=[[-.032,-.017],[.031,-.018],[.036,.016],[-.031,.020]].map(([u,v])=>face([center+u,height+v,.120]));
        for(let i=0;i<4;i++) mesh.tube(corners[i],corners[(i+1)%4],.0042,.0038,dark,4,11);
      }
      mesh.tube(face([-.011,.159,.124]),face([.032,.141,.124]),.004,.0035,dark,4,11);
    }

    for(const side of [-1,1]) {
      const beat=(1-Math.cos(phase+(ceiling?(side===1?2.45:.16):side*.31)))*.5*moving;
      const step=Math.sin(phase+(ceiling&&side===1?.93:0))*side*moving;
      const asym=ceiling&&side===1?1.38:.79;
      const walkingBeat=Math.sin(phase+(side===1?2.54:0))*moving;
      const weak=side===1?.43:1;
      const standingKnee=[side*.132,.411+Math.max(0,walkingBeat)*.084*weak,.13+walkingBeat*.22*weak];
      const standingHeel=[side*.162,.072+Math.max(0,walkingBeat)*.109*weak,-.044+walkingBeat*.30*weak];
      const standingBlend=stand*(1-collapse);
      const knee=lerp(lerp([side*(.161+beat*.033+.19*grip*asym),.270+beat*.182+grip*.08,.323-beat*.050-grip*.69],
        standingKnee,stand),
        [side*.18,.105,.29],collapse);
      const heel=lerp(lerp([side*(.202+beat*.051+.15*grip*asym),.068+Math.max(0,step)*.084,.568-beat*.235+attack*.29-grip*1.12],
        standingHeel,stand),
        [side*.27,.062,side===1?.59:.49],delayed);
      tube([side*.107,pelvisY+.127-standingBlend*.105,-.008],knee,.111,.080,trousers,8);
      tube([knee[0],knee[1]+.011,knee[2]-.057],knee,.085,.080,seam,7);
      tube(knee,heel,.069,.043,skin,7,10);
      wound(knee,heel,.053,side);
      box([heel[0],heel[1],heel[2]+.040],.139,.120,.253,boot);
      box([heel[0],heel[1]-.041,heel[2]+.049],.145,.044,.257,sole);
      const bicep=[side*.187,shoulders[1]+(side===1?.048:-.026),shoulders[2]];
      tube(shoulders,bicep,.102,side===1?.104:.072,top,7);
      const elbow=lerp(lerp([side*(.235+rummage*.017+grip*.18*asym),.360+grip*.073,
        shoulders[2]-.097+rummage*.347+attack*.29+grip*(side===1?-.22:.05)],
        [side*.25,.99+attack*.19,shoulders[2]+walkingBeat*.14+attack*.26],stand),
      [side*.28,.076,-.26],collapse);
      const ceilingHand=[side*(.263+paw*.049+.18*grip+hesitation*.055),
        .084-.055*grip+Math.max(0,-step)*grip*.11+attack*.095+(side===1?ease((timeSinceHit-.09)/.18)*struggle*.27:hesitation*.011),
        -.21+rummage*.93+paw*side*.138+drag*.234+attack*.42+grip*(.73+.24*step)+hesitation*side*.09];
      const hand=lerp(lerp(ceilingHand,[side*.29,.68+attack*.53,shoulders[2]-walkingBeat*.16+attack*.48],stand),
      [side*.44,.054,side===1?-.33:-.11],delayed);
      tube(bicep,elbow,.067,.049,skin,7,10);
      tube(bicep,bicep.map((n,i)=>n+(elbow[i]-n)*.49),.079,.071,top,7);
      tube(elbow,hand,.047,.034,pale,7,10);
      wound(elbow,hand,.043,side);
      drawHand(mesh,point,hand,side);
    }
    const roll=pose.roll+hesitation*.13;
    const cr=Math.cos(roll), sr=Math.sin(roll), cy=Math.cos(yaw), sy=Math.sin(yaw);
    for(let i=start;i<mesh.data.length;i+=10) {
      for(const offset of [0,3]) {
        const k=i+offset, a=mesh.data[k], b=mesh.data[k+1], d=mesh.data[k+2];
        const lateral=a*cr-b*sr;
        mesh.data[k]=lateral*cy+d*sy+(offset===0?x:0);
        mesh.data[k+1]=a*sr+b*cr+(offset===0?pose.y:0);
        mesh.data[k+2]=d*cy-lateral*sy+(offset===0?z:0);
      }
    }
  }

  return {draw,aimPoint};
})();
