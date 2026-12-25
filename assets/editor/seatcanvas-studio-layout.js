/* Pure planning helpers for canvas guides and non-destructive seating previews. */
(function(root,factory){
  const common=typeof module==='object'&&module.exports;
  const api=factory(common?require('./seatcanvas-geometry.js'):root.SeatCanvasGeometry);
  if(common)module.exports=api;
  if(root)root.SeatCanvasStudioLayout=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(geometry){
  'use strict';
  const finite=values=>values.every(Number.isFinite);
  const validBounds=b=>!!b&&finite([b.x,b.y,b.width,b.height])&&b.width>=0&&b.height>=0;
  function union(bounds){
    const list=bounds.filter(validBounds);
    if(!list.length)return null;
    const x=Math.min(...list.map(b=>b.x)),y=Math.min(...list.map(b=>b.y));
    return {x,y,width:Math.max(...list.map(b=>b.x+b.width))-x,height:Math.max(...list.map(b=>b.y+b.height))-y};
  }
  function guideIndex(candidates){
    const index={x:[],y:[]};
    for(const b of candidates||[])if(validBounds(b))for(const axis of ['x','y']){
      const size=axis==='x'?b.width:b.height;
      index[axis].push(b[axis],b[axis]+size/2,b[axis]+size);
    }
    for(const axis of ['x','y'])index[axis].sort((a,b)=>a-b);
    return index;
  }
  function snapMove(bounds,delta,candidates,options={}){
    if(!validBounds(bounds)||!delta||!finite([delta.x,delta.y]))return {x:0,y:0,guides:[]};
    const scale=Math.max(.001,Number(options.scale)||1),threshold=7/scale;
    const grid=Number(options.gridSize),gridOn=options.grid===true&&Number.isFinite(grid)&&grid>=.01&&grid<=10000;
    const axes=['x','y'],result={x:delta.x,y:delta.y,guides:[]};
    const anchors=(b,axis)=>{const size=axis==='x'?b.width:b.height;return [b[axis],b[axis]+size/2,b[axis]+size]};
    for(const axis of axes){
      const moving=anchors(bounds,axis).map(v=>v+delta[axis]);
      let best=null;
      const consider=(correction,coordinate,kind)=>{
        const distance=Math.abs(correction);
        if(distance<=threshold&&(!best||distance<best.distance-1e-8))best={correction,coordinate,kind,distance};
      };
      if(options.objects!==false){
        const targets=options.index?.[axis];
        if(targets)for(const source of moving){
          let lo=0,hi=targets.length;
          while(lo<hi){const mid=(lo+hi)>>>1;if(targets[mid]<source)lo=mid+1;else hi=mid}
          for(const i of [lo-1,lo])if(i>=0&&i<targets.length)consider(targets[i]-source,targets[i],'object');
        }else for(const candidate of candidates||[]){
          if(!validBounds(candidate))continue;
          for(const target of anchors(candidate,axis))for(const source of moving)consider(target-source,target,'object');
        }
      }
      // Grid snapping uses the selection's top/left bound as its anchor.
      if(gridOn){const source=moving[0],target=Math.round(source/grid)*grid;consider(target-source,target,'grid')}
      if(best){result[axis]+=best.correction;result.guides.push({axis,coordinate:best.coordinate,kind:best.kind})}
    }
    return result;
  }
  function bowRows(plan,points,degrees,seatSize,sectionGeometry={}){
    const fail=error=>({ok:false,error,rows:[],capacity:0,maxCapacity:plan?.maxCapacity||0});
    if(!plan?.ok||!geometry?.containsPoint||!Array.isArray(points)||points.length<3)return fail('A valid section and seating plan are required.');
    const angle=Number(degrees);
    if(!Number.isFinite(angle)||Math.abs(angle)>60)return fail('Bow angle must be between -60 and 60 degrees.');
    if(!angle)return plan;
    const xs=points.map(p=>Number(p.x)),left=Math.min(...xs),right=Math.max(...xs),half=(right-left)/2;
    if(!Number.isFinite(half)||half<=0||!Number.isFinite(seatSize)||seatSize<=0)return fail('Invalid section dimensions.');
    const mid=(left+right)/2,theta=Math.abs(angle)*Math.PI/360,sign=Math.sign(angle);
    const radius=half/Math.sin(theta),sag=radius*(1-Math.cos(theta)),halfSeat=seatSize/2;
    const rows=[];
    for(const row of plan.rows){
      const seats=[];
      for(const seat of row.seats){
        const t=(Number(seat.x)-mid)/half*theta;
        const x=mid+radius*Math.sin(t),y=Number(seat.y)+sign*(radius*(Math.cos(t)-Math.cos(theta))-sag/2);
        const rotation=-sign*t*180/Math.PI,a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>({x:x+halfSeat*(u*c-v*s),y:y+halfSeat*(u*s+v*c)}));
        // Require all corners and edge midpoints inside the section. A concave
        // boundary can cross an edge even when the corners are inside.
        const probes=corners.concat(corners.map((p,i)=>({x:(p.x+corners[(i+1)%4].x)/2,y:(p.y+corners[(i+1)%4].y)/2})));
        const crosses=(a,b,c,d)=>{
          const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
          return side(a,b,c)*side(a,b,d)<-1e-8&&side(c,d,a)*side(c,d,b)<-1e-8;
        };
        if(!probes.every(p=>geometry.containsPoint(p.x,p.y,points))||
          corners.some((p,i)=>points.some((q,j)=>crosses(p,corners[(i+1)%4],q,points[(j+1)%points.length]))))
          return fail('The bowed layout crosses the section boundary. Reduce the bow or increase the inset.');
        const footprint={x:x-halfSeat,y:y-halfSeat,width:seatSize,height:seatSize,rotation};
        if((sectionGeometry.cutouts||[]).some(hole=>geometry.seatFootprintIntersectsCutout(footprint,hole,sectionGeometry)))
          return fail('The bowed layout crosses a cut-out. Reduce the bow or adjust the section.');
        seats.push({x,y,rotation});
      }
      rows.push({...row,seats});
    }
    return {...plan,rows};
  }
  function bowInset(points,degrees,base){
    if(!Array.isArray(points)||!points.length||!Number.isFinite(Number(degrees)))return base;
    const xs=points.map(p=>Number(p.x)),half=(Math.max(...xs)-Math.min(...xs))/2;
    const theta=Math.abs(Number(degrees))*Math.PI/360;
    if(!theta||theta>Math.PI/6||!Number.isFinite(half))return base;
    return base+half*Math.tan(theta/2)/2;
  }
  return {union,guideIndex,snapMove,bowRows,bowInset};
});
