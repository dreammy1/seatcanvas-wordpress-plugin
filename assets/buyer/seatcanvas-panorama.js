import * as THREE from "./vendor/three.module.js";

// Equirectangular media is shown inside a sphere. The procedural venue remains
// available if an image cannot be loaded.
export function createPanorama(container, media, onError) {
  const overlay=document.createElement("div");
  overlay.className="scb-panorama";
  overlay.setAttribute("aria-label","360 degree seat panorama");
  container.append(overlay);
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute("aria-label","360 degree panorama. Drag or use arrow keys to look around.");
  overlay.append(canvas);
  const caption=document.createElement("span");
  caption.className="scb-panorama-caption";caption.textContent="Venue panorama";
  overlay.append(caption);
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(70,1,.1,100);
  const geometry=new THREE.SphereGeometry(50,48,24);geometry.scale(-1,1,1);
  const material=new THREE.MeshBasicMaterial({color:0x202b3b});
  scene.add(new THREE.Mesh(geometry,material));
  let yaw=0,pitch=0,fov=70,drag=null,disposed=false,texture=null;
  function render(){
    if(disposed)return;
    camera.rotation.order="YXZ";camera.rotation.y=yaw;camera.rotation.x=pitch;
    camera.fov=fov;camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function resize(){
    if(disposed)return;
    const r=overlay.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);
    renderer.setSize(w,h,false);camera.aspect=w/h;render();
  }
  function load(url,full){
    if(!url)return;
    new THREE.TextureLoader().load(url,loaded=>{
      if(disposed){loaded.dispose();return}
      loaded.colorSpace=THREE.SRGBColorSpace;
      if(full || !texture){texture?.dispose();texture=loaded;material.map=loaded;material.color.set(0xffffff);material.needsUpdate=true;render()}
      else loaded.dispose();
    },undefined,()=>{if(!disposed&&!texture)onError?.()});
  }
  const saveData=navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory<=2);
  load(media.previewUrl || media.viewFromSeatUrl,false);
  if(!saveData && media.viewFromSeatUrl!==media.previewUrl)load(media.viewFromSeatUrl,true);
  canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener("pointermove",e=>{
    if(!drag)return;
    yaw+=(e.clientX-drag.x)*.004;pitch=Math.max(-Math.PI/3,Math.min(Math.PI/3,pitch+(e.clientY-drag.y)*.004));
    drag={x:e.clientX,y:e.clientY};render();
  });
  for(const name of ["pointerup","pointercancel"])canvas.addEventListener(name,()=>{drag=null});
  canvas.addEventListener("wheel",e=>{e.preventDefault();fov=Math.max(35,Math.min(90,fov+Math.sign(e.deltaY)*4));render()},{passive:false});
  canvas.addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","-"].includes(e.key))return;
    e.preventDefault();
    if(e.key==="ArrowLeft")yaw-=.1;if(e.key==="ArrowRight")yaw+=.1;
    if(e.key==="ArrowUp")pitch=Math.min(Math.PI/3,pitch+.1);
    if(e.key==="ArrowDown")pitch=Math.max(-Math.PI/3,pitch-.1);
    if(e.key==="+")fov=Math.max(35,fov-4);if(e.key==="-")fov=Math.min(90,fov+4);
    render();
  });
  const observer=new ResizeObserver(resize);observer.observe(overlay);resize();
  return {zoomIn(){fov=Math.max(35,fov-4);render()},zoomOut(){fov=Math.min(90,fov+4);render()},destroy(){disposed=true;observer.disconnect();texture?.dispose();geometry.dispose();material.dispose();renderer.dispose();overlay.remove()}};
}
