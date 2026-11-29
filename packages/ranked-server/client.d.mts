export class RankedError extends Error{code:string;constructor(code:string,message:string)}
export const tokenKey:string;
export type RankConfig={url:string;publishableKey:string};
export type RankClient={call:(op:string,data?:Record<string,unknown>)=>Promise<any>};
export function rankedConfig(value:unknown):RankConfig|null;
export function createRankedClient(config:RankConfig,readToken?:()=>string|null):RankClient;
