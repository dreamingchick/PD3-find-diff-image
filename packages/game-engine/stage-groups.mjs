// Keep catalog numbering when the lobby is filtered.
export function groupStages(all,visible=all,batchSize=30){
 if(!Number.isInteger(batchSize)||batchSize<1)throw new RangeError('Invalid stage batch size');
 const positions=new Map(all.map((stage,index)=>[stage.id,index]));
 const groups=new Map();
 for(const stage of visible){
  const index=positions.get(stage.id);
  if(index===undefined)throw new Error('Visible stage is outside the catalog');
  const start=Math.floor(index/batchSize)*batchSize+1;
  if(!groups.has(start))groups.set(start,{start,end:Math.min(start+batchSize-1,all.length),stages:[]});
  groups.get(start).stages.push(stage);
 }
 return [...groups.values()];
}
