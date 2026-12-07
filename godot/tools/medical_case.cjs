'use strict';

const red = [.67,.077,.055], lip = [.52,.047,.034], enamel = [.90,.855,.735];
const base = [.175,.177,.169], seam = [.092,.084,.074];
const type = {
  F:['111','100','110','100','100'], I:['111','010','010','010','111'],
  R:['110','101','110','101','101'], S:['111','100','111','001','111'],
  T:['111','010','010','010','010'], A:['010','101','111','101','101'],
  D:['110','101','101','101','110']
};

function contour(w,d,cut,y) {
  return [[-w+cut,y,-d],[-w,y,-d+cut],[-w,y,d-cut],[-w+cut,y,d],
    [w-cut,y,d],[w,y,d-cut],[w,y,-d+cut],[w-cut,y,-d]];
}

function skin(mesh,lower,upper,color,material=29) {
  for(let i=0;i<lower.length;i++) {
    const j=(i+1)%lower.length;
    mesh.face([lower[i],lower[j],upper[j],upper[i]],color,material);
  }
}

function medicalCase(mesh, empty=false) {
  const sole=contour(.238,.139,.032,-.065);
  const outside=contour(.258,.157,.034,-.042);
  const rim=contour(.264,.164,.035,.008);
  mesh.face([...sole].reverse(),base,11);
  skin(mesh,sole,outside,base,11);
  skin(mesh,outside,rim,base,11);
  for(const x of [-.176,.176]) {
    mesh.box(x,-.063,.104,.074,.025,.056,seam,11);
    mesh.box(x,-.063,-.104,.074,.025,.056,seam,11);
  }
  if(empty) {
    const inside=contour(.230,.130,.026,.008);
    const bottom=contour(.216,.119,.024,-.024);
    skin(mesh,rim,inside,lip);
    skin(mesh,inside,bottom,base,11);
    mesh.face(bottom,seam,11);
    for(const x of [-.145,.145]) mesh.box(x,-.022,0,.015,.008,.189,base,11);
    return;
  }

  const belt=contour(.263,.164,.037,.018);
  const crown=contour(.268,.167,.037,.030);
  const shoulder=contour(.264,.164,.036,.053);
  const top=contour(.242,.143,.032,.072);
  skin(mesh,rim,belt,seam,11);
  skin(mesh,belt,crown,lip);
  skin(mesh,crown,shoulder,red);
  skin(mesh,shoulder,top,[.78,.139,.088]);
  mesh.face(top,red,29);
  for(const x of [-.145,.145]) {
    mesh.box(x,.018,.167,.041,.046,.017,lip,29);
    mesh.box(x,.024,.177,.029,.012,.008,base,11);
    mesh.box(x,.000,-.162,.060,.035,.018,base,11);
  }

  const mark=(x,z,w,d)=>mesh.floor(x,.074,z,w,d,enamel,30);
  mark(0,-.025,.030,.116);
  for(const side of [-1,1]) {
    mark(side*.038,-.025,.046,.030);
    for(const end of [-1,1]) {
      mark(side*.078,-.025+end*.070,.063,.008);
      mark(side*.106,-.025+end*.050,.008,.034);
    }
  }
  let x=-.121;
  for(const letter of 'FIRST AID') {
    if(letter===' ') {x+=.014; continue;}
    for(const [row,pixels] of type[letter].entries()) for(const [column,pixel] of [...pixels].entries()) {
      if(pixel==='1') mark(x+column*.008,.070+row*.007,.0082,.0072);
    }
    x+=.030;
  }
}

module.exports={medicalCase};
