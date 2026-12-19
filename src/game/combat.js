import {caseBinder} from './binder.js';
import * as THREE from 'three';

export function buildCombat(group, body) {
  const joint = (parent,x,y,z) => {
    const node = new THREE.Group();
    node.position.set(x,y,z);
    parent.add(node);
    return node;
  };
  const cloth = new THREE.MeshStandardMaterial({color:0x263643});
  const cuff = new THREE.MeshStandardMaterial({color:0xe6e3db});
  const skin = new THREE.MeshStandardMaterial({color:0xbb7957});
  const sphere = new THREE.SphereGeometry(1,12,9);
  function part(parent,geometry,material,x,y,z,w=1,h=1,d=1) {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow=true;
    parent.add(mesh);
  }
  const shoulders=joint(group,0,0,0);
  const arms=[-1,1].map(side=>{
    const upper=joint(shoulders,side*.219,1.365,.03);
    part(upper,sphere,cloth,0,0,0,.089,.091,.092);
    part(upper,new THREE.CylinderGeometry(.088,.067,.32,12),cloth,0,-.16,0);
    const elbow=joint(upper,0,-.32,0);
    part(elbow,sphere,cloth,0,0,0,.07,.073,.07);
    part(elbow,new THREE.CylinderGeometry(.069,.048,.258,12),cuff,0,-.129,0);
    part(elbow,new THREE.CylinderGeometry(.053,.053,.042,12),cloth,0,-.232,0);
    const fist=joint(elbow,0,-.305,0);
    part(fist,sphere,skin,0,0,0,.066,.076,.065);
    for(let i=0;i<4;i++) part(fist,sphere,skin,.028*side,-.038,(i-1.5)*.032,.041,.039,.021);
    part(fist,sphere,skin,-side*.037,-.003,.046,.036,.05,.03);
    return {upper,elbow,fist,side};
  });
  const grip=arms[0].fist;
  const folder=caseBinder();

  const pen=new THREE.Group();
  const ink=new THREE.MeshStandardMaterial({color:0x1853ae,metalness:.35});
  const brass=new THREE.MeshStandardMaterial({color:0xffbf45,metalness:.5});
  part(pen,new THREE.CylinderGeometry(.032,.032,.52,12),ink,0,-.15,0);
  part(pen,new THREE.CylinderGeometry(.036,.036,.05,12),brass,0,-.37,0);
  part(pen,new THREE.CylinderGeometry(.034,.003,.12,12),brass,0,-.47,0);
  part(pen,new THREE.BoxGeometry(.012,.17,.023),brass,.038,.025,0);
  grip.add(folder,pen);
  const glow=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const arcs=[0,1,2].map(()=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.45,.014,6,48,4.9),glow);
    group.add(ring);
    return ring;
  });
  return (time,walk,move,hit,chamber,storm,sprint,weapon,order)=>{
    folder.visible=weapon===1;
    pen.visible=weapon===2;
    const kick=move===2;
    const twist=kick ? -.28*hit : (move===0?-1:1)*.58*hit;
    shoulders.rotation.y=twist;
    const energy=Math.max(storm,sprint,order ? .9 : 0);
    glow.color.setHex(order ? 0xd28aff : storm>0 ? 0x53eaff : 0xffb124);
    glow.opacity=.86*energy;
    body.material.emissive.copy(glow.color);
    body.material.emissiveIntensity=energy*(.26+.11*Math.sin(time*17));
    for(const mat of [cloth,cuff,skin]){
      mat.emissive.copy(body.material.emissive);
      mat.emissiveIntensity=body.material.emissiveIntensity;
    }
    arcs.forEach((ring,i)=>{
      ring.visible=energy>0;
      const t=(time*1.6+i/3)%1;
      ring.position.y=.16+t*1.65;
      ring.rotation.set(1.57+.34*Math.sin(time*6+i),0,time*9+i*2);
      ring.scale.setScalar(.75+.42*Math.sin(t*Math.PI));
    });
    for(const {upper,elbow,fist,side} of arms){
      const reach=!kick && side===(move===0?1:-1) ? hit : 0;
      upper.rotation.set(-.36-.28*walk*side-1.18*reach+.35*chamber+.4*hit*(kick?1:0)-storm,
        side*(.18*reach-.14),side*(.14+.94*storm+.25*hit),'YXZ');
      if(side===-1 && weapon===1) upper.rotation.y+=.82*Math.sin(hit*Math.PI);
      elbow.rotation.x=-1.76+1.68*reach+.72*storm*(1-reach);
      fist.rotation.y=weapon ? 0 : side*reach*1.4;
      fist.rotation.x=weapon===2 ? .5*(1-reach) : 0;
    }
    return twist;
  };
}
