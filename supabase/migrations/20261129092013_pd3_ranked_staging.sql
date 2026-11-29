-- Dedicated staging only. No active challenge or real answer fixtures are installed.
begin;
create table public.pd3_rank_versions(
 version text primary key check(version ~ '^[a-f0-9]{64}$'),title text not null check(length(title) between 1 and 80),
 images jsonb not null check(jsonb_array_length(images)=2),answers jsonb not null check(jsonb_array_length(answers) between 5 and 7),
 time_limit integer not null check(time_limit between 30 and 600),approved boolean not null default false,
 provenance text not null check(length(provenance) between 8 and 200),created_at timestamptz not null default now()
);
create table public.pd3_rank_days(day date primary key,version text not null references public.pd3_rank_versions(version),active boolean not null default false);
create table public.pd3_rank_profiles(
 id uuid primary key default gen_random_uuid(),token_hash text unique not null check(token_hash ~ '^[a-f0-9]{64}$'),
 tag bigint generated always as identity unique,nickname text check(nickname ~ '^[가-힣A-Za-z0-9 _-]{2,16}$'),renamed_at timestamptz,
 created_at timestamptz not null default now(),last_seen timestamptz not null default now()
);
create table public.pd3_rank_sessions(
 id uuid primary key default gen_random_uuid(),profile_id uuid not null references public.pd3_rank_profiles(id) on delete cascade,
 day date not null references public.pd3_rank_days(day),version text not null references public.pd3_rank_versions(version),
 created_at timestamptz not null default now(),ready_at timestamptz,status text not null default 'pending' check(status in('pending','active','complete','failed','abandoned')),
 found integer[] not null default '{}',wrong integer not null default 0 check(wrong>=0),hints integer not null default 0 check(hints between 0 and 1),
 elapsed integer not null default 0,score integer not null default 0,finished_at timestamptz
);
create index pd3_rank_sessions_owner on public.pd3_rank_sessions(profile_id,created_at desc);
create table public.pd3_rank_events(
 session_id uuid not null references public.pd3_rank_sessions(id) on delete cascade,event_id uuid not null,
 request jsonb not null,response jsonb not null,primary key(session_id,event_id)
);
create table public.pd3_rank_entries(
 day date not null,profile_id uuid not null references public.pd3_rank_profiles(id) on delete cascade,
 session_id uuid not null references public.pd3_rank_sessions(id) on delete cascade,score integer not null,elapsed integer not null,wrong integer not null,hints integer not null,achieved_at timestamptz not null,
 primary key(day,profile_id)
);
create index pd3_rank_entries_order on public.pd3_rank_entries(day,score desc,elapsed,wrong,hints,achieved_at);
create table public.pd3_rank_budget(hour timestamptz primary key,issued integer not null default 0,requests integer not null default 0);
create index pd3_rank_entries_owner on public.pd3_rank_entries(profile_id);
create index pd3_rank_entries_session on public.pd3_rank_entries(session_id);
create index pd3_rank_sessions_day on public.pd3_rank_sessions(day);
create index pd3_rank_sessions_version on public.pd3_rank_sessions(version);
create index pd3_rank_days_version on public.pd3_rank_days(version);
create function public.pd3_rank_immutable() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_table_name='pd3_rank_versions' then
  if (to_jsonb(new)-'approved') is distinct from (to_jsonb(old)-'approved') then raise exception 'pd3:immutable';end if;
 elsif tg_table_name='pd3_rank_days' then
  if new.version<>old.version and exists(select 1 from public.pd3_rank_sessions where day=old.day) then raise exception 'pd3:immutable';end if;
 end if;
 return new;
end$$;
create trigger rank_version_immutable before update on public.pd3_rank_versions for each row execute function public.pd3_rank_immutable();
create trigger rank_day_immutable before update on public.pd3_rank_days for each row execute function public.pd3_rank_immutable();
alter table public.pd3_rank_versions enable row level security;
alter table public.pd3_rank_days enable row level security;
alter table public.pd3_rank_profiles enable row level security;
alter table public.pd3_rank_sessions enable row level security;
alter table public.pd3_rank_events enable row level security;
alter table public.pd3_rank_entries enable row level security;
alter table public.pd3_rank_budget enable row level security;
revoke all on public.pd3_rank_versions,public.pd3_rank_days,public.pd3_rank_profiles,public.pd3_rank_sessions,public.pd3_rank_events,public.pd3_rank_entries,public.pd3_rank_budget from public,anon,authenticated;
grant select on public.pd3_rank_versions,public.pd3_rank_days to service_role;
grant select,insert,update,delete on public.pd3_rank_profiles,public.pd3_rank_sessions,public.pd3_rank_events,public.pd3_rank_entries,public.pd3_rank_budget to service_role;
grant usage on sequence public.pd3_rank_profiles_tag_seq to service_role;

create function public.pd3_rank_snapshot(s public.pd3_rank_sessions) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',s.id,'day',s.day,'version',s.version,'status',s.status,'wrong',s.wrong,'hints',s.hints,'elapsed',s.elapsed,'score',s.score,
 'limit',v.time_limit,'readyAt',s.ready_at,'serverNow',now(),'remaining',greatest(0,v.time_limit-s.elapsed-s.wrong*5),
 'count',jsonb_array_length(v.answers),'found',coalesce((select jsonb_agg(jsonb_build_object('id',a->'id','x',a->'x','y',a->'y','r',a->'r')) from jsonb_array_elements(v.answers) a where (a->>'id')::integer=any(s.found)),'[]'::jsonb))
 from public.pd3_rank_versions v where v.version=s.version
$$;
create function public.pd3_rank_call(op text,token_hash text default null,data jsonb default '{}'::jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 p public.pd3_rank_profiles;s public.pd3_rank_sessions;v public.pd3_rank_versions;d public.pd3_rank_days;e public.pd3_rank_events;
 today date:=(now() at time zone 'Asia/Seoul')::date;stamp timestamptz:=now();reply jsonb;a jsonb;target jsonb;matches integer:=0;hit integer;
 eid uuid;x double precision;y double precision;side integer;nickname_value text;points integer;remaining integer;budget integer;
begin
 if octet_length(data::text)>8192 then raise exception 'pd3:invalid';end if;
 insert into public.pd3_rank_budget(hour,requests) values(date_trunc('hour',stamp),1) on conflict(hour) do update set requests=public.pd3_rank_budget.requests+1 where public.pd3_rank_budget.requests<10000 returning requests into budget;
 if budget is null then raise exception 'pd3:rate';end if;
 if op='daily' then
  select * into d from public.pd3_rank_days where day=today and active;
  select * into v from public.pd3_rank_versions where version=d.version and approved;
  if v.version is null then return jsonb_build_object('available',false,'day',today);end if;
  return jsonb_build_object('available',true,'day',today,'version',v.version,'title',v.title,'images',v.images,'limit',v.time_limit,'count',jsonb_array_length(v.answers));
 end if;
 if op in('dailyBoard','seasonBoard') then
  if op='dailyBoard' then
   select coalesce(jsonb_agg(r),'[]'::jsonb) into reply from (select prof.nickname,prof.tag::text as tag,ent.score,ent.elapsed,ent.wrong,ent.hints,ent.achieved_at as "achievedAt" from public.pd3_rank_entries ent join public.pd3_rank_profiles prof on prof.id=ent.profile_id where ent.day=today and prof.nickname is not null order by ent.score desc,ent.elapsed,ent.wrong,ent.hints,ent.achieved_at,prof.tag limit 50) r;
  else
   select coalesce(jsonb_agg(r),'[]'::jsonb) into reply from (select prof.nickname,prof.tag::text as tag,sum(ent.score)::integer as score,sum(ent.elapsed)::integer as elapsed,sum(ent.wrong)::integer as wrong,sum(ent.hints)::integer as hints,count(*)::integer as days from public.pd3_rank_entries ent join public.pd3_rank_profiles prof on prof.id=ent.profile_id where ent.day>=date_trunc('month',today)::date and ent.day<=today and prof.nickname is not null group by prof.id order by sum(ent.score) desc,sum(ent.elapsed),sum(ent.wrong),sum(ent.hints),min(ent.achieved_at),prof.tag limit 50) r;
  end if;
  return jsonb_build_object('day',today,'season',to_char(today,'YYYY-MM'),'entries',reply);
 end if;
 if token_hash is null or token_hash !~ '^[a-f0-9]{64}$' then raise exception 'pd3:unauthorized';end if;
 if op='token' then
  insert into public.pd3_rank_budget(hour,issued) values(date_trunc('hour',stamp),1) on conflict(hour) do update set issued=public.pd3_rank_budget.issued+1 where public.pd3_rank_budget.issued<1000 returning issued into budget;
  if budget is null then raise exception 'pd3:rate';end if;
  insert into public.pd3_rank_profiles(token_hash) values(token_hash) returning * into p;
  return jsonb_build_object('tag',p.tag::text);
 end if;
 select * into p from public.pd3_rank_profiles rp where rp.token_hash=pd3_rank_call.token_hash for update;
 if p.id is null or p.last_seen<stamp-interval '90 days' then raise exception 'pd3:unauthorized';end if;
 update public.pd3_rank_profiles set last_seen=stamp where id=p.id;
 if op='erase' then delete from public.pd3_rank_profiles where id=p.id;return '{"erased":true}'::jsonb;end if;
 if op='profile' then return jsonb_build_object('nickname',p.nickname,'tag',p.tag::text);end if;
 if op='nickname' then
  nickname_value:=trim(data->>'nickname');
  if nickname_value is null or nickname_value !~ '^[가-힣A-Za-z0-9 _-]{2,16}$' then raise exception 'pd3:nickname';end if;
  if p.nickname is not null and p.nickname<>nickname_value and p.renamed_at>stamp-interval '7 days' then raise exception 'pd3:cooldown';end if;
  if p.nickname is distinct from nickname_value then update public.pd3_rank_profiles set nickname=nickname_value,renamed_at=stamp where id=p.id;end if;
  return jsonb_build_object('nickname',nickname_value,'tag',p.tag::text);
 end if;
 if op='create' then
  select * into d from public.pd3_rank_days where day=today and active;
  select * into v from public.pd3_rank_versions where version=d.version and approved;
  if v.version is null then raise exception 'pd3:unavailable';end if;
  if exists(select 1 from public.pd3_rank_sessions where profile_id=p.id and created_at>stamp-interval '2 seconds') then raise exception 'pd3:rate';end if;
  update public.pd3_rank_sessions set status='abandoned' where profile_id=p.id and status in('pending','active');
  insert into public.pd3_rank_sessions(profile_id,day,version) values(p.id,today,v.version) returning * into s;
  return public.pd3_rank_snapshot(s);
 end if;
 if op not in('ready','state','input','hint','finish') then raise exception 'pd3:invalid';end if;
 select * into s from public.pd3_rank_sessions where id=(data->>'sessionId')::uuid and profile_id=p.id for update;
 if s.id is null then raise exception 'pd3:notfound';end if;
 if op in('input','hint') then
  eid:=(data->>'eventId')::uuid;if eid is null then raise exception 'pd3:invalid';end if;
  select * into e from public.pd3_rank_events where session_id=s.id and event_id=eid;
  if e.event_id is not null then if e.request<>(data||jsonb_build_object('op',op)) then raise exception 'pd3:conflict';end if;return e.response;end if;
  if (select count(*) from public.pd3_rank_events where session_id=s.id)>=1024 then raise exception 'pd3:rate';end if;
 end if;
 select * into v from public.pd3_rank_versions where version=s.version and approved;
 if v.version is null or not exists(select 1 from public.pd3_rank_days where day=s.day and version=s.version and active) then raise exception 'pd3:unavailable';end if;
 if s.day<>today or s.created_at<stamp-interval '15 minutes' then raise exception 'pd3:expired';end if;
 if op='ready' and s.status='pending' then
  if s.created_at<stamp-interval '5 minutes' then raise exception 'pd3:expired';end if;
  update public.pd3_rank_sessions set status='active',ready_at=stamp where id=s.id returning * into s;
 end if;
 if s.status='active' then
  s.elapsed:=greatest(0,floor(extract(epoch from stamp-s.ready_at)))::integer;
  if v.time_limit-s.elapsed-s.wrong*5<=0 then s.status:='failed';s.finished_at:=stamp;end if;
 end if;
 if op in('input','hint') and s.status='pending' then raise exception 'pd3:notready';end if;
 if s.status='active' and op='input' then
  x:=(data->>'x')::double precision;y:=(data->>'y')::double precision;side:=(data->>'side')::integer;
  if x is null or y is null or x not between 0 and 1 or y not between 0 and 1 or side not in(0,1) or side is null then raise exception 'pd3:invalid';end if;
  for a in select value from jsonb_array_elements(v.answers) loop
   target:=coalesce(a->'hitboxes'->side,a);
   if (coalesce(target->>'shape','circle')='circle' and power(x-(target->>'x')::double precision,2)+power(y-(target->>'y')::double precision,2)<=power((target->>'r')::double precision,2))
    or (target->>'shape'='rect' and x between (target->>'x')::double precision and (target->>'x')::double precision+(target->>'w')::double precision and y between (target->>'y')::double precision and (target->>'y')::double precision+(target->>'h')::double precision) then matches:=matches+1;hit:=(a->>'id')::integer;end if;
  end loop;
  if matches>1 then raise exception 'pd3:invalid';elsif matches=0 then s.wrong:=s.wrong+1;reply:='{"kind":"wrong"}'::jsonb;
  elsif hit=any(s.found) then reply:='{"kind":"duplicate"}'::jsonb;
  else s.found:=array_append(s.found,hit);reply:=jsonb_build_object('kind','correct','id',hit);end if;
 end if;
 if s.status='active' and op='hint' then
  if s.hints>=1 then raise exception 'pd3:nohint';end if;
  select value into a from jsonb_array_elements(v.answers) where not (value->>'id')::integer=any(s.found) order by random() limit 1;
  s.hints:=1;reply:=jsonb_build_object('hint',jsonb_build_object('id',a->'id','x',a->'x','y',a->'y','r',a->'r'));
 end if;
 remaining:=greatest(0,v.time_limit-s.elapsed-s.wrong*5);
 if s.status='active' and remaining=0 then s.status:='failed';s.finished_at:=stamp;end if;
 if s.status='active' and cardinality(s.found)=jsonb_array_length(v.answers) then
  select sum(case value->>'difficulty' when 'hard' then 700 when 'normal' then 600 else 500 end)::integer into points from jsonb_array_elements(v.answers);
  s.score:=points+1000+case when s.wrong=0 then 500 else 0 end+case when s.hints=0 then 500 else 0 end+remaining*10;s.status:='complete';s.finished_at:=stamp;
  insert into public.pd3_rank_entries(day,profile_id,session_id,score,elapsed,wrong,hints,achieved_at) values(s.day,p.id,s.id,s.score,s.elapsed,s.wrong,s.hints,stamp)
   on conflict(day,profile_id) do update set session_id=excluded.session_id,score=excluded.score,elapsed=excluded.elapsed,wrong=excluded.wrong,hints=excluded.hints,achieved_at=excluded.achieved_at
   where (-excluded.score,excluded.elapsed,excluded.wrong,excluded.hints,excluded.achieved_at)<(-public.pd3_rank_entries.score,public.pd3_rank_entries.elapsed,public.pd3_rank_entries.wrong,public.pd3_rank_entries.hints,public.pd3_rank_entries.achieved_at);
 end if;
 update public.pd3_rank_sessions set status=s.status,ready_at=s.ready_at,found=s.found,wrong=s.wrong,hints=s.hints,elapsed=s.elapsed,score=s.score,finished_at=s.finished_at where id=s.id;
 reply:=coalesce(reply,'{}'::jsonb)||jsonb_build_object('session',public.pd3_rank_snapshot(s));
 if op in('input','hint') then insert into public.pd3_rank_events(session_id,event_id,request,response) values(s.id,eid,data||jsonb_build_object('op',op),reply);end if;
 return reply;
end
$$;
create function public.pd3_rank_prune() returns jsonb language plpgsql security invoker set search_path='' as $$
declare profiles integer;sessions integer;
begin
 delete from public.pd3_rank_profiles where last_seen<now()-interval '90 days';get diagnostics profiles=row_count;
 delete from public.pd3_rank_entries where day<((now() at time zone 'Asia/Seoul')::date-interval '90 days')::date;
 delete from public.pd3_rank_sessions s where created_at<now()-interval '1 day' and not exists(select 1 from public.pd3_rank_entries e where e.session_id=s.id);get diagnostics sessions=row_count;
 delete from public.pd3_rank_budget where hour<now()-interval '2 days';
 return jsonb_build_object('profiles',profiles,'sessions',sessions);
end
$$;
do $$declare f record;begin for f in select oid::regprocedure as signature from pg_proc where pronamespace='public'::regnamespace and proname like 'pd3_rank_%' loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);execute format('grant execute on function %s to service_role',f.signature);end loop;end$$;
commit;
