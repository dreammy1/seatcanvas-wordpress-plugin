(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.SeatCanvasLibrary=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const copy=x=>JSON.parse(JSON.stringify(x));
  const groups=['Seating blocks','Floors & boundaries','Stages','Fields, courts & tracks','Landmarks','Venue layouts'];
  const catalog=[];
  function add(group,id,name,description,recipe){catalog.push({group,id,name,description,recipe});}
  [
    ['curved','Curved rows with aisles','Two curved seating blocks with a central aisle.'],
    ['rows','Straight rows','Six numbered rows of twelve seats.'],
    ['balcony','Balcony','A raised, gently sloped balcony section.'],
    ['terrace','Stepped terrace','Three successive seating terraces.'],
    ['zone','Seated zone','A named zone with two seating sections.'],
    ['section','Seated section','One section with editable rows and seats.'],
    ['tables','Round tables','Four tables with six chairs each.'],
    ['standing','Standing pen','A capacity-limited standing area.'],
    ['accessible','Wheelchair platform','A raised section with accessible seats.']
  ].forEach(([id,name,description])=>add(groups[0],id,name,description,'seating'));
  [['floor','Venue floor'],['boundary','Rectangular boundary'],['oval-boundary','Oval boundary'],['wall','Wall'],['rail','Rail'],['aisle','Aisle'],['entrance','Entrance']].forEach(([id,name])=>add(groups[1],id,name,'Editable '+name.toLowerCase()+' components.','boundary'));
  [['flat','Flat stage'],['rounded','Rounded stage'],['curved-stage','Curved front'],['theatre','Theatre stage'],['open','Open-air stage'],['thrust','Thrust (T)'],['runway','Runway'],['round-stage','In the round']].forEach(([id,name])=>add(groups[2],id,name,'Editable stage footprint and details.','stage'));
  [['football','Football pitch'],['hockey','Hockey rink'],['athletics','Athletics track'],['cricket','Cricket oval'],['rugby','Rugby pitch'],['baseball','Baseball field'],['basketball','Basketball court'],['tennis','Tennis court'],['boxing','Boxing ring'],['race','Race track']].forEach(([id,name])=>add(groups[3],id,name,'Editable field markings and boundary.','sport'));
  [['screen','Screen'],['sound','Sound desk'],['bar','Bar counter'],['concession','Concession'],['coat','Coat check'],['suite','Suite'],['pillar','Pillar']].forEach(([id,name])=>add(groups[4],id,name,'Editable '+name.toLowerCase()+' landmark.','landmark'));
  [['venue-theatre','Theatre fan'],['venue-arena','End-stage arena'],['venue-football','Football stadium'],['venue-gala','Gala dinner'],['venue-hockey','Hockey arena']].forEach(([id,name])=>add(groups[5],id,name,'A complete editable layout assembled from reusable components.','venue'));
  const uuid=()=> 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.random()*16|0;return(c==='x'?n:(n&3|8)).toString(16)});
  function build(id,makeId=uuid){
    const item=catalog.find(x=>x.id===id);if(!item)throw Error('Unknown template.');
    if(item.recipe==='venue')return buildVenue(id,makeId);
    const floor=makeId(),zone=makeId(),doc={schema_version:1,chart:{title:item.name,unit:'px',width:600,height:360},floors:[{id:floor,name:'Template floor'}],zones:[{id:zone,name:item.name,floor_id:floor}],sections:[],objects:[],metadata:{},pluginExtensions:{sections3D:[]}};
    const box=(x,y,width,height)=>({x,y,width,height,rotation:0});
    function object(type,label,geometry,fill='#64799b',extra={}){
      const o={id:makeId(),type,label,floor_id:floor,zone_id:zone,geometry,style:{fill,stroke:'#34465e',heightM:item.recipe==='stage'?1:item.recipe==='landmark'?0.8:0.12},...extra};doc.objects.push(o);return o;
    }
    function polygon(points,fill,label){
      const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);
      return object('shape',label,{...box(x,y,Math.max(...xs)-x,Math.max(...ys)-y),points},fill);
    }
    function ellipse(x,y,w,h,fill,label){
      return polygon(Array.from({length:40},(_,i)=>({x:x+w/2+Math.cos(i*Math.PI/20)*w/2,y:y+h/2+Math.sin(i*Math.PI/20)*h/2})),fill,label);
    }
    function ring(cx,cy,rx,ry,thickness,fill,label){
      const steps=24;for(let i=0;i<steps;i++){
        const a=i*Math.PI*2/steps,b=(i+1)*Math.PI*2/steps;
        polygon([{x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry},{x:cx+Math.cos(b)*rx,y:cy+Math.sin(b)*ry},
          {x:cx+Math.cos(b)*(rx-thickness),y:cy+Math.sin(b)*(ry-thickness)},{x:cx+Math.cos(a)*(rx-thickness),y:cy+Math.sin(a)*(ry-thickness)}],fill,label);
      }
    }
    function rounded(x,y,w,h,r,fill,label){
      const pts=[];[[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]].forEach(([cx,cy,a])=>{for(let n=0;n<=6;n++){const t=a+n*Math.PI/12;pts.push({x:cx+Math.cos(t)*r,y:cy+Math.sin(t)*r})}});return polygon(pts,fill,label);
    }
    function rect(x,y,w,h,fill,label){return object('shape',label,box(x,y,w,h),fill)}
    function section(x,y,w,h,rows,cols,name,slope=0,curve=0,accessible=false){
      const id=makeId();doc.sections.push({id,name,floor_id:floor,zone_id:zone,geometry:box(x,y,w,h)});
      doc.pluginExtensions.sections3D.push({sectionId:id,zoneId:zone,tier:0,slopePreset:slope?'gentle':'flat',slopeDegrees:slope,frontElevationM:slope?1:0});
      for(let r=0;r<rows;r++){
        const row=makeId(),ids=[],dy=h/rows,dx=w/cols;
        for(let c=0;c<cols;c++){
          const sid=makeId(),cx=x+(c+.5)*dx,offset=curve?Math.pow(2*((c+.5)/cols-.5),2)*h/rows*.6:0;
          ids.push(sid);doc.objects.push({id:sid,type:'seat',label:String(c+1),seat_number:c+1,row_id:row,section_id:id,floor_id:floor,zone_id:zone,geometry:box(cx-Math.min(18,dx*.7)/2,y+(r+.5)*dy+offset-7,Math.min(18,dx*.7),14),style:{fill:accessible?'#42a99a':'#687bd0'}});
          if(accessible){doc.pluginExtensions.seatAttributes=doc.pluginExtensions.seatAttributes||{};doc.pluginExtensions.seatAttributes[sid]={types:['wheelchair']};}
        }
        doc.objects.push({id:row,type:'row',label:String.fromCharCode(65+r),seat_ids:ids,section_id:id,floor_id:floor,zone_id:zone,numbering_direction:'left-to-right',start_seat_number:1,geometry:box(x,y+(r+.5)*dy,w,0)});
      }
    }
    if(item.recipe==='seating'){
      if(id==='curved'){section(35,70,235,210,6,8,'Left block',12,90);section(330,70,235,210,6,8,'Right block',12,90);object('aisle','Central aisle',box(275,55,50,240),'#c3cbd8');}
      else if(id==='terrace'){for(let i=0;i<3;i++){section(55+i*10,30+i*105,490-i*20,90,3,12,'Terrace '+(i+1),10+i*5);doc.pluginExtensions.sections3D.at(-1).tier=i;doc.pluginExtensions.sections3D.at(-1).frontElevationM=i*1.5;}}
      else if(id==='zone'){section(35,55,245,240,6,8,'Section A',10);section(320,55,245,240,6,8,'Section B',10);}
      else if(id==='standing')object('general_admission','Standing pen',box(70,60,460,240),'#52a894',{capacity:250,accessible_capacity:5,min_per_order:1,max_per_order:10});
      else if(id==='tables'){
        for(let t=0;t<4;t++){const x=90+(t%2)*250,y=35+Math.floor(t/2)*165,tid=makeId(),ids=[];
          for(let s=0;s<6;s++){const a=s*Math.PI/3,sid=makeId();ids.push(sid);doc.objects.push({id:sid,type:'seat',label:String(s+1),seat_number:s+1,table_id:tid,floor_id:floor,zone_id:zone,geometry:box(x+65+Math.cos(a)*55-9,y+55+Math.sin(a)*48-9,18,18)});}
          object('table','Table '+(t+1),box(x+28,y+20,74,70),'#a38acb',{id:tid,seat_ids:ids});
        }
      }else section(65,45,470,270,6,12,item.name,id==='balcony'?18:8,0,id==='accessible');
    }else if(item.recipe==='stage'){
      const p=(x,y)=>({x,y});
      if(id==='rounded')rounded(75,65,450,230,55,'#9c7758',item.name);
      else if(id==='round-stage')ellipse(165,45,270,270,'#9c7758',item.name);
      else if(id==='thrust')polygon([p(70,55),p(530,55),p(530,190),p(350,190),p(350,310),p(250,310),p(250,190),p(70,190)],'#9c7758',item.name);
      else if(id==='runway')polygon([p(90,45),p(510,45),p(510,155),p(340,155),p(340,320),p(260,320),p(260,155),p(90,155)],'#9c7758',item.name);
      else if(id==='curved-stage'||id==='theatre'){
        const pts=[p(65,50),p(535,50)];for(let i=0;i<=20;i++){const t=i/20;pts.push(p(535-470*t,190+Math.sin(t*Math.PI)*105));}polygon(pts,'#9c7758',item.name);
      }else rect(70,65,460,220,'#9c7758',item.name);
      if(id==='open')rect(85,64,430,8,'#d3a46f','Rear edge');
    }else if(item.recipe==='sport'){
      const rink=id==='hockey',oval=['athletics','cricket','race'].includes(id),field='#397c58',line='#e7f1e9';
      if(rink)rounded(35,45,530,270,65,'#c9e5ed','Rink');
      else if(oval)ellipse(35,45,530,270,id==='cricket'?field:'#97664d',item.name);
      else if(id==='baseball')polygon([{x:300,y:320},{x:55,y:90},{x:300,y:35},{x:545,y:90}],field,item.name);
      else rect(35,45,530,270,id==='basketball'?'#bd875c':id==='tennis'?'#4779a0':field,item.name);
      if(oval){ellipse(75,72,450,216,'#d4b097','Inner lane');ellipse(81,78,438,204,field,'Infield');}
      else if(id==='baseball'){polygon([{x:300,y:290},{x:235,y:225},{x:300,y:160},{x:365,y:225}],'#be9770','Diamond');}
      else{
        rect(53,62,494,4,line,'Touchline');rect(53,294,494,4,line,'Touchline');
        rect(53,62,4,236,line,'End line');rect(543,62,4,236,line,'End line');
        rect(298,63,4,234,rink?'#be4e56':line,'Centre line');
        if(rink){rect(211,63,5,234,'#4977af','Blue line');rect(384,63,5,234,'#4977af','Blue line');
          [[130,112],[130,248],[470,112],[470,248]].forEach(([x,y])=>ring(x,y,25,25,3,'#b74854','Face-off circle'));
          ring(300,180,31,31,3,'#4977af','Centre circle');}
        if(['football','basketball','tennis'].includes(id))ring(300,180,32,32,3,line,'Centre circle');
        if(['football','rugby','basketball'].includes(id)){rect(55,115,60,4,line,'Goal area');rect(55,241,60,4,line,'Goal area');rect(485,115,60,4,line,'Goal area');rect(485,241,60,4,line,'Goal area');}
        if(id==='tennis'){rect(115,64,3,230,line,'Service line');rect(482,64,3,230,line,'Service line');rect(115,179,370,3,line,'Service line');}
        if(id==='boxing')rect(90,85,420,6,'#c79c69','Ring ropes');
      }
    }else if(item.recipe==='boundary'){
      if(id==='oval-boundary')ellipse(50,40,500,280,'#8a99aa',item.name);
      else if(id==='boundary'){rect(45,40,510,12,'#657789','North wall');rect(45,308,510,12,'#657789','South wall');rect(45,52,12,256,'#657789','West wall');rect(543,52,12,256,'#657789','East wall');}
      else if(id==='entrance')object('entrance',item.name,box(220,130,160,70),'#59a991');
      else if(id==='aisle')object('aisle',item.name,box(70,145,460,65),'#a4b0bf');
      else rect(50, id==='floor'?40:155,500,id==='floor'?280:id==='wall'?22:10,'#8a99aa',item.name);
    }else{
      if(id==='pillar'){ellipse(210,65,180,230,'#8d725d','Pillar');ellipse(235,90,130,180,'#bca68c','Pillar cap');}
      else if(id==='screen'){rect(90,65,420,220,'#8d725d','Screen frame');rect(110,85,380,180,'#527ca5','Screen face');}
      else if(id==='sound'){rect(90,65,420,230,'#8d725d','Sound desk');for(let i=0;i<5;i++){rect(115+i*77,90,60,175,'#bca68c','Control panel');rect(140+i*77,110,5,120,'#56677d','Fader');}}
      else if(id==='bar'){polygon([{x:80,y:70},{x:520,y:70},{x:520,y:290},{x:445,y:290},{x:445,y:145},{x:80,y:145}],'#8d725d','Bar counter');}
      else if(id==='coat'){rect(90,70,420,220,'#8d725d','Coat check');for(let i=0;i<7;i++)rect(120+i*53,100,5,150,'#bca68c','Hanger rail');}
      else if(id==='suite'){rect(75,50,450,260,'#8d725d','Suite boundary');rect(90,65,420,230,'#45546a','Suite floor');rect(120,95,120,60,'#bca68c','Lounge');rect(360,95,120,60,'#bca68c','Lounge');}
      else{rect(100,85,400,190,'#8d725d',item.name);rect(115,100,370,35,'#bca68c','Counter');rect(270,140,60,100,'#527ca5','Service opening');}
    }
    return doc;
  }
  function buildVenue(id,makeId){
    const floor=makeId(),doc={schema_version:1,chart:{title:catalog.find(x=>x.id===id).name,unit:'px',width:1200,height:760},
      floors:[{id:floor,name:'Ground floor'}],zones:[],sections:[],objects:[],metadata:{},pluginExtensions:{sections3D:[]}};
    function zone(name){const z=makeId();doc.zones.push({id:z,name,floor_id:floor});return z}
    function part(key,x,y,scale,z){insert(doc,build(key,makeId),{floorId:floor,zoneId:z,x,y,scale},makeId)}
    if(id==='venue-theatre'){
      part('curved-stage',600,115,.55,zone('Stage'));
      part('curved',600,410,1.35,zone('Stalls'));
      part('balcony',600,655,.7,zone('Balcony'));
    }else if(id==='venue-gala'){
      part('flat',600,100,.55,zone('Stage'));
      part('tables',345,405,1.1,zone('Dining west'));
      part('tables',855,405,1.1,zone('Dining east'));
      part('bar',600,655,.45,zone('Bar'));
    }else{
      const sport=id==='venue-football'?'football':id==='venue-hockey'?'hockey':null;
      if(sport)part(sport,600,380,.88,zone('Playing surface'));
      else {part('curved-stage',600,155,.75,zone('Stage'));part('standing',600,310,.55,zone('Front floor'))}
      const lower=zone('Lower seating'),upper=zone('Upper seating');
      if(sport){
        [225,600,975].forEach(x=>{part('rows',x,130,.62,lower);part('rows',x,630,.62,lower)});
        [225,600,975].forEach(x=>{part('balcony',x,42,.32,upper);part('balcony',x,718,.32,upper)});
      }else{
        part('curved',600,500,1.25,lower);part('terrace',600,690,.55,upper);
      }
      doc.pluginExtensions.sections3D.filter(s=>s.zoneId===upper).forEach(s=>{s.tier=1;s.frontElevationM=2.5});
    }
    return doc;
  }
  function inspectLibrary(value){
    if(!value||value.format!=='seatcanvas-template-library'||value.version!==1||!Array.isArray(value.templates)||value.templates.length>100)throw Error('Choose a SeatCanvas template library version 1 with at most 100 templates.');
    const ids=new Set();
    value.templates.forEach(t=>{
      if(!t||typeof t.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(t.id)||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>100||typeof t.category!=='string'||!t.category.trim()||t.category.length>80)throw Error('A template has an invalid name, category or ID.');
      ids.add(t.id);const d=t.document;
      if(!d||d.schema_version!==1||!d.chart||!['floors','zones','sections','objects'].every(k=>Array.isArray(d[k]))||!d.floors.length||!d.zones.length||d.objects.length>2500)throw Error('A template has an invalid chart fragment.');
    });return value;
  }
  function insert(target,source,placement,makeId=uuid){
    const d=copy(source),map=new Map(),floor=placement.floorId,zone=placement.zoneId;
    if(!floor||!zone)throw Error('Add a floor and zone before inserting.');
    d.floors.forEach((x,i)=>{
      if(placement.preserveStructure&&i>0){const next=makeId();target.floors.push({...x,id:next});map.set(x.id,next)}
      else map.set(x.id,floor);
    });
    d.zones.forEach((x,i)=>{
      if(placement.preserveStructure&&i>0){const next=makeId();target.zones.push({...x,id:next,floor_id:map.get(x.floor_id)||floor});map.set(x.id,next)}
      else map.set(x.id,zone);
    });
    [...d.sections,...d.objects].forEach(x=>map.set(x.id,makeId()));
    const scale=Number(placement.scale)||1;
    const dx=placement.x-(Number(d.chart.width)||600)*scale/2,dy=placement.y-(Number(d.chart.height)||360)*scale/2;
    const categories=Array.isArray(d.metadata?.categories)?d.metadata.categories:[];
    if(categories.length){target.metadata=target.metadata||{};target.metadata.categories=target.metadata.categories||[];
      categories.forEach(c=>{const old=c.id;c.id=makeId();map.set(old,c.id);target.metadata.categories.push(c)});}
    const shift=g=>{if(!g)return;g.x=(Number(g.x)||0)*scale+dx;g.y=(Number(g.y)||0)*scale+dy;if(Number.isFinite(g.width))g.width*=scale;if(Number.isFinite(g.height))g.height*=scale;if(Array.isArray(g.points))g.points.forEach(p=>{p.x=p.x*scale+dx;p.y=p.y*scale+dy})};
    const remap=x=>{['id','floor_id','zone_id','section_id','row_id','table_id','category_id'].forEach(k=>{if(x[k]&&map.has(x[k]))x[k]=map.get(x[k])});if(x.seat_ids)x.seat_ids=x.seat_ids.map(id=>map.get(id)||id);shift(x.geometry);return x};
    const sections=d.sections.map(remap),objects=d.objects.map(remap);
    target.sections.push(...sections);target.objects.push(...objects);
    target.pluginExtensions=target.pluginExtensions||{};const ext=target.pluginExtensions;
    (d.pluginExtensions?.sections3D||[]).forEach(s=>{if(!map.has(s.sectionId))return;s.sectionId=map.get(s.sectionId);s.zoneId=map.get(s.zoneId)||zone;(ext.sections3D=ext.sections3D||[]).push(s)});
    Object.entries(d.pluginExtensions?.seatAttributes||{}).forEach(([id,a])=>{if(map.has(id)){ext.seatAttributes=ext.seatAttributes||{};ext.seatAttributes[map.get(id)]=a}});
    return [...sections,...objects].filter(x=>x.type!=='seat'&&x.type!=='row').map(x=>x.id);
  }
  function extract(source,selection,name,makeId=uuid){
    const ids=new Set(selection),sections=source.sections.filter(x=>ids.has(x.id));
    const objects=source.objects.filter(x=>ids.has(x.id)||sections.some(s=>s.id===x.section_id));
    const children=new Set(objects.flatMap(x=>x.seat_ids||[]));
    source.objects.forEach(x=>{if(children.has(x.id)&&!objects.some(o=>o.id===x.id))objects.push(x)});
    if(!sections.length&&!objects.length)throw Error('Select an object or section on the canvas first.');
    const records=[...sections,...objects],points=records.flatMap(x=>{const g=x.geometry||{};return Array.isArray(g.points)&&g.points.length?g.points:[{x:Number(g.x)||0,y:Number(g.y)||0},{x:(Number(g.x)||0)+(Number(g.width)||0),y:(Number(g.y)||0)+(Number(g.height)||0)}]});
    const minX=Math.min(...points.map(p=>p.x))-20,minY=Math.min(...points.map(p=>p.y))-20,maxX=Math.max(...points.map(p=>p.x))+20,maxY=Math.max(...points.map(p=>p.y))+20;
    const floor=makeId(),zone=makeId(),doc={schema_version:1,chart:{title:name,unit:source.chart.unit==='m'?'m':'px',width:maxX-minX,height:maxY-minY},floors:[{id:floor,name:'Template floor'}],zones:[{id:zone,name:'Template zone',floor_id:floor}],sections:copy(sections),objects:copy(objects),metadata:{},pluginExtensions:{sections3D:[]}};
    [...doc.sections,...doc.objects].forEach(x=>{x.floor_id=floor;x.zone_id=zone;const g=x.geometry;if(g){g.x-=minX;g.y-=minY;if(Array.isArray(g.points))g.points.forEach(p=>{p.x-=minX;p.y-=minY})}
      ['section_id','row_id','table_id'].forEach(k=>{if(x[k]&&!records.some(r=>r.id===x[k]))delete x[k]});
    });
    const sectionIds=new Set(sections.map(x=>x.id)),objectIds=new Set(objects.map(x=>x.id));
    doc.pluginExtensions.sections3D=copy((source.pluginExtensions?.sections3D||[]).filter(x=>sectionIds.has(x.sectionId))).map(x=>({...x,zoneId:zone}));
    const attrs=Object.entries(source.pluginExtensions?.seatAttributes||{}).filter(([id])=>objectIds.has(id));
    if(attrs.length)doc.pluginExtensions.seatAttributes=Object.fromEntries(attrs);
    const catIds=new Set(records.map(x=>x.category_id).filter(Boolean));
    const cats=(source.metadata?.categories||[]).filter(x=>catIds.has(x.id));if(cats.length)doc.metadata.categories=copy(cats);
    return doc;
  }
  return {extract,groups,list:()=>catalog.map(({id,name,group,description})=>({id,name,category:group,description})),build,inspectLibrary,insert};
});
