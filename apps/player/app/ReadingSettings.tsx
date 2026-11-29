"use client";
export default function ReadingSettings({size,onChange,saved}:{size:100|150|200;onChange:(value:100|150|200)=>void;saved:boolean}){
 return <section className="reading-settings" aria-labelledby="reading-title"><h2 id="reading-title">글자 크기</h2><p>이 기기의 화면 글자를 조절해요. 그림 확대는 플레이 중 두 손가락이나 휠로 할 수 있어요.</p><div role="group" aria-label="글자 크기 선택">{([100,150,200] as const).map(value=><button key={value} aria-pressed={size===value} onClick={()=>onChange(value)}>{value===100?'기본':value===150?'크게':'더 크게'} · {value}%</button>)}</div><p>브라우저의 기본 글꼴 크기도 함께 반영돼요. 큰 글자 화면에서는 그림 옆 여백을 쓸어 위아래로 이동할 수 있어요.</p>{!saved&&<p role="status">글자 크기를 저장하지 못했어요. 현재 화면에는 적용되어 있어요.</p>}</section>;
}
