import * as THREE from 'three';
import {sunlight} from './sunlight.js';

// The binder uses the same shoulder pivot and rotation as the player's right arm.
export function caseBinder(){
  const joint=new THREE.Group();
  joint.position.set(0,1.38,.03);
  const cover=new THREE.Group();
  cover.position.set(.277,1.008-1.38,.422-.03);
  cover.rotation.set(-.14,.93,-.24);
  joint.add(cover);
  const card=document.createElement('canvas');
  card.width=384; card.height=512;
  const c=card.getContext('2d');
  c.fillStyle='#a52a19';c.fillRect(0,0,384,512);
  c.fillStyle='#621b12';c.fillRect(0,0,34,512);
  c.fillStyle='#f4aa40';c.fillRect(36,0,7,512);c.fillRect(43,400,341,58);
  c.fillStyle='#f9ead1';c.fillRect(65,71,298,214);
  c.textAlign='center';
  c.fillStyle='#49251a';c.font='bold 28px monospace';c.fillText('KNG / 01',214,119);
  c.fillRect(91,139,244,4);c.font='bold 46px sans-serif';c.fillText('FAIL',214,195);
  c.font='bold 32px sans-serif';c.fillText('PEMERIKSAAN',214,242,258);
  c.fillStyle='#451d19';c.font='bold 25px monospace';c.fillText('REKOD CARUMAN',214,439);
  const map=new THREE.CanvasTexture(card);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  function part(w,h,d,x,y,z,color,texture=null){
    const mat=new THREE.MeshStandardMaterial({color,map:texture,roughness:.53});
    mat.onBeforeCompile=sunlight;
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);mesh.castShadow=true;
    cover.add(mesh);
    return mesh;
  }
  part(.382,.508,.081,.172,.105,0,0xffefd1);
  part(.036,.55,.113,-.034,.105,0,0x862019);
  for(const side of [-1,1]){
    part(.42,.55,.012,.172,.105,.05*side,0xab2b1a);
    const label=part(.414,.542,.002,.172,.105,.057*side,0xffffff,map);
    if(side<0)label.rotation.y=Math.PI;
    part(.046,.084,.004,.384,.105+side*.09,0,side<0?0xffbd3b:0x1b787a);
  }
  return joint;
}
