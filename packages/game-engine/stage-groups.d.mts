export function groupStages<T extends {id:string}>(all:readonly T[],visible?:readonly T[],batchSize?:number):{start:number;end:number;stages:T[]}[];
