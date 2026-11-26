// Minimal glTF 2.0 (.glb) loader for three.js r149 (global THREE). No dependencies, works from file:// because models are embedded (models.js).
// Supports: node trees, PBR materials (+textures), skinned meshes, animation clips, instancing helpers.
const GLB=(()=>{
 const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
 const db={},pending=[],G={ready:false,missing:[]};
 const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
 function parse(u8){const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);if(dv.getUint32(0,true)!==0x46546C67)throw new Error('not a glb');
  let off=12,json,bin;while(off<u8.byteLength){const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true),chunk=u8.subarray(off+8,off+8+len);
   if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(chunk));else if(type===0x004E4942)bin=chunk;off+=8+len}
  return{json,bin,acc:{},geo:{},mat:{},tex:{},built:null}}
 function acc(g,i){if(g.acc[i])return g.acc[i];const a=g.json.accessors[i],bv=g.json.bufferViews[a.bufferView],T=CT[a.componentType],n=NC[a.type],es=T.BYTES_PER_ELEMENT,
   base=g.bin.byteOffset+(bv.byteOffset||0)+(a.byteOffset||0),stride=bv.byteStride||n*es;let out;
  if(stride===n*es)out=new T(g.bin.buffer.slice(base,base+a.count*n*es));
  else{out=new T(a.count*n);const sv=new T(g.bin.buffer.slice(base,base+(a.count-1)*stride+n*es+es)),st=stride/es;for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)out[k*n+c]=sv[k*st+c]}
  return g.acc[i]={array:out,n,normalized:!!a.normalized,count:a.count}}
 const toFloat=r=>{if(r.array instanceof Float32Array)return r.array;const d=r.array instanceof Uint8Array?255:r.array instanceof Uint16Array?65535:r.array instanceof Int8Array?127:32767,o=new Float32Array(r.array.length);for(let i=0;i<o.length;i++)o[i]=r.normalized?Math.max(r.array[i]/d,-1):r.array[i];return o};
 function geo(g,mi,pi){const k=mi+'_'+pi;if(g.geo[k])return g.geo[k];const p=g.json.meshes[mi].primitives[pi],at=p.attributes,Gm=new THREE.BufferGeometry();
  const A=(name,key,f)=>{if(at[key]===undefined)return;const r=acc(g,at[key]);Gm.setAttribute(name,f?new THREE.BufferAttribute(toFloat(r),r.n):new THREE.BufferAttribute(r.array,r.n,r.normalized))};
  A('position','POSITION',true);A('normal','NORMAL',true);A('uv','TEXCOORD_0',true);A('color','COLOR_0',true);
  if(at.JOINTS_0!==undefined){Gm.setAttribute('skinIndex',new THREE.BufferAttribute(Uint16Array.from(acc(g,at.JOINTS_0).array),4));Gm.setAttribute('skinWeight',new THREE.BufferAttribute(toFloat(acc(g,at.WEIGHTS_0)),4))}
  if(p.indices!==undefined)Gm.setIndex(new THREE.BufferAttribute(acc(g,p.indices).array,1));
  if(at.NORMAL===undefined)Gm.computeVertexNormals();Gm.computeBoundingSphere();Gm.computeBoundingBox();return g.geo[k]=Gm}
 // textures decode asynchronously; materials reference the Texture objects straight away
 G.onTexture=async(tex,u8,mime)=>{const url=URL.createObjectURL(new Blob([u8],{type:mime}));const img=new Image();img.src=url;await img.decode();tex.image=img;tex.needsUpdate=true};
 function tex(g,ti,srgb){const t=g.json.textures[ti],key=t.source+'_'+(srgb?1:0);if(g.tex[key])return g.tex[key];
  const im=g.json.images[t.source],bv=g.json.bufferViews[im.bufferView],u8=g.bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength),T=new THREE.Texture();
  T.flipY=false;T.wrapS=T.wrapT=THREE.RepeatWrapping;T.anisotropy=4;if(srgb)T.encoding=THREE.sRGBEncoding;
  pending.push(G.onTexture(T,u8,im.mimeType||'image/jpeg'));return g.tex[key]=T}
 function mat(g,mi){if(mi===undefined)return g.mat.def||(g.mat.def=new THREE.MeshStandardMaterial({color:0xcccccc,roughness:.8,metalness:0}));
  if(g.mat[mi])return g.mat[mi];const m=g.json.materials[mi],pb=m.pbrMetallicRoughness||{},M=new THREE.MeshStandardMaterial();M.name=m.name||'';
  const bc=pb.baseColorFactor||[1,1,1,1];M.color.setRGB(bc[0],bc[1],bc[2]);M.opacity=bc[3];
  M.metalness=pb.metallicFactor===undefined?1:pb.metallicFactor;M.roughness=pb.roughnessFactor===undefined?1:pb.roughnessFactor;
  if(pb.baseColorTexture)M.map=tex(g,pb.baseColorTexture.index,true);
  if(pb.metallicRoughnessTexture){const t=tex(g,pb.metallicRoughnessTexture.index,false);M.roughnessMap=t;M.metalnessMap=t}
  if(m.normalTexture){M.normalMap=tex(g,m.normalTexture.index,false);const s=m.normalTexture.scale===undefined?1:m.normalTexture.scale;M.normalScale.set(s,s)}
  if(m.emissiveFactor){M.emissive.setRGB(m.emissiveFactor[0],m.emissiveFactor[1],m.emissiveFactor[2]);const es=m.extensions&&m.extensions.KHR_materials_emissive_strength;M.emissiveIntensity=es?es.emissiveStrength:1}
  if(m.alphaMode==='BLEND'){M.transparent=true;M.depthWrite=false}else if(m.alphaMode==='MASK'){M.alphaTest=m.alphaCutoff===undefined?.5:m.alphaCutoff}
  if(m.doubleSided)M.side=THREE.DoubleSide;return g.mat[mi]=M}
 const safe=s=>(s||'n').replace(/[\[\]\.:\/ ]/g,'_');
 function build(g){const J=g.json,nodes=[],used=new Set(),joints=new Set();(J.skins||[]).forEach(s=>s.joints.forEach(j=>joints.add(j)));
  J.nodes.forEach((nd,i)=>{const o=joints.has(i)?new THREE.Bone():new THREE.Object3D();let nm=safe(nd.name),k=1;while(used.has(nm))nm=safe(nd.name)+'_'+(k++);used.add(nm);o.name=nm;
   if(nd.matrix)new THREE.Matrix4().fromArray(nd.matrix).decompose(o.position,o.quaternion,o.scale);else{if(nd.translation)o.position.fromArray(nd.translation);if(nd.rotation)o.quaternion.fromArray(nd.rotation);if(nd.scale)o.scale.fromArray(nd.scale)}nodes[i]=o});
  const root=new THREE.Group(),skinned=[];
  J.nodes.forEach((nd,i)=>{(nd.children||[]).forEach(c=>nodes[i].add(nodes[c]));
   if(nd.mesh!==undefined)J.meshes[nd.mesh].primitives.forEach((p,pi)=>{const ge=geo(g,nd.mesh,pi),ma=mat(g,p.material);if(ge.attributes.color&&!ma.vertexColors){ma.vertexColors=true}
    const m=nd.skin!==undefined?new THREE.SkinnedMesh(ge,ma):new THREE.Mesh(ge,ma);m.name=nodes[i].name+'_m'+pi;m.frustumCulled=nd.skin===undefined;nodes[i].add(m);if(nd.skin!==undefined)skinned.push([m,nd.skin])})});
  (J.scenes[J.scene||0].nodes).forEach(i=>root.add(nodes[i]));root.updateMatrixWorld(true);
  skinned.forEach(([m,si])=>{const sk=J.skins[si],inv=acc(g,sk.inverseBindMatrices).array,bi=sk.joints.map((j,k)=>new THREE.Matrix4().fromArray(inv,k*16));
   m.bind(new THREE.Skeleton(sk.joints.map(j=>nodes[j]),bi),m.matrixWorld)});
  const clips={};(J.animations||[]).forEach(an=>{const tr=[];an.channels.forEach(ch=>{const s=an.samplers[ch.sampler],t=toFloat(acc(g,s.input)),v=toFloat(acc(g,s.output)),node=nodes[ch.target.node];if(!node)return;
    const P=ch.target.path;if(P==='rotation')tr.push(new THREE.QuaternionKeyframeTrack(node.name+'.quaternion',t,v));
    else if(P==='translation')tr.push(new THREE.VectorKeyframeTrack(node.name+'.position',t,v));else if(P==='scale')tr.push(new THREE.VectorKeyframeTrack(node.name+'.scale',t,v))});
   clips[an.name]=new THREE.AnimationClip(an.name,-1,tr)});
  root.userData.clips=clips;root.userData.nodes=Object.fromEntries(nodes.map(n=>[n.name,n]));return root}
 G.add=(name,b)=>{try{db[name]=parse(typeof b==='string'?b64(b):b)}catch(e){G.missing.push(name);console.warn('glb parse failed',name,e)}};
 // resolves when every texture has decoded
 G.loadAll=async()=>{if(typeof MODELS!=='undefined')for(const k of Object.keys(MODELS))G.add(k,MODELS[k]);
  for(const k of Object.keys(db)){try{build(db[k])}catch(e){console.warn('glb build failed',k,e);G.missing.push(k);delete db[k]}} // building creates the materials+textures; then wait for every decode
  await Promise.all(pending.splice(0)).catch(e=>console.warn('texture decode',e));G.ready=true};
 G.has=n=>!!db[n];
 // fresh scene-graph instance (geometry, materials & textures are shared between instances)
 G.make=name=>{const g=db[name];if(!g)return null;return build(g)};
 G.mixer=root=>new THREE.AnimationMixer(root);
 // baked (world-space, un-skinned) geometry parts for InstancedMesh use: [{geometry,material}]
 G.parts=name=>{const g=db[name];if(!g)return[];if(g.parts)return g.parts;const root=build(g),out=[];root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh){const ge=o.geometry.clone().applyMatrix4(o.matrixWorld);out.push({geometry:ge,material:o.material})}});return g.parts=out};
 G.box=name=>{const g=db[name];if(!g)return new THREE.Box3(new THREE.Vector3(-.5,0,-.5),new THREE.Vector3(.5,1,.5));if(g.bb)return g.bb;const r=build(g);return g.bb=new THREE.Box3().setFromObject(r)};
 return G})();
