import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const gameEl=document.getElementById('game'), menu=document.getElementById('menu'), hud=document.getElementById('hud');
const playerHealth=document.getElementById('playerHealth'), enemyHealth=document.getElementById('enemyHealth');
const damage=document.getElementById('damage'), result=document.getElementById('result'), resultTitle=document.getElementById('resultTitle');
let scene,camera,renderer,clock,player,enemy,selected='dance',running=false,ended=false,timeLeft=60;
let yaw=0,pitch=0,keys={},bullets=[],moveStick={x:0,y:0};

function mat(c,rough=.7){return new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:.05});}
function box(w,h,d,c){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.castShadow=true;m.receiveShadow=true;return m}

function makeCharacter(type){
  const g=new THREE.Group();
  const isDante=type==='dante';
  const skin=mat('#dfad83'), clothes=mat(isDante?'#ffd43b':'#d82f54'), pants=mat(isDante?'#26365f':'#252536');
  const legs=box(.34,1.05,.38,isDante?'#26365f':'#252536');legs.position.set(-.25,.72,0);g.add(legs);let legs2=legs.clone();legs2.position.x=.25;g.add(legs2);
  const body=box(.9,1.18,.48,isDante?'#ffd43b':'#d82f54');body.position.y=1.73;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.46,20,14),skin);head.position.y=2.78;head.scale.set(.88,1,.85);head.castShadow=true;g.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.49,20,10,0,Math.PI*2,0,Math.PI*.48),mat(isDante?'#70401d':'#171726'));hair.position.y=2.98;hair.scale.set(1,.72,1);g.add(hair);
  const arm1=box(.25,1.05,.25,isDante?'#ffd43b':'#d82f54');arm1.position.set(-.62,1.75,0);arm1.rotation.z=.08;g.add(arm1);let arm2=arm1.clone();arm2.position.x=.62;arm2.rotation.z=-.08;g.add(arm2);
  const gun=box(.18,.18,.85,'#161826');gun.position.set(.62,1.7,.55);gun.rotation.x=-.08;g.add(gun);
  g.userData={type,health:100};
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;o.receiveShadow=true});
  return g;
}

function init(){
  scene=new THREE.Scene();scene.background=new THREE.Color('#090b20');scene.fog=new THREE.Fog('#090b20',18,48);
  camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,100);camera.rotation.order='YXZ';
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;gameEl.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight('#9eb6ff','#25203a',1.8));
  const sun=new THREE.DirectionalLight('#fff4cf',2.4);sun.position.set(-10,20,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;scene.add(sun);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),mat('#242944'));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(40,40,'#6975a4','#3c4362');grid.position.y=.012;scene.add(grid);
  for(let i=0;i<18;i++){const h=1+Math.random()*4,w=1.5+Math.random()*2,d=1.5+Math.random()*2;const b=box(w,h,d,i%3?'#202742':'#30395c');const a=i/18*Math.PI*2,r=10+Math.random()*7;b.position.set(Math.cos(a)*r,h/2,Math.sin(a)*r);b.rotation.y=Math.random()*.8;scene.add(b)}
  for(let i=0;i<14;i++){const p=box(.3,1.8,.3,'#818dac');p.position.set((i%7-3)*5,0.9,(Math.floor(i/7)*10)-5);scene.add(p)}
  clock=new THREE.Clock();animate();
}

function start(type){
  if(player){scene.remove(player)}if(enemy){scene.remove(enemy)}bullets=[];ended=false;timeLeft=60;selected=type;
  player=makeCharacter(type);enemy=makeCharacter(type==='dante'?'ray':'dante');
  player.position.set(0,0,7);enemy.position.set(0,0,-7);enemy.rotation.y=Math.PI;scene.add(player,enemy);
  document.getElementById('playerName').textContent=type==='dante'?'Dante Blanco':'Raymundo';document.getElementById('enemyName').textContent=type==='dante'?'Raymundo':'Dante Blanco';
  playerHealth.style.width='100%';enemyHealth.style.width='100';menu.classList.add('hidden');hud.classList.add('show');running=true;
  yaw=0;pitch=0;camera.position.set(player.position.x,3.05,player.position.z+5);camera.lookAt(enemy.position);
  if(document.pointerLockElement===null&&matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();
}

function shoot(shooter,target){
  if(!running||ended)return;
  const origin=new THREE.Vector3();shooter.getWorldPosition(origin);origin.y+=2.2;
  const dir=new THREE.Vector3();target.getWorldPosition(dir);dir.sub(origin).normalize();
  const trail=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),mat(shooter===player?'#ffe66b':'#ff5577',.2));trail.position.copy(origin);scene.add(trail);
  const spread=(Math.random()-.5)*.11;dir.x+=spread;dir.normalize();bullets.push({mesh:trail,dir,owner:shooter,life:1.1});
}

function damageTarget(target,amount){
  target.userData.health=Math.max(0,target.userData.health-amount);
  if(target===player){playerHealth.style.width=target.userData.health+'%';damage.classList.add('flash');setTimeout(()=>damage.classList.remove('flash'),100)}else enemyHealth.style.width=target.userData.health+'%';
  if(target.userData.health<=0)finish(target===player?enemy:player);
}

function finish(winner){ended=true;running=false;document.exitPointerLock?.();resultTitle.textContent=winner===player?'¡Victoria de '+(selected==='dante'?'Dante':'Raymundo')+'!':'¡Victoria rival!';result.classList.add('show')}

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.033);if(running&&!ended){
  let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+moveStick.x,my=(keys.KeyS?1:0)-(keys.KeyW?1:0)+moveStick.y;
  const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  player.position.addScaledVector(right,mx*dt*5);player.position.addScaledVector(forward,-my*dt*5);player.position.x=THREE.MathUtils.clamp(player.position.x,-17,17);player.position.z=THREE.MathUtils.clamp(player.position.z,-17,17);
  player.rotation.y=yaw;
  const toP=new THREE.Vector3().subVectors(player.position,enemy.position);toP.y=0;if(toP.length()>3.5){enemy.position.addScaledVector(toP.normalize(),dt*2.15)}else if(toP.length()<2.2)enemy.position.addScaledVector(toP.normalize(),-dt*1.5);
  enemy.position.x=THREE.MathUtils.clamp(enemy.position.x,-17,17);enemy.position.z=THREE.MathUtils.clamp(enemy.position.z,-17,17);enemy.rotation.y=Math.atan2(player.position.x-enemy.position.x,player.position.z-enemy.position.z);
  if(enemy.position.distanceTo(player.position)<12&&Math.random()<dt*.9)shoot(enemy,player);
  for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.mesh.position.addScaledVector(b.dir,dt*18);b.life-=dt;const target=b.owner===player?enemy:player;if(b.mesh.position.distanceTo(new THREE.Vector3(target.position.x,target.position.y+2,target.position.z))<.75){damageTarget(target,7+Math.random()*5);scene.remove(b.mesh);bullets.splice(i,1)}else if(b.life<=0){scene.remove(b.mesh);bullets.splice(i,1)}}
  const camTarget=new THREE.Vector3();player.getWorldPosition(camTarget);camTarget.y+=2.7;
  camera.position.lerp(new THREE.Vector3(player.position.x-Math.sin(yaw)*5,3.25,player.position.z-Math.cos(yaw)*5),.18);camera.lookAt(camTarget);
  timeLeft-=dt;if(timeLeft<=0){finish(player.userData.health>=enemy.userData.health?player:enemy)}document.getElementById('timer').textContent=Math.max(0,Math.ceil(timeLeft));
 }renderer.render(scene,camera)}

init();
document.querySelectorAll('.card').forEach(c=>c.addEventListener('click',()=>start(c.dataset.player)));
window.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')location.reload()});window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('mousedown',()=>{if(running&&document.pointerLockElement)shoot(player,enemy)});window.addEventListener('mousemove',e=>{if(document.pointerLockElement){yaw-=e.movementX*.0025;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002, -.35,.35)}});
renderer?.domElement?.addEventListener('click',()=>{if(running&&matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.()});
document.getElementById('again').onclick=()=>location.reload();
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

const stick=document.getElementById('stick'),left=document.getElementById('touchleft');let stickId=null;
left.addEventListener('pointerdown',e=>{stickId=e.pointerId;left.setPointerCapture(e.pointerId)});left.addEventListener('pointermove',e=>{if(e.pointerId!==stickId)return;const r=left.getBoundingClientRect(),x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2),l=Math.min(42,Math.hypot(x,y)),a=Math.atan2(y,x);moveStick.x=Math.cos(a)*l/42;moveStick.y=-Math.sin(a)*l/42;stick.style.transform=`translate(${Math.cos(a)*l}px,${Math.sin(a)*l}px)`});left.addEventListener('pointerup',()=>{stickId=null;moveStick={x:0,y:0};stick.style.transform='translate(0,0)'});
document.getElementById('touchfire').addEventListener('pointerdown',e=>{e.preventDefault();shoot(player,enemy)});
let lookId=null,lastX=0,lastY=0;const look=document.getElementById('touchlook');look.addEventListener('pointerdown',e=>{lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;look.setPointerCapture(e.pointerId)});look.addEventListener('pointermove',e=>{if(e.pointerId!==lookId)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;yaw-=dx*.008;pitch=THREE.MathUtils.clamp(pitch-dy*.004,-.35,.35)});
