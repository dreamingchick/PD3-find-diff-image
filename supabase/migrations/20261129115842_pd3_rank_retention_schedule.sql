-- Managed Postgres scheduling; embedded test databases without pg_cron skip it.
begin;
do $migration$
begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  execute 'create extension if not exists pg_cron';
  execute $job$select cron.schedule('pd3-ranked-retention','15 3 * * *','select public.pd3_rank_prune();')$job$;
 end if;
end
$migration$;
commit;
